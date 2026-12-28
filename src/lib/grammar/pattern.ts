/**
 * Kleine patroontaal voor antwoorden. Een Italiaanse zin heeft bijna altijd
 * meer dan één goede vorm; die allemaal uitschrijven is onleesbaar en je vergeet
 * er altijd een.
 *
 *   {penso|credo}   één van deze; de eerste is de getoonde vorm
 *   (loro)          mag erbij, wordt niet getoond
 *   [tu]            mag weg, wordt wel getoond
 *
 * Haakjes mogen niet genest worden. Dat houdt de ontleder klein en de
 * oefenbank leesbaar.
 */

interface Part {
  options: string[];
  shown: string;
}

/** Bovengrens op het aantal varianten, zodat een slordig patroon niet ontploft. */
const MAX_VARIANTS = 600;

function parse(pattern: string): Part[] {
  const parts: Part[] = [];
  const re = /\{([^{}]*)\}|\(([^()]*)\)|\[([^[\]]*)\]/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(pattern))) {
    if (match.index > last) {
      const text = pattern.slice(last, match.index);
      parts.push({ options: [text], shown: text });
    }
    if (match[1] !== undefined) {
      const options = match[1].split('|');
      parts.push({ options, shown: options[0] });
    } else if (match[2] !== undefined) {
      parts.push({ options: ['', match[2]], shown: '' });
    } else {
      parts.push({ options: [match[3], ''], shown: match[3] });
    }
    last = match.index + match[0].length;
  }
  if (last < pattern.length) {
    const text = pattern.slice(last);
    parts.push({ options: [text], shown: text });
  }
  return parts;
}

function tidy(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    // Een weggelaten klinker plakt aan het volgende woord: l' + italiano. Bij
    // po', va' en di' hoort de spatie juist te blijven staan.
    .replace(/([lcdmtsvn]')\s+(?=[a-zà-ù])/gi, '$1')
    .trim();
}

/** De vorm die je na afloop te zien krijgt. */
export function shown(pattern: string): string {
  return tidy(parse(pattern).map(p => p.shown).join(''));
}

/** Alle vormen die het patroon goedkeurt. */
export function variants(pattern: string): string[] {
  let out = [''];
  for (const part of parse(pattern)) {
    const next: string[] = [];
    for (const head of out) {
      for (const option of part.options) {
        next.push(head + option);
        if (next.length >= MAX_VARIANTS) break;
      }
      if (next.length >= MAX_VARIANTS) break;
    }
    out = next;
  }
  return [...new Set(out.map(tidy))];
}
