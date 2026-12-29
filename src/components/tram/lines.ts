import { Clock, Flag, Languages, Link2, MessageCircleQuestion, MessagesSquare, Replace, Shuffle, Split, TrafficCone, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { LineId } from '@/lib/grammar/constructions';
import { construction, LINES } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';

/**
 * Welke kleur hoort bij welke lijn. Woorden rijden altijd oranje, elke groep
 * constructies heeft zijn eigen metrolijn, en je opgenomen lessen zijn het
 * donkere groen van de oude trams. Het icoon staat er altijd bij, want kleur
 * alleen is niet genoeg. Een letter of cijfer in een cirkel doen we niet: dat
 * leest als een profielfoto die nog ontbreekt.
 *
 * De klassen staan voluit, anders vindt Tailwind ze niet.
 */
export interface LineStyle {
  icon: LucideIcon;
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

const light = (icon: LucideIcon, name: string, bg: string, stroke: string, fill: string): LineStyle => ({
  icon, name, bg, stroke, fill, panel: `${bg} text-ink on-light`, soft: 'text-ink/80', dark: false,
});
const dark = (icon: LucideIcon, name: string, bg: string, stroke: string, fill: string): LineStyle => ({
  icon, name, bg, stroke, fill, panel: `${bg} text-sheet on-dark`, soft: 'text-sheet/85', dark: true,
});

export const PAROLE = light(Languages, 'Woordles', 'bg-arancio', 'stroke-arancio', 'fill-arancio');
/** Twee manieren om los woorden te oefenen: dezelfde lijn, een eigen teken. */
export const SNELRIT: LineStyle = { ...PAROLE, icon: Zap, name: 'Snelrit' };
export const STRUIKEL: LineStyle = { ...PAROLE, icon: TrafficCone, name: 'Struikelwoorden' };
export const LEZIONE = dark(MessagesSquare, 'Oefenen uit je lessen', 'bg-tramgroen', 'stroke-tramgroen', 'fill-tramgroen');
export const RIPASSO = dark(Shuffle, 'Door elkaar oefenen', 'bg-ink', 'stroke-ink', 'fill-ink');
export const CAPOLINEA = dark(Flag, 'Weekles', 'rubber', 'stroke-ink', 'fill-ink');

const GRAMMAR: Record<LineId, LineStyle> = {
  congiuntivo: dark(MessageCircleQuestion, 'Grammaticales', 'bg-blu', 'stroke-blu', 'fill-blu'),
  ipotesi: light(Split, 'Grammaticales', 'bg-lilla', 'stroke-lilla', 'fill-lilla'),
  tempi: light(Clock, 'Grammaticales', 'bg-giallo', 'stroke-giallo', 'fill-giallo'),
  pronomi: light(Replace, 'Grammaticales', 'bg-celeste', 'stroke-celeste', 'fill-celeste'),
  frase: dark(Link2, 'Grammaticales', 'bg-bruno', 'stroke-bruno', 'fill-bruno'),
};

export const grammarLine = (id: LineId): LineStyle => GRAMMAR[id];
export const lineOfConstruction = (id: ConstructionId): LineStyle => GRAMMAR[construction(id).line];
export const lineName = (id: ConstructionId): string =>
  `Lijn ${LINES.find(l => l.id === construction(id).line)!.label}`;
