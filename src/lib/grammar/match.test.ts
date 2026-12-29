import { describe, expect, it } from 'vitest';
import { check } from './match';
import { shown, variants } from './pattern';

describe('de patroontaal', () => {
  it('toont de eerste keuze, laat (...) weg en houdt [...] erin', () => {
    expect(shown('{Penso|Credo} che (lui) sia [già] qui.')).toBe('Penso che sia già qui.');
  });

  it('maakt alle combinaties', () => {
    expect(variants('{a|b} (c)')).toEqual(['a', 'a c', 'b', 'b c']);
  });

  it("plakt l' aan het volgende woord, maar laat po' los", () => {
    expect(shown("L' {hotel|albergo} è un po' caro")).toBe("L'hotel è un po' caro");
  });
});

describe('de nakijker', () => {
  it('trapt niet over hoofdletters, leestekens en rechte of kromme apostroffen', () => {
    expect(check('se avessi tempo verrei', ['Se avessi tempo, verrei.']).verdict).toBe('correct');
    expect(check('L’avevo dimenticato', ["L'avevo dimenticato."]).verdict).toBe('correct');
  });

  it('rekent een vergeten accent goed, maar zegt het wel', () => {
    expect(check('e gia partito', ['È già partito.'])).toMatchObject({ verdict: 'almost', note: 'accent' });
    expect(check("perche'", ['perché'])).toMatchObject({ verdict: 'almost', note: 'accent' });
  });

  it('vergeeft een tikfout in de stam', () => {
    expect(check('preprarando', ['preparando'])).toMatchObject({ verdict: 'almost', note: 'typo' });
  });

  it.each([
    ['parleremo', 'parleremmo'],
    ['parlerei', 'parlerai'],
    ['andato', 'andata'],
    ['abbia', 'abbi'],
    ['avesse', 'avessi'],
    ['fossi', 'fosse'],
    ['mangiano', 'mangino'],
    ['date', 'dato'],
    ['dormivano', 'dormivamo'],
    ['parlassimo', 'parlassino'],
  ])('vergeeft nooit een verkeerde uitgang: %s voor %s', (given, wanted) => {
    expect(check(given, [wanted]).verdict).toBe('wrong');
  });

  it.each([
    ['ad', 'a', ' amare il freddo.', 'correct'],
    ['a', 'ad', ' amare il freddo.', 'correct'],
    ['ed', 'e', ' Elena.', 'correct'],
    ['fra', 'tra', ' un mese.', 'correct'],
    ['ad', 'a', ' Roma domani.', 'wrong'],
    ['ed', 'e', ' Marta.', 'wrong'],
    ['di', 'a', ' amare il freddo.', 'wrong'],
  ])('rekent %s voor %s bij "___%s" als %s', (given, wanted, after, verdict) => {
    expect(check(given, [wanted], after).verdict).toBe(verdict);
  });

  it('laat op de open plek staan wat jij schreef als dat ook goed is', () => {
    expect(check('ad', ['a'], ' amare il freddo.').closest).toBe('ad');
  });

  it('valt ook in een hele zin niet over ad en fra', () => {
    expect(check('comincio ad amare il freddo', ['Comincio a amare il freddo.'])).toEqual({ verdict: 'correct', closest: 'Comincio a amare il freddo.' });
    expect(check('Torno fra un mese', ['Torno tra un mese.']).verdict).toBe('correct');
    expect(check('Vado ad Roma', ['Vado a Roma.']).verdict).toBe('wrong');
  });

  it('rekent een leeg antwoord fout', () => {
    expect(check('   ', ['sia'])).toEqual({ verdict: 'wrong', closest: 'sia' });
  });

  it('laat de goedgekeurde vorm zien waar je het dichtst bij zat', () => {
    const accept = ['{Cerco di|Provo a} imparare italiano.'];
    expect(check('provo di imparare italiano', accept).closest).toMatch(/imparare italiano/);
    expect(check('provo a imparo italiano', accept).closest).toBe('Provo a imparare italiano.');
  });
});
