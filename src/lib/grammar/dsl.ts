import type { ConstructionId } from './constructions';
import type { ConstructionModule, Exercise, ExerciseKind, Theory, WritingPrompt } from './types';
import { shown } from './pattern';

/**
 * Bouwstenen om de oefenbank leesbaar te houden: één regel per oefening, in de
 * volgorde waarin je hem voor je ziet.
 */

type Draft = Omit<Exercise, 'id' | 'construction' | 'source'>;

/** FNV-1a, in base36. Stabiel zolang de oefening zelf niet verandert. */
export function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function draft(kind: ExerciseKind, prompt: string, answers: string | string[], rest: Partial<Draft>): Draft {
  const accept = Array.isArray(answers) ? answers : [answers];
  return { kind, prompt, answer: shown(accept[0]), accept, ...rest };
}

/** Vul in. `hint` is het hele werkwoord, eventueel met persoon of tijd erbij. */
export const gap = (prompt: string, answer: string | string[], hint: string, nl: string, why: string) =>
  draft('gap', prompt, answer, { hint, nl, why });

/** Kies. De eerste optie is de goede; de app husselt ze. */
export const pick = (prompt: string, options: [string, string, string], nl: string, why: string) =>
  draft('choose', prompt, options[0], { options, nl, why });

/** Leg op volgorde. Extra antwoorden zijn andere volgordes die ook kloppen. */
export const order = (answer: string | string[], nl: string, why: string) =>
  draft('order', nl, answer, { nl, why });

/** Bouw om. `task` zegt wat er moet gebeuren, `from` is de beginzin. */
export const change = (task: string, from: string, answer: string | string[], why: string) =>
  draft('transform', from, answer, { hint: task, why });

/** Vertaal naar het Italiaans. `hint` alleen als het Nederlands dubbelzinnig is. */
export const translate = (nl: string, answer: string | string[], why: string, hint?: string) =>
  draft('translate', nl, answer, { why, hint });

export function defineModule(
  id: ConstructionId,
  theory: Theory,
  drafts: Draft[],
  writing: WritingPrompt[],
): ConstructionModule {
  return {
    id,
    theory,
    writing,
    exercises: drafts.map(d => ({
      ...d,
      id: `b_${hash(`${id}|${d.kind}|${d.prompt}|${d.answer}`)}`,
      construction: id,
      source: 'bank',
    })),
  };
}
