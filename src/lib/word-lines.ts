/**
 * Een getypte of geplakte woordenlijst lezen: één woord per regel, vertaling erachter.
 *
 * Een streepje hoort soms bij het woord zelf ("semi-nuovo - bijna nieuw"), dus een
 * streepje met een spatie ernaast gaat voor. Twee betekenissen mogen met een komma;
 * in de woordenbank staan die met een puntkomma.
 */

export interface WordLine {
  original: string;
  translation: string;
}

const SEPARATORS = [/\t+/, /\s+[-–—=]\s+/, /\s+[-–—]|[-–—]\s+/, /\s*[=:]\s*/, /\s*[,;]\s*/, /[-–—]/];
const MAX_MEANING_WORDS = 3;

function meanings(text: string): string {
  if (text.includes(';')) return text.split(';').map(t => t.trim()).filter(Boolean).join('; ');
  const parts = text.split(/\s*[,/]\s*/).filter(Boolean);
  // Een komma midden in een zin is geen opsomming.
  const list = parts.length > 1 && parts.every(p => p.split(/\s+/).length <= MAX_MEANING_WORDS);
  return list ? parts.join('; ') : text;
}

export function parseWordLine(line: string): WordLine {
  const text = line.trim();
  for (const separator of SEPARATORS) {
    const match = separator.exec(text);
    if (!match || match.index === 0) continue;
    return {
      original: text.slice(0, match.index).trim(),
      translation: meanings(text.slice(match.index + match[0].length).trim()),
    };
  }
  return { original: text, translation: '' };
}

export function parseWordLines(text: string): WordLine[] {
  return text.split('\n').map(parseWordLine).filter(l => l.original !== '');
}
