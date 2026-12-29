import { describe, expect, it } from 'vitest';
import { tidySpeech } from './tidy';

describe('gesproken tekst opschonen', () => {
  it.each([
    ['vorrei vorrei vorrei prenotare', 'Vorrei prenotare'],
    ['Non mi piace, non mi piace il mare', 'Non mi piace il mare'],
    ['Ehm, abbiamo eh due gatti', 'Abbiamo due gatti'],
    ['Questa questa sera usciamo', 'Questa sera usciamo'],
    ["C'è c'è sempre traffico", "C'è sempre traffico"],
    ['Compro un 1 giornale', 'Compro un giornale'],
    ['Andiamo al... Alla spiaggia', 'Andiamo alla spiaggia'],
    ["Ho visto il... L'altro film", "Ho visto l'altro film"],
    ['La la… La valigia è pesante', 'La valigia è pesante'],
  ])('haalt de hapering uit "%s"', (heard, clean) => {
    expect(tidySpeech(heard)).toBe(clean);
  });

  it.each([
    'Cammina piano piano verso casa',
    'A poco a poco imparo a nuotare',
    'Quasi quasi resto qui',
    'Vado a casa. Casa mia è vicina',
    'Parlo con... la vicina di sopra',
    'Vengo da... Firenze',
    'Ho 1 gatto e 2 cani',
  ])('blijft van gewoon Italiaans af: "%s"', (sentence) => {
    expect(tidySpeech(sentence)).toBe(sentence);
  });

  it('laat staan wat in de verbeterde zin ook dubbel staat', () => {
    expect(tidySpeech('Era un vino buono buono', 'Era un vino buono buono')).toBe('Era un vino buono buono');
    expect(tidySpeech('Era un vino buono buono')).toBe('Era un vino buono');
  });

  it('raakt de fout zelf niet aan, en doet de tweede keer niets meer', () => {
    const clean = tidySpeech('ieri ieri ho andato al al cinema');
    expect(clean).toBe('Ieri ho andato al cinema');
    expect(tidySpeech(clean)).toBe(clean);
    expect(tidySpeech('')).toBe('');
  });
});
