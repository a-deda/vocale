/**
 * De ringlijn: vierentwintig haltes, elk met zijn eigen soort woorden.
 *
 * De sleutel staat in de database bij elk woord (`words.category`) en bij elke
 * rit (`study_sessions.construction`). Verander hem dus nooit; de namen op de
 * borden mogen wel.
 */
export interface RingStop {
  key: string;
  /** Wat er op het haltebord staat. */
  name: string;
  /** Waar de woorden over gaan. */
  nl: string;
}

export const RING: RingStop[] = [
  { key: 'casa', name: 'Casa', nl: 'Wonen, kamers en meubels' },
  { key: 'faccende', name: 'Faccende', nl: 'Klusjes, spullen en gereedschap' },
  { key: 'cucina', name: 'Cucina', nl: 'Koken, eten en aan tafel' },
  { key: 'negozi', name: 'Negozi', nl: 'Winkelen, kleding en betalen' },
  { key: 'strada', name: 'Strada', nl: 'Rijden, lopen en de weg vinden' },
  { key: 'viaggio', name: 'Viaggio', nl: 'Op reis en vertraging' },
  { key: 'natura', name: 'Natura', nl: 'Buiten, dieren en het weer' },
  { key: 'sport', name: 'Sport', nl: 'Bewegen, spelen en winnen' },
  { key: 'corpo', name: 'Corpo', nl: 'Het lichaam en hoe je beweegt' },
  { key: 'medico', name: 'Medico', nl: 'Ziek zijn en beter worden' },
  { key: 'famiglia', name: 'Famiglia', nl: 'Familie, vrienden en buren' },
  { key: 'amore', name: 'Amore', nl: 'Liefde en relaties' },
  { key: 'feste', name: 'Feste', nl: 'Feest, uitgaan en gewoontes' },
  { key: 'teatro', name: 'Teatro', nl: 'Boeken, film en verhalen' },
  { key: 'scuola', name: 'Scuola', nl: 'Leren, lezen en begrijpen' },
  { key: 'lavoro', name: 'Lavoro', nl: 'Werk, plannen en afspraken' },
  { key: 'grafici', name: 'Numeri', nl: 'Cijfers, meer en minder' },
  { key: 'politica', name: 'Politica', nl: 'Bestuur en samenleving' },
  { key: 'storia', name: 'Storia', nl: 'Vroeger, oorlog en geloof' },
  { key: 'cronaca', name: 'Cronaca', nl: 'Nieuws, misdaad en recht' },
  { key: 'discutere', name: 'Discussione', nl: 'Je mening geven en overtuigen' },
  { key: 'tempo', name: 'Tempo', nl: 'Wanneer, hoe vaak en hoe lang' },
  { key: 'carattere', name: 'Carattere', nl: 'Hoe iemand is' },
  { key: 'emozioni', name: 'Emozioni', nl: 'Wat je voelt' },
];

const BY_KEY = new Map(RING.map(s => [s.key, s]));

export const ringStop = (key: string | null | undefined): RingStop | null => (key ? BY_KEY.get(key) ?? null : null);
