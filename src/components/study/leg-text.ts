import type { LegForm } from '@/lib/ring/legs';

/** Hoe een stuk van de rit heet, en wat je er doet. */
export const LEG_TEXT: Record<LegForm, { name: string; about: string }> = {
  zinnen:   { name: 'Zinnen', about: 'Woorden van deze halte, op hun plek in een zin.' },
  snel:     { name: 'Snelrit', about: 'Losse woorden van alle haltes. Typ het hele woord, dan komt vanzelf het volgende.' },
  struikel: { name: 'Struikelwoorden', about: 'Woorden die vaak misgingen. Eerst los, daarna in een zin.' },
  rangeren: { name: 'Rangeren', about: 'De rest van deze halte, daarna zinnen op volgorde zetten.' },
  woord:    { name: 'Eén woord', about: 'Los en in zinnen, met een paar andere ertussen.' },
};
