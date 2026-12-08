import { ACHIEVEMENTS, type AchievementId, type AchievementMaterial, achievementLevel, achievementMaterial } from '@tb/engine';
import { fmtCount } from '@/cosmetics/catalog';
import { achievementName, materialName } from '@/cosmetics/tiers';
import { tr } from '@/i18n';

/**
 * Un logro tal como se luce en el perfil público de otro jugador. Los textos (`name`,
 * `materialName`, `detail`) salen en el idioma del momento de la llamada: quien la use en un
 * componente debe volver a llamarla si cambia el idioma (`useT()`/`useLang()` en sus dependencias).
 */
export interface PublicAchievement {
  id: AchievementId;
  name: string;
  /** 0 (sin conseguir) … 7 (Diamante). */
  level: number;
  /** Material del motor (clave de `MATERIAL_COLOR`; en español). Para mostrarlo, `materialName`. */
  material: AchievementMaterial | null;
  /** Material en el idioma actual ("Bronce" / "Bronze"), o null. */
  materialName: string | null;
  /** Lo logrado, en palabras: "Racha de 137", "212 partidas"… o "Aún sin conseguir". */
  detail: string;
}

export interface PublicAchievements {
  /** Desbloqueados primero (del material más alto al más bajo); a igual nivel, en el orden del motor. */
  list: PublicAchievement[];
  /** Cuántos tienen al menos Papel. */
  unlocked: number;
  /** Valor de cada logro ya saneado (null = falta o no es un número), para verlo en grande (`PrizeModal`). */
  values: Record<AchievementId, number | null>;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);

function detailOf(id: AchievementId, v: number): string {
  return tr().cosmetics.public[id](v, fmtCount(v));
}

/**
 * Logros del perfil público (`PublicProfile.achievements`, valores crudos; el nivel se calcula con
 * el motor, igual que en la Colección propia). Devuelve null si la API no manda el campo (API
 * anterior): la pantalla oculta la sección. Un valor que falte o no sea un número cuenta como
 * "sin conseguir"; los ids que el motor no conoce se ignoran.
 */
export function publicAchievements(raw: unknown): PublicAchievements | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Partial<Record<string, unknown>>;
  const values = {} as Record<AchievementId, number | null>;
  const list = ACHIEVEMENTS.map((a, order) => {
    const v = num(input[a.id]);
    values[a.id] = v;
    const level = achievementLevel(a.id, v);
    const item: PublicAchievement = {
      id: a.id,
      name: achievementName(a.id),
      level,
      material: achievementMaterial(level),
      materialName: materialName(level),
      detail: level > 0 && v !== null ? detailOf(a.id, v) : tr().cosmetics.public.none,
    };
    return { item, order };
  })
    .sort((x, y) => y.item.level - x.item.level || x.order - y.order)
    .map((x) => x.item);
  return { list, unlocked: list.filter((a) => a.level > 0).length, values };
}
