import { ACHIEVEMENTS } from '@tb/engine';
import { describe, expect, it } from 'vitest';
import { EMPTY_STATS } from '../stats/stats.service';
import { publicAchievements } from './public-achievements';

describe('publicAchievements', () => {
  it('trae un valor por cada logro del motor', () => {
    expect(Object.keys(publicAchievements(EMPTY_STATS)).sort()).toEqual(ACHIEVEMENTS.map((a) => a.id).sort());
  });

  it('usa la mejor racha, las partidas, los días seguidos y el mejor reto', () => {
    const s = { ...EMPTY_STATS, bestStreak: 57, totalRuns: 212, dailyStreakBest: 9, bestDailyPct: 81, totalKilled: 999, bestTicks: 1234, bonusXp: 40 };
    expect(publicAchievements(s)).toEqual({ racha: 57, partidas: 212, diasReto: 9, mejorReto: 81 });
  });

  it('sin reto diario, mejorReto queda null (no 0: participar con 0 % ya da Papel)', () => {
    expect(publicAchievements(EMPTY_STATS)).toEqual({ racha: 0, partidas: 0, diasReto: 0, mejorReto: null });
  });
});
