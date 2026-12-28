/**
 * De twintig constructies waar de app grammatica in opdeelt.
 *
 * De ids zijn dezelfde als in aiuto, de app die lessen opneemt en ontleedt.
 * Daardoor komt een fout of een ontweken constructie uit een les vanzelf bij de
 * juiste halte terecht. Verander een id dus nooit aan één kant.
 *
 * Dit bestand is licht en mag overal geladen worden; uitleg en oefeningen staan
 * in ./bank en worden pas opgehaald als er echt geoefend wordt.
 */

export type LineId = 'congiuntivo' | 'ipotesi' | 'tempi' | 'pronomi' | 'frase';

export type ConstructionId =
  | 'congiuntivo_presente'
  | 'congiuntivo_passato'
  | 'congiuntivo_imperfetto'
  | 'periodo_ipotetico_1'
  | 'periodo_ipotetico_2'
  | 'periodo_ipotetico_3'
  | 'condizionale_presente'
  | 'condizionale_passato'
  | 'passato_prossimo_imperfetto'
  | 'trapassato_prossimo'
  | 'futuro'
  | 'pronomi_combinati'
  | 'ci_ne'
  | 'si_impersonale'
  | 'pronomi_relativi'
  | 'gerundio'
  | 'discorso_indiretto'
  | 'imperativo'
  | 'connettivi'
  | 'preposizioni';

export interface GrammarLine {
  id: LineId;
  /** Lijnnummer op de netkaart. */
  number: number;
  label: string;
  nl: string;
}

export interface Construction {
  id: ConstructionId;
  line: LineId;
  /** Italiaanse naam, zoals je hem in een grammaticaboek terugvindt. */
  label: string;
  /** Wat je ermee doet, in gewoon Nederlands. */
  nl: string;
  example: string;
}

export const LINES: GrammarLine[] = [
  { id: 'congiuntivo', number: 1, label: 'Congiuntivo', nl: 'Mening, wens en twijfel' },
  { id: 'ipotesi', number: 2, label: 'Ipotesi', nl: 'Als en zou' },
  { id: 'tempi', number: 3, label: 'Tempi', nl: 'Wanneer iets gebeurt' },
  { id: 'pronomi', number: 4, label: 'Pronomi', nl: 'Kleine woorden, groot verschil' },
  { id: 'frase', number: 5, label: 'Frase', nl: 'Zinnen aan elkaar maken' },
];

export const CONSTRUCTIONS: Construction[] = [
  {
    id: 'congiuntivo_presente', line: 'congiuntivo', label: 'Congiuntivo presente',
    nl: 'Wat iemand denkt, hoopt of wil', example: 'Penso che tu abbia ragione.',
  },
  {
    id: 'congiuntivo_passato', line: 'congiuntivo', label: 'Congiuntivo passato',
    nl: 'Wat iemand denkt over iets dat al gebeurd is', example: 'Credo che sia già partita.',
  },
  {
    id: 'congiuntivo_imperfetto', line: 'congiuntivo', label: 'Congiuntivo imperfetto',
    nl: 'Wat iemand dacht, of zou willen', example: 'Vorrei che tu venissi con noi.',
  },
  {
    id: 'condizionale_presente', line: 'ipotesi', label: 'Condizionale presente',
    nl: 'Zou: beleefd vragen, wensen, adviseren', example: 'Potresti aiutarmi?',
  },
  {
    id: 'condizionale_passato', line: 'ipotesi', label: 'Condizionale passato',
    nl: 'Had moeten, had gewild, zou gaan', example: 'Avrei dovuto chiamarti.',
  },
  {
    id: 'periodo_ipotetico_1', line: 'ipotesi', label: 'Periodo ipotetico, tipo 1',
    nl: 'Als dit gebeurt, dan dat: goed mogelijk', example: 'Se piove, restiamo a casa.',
  },
  {
    id: 'periodo_ipotetico_2', line: 'ipotesi', label: 'Periodo ipotetico, tipo 2',
    nl: 'Als ik tijd had, zou ik: denkbeeldig', example: 'Se avessi tempo, verrei.',
  },
  {
    id: 'periodo_ipotetico_3', line: 'ipotesi', label: 'Periodo ipotetico, tipo 3',
    nl: 'Als ik het geweten had: te laat', example: "Se l'avessi saputo, sarei venuto.",
  },
  {
    id: 'passato_prossimo_imperfetto', line: 'tempi', label: 'Passato prossimo of imperfetto',
    nl: 'Gebeurtenis tegenover achtergrond', example: 'Dormivo quando hai chiamato.',
  },
  {
    id: 'trapassato_prossimo', line: 'tempi', label: 'Trapassato prossimo',
    nl: 'Wat daarvóór al gebeurd was', example: 'Il treno era già partito.',
  },
  {
    id: 'futuro', line: 'tempi', label: 'Futuro',
    nl: 'Plannen, beloftes en vermoedens', example: 'Saranno le otto.',
  },
  {
    id: 'gerundio', line: 'tempi', label: 'Gerundio',
    nl: 'Aan het doen zijn, en door te doen', example: 'Sbagliando si impara.',
  },
  {
    id: 'imperativo', line: 'tempi', label: 'Imperativo',
    nl: 'Vragen, aansporen, de weg wijzen', example: 'Dimmelo, non avere paura!',
  },
  {
    id: 'pronomi_combinati', line: 'pronomi', label: 'Pronomi combinati',
    nl: 'Het aan mij, het aan hem', example: "Te lo dico domani.",
  },
  {
    id: 'ci_ne', line: 'pronomi', label: 'Ci en ne',
    nl: 'Erheen, eraan, ervan, er twee', example: 'Ne ho due e ci penso spesso.',
  },
  {
    id: 'si_impersonale', line: 'pronomi', label: 'Si impersonale',
    nl: 'Men, je, ze: iedereen dus', example: 'In Italia si cena tardi.',
  },
  {
    id: 'pronomi_relativi', line: 'pronomi', label: 'Pronomi relativi',
    nl: 'Die, dat, met wie, waarover', example: 'La ragazza con cui lavoro.',
  },
  {
    id: 'preposizioni', line: 'frase', label: 'Preposizioni',
    nl: 'In, op, naar, bij, sinds', example: 'Vado dal medico in centro.',
  },
  {
    id: 'connettivi', line: 'frase', label: 'Connettivi',
    nl: 'Hoewel, zodra, dus, terwijl', example: 'Siccome piove, resto qui.',
  },
  {
    id: 'discorso_indiretto', line: 'frase', label: 'Discorso indiretto',
    nl: 'Navertellen wat iemand zei', example: 'Ha detto che sarebbe venuta.',
  },
];

const BY_ID = new Map(CONSTRUCTIONS.map(c => [c.id, c]));
const LINE_BY_ID = new Map(LINES.map(l => [l.id, l]));

export function isConstructionId(value: unknown): value is ConstructionId {
  return typeof value === 'string' && BY_ID.has(value as ConstructionId);
}

export function construction(id: ConstructionId): Construction {
  return BY_ID.get(id)!;
}

export function lineOf(id: ConstructionId): GrammarLine {
  return LINE_BY_ID.get(construction(id).line)!;
}

export function constructionsOnLine(line: LineId): Construction[] {
  return CONSTRUCTIONS.filter(c => c.line === line);
}
