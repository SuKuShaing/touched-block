import { describe, expect, it, vi } from 'vitest';

const mem = new Map<string, string>();
vi.mock('@/platform/storage', () => ({
  storage: {
    get: (k: string) => mem.get(k) ?? null,
    set: (k: string, v: string) => void mem.set(k, v),
    remove: (k: string) => void mem.delete(k),
  },
}));

const { NUM_STEP, LIFE_STAGE_FIRST, LIFE_STAGE_LAST, LIFE_STAGE_STEP, NUM_MAX } = await import('@tb/engine');
const { markStageGuideSeen } = await import('./stageGuide');
const { resetLangForTests } = await import('@/i18n/lang');
const {
  TOUR_STEPS,
  availableSteps,
  bubbleWidth,
  nextStepIndex,
  placeBubble,
  scrollDelta,
  shouldAutoStartTour,
  spotRect,
  tourStepText,
} = await import('./resultsTour');

const screen = { w: 360, h: 740, top: 24, bottom: 16 };

describe('recorrido de la pantalla final', () => {
  it('orden de los pasos', () => {
    expect(TOUR_STEPS).toEqual(['track', 'fill', 'best', 'num', 'add', 'mul', 'life', 'again', 'ranking', 'share', 'record', 'history']);
  });

  it('se saltan los pasos sin elemento en pantalla', () => {
    // invitado sin ranking ni compartir, primera partida (sin mejor anterior ni récord)
    const on = new Set(['track', 'fill', 'num', 'add', 'mul', 'life', 'again', 'history']);
    const has = (id: string) => on.has(id);
    expect(availableSteps(has)).toEqual(['track', 'fill', 'num', 'add', 'mul', 'life', 'again', 'history']);
    expect(TOUR_STEPS[nextStepIndex(-1, has)]).toBe('track');
    expect(TOUR_STEPS[nextStepIndex(1, has)]).toBe('num'); // de "fill" salta "best"
    expect(TOUR_STEPS[nextStepIndex(TOUR_STEPS.indexOf('again'), has)]).toBe('history');
    expect(nextStepIndex(TOUR_STEPS.indexOf('history'), has)).toBe(-1);
    expect(nextStepIndex(-1, () => false)).toBe(-1);
    expect(availableSteps(() => true)).toEqual([...TOUR_STEPS]);
  });

  it('sale solo una vez: la misma marca que la tarjeta que reemplaza (tb_resexp1)', () => {
    expect(shouldAutoStartTour(false)).toBe(true);
    expect(shouldAutoStartTour(true)).toBe(false);
    expect(shouldAutoStartTour()).toBe(true);
    markStageGuideSeen();
    expect(mem.get('tb_resexp1')).toBe('1');
    expect(shouldAutoStartTour()).toBe(false);
  });

  it('marco del resaltado con margen y tamaño mínimo', () => {
    expect(spotRect({ x: 100, y: 200, w: 80, h: 40 })).toEqual({ x: 94, y: 194, w: 92, h: 52 });
    // la marca de "tu mejor" (4 px de ancho) queda con un marco de al menos 36
    expect(spotRect({ x: 100, y: 200, w: 2, h: 12 })).toEqual({ x: 83, y: 188, w: 36, h: 36 });
  });

  it('la burbuja nunca se sale de la pantalla', () => {
    const bw = bubbleWidth(360);
    expect(bw).toBe(320);
    expect(bubbleWidth(300)).toBe(276);
    // abajo si cabe
    let p = placeBubble({ x: 20, y: 100, w: 320, h: 40 }, bw, 120, screen);
    expect(p).toMatchObject({ side: 'below', top: 152, left: 20 });
    // cerca del borde de abajo: arriba
    p = placeBubble({ x: 20, y: 640, w: 320, h: 60 }, bw, 120, screen);
    expect(p.side).toBe('above');
    expect(p.top).toBe(640 - 12 - 120);
    // un elemento pegado a la derecha: la burbuja se corre, la punta sigue al elemento
    p = placeBubble({ x: 320, y: 100, w: 36, h: 36 }, bw, 120, screen);
    expect(p.left).toBe(360 - 12 - bw);
    expect(p.left + bw).toBeLessThanOrEqual(360);
    expect(p.arrowX).toBeLessThanOrEqual(bw - 18);
    // y a la izquierda
    p = placeBubble({ x: 0, y: 100, w: 30, h: 30 }, bw, 120, screen);
    expect(p.left).toBe(12);
    expect(p.arrowX).toBeGreaterThanOrEqual(18);
    // elemento enorme (no cabe ni arriba ni abajo): dentro de la pantalla igual
    for (const y of [-200, 0, 300, 700]) {
      p = placeBubble({ x: 0, y, w: 360, h: 600 }, bw, 150, screen);
      expect(p.top).toBeGreaterThanOrEqual(screen.top + 12);
      expect(p.top + 150).toBeLessThanOrEqual(screen.h - screen.bottom - 12);
    }
  });

  it('desplaza solo cuando hace falta, dentro de los topes', () => {
    const st = { y: 0, max: 900, top: 24, bottom: 650 };
    // ya se ve con lugar para la burbuja
    expect(scrollDelta({ x: 0, y: 200, w: 300, h: 60 }, 130, st)).toBe(0);
    // más abajo de lo visible: baja
    const d = scrollDelta({ x: 0, y: 900, w: 300, h: 60 }, 130, st);
    expect(d).toBeGreaterThan(0);
    // después de desplazar, el elemento y la burbuja caben
    const y = 900 - d;
    expect(y).toBeGreaterThanOrEqual(st.top + 16);
    expect(y + 60 + 12 + 130).toBeLessThanOrEqual(st.bottom - 16 + 1);
    // arriba de lo visible con la pantalla desplazada: sube, sin pasar de 0
    expect(scrollDelta({ x: 0, y: -400, w: 300, h: 40 }, 130, { ...st, y: 300 })).toBe(-300);
    // no pasa del máximo
    expect(scrollDelta({ x: 0, y: 3000, w: 300, h: 40 }, 130, { ...st, y: 100, max: 400 })).toBe(300);
    // un elemento muy alto se alinea arriba
    expect(scrollDelta({ x: 0, y: 500, w: 300, h: 700 }, 130, st)).toBe(500 - 40);
  });

  it('textos con los valores del motor (español)', () => {
    resetLangForTests('es');
    expect(tourStepText('track')).toBe('Esta línea es todo lo que puedes lograr en una partida. Cada tramo es una etapa más difícil.');
    expect(tourStepText('fill', { reached: 85 })).toBe('La barra azul es lo que lograste en esta partida. Esta vez llegaste al 7.');
    expect(tourStepText('fill')).toBe('La barra azul es lo que lograste en esta partida.');
    expect(tourStepText('num')).toBe(`Números: partes con bloques hasta el 3 y cada ${NUM_STEP} s aparece uno más alto. Desde 0:20.`);
    expect(tourStepText('add')).toBe(`Sumas y restas, y llega el ${NUM_MAX}. Desde 2:20.`);
    expect(tourStepText('mul')).toBe('Multiplicaciones y divisiones. Desde 4:35.');
    expect(tourStepText('life')).toBe(
      `Etapa final: los bloques duran ${LIFE_STAGE_FIRST} s y cada ${LIFE_STAGE_STEP} s, uno menos, hasta ${LIFE_STAGE_LAST} s. Desde 5:50.`,
    );
    for (const id of TOUR_STEPS) expect(tourStepText(id).length).toBeGreaterThan(10);
    // la estrella solo se nombra si alguna fila la tiene
    expect(tourStepText('history')).toBe('Tus últimas partidas.');
    expect(tourStepText('history', { star: true })).toBe('Tus últimas partidas. La estrella marca tu récord.');
  });

  it('textos en inglés', () => {
    resetLangForTests('en');
    expect(tourStepText('track')).toBe('This line is everything you can reach in a game. Each section is a harder stage.');
    expect(tourStepText('fill', { reached: 0 })).toBe("The blue bar is how far you got this game. This time you didn't reach number 4: it shows up at 0:20.");
    expect(tourStepText('mul')).toBe('Multiplications and divisions. From 4:35.');
    for (const id of TOUR_STEPS) expect(tourStepText(id)).not.toMatch(/[áéíóúñ¿¡]/);
    resetLangForTests('es');
  });
});
