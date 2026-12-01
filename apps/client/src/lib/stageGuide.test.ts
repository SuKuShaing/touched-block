import { describe, expect, it, vi } from 'vitest';

const mem = new Map<string, string>();
vi.mock('@/platform/storage', () => ({
  storage: {
    get: (k: string) => mem.get(k) ?? null,
    set: (k: string, v: string) => void mem.set(k, v),
    remove: (k: string) => void mem.delete(k),
  },
}));

const { ADD_START, LIFE_STAGE_FIRST, LIFE_STAGE_LAST, LIFE_STAGE_START, MILESTONES, MUL_START, NUM_STEP } = await import('@tb/engine');
const { STAGE_GUIDE_KEY, markStageGuideSeen, stageGuideReached, stageGuideRows, stageGuideSeen } = await import('./stageGuide');

describe('explicación del camino de etapas', () => {
  it('una fila por tramo de la barra, con los valores del motor', () => {
    const rows = stageGuideRows();
    expect(rows.map((r) => r.kind)).toEqual(['num', 'add', 'mul', 'life']);
    expect(rows.map((r) => r.icon)).toEqual(['4–9', '+ −', '× ÷', `${LIFE_STAGE_FIRST} s → ${LIFE_STAGE_LAST} s`]);
    expect(rows[0].from).toBe('0:20');
    expect(rows[0].text).toBe(`Números: partes con bloques hasta el 3 y cada ${NUM_STEP} s aparece uno más alto.`);
    expect(rows[1]).toMatchObject({ from: '2:20', text: 'Sumas y restas, y llega el 10.' });
    expect(ADD_START).toBe(140);
    expect(rows[2]).toMatchObject({ from: '4:35', text: 'Multiplicaciones y divisiones.' });
    expect(MUL_START).toBe(275);
    expect(rows[3]).toMatchObject({ from: '5:50', text: 'Etapa final: los bloques duran 4 s y cada 30 s, uno menos, hasta 1 s.' });
    expect(LIFE_STAGE_START).toBe(350);
  });

  it('cubre todos los íconos de la barra', () => {
    const nums = MILESTONES.filter((m) => m.kind === 'num');
    expect(stageGuideRows()[0].icon).toBe(`${nums[0].icon}–${nums[nums.length - 1].icon}`);
  });

  it('hasta dónde llegó', () => {
    expect(stageGuideReached(0)).toEqual({ kind: null, text: 'Esta vez no llegaste al 4: aparece a los 0:20.' });
    expect(stageGuideReached(19.9).kind).toBeNull();
    expect(stageGuideReached(20)).toEqual({ kind: 'num', text: 'Esta vez llegaste al 4.' });
    expect(stageGuideReached(85)).toEqual({ kind: 'num', text: 'Esta vez llegaste al 7.' });
    expect(stageGuideReached(ADD_START)).toEqual({ kind: 'add', text: 'Esta vez llegaste a las sumas y restas.' });
    expect(stageGuideReached(MUL_START + 1).kind).toBe('mul');
    expect(stageGuideReached(LIFE_STAGE_START)).toEqual({ kind: 'life', text: 'Esta vez llegaste a los bloques de 4 s.' });
    expect(stageGuideReached(10_000).text).toBe('Esta vez llegaste a los bloques de 1 s.');
  });

  it('marca local tb_resexp1', () => {
    expect(STAGE_GUIDE_KEY).toBe('tb_resexp1');
    expect(stageGuideSeen()).toBe(false);
    markStageGuideSeen();
    expect(mem.get('tb_resexp1')).toBe('1');
    expect(stageGuideSeen()).toBe(true);
  });
});
