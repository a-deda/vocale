import type { ConstructionId } from './constructions';

/**
 * gap       vul het ontbrekende stuk in (getypt)
 * choose    kies uit drie vormen
 * order     leg de zin op volgorde
 * transform bouw een zin om volgens een opdracht (getypt)
 * translate schrijf de Italiaanse zin (getypt)
 */
export type ExerciseKind = 'gap' | 'choose' | 'order' | 'transform' | 'translate';

/**
 * bank    vaste oefening die met de app meekomt
 * lesson  afgeleid van een fout of ontweken moment in een les (aiuto)
 * own     zelf ingevoerde fout
 * ai      gemaakt door de AI rond je eigen fouten
 * words   een zin met woorden uit je eigen lijst
 */
export type ExerciseSource = 'bank' | 'lesson' | 'own' | 'ai' | 'words';

export interface Exercise {
  id: string;
  /** Null bij een lesfout die onder geen van de twintig constructies valt. */
  construction: ConstructionId | null;
  kind: ExerciseKind;
  source: ExerciseSource;
  /** Wat er op het bord staat. Bij gap staat ___ op de open plek. */
  prompt: string;
  /** Extra aanwijzing: het hele werkwoord, de persoon, een beginstuk. */
  hint?: string;
  /** Nederlandse vertaling van de hele zin. */
  nl?: string;
  /** Het antwoord zoals je het na afloop te zien krijgt. */
  answer: string;
  /** Alle goedgekeurde schrijfwijzen, in dezelfde patroontaal als `answer`. */
  accept: string[];
  /** Alleen bij choose. */
  options?: string[];
  /** Eén of twee zinnen over waarom het zo is. */
  why?: string;
  /** Waar deze oefening vandaan komt, als dat iets toevoegt: "Uit je les van 12 dec". */
  origin?: string;
}

/** Eén antwoord, zoals het in de historie landt. */
export interface GrammarLog {
  id: string;
  construction: ConstructionId | null;
  exerciseId: string;
  source: ExerciseSource;
  kind: ExerciseKind;
  /** Meteen goed, bij de eerste poging in deze les. */
  correct: boolean;
  /** 1 bij de eerste poging; hoger als de oefening binnen de les terugkwam. */
  attempt: number;
  answer: string;
  responseMs: number | null;
  answeredAt: string;
}

export interface FormsTable {
  caption: string;
  head: string[];
  rows: string[][];
}

export interface Trap {
  wrong: string;
  right: string;
  why: string;
}

export interface WritingPrompt {
  prompt: string;
  model: string;
}

export interface Theory {
  /** Wanneer je dit nodig hebt. */
  when: string;
  /** Hoe je het maakt. */
  how: string;
  forms: FormsTable[];
  /** Woorden die deze constructie aankondigen. */
  signals?: string[];
  /** Fouten die Nederlandstaligen vaak maken. */
  traps: Trap[];
  examples: { it: string; nl: string }[];
}

export interface ConstructionModule {
  id: ConstructionId;
  theory: Theory;
  exercises: Exercise[];
  writing: WritingPrompt[];
}
