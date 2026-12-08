import { describe, expect, it } from 'vitest';
import { resetLangForTests } from '@/i18n/lang';
import { countryName, sortedCountries } from '@/lib/countries';
import { PERIOD_EMPTY, PERIODS } from '@/lib/periods';
import { rankText } from '@/lib/leaderboardPages';
import { ApiError, errorMessage, localizeServerText } from '@/api/client';

// Errores de la API (que siempre responde en español) y textos del área "account" en los dos idiomas.
describe('errorMessage', () => {
  it('en español muestra el mensaje tal cual', () => {
    expect(errorMessage(new ApiError(409, 'already_reported', 'Ya reportaste a @pepa23 hoy. Lo revisaremos dentro de 24 horas.'))).toBe(
      'Ya reportaste a @pepa23 hoy. Lo revisaremos dentro de 24 horas.',
    );
    expect(errorMessage(new Error('x'))).toBe('Ocurrió un error inesperado. Inténtalo de nuevo.');
  });

  it('en inglés traduce por código, con los datos del mensaje', () => {
    resetLangForTests('en');
    expect(errorMessage(new ApiError(409, 'already_reported', 'Ya reportaste a @pepa23 hoy. Lo revisaremos dentro de 24 horas.'))).toBe(
      "You already reported @pepa23 today. We'll review it within 24 hours.",
    );
    expect(errorMessage(new ApiError(409, 'country_change_too_soon', 'Solo puedes cambiar de país una vez cada 30 días.'))).toBe(
      'You can only change your country once every 30 days.',
    );
    expect(errorMessage(new ApiError(0, 'network', 'No se pudo conectar con el servidor. Revisa tu conexión.'))).toBe(
      "Couldn't connect to the server. Check your connection.",
    );
    expect(errorMessage(new ApiError(418, 'http_418', 'No se pudo completar la acción.'))).toBe("Couldn't complete the action.");
    expect(errorMessage(new ApiError(503, 'algo_nuevo', 'Algo en español.'))).toBe('The server had a problem. Try again later.');
    expect(errorMessage(new ApiError(400, 'invalid_username', 'Debe tener entre 3 y 20 caracteres.'))).toBe('It must be 3 to 20 characters long.');
  });

  it('localizeServerText: textos de check-username', () => {
    expect(localizeServerText('Ese nombre de usuario ya está tomado.')).toBe('Ese nombre de usuario ya está tomado.');
    resetLangForTests('en');
    expect(localizeServerText('Ese nombre de usuario ya está tomado.')).toBe('That username is already taken.');
    expect(localizeServerText('Otro texto')).toBeNull();
  });
});

describe('textos con idioma', () => {
  it('períodos, puesto y países siguen el idioma actual', () => {
    expect(PERIODS[3].label).toBe('Histórico');
    expect(rankText(4500)).toBe('#4.500');
    expect(countryName('DE')).toBe('Alemania');
    resetLangForTests('en');
    expect(PERIODS[3].label).toBe('All-time');
    expect(PERIOD_EMPTY.week).toBe('in the last 7 days');
    expect(rankText(4500)).toBe('#4,500');
    expect(countryName('DE')).toBe('Germany');
    expect(sortedCountries()[0].name).toBe('Afghanistan');
  });
});
