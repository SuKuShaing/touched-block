import { describe, expect, it } from 'vitest';
import { ADD_START, LIFE_STAGE_FIRST, MILESTONES, TICKS_PER_SECOND, TIERS } from '@tb/engine';
import { joinNames, prizeTexts } from '@/game/endPrize';
import { comboNotice, duelStartText, milestoneText, recordNotice } from '@/game/notices';
import { stageGuideReached, stageGuideRows } from '@/lib/stageGuide';
import { friendAheadText, milestoneName, nextMilestonePhrase, recordGapText, reachedNewMilestone, stagePhrase, toMilestone } from '@/lib/stagePath';
import { resetLangForTests } from '../lang';
import { en, es } from './game';

const sec = (s: number) => Math.round(s * TICKS_PER_SECOND);

describe('textos del motor en español (área game)', () => {
  it('el nombre de cada hito en español es exactamente el del motor', () => {
    for (const m of MILESTONES) expect(milestoneName(m)).toBe(m.name);
    for (const m of MILESTONES) expect(es.stage.milestone[m.kind](m.value)).toBe(m.name);
  });

  it('las frases con hitos usan la misma contracción que toMilestone', () => {
    for (const m of MILESTONES) expect(es.guide.reached(m.name)).toBe(`Esta vez llegaste ${toMilestone(m.name)}.`);
  });

  it('mismas claves en los dos idiomas para los hitos', () => {
    expect(Object.keys(en.stage.milestone).sort()).toEqual(Object.keys(es.stage.milestone).sort());
  });
});

describe('inglés (área game)', () => {
  it('hitos y frases del camino de etapas', () => {
    resetLangForTests('en');
    expect(milestoneName(MILESTONES[0])).toBe('number 4');
    expect(stagePhrase(sec(30), 0)).toBe('You reached number 4!');
    expect(nextMilestonePhrase(30)).toBe('10 s short of number 5');
    expect(nextMilestonePhrase(ADD_START - 0.5)).toBe('1 s short of additions and subtractions');
    expect(nextMilestonePhrase(MILESTONES[MILESTONES.length - 1].at + 1)).toBe('You reached the 1 s blocks');
    expect(reachedNewMilestone(sec(30), 0)).toBe(true);
    expect(reachedNewMilestone(sec(30), sec(30))).toBe(false);
    expect(recordGapText(9, 9)).toBe('1 block short of your best');
    expect(recordGapText(5, 9)).toBe('5 blocks short of your best');
    expect(friendAheadText({ username: 'jose', diff: 3 })).toBe('3 blocks behind @jose in the last 7 days');
    expect(stageGuideReached(0).text).toBe("This time you didn't reach number 4: it shows up at 0:20.");
    expect(stageGuideRows().every((r) => !/[áéíóúñ¡¿]/.test(r.text))).toBe(true);
  });

  it('avisos', () => {
    resetLangForTests('en');
    const life = MILESTONES.find((m) => m.kind === 'life' && m.value === LIFE_STAGE_FIRST)!;
    expect(milestoneText(MILESTONES[0])).toBe('Here comes 4!');
    expect(milestoneText(life)).toMatch(/^Final stage! /);
    expect(recordNotice().text).toBe('New best!');
    expect(comboNotice(3, 1).text).toBe('+1s · Combo ×3!');
    expect(duelStartText({ username: null, killed: 20 }, true)).toBe('To beat: a guest with 20');
  });

  it('premio: lista con "and" y nombre de la insignia traducido', () => {
    resetLangForTests('en');
    expect(joinNames(['Neon', 'Sparks', 'Grid'])).toBe('Neon, Sparks and Grid');
    const { title, sub } = prizeTexts({ tier: TIERS[3], firstTier: false, items: [] });
    expect(title).toMatch(/^You moved up to /);
    expect(title).not.toContain('Bronce');
    expect(sub).not.toContain('Llegaste');
  });
});
