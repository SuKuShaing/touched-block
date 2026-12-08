import { describe, expect, it } from 'vitest';
import { DAILY_CALENDAR, DAILY_CYCLE, DAILY_EPOCH, MISSION_POOL, addDays, dailyModsFor } from '@tb/engine';
import { resetLangForTests } from '@/i18n/lang';
import { outdatedText, startFailureText } from './challenge';
import { dailyInfo, dailyStatus, dailyTitle, EMPTY_DAILY, ordinal, todayLine, weekStrip } from './daily';
import { missionTitle } from './missions';

// Los títulos del reto diario y de las misiones vienen del motor en español; el cliente los
// traduce por modificadores / tipo y meta. En español deben dar exactamente lo del motor.

describe('títulos del reto diario', () => {
  it('es: cada modificador del calendario y del ciclo da el título del motor', () => {
    for (const d of [...DAILY_CALENDAR, ...DAILY_CYCLE]) expect(dailyTitle(d.mods, '¿?')).toBe(d.title);
  });

  it('es: cada fecha (dos años desde el reto #1) da el título del motor', () => {
    for (let i = 0; i < 2 * 366; i++) {
      const date = addDays(DAILY_EPOCH, i);
      expect(dailyInfo(date).title).toBe(dailyModsFor(date).title);
    }
  });

  it('es: el título del servidor se respeta', () => {
    const server = { number: 7, title: 'Sin trampas rojas', mods: { noRed: true }, attemptsMax: 3, attemptsUsed: 0, best: null, streak: { current: 0, best: 0 } };
    expect(dailyStatus({ date: '2026-12-08', loggedIn: true, server, local: EMPTY_DAILY }).title).toBe('Sin trampas rojas');
  });

  it('en: todos traducidos (ninguno cae al texto del motor)', () => {
    resetLangForTests('en');
    for (const d of [...DAILY_CALENDAR, ...DAILY_CYCLE]) {
      const t = dailyTitle(d.mods, '¿?');
      expect(t).not.toBe('¿?');
      expect(t).not.toBe(d.title);
    }
    expect(dailyTitle({ startAt: 1 }, 'Nuevo')).toBe('Nuevo'); // combinación desconocida: tal cual
    expect(todayLine(dailyTitle(null, ''))).toBe('Today: normal game');
    expect(dailyTitle({ lives: 3 }, '')).toBe('Only 3 lives');
  });
});

describe('títulos de las misiones', () => {
  it('es: cada misión del pool da el título del motor', () => {
    for (const m of MISSION_POOL) expect(missionTitle(m)).toBe(m.title);
  });

  it('en: todas traducidas', () => {
    resetLangForTests('en');
    for (const m of MISSION_POOL) {
      const t = missionTitle(m);
      expect(t).not.toBe(m.title);
      expect(t.length).toBeGreaterThan(0);
    }
    expect(missionTitle({ kind: 'streak', target: 10, title: '' })).toBe('Streak of 10');
    expect(missionTitle({ kind: 'reach', target: 1, title: 'Llega a algo' })).toBe('Llega a algo'); // hito desconocido
  });
});

describe('inglés', () => {
  it('semana, ordinales y avisos', () => {
    resetLangForTests('en');
    expect(weekStrip('2026-11-12', []).map((d) => d.label).join('')).toBe('MTWTFSS');
    expect(weekStrip('2026-11-12', [])[2].name).toBe('Wednesday');
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th']);
    expect(outdatedText('volver al ranking', false)).toBe("There's a new version of the game: reload the page to get back to the ranking.");
    expect(startFailureText('daily', 'offline')).toBe('The daily challenge needs a connection.');
  });

  it('es: las metas por clave dan el texto de siempre', () => {
    expect(outdatedText('ranking', false)).toBe('Hay una versión nueva del juego: recarga la página para volver al ranking.');
    expect(outdatedText('challenge', true)).toBe('Hay una versión nueva del juego: actualiza la app para jugar el reto.');
  });
});
