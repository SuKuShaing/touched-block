import { beforeEach, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, ADD_START, LIFE_STAGE_START, MUL_START, NUM_STEP, TICKS_PER_SECOND, TIERS } from '@tb/engine';
import { CATALOG, EMPTY_CATALOG_STATS } from '@/cosmetics/catalog';
import { celebrationFromKey } from '@/game/celebrations';
import { resetLangForTests } from '@/i18n/lang';
import { PRIZE_CARD, isPrizeCard } from './shareCardStore';
import { inviteText, prizeCardTexts, prizeDetail, prizeShareText, resultText, shareItemOf, stageReached, stageText } from './shareText';

const secs = (s: number) => s * TICKS_PER_SECOND;

describe('stageText', () => {
  it('sin hitos no dice nada', () => {
    expect(stageText(0)).toBeNull();
    expect(stageText(undefined)).toBeNull();
    expect(stageText(secs(NUM_STEP) - 1)).toBeNull();
  });

  it('usa "al" con los números', () => {
    expect(stageText(secs(NUM_STEP))).toBe('Llegué al 4');
    expect(stageText(secs(4 * NUM_STEP) + 30)).toBe('Llegué al 7');
  });

  it('nombra cada etapa', () => {
    expect(stageText(secs(ADD_START))).toBe('Llegué a las sumas y restas');
    expect(stageText(secs(MUL_START + 10))).toBe('Llegué a las multiplicaciones y divisiones');
    expect(stageText(secs(LIFE_STAGE_START))).toBe('Llegué a los bloques de 4 s');
    expect(stageText(secs(10_000))).toBe('Llegué a los bloques de 1 s');
  });

  it('stageReached devuelve el hito', () => {
    expect(stageReached(secs(ADD_START + 5))?.kind).toBe('add');
  });
});

describe('compartir premios', () => {
  it('insignia', () => {
    const plata = { kind: 'tier', index: 4 } as const;
    expect(prizeShareText(plata)).toBe('¡Conseguí la insignia Plata en Touched Block! ¿Me superas?');
    expect(prizeCardTexts(plata)).toMatchObject({ kicker: 'Insignia', title: 'Plata', sub: 'Llegué a las multiplicaciones y divisiones' });
    expect(prizeCardTexts({ kind: 'tier', index: 0 })?.sub).toBe('Llegué al 4');
  });

  it('logro', () => {
    const oro = { kind: 'achievement', id: 'racha', level: 6 } as const;
    expect(prizeShareText(oro)).toBe('¡Logro Máximo combo · Oro en Touched Block!');
    expect(prizeCardTexts(oro)).toMatchObject({ kicker: 'Logro', title: 'Máximo combo · Oro', sub: 'Racha de 300' });
  });

  it('premios del catálogo, con su artículo', () => {
    expect(prizeShareText({ kind: 'item', type: 'palette', id: 'neon' })).toBe('¡Desbloqueé la paleta Neón en Touched Block! ¿Me superas?');
    expect(prizeShareText({ kind: 'item', type: 'sound', id: 'piano' })).toBe('¡Desbloqueé el sonido Piano en Touched Block! ¿Me superas?');
    expect(prizeShareText({ kind: 'item', type: 'effect', id: 'rayos' })).toBe('¡Desbloqueé el efecto Rayos en Touched Block! ¿Me superas?');
    expect(prizeCardTexts({ kind: 'item', type: 'background', id: 'bosque' })).toMatchObject({ kicker: 'Fondo', title: 'Bosque nocturno' });
  });

  it('todo lo que se puede ganar tiene tarjeta', () => {
    for (const t of TIERS) expect(prizeCardTexts({ kind: 'tier', index: t.index })).not.toBeNull();
    for (const a of ACHIEVEMENTS) {
      for (let level = 1; level <= 7; level++) expect(prizeCardTexts({ kind: 'achievement', id: a.id, level })).not.toBeNull();
    }
    for (const i of CATALOG) expect(prizeCardTexts({ kind: 'item', type: i.type, id: i.id })).not.toBeNull();
  });

  it('una referencia que no existe no tiene tarjeta', () => {
    expect(prizeCardTexts({ kind: 'tier', index: -1 })).toBeNull();
    expect(prizeCardTexts({ kind: 'achievement', id: 'racha', level: 0 })).toBeNull();
    expect(prizeCardTexts({ kind: 'item', type: 'palette', id: 'no-existe' })).toBeNull();
  });

  it('de cada celebración, lo que se comparte (el reto del día no)', () => {
    const of = (key: string) => shareItemOf(celebrationFromKey(key)!);
    expect(of('tier:3')).toEqual({ kind: 'tier', index: 3 });
    expect(of('ach:partidas:2')).toEqual({ kind: 'achievement', id: 'partidas', level: 2 });
    expect(of('item:palette:neon')).toEqual({ kind: 'item', type: 'palette', id: 'neon' });
    expect(of('feature:daily')).toBeNull();
  });

  it('la tarjeta de un premio se distingue de la del resultado', () => {
    expect(isPrizeCard({ username: null, kind: 'tier', index: 0 })).toBe(true);
    expect(isPrizeCard({ username: null, killed: 3 })).toBe(false);
    // la imagen cabe entre el rótulo y el nombre
    const { art, withArt } = PRIZE_CARD;
    expect(art.cy - art.box / 2).toBeGreaterThan(withArt.kicker.y);
    expect(art.cy + art.box / 2).toBeLessThan(withArt.title.y - withArt.title.size / 2);
  });
});

describe('prizeDetail (ventana en grande)', () => {
  const stats = { ...EMPTY_CATALOG_STATS, runs: 20, bestTicks: secs(ADD_START + 5), bestStreak: 40 };

  it('insignia', () => {
    expect(prizeDetail({ kind: 'tier', index: 3 }, stats)).toMatchObject({
      title: 'Bronce',
      status: null,
      goal: 'Llegaste a las sumas y restas.',
      progress: 'Tu partida más larga: 2 min 25 s',
      share: { kind: 'tier', index: 3 },
    });
  });

  it('sin insignia: no se comparte', () => {
    expect(prizeDetail({ kind: 'tier', index: -1 }, EMPTY_CATALOG_STATS)).toMatchObject({
      title: 'Sin insignia',
      status: 'Todavía no lo tienes',
      goal: 'Llega al 4 para ganar Papel.',
      progress: null,
      share: null,
    });
  });

  it('logro con material: meta, avance y siguiente', () => {
    const d = prizeDetail({ kind: 'achievement', id: 'racha', level: 2 }, stats);
    expect(d).toMatchObject({
      title: 'Máximo combo',
      material: 'Cartón',
      goal: 'Racha de 25.',
      progress: 'Tu máximo combo: 40',
      next: 'Siguiente: Madera · Racha de 50',
      share: { kind: 'achievement', id: 'racha', level: 2 },
    });
    expect(d.ratio).toBeCloseTo((40 - 25) / (50 - 25));
  });

  it('logro en el material más alto', () => {
    const d = prizeDetail({ kind: 'achievement', id: 'racha', level: 7 }, { ...stats, bestStreak: 900 });
    expect(d).toMatchObject({ material: 'Diamante', next: '¡Tienes el material más alto!', ratio: 1 });
  });

  it('logro vacío: su primera meta, sin compartir', () => {
    expect(prizeDetail({ kind: 'achievement', id: 'mejorReto', level: 0 }, EMPTY_CATALOG_STATS)).toMatchObject({
      material: null,
      status: 'Todavía no lo tienes',
      goal: 'Participa en un reto diario.',
      progress: 'Aún no participas en un reto diario',
      next: null,
      share: null,
    });
  });

  it('en la Colección no lleva dueño', () => {
    expect(prizeDetail({ kind: 'tier', index: 3 }, stats).whose).toBeNull();
  });

  describe('desde un perfil público (solo lectura)', () => {
    const ana = { username: 'ana', isMe: false };
    const me = { username: 'yo', isMe: true };

    it('insignia de otro jugador: en tercera persona, sin compartir ni avance', () => {
      expect(prizeDetail({ kind: 'tier', index: 3 }, stats, ana)).toEqual({
        kicker: 'Insignia',
        title: 'Bronce',
        whose: 'de @ana',
        material: null,
        status: null,
        goal: 'Llegó a las sumas y restas.',
        progress: null,
        ratio: null,
        next: null,
        color: expect.any(String),
        share: null,
      });
    });

    it('otro jugador sin insignia', () => {
      expect(prizeDetail({ kind: 'tier', index: -1 }, EMPTY_CATALOG_STATS, ana)).toMatchObject({
        title: 'Sin insignia',
        whose: 'de @ana',
        status: '@ana todavía no tiene insignia',
        goal: 'La primera, Papel, se gana al llegar al 4.',
        color: null,
        share: null,
      });
    });

    it('la propia: en segunda persona, igual sin compartir', () => {
      expect(prizeDetail({ kind: 'tier', index: 6 }, EMPTY_CATALOG_STATS, me)).toMatchObject({
        title: 'Diamante',
        whose: 'Tu insignia',
        goal: expect.stringMatching(/^Llegaste /),
        progress: null,
        share: null,
      });
      expect(prizeDetail({ kind: 'tier', index: -1 }, EMPTY_CATALOG_STATS, me)).toMatchObject({
        status: 'Todavía no lo tienes',
        goal: 'Llega al 4 para ganar Papel.',
      });
    });

    it('logro de otro jugador: sin el avance de este dispositivo ni compartir', () => {
      expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 2 }, stats, ana)).toMatchObject({
        material: 'Cartón',
        whose: 'de @ana',
        progress: null,
        ratio: null,
        next: null,
        share: null,
      });
    });

    describe('logros con los valores del perfil (API)', () => {
      const values = { racha: 137, partidas: 212, diasReto: 9, mejorReto: null };
      const anaV = { ...ana, values };
      const meV = { ...me, values };

      it('conseguido por otro: su material, nivel y avance, y lo que le falta, sin datos de este dispositivo', () => {
        // estadísticas locales muy distintas: no deben influir
        const local = { ...stats, bestStreak: 900, runs: 9000 };
        expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 4 }, local, anaV)).toEqual({
          kicker: 'Logro',
          title: 'Máximo combo',
          whose: 'de @ana',
          material: 'Bronce',
          status: null,
          goal: 'Nivel 4 de 7.',
          progress: 'Su máximo combo: 137',
          ratio: 0.37,
          next: 'Siguiente: Plata, con una racha de 200 (le faltan\u00a063)',
          color: expect.any(String),
          share: null,
        });
        expect(prizeDetail({ kind: 'achievement', id: 'partidas', level: 3 }, local, anaV)).toMatchObject({
          material: 'Madera',
          progress: 'Partidas jugadas: 212',
          next: 'Siguiente: Bronce, con 500 partidas jugadas (le faltan\u00a0288)',
        });
        expect(prizeDetail({ kind: 'achievement', id: 'diasReto', level: 2 }, local, anaV)).toMatchObject({
          progress: 'Su mejor racha en el reto: 9 días',
          next: 'Siguiente: Madera, con 14 días seguidos de reto diario (le faltan\u00a05)',
        });
      });

      it('reto diario: sin "le faltan" (cuenta el mejor día); con Diamante, que tiene el más alto', () => {
        const v = { ...ana, values: { mejorReto: 92, racha: 500 } };
        expect(prizeDetail({ kind: 'achievement', id: 'mejorReto', level: 5 }, stats, v)).toMatchObject({
          material: 'Plata',
          progress: 'Su mejor resultado: mejor que el 92\u00a0%',
          next: 'Siguiente: Oro, con un resultado mejor que el 95\u00a0% en un reto diario',
        });
        expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 7 }, stats, v)).toMatchObject({
          material: 'Diamante',
          goal: 'Nivel 7 de 7.',
          ratio: 1,
          next: '¡Tiene el material más alto!',
        });
      });

      it('bloqueado de otro: todavía no lo consigue y cómo se gana el primero', () => {
        expect(prizeDetail({ kind: 'achievement', id: 'mejorReto', level: 0 }, stats, anaV)).toEqual({
          kicker: 'Logro',
          title: 'Mejor resultado en un reto diario',
          whose: 'de @ana',
          material: null,
          status: '@ana todavía no lo consigue',
          goal: 'El primer material, Papel, se gana al participar en un reto diario.',
          progress: 'Aún no participa en un reto diario',
          ratio: 0,
          next: null,
          color: null,
          share: null,
        });
        expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 0 }, stats, { ...ana, values: { racha: 7 } })).toMatchObject({
          status: '@ana todavía no lo consigue',
          goal: 'El primer material, Papel, se gana con una racha de 10.',
          progress: 'Su máximo combo: 7',
          ratio: 0.7,
          next: null,
        });
      });

      it('"le falta" en singular cuando falta 1', () => {
        expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 4 }, stats, { ...ana, values: { racha: 199 } }).next).toBe(
          'Siguiente: Plata, con una racha de 200 (le falta\u00a01)',
        );
      });

      it('un valor ausente o inválido cuenta como 0', () => {
        expect(prizeDetail({ kind: 'achievement', id: 'partidas', level: 0 }, stats, { ...ana, values: { partidas: Number.NaN } })).toMatchObject({
          material: null,
          progress: 'Partidas jugadas: 0',
          goal: 'El primer material, Papel, se gana con 10 partidas jugadas.',
        });
      });

      it('el propio: segunda persona y solo lectura', () => {
        expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 4 }, stats, meV)).toMatchObject({
          whose: 'Tu logro',
          material: 'Bronce',
          progress: 'Tu máximo combo: 137',
          next: 'Siguiente: Plata, con una racha de 200 (te faltan\u00a063)',
          share: null,
        });
        expect(prizeDetail({ kind: 'achievement', id: 'mejorReto', level: 0 }, stats, meV)).toMatchObject({
          status: 'Todavía no lo tienes',
          progress: 'Aún no participas en un reto diario',
          share: null,
        });
        expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 7 }, stats, { ...me, values: { racha: 600 } }).next).toBe(
          '¡Tienes el material más alto!',
        );
      });
    });
  });
});

describe('resultText', () => {
  it('no cambió', () => {
    expect(resultText(1)).toBe('¡Destruí 1 bloque en Touched Block! ¿Me superas?');
    expect(resultText(47, 3)).toBe('¡Destruí 47 bloques en Touched Block y voy #3 en el mundo! ¿Me superas?');
  });
});

describe('en inglés', () => {
  beforeEach(() => resetLangForTests('en'));

  it('textos para compartir', () => {
    expect(resultText(1)).toBe('I destroyed 1 block in Touched Block! Can you beat me?');
    expect(resultText(47, 3)).toBe("I destroyed 47 blocks in Touched Block and I'm #3 in the world! Can you beat me?");
    expect(inviteText('ana')).toBe("Play Touched Block! When you sign up, enter my username in 'Who invited you?': @ana");
  });

  it('etapa alcanzada', () => {
    expect(stageText(secs(NUM_STEP))).toBe('I reached number 4');
    expect(stageText(secs(ADD_START))).toBe('I reached additions and subtractions');
    expect(stageText(secs(MUL_START + 10))).toBe('I reached multiplications and divisions');
    expect(stageText(secs(LIFE_STAGE_START))).toBe('I reached the 4 s blocks');
  });

  it('premios: tarjeta y texto sin nada en español', () => {
    const plata = { kind: 'tier', index: 4 } as const;
    expect(prizeShareText(plata)).toBe('I earned the Silver badge in Touched Block! Can you beat me?');
    expect(prizeCardTexts(plata)).toMatchObject({ kicker: 'Badge', title: 'Silver', sub: expect.stringMatching(/^I reached /) });
    const oro = { kind: 'achievement', id: 'racha', level: 6 } as const;
    expect(prizeCardTexts(oro)).toMatchObject({ kicker: 'Achievement', title: expect.stringMatching(/ · Gold$/) });
    expect(prizeShareText(oro)).toMatch(/ · Gold achievement in Touched Block!$/);
    expect(prizeShareText({ kind: 'item', type: 'palette', id: 'neon' })).toMatch(/^I unlocked the .+ palette in Touched Block! Can you beat me\?$/);
    expect(prizeCardTexts({ kind: 'item', type: 'background', id: 'bosque' })).toMatchObject({ kicker: 'Background', sub: 'Reward unlocked' });
    expect(prizeShareText({ kind: 'tier', index: -1 })).toBe('Play Touched Block! Can you beat me?');
  });

  it('ventana en grande', () => {
    const stats = { ...EMPTY_CATALOG_STATS, runs: 20, bestTicks: secs(ADD_START + 5), bestStreak: 40 };
    expect(prizeDetail({ kind: 'tier', index: 3 }, stats)).toMatchObject({
      kicker: 'Badge',
      title: 'Bronze',
      goal: expect.stringMatching(/^You reached .+\.$/),
      progress: 'Your longest run: 2 min 25 s',
    });
    expect(prizeDetail({ kind: 'tier', index: -1 }, EMPTY_CATALOG_STATS)).toMatchObject({
      title: 'No badge',
      status: "You don't have it yet",
      goal: expect.stringMatching(/ to earn Paper\.$/),
    });
    expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 2 }, stats)).toMatchObject({
      material: 'Cardboard',
      progress: 'Your max combo: 40',
      next: expect.stringMatching(/^Next: Wood · /),
    });
    const ana = { username: 'ana', isMe: false, values: { racha: 137 } };
    expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 4 }, stats, ana)).toMatchObject({
      whose: "@ana's",
      material: 'Bronze',
      goal: 'Level 4 of 7.',
      progress: 'Their max combo: 137',
      next: 'Next: Silver, with a combo of 200 (63 to go)',
    });
    const big = { username: 'yo', isMe: true, values: { racha: 1137 } };
    expect(prizeDetail({ kind: 'achievement', id: 'racha', level: 7 }, stats, big)).toMatchObject({
      whose: 'Your achievement',
      progress: 'Your max combo: 1,137',
      next: 'You have the top material!',
    });
    expect(prizeDetail({ kind: 'tier', index: -1 }, EMPTY_CATALOG_STATS, { username: 'ana', isMe: false })).toMatchObject({
      status: '@ana has no badge yet',
      goal: expect.stringMatching(/^The first one, Paper, is earned by reaching /),
    });
  });
});
