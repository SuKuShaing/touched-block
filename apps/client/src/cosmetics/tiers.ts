import {
  ACHIEVEMENT_MATERIALS,
  type AchievementId,
  type AchievementMaterial,
  TIERS,
  type TierRef,
  type TierStep,
  achievementById,
  achievementGoal,
  achievementMaterial,
  tierIndexOf,
} from '@tb/engine';
import { fmtInt, tr } from '@/i18n';

/**
 * Color representativo de cada material (barras de avance de la Colección). Los logros usan los
 * siete materiales y las insignias tienen los mismos nombres y colores. El dibujo de las medallas
 * está en `cosmetics/medal.ts` y el de los iconos de logros en `cosmetics/achievementIcon.ts`.
 */
export const MATERIAL_COLOR: Record<AchievementMaterial, string> = {
  Papel: '#ece2cb',
  Cartón: '#c9a26c',
  Madera: '#c49a63',
  Bronce: '#db7a40',
  Plata: '#cfd6e0',
  Oro: '#ffcf47',
  Diamante: '#9be7ff',
};

/** En el orden de `TIERS` (Papel … Diamante). */
const TIER_COLORS: readonly string[] = Object.values(MATERIAL_COLOR);

/** Color de una insignia. */
export function tierColor(t: TierStep): string {
  return TIER_COLORS[t.index] ?? MATERIAL_COLOR.Madera;
}

/** Insignia completa de una referencia de la API (o null si no es válida). */
export function tierStepOf(ref: TierRef | null | undefined): TierStep | null {
  const i = tierIndexOf(ref);
  return i < 0 ? null : TIERS[i];
}

// ---------------------------------------------------------------- textos (idioma actual)

/**
 * Los nombres y requisitos de insignias y logros vienen del motor en español; aquí se traducen por
 * índice o id con el idioma actual (`tr()` en cada llamada, nunca al cargar el módulo). En español
 * dan exactamente lo mismo que el motor (`tiers.test.ts`).
 */
const tierText = (t: TierStep) => tr().cosmetics.tiers[t.index];

/** Nombre de una insignia ("Bronce"). */
export const tierName = (t: TierStep): string => tierText(t)?.name ?? t.name;
/** Requisito de una insignia en infinitivo, como el del motor ("Llegar a las sumas y restas"). */
export const tierGoalText = (t: TierStep): string => tierText(t)?.goal ?? t.goal;
/** Requisito dicho al jugador ("Llega a las sumas y restas"). */
export const tierTodo = (t: TierStep): string => tierText(t)?.todo ?? t.goal;
/** Lo que se dice al ganarla, sin punto ("Llegaste a las sumas y restas"). */
export const tierReached = (t: TierStep): string => tierText(t)?.reached ?? t.goal;

/** Material de un nivel de logro (1–7) en el idioma actual, o null para el nivel 0. */
export function materialName(level: number): string | null {
  return achievementMaterial(level) === null ? null : (tr().cosmetics.materials[level - 1] ?? null);
}

/** Material del motor ("Bronce") en el idioma actual. */
export function materialLabel(m: AchievementMaterial): string {
  return materialName(ACHIEVEMENT_MATERIALS.indexOf(m) + 1) ?? m;
}

/** Nombre de un logro ("Máximo combo"). */
export const achievementName = (id: AchievementId): string => tr().cosmetics.achievements[id].name;

/** Requisito de un nivel (1–7) de un logro ("Racha de 25"), como `achievementGoal` del motor. */
export function achievementGoalText(id: AchievementId, level: number): string {
  achievementGoal(id, level); // mismas validaciones que el motor (lanza si el nivel no existe)
  const t = achievementById(id).thresholds[level - 1];
  return tr().cosmetics.achievements[id].goal(fmtInt(t), level);
}
