import type { AchievementId } from '@tb/engine';
import type { PlayerStats } from '../stats/stats.service';

/**
 * Valor de cada logro de un jugador, tal como viaja en su perfil público (`GET /users/:username`,
 * campo `achievements`). Son los mismos valores con que el cliente calcula los logros propios
 * (`apps/client/src/lib/achievementValues.ts`); el nivel (Papel … Diamante) lo calcula el cliente
 * con `achievementLevel` del motor. Solo sale lo que ya se luce en el juego (mejor racha, partidas,
 * días seguidos y mejor porcentaje del reto diario); el resto de las estadísticas sigue siendo privado.
 * `mejorReto` es null si nunca participó en un reto diario.
 */
export type PublicAchievements = Record<AchievementId, number | null>;

export function publicAchievements(s: PlayerStats): PublicAchievements {
  return { racha: s.bestStreak, partidas: s.totalRuns, diasReto: s.dailyStreakBest, mejorReto: s.bestDailyPct };
}
