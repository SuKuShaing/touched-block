import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import {
  BASE_LIVES,
  DAILY_ATTEMPTS_ACCOUNT,
  DAILY_ATTEMPTS_GUEST,
  type GameMods,
  RULES_VERSION,
  TICKS_PER_SECOND,
  dailyNumber,
  randomSeed,
} from '@tb/engine';
import { ChallengesService } from '../challenges/challenges.service';
import { inBatches } from '../common/batches';
import { matchesHash, randomToken, sha256 } from '../common/crypto';
import { isWithinDateWindow } from '../common/dates';
import { ApiError, badRequest, conflict, forbidden, notFound } from '../common/errors';
import { utcTs } from '../common/sql';
import { DailyService, attemptsExhausted, dailyDateInvalid, guestClaimNotAllowed } from '../daily/daily.service';
import { Prisma, type Run } from '../generated/prisma/client';
import { BestScoresService, RANKED_RUN } from '../leaderboards/best-scores.service';
import { LeaderboardCacheService } from '../leaderboards/leaderboard-cache.service';
import { type Period, type StoredPeriod, windowKey, windowStart } from '../leaderboards/periods';
import type { Score } from '../leaderboards/ranking';
import type { Db } from '../prisma/db';
import { PrismaService } from '../prisma/prisma.service';
import { type PlayerStats, type RunModeName, StatsService } from '../stats/stats.service';
import { UsersService } from '../users/users.service';
import { challengeField, CommonFieldService } from './common-field.service';
import type { ClaimRunDto, CreateRunDto, FinishRunDto } from './dto';
import { type RunPlatform, resolvePlatform } from './platform';
import { REJECT_MESSAGES, type RejectReason, modsOf, verifyRun } from './run-verification';
import { deleteExpiredReports } from '../moderation/admin';

/** Plazo para reclamar una partida de invitado después de terminarla. */
export const CLAIM_WINDOW_MS = 60 * 60 * 1000;
/** Las partidas de invitado sin reclamar (y las nunca terminadas) se borran después de esto. */
export const GUEST_RUN_TTL_MS = 24 * 60 * 60 * 1000;
/**
 * Las partidas del reto diario de una cuenta que nunca se terminaron son intentos gastados: se
 * conservan hasta que su fecha ya no se puede jugar ni reclamar (dailyClosesAt, a lo más ~53 h
 * después de empezarla) y se borran después de esto, sin devolver ningún intento.
 */
export const DAILY_STARTED_RUN_TTL_MS = 72 * 60 * 60 * 1000;
/**
 * A las partidas válidas se les quitan los toques (inputs = NULL) cuando cumplen esto desde que
 * terminaron: solo sirven para validar al terminar y ocupan ~90 % de la fila. La fila queda
 * (récords, historial y rankings no usan los toques).
 */
export const INPUTS_RETENTION_MS = 20 * 24 * 60 * 60 * 1000;
/**
 * Las partidas rechazadas con dueño se borran cuando cumplen esto desde que terminaron (las de
 * invitado ya se borran a las 24 h). Ninguna tabla depende de ellas: BestScore, DailyEntry y
 * ChallengeEntry solo apuntan a partidas válidas. Las válidas no se borran nunca.
 */
export const REJECTED_RUN_TTL_MS = 20 * 24 * 60 * 60 * 1000;
/** Filas por lote de la limpieza (cada lote es una sentencia corta e independiente). */
export const CLEANUP_BATCH_SIZE = 1_000;
/**
 * Tope de lotes por paso y por pasada (≤ 20.000 filas por paso cada hora). Con 10.000 usuarios
 * se terminan ~333 partidas por hora (estimado): sobra ~60 veces. Lo que no alcance queda para la
 * próxima pasada.
 */
export const CLEANUP_MAX_BATCHES = 20;
/** Vidas de un reto a un amigo: iguales para todos, sin los corazones por invitar. */
export const CHALLENGE_LIVES = BASE_LIVES;

const runNotFound = () => notFound('Partida no encontrada.', 'run_not_found');
const clientOutdated = () => conflict('Actualiza Touched Block para jugar el reto.', 'client_outdated');
const ticksToMs = (ticks: number) => Math.round((ticks * 1000) / TICKS_PER_SECOND);
/** Semilla de 31 bits: cabe en un INTEGER de Postgres y el motor la usa igual (seed | 0). */
const newSeed = () => randomSeed() & 0x7fffffff;

/** Una partida leída sin los toques (finish y claim no los necesitan después de validar). */
type RunRow = Omit<Run, 'inputs'>;

/**
 * Límites de la transacción de finish/claim (los de Prisma por defecto son 2 s y 5 s). Quedan por
 * debajo de idle_in_transaction_session_timeout (15 s, DB_IDLE_IN_TRANSACTION_TIMEOUT_MS) y del
 * statement_timeout de cada consulta. Si no hay conexión a tiempo: P2028 → 503 db_unavailable.
 */
export const RECORD_TX_MAX_WAIT_MS = 5_000;
export const RECORD_TX_TIMEOUT_MS = 10_000;
const RECORD_TX = { maxWait: RECORD_TX_MAX_WAIT_MS, timeout: RECORD_TX_TIMEOUT_MS };

/**
 * Parte fija de la respuesta de finish/claim, guardada en Run.result en la misma transacción que
 * el cambio de estado (v: versión del formato). El resto se toma de la fila o se recalcula
 * (ver RunsService.respond).
 * - rejected / guest: sin datos extra.
 * - account: `stats`; en modo normal `isNewBest` y `newBestPeriods`; en el diario `isBestToday`.
 */
export type StoredResult =
  | { v: 1; kind: 'rejected' }
  | { v: 1; kind: 'guest' }
  | { v: 1; kind: 'account'; stats: PlayerStats; isNewBest?: boolean; newBestPeriods?: Period[]; isBestToday?: boolean };

/** Lee Run.result; null si no hay (partida terminada antes de la columna) o no se reconoce. */
export function storedResultOf(json: unknown): StoredResult | null {
  if (!json || typeof json !== 'object') return null;
  const r = json as { v?: unknown; kind?: unknown };
  if (r.v !== 1) return null;
  if (r.kind === 'rejected' || r.kind === 'guest') return r as StoredResult;
  if (r.kind === 'account' && typeof (r as { stats?: unknown }).stats === 'object') return r as StoredResult;
  return null;
}

/**
 * Lo que cambió en BestScore al registrar una partida normal con cuenta: las filas donde quedó
 * como récord (`improved`), el puntaje y el país actual del usuario. Lo devuelve la transacción
 * para usarlo después del commit (RunsService.afterRecorded; mejora E).
 */
export interface RecordedBest {
  userId: string;
  improved: StoredPeriod[];
  score: Score;
  country: string | null;
}

/** Lo que devuelve la transacción de finish/claim cuando la gana. */
interface Recorded {
  run: RunRow;
  core: StoredResult;
  best: RecordedBest | null;
}

/** La transacción la perdió contra otra petición (ya confirmada): se responde lo que guardó la otra. */
const LOST = Symbol('lost');

interface NewRun {
  id?: string;
  seed: number;
  maxLives: number;
  fieldW: number;
  fieldH: number;
  mode: RunModeName;
  challengeCode?: string;
  dailyDate?: string;
  mods?: GameMods | null;
  /** Desde dónde se juega (solo estadística); null si no se sabe. */
  platform: RunPlatform | null;
}

/** Resultado de una partida válida, calculado por el servidor. */
interface ValidResult {
  killed: number;
  missed: number;
  ticks: number;
  bestStreak: number;
}

const modeFieldError = (field: 'challenge' | 'date') =>
  badRequest('Datos inválidos.', 'validation_error', { fields: [{ field, problems: ['mode'] }] });

@Injectable()
export class RunsService {
  private readonly log = new Logger('Runs');

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly best: BestScoresService,
    private readonly stats: StatsService,
    private readonly field: CommonFieldService,
    private readonly challenges: ChallengesService,
    private readonly daily: DailyService,
    private readonly lists: LeaderboardCacheService,
  ) {}

  async create(userId: string | undefined, dto: CreateRunDto, userAgent?: string) {
    const mode = dto.mode ?? 'normal';
    if (dto.challenge !== undefined && mode !== 'duel') throw modeFieldError('challenge');
    if (dto.date !== undefined && mode !== 'daily') throw modeFieldError('date');
    // un cliente con otras reglas no podría enviar el resultado: se corta antes de crear un reto o
    // gastar un intento (en las partidas normales juega igual, en local)
    if (mode !== 'normal' && dto.rulesVersion !== RULES_VERSION) throw clientOutdated();
    const platform = resolvePlatform(dto.platform, userAgent);
    if (mode === 'duel') {
      return dto.challenge === undefined ? this.createDuel(userId, dto, platform) : this.joinDuel(userId, dto.challenge, platform);
    }
    if (mode === 'daily') return this.createDaily(userId, dto.date, platform);

    const maxLives = userId ? await this.users.maxLivesOf(userId) : BASE_LIVES;
    return this.startRun(this.prisma, userId, {
      seed: newSeed(),
      maxLives,
      fieldW: dto.fieldW,
      fieldH: dto.fieldH,
      mode: 'normal',
      platform,
    });
  }

  /** Inserta la partida y arma la respuesta común de POST /runs. */
  private async startRun(db: Db, userId: string | undefined, d: NewRun) {
    const claimToken = userId ? undefined : randomToken();
    const run = await db.run.create({
      data: {
        ...(d.id ? { id: d.id } : {}),
        userId: userId ?? null,
        claimTokenHash: claimToken ? sha256(claimToken) : null,
        seed: d.seed,
        rulesVersion: RULES_VERSION,
        maxLives: d.maxLives,
        fieldW: d.fieldW,
        fieldH: d.fieldH,
        mode: d.mode,
        challengeCode: d.challengeCode ?? null,
        dailyDate: d.dailyDate ?? null,
        config: d.mods ? (d.mods as Prisma.InputJsonValue) : Prisma.DbNull,
        platform: d.platform,
      },
    });
    return {
      runId: run.id,
      seed: run.seed,
      maxLives: run.maxLives,
      rulesVersion: RULES_VERSION,
      fieldW: run.fieldW,
      fieldH: run.fieldH,
      startedAt: run.startedAt.toISOString(),
      ...(claimToken ? { claimToken } : {}),
      mode: d.mode,
      mods: d.mods ?? null,
    };
  }

  /** Reto nuevo: semilla nueva y campo = el menor entre el del creador y el común (D4). */
  private async createDuel(userId: string | undefined, dto: CreateRunDto, platform: RunPlatform | null) {
    const field = challengeField({ fieldW: dto.fieldW, fieldH: dto.fieldH }, await this.field.get());
    const seed = newSeed();
    const runId = randomUUID();
    return this.prisma.$transaction(async (tx) => {
      const ch = await this.challenges.create(tx, { seed, ...field, createdById: userId ?? null, creatorRunId: runId });
      const base = await this.startRun(tx, userId, {
        id: runId,
        seed,
        maxLives: CHALLENGE_LIVES,
        ...field,
        mode: 'duel',
        challengeCode: ch.code,
        platform,
      });
      return { ...base, challengeCode: ch.code, challenge: { code: ch.code, expiresAt: ch.expiresAt.toISOString(), creator: null } };
    });
  }

  /** Unirse a un reto: misma semilla y mismo campo que el reto, cualquiera sea la pantalla. */
  private async joinDuel(userId: string | undefined, rawCode: string, platform: RunPlatform | null) {
    const ch = await this.challenges.findPlayable(rawCode);
    const [creator, base] = await Promise.all([
      this.challenges.creatorOf(ch.code),
      this.startRun(this.prisma, userId, {
        seed: ch.seed,
        maxLives: CHALLENGE_LIVES,
        fieldW: ch.fieldW,
        fieldH: ch.fieldH,
        mode: 'duel',
        challengeCode: ch.code,
        platform,
      }),
    ]);
    return { ...base, challengeCode: ch.code, challenge: { code: ch.code, expiresAt: ch.expiresAt.toISOString(), creator } };
  }

  /** Reto diario: el intento se gasta al empezar (3 con cuenta; los invitados los cuenta el cliente). */
  private async createDaily(userId: string | undefined, rawDate: string | undefined, platform: RunPlatform | null) {
    if (rawDate === undefined || !isWithinDateWindow(rawDate)) throw dailyDateInvalid();
    const date = rawDate;
    const field = await this.daily.fieldFor(date, true);
    const { mods, title, maxLives } = this.daily.rulesFor(date);
    const data: NewRun = { seed: this.daily.seedFor(date), maxLives, ...field, mode: 'daily', dailyDate: date, mods, platform };
    const info = { date, number: dailyNumber(date), title };
    if (!userId) {
      const base = await this.startRun(this.prisma, undefined, data);
      return { ...base, daily: { ...info, attemptsMax: DAILY_ATTEMPTS_GUEST, attemptsUsed: 1 } };
    }
    return this.prisma.$transaction(async (tx) => {
      await this.daily.lockAttempts(tx, userId, date);
      const used = await this.daily.attemptsUsed(userId, date, tx);
      if (used >= DAILY_ATTEMPTS_ACCOUNT) throw attemptsExhausted();
      const base = await this.startRun(tx, userId, data);
      return { ...base, daily: { ...info, attemptsMax: DAILY_ATTEMPTS_ACCOUNT, attemptsUsed: used + 1 } };
    });
  }

  /**
   * POST /runs/:id/finish, atómico e idempotente.
   * - La identidad se comprueba ANTES de mirar el estado (otro usuario: 403, nunca el resultado).
   * - Si la partida ya se terminó y tiene `result`, se responde lo mismo que la primera vez
   *   (respond); los toques del reintento se ignoran (solo cuenta la identidad). Si se terminó con
   *   una API anterior a la columna (`result` NULL): 409 run_already_finished.
   * - verifyRun (replay, CPU pura) va fuera de la transacción. Dentro: la marca de estado
   *   condicional y todo lo que depende de ella (reto, día, récords, estadísticas y `result`).
   *   Si algo falla, nada queda escrito y la partida sigue 'started' (se puede reintentar).
   * - Dos finish a la vez: el segundo espera el bloqueo de la fila, ve count 0 y responde lo que
   *   guardó el primero (o gana, si el primero hizo rollback).
   */
  async finish(runId: string, userId: string | undefined, dto: FinishRunDto) {
    const run = await this.findRun(runId);
    if (!run) throw runNotFound();
    if (run.userId) {
      if (run.userId !== userId) throw forbidden('Esta partida no es tuya.', 'not_your_run');
    } else if (!dto.claimToken || !matchesHash(dto.claimToken, run.claimTokenHash)) {
      throw forbidden('Falta el claimToken de la partida de invitado o no es válido.', 'invalid_claim_token');
    }
    if (run.status !== 'started') return this.replayFinish(run, userId);

    const now = new Date();
    const v = verifyRun(run, { inputs: dto.inputs, killed: dto.killed, missed: dto.missed }, now);
    const ticks = v.ticks ?? null;
    const outcome = await this.prisma.$transaction(
      async (tx): Promise<typeof LOST | Recorded> => {
        const res = await tx.run.updateMany({
          where: { id: run.id, status: 'started' },
          data: {
            status: v.valid ? 'valid' : 'rejected',
            rejectReason: v.valid ? null : v.reason,
            killed: v.killed ?? null,
            missed: v.missed ?? null,
            ticks,
            durationMs: ticks === null ? null : ticksToMs(ticks),
            bestStreak: v.bestStreak ?? null,
            endReason: v.endReason ?? null,
            // las rechazadas no guardan los toques (NULL de SQL, no el JSON null, para que cumpla `inputs IS NULL`)
            inputs: v.valid ? (dto.inputs as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
            finishedAt: now,
          },
        });
        // otra petición la terminó primero (ya confirmó): se responde lo que guardó ella
        if (res.count !== 1) return LOST;
        if (!v.valid) return this.saveResult(tx, run.id, { v: 1, kind: 'rejected' }, null);
        const r: ValidResult = { killed: v.killed, missed: v.missed, ticks: v.ticks, bestStreak: v.bestStreak };
        if (run.mode === 'duel' && run.challengeCode) {
          await this.challenges.recordEntry(tx, { ...run, challengeCode: run.challengeCode }, r, now);
        }
        if (!run.userId) return this.saveResult(tx, run.id, { v: 1, kind: 'guest' }, null);
        const { core, best } = await this.recordForUser(tx, run, run.userId, r, now, false);
        return this.saveResult(tx, run.id, core, best);
      },
      RECORD_TX,
    );
    if (outcome === LOST) return this.replayFinish(await this.findRun(runId), userId);
    this.afterRecorded(outcome.best);
    return this.respond(outcome.run, outcome.core, userId);
  }

  /** Reintento de un finish (la identidad ya se comprobó): el resultado guardado, o 409 si no hay. */
  private async replayFinish(run: RunRow | null, viewerUserId: string | undefined) {
    if (!run) throw runNotFound();
    const core = storedResultOf(run.result);
    if (run.status === 'started' || !core) throw conflict('Esta partida ya se terminó.', 'run_already_finished');
    return this.respond(run, core, viewerUserId);
  }

  /**
   * POST /runs/:id/claim, atómico e idempotente. Si la partida ya es del usuario de la sesión,
   * responde su resultado otra vez (sin mirar el claimToken, que ya no existe, ni el plazo de 1 h);
   * si es de otro usuario, 409 run_already_claimed sin datos.
   */
  async claim(runId: string, userId: string, dto: ClaimRunDto) {
    const run = await this.findRun(runId);
    if (!run) throw runNotFound();
    if (run.userId) return this.replayClaim(run, userId);
    if (!matchesHash(dto.claimToken, run.claimTokenHash)) {
      throw forbidden('El claimToken no es válido.', 'invalid_claim_token');
    }
    if (run.status === 'started') throw conflict('Primero hay que terminar la partida.', 'run_not_finished');
    if (run.status !== 'valid' || run.killed === null || run.missed === null || !run.finishedAt) {
      throw conflict('Esta partida no es válida, así que no se puede guardar.', 'run_not_valid');
    }
    if (Date.now() - run.finishedAt.getTime() > CLAIM_WINDOW_MS) {
      throw new ApiError(HttpStatus.GONE, 'claim_expired', 'Pasó demasiado tiempo para guardar esta partida.');
    }
    const finishedAt = run.finishedAt;
    const r: ValidResult = { killed: run.killed, missed: run.missed, ticks: run.ticks ?? 0, bestStreak: run.bestStreak ?? 0 };
    const dailyDate = run.mode === 'daily' ? run.dailyDate : null;
    const outcome = await this.prisma.$transaction(
      async (tx): Promise<typeof LOST | Recorded> => {
        if (dailyDate) {
          // El intento de invitado (D8: 1) pasa a ser el PRIMERO de la cuenta: solo se puede reclamar
          // si la cuenta todavía no empezó el reto de esa fecha. Así se reclama como máximo una
          // partida diaria por cuenta y fecha, y nadie juega N partidas de invitado para quedarse
          // con las mejores. Con el mismo bloqueo que POST /runs (concurrencia).
          await this.daily.lockAttempts(tx, userId, dailyDate);
          // un reclamo simultáneo de esta misma partida pudo terminar mientras se esperaba el bloqueo
          const current = await tx.run.findUnique({ where: { id: run.id }, select: { userId: true } });
          if (current?.userId) return LOST;
          if ((await this.daily.attemptsUsed(userId, dailyDate, tx)) > 0) throw guestClaimNotAllowed();
        }
        if (!(await this.assign(tx, run.id, userId))) return LOST;
        const { core, best } = await this.recordForUser(tx, run, userId, r, finishedAt, true);
        // el resultado con cuenta reemplaza al de invitado
        return this.saveResult(tx, run.id, core, best);
      },
      RECORD_TX,
    );
    if (outcome === LOST) {
      const again = await this.findRun(runId);
      if (!again) throw runNotFound();
      return this.replayClaim(again, userId);
    }
    this.afterRecorded(outcome.best);
    return this.respond(outcome.run, outcome.core, userId);
  }

  /** Claim de una partida que ya tiene dueño: la misma respuesta si es del usuario; si no, 409 sin datos. */
  private async replayClaim(run: RunRow, userId: string) {
    const core = storedResultOf(run.result);
    if (run.userId !== userId || core?.kind !== 'account') {
      throw conflict('Esta partida ya tiene dueño.', 'run_already_claimed');
    }
    return this.respond(run, core, userId);
  }

  /** Asigna una partida de invitado válida a la cuenta (condicional y atómico). false si otro ganó. */
  private async assign(db: Db, runId: string, userId: string): Promise<boolean> {
    const res = await db.run.updateMany({
      where: { id: runId, userId: null, status: 'valid' },
      data: { userId, claimedAt: new Date(), claimTokenHash: null },
    });
    return res.count === 1;
  }

  /** La partida sin los toques (finish y claim no los necesitan después de validar). */
  private findRun(runId: string): Promise<RunRow | null> {
    return this.prisma.run.findUnique({ where: { id: runId }, omit: { inputs: true } });
  }

  /** Guarda la parte fija de la respuesta en la fila (dentro de la transacción). */
  private async saveResult(tx: Db, runId: string, core: StoredResult, best: RecordedBest | null): Promise<Recorded> {
    const run = await tx.run.update({
      where: { id: runId },
      data: { result: core as unknown as Prisma.InputJsonValue },
      omit: { inputs: true },
    });
    return { run, core, best };
  }

  /**
   * Después del commit de un finish o claim con cuenta en modo normal: qué filas de BestScore
   * mejoraron (`best.improved`), con el puntaje y el país actual del usuario. Si mejoró el mejor
   * del día, avisa a la caché del ranking de 7 días (mejora E, regla 2: la invalida solo si el
   * puntaje entra en el top visible del mundo o de su país). Corre fuera de la transacción y no
   * lanza: un error de la caché no puede hacer fallar una partida ya guardada.
   */
  private afterRecorded(best: RecordedBest | null): void {
    if (!best) return;
    try {
      if (best.improved.includes('day')) this.lists.noteImproved(best.userId, best.score, best.country, new Date());
    } catch (err) {
      this.log.warn(`No se pudo avisar a la caché del ranking de 7 días: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  /**
   * Arma la respuesta de finish/claim con la fila y la parte guardada (`core`). Se usa en la
   * primera respuesta y en los reintentos, así que salen iguales. Del momento (se recalculan en
   * cada respuesta): `ranks`, `challenge` (vista del reto), `daily` (posición, total, porcentaje,
   * amigos, intentos que quedan y racha; `isBestToday` sí es el guardado) y, en invitado,
   * `claimExpiresAt` (finishedAt + CLAIM_WINDOW_MS, fijo). Guardados: `stats`, `isNewBest`,
   * `newBestPeriods`, `isBestToday`. De la fila: runId, valid, killed, missed, durationMs, reason.
   */
  private async respond(run: RunRow, core: StoredResult, viewerUserId: string | undefined) {
    const base = { runId: run.id, valid: run.status === 'valid', killed: run.killed, missed: run.missed, durationMs: run.durationMs };
    if (core.kind === 'rejected') {
      const reason = run.rejectReason as RejectReason;
      return { ...base, reason, message: REJECT_MESSAGES[reason] };
    }
    const killed = run.killed ?? 0;
    const missed = run.missed ?? 0;
    const finishedAt = run.finishedAt ?? new Date();
    const challenge = () => this.challenges.view(run.challengeCode, { userId: viewerUserId, runId: run.id });
    if (core.kind === 'guest') {
      return {
        ...base,
        claimable: true,
        claimExpiresAt: new Date(finishedAt.getTime() + CLAIM_WINDOW_MS).toISOString(),
        ...(run.mode === 'duel' && run.challengeCode ? { challenge: await challenge() } : {}),
        ...(run.mode === 'daily' && run.dailyDate
          ? { daily: await this.daily.guestResult(run.dailyDate, { killed, missed, achievedAt: finishedAt }) }
          : {}),
      };
    }
    const owner = run.userId!;
    if (run.mode === 'duel' && run.challengeCode) return { ...base, stats: core.stats, challenge: await challenge() };
    if (run.mode === 'daily' && run.dailyDate) {
      return { ...base, stats: core.stats, daily: await this.daily.resultFor(owner, run.dailyDate, core.isBestToday ?? false) };
    }
    return {
      ...base,
      isNewBest: core.isNewBest ?? false,
      newBestPeriods: core.newBestPeriods ?? [],
      ranks: await this.best.ranksOf(owner),
      stats: core.stats,
    };
  }

  /**
   * Registra una partida válida de un usuario (al terminarla o al reclamarla), dentro de la
   * transacción `tx`: reto (al reclamar), resultado del día o récords (solo modo normal) y
   * estadísticas. Devuelve la parte fija de la respuesta (`core`) y, en modo normal, los récords
   * que mejoraron (`best`, para después del commit). Las lecturas que solo arman la respuesta
   * (ranks, vista del reto, posición del día) van fuera, en respond.
   */
  private async recordForUser(
    tx: Db,
    run: RunRow,
    userId: string,
    r: ValidResult,
    achievedAt: Date,
    claimed: boolean,
  ): Promise<{ core: StoredResult; best: RecordedBest | null }> {
    const score = { killed: r.killed, missed: r.missed, achievedAt };
    const mods = modsOf(run.config);
    if (run.mode === 'duel' && run.challengeCode) {
      if (claimed) await this.challenges.claimEntry(tx, run.id, userId);
      const stats = await this.stats.record(userId, { ...r, mode: run.mode, mods }, tx);
      return { core: { v: 1, kind: 'account', stats }, best: null };
    }
    if (run.mode === 'daily' && run.dailyDate) {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { country: true } });
      const isBestToday = await this.daily.recordEntry(
        userId,
        run.dailyDate,
        score,
        { runId: run.id, ticks: r.ticks, bestStreak: r.bestStreak },
        user?.country ?? null,
        tx,
      );
      const stats = await this.stats.record(userId, { ...r, mode: run.mode, mods }, tx);
      return { core: { v: 1, kind: 'account', stats, isBestToday }, best: null };
    }
    const best = await this.recordBest(tx, userId, run.id, score);
    const stats = await this.stats.record(userId, { ...r, mode: 'normal', mods }, tx);
    return { core: { v: 1, kind: 'account', isNewBest: best.isNewBest, newBestPeriods: best.newBestPeriods, stats }, best: best.recorded };
  }

  private async recordBest(tx: Db, userId: string, runId: string, score: Score) {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { country: true } });
    const country = user?.country ?? null;
    const improved = await this.best.record(userId, runId, score, country, tx);
    // semana/mes/año = ventanas móviles de 7/30/365 días (no las filas de calendario de BestScore)
    const windows = await this.best.improvedWindows(userId, runId, score, new Date(), tx);
    const isNewBest = improved.includes('all');
    const newBestPeriods: Period[] = [...windows, ...(isNewBest ? (['all'] as const) : [])];
    return { isNewBest, newBestPeriods, recorded: { userId, improved, score, country } satisfies RecordedBest };
  }

  /**
   * Historial de partidas válidas de modo normal del usuario en la ventana móvil `period`
   * (últimos 7/30/365 días contados desde `now`, o todo; sin retos, D6).
   */
  async history(userId: string, period: Period, limit: number, now = new Date()) {
    const from = windowStart(period, now);
    const [runs, best] = await Promise.all([
      this.prisma.run.findMany({
        where: {
          userId,
          ...RANKED_RUN,
          ...(from ? { finishedAt: { gte: from } } : {}),
        },
        orderBy: { finishedAt: 'desc' },
        take: limit,
        select: { id: true, killed: true, missed: true, durationMs: true, finishedAt: true, maxLives: true },
      }),
      period === 'all' ? this.best.bestAll(userId) : this.best.windowBest(userId, period, now),
    ]);
    return {
      period,
      periodKey: windowKey(period),
      from: from ? from.toISOString() : null,
      best: best
        ? { runId: best.runId, killed: best.killed, missed: best.missed, achievedAt: best.achievedAt.toISOString() }
        : null,
      runs: runs.map((r) => ({
        id: r.id,
        killed: r.killed ?? 0,
        missed: r.missed ?? 0,
        durationMs: r.durationMs ?? 0,
        maxLives: r.maxLives,
        finishedAt: r.finishedAt?.toISOString() ?? null,
        isBest: best?.runId === r.id,
      })),
    };
  }

  /**
   * Limpieza periódica:
   * - Borra partidas de invitado sin reclamar y partidas nunca terminadas de más de 24 h.
   *   Excepción: las partidas diarias de una cuenta que nunca se terminaron son intentos gastados
   *   del día; se borran recién a las 72 h (DAILY_STARTED_RUN_TTL_MS), cuando su fecha ya no se
   *   puede jugar, para que no se recupere ningún intento.
   * - Sesiones vencidas y reportes de más de un año.
   * - Quita los toques a las partidas válidas de más de 20 días (INPUTS_RETENTION_MS) y borra las
   *   rechazadas con dueño de más de 20 días (REJECTED_RUN_TTL_MS). Nunca borra partidas válidas
   *   (BestScore.runId tiene onDelete Cascade: se perderían récords).
   * - Filas viejas de BestScore (ver BestScoresService.pruneRows).
   * Los cuatro últimos pasos van en lotes (CLEANUP_BATCH_SIZE, a lo más CLEANUP_MAX_BATCHES por
   * paso); `more` avisa que quedó trabajo para la próxima pasada. `opts` es para los tests.
   */
  async cleanup(now = new Date(), opts: { batchSize?: number; maxBatches?: number } = {}) {
    const size = opts.batchSize ?? CLEANUP_BATCH_SIZE;
    const max = opts.maxBatches ?? CLEANUP_MAX_BATCHES;
    const cutoff = new Date(now.getTime() - GUEST_RUN_TTL_MS);
    const dailyCutoff = new Date(now.getTime() - DAILY_STARTED_RUN_TTL_MS);
    const runs = await this.prisma.run.deleteMany({
      where: {
        OR: [
          { startedAt: { lt: cutoff }, userId: null },
          { startedAt: { lt: cutoff }, status: 'started', mode: { not: 'daily' } },
          { startedAt: { lt: dailyCutoff }, status: 'started', mode: 'daily' },
        ],
      },
    });
    const tokens = await this.prisma.refreshToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: cutoff } }] },
    });
    const reports = await deleteExpiredReports(this.prisma, now);

    // Toques de las partidas válidas viejas (usa el índice parcial Run_finishedAt_inputs_idx).
    const inputsCutoff = utcTs(new Date(now.getTime() - INPUTS_RETENTION_MS));
    const inputs = await inBatches(
      (n) => this.prisma.$executeRaw`
        UPDATE "Run" SET "inputs" = NULL
        WHERE "id" IN (
          SELECT "id" FROM "Run"
          WHERE "inputs" IS NOT NULL AND "status" = 'valid' AND "finishedAt" < ${inputsCutoff}
          LIMIT ${n}
        )`,
      size,
      max,
    );
    // Partidas rechazadas con dueño (las de invitado ya se borraron arriba). Solo rechazadas.
    const rejectedCutoff = utcTs(new Date(now.getTime() - REJECTED_RUN_TTL_MS));
    const rejected = await inBatches(
      (n) => this.prisma.$executeRaw`
        DELETE FROM "Run"
        WHERE "id" IN (
          SELECT "id" FROM "Run"
          WHERE "status" = 'rejected' AND "userId" IS NOT NULL AND "finishedAt" < ${rejectedCutoff}
          LIMIT ${n}
        )`,
      size,
      max,
    );
    const best = await this.best.pruneRows(now, size, max);

    return {
      runs: runs.count,
      refreshTokens: tokens.count,
      reports,
      inputsCleared: inputs.total,
      rejectedRuns: rejected.total,
      calendarBestScores: best.calendarRows,
      oldDayBestScores: best.oldDayRows,
      more: inputs.more || rejected.more || best.more,
    };
  }
}
