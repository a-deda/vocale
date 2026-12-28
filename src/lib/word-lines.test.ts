import { describe, expect, it } from 'vitest';
import { parseWordLine, parseWordLines } from './word-lines';

describe('parseWordLine', () => {
  it.each([
    ['effimero', 'effimero', ''],
    ['la resilienza - veerkracht', 'la resilienza', 'veerkracht'],
    ['la resilienza – veerkracht, taaiheid', 'la resilienza', 'veerkracht; taaiheid'],
    ['piano = langzaam; zachtjes', 'piano', 'langzaam; zachtjes'],
    ['semi-nuovo - bijna nieuw', 'semi-nuovo', 'bijna nieuw'],
    ['casa, huis', 'casa', 'huis'],
    ['casa-huis', 'casa', 'huis'],
    ['casa\thuis', 'casa', 'huis'],
    ['magari - was het maar zo, dan ging ik mee', 'magari', 'was het maar zo, dan ging ik mee'],
  ])('leest "%s"', (line, original, translation) => {
    expect(parseWordLine(line)).toEqual({ original, translation });
  });

  it('laat een streepje in het woord staan als er een ander scheidingsteken is', () => {
    expect(parseWordLine('semi-nuovo: bijna nieuw')).toEqual({ original: 'semi-nuovo', translation: 'bijna nieuw' });
  });

  it('slaat lege regels over', () => {
    expect(parseWordLines('casa\n\n  \nil gatto - kat')).toHaveLength(2);
  });
});
