import type { Exercise } from './types';
import { normalize, plainText } from './match';
import { variants } from './pattern';

/** Tekst van buiten (lessen, eigen invoer, AI) mag geen patroontekens bevatten. */
export function literal(text: string): string {
  return text
    .replace(/[{}()[\]|]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

/**
 * Is deze oefening speelbaar? De vaste bank wordt door tests bewaakt; wat uit de
 * AI of uit de database komt, wordt hier gecontroleerd voordat je het te zien
 * krijgt. Liever een oefening minder dan een die je niet goed kunt maken.
 */
export function isPlayable(e: Exercise): boolean {
  if (!e.id || !e.prompt?.trim() || !e.answer?.trim()) return false;
  if (!Array.isArray(e.accept) || e.accept.length === 0) return false;
  if (e.accept.some(a => typeof a !== 'string' || !a.trim())) return false;

  const holes = e.prompt.split('___').length - 1;
  switch (e.kind) {
    case 'gap':
      return holes === 1 && normalize(e.answer).split(' ').length <= 6;
    case 'choose': {
      if (holes > 1 || !e.options || e.options.length < 2 || e.options.length > 4) return false;
      // Met "a" en "ad" ernaast zijn er twee goede knoppen.
      const plain = (o: string) => plainText(o, e.prompt.split('___')[1]);
      if (new Set(e.options.map(plain)).size !== e.options.length) return false;
      const right = new Set(e.accept.flatMap(variants).map(plain));
      return e.options.filter(o => right.has(plain(o))).length === 1;
    }
    case 'order': {
      const words = normalize(e.answer).split(' ');
      return holes === 0 && words.length >= 3 && words.length <= 16;
    }
    case 'transform':
    case 'translate':
      return holes === 0;
    default:
      return false;
  }
}
