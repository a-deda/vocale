import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { cleanExercise } from './ai';
import { check } from './grammar/match';

const gap = {
  kind: 'gap', prompt: 'Se avessi tempo,____ con te.', hint: 'venire, io', nl: 'Als ik tijd had, ging ik mee.',
  answer: 'verrei', accept: [], options: null, why: 'Na se avessi komt de condizionale.',
};

describe('AI-oefeningen controleren', () => {
  it('maakt van elke open plek dezelfde en zet het antwoord zelf bij de goede antwoorden', () => {
    const e = cleanExercise(gap)!;
    expect(e.prompt).toBe('Se avessi tempo, ___ con te.');
    expect(e.accept).toEqual(['verrei']);
    expect(check('verrei', e.accept).verdict).toBe('correct');
  });

  it('haalt patroontekens uit de tekst, zodat haakjes geen alternatief worden', () => {
    const e = cleanExercise({ ...gap, kind: 'translate', prompt: 'Ik kom (morgen).', answer: 'Vengo (domani)', accept: ['Domani {vengo}'] })!;
    expect(e.answer).toBe('Vengo domani');
    expect(e.accept).toEqual(['Vengo domani', 'Domani vengo']);
  });

  it.each([
    ['geen open plek', { ...gap, prompt: 'Se avessi tempo.' }],
    ['twee open plekken', { ...gap, prompt: '___ x ___' }],
    ['geen antwoord', { ...gap, answer: ' ' }],
    ['invulzin zonder aanwijzing', { ...gap, hint: null, nl: null }],
    ['keuze zonder het goede antwoord', { ...gap, kind: 'choose', options: ['vengo', 'venivo'] }],
    ['keuze met dubbele opties', { ...gap, kind: 'choose', options: ['verrei', 'Verrei', 'vengo'] }],
    ['ombouwen zonder opdracht', { ...gap, kind: 'transform', prompt: 'Vengo.', hint: '' }],
    ['onbekende soort', { ...gap, kind: 'order' }],
    ['geen object', 'x'],
  ])('weigert: %s', (_, raw) => {
    expect(cleanExercise(raw)).toBeNull();
  });
});
