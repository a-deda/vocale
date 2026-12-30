import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { StudySession, Word } from '@/types/word';

/**
 * Rookproef voor alle schermen: elk scherm draait met een echte grammaticalaag
 * bovenop een nagemaakte database, en moet de afgeleide cijfers ook echt tonen.
 */

const TODAY = '2026-07-30'; // een donderdag

function makeWord(over: Partial<Word> & { id: string }): Word {
  return {
    original: 'la chiave', translation: 'de sleutel',
    easeFactor: 2.5, interval: 0, repetitions: 0,
    nextReview: `${TODAY}T00:00:00.000Z`, createdAt: '2026-01-01T00:00:00.000Z',
    status: 'review', autoTranslated: false, consecutiveErrors: 0,
    ...over,
  };
}

type Row = Record<string, unknown>;
const H = vi.hoisted(() => ({
  store: {} as Record<string, unknown>,
  /** Tabel → rijen, of `null` als de tabel niet bestaat. */
  tables: {} as Record<string, Record<string, unknown>[] | null>,
  upserts: [] as { table: string; rows: Record<string, unknown>[] }[],
}));

vi.mock('@/components/StoreProvider', () => ({ useStore: () => H.store }));
vi.mock('@/lib/ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/ai')>()),
  aiStatus: () => Promise.resolve('off'),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }),
      getSession: () => Promise.resolve({ data: { session: null } }),
      updateUser: () => Promise.resolve({ error: null }),
      signOut: () => Promise.resolve(),
    },
    from: (table: string) => {
      const rows = H.tables[table];
      const result = rows === null
        ? { data: null, error: { code: 'PGRST205', message: `Could not find the table 'public.${table}'` }, count: null }
        : { data: rows ?? [], error: null, count: rows?.length ?? 0 };
      const chain: Record<string, unknown> = {
        then: (ok: (r: unknown) => unknown, no: (e: unknown) => unknown) => Promise.resolve(result).then(ok, no),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        upsert: (sent: Row[]) => { H.upserts.push({ table, rows: sent }); return Promise.resolve({ error: null }); },
      };
      for (const step of ['select', 'eq', 'in', 'or', 'order', 'limit', 'range', 'delete']) chain[step] = () => chain;
      return chain;
    },
  },
}));
vi.mock('@/lib/store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/store')>()),
  localDateKey: () => TODAY,
}));

import { GrammarProvider } from '@/components/GrammarProvider';
import AddWords from '@/pages/AddWords';
import Construction from '@/pages/Construction';
import Grammar from '@/pages/Grammar';
import Lesson from '@/pages/Lesson';
import LessonDetail from '@/pages/LessonDetail';
import Lessons from '@/pages/Lessons';
import Menu from '@/pages/Menu';
import Stats from '@/pages/Stats';
import Terminus from '@/pages/Terminus';
import Today from '@/pages/Today';
import Level from '@/pages/Level';
import Theme from '@/pages/Theme';
import Study from '@/pages/Study';
import WordPage from '@/pages/WordPage';
import Words from '@/pages/Words';

const session = (over: Partial<StudySession>): StudySession => ({
  id: 's1', date: `${TODAY}T09:00:00.000Z`, wordsStudied: 10, correct: 8, incorrect: 2, duration: 300, ...over,
});

const LESSON = {
  id: 'les-1', started_at: '2026-07-28T17:00:00.000Z', duration_s: 1800, topic: 'Weekend',
  analysis: {
    errors: [{ said: 'Penso che è tardi', correct: 'Penso che sia tardi', explanation: 'Na "penso che" volgt de congiuntivo.', construction: 'congiuntivo_presente' }],
    avoided: [], strengths: [], vocabulary: [],
  },
};

const wrongOn = (id: string, days: string[]) =>
  days.map(day => ({ card_id: id, grade: 1, reviewed_at: `${day}T10:00:00.000Z` }));

/** Eén vervallen woord, één actief, één verankerd, één gloednieuw. */
beforeEach(() => {
  localStorage.clear();
  H.tables = { lessons: [] };
  H.upserts = [];
  H.store = {
    userId: 'u1', loading: false,
    words: [
      makeWord({ id: 'w1', original: 'la soglia',    translation: 'de drempel' }),
      makeWord({ id: 'w2', original: 'sciupare',     translation: 'verkwisten' }),
      makeWord({ id: 'w3', original: 'sfiorare',     translation: 'aanstippen' }),
      makeWord({ id: 'w4', original: 'il rimpianto', translation: 'de spijt', status: 'new' }),
    ],
    fsrsStates: {
      // 20 dagen niet gezien bij stabiliteit 3 → retrievability ~62% → wankel.
      w1: { typed_nl_it: { stability: 3,   difficulty: 5, dueDate: '2026-07-20', lastReviewedAt: '2026-07-10T10:00:00.000Z' } },
      // Vervalt vandaag.
      w2: { typed_nl_it: { stability: 12,  difficulty: 5, dueDate: TODAY,        lastReviewedAt: '2026-07-18T10:00:00.000Z' } },
      // Ruim boven de verankerdrempel van 90 dagen.
      w3: { typed_nl_it: { stability: 140, difficulty: 4, dueDate: '2026-11-01', lastReviewedAt: '2026-07-29T10:00:00.000Z' } },
    },
    sessions: [session({ id: 's0', date: '2026-07-29T09:00:00.000Z' })],
    reviewLogs: [
      { cardId: 'w3', mode: 'typed_nl_it', grade: 3, sBefore: 70, sAfter: 140, reviewedAt: '2026-07-29T10:00:00.000Z', responseMs: 4800 },
    ],
    stats: {
      currentStreak: 6, longestStreak: 9, lastStudyDate: '2026-07-29', totalWordsLearned: 8,
      totalSessions: 1, dailyGoal: 24, streakFreezes: 1, freezesEarnedAtStreak: 0,
    },
    updateWord: vi.fn(), deleteWord: vi.fn(), addWords: vi.fn(() => Promise.resolve(true)),
    updateStats: vi.fn(), autoTranslate: vi.fn(() => Promise.resolve({})),
    addSession: vi.fn(() => Promise.resolve()),
    upsertFsrsState: vi.fn(() => Promise.resolve()), addReviewLog: vi.fn(() => Promise.resolve()),
  };
});

async function renderAt(path: string) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <GrammarProvider>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/woorden" element={<Words />} />
          <Route path="/thema/:thema" element={<Theme />} />
          <Route path="/niveau" element={<Level />} />
          <Route path="/studeren" element={<Study />} />
          <Route path="/studeren/:thema" element={<Study kind="thema" />} />
          <Route path="/laatste-les" element={<Study kind="les" />} />
          <Route path="/snelrit" element={<Study kind="snel" />} />
          <Route path="/struikelwoorden" element={<Study kind="struikel" />} />
          <Route path="/woord/:woord" element={<WordPage />} />
          <Route path="/woord/:woord/oefenen" element={<Study kind="woord" />} />
          <Route path="/toevoegen" element={<AddWords />} />
          <Route path="/grammatica" element={<Grammar />} />
          <Route path="/grammatica/:id" element={<Construction />} />
          <Route path="/les/:topic" element={<Lesson />} />
          <Route path="/capolinea" element={<Terminus />} />
          <Route path="/capolinea/les" element={<Lesson deep />} />
          <Route path="/lessen" element={<Lessons />} />
          <Route path="/lessen/:lessonId" element={<LessonDetail />} />
          <Route path="/cijfers" element={<Stats />} />
          <Route path="/menu" element={<Menu />} />
        </Routes>
      </GrammarProvider>
    </MemoryRouter>,
  );
  await act(async () => { await Promise.resolve(); });
  return view;
}

describe('vandaag', () => {
  const hrefs = (name: string) => [...screen.getByLabelText(name).querySelectorAll('a')].map(a => a.getAttribute('href'));

  it('toont de reeks, één bord om te vertrekken en vier tegels', async () => {
    const { container } = await renderAt('/');
    const board = await screen.findByRole('link', { name: 'De rit van vandaag' });
    expect(board).toHaveAttribute('href', '/studeren');
    expect(screen.getByLabelText('Je reeks')).toHaveTextContent('6dagenop rij');
    // Zonder les en zonder struikelwoorden vult de weekles de rij aan.
    expect(hrefs('Zelf kiezen')[0]).toBe('/snelrit');
    expect(hrefs('Zelf kiezen').at(-1)).toBe('/capolinea');
    // Geen uitleg vooraf en geen getal om tegenop te zien.
    expect(container.textContent).not.toMatch(/aan de beurt|achterstand|vervallen/);
  });

  it('zegt vooraf dat een gemiste dag met een vrije dag wordt gedekt', async () => {
    H.store = { ...H.store, stats: { ...(H.store.stats as object), lastStudyDate: '2026-07-28' } };
    const { container } = await renderAt('/');
    await screen.findByLabelText('Je reeks');
    expect(container.textContent).toContain('Je miste gisteren.');
  });

  it('zegt na de rit dat hij gereden is, en laat je nog een keer vertrekken', async () => {
    H.store = { ...H.store, sessions: [session({ construction: 'dag' })] };
    await renderAt('/');
    expect(await screen.findByRole('link', { name: /Gereden/ })).toHaveAttribute('href', '/studeren');
  });

  it('biedt je les en je struikelwoorden aan zodra die er zijn', async () => {
    H.tables.lessons = [LESSON];
    H.tables.review_logs = wrongOn('w1', ['2026-03-01', '2026-04-01', '2026-05-01']);
    await renderAt('/');
    await screen.findByRole('link', { name: /Laatste les/ });
    await waitFor(() => expect(hrefs('Zelf kiezen')).toEqual(
      ['/snelrit', '/laatste-les', expect.stringMatching(/^\/les\//), '/struikelwoorden'],
    ));
  });

  const TRANSCRIPT = '[0:01] Docente: Ciao, come stai?\n[0:03] Io: Bene, ho riposato molto.\n';
  it('laat de dag na een les zien wat je zelf zei', async () => {
    H.tables.lessons = [{ ...LESSON, started_at: '2026-07-29T17:00:00.000Z', transcript: TRANSCRIPT }];
    await renderAt('/');
    const card = await screen.findByRole('region', { name: 'Zelf gezegd in je les' });
    expect(card).toHaveTextContent('4woorden');
    expect(card).toHaveTextContent('57%');
  });

  it('laat op andere dagen je thema\'s zien, met de zwakste om meteen te oefenen', async () => {
    const words = Array.from({ length: 12 }, (_, i) => makeWord({ id: `t${i}`, category: i < 6 ? 'casa' : 'cucina' }));
    const states = Object.fromEntries(words.map((w, i) => [w.id, {
      typed_nl_it: { stability: i < 6 ? 200 : 4, difficulty: 5, dueDate: TODAY, lastReviewedAt: '2026-07-10T10:00:00.000Z' },
    }]));
    H.store = { ...H.store, words, fsrsStates: states };
    H.tables.lessons = [{ ...LESSON, started_at: '2026-07-20T17:00:00.000Z', transcript: TRANSCRIPT }];
    await renderAt('/');
    const card = await screen.findByRole('region', { name: 'Je woordenschat per thema' });
    expect(card).toHaveTextContent('Kan sterker');
    expect([...card.querySelectorAll('li a')][0]).toHaveAttribute('href', '/studeren/cucina');
  });
});

describe('thema\'s', () => {
  const THEMES = ['casa', 'cucina'];
  const sentence = (n: number, over: Row = {}) => ({
    id: `z${n}`, it: '[1:La soglia] è molto alta.', nl: '[1:De drempel] is erg hoog.', word_ids: ['w1'],
    theme: 'casa', construction: null, hint: null, form: null, retired: false, ...over,
  });
  beforeEach(() => {
    const words = H.store.words as Word[];
    H.store = { ...H.store, words: words.map((w, i) => ({ ...w, category: THEMES[i % 2] })) };
    H.tables.sentences = [sentence(1), sentence(2, { it: 'Weg.', retired: true })];
  });

  it('toont bij woorden elk thema, en zoekt door alles heen', async () => {
    await renderAt('/woorden');
    expect(screen.getAllByRole('link', { name: /Casa|Cucina/ }).map(a => a.getAttribute('href'))).toEqual(['/thema/casa', '/thema/cucina']);
    expect(screen.queryByText('sfiorare')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Zoek een woord'), { target: { value: 'sfior' } });
    expect(screen.getByRole('link', { name: /sfiorare/ })).toHaveAttribute('href', '/woord/w3');
    expect(screen.queryByRole('link', { name: /Casa/ })).not.toBeInTheDocument();
  });

  it('laat bij een thema de woorden zien, met zinnen die kloppen', async () => {
    const { container } = await renderAt('/thema/casa');
    expect(screen.getByRole('heading', { name: 'Casa' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Oefen dit thema' })).toHaveAttribute('href', '/studeren/casa');
    expect(await screen.findByText('De drempel is erg hoog.')).toBeInTheDocument();
    expect(container.textContent).not.toContain('Weg.');
    expect(screen.queryByText('sciupare')).not.toBeInTheDocument();
  });

  it('noemt een thema zonder woorden gewoon leeg', async () => {
    await renderAt('/thema/teatro');
    expect(screen.getByText('Dit thema heeft nog geen woorden')).toBeInTheDocument();
  });

  it('oefent zonder zinnentabel gewoon door met losse woorden', async () => {
    H.tables.sentences = null;
    await renderAt('/studeren');
    expect(await screen.findByLabelText('Je antwoord in het Italiaans')).toBeInTheDocument();
  });

  it('oefent één thema, en telt dat niet als de rit van vandaag', async () => {
    await renderAt('/studeren/cucina');
    expect(await screen.findByText('Cucina')).toBeInTheDocument();
    await playOn(() => !!screen.queryByText('Cucina geoefend'));
    const calls = (H.store.addSession as ReturnType<typeof vi.fn>).mock.calls.map(c => c[0]);
    expect(calls.find(c => c.kind === 'words')).toMatchObject({ construction: 'cucina' });
  });

  it('rekent de cijfers per thema uit', async () => {
    await renderAt('/cijfers?tab=woorden');
    expect(await screen.findByText('Wat je nu kent')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Cucina/ })).toHaveAttribute('href', '/thema/cucina');
  });
});

describe('de rit van vandaag', () => {
  it('mengt woorden, lesfouten en grammatica, en telt als gereden', async () => {
    H.tables.lessons = [LESSON];
    await renderAt('/studeren');
    await playOn(() => !!screen.queryByText('Rit gereden'), 400);
    expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    const calls = (H.store.addSession as ReturnType<typeof vi.fn>).mock.calls.map(c => c[0]);
    expect(calls[0]).toMatchObject({ kind: 'words', construction: 'dag', completed: true });
    expect(calls.map(c => c.kind)).toContain('lesson');
    expect(calls.map(c => c.kind)).toContain('grammar');
  });

  it('oefent je laatste les apart, en zegt het als daar niets meer openstaat', async () => {
    H.tables.lessons = [LESSON];
    await renderAt('/laatste-les');
    await playOn(() => !!screen.queryByText('Je les geoefend'), 60);
    expect(screen.getByText('Je les geoefend')).toBeInTheDocument();
    cleanup();
    H.tables.lessons = [];
    await renderAt('/laatste-les');
    expect(await screen.findByText('Niets meer uit je les')).toBeInTheDocument();
  });
});

describe('woorden', () => {
  it('zegt in één zin hoeveel je er kent, en toont zonder thema\'s de hele lijst', async () => {
    const { container } = await renderAt('/woorden');
    expect(container.textContent).toMatch(/Je kent er nu naar schatting \d van de 4\./);
    expect(screen.getByText('sfiorare')).toBeInTheDocument();
    // Geen dagen en geen blokjes meer: dat staat op de pagina van het woord.
    expect(container.textContent).not.toMatch(/\d+ d\b|vervallen|wankel/);
  });

  it('biedt de snelrit altijd aan en struikelwoorden alleen als ze er zijn', async () => {
    await renderAt('/woorden');
    expect(screen.getByRole('link', { name: /Snelrit/ })).toHaveAttribute('href', '/snelrit');
    expect(screen.queryByRole('link', { name: /Struikelwoorden/ })).not.toBeInTheDocument();
    cleanup();
    H.tables.review_logs = wrongOn('w1', ['2026-03-01', '2026-04-01', '2026-05-01']);
    await renderAt('/woorden');
    expect(await screen.findByRole('link', { name: /Struikelwoorden/ })).toHaveTextContent('1 woord dat vaak misging');
  });

  it('laat op de pagina van een woord zien hoe het ervoor staat en waar het in voorkomt', async () => {
    H.tables.review_logs = wrongOn('w1', ['2026-05-01', '2026-04-01']);
    H.tables.sentences = [{
      id: 'z1', it: '[1:La soglia] è molto alta.', nl: '[1:De drempel] is erg hoog.', word_ids: ['w1'],
      theme: 'casa', construction: null, hint: null, form: null, retired: false,
    }];
    H.tables.lessons = [{
      ...LESSON,
      analysis: { ...LESSON.analysis, errors: [{ said: 'Il soglia è alto', correct: 'La soglia è alta', explanation: 'Vrouwelijk.', category: 'lidwoord' }] },
    }];
    const { container } = await renderAt('/woord/w1');
    expect(screen.getByRole('heading', { level: 1, name: 'la soglia' })).toBeInTheDocument();
    expect(await screen.findByText('De drempel is erg hoog.')).toBeInTheDocument();
    expect(await screen.findByText('Uit je lessen')).toBeInTheDocument();
    await waitFor(() => expect(container.textContent).toContain('Gevraagd op 2 dagen, waarvan 2 keer mis, voor het laatst op 1 mei.'));
    expect(screen.getByRole('link', { name: 'Oefen dit woord' })).toHaveAttribute('href', '/woord/w1/oefenen');
  });

  it('past een woord aan vanaf zijn eigen pagina', async () => {
    await renderAt('/woord/w2');
    fireEvent.click(screen.getByRole('button', { name: 'Aanpassen' }));
    fireEvent.change(screen.getByLabelText('Nederlands'), { target: { value: 'verspillen' } });
    fireEvent.click(screen.getByRole('button', { name: 'Opslaan' }));
    expect(H.store.updateWord).toHaveBeenCalledWith('w2', { original: 'sciupare', translation: 'verspillen' });
  });

  it('valt niet om bij een woord dat er niet meer is', async () => {
    await renderAt('/woord/weg');
    expect(screen.getByText('Dit woord is er niet')).toBeInTheDocument();
    cleanup();
    await renderAt('/woord/weg/oefenen');
    expect(await screen.findByText('Dit woord is er niet')).toBeInTheDocument();
  });

  it('start een snelrit met woorden die je al kent, en zegt het als er geen struikelwoorden zijn', async () => {
    await renderAt('/snelrit');
    expect(await screen.findByPlaceholderText('typ het hele woord')).toBeInTheDocument();
    cleanup();
    await renderAt('/struikelwoorden');
    expect(await screen.findByText('Geen struikelwoorden')).toBeInTheDocument();
  });

  it('oefent één woord zonder dat het als les telt', async () => {
    await renderAt('/woord/w1/oefenen');
    expect(await screen.findByText('de drempel')).toBeInTheDocument();
    await playOn(() => !!screen.queryByText('Geoefend: la soglia'));
    const [saved] = (H.store.addSession as ReturnType<typeof vi.fn>).mock.calls.at(-1)!;
    expect(saved).toMatchObject({ kind: 'words', construction: null, completed: false });
  });

  it('zoekt in beide talen', async () => {
    await renderAt('/woorden');
    fireEvent.change(screen.getByLabelText('Zoek een woord'), { target: { value: 'spijt' } });
    expect(screen.getByText('il rimpianto')).toBeInTheDocument();
    expect(screen.queryByText('sfiorare')).not.toBeInTheDocument();
  });
});

describe('woorden toevoegen', () => {
  it('bewaart een lijstje met eigen vertaling', async () => {
    await renderAt('/toevoegen');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'il binario - het spoor\nla fermata - de halte' } });
    fireEvent.click(screen.getByRole('button', { name: /^Verder met 2/ }));
    fireEvent.click(await screen.findByRole('button', { name: '2 woorden bewaren' }));
    await waitFor(() => expect(H.store.addWords).toHaveBeenCalledTimes(1));
    const sent = (H.store.addWords as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(sent.map((w: Word) => [w.original, w.translation])).toEqual([['il binario', 'het spoor'], ['la fermata', 'de halte']]);
  });
});

describe('grammatica', () => {
  it('zet alle twintig constructies op de kaart', async () => {
    await renderAt('/grammatica');
    expect(await screen.findByText('Twintig haltes, nog geen enkele bezocht')).toBeInTheDocument();
    const stops = screen.getAllByRole('link').map(a => a.getAttribute('href')).filter(h => h?.startsWith('/grammatica/'));
    expect(new Set(stops).size).toBe(20);
  });

  it('geeft uitleg per constructie', async () => {
    await renderAt('/grammatica/congiuntivo_presente');
    expect(screen.getByRole('heading', { level: 1, name: 'Congiuntivo presente' })).toBeInTheDocument();
    expect(await screen.findByText('Waar het misgaat')).toBeInTheDocument();
    // Zonder sleutel op de server is er geen knop die toch niets doet.
    expect(screen.queryByText('Maak verse oefeningen')).not.toBeInTheDocument();
  });
});

describe('opgenomen lessen', () => {
  it('zegt het als de tabel van Aiuto niet in deze database staat', async () => {
    H.tables.lessons = null;
    await renderAt('/lessen');
    expect(await screen.findByText('Geen lessen gevonden in deze database')).toBeInTheDocument();
  });

  it('maakt van een fout uit een les een zin om te oefenen', async () => {
    H.tables.lessons = [LESSON];
    await renderAt('/lessen');
    expect(await screen.findByText('1 zin te oefenen')).toBeInTheDocument();
    expect(screen.getByText(/^dinsdag 28 jul/i)).toBeInTheDocument();
  });

  it('laat naast elkaar zien wat je zei en hoe het hoort', async () => {
    H.tables.lessons = [LESSON];
    await renderAt('/lessen/les-1');
    expect(await screen.findByText('Wat er misging')).toBeInTheDocument();
    expect(screen.getByText('Na "penso che" volgt de congiuntivo.')).toBeInTheDocument();
  });

  it('zegt welke woorden je al hebt, en waar je de rest kiest', async () => {
    const word = (it: string, nl: string) => ({ it, nl, pos: 'zn' });
    H.tables.lessons = [{ ...LESSON, analysis: { ...LESSON.analysis, words: [word('soglia', 'drempel'), word('il cancello', 'hek')] } }];
    await renderAt('/lessen/les-1');
    expect(await screen.findByText('il cancello')).toBeInTheDocument();
    // De lijst heeft "la soglia"; zonder lidwoord is dat hetzelfde woord.
    expect(screen.getAllByText('in je bank')).toHaveLength(1);
    expect(screen.getByText(/Kies het in Aiuto/)).toBeInTheDocument();
  });

  it('bewaart een fout die je zelf invult', async () => {
    await renderAt('/lessen');
    fireEvent.click(await screen.findByRole('button', { name: 'Fout toevoegen' }));
    fireEvent.change(screen.getByLabelText('Wat je zei'), { target: { value: 'Se avrei tempo verrei' } });
    fireEvent.change(screen.getByLabelText('Hoe het hoort'), { target: { value: 'Se avessi tempo verrei' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bewaren' }));
    expect(await screen.findByText('Se avessi tempo verrei')).toBeInTheDocument();
  });
});

/** Speelt door tot het eindscherm; elk antwoord is fout of overgeslagen. */
async function playOn(until: () => boolean, max = 200) {
  for (let i = 0; i < max && !until(); i++) {
    const next = screen.queryByRole('button', { name: /^(Verder|Naar de oefeningen|Rijd door)$/ })
      ?? screen.queryByRole('button', { name: /^Ik weet het niet$/ })
      ?? screen.queryByRole('button', { name: /^Deze overslaan$/ })
      ?? screen.getAllByRole('button').find(b => !/sluiten|nalezen|voorlezen/i.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))!;
    await act(async () => { fireEvent.click(next); });
  }
}

describe('een grammaticales', () => {
  it('begint bij een nieuw onderwerp met de uitleg, en telt pas mee als hij af is', async () => {
    await renderAt('/les/futuro');
    expect(await screen.findByText('Nieuw onderwerp')).toBeInTheDocument();
    expect(H.store.addSession).not.toHaveBeenCalled();

    await playOn(() => !!screen.queryByText('Les gehaald'));
    expect(screen.getByText('Les gehaald')).toBeInTheDocument();
    expect(H.store.addSession).toHaveBeenCalledTimes(1);
    expect(H.store.addSession).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'grammar', construction: 'futuro', completed: true,
    }));
  });

  it('telt een les die je halverwege sluit niet als afgerond', async () => {
    await renderAt('/les/futuro');
    await screen.findByText('Nieuw onderwerp');
    let answers = 0;
    await playOn(() => (screen.queryByText('Nog niet') ? ++answers : answers) >= 2);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Les sluiten' })); });
    const calls = (H.store.addSession as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0][0].completed).toBe(false);
  });
});

describe('de weekles', () => {
  it('toont de onderdelen en laat je een ander onderwerp kiezen', async () => {
    await renderAt('/capolinea');
    expect(await screen.findByRole('link', { name: /Begin de weekles/ })).toBeInTheDocument();
    expect(screen.getByText('Liever iets anders?')).toBeInTheDocument();
  });

  it('loopt van uitleg tot zelf schrijven en houdt een eigen weekreeks bij', async () => {
    await renderAt('/capolinea/les');
    await screen.findByText('Uitleg, om te beginnen');
    await playOn(() => !!screen.queryByText('Weekles gehaald'), 500);
    expect(screen.getByText('Weekles gehaald')).toBeInTheDocument();
    expect(screen.getByText('Weekreeks')).toBeInTheDocument();
    expect(H.store.addSession).toHaveBeenCalledWith(expect.objectContaining({ kind: 'deep', completed: true }));
  });
});

describe('instellingen', () => {
  it('stelt de lengte van een les en de dag van de weekles in', async () => {
    await renderAt('/menu');
    fireEvent.click(screen.getByRole('button', { name: '15' }));
    expect(H.store.updateStats).toHaveBeenCalledWith({ dailyGoal: 15 });
    expect(screen.getByText('Dag van de weekles')).toBeInTheDocument();
    expect(await screen.findByText('Staat uit.')).toBeInTheDocument();
  });

  it('noemt de migratie als de tabellen voor grammatica ontbreken', async () => {
    H.tables.grammar_states = null;
    const { container } = await renderAt('/menu');
    expect(await screen.findByText('Grammatica staat alleen op dit toestel')).toBeInTheDocument();
    expect(container.textContent).toContain('20261224000000_add_grammar.sql');
  });
});

describe('cijfers', () => {
  it('begint bij je ritme: reeks, aantallen, tempo en stempels', async () => {
    await renderAt('/cijfers');
    expect(await screen.findByText('Je reeks')).toBeInTheDocument();
    expect(screen.getByText('9 dagen')).toBeInTheDocument();
    for (const title of ['Hoeveel je doet', 'In één keer goed', 'Je tempo', 'Je stempels']) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it('toont bij woorden wat vast staat en hoe lang je ze onthoudt', async () => {
    await renderAt('/cijfers');
    fireEvent.click(await screen.findByRole('tab', { name: 'Woorden' }));
    expect(screen.getByText('Vast worden')).toBeInTheDocument();
    expect(screen.getByText('1–7 d')).toBeInTheDocument();
    expect(screen.getByText('90–365 d')).toBeInTheDocument();
  });

  it('zegt bij grammatica dat er nog niets gemeten is, in plaats van lege staven', async () => {
    const { container } = await renderAt('/cijfers');
    fireEvent.click(await screen.findByRole('tab', { name: 'Grammatica' }));
    expect(container.textContent).toMatch(/Nog niets gemeten|Nog geen/);
  });

  it('kapt niet af bij een lege woordenbank', async () => {
    H.store = { ...H.store, words: [], fsrsStates: {}, sessions: [], reviewLogs: [] };
    await renderAt('/cijfers');
    fireEvent.click(await screen.findByRole('tab', { name: 'Woorden' }));
    expect(screen.getByText(/Nog geen woorden/)).toBeInTheDocument();
  });

  it('zet bij spreken jou naast je docent, en wacht met een trend op vier lessen', async () => {
    const lesson = (i: number) => ({
      ...LESSON, id: `les-${i}`, started_at: `2026-07-${10 + i}T17:00:00.000Z`,
      transcript: `[0:01] Docente: ${'parola '.repeat(6)}\n[0:03] Io: ${'risposta '.repeat(2 + i)}`,
    });
    H.tables.lessons = [lesson(2), lesson(1)];
    const { container } = await renderAt('/cijfers?tab=spreken');
    expect(await screen.findByText('Jij en je docent')).toBeInTheDocument();
    // Vier van de tien woorden waren van jou.
    expect(container.textContent).toContain('40%van wat er gezegd werd');
    expect(screen.getByText('Nog 2 lessen te gaan.')).toBeInTheDocument();
    cleanup();
    localStorage.clear();
    H.tables.lessons = [4, 3, 2, 1].map(lesson);
    const four = await renderAt('/cijfers?tab=spreken');
    await waitFor(() => expect(four.container.textContent).toContain('Over 4 lessen ging jouw deel van het gesprek van ongeveer 34% naar 51%.'));
  });

  it('legt uit waarom er zonder lessen nog niets over spreken staat', async () => {
    await renderAt('/cijfers?tab=spreken');
    expect(await screen.findByText('Nog geen gesprek gemeten')).toBeInTheDocument();
  });
});

describe('je niveau', () => {
  it('zegt eerlijk dat er nog niets te schatten valt, en biedt de meting aan', async () => {
    await renderAt('/niveau');
    expect(screen.getByText('Nog niet genoeg om iets te zeggen.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Meet het nu/ })).toHaveAttribute('href', '/les/livello');
  });

  it('neemt het spreekniveau over uit je les', async () => {
    H.tables.lessons = [{ ...LESSON, analysis: { ...LESSON.analysis, level: {
      overall: 'B1', next: 'Vaker de congiuntivo.', fluency: { level: 'B1+', evidence: 'Praat door zonder te zoeken.' },
    } } }];
    await renderAt('/niveau');
    expect(await screen.findByText('Praat door zonder te zoeken.')).toBeInTheDocument();
    expect(screen.getByLabelText('Schatting')).toHaveTextContent('Dit rust nog op één meting: je lessen.');
  });

  it('noemt geen grammaticaniveau op grond van alleen moeilijke vragen', async () => {
    const hard = ['congiuntivo_passato', 'condizionale_passato', 'periodo_ipotetico_2', 'periodo_ipotetico_3'];
    H.tables.grammar_logs = [...hard, ...hard].map((construction, i) => ({
      id: `g${i}`, construction, exercise_id: `x${i}`, source: 'bank', kind: 'gap', correct: i < 2, attempt: 1,
      answer: '', response_ms: 4000, answered_at: new Date(Date.now() - 864e5).toISOString(),
    }));
    await renderAt('/niveau');
    expect(await screen.findByText(/nog te weinig voor een niveau/)).toBeInTheDocument();
    expect(screen.getByText('Nog niet genoeg om iets te zeggen.')).toBeInTheDocument();
  });

  it('legt uit waarom het totaal afwijkt van je laatste les', async () => {
    const at = (id: string, started_at: string, overall: string) => ({
      ...LESSON, id, started_at, analysis: { ...LESSON.analysis, level: { overall, next: '', range: { level: overall, evidence: 'x' } } },
    });
    H.tables.lessons = [at('n', '2026-07-20T17:00:00.000Z', 'B1'), at('o', '2026-07-10T17:00:00.000Z', 'A2+')];
    await renderAt('/niveau');
    expect(await screen.findByText(/die les B1, over je laatste lessen samen A2\+\./)).toBeInTheDocument();
  });

  it('meet het met twintig vragen, en geeft daarna een schatting', async () => {
    await renderAt('/les/livello');
    await playOn(() => !!screen.queryByText('Je niveau gemeten'), 200);
    expect(screen.getByText('Je niveau gemeten')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Bekijk je niveau'));
    expect(screen.getByRole('heading', { name: 'Je niveau' })).toBeInTheDocument();
  });
});
