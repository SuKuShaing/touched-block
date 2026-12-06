import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { AppConfig } from '../config/app-config';
import { DAY_MS, DAY_ROW_RETENTION_DAYS } from '../leaderboards/periods';
import { INPUTS_RETENTION_MS, REJECTED_RUN_TTL_MS, RunsService } from './runs.service';

type CleanupResult = Awaited<ReturnType<RunsService['cleanup']>>;

/** Mensaje del log de una pasada: solo las partes distintas de 0; '' si no hizo nada. */
export function cleanupSummary(r: CleanupResult): string {
  const days = (ms: number) => Math.round(ms / DAY_MS);
  const parts = [
    r.runs && `${r.runs} partidas de invitado o sin terminar`,
    r.rejectedRuns && `${r.rejectedRuns} rechazadas de más de ${days(REJECTED_RUN_TTL_MS)} días`,
    r.inputsCleared && `toques quitados a ${r.inputsCleared} partidas de más de ${days(INPUTS_RETENTION_MS)} días`,
    r.refreshTokens && `${r.refreshTokens} sesiones vencidas`,
    r.reports && `${r.reports} reportes de más de un año`,
    r.calendarBestScores && `${r.calendarBestScores} récords de semana/mes/año`,
    r.oldDayBestScores && `${r.oldDayBestScores} récords diarios de más de ${DAY_ROW_RETENTION_DAYS} días`,
  ].filter((p): p is string => !!p);
  if (!parts.length) return '';
  return `Limpieza: ${parts.join(', ')}${r.more ? ' (quedan más; siguen en la próxima pasada)' : ''}`;
}

/** Limpieza periódica (CLEANUP_INTERVAL_MS; 0 la desactiva). */
@Injectable()
export class RunsCleanupService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Limpieza');
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly runs: RunsService,
    private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap() {
    const every = this.config.cleanupIntervalMs;
    if (every <= 0) return;
    this.timer = setInterval(() => void this.run(), every);
    this.timer.unref();
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  async run() {
    try {
      const msg = cleanupSummary(await this.runs.cleanup());
      if (msg) this.log.log(msg);
    } catch (e) {
      this.log.error(`Falló la limpieza: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
