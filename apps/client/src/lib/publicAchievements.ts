import { ACHIEVEMENTS, type AchievementId, type AchievementMaterial, achievementLevel, achievementMaterial } from '@tb/engine';
import { fmtCount } from '@/cosmetics/catalog';

/** Un logro tal como se luce en el perfil público de otro jugador. */
export interface PublicAchievement {
  id: AchievementId;
  name: string;
  /** 0 (sin conseguir) … 7 (Diamante). */
  level: number;
  material: AchievementMaterial | null;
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
  switch (id) {
    case 'racha':
      return `Racha de ${fmtCount(v)}`;
    case 'partidas':
      return `${fmtCount(v)} ${v === 1 ? 'partida' : 'partidas'}`;
    case 'diasReto':
      return `${fmtCount(v)} ${v === 1 ? 'día seguido' : 'días seguidos'}`;
    case 'mejorReto':
      return v > 0 ? `Mejor que el ${v} %` : 'Participó en un reto diario';
  }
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
      name: a.name,
      level,
      material: achievementMaterial(level),
      detail: level > 0 && v !== null ? detailOf(a.id, v) : 'Aún sin conseguir',
    };
    return { item, order };
  })
    .sort((x, y) => y.item.level - x.item.level || x.order - y.order)
    .map((x) => x.item);
  return { list, unlocked: list.filter((a) => a.level > 0).length, values };
}
