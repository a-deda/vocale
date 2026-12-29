import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/fsrs';
import { CONSTRUCTIONS } from '@/lib/grammar/constructions';
import type { ConstructionId, TestedLevel } from '@/lib/grammar/constructions';
import type { GrammarLog } from '@/lib/grammar/types';
import { grammarLevel, levelRows, parseSpoken, rangeOf, rangeText, spokenLevel, topicsAt } from './level';

const TODAY = '2026-12-28';
let n = 0;
const log = (construction: ConstructionId, correct: boolean, over: Partial<GrammarLog> = {}): GrammarLog => ({
  id: `l${++n}`, construction, exerciseId: `e${n}`, source: 'bank', kind: 'gap', correct, attempt: 1,
  answer: '', responseMs: 4000, answeredAt: `${TODAY}T10:00:00`, ...over,
} as GrammarLog);
const topics = (level: TestedLevel) => CONSTRUCTIONS.filter(c => c.level === level).map(c => c.id);
/** Op elk onderwerp van dit niveau twee antwoorden, met dit aantal onderwerpen goed. */
const answers = (level: TestedLevel, right: number) =>
  topics(level).flatMap((id, i) => [log(id, i < right), log(id, i < right)]);
const of = (logs: GrammarLog[]) => grammarLevel(levelRows(logs, TODAY));

describe('het niveau van je grammatica', () => {
  it('zegt niets zonder genoeg antwoorden', () => {
    expect(of([])).toBeNull();
    expect(of([log('futuro', true), log('futuro', true), log('futuro', true), log('futuro', true)])).toBeNull();
  });

  it('klimt zolang alles eronder ook staat, met een plus als je er half bent', () => {
    const a2 = topicsAt('A2'), b1 = topicsAt('B1'), b2 = topicsAt('B2');
    expect(of(answers('A2', a2))).toEqual({ step: 'A2', more: true });
    expect(of([...answers('A2', a2), ...answers('B1', Math.ceil(b1 * 0.5))])).toEqual({ step: 'A2+', more: false });
    expect(of([...answers('A2', a2), ...answers('B1', 0)])).toEqual({ step: 'A2', more: false });
    expect(of([...answers('A2', a2), ...answers('B1', b1), ...answers('B2', Math.ceil(b2 * 0.5))])).toEqual({ step: 'B1+', more: false });
    expect(of([...answers('A2', a2), ...answers('B1', b1), ...answers('B2', b2)])).toEqual({ step: 'B2', more: true });
    expect(of([...answers('A2', 0), ...answers('B1', b1)])).toEqual({ step: 'A1', more: false });
  });

  it('noemt geen niveau dat je zelf niet gemeten hebt', () => {
    const b1 = topicsAt('B1'), b2 = topicsAt('B2');
    // B2 missen zegt niet dat je B1 beheerst; er half in zitten ook niet.
    expect(of(answers('B2', 1))).toBeNull();
    expect(of([...answers('B2', 1), log('futuro', true), log('gerundio', false)])).toBeNull();
    expect(of(answers('B2', Math.ceil(b2 * 0.5)))).toBeNull();
    expect(of(answers('B1', 0))).toBeNull();
    expect(of([...answers('B1', 0), ...answers('B2', b2)])).toBeNull();
    // Haal je een niveau wel, dan is een gat eronder geen bewijs tegen je.
    expect(of(answers('B1', b1))).toEqual({ step: 'B1', more: true });
    expect(of([...answers('B1', b1), ...answers('B2', 0)])).toEqual({ step: 'B1', more: false });
  });

  it('telt alleen wat iets bewijst', () => {
    const [id] = topics('A2');
    const asked = (logs: GrammarLog[]) => levelRows(logs, TODAY)[0].asked;
    expect(asked([
      log(id, true, { kind: 'choose' }), log(id, true, { attempt: 2 }), log(id, true, { source: 'lesson' }),
      log(id, true, { answeredAt: `${addDays(TODAY, -200)}T10:00:00` }),
    ])).toBe(0);
    // Dezelfde oefening een week later meet je geheugen; na een maand weer je kennis.
    const again = (days: number) => [
      log(id, true, { exerciseId: 'x', answeredAt: `${addDays(TODAY, -days)}T10:00:00` }), log(id, true, { exerciseId: 'x' }),
    ];
    expect(asked(again(7))).toBe(1);
    expect(asked(again(30))).toBe(2);
  });

  it('noemt je zwakste onderwerpen, en laat veel oefenen op één ding niet zwaarder wegen', () => {
    const [a, b, c] = topics('A2');
    const [row] = levelRows([...Array.from({ length: 20 }, () => log(a, true)), log(b, false), log(c, true)], TODAY);
    expect(row.share).toBeCloseTo(2 / 3);
    expect(row.weak).toEqual([b]);
  });
});

describe('het niveau van je spreken', () => {
  const raw = {
    overall: 'B1', next: 'Langere zinnen met congiuntivo.',
    range: { level: 'B1+', evidence: 'Praat over werk zonder hulp.' }, accuracy: { level: 'A2+', evidence: '' },
    fluency: { level: 'onzin' },
  };

  it('neemt alleen over wat klopt', () => {
    const spoken = parseSpoken(raw)!;
    expect(spoken.overall).toBe('B1');
    expect(spoken.aspects.map(a => [a.id, a.level])).toEqual([['range', 'B1+'], ['accuracy', 'A2+']]);
    expect(parseSpoken({ overall: 'B7' })).toBeNull();
    expect(parseSpoken(undefined)).toBeNull();
  });

  it('neemt de middelste van je laatste drie lessen', () => {
    const lesson = (date: string, overall: string) => ({ date, level: parseSpoken({ overall }) });
    expect(spokenLevel([])).toBeNull();
    expect(spokenLevel([lesson('2026-12-01', 'B1')])).toBe('B1');
    expect(spokenLevel([
      lesson('2026-12-20', 'B2+'), lesson('2026-12-10', 'B1'), lesson('2026-12-01', 'B1+'), lesson('2026-01-01', 'A1'),
      { date: '2026-12-27', level: null },
    ])).toBe('B1+');
  });
});

it('vat twee metingen samen in één bereik', () => {
  expect(rangeOf([null, null])).toBeNull();
  expect(rangeText(rangeOf(['B1+', 'A2'])!)).toBe('A2 tot B1+');
  expect(rangeText(rangeOf(['B1', null])!)).toBe('B1');
});
