export interface Word {
  id: string;
  original: string; // Italian word
  translation: string; // Dutch translation
  phonetic?: string;
  category?: string;
  partOfSpeech?: string;
  exampleSentence?: string;
  notes?: string;
  // SM-2 velden (legacy, niet meer gebruikt voor planning)
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReview: string;
  lastReview?: string;
  // Meta
  createdAt: string;
  status: 'new' | 'learning' | 'review' | 'stable';
  autoTranslated: boolean;
  consecutiveErrors: number;
}

/**
 * words   woorden herhalen
 * grammar korte les over één constructie
 * lesson  korte les met de fouten uit een opgenomen les
 * mix     korte les dwars door alles wat je al oefende
 * deep    de weekles
 */
export type SessionKind = 'words' | 'grammar' | 'lesson' | 'mix' | 'deep';

export interface StudySession {
  id: string;
  date: string;
  /** Aantal woorden, of bij grammatica het aantal oefeningen. */
  wordsStudied: number;
  correct: number;
  incorrect: number;
  duration: number; // seconds
  /** Ontbreekt op sessies van vóór de grammatica; dat waren altijd woorden. */
  kind?: SessionKind;
  /** Het onderwerp van een grammaticales. */
  construction?: string | null;
  /** Alleen een afgemaakte les telt voor de reeks. Ontbreekt: afgemaakt. */
  completed?: boolean;
}

export interface UserStats {
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string | null;
  totalWordsLearned: number;
  totalSessions: number;
  dailyGoal: number;
  streakFreezes: number;
  freezesEarnedAtStreak: number;
}

export type Difficulty = 'easy' | 'good' | 'hard' | 'again';
