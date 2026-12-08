import {
  type AchievementId,
  TICKS_PER_SECOND,
  TIERS,
  type TierStep,
  achievementById,
  achievementLevel,
  tierIndexForTicks,
} from '@tb/engine';
import { config } from '@/config';
import { DICTS, fmtInt, tr } from '@/i18n';
import { achievementValues } from '@/lib/achievementValues';
import { levelStart, xpOf } from '@/lib/level';
import type { BackgroundId, EffectId, PaletteId, SoundId } from './ids';
import { achievementGoalText, achievementName, materialName, tierName, tierTodo } from './tiers';

/**
 * Catálogo de premios cosméticos (plan, fase 2.4). Ninguno da ventaja. Nada se "entrega" ni se
 * guarda como ganado: lo desbloqueado se recalcula siempre desde las estadísticas, con
 * condiciones puras. La selección del jugador vive en `tb_set1` (`lib/settings.ts`).
 *
 * El orden de `CATALOG` es el de las filas de la Colección y el de las celebraciones. Paletas por
 * nivel, sonidos por insignia, efectos y fondos por logro (uno por escalón de cada logro) y tres
 * premios por invitar amigos.
 */
export type CosmeticType = 'palette' | 'sound' | 'effect' | 'background';

/** Estadísticas que deciden los premios (las del dispositivo y, con sesión, el máximo con las del servidor). */
export interface CatalogStats {
  /** Duración de la partida más larga, en ticks. Define la insignia. */
  bestTicks: number;
  bestStreak: number;
  totalKilled: number;
  /** Partidas terminadas. */
  runs: number;
  /** Bloques extra para el nivel (misiones, fase 5). */
  bonusXp: number;
  /** Amigos que pusieron mi usuario en "¿Quién te invitó?" (solo con cuenta). */
  invitedCount: number;
  /** Mejor racha de días seguidos del reto diario (fase 4). */
  dailyStreakBest: number;
  /**
   * Mejor "mejor que el X %" en un reto diario; null si nunca participó (participar con 0 % ya
   * cuenta). Con sesión es el de la cuenta; como invitado, el de este dispositivo.
   */
  bestDailyPct: number | null;
}

export const EMPTY_CATALOG_STATS: CatalogStats = {
  bestTicks: 0,
  bestStreak: 0,
  totalKilled: 0,
  runs: 0,
  bonusXp: 0,
  invitedCount: 0,
  dailyStreakBest: 0,
  bestDailyPct: null,
};

export type Requirement =
  | { kind: 'always' }
  /** Terminar n partidas. */
  | { kind: 'runs'; n: number }
  /** Insignia: índice en `TIERS`. */
  | { kind: 'tier'; index: number }
  /** Nivel de experiencia ≥ n (`lib/level.ts`). */
  | { kind: 'level'; n: number }
  /** Invitar a n amigos. */
  | { kind: 'invited'; n: number }
  /** Escalón de un logro: 1 = Papel … 7 = Diamante (umbrales en el motor). */
  | { kind: 'achievement'; id: AchievementId; level: AchievementStep };

/** Escalón de un logro que puede pedir un premio. */
export type AchievementStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/**
 * Un premio. `name`, `goal` y `note` se leen en el idioma actual cada vez que se consultan (son
 * getters sobre `t.cosmetics.items`): el catálogo se arma al cargar el módulo, sus textos no.
 */
export interface CatalogItem {
  id: string;
  type: CosmeticType;
  readonly name: string;
  /** Requisito en palabras ("Llega a las sumas y restas"). */
  readonly goal: string;
  /** Aclaración opcional ("Pensada para daltónicos"). */
  readonly note?: string;
  req: Requirement;
  /**
   * Función que tiene que existir para poder ganarlo: `accounts` (invitar amigos) o `daily`
   * (reto diario, fase 4). Quien muestra el catálogo puede ocultar lo que todavía no existe.
   */
  requires?: 'accounts' | 'daily';
}

/** Ajuste de `tb_set1` que guarda la selección de cada tipo. */
export const SETTING_KEY = {
  palette: 'palette',
  sound: 'soundPack',
  effect: 'effect',
  background: 'background',
} as const satisfies Record<CosmeticType, string>;

export type SelectionKey = (typeof SETTING_KEY)[CosmeticType];
export type Selection = Record<SelectionKey, string>;

/** Lo que se usa si no se eligió nada (igual que `DEFAULT_SETTINGS`). */
export const DEFAULT_SELECTION: Selection = { palette: 'clasica', soundPack: '8bits', effect: 'normal', background: 'liso' };

export const TYPE_ORDER: readonly CosmeticType[] = ['palette', 'sound', 'effect', 'background'];
// ---- requisitos ----

/** Requisito de una insignia, dicho al jugador: "Llega a las sumas y restas" (idioma actual). */
export const tierGoal = (t: TierStep) => tierTodo(t);

const ALWAYS: Requirement = { kind: 'always' };
/** 1650 → "1.650" (en inglés "1,650"): separador de miles del idioma actual, sin depender de Intl. */
export const fmtCount = (n: number) => fmtInt(Math.max(0, Math.floor(n)));
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function goalOf(req: Requirement): string {
  const g = tr().cosmetics.goal;
  switch (req.kind) {
    case 'always':
      return g.always;
    case 'runs':
      return g.runs(req.n, fmtCount(req.n));
    case 'tier': {
      const t = TIERS[req.index];
      return g.tier(tierName(t), tierGoal(t));
    }
    case 'level':
      return g.level(req.n);
    case 'invited':
      return g.invited(req.n, fmtCount(req.n));
    case 'achievement':
      return g.achievement(achievementName(req.id), materialName(req.level) ?? '', lowerFirst(achievementGoalText(req.id, req.level)));
  }
}

/** Lo que tiene que existir para ganarlo: cuentas (invitar) o el reto diario (sus dos logros). */
function requiresOf(req: Requirement): CatalogItem['requires'] {
  if (req.kind === 'invited') return 'accounts';
  if (req.kind === 'achievement' && (req.id === 'diasReto' || req.id === 'mejorReto')) return 'daily';
  return undefined;
}

type ItemText = { name: string; note?: string };
/** Nombre y aclaración de un premio en un diccionario (los ids son los de `ids.ts`). */
const textIn = (items: typeof DICTS.es.cosmetics.items, type: CosmeticType, id: string): ItemText | undefined =>
  (items[type] as Record<string, ItemText>)[id];

function item(id: string, type: CosmeticType, req: Requirement): CatalogItem {
  const requires = requiresOf(req);
  const text = () => textIn(tr().cosmetics.items, type, id) ?? textIn(DICTS.es.cosmetics.items, type, id);
  const out = {
    id,
    type,
    req,
    get name() {
      return text()?.name ?? id;
    },
    get goal() {
      return goalOf(req);
    },
    ...(requires ? { requires } : {}),
  } as CatalogItem;
  // la aclaración existe solo en los premios que la tienen (igual en los dos idiomas)
  if (textIn(DICTS.es.cosmetics.items, type, id)?.note !== undefined) {
    Object.defineProperty(out, 'note', { enumerable: true, get: () => text()?.note });
  }
  return out;
}

// uno por tipo, para que un id mal escrito no compile; nombres y aclaraciones en `i18n/strings/cosmetics.ts`
const palette = (id: PaletteId, req: Requirement) => item(id, 'palette', req);
const sound = (id: SoundId, req: Requirement) => item(id, 'sound', req);
const effect = (id: EffectId, req: Requirement) => item(id, 'effect', req);
const background = (id: BackgroundId, req: Requirement) => item(id, 'background', req);

const tier = (index: number): Requirement => ({ kind: 'tier', index });
const level = (n: number): Requirement => ({ kind: 'level', n });
const invited = (n: number): Requirement => ({ kind: 'invited', n });
const ach = (id: AchievementId, step: AchievementStep): Requirement => ({ kind: 'achievement', id, level: step });

/** Los 55 premios, en el orden en que se muestran. */
export const CATALOG: readonly CatalogItem[] = [
  // paletas: por nivel (Amistad, invitando)
  palette('clasica', ALWAYS),
  palette('contraste', ALWAYS), // gratis (D9)
  palette('pastel', level(3)),
  palette('neon', level(7)),
  palette('tenue', level(9)),
  palette('cristal', level(12)),
  palette('retro', level(15)),
  palette('boton', level(16)),
  palette('contorno', level(18)),
  palette('degrade', level(22)),
  palette('dorado', level(25)),
  palette('esmerilado', level(27)),
  palette('diamante', level(30)),
  palette('constancia', invited(2)),
  // sonidos: desde Marimba, uno por insignia
  sound('8bits', ALWAYS),
  sound('suave', { kind: 'runs', n: 1 }),
  sound('marimba', tier(0)),
  sound('palitos', tier(1)),
  sound('electronico', tier(2)),
  sound('viento', tier(3)),
  sound('piano', tier(4)),
  sound('guitarra', tier(5)),
  sound('futurista', tier(6)),
  // efectos al destruir: por logro (Corazones, invitando)
  effect('normal', ALWAYS),
  effect('chispas', ach('partidas', 1)),
  effect('emojis', ach('diasReto', 1)),
  effect('confeti', ach('racha', 2)),
  effect('burbujas', ach('mejorReto', 2)),
  effect('ondas', ach('diasReto', 3)),
  effect('rayos', ach('racha', 4)),
  effect('monedas', ach('partidas', 4)),
  effect('pixeles', ach('racha', 7)),
  effect('fugaces', ach('diasReto', 7)),
  effect('fuegos', ach('mejorReto', 7)),
  effect('corazones', invited(1)),
  // fondos del campo: por logro (Bosque nocturno, invitando)
  background('liso', ALWAYS),
  background('grilla', ach('racha', 1)),
  background('rayas', ach('mejorReto', 1)),
  background('estrellas', ach('partidas', 2)),
  background('puntos', ach('diasReto', 2)),
  background('circuito', ach('racha', 3)),
  background('aurora', ach('partidas', 3)),
  background('hexagonos', ach('mejorReto', 3)),
  background('atardecer', ach('diasReto', 4)),
  background('topografia', ach('mejorReto', 4)),
  background('oceano', ach('racha', 5)),
  background('ciudad', ach('partidas', 5)),
  background('cristales', ach('diasReto', 5)),
  background('lluvia', ach('mejorReto', 5)),
  background('nebulosa', ach('racha', 6)),
  background('nieve', ach('partidas', 6)),
  background('luciernagas', ach('diasReto', 6)),
  background('vitral', ach('mejorReto', 6)),
  background('galaxia', ach('partidas', 7)),
  background('bosque', invited(3)),
];

/** Premio por tipo e id (o undefined). */
export function findItem(type: CosmeticType, id: string | null | undefined): CatalogItem | undefined {
  return CATALOG.find((i) => i.type === type && i.id === id);
}

export function itemsOfType(type: CosmeticType): CatalogItem[] {
  return CATALOG.filter((i) => i.type === type);
}

// ---- estadísticas → insignia ----

/** Índice en TIERS de la insignia (−1 sin partidas o si la mejor no llega a la primera, Papel). */
export function tierIndexOfStats(s: Pick<CatalogStats, 'bestTicks' | 'runs'>): number {
  return s.runs > 0 || s.bestTicks > 0 ? tierIndexForTicks(s.bestTicks) : -1;
}

/** Insignia nueva si la partida la subió (para celebrarla antes que el resto), o null. */
export function tierUp(before: CatalogStats, after: CatalogStats): TierStep | null {
  const a = tierIndexOfStats(after);
  return a > tierIndexOfStats(before) ? TIERS[a] : null;
}

// ---- condiciones ----

export function meets(req: Requirement, s: CatalogStats): boolean {
  switch (req.kind) {
    case 'always':
      return true;
    case 'runs':
      return s.runs >= req.n;
    case 'tier':
      return tierIndexOfStats(s) >= req.index;
    case 'level':
      return xpOf(s) >= levelStart(req.n);
    case 'invited':
      return s.invitedCount >= req.n;
    case 'achievement':
      return achievementLevel(req.id, achievementValues(s)[req.id]) >= req.level;
  }
}

/** Si el premio se puede usar. En el APK de prueba (`config.unlockAll`) están todos. */
export function isUnlocked(item: CatalogItem, s: CatalogStats): boolean {
  return config.unlockAll || meets(item.req, s);
}

/** Ids desbloqueados, como `tipo:id` (los ids se repiten entre tipos solo por casualidad). */
export function unlockedIds(s: CatalogStats): string[] {
  return CATALOG.filter((i) => isUnlocked(i, s)).map((i) => `${i.type}:${i.id}`);
}

/** Premios que se desbloquearon entre dos momentos (para la tarjeta "¡Desbloqueaste Neón!"). */
export function newlyUnlocked(before: CatalogStats, after: CatalogStats): CatalogItem[] {
  return CATALOG.filter((i) => !isUnlocked(i, before) && isUnlocked(i, after));
}

// ---- cuánto falta ----

/** "28 s", "4 min", "6 min 30 s". */
export function fmtSeconds(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}

/**
 * Cuánto falta para un premio bloqueado, en minúsculas para ir después del requisito:
 * "te faltaron 28 s", "te faltan 120 bloques", "te faltan 2 partidas". null si ya está
 * desbloqueado, o si todavía no hay avance y solo repetiría el requisito ("Invita a 1 amigo ·
 * te falta 1 amigo"). El porcentaje del reto no dice cuánto falta.
 */
export function missingText(item: CatalogItem, s: CatalogStats): string | null {
  const req = item.req;
  if (isUnlocked(item, s)) return null;
  const m = tr().cosmetics.missing;
  switch (req.kind) {
    case 'always':
      return null;
    case 'runs': {
      const n = req.n - s.runs;
      if (s.runs <= 0) return null;
      return m.runs(n, fmtCount(n));
    }
    case 'tier': {
      const missing = (TIERS[req.index].at * TICKS_PER_SECOND - s.bestTicks) / TICKS_PER_SECOND;
      return m.time(s.bestTicks > 0, fmtSeconds(missing));
    }
    case 'level': {
      const n = levelStart(req.n) - xpOf(s);
      return m.blocks(n, fmtCount(n));
    }
    case 'invited': {
      if (s.invitedCount <= 0) return null;
      const n = req.n - s.invitedCount;
      return m.friends(n, fmtCount(n));
    }
    case 'achievement': {
      // sin avance (o sin un número que decir) queda solo el requisito
      const value = achievementValues(s)[req.id] ?? 0;
      if (req.id === 'mejorReto' || value <= 0) return null;
      const n = achievementById(req.id).thresholds[req.level - 1] - value;
      if (req.id === 'partidas') return m.runs(n, fmtCount(n));
      return req.id === 'racha' ? m.combo(n, fmtCount(n)) : m.days(n, fmtCount(n));
    }
  }
}

/** "Neón: llega a las sumas y restas · te faltaron 28 s". */
export function lockedLine(item: CatalogItem, s: CatalogStats): string {
  const miss = missingText(item, s);
  return `${item.name}: ${lowerFirst(item.goal)}${miss ? ` · ${miss}` : ''}`;
}

// ---- selección ----

/**
 * Lo que de verdad se usa: lo elegido en `tb_set1` si existe y está desbloqueado; si no, el
 * valor por defecto de su tipo.
 */
export function resolveSelection(settings: Partial<Selection>, s: CatalogStats): Selection {
  const out = { ...DEFAULT_SELECTION };
  for (const type of TYPE_ORDER) {
    const key = SETTING_KEY[type];
    const it = findItem(type, settings[key]);
    if (it && isUnlocked(it, s)) out[key] = it.id;
  }
  return out;
}
