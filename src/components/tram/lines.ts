import type { LineId } from '@/lib/grammar/constructions';
import { construction, LINES } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import type { StopId } from '@/lib/route';
import type { SessionKind } from '@/types/word';

/**
 * Welke kleur hoort bij welke lijn. Woorden rijden altijd oranje, elke groep
 * constructies heeft zijn eigen metrolijn, en je opgenomen lessen zijn het
 * donkere groen van de oude trams. Het teken staat er altijd bij, want kleur
 * alleen is niet genoeg.
 *
 * De klassen staan voluit, anders vindt Tailwind ze niet.
 */
export interface LineStyle {
  sign: string;
  /** Hoe een les op deze lijn heet; de kop voor schermlezers. */
  name: string;
  /** Vlak met de tekstkleur die erop leesbaar is, plus de passende focusrand. */
  panel: string;
  bg: string;
  stroke: string;
  fill: string;
  /** Gedempte tekst op het vlak. */
  soft: string;
  /** Lichte tekst op een donker vlak. */
  dark: boolean;
}

const light = (sign: string, name: string, bg: string, stroke: string, fill: string): LineStyle => ({
  sign, name, bg, stroke, fill, panel: `${bg} text-ink on-light`, soft: 'text-ink/80', dark: false,
});
const dark = (sign: string, name: string, bg: string, stroke: string, fill: string): LineStyle => ({
  sign, name, bg, stroke, fill, panel: `${bg} text-sheet on-dark`, soft: 'text-sheet/85', dark: true,
});

export const PAROLE = light('P', 'Woordles', 'bg-arancio', 'stroke-arancio', 'fill-arancio');
export const LEZIONE = dark('L', 'Oefenen uit je lessen', 'bg-tramgroen', 'stroke-tramgroen', 'fill-tramgroen');
export const RIPASSO = dark('R', 'Door elkaar oefenen', 'bg-ink', 'stroke-ink', 'fill-ink');
export const CAPOLINEA = dark('C', 'Weekles', 'rubber', 'stroke-ink', 'fill-ink');

const GRAMMAR: Record<LineId, LineStyle> = {
  congiuntivo: dark('1', 'Grammaticales', 'bg-blu', 'stroke-blu', 'fill-blu'),
  ipotesi: light('2', 'Grammaticales', 'bg-lilla', 'stroke-lilla', 'fill-lilla'),
  tempi: light('3', 'Grammaticales', 'bg-giallo', 'stroke-giallo', 'fill-giallo'),
  pronomi: light('4', 'Grammaticales', 'bg-celeste', 'stroke-celeste', 'fill-celeste'),
  frase: dark('5', 'Grammaticales', 'bg-bruno', 'stroke-bruno', 'fill-bruno'),
};

export const grammarLine = (id: LineId): LineStyle => GRAMMAR[id];
export const lineOfConstruction = (id: ConstructionId): LineStyle => GRAMMAR[construction(id).line];
export const lineName = (id: ConstructionId): string => {
  const line = LINES.find(l => l.id === construction(id).line)!;
  return `Lijn ${line.number}, ${line.label}`;
};

export function lineOfStop(id: StopId, topic?: ConstructionId): LineStyle {
  switch (id) {
    case 'parole': return PAROLE;
    case 'lezione': return LEZIONE;
    case 'ripasso': return RIPASSO;
    case 'grammatica': return topic ? lineOfConstruction(topic) : GRAMMAR.congiuntivo;
  }
}

export function lineOfSession(kind: SessionKind, topic?: ConstructionId | null): LineStyle {
  switch (kind) {
    case 'words': return PAROLE;
    case 'lesson': return LEZIONE;
    case 'mix': return RIPASSO;
    case 'deep': return CAPOLINEA;
    case 'grammar': return topic ? lineOfConstruction(topic) : GRAMMAR.congiuntivo;
  }
}
