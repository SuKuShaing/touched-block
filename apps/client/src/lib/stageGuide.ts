import { LIFE_STAGE_STEP, MILESTONES, type MilestoneKind, NUM_MAX, NUM_STEP, milestoneIndexAt, maxNumFor } from '@tb/engine';
import { storage } from '@/platform/storage';
import { fmtTime } from './format';
import { toMilestone } from './stagePath';

/**
 * Explicación del camino de etapas de la pantalla final ("¿qué es esta barra?"). Los tramos y
 * sus textos salen de los hitos del motor (`MILESTONES`) y de sus constantes: nada escrito a mano.
 */

/** Marca local: ya se mostró la explicación sola una vez en este dispositivo. */
export const STAGE_GUIDE_KEY = 'tb_resexp1';

export const stageGuideSeen = (): boolean => storage.get(STAGE_GUIDE_KEY) === '1';
export const markStageGuideSeen = (): void => storage.set(STAGE_GUIDE_KEY, '1');

export interface StageGuideRow {
  kind: MilestoneKind;
  /** Lo que se ve en la barra para este grupo de tramos: "4–9", "+ −", "× ÷", "4 s → 1 s". */
  icon: string;
  /** Desde cuándo, en tiempo jugado: "0:20". */
  from: string;
  text: string;
}

const KINDS: readonly MilestoneKind[] = ['num', 'add', 'mul', 'life'];

/** Una fila por tipo de hito, en el orden de la barra. */
export function stageGuideRows(): StageGuideRow[] {
  const rows: StageGuideRow[] = [];
  for (const kind of KINDS) {
    const ms = MILESTONES.filter((m) => m.kind === kind);
    if (!ms.length) continue;
    const first = ms[0];
    const last = ms[ms.length - 1];
    let icon = first.icon;
    let text = '';
    switch (kind) {
      case 'num':
        icon = ms.length > 1 ? `${first.icon}–${last.icon}` : first.icon;
        text = `Números: partes con bloques hasta el ${maxNumFor(0)} y cada ${NUM_STEP} s aparece uno más alto.`;
        break;
      case 'add':
        text = `Sumas y restas, y llega el ${NUM_MAX}.`;
        break;
      case 'mul':
        text = 'Multiplicaciones y divisiones.';
        break;
      case 'life':
        icon = ms.length > 1 ? `${first.icon} → ${last.icon}` : first.icon;
        text =
          ms.length > 1
            ? `Etapa final: los bloques duran ${first.value} s y cada ${LIFE_STAGE_STEP} s, uno menos, hasta ${last.value} s.`
            : `Etapa final: los bloques duran ${first.value} s.`;
        break;
    }
    rows.push({ kind, icon, from: fmtTime(first.at), text });
  }
  return rows;
}

/**
 * Hasta dónde llegó, con `seconds` de dificultad alcanzada: el tipo del último hito cruzado
 * (para resaltar su fila; null si no cruzó ninguno) y la frase.
 */
export function stageGuideReached(seconds: number): { kind: MilestoneKind | null; text: string } {
  const idx = milestoneIndexAt(seconds > 0 ? seconds : 0);
  if (idx === 0) {
    const m = MILESTONES[0];
    return { kind: null, text: `Esta vez no llegaste ${toMilestone(m.name)}: aparece a los ${fmtTime(m.at)}.` };
  }
  const m = MILESTONES[idx - 1];
  return { kind: m.kind, text: `Esta vez llegaste ${toMilestone(m.name)}.` };
}
