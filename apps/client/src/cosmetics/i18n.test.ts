import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, ACHIEVEMENT_MATERIALS, TIERS, achievementGoal } from '@tb/engine';
import { DICTS } from '@/i18n';
import { resetLangForTests } from '@/i18n/lang';
import { celebrationTexts, stepText } from '@/game/celebrations';
import { previewA11yLabel } from '@/lib/previewStep';
import { publicAchievements } from '@/lib/publicAchievements';
import { CATALOG, EMPTY_CATALOG_STATS, findItem, fmtCount, lockedLine, missingText } from './catalog';
import { achievementGoalText, achievementName, materialLabel, materialName, tierGoalText, tierName, tierReached, tierTodo } from './tiers';

/**
 * Textos de premios, insignias y logros en los dos idiomas. Los nombres y requisitos de insignias y
 * logros vienen del motor en español: el diccionario español tiene que decir exactamente lo mismo.
 */
const es = DICTS.es.cosmetics;
const en = DICTS.en.cosmetics;

describe('el español del diccionario es el del motor', () => {
  it('insignias: nombre, requisito y sus formas', () => {
    expect(es.tiers).toHaveLength(TIERS.length);
    expect(en.tiers).toHaveLength(TIERS.length);
    for (const t of TIERS) {
      expect(tierName(t)).toBe(t.name);
      expect(tierGoalText(t)).toBe(t.goal);
      expect(tierTodo(t)).toBe(t.goal.replace(/^Llegar\b/, 'Llega'));
      expect(tierReached(t)).toBe(t.goal.replace(/^Llegar\b/, 'Llegaste'));
    }
  });

  it('materiales', () => {
    expect(es.materials).toEqual([...ACHIEVEMENT_MATERIALS]);
    expect(en.materials).toHaveLength(ACHIEVEMENT_MATERIALS.length);
    ACHIEVEMENT_MATERIALS.forEach((m, i) => {
      expect(materialName(i + 1)).toBe(m);
      expect(materialLabel(m)).toBe(m);
    });
    expect(materialName(0)).toBeNull();
    expect(materialName(8)).toBeNull();
  });

  it('logros: nombre y requisito de cada nivel', () => {
    for (const a of ACHIEVEMENTS) {
      expect(achievementName(a.id)).toBe(a.name);
      for (let level = 1; level <= a.thresholds.length; level++) expect(achievementGoalText(a.id, level)).toBe(achievementGoal(a.id, level));
    }
    expect(() => achievementGoalText('racha', 0)).toThrow();
  });

  it('cada premio del catálogo tiene nombre en los dos idiomas, y aclaración en los dos o en ninguno', () => {
    for (const i of CATALOG) {
      const a = (es.items[i.type] as Record<string, { name: string; note?: string }>)[i.id];
      const b = (en.items[i.type] as Record<string, { name: string; note?: string }>)[i.id];
      expect(a?.name, `${i.type}:${i.id}`).toBeTruthy();
      expect(b?.name, `${i.type}:${i.id}`).toBeTruthy();
      expect(b?.note === undefined).toBe(a?.note === undefined);
    }
    // y el diccionario no tiene ids que el catálogo no conozca
    for (const type of ['palette', 'sound', 'effect', 'background'] as const) {
      for (const id of Object.keys(es.items[type])) expect(findItem(type, id), `${type}:${id}`).toBeDefined();
    }
  });
});

describe('en inglés', () => {
  it('el catálogo cambia de idioma sin volver a armarse', () => {
    const neon = findItem('palette', 'neon')!;
    const viento = findItem('sound', 'viento')!;
    expect(neon.name).toBe('Neón');
    resetLangForTests('en');
    expect(neon.name).toBe('Neon');
    expect(neon.goal).toBe('Reach level 7');
    expect(viento.goal).toBe('Bronze badge · Reach additions and subtractions');
    expect(findItem('palette', 'contraste')!.note).toBe('Made for color blindness');
    expect(findItem('palette', 'neon')!.note).toBeUndefined();
    expect(findItem('background', 'galaxia')!.goal).toBe('Games played achievement · Diamond (play 6,000 games)');
    expect(missingText(neon, { ...EMPTY_CATALOG_STATS, totalKilled: 1399 })).toBe('1 more block to go');
    expect(lockedLine(findItem('sound', 'suave')!, EMPTY_CATALOG_STATS)).toBe('Soft: finish 1 game');
    expect(fmtCount(6000)).toBe('6,000');
    resetLangForTests('es');
    expect(neon.name).toBe('Neón');
    expect(fmtCount(6000)).toBe('6.000');
  });

  it('celebraciones, vista previa y perfil público', () => {
    resetLangForTests('en');
    const tier = { kind: 'tier', key: 'tier:3', tier: TIERS[3], first: false } as const;
    expect(celebrationTexts(tier)).toMatchObject({ kicker: 'New badge', name: 'Bronze', sub: 'You reached additions and subtractions.' });
    const ach = { kind: 'achievement', key: 'ach:racha:2', id: 'racha', level: 2, material: 'Cartón' } as const;
    expect(celebrationTexts(ach)).toMatchObject({ title: 'Max combo · Cardboard!', sub: 'Combo of 25.' });
    expect(stepText(1, 3)).toBe('2 of 3');
    expect(previewA11yLabel({ kind: 'op', label: '2+3', spoken: [2, 'add', 3], total: 5, left: 5, alive: true, gen: 0 })).toBe(
      'Operation 2 plus 3, result 5, 5 taps left',
    );
    const pub = publicAchievements({ racha: 137, partidas: 1, diasReto: 0, mejorReto: 0 })!;
    const by = Object.fromEntries(pub.list.map((a) => [a.id, a]));
    expect(by.racha).toMatchObject({ name: 'Max combo', material: 'Bronce', materialName: 'Bronze', detail: 'Combo of 137' });
    expect(by.mejorReto).toMatchObject({ materialName: 'Paper', detail: 'Played a daily challenge' });
    expect(by.diasReto.detail).toBe('Not earned yet');
  });
});
