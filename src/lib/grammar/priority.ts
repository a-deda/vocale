import { addDays, daysBetween } from '@/lib/fsrs';
import type { FsrsState } from '@/lib/fsrs';
import { dayKeyOf } from '@/lib/dates';
import { CONSTRUCTIONS } from './constructions';
import type { ConstructionId } from './constructions';
import type { Signal } from './lessons';
import type { GrammarLog } from './types';

/**
 * Welke constructie is vandaag het meest de moeite waard?
 *
 * In deze volgorde van gewicht:
 *   1. wat je in je lessen ontweek (dat zie je zelf niet) of fout deed
 *   2. waar je hier in de app steeds op struikelt
 *   3. wat volgens de planning toe is aan herhaling
 *   4. wat je nog nooit deed
 *
 * Oude signalen doven uit, en elk keer dat je er na die les aan werkte halveert
 * het gewicht. Anders blijft één slechte les maandenlang de route bepalen.
 */

export type GrammarStates = Partial<Record<ConstructionId, FsrsState>>;

export interface Ranked {
  id: ConstructionId;
  score: number;
  /** Waarom deze bovenaan staat, in één regel. */
  reason: string;
  lessonNeed: number;
}

const HALF_LIFE_DAYS = 30;
const WEIGHT = { avoided: 3, error: 2, used_well: -1.5 } as const;
/** Pas vanaf zoveel antwoorden zegt een percentage iets. */
const MIN_LOGS = 6;
const LOG_WINDOW = 20;

export interface Accuracy {
  share: number;
  count: number;
}

/** Aandeel in één keer goed over de laatste twintig antwoorden. */
export function accuracyOf(logs: GrammarLog[], id: ConstructionId): Accuracy {
  const recent = logs
    .filter(l => l.construction === id && l.attempt === 1)
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))
    .slice(0, LOG_WINDOW);
  if (recent.length === 0) return { share: 0, count: 0 };
  return { share: recent.filter(l => l.correct).length / recent.length, count: recent.length };
}

/** De dagen waarop aan een constructie is gewerkt, nieuwste eerst. */
function practiceDays(logs: GrammarLog[], id: ConstructionId): string[] {
  return [...new Set(logs.filter(l => l.construction === id).map(l => dayKeyOf(l.answeredAt)))]
    .sort()
    .reverse();
}

const times = (n: number, one: string, many: string) => (n === 1 ? one : many.replace('#', String(n)));

export function rankConstructions(
  states: GrammarStates, logs: GrammarLog[], signals: Signal[], today: string,
): Ranked[] {
  return CONSTRUCTIONS.map((c, index): Ranked => {
    const state = states[c.id];
    const days = practiceDays(logs, c.id);
    const own = signals.filter(s => s.construction === c.id);

    let lessonNeed = 0;
    for (const s of own) {
      const age = daysBetween(s.date, today);
      const worked = days.filter(d => d > s.date).length;
      lessonNeed += WEIGHT[s.type] * 2 ** (-age / HALF_LIFE_DAYS) * 0.5 ** worked;
    }

    const accuracy = accuracyOf(logs, c.id);
    const struggle = accuracy.count >= MIN_LOGS ? (1 - accuracy.share) * 4 : 0;

    const isNew = !state || state.stability == null;
    const due = !isNew && !!state.dueDate && state.dueDate <= today;
    const overdue = due ? daysBetween(state.dueDate!, today) : 0;

    let score = lessonNeed + struggle;
    if (due) score += 2 + Math.min(overdue / 7, 2);
    else if (isNew) score += 1.2;
    else score -= 3;
    // Net gedaan: morgen weer hetzelfde voelt als stilstaan.
    if (days[0] === today) score -= 100;
    else if (days[0] === addDays(today, -1)) score -= 4;
    // Bij gelijke stand de volgorde van de netkaart.
    score -= index * 0.02;

    const recentCount = (type: Signal['type']) =>
      own.filter(s => s.type === type && daysBetween(s.date, today) <= 60).length;
    const avoided = recentCount('avoided');
    const errors = recentCount('error');

    const reason =
      lessonNeed > 1 && avoided > 0
        ? times(avoided, 'Eén keer ontweken in je lessen', '# keer ontweken in je lessen')
        : lessonNeed > 1 && errors > 0
          ? times(errors, 'Eén fout in je lessen', '# fouten in je lessen')
          : struggle > 1.2
            ? `${Math.round(accuracy.share * 100)}% in één keer goed`
            : due
              ? 'Toe aan herhaling'
              : isNew
                ? 'Nog niet geoefend'
                : 'Alvast vooruit oefenen';

    return { id: c.id, score, reason, lessonNeed };
  }).sort((a, b) => b.score - a.score);
}
