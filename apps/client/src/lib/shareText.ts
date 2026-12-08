import {
  ACHIEVEMENT_MATERIALS,
  type AchievementId,
  MILESTONES,
  type Milestone,
  TICKS_PER_SECOND,
  TIERS,
  achievementById,
  achievementLevel,
  achievementMaterial,
  achievementNext,
  milestoneIndexAt,
} from '@tb/engine';
import type { PrizeRef } from '@/components/PrizeModal';
import { config } from '@/config';
import { type CatalogStats, type CosmeticType, findItem, fmtSeconds } from '@/cosmetics/catalog';
import {
  MATERIAL_COLOR,
  achievementGoalText,
  achievementName,
  materialLabel,
  materialName,
  tierColor,
  tierGoalText,
  tierName,
} from '@/cosmetics/tiers';
import type { Celebration } from '@/game/celebrations';
import { fmtInt, tr } from '@/i18n';
import { achievementValues } from '@/lib/achievementValues';
import type { PrizeShareItem } from '@/platform/share.types';
import { C } from '@/theme';

/** Texto para invitar amigos con mi usuario (lo ponen en "¿Quién te invitó?"). */
export const inviteText = (username: string) => tr().share.invite(username);

/** Texto que acompaña la tarjeta del resultado. */
export function resultText(killed: number, worldRank?: number | null) {
  return tr().share.result(killed, worldRank);
}

/** Último hito del camino de etapas que alcanzó una partida de `ticks` de duración (o null). */
export function stageReached(ticks: number | null | undefined): Milestone | null {
  if (!ticks || !(ticks > 0)) return null;
  const i = milestoneIndexAt(ticks / TICKS_PER_SECOND);
  return i > 0 ? MILESTONES[i - 1] : null;
}

/**
 * Etapa alcanzada para la tarjeta de compartir: "Llegué a las multiplicaciones y divisiones",
 * "Llegué al 7", "Llegué a los bloques de 2 s". null si no cruzó ningún hito (menos de 20 s).
 */
export function stageText(ticks: number | null | undefined): string | null {
  const m = stageReached(ticks);
  return m ? tr().share.stage(m) : null;
}

export const SITE_URL = config.siteUrl;

// ---------------------------------------------------------------- premios

// Los nombres y metas de insignias, materiales y logros (del motor, en español) se traducen en
// `cosmetics/tiers.ts`; aquí solo las frases que los rodean.

/** Número con separador de miles del idioma (como `fmtCount`: entero y nunca negativo). */
const count = (n: number) => fmtInt(Math.max(0, Math.floor(n)));

/** Material de un nivel (1–7) en el idioma actual ('' si no existe). */
const materialOf = (level: number) => materialName(level) ?? '';

/** Nombre de un premio del catálogo en el idioma actual (el del catálogo si no está traducido). */
function itemName(type: CosmeticType, id: string, fallback: string): string {
  try {
    const byId = tr().cosmetics.items[type] as Record<string, { name: string } | undefined>;
    return byId[id]?.name ?? fallback;
  } catch {
    return fallback;
  }
}

export interface PrizeCardTexts {
  /** Rótulo chico ("Insignia", "Logro", "Paleta"). */
  kicker: string;
  /** Nombre grande ("Plata", "Máximo combo · Oro", "Neón"). */
  title: string;
  sub: string;
  /** Color del rótulo (el del material; en los premios del catálogo, el de acento). */
  color: string;
}

/** Textos de la tarjeta (imagen) de un premio, o null si la referencia no existe. */
export function prizeCardTexts(p: PrizeShareItem): PrizeCardTexts | null {
  switch (p.kind) {
    case 'tier': {
      const t = TIERS[p.index];
      const s = tr().share.prize;
      return t ? { kicker: s.kickerTier, title: tierName(t), sub: s.tierReachedMe(tierGoalText(t)), color: tierColor(t) } : null;
    }
    case 'achievement': {
      const material = achievementMaterial(p.level);
      if (!material) return null;
      const s = tr().share.prize;
      return {
        kicker: s.kickerAchievement,
        title: s.achievementTitle(achievementName(p.id), materialLabel(material)),
        sub: achievementGoalText(p.id, p.level),
        color: MATERIAL_COLOR[material],
      };
    }
    case 'item': {
      const item = findItem(p.type, p.id);
      if (!item) return null;
      return { kicker: tr().cosmetics.typeWord[p.type], title: itemName(p.type, p.id, item.name), sub: tr().share.prize.unlocked, color: C.accent };
    }
  }
}

/** Texto que acompaña la tarjeta de un premio. */
export function prizeShareText(p: PrizeShareItem): string {
  const t = prizeCardTexts(p);
  const s = tr().share.prize;
  if (!t) return s.fallback;
  switch (p.kind) {
    case 'tier':
      return s.tierShare(t.title);
    case 'achievement':
      return s.achievementShare(t.title);
    case 'item':
      return s.itemShare(p.type, t.title);
  }
}

/** Lo que se comparte de una celebración (el reto del día y las misiones no se comparten). */
export function shareItemOf(c: Celebration): PrizeShareItem | null {
  switch (c.kind) {
    case 'tier':
      return { kind: 'tier', index: c.tier.index };
    case 'achievement':
      return { kind: 'achievement', id: c.id, level: c.level };
    case 'item':
      return { kind: 'item', type: c.item.type, id: c.item.id };
    case 'feature':
      return null;
  }
}

/** Contenido de la ventana de una insignia o un logro en grande (`components/PrizeModal.tsx`). */
export interface PrizeDetail {
  /** "Insignia" o "Logro" (en el idioma actual). */
  kicker: string;
  title: string;
  /** Material del logro que se mira (null en las insignias y en el logro vacío). */
  material: string | null;
  /** "Todavía no lo tienes" en el estado vacío. */
  status: string | null;
  /** La meta: cumplida o, en el estado vacío, la primera por cumplir. */
  goal: string;
  /** Lo que lleva el jugador ("Tu partida más larga: 4 min 40 s"). */
  progress: string | null;
  /** Logros: avance del jugador hacia su siguiente material (0 a 1). */
  ratio: number | null;
  /** Logros: el siguiente material y su meta, o que ya tiene el más alto. */
  next: string | null;
  /** Color del premio (borde, barra y material); null en el estado vacío. */
  color: string | null;
  /** null = no se puede compartir (todavía no lo tiene, o es de otro jugador). */
  share: PrizeShareItem | null;
  /** De quién es, si se mira desde un perfil público ("de @ana", "Tu insignia"); null en la Colección. */
  whose: string | null;
}

/**
 * Dueño del premio cuando se mira desde un perfil público: la ventana es de solo lectura (sin
 * compartir ni el avance de este dispositivo) y, si no es el propio, habla del otro jugador.
 */
export interface PrizeOwner {
  username: string;
  isMe: boolean;
  /**
   * Valores de sus logros según la API (`publicAchievements(...).values`). Con ellos, un logro
   * muestra el avance de ESE jugador (nunca el de este dispositivo); sin ellos, ningún avance.
   */
  values?: Partial<Record<AchievementId, number | null>> | null;
}


/** Insignia vista desde un perfil público (sin estadísticas: solo la insignia que muestra la API). */
function ownerTierDetail(index: number, owner: PrizeOwner): PrizeDetail {
  const t = TIERS[index] ?? null;
  const { prize: s, detail: d } = tr().share;
  const base = { kicker: s.kickerTier, material: null, progress: null, ratio: null, next: null, share: null };
  const title = t ? tierName(t) : d.noTier;
  const first = TIERS[0];
  if (owner.isMe) {
    return {
      ...base,
      title,
      status: t ? null : d.notYet,
      goal: t ? s.tierReachedYou(tierGoalText(t)) : s.tierFirstHow(tierGoalText(first), tierName(first)),
      color: t ? tierColor(t) : null,
      whose: d.yourTier,
    };
  }
  return {
    ...base,
    title,
    status: t ? null : d.noTierThey(owner.username),
    goal: t ? s.tierReachedThey(tierGoalText(t)) : s.tierFirstHowThey(tierGoalText(first), tierName(first)),
    color: t ? tierColor(t) : null,
    whose: d.whose(owner.username),
  };
}

/** Cómo se gana un material (1–7), sin imperativo, para hablar de otro jugador: "con una racha de 200". */
function earnedBy(id: AchievementId, level: number): string {
  const t = achievementById(id).thresholds[level - 1];
  return tr().share.detail.earnedBy(id, level, t, count(t));
}

/** Lo que lleva el dueño del perfil, en segunda ("Tu máximo combo") o tercera persona ("Su máximo combo"). */
function ownerProgress(id: AchievementId, value: number | null, me: boolean): string {
  return tr().share.detail.progress(id, value, count(value ?? 0), me, true);
}

/**
 * Logro visto desde un perfil público, con los valores del dueño que manda la API: lo que logró
 * (material, nivel y su valor) y lo que le falta para el siguiente material. Solo lectura.
 */
function ownerAchievementDetail(id: AchievementId, owner: PrizeOwner, values: Partial<Record<AchievementId, number | null>>): PrizeDetail {
  const me = owner.isMe;
  const raw = values[id];
  const value = typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : null;
  const level = achievementLevel(id, value);
  const material = achievementMaterial(level);
  const next = achievementNext(id, value);
  const v = value ?? 0;
  const prev = level > 0 ? achievementById(id).thresholds[level - 1] : 0;
  const ratio = next === null ? 1 : Math.max(0, Math.min(1, (v - prev) / Math.max(1, next - prev)));
  const total = ACHIEVEMENT_MATERIALS.length;
  const { prize: s, detail: d } = tr().share;
  let nextText: string | null = null;
  if (material) {
    if (next === null) nextText = d.topMaterial(me);
    else {
      // en el reto diario cuenta el mejor resultado de un día, no se suma: no se dice cuánto falta
      const left = next - v;
      const missing = id === 'mejorReto' ? '' : d.missing(me, left, count(left));
      nextText = d.nextOwner(materialOf(level + 1), earnedBy(id, level + 1), missing);
    }
  }
  return {
    kicker: s.kickerAchievement,
    title: achievementName(id),
    material: material ? materialLabel(material) : null,
    status: material ? null : me ? d.notYet : d.notYetThey(owner.username),
    goal: material ? d.level(level, total) : d.firstMaterial(materialOf(1), earnedBy(id, 1)),
    progress: ownerProgress(id, value, me),
    ratio,
    next: nextText,
    color: material ? MATERIAL_COLOR[material] : null,
    share: null,
    whose: me ? d.yourAchievement : d.whose(owner.username),
  };
}

/**
 * Contenido de la ventana. Con `owner` (perfil público) es de solo lectura: sin compartir y sin el
 * avance de este dispositivo; si es de otro jugador, en tercera persona. Un logro con
 * `owner.values` muestra lo que lleva el dueño del perfil (el nivel sale de su valor).
 */
export function prizeDetail(prize: PrizeRef, stats: CatalogStats, owner?: PrizeOwner | null): PrizeDetail {
  if (prize.kind === 'tier' && owner) return ownerTierDetail(prize.index, owner);
  if (prize.kind === 'achievement' && owner?.values) return ownerAchievementDetail(prize.id, owner, owner.values);
  const { prize: s, detail: d } = tr().share;
  if (prize.kind === 'tier') {
    const t = TIERS[prize.index] ?? null;
    const best = stats.bestTicks / TICKS_PER_SECOND;
    return {
      kicker: s.kickerTier,
      title: t ? tierName(t) : d.noTier,
      material: null,
      status: t ? null : d.notYet,
      goal: t ? s.tierReachedYou(tierGoalText(t)) : s.tierFirstHow(tierGoalText(TIERS[0]), tierName(TIERS[0])),
      progress: best > 0 ? d.longestRun(fmtSeconds(best)) : null,
      ratio: null,
      next: null,
      color: t ? tierColor(t) : null,
      share: t ? { kind: 'tier', index: t.index } : null,
      whose: null,
    };
  }
  const { id, level } = prize;
  const material = achievementMaterial(level);
  const value = achievementValues(stats)[id];
  const v = value ?? 0;
  // el avance es el del jugador, aunque se mire un material anterior
  const have = achievementLevel(id, value);
  const next = achievementNext(id, value);
  const prev = have > 0 ? achievementById(id).thresholds[have - 1] : 0;
  const ratio = next === null ? 1 : Math.max(0, Math.min(1, (v - prev) / Math.max(1, next - prev)));
  const progress = d.progress(id, value, count(v), true, false);
  let nextText: string | null = null;
  if (material) {
    nextText = next === null ? d.topMaterial(true) : d.next(materialOf(have + 1), achievementGoalText(id, have + 1));
  }
  const other = owner && !owner.isMe;
  return {
    kicker: s.kickerAchievement,
    title: achievementName(id),
    material: material ? materialLabel(material) : null,
    status: material ? null : other ? d.notHaveThey(owner.username) : d.notYet,
    goal: `${achievementGoalText(id, material ? level : 1)}.`,
    // el avance y el siguiente material son los de este dispositivo: no se muestran en el de otro
    progress: other ? null : progress,
    ratio: other ? null : ratio,
    next: other ? null : nextText,
    color: material ? MATERIAL_COLOR[material] : null,
    share: material && !owner ? { kind: 'achievement', id, level } : null,
    whose: owner ? (owner.isMe ? d.yourAchievement : d.whose(owner.username)) : null,
  };
}
