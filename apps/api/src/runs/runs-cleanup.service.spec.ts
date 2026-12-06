import { describe, expect, it } from 'vitest';
import { cleanupSummary } from './runs-cleanup.service';

const zero = {
  runs: 0,
  refreshTokens: 0,
  reports: 0,
  inputsCleared: 0,
  rejectedRuns: 0,
  calendarBestScores: 0,
  oldDayBestScores: 0,
  more: false,
};

describe('cleanupSummary', () => {
  it('sin nada que limpiar no escribe nada', () => {
    expect(cleanupSummary(zero)).toBe('');
  });

  it('lista solo las partes distintas de 0', () => {
    expect(cleanupSummary({ ...zero, runs: 3, inputsCleared: 7 })).toBe(
      'Limpieza: 3 partidas de invitado o sin terminar, toques quitados a 7 partidas de más de 20 días',
    );
  });

  it('todas las partes y aviso de que quedan más', () => {
    const msg = cleanupSummary({
      runs: 1,
      refreshTokens: 2,
      reports: 3,
      inputsCleared: 4,
      rejectedRuns: 5,
      calendarBestScores: 6,
      oldDayBestScores: 7,
      more: true,
    });
    expect(msg).toBe(
      'Limpieza: 1 partidas de invitado o sin terminar, 5 rechazadas de más de 20 días, ' +
        'toques quitados a 4 partidas de más de 20 días, 2 sesiones vencidas, 3 reportes de más de un año, ' +
        '6 récords de semana/mes/año, 7 récords diarios de más de 366 días (quedan más; siguen en la próxima pasada)',
    );
  });
});
