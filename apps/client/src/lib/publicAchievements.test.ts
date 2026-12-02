import { ACHIEVEMENTS } from '@tb/engine';
import { describe, expect, it } from 'vitest';
import { publicAchievements } from './publicAchievements';

describe('publicAchievements', () => {
  it('sin el campo (API anterior) devuelve null para ocultar la sección', () => {
    expect(publicAchievements(undefined)).toBeNull();
    expect(publicAchievements(null)).toBeNull();
    expect(publicAchievements([1, 2])).toBeNull();
    expect(publicAchievements('x')).toBeNull();
  });

  it('trae todos los logros del motor, con nivel y material', () => {
    const r = publicAchievements({ racha: 137, partidas: 212, diasReto: 9, mejorReto: 92 })!;
    expect(r.list.map((a) => a.id).sort()).toEqual(ACHIEVEMENTS.map((a) => a.id).sort());
    expect(r.unlocked).toBe(4);
    const by = Object.fromEntries(r.list.map((a) => [a.id, a]));
    expect(by.racha).toMatchObject({ level: 4, material: 'Bronce', detail: 'Racha de 137' });
    expect(by.partidas).toMatchObject({ level: 3, material: 'Madera', detail: '212 partidas' });
    expect(by.diasReto).toMatchObject({ level: 2, material: 'Cartón', detail: '9 días seguidos' });
    expect(by.mejorReto).toMatchObject({ level: 5, material: 'Plata', detail: 'Mejor que el 92 %' });
  });

  it('ordena del material más alto al más bajo; a igual nivel, en el orden del motor', () => {
    const r = publicAchievements({ racha: 137, partidas: 212, diasReto: 9, mejorReto: 92 })!;
    expect(r.list.map((a) => a.id)).toEqual(['mejorReto', 'racha', 'partidas', 'diasReto']);
    const z = publicAchievements({ racha: 0, partidas: 0, diasReto: 0, mejorReto: null })!;
    expect(z.list.map((a) => a.id)).toEqual(ACHIEVEMENTS.map((a) => a.id));
  });

  it('lo que falta o no es número cuenta como sin conseguir', () => {
    const r = publicAchievements({ racha: 'mucho', partidas: -3, mejorReto: Number.NaN })!;
    expect(r.unlocked).toBe(0);
    for (const a of r.list) expect(a).toMatchObject({ level: 0, material: null, detail: 'Aún sin conseguir' });
  });

  it('participar en un reto diario con 0 % ya da Papel', () => {
    const r = publicAchievements({ mejorReto: 0 })!;
    const m = r.list.find((a) => a.id === 'mejorReto')!;
    expect(m).toMatchObject({ level: 1, material: 'Papel', detail: 'Participó en un reto diario' });
    expect(r.list[0].id).toBe('mejorReto');
  });

  it('singulares y separador de miles', () => {
    const r = publicAchievements({ partidas: 1500, diasReto: 3 })!;
    const by = Object.fromEntries(r.list.map((a) => [a.id, a.detail]));
    expect(by.partidas).toBe('1.500 partidas');
    expect(by.diasReto).toBe('3 días seguidos');
    expect(publicAchievements({ partidas: 10 })!.list[0].detail).toBe('10 partidas');
  });

  it('devuelve los valores saneados para verlos en grande', () => {
    expect(publicAchievements({ racha: 137.8, partidas: -3, diasReto: 'x', mejorReto: 0 })!.values).toEqual({
      racha: 137,
      partidas: null,
      diasReto: null,
      mejorReto: 0,
    });
  });
});
