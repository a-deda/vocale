import type { LegForm, RideKind } from '@/lib/ring/legs';

/** Hoe een stuk van de rit heet, en wat je er doet. */
export const LEG_TEXT: Record<LegForm, { name: string; about: string }> = {
  zinnen:     { name: 'In een zin', about: 'Woorden op hun plek in een zin.' },
  rangeren:   { name: 'Zinnen', about: 'Woorden in een zin, en daarna een paar zinnen op volgorde.' },
  snel:       { name: 'Snelrit', about: 'Losse woorden. Typ het hele woord, dan komt vanzelf het volgende.' },
  struikel:   { name: 'Struikelwoorden', about: 'Woorden die vaak misgingen. Eerst los, daarna in een zin.' },
  grammatica: { name: 'Grammatica', about: 'Een paar vragen over één onderwerp.' },
  woord:      { name: 'Eén woord', about: 'Los en in zinnen, met een paar andere ertussen.' },
};

/** Het bord boven het eindscherm. */
export const RIDE_DONE: Record<Exclude<RideKind, 'thema' | 'woord'>, string> = {
  dag: 'Rit gereden',
  les: 'Je les geoefend',
  snel: 'Snelrit gereden',
  struikel: 'Struikelwoorden geoefend',
};
