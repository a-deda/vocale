import { describe, expect, it } from 'vitest';
import { CONSTRUCTIONS, LINES, constructionsOnLine } from '../constructions';
import { check, normalize } from '../match';
import { shown, variants } from '../pattern';
import { BANK, BANK_EXERCISES } from './index';

const modules = CONSTRUCTIONS.map(c => BANK[c.id]);

describe('de oefenbank', () => {
  it('heeft voor elke constructie uitleg, valkuilen, oefeningen en schrijfopdrachten', () => {
    for (const m of modules) {
      expect(m.theory.when.length, m.id).toBeGreaterThan(20);
      expect(m.theory.how.length, m.id).toBeGreaterThan(20);
      expect(m.theory.forms.length, m.id).toBeGreaterThan(0);
      expect(m.theory.traps.length, m.id).toBe(3);
      expect(m.theory.examples.length, m.id).toBeGreaterThanOrEqual(2);
      expect(m.exercises.length, m.id).toBeGreaterThanOrEqual(19);
      expect(m.writing.length, m.id).toBeGreaterThanOrEqual(2);
      expect(m.exercises.every(e => e.construction === m.id), m.id).toBe(true);
    }
  });

  it('dekt elke soort oefening per constructie', () => {
    for (const m of modules) {
      const count = (kind: string) => m.exercises.filter(e => e.kind === kind).length;
      expect(count('gap'), m.id).toBeGreaterThanOrEqual(6);
      expect(count('choose'), m.id).toBeGreaterThanOrEqual(4);
      expect(count('order'), m.id).toBeGreaterThanOrEqual(3);
      expect(count('transform'), m.id).toBeGreaterThanOrEqual(2);
      expect(count('translate'), m.id).toBeGreaterThanOrEqual(4);
    }
  });

  it('geeft elke oefening een eigen id', () => {
    expect(new Set(BANK_EXERCISES.map(e => e.id)).size).toBe(BANK_EXERCISES.length);
  });

  it('heeft formulieren met rechte rijen', () => {
    for (const m of modules) for (const f of m.theory.forms) for (const row of f.rows) {
      expect(row.length, `${m.id}: ${f.caption}: ${row[0]}`).toBe(f.head.length);
    }
  });

  it('keurt elke eigen variant goed en laat geen patroontekens zien', () => {
    for (const e of BANK_EXERCISES) {
      expect(e.answer, e.prompt).toBe(shown(e.accept[0]));
      expect(e.answer, e.prompt).not.toMatch(/[{}()[\]|]/);
      expect(e.why, e.prompt).toBeTruthy();
      for (const v of e.accept.flatMap(variants)) {
        expect(v, e.prompt).not.toMatch(/ {2}|[{}[\]|]/);
        expect(check(v, e.accept).verdict, `${e.prompt} -> ${v}`).toBe('correct');
      }
    }
  });

  it('heeft precies één open plek waar dat hoort', () => {
    for (const e of BANK_EXERCISES) {
      const holes = e.prompt.split('___').length - 1;
      expect(holes, e.prompt).toBe(e.kind === 'gap' || e.kind === 'choose' ? 1 : 0);
      if (e.kind === 'gap') expect(e.hint, e.prompt).toBeTruthy();
      if (e.kind !== 'transform' && e.kind !== 'translate') expect(e.nl, e.prompt).toBeTruthy();
    }
  });

  it('heeft drie verschillende opties, waarvan alleen de eerste klopt', () => {
    for (const e of BANK_EXERCISES.filter(x => x.kind === 'choose')) {
      expect(new Set(e.options!.map(normalize)).size, e.prompt).toBe(3);
      expect(e.options![0]).toBe(e.answer);
      expect(e.options!.filter(o => e.accept.includes(o)), e.prompt).toHaveLength(1);
    }
  });

  it('laat bij volgordes alleen dezelfde woorden in een andere volgorde toe', () => {
    const bag = (s: string) => normalize(s).split(' ').sort().join(' ');
    for (const e of BANK_EXERCISES.filter(x => x.kind === 'order')) {
      expect(e.answer.split(' ').length, e.answer).toBeGreaterThanOrEqual(4);
      expect(e.answer, e.answer).not.toMatch(/[.,!?]/);
      for (const v of e.accept.flatMap(variants)) expect(bag(v), v).toBe(bag(e.answer));
    }
  });

  it('gebruikt geen gedachtestrepen', () => {
    expect(JSON.stringify(BANK)).not.toMatch(/[\u2013\u2014]/);
  });

  it('heeft op elke lijn minstens drie haltes', () => {
    for (const line of LINES) expect(constructionsOnLine(line.id).length).toBeGreaterThanOrEqual(3);
    expect(CONSTRUCTIONS).toHaveLength(20);
  });
});
