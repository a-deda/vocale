import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * Integratietest voor de oefen-flow rond foute antwoorden.
 *
 * Doel (zie taak): een fout antwoord mag NIET worden overgeslagen. De
 * gebruiker moet het juiste antwoord zien én kunnen kiezen om het toch goed
 * te rekenen of het woord aan te passen, met directe herbeoordeling.
 */

const H = vi.hoisted(() => {
  const makeWord = (over: Record<string, unknown> = {}) => ({
    id: 'w1',
    original: 'parlare',
    translation: 'praten',
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    nextReview: '2026-06-15T00:00:00.000Z',
    createdAt: '2026-06-15T00:00:00.000Z',
    status: 'new',
    autoTranslated: false,
    consecutiveErrors: 0,
    ...over,
  });
  const state = {
    words: [makeWord()] as ReturnType<typeof makeWord>[],
    fsrsStates: {} as Record<string, Record<string, unknown>>,
    queue: [{ cardId: 'w1', mode: 'typed_nl_it', dueDate: null }] as
      { cardId: string; mode: string; dueDate: string | null; stage?: unknown }[],
    between: [] as unknown[],
    after: [] as unknown[],
    /** Meer stukken achter elkaar; anders is de rit één stuk van `queue`. */
    legs: null as { form: string; cards: unknown[]; between: unknown[]; after: unknown[]; topic?: unknown }[] | null,
    addLog: vi.fn((_log: Record<string, unknown>) => undefined),
    reviewed: vi.fn((_id: string, _share: number) => undefined),
    retire: vi.fn((_id: string) => Promise.resolve(true)),
    updateWord: vi.fn(() => Promise.resolve()),
    upsertFsrsState: vi.fn((_id: string, _mode: string, _state: unknown) => Promise.resolve()),
    addReviewLog: vi.fn((_log: Record<string, unknown>) => Promise.resolve()),
    updateStreak: vi.fn(() => Promise.resolve()),
    addSession: vi.fn((_session: {
      date: string; wordsStudied: number; correct: number; incorrect: number; duration: number;
    }) => Promise.resolve()),
  };
  return { makeWord, state };
});

vi.mock('@/components/StoreProvider', () => ({
  useStore: () => ({
    words: H.state.words,
    fsrsStates: H.state.fsrsStates,
    sessions: [],
    reviewLogs: [],
    upsertFsrsState: H.state.upsertFsrsState,
    addReviewLog: H.state.addReviewLog,
    updateStreak: H.state.updateStreak,
    addSession: H.state.addSession,
    updateWord: H.state.updateWord,
    stats: {
      currentStreak: 0, longestStreak: 0, lastStudyDate: null,
      totalWordsLearned: 0, totalSessions: 0, dailyGoal: 20,
      streakFreezes: 0, freezesEarnedAtStreak: 0,
    },
  }),
}));

vi.mock('@/components/GrammarProvider', () => ({
  useGrammar: () => ({
    today: '2026-06-15',
    streak: { days: 1, doneToday: true, covering: 0 },
    weeks: { weeks: 0, longest: 0, doneThisWeek: false },
    route: { rode: true, topic: { id: 'futuro', done: false, waits: false }, terminus: {} },
    sentences: [], sentenceState: 'ready', retire: H.state.retire, ai: 'off', ready: true,
    stumbles: [], stumblesReady: true, freshLeft: 5, heard: new Set(), missed: new Set(), lessonSteers: false, pointsNow: () => [],
    practised: ['futuro'], logs: [], lessonItems: [], aiItems: [],
    addLog: H.state.addLog, reviewed: H.state.reviewed, topUp: () => undefined,
  }),
}));

// Study leest `localDateKey` uit `@/lib/store`, dat bij import de echte
// Supabase-client opbouwt. Zonder deze mock valt de suite om op ontbrekende
// omgevingsvariabelen.
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

// De bank komt anders pas na een tel binnen.
vi.mock('@/lib/grammar/use-bank', () => ({
  useBank: () => ({ BANK: { futuro: { theory: { when: 'Voor later.', how: 'Zo werkt het.', forms: [], traps: [], examples: [] } } }, BANK_EXERCISES: [] }),
}));

// Maak de rit deterministisch; de rest (nakijken, plannen) blijft echt.
vi.mock('@/lib/ring/legs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ring/legs')>();
  return {
    ...actual,
    planRide: () => H.state.legs ?? [{ form: 'zinnen', cards: H.state.queue, between: H.state.between, after: H.state.after }],
  };
});

import Study from '@/pages/Study';

function renderStudy() {
  return render(<MemoryRouter><Study /></MemoryRouter>);
}

const IT_INPUT = 'typ het Italiaans';
const NL_INPUT = 'typ het Nederlands';

beforeEach(() => {
  H.state.words = [H.makeWord()];
  H.state.fsrsStates = {};
  H.state.queue = [{ cardId: 'w1', mode: 'typed_nl_it', dueDate: null }];
  H.state.between = [];
  H.state.after = [];
  H.state.legs = null;
  H.state.addLog.mockClear();
  H.state.reviewed.mockClear();
  H.state.retire.mockClear();
  H.state.updateWord.mockClear();
  H.state.upsertFsrsState.mockClear();
  H.state.addReviewLog.mockClear();
  H.state.updateStreak.mockClear();
  H.state.addSession.mockClear();
});

describe('Study – foute antwoorden worden niet overgeslagen', () => {
  it('toont bij een fout antwoord de feedback en correctie-opties, zonder door te springen', () => {
    renderStudy();

    const input = screen.getByPlaceholderText(IT_INPUT);
    fireEvent.change(input, { target: { value: 'fout-antwoord' } });
    fireEvent.click(screen.getByText('Nakijken'));

    // Feedback zichtbaar, inclusief het juiste antwoord
    expect(screen.getByText('Nog niet')).toBeInTheDocument();
    expect(screen.getByText('parlare')).toBeInTheDocument();

    // Correctie-opties aanwezig — de oefening is NIET doorgesprongen
    expect(screen.getByText('Toch goed rekenen')).toBeInTheDocument();
    expect(screen.getByText('Woord aanpassen')).toBeInTheDocument();
    expect(screen.getByText('Verder')).toBeInTheDocument();
    expect(screen.queryByText('Rit gereden')).not.toBeInTheDocument();
  });

  it('"Toch goed rekenen" rekent het antwoord goed en gaat door (zonder het woord te wijzigen)', () => {
    renderStudy();

    fireEvent.change(screen.getByPlaceholderText(IT_INPUT), { target: { value: 'fout' } });
    fireEvent.click(screen.getByText('Nakijken'));
    fireEvent.click(screen.getByText('Toch goed rekenen'));

    // Sessie afgerond met 1 goed woord; het woord zelf is niet aangepast
    expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    expect(H.state.updateWord).not.toHaveBeenCalledWith('w1', expect.objectContaining({ original: expect.anything() }));
    expect(H.state.addSession).toHaveBeenCalledTimes(1);
    const session = H.state.addSession.mock.calls[0][0];
    expect(session.correct).toBe(1);
    expect(session.incorrect).toBe(0);
  });

  it('het woord aanpassen ("mijn antwoord overnemen") herbeoordeelt het antwoord meteen als goed', () => {
    // Opgeslagen Italiaans is fout; de gebruiker typt het juiste woord.
    H.state.words = [H.makeWord({ original: 'verkeerd-opgeslagen' })];
    renderStudy();

    fireEvent.change(screen.getByPlaceholderText(IT_INPUT), { target: { value: 'parlare' } });
    fireEvent.click(screen.getByText('Nakijken'));
    expect(screen.getByText('Nog niet')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Woord aanpassen'));
    fireEvent.click(screen.getByText(/Mijn antwoord overnemen/));
    fireEvent.click(screen.getByText('Opslaan'));

    // Direct verwerkt: woord opgeslagen + beoordeling bijgewerkt naar Goed
    expect(H.state.updateWord).toHaveBeenCalledWith('w1', { original: 'parlare', translation: 'praten' });
    expect(screen.getByText('Aangepast, nu goed gerekend')).toBeInTheDocument();
    // "Toch goed rekenen" is weg omdat het al goed staat
    expect(screen.queryByText('Toch goed rekenen')).not.toBeInTheDocument();
  });

  it('bij IT→NL voegt "mijn antwoord toevoegen als betekenis" een vertaling toe en rekent goed', () => {
    H.state.queue = [{ cardId: 'w1', mode: 'typed_it_nl', dueDate: null }];
    renderStudy();

    // Prompt toont het Italiaans; gebruiker typt een geldig synoniem dat nog niet opgeslagen is
    fireEvent.change(screen.getByPlaceholderText(NL_INPUT), { target: { value: 'kletsen' } });
    fireEvent.click(screen.getByText('Nakijken'));
    expect(screen.getByText('Nog niet')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Woord aanpassen'));
    fireEvent.click(screen.getByText(/Mijn antwoord toevoegen als betekenis/));
    fireEvent.click(screen.getByText('Opslaan'));

    expect(H.state.updateWord).toHaveBeenCalledWith('w1', { original: 'parlare', translation: 'praten; kletsen' });
    expect(screen.getByText('Aangepast, nu goed gerekend')).toBeInTheDocument();
  });

  it('"Verder" na een fout antwoord laat het woord terugkomen als herkansing (niet verloren)', () => {
    renderStudy();

    fireEvent.change(screen.getByPlaceholderText(IT_INPUT), { target: { value: 'fout' } });
    fireEvent.click(screen.getByText('Nakijken'));
    fireEvent.click(screen.getByText('Verder'));

    // Niet afgerond: hetzelfde woord komt terug om opnieuw te oefenen
    expect(screen.queryByText('Rit gereden')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(IT_INPUT)).toBeInTheDocument();
  });

  it('meerkeuze: een fout antwoord pauzeert met correctie-opties (springt niet door)', () => {
    H.state.queue = [{ cardId: 'w1', mode: 'mc', dueDate: null }];
    renderStudy();

    // Kies een fout (altijd aanwezige) optie
    vi.useFakeTimers();
    fireEvent.click(screen.getByText('onbekend'));
    act(() => { vi.advanceTimersByTime(800); });
    vi.useRealTimers();

    expect(screen.getByText('Toch goed rekenen')).toBeInTheDocument();
    expect(screen.getByText('Woord aanpassen')).toBeInTheDocument();
    expect(screen.getByText('Verder')).toBeInTheDocument();
    expect(screen.queryByText('Rit gereden')).not.toBeInTheDocument();
  });

  it('meerkeuze: "Toch goed rekenen" telt het woord goed en gaat verder', () => {
    H.state.queue = [{ cardId: 'w1', mode: 'mc', dueDate: null }];
    renderStudy();

    vi.useFakeTimers();
    fireEvent.click(screen.getByText('onbekend'));
    act(() => { vi.advanceTimersByTime(800); });
    vi.useRealTimers();
    fireEvent.click(screen.getByText('Toch goed rekenen'));

    // Doorgegaan: het woord komt als typ-oefening terug (geen MC-correctie meer)
    expect(screen.getByPlaceholderText(IT_INPUT)).toBeInTheDocument();
    expect(screen.queryByText('Toch goed rekenen')).not.toBeInTheDocument();
  });

  it('meerkeuze: het woord aanpassen wordt opgeslagen (geen "mijn antwoord"-snelkoppeling)', () => {
    H.state.queue = [{ cardId: 'w1', mode: 'mc', dueDate: null }];
    renderStudy();

    vi.useFakeTimers();
    fireEvent.click(screen.getByText('onbekend'));
    act(() => { vi.advanceTimersByTime(800); });
    vi.useRealTimers();
    fireEvent.click(screen.getByText('Woord aanpassen'));

    // Bij meerkeuze is er geen "mijn antwoord overnemen"-knop
    expect(screen.queryByText(/Mijn antwoord/)).not.toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('praten'), { target: { value: 'praten; babbelen' } });
    fireEvent.click(screen.getByText('Opslaan'));

    expect(H.state.updateWord).toHaveBeenCalledWith('w1', { original: 'parlare', translation: 'praten; babbelen' });
    expect(screen.getByText(/woord aangepast/)).toBeInTheDocument();
  });

  it('een correct antwoord gaat na de feedback nog steeds automatisch door (geen regressie)', () => {
    vi.useFakeTimers();
    try {
      renderStudy();

      fireEvent.change(screen.getByPlaceholderText(IT_INPUT), { target: { value: 'parlare' } });
      fireEvent.click(screen.getByText('Nakijken'));

      // Correct: geen verdict-tekst, alleen de flits — en geen correctie-pauze
      expect(screen.queryByText('Nog niet')).not.toBeInTheDocument();
      expect(screen.queryByText('Verder')).not.toBeInTheDocument();
      expect(screen.queryByText('Rit gereden')).not.toBeInTheDocument();

      act(() => { vi.advanceTimersByTime(1000); });
      expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  /**
   * Bij een goed antwoord toont de app geen feedbackscherm, dus het briefje op
   * het veld is de enige plek waar staat wanneer het woord terugkomt.
   *
   * De denktijd is de tijd tot de eerste toetsaanslag, dus de klok die deze
   * tests vooruitzetten loopt vóór het `change`-event, niet vóór het versturen.
   * De band loopt van 1 tot 15 seconden; daarbinnen schuift de beoordeling met
   * hooguit 0,3 rond 'goed'.
   */
  describe('het briefje toont wanneer het woord terugkomt', () => {
    /** Een dagsleutel zoals `localDateKey` hem maakt: lokaal, niet UTC. */
    const dayKey = (offsetDays: number) => {
      const d = new Date(Date.now() - offsetDays * 86_400_000);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    /**
     * Een woord dat al loopt. De snelheidsbijstelling geldt niet bij de
     * allereerste beurt in een modus — die zet het startpunt, niet een stap —
     * dus zonder bestaande state valt er niets te zien.
     */
    const running = () => ({
      w1: {
        typed_nl_it: {
          stability: 10, difficulty: 5,
          dueDate: dayKey(0), lastReviewedAt: `${dayKey(10)}T10:00:00.000Z`,
        },
      },
    });

    /** Denkt `thinkMs`, typt dan goed, en geeft de tekst van het briefje terug. */
    function answerAfter(thinkMs: number): string | null {
      // Zelfstandig aanroepbaar: ruim een eventuele vorige render eerst op.
      cleanup();
      renderStudy();
      // Deze tijd valt vóór de eerste aanslag en is dus de denktijd.
      act(() => { vi.advanceTimersByTime(thinkMs); });

      fireEvent.change(screen.getByPlaceholderText(IT_INPUT), { target: { value: 'parlare' } });
      fireEvent.click(screen.getByText('Nakijken'));
      // Het briefje komt met een korte vertraging op, zodat het niet met de
      // flits vecht.
      act(() => { vi.advanceTimersByTime(300); });

      const note = screen.queryByText(/^\+\d/);
      return note ? note.textContent : null;
    }

    /** "+3 wk" -> 21; "+4 d" -> 4. */
    function toDays(text: string): number {
      const n = Number(text.match(/\d+/)![0]);
      if (text.includes('wk'))  return n * 7;
      if (text.includes('mnd')) return n * 30;
      return n;
    }

    it('verschijnt na een goed antwoord, bondig', () => {
      vi.useFakeTimers();
      try {
        expect(answerAfter(3000)).toMatch(/^\+\d+ (d|wk|mnd)$/);
      } finally {
        vi.useRealTimers();
      }
    });

    it('belooft een langere periode naarmate je sneller antwoordt', () => {
      vi.useFakeTimers();
      try {
        H.state.fsrsStates = running();
        const snel  = answerAfter(500)!;
        const traag = answerAfter(20_000)!;
        expect(toDays(snel)).toBeGreaterThan(toDays(traag));
      } finally {
        vi.useRealTimers();
      }
    });

    it('de allereerste beurt in een modus laat snelheid niet meetellen', () => {
      vi.useFakeTimers();
      try {
        // Geen bestaande state: dit is de beurt die het startpunt zet, en die
        // ankers liggen te ver uit elkaar om aan een klok op te hangen.
        const snel  = answerAfter(500)!;
        const traag = answerAfter(20_000)!;
        expect(snel).toBe(traag);
      } finally {
        vi.useRealTimers();
      }
    });

    it('tikken telt niet als denken — traag typen kost de bonus niet', () => {
      vi.useFakeTimers();
      try {
        H.state.fsrsStates = running();
        cleanup();
        renderStudy();
        act(() => { vi.advanceTimersByTime(500); }); // vlot bedacht

        const field = screen.getByPlaceholderText(IT_INPUT);
        fireEvent.change(field, { target: { value: 'par' } });
        act(() => { vi.advanceTimersByTime(30_000); }); // daarna traag getikt
        fireEvent.change(field, { target: { value: 'parlare' } });
        fireEvent.click(screen.getByText('Nakijken'));
        act(() => { vi.advanceTimersByTime(300); });

        const traagGetikt = screen.queryByText(/^\+\d/)!.textContent!;
        expect(toDays(traagGetikt)).toBe(toDays(answerAfter(500)!));
      } finally {
        vi.useRealTimers();
      }
    });

    it('verschijnt niet na een fout antwoord — daar is het feedbackscherm voor', () => {
      vi.useFakeTimers();
      try {
        renderStudy();
        fireEvent.change(screen.getByPlaceholderText(IT_INPUT), { target: { value: 'fout' } });
        fireEvent.click(screen.getByText('Nakijken'));
        act(() => { vi.advanceTimersByTime(400); });
        expect(screen.queryByText(/^\+\d/)).not.toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('verschijnt niet bij meerkeuze — dat woord komt deze sessie nog terug', () => {
      H.state.queue = [{ cardId: 'w1', mode: 'mc', dueDate: null }];
      vi.useFakeTimers();
      try {
        renderStudy();
        fireEvent.click(screen.getByText('praten'));
        act(() => { vi.advanceTimersByTime(400); });
        expect(screen.queryByText(/^\+\d/)).not.toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('schrijft weg bij het antwoord, niet pas na de vertraging', () => {
      // Het briefje "+3 d" verschijnt meteen; hing het wegschrijven aan dezelfde
      // seconde vertraging, dan beloofde het scherm iets terwijl er nog niets
      // onderweg was — en verdween de beurt als je de app dichtdeed.
      vi.useFakeTimers();
      try {
        H.state.fsrsStates = running();
        cleanup();
        renderStudy();
        act(() => { vi.advanceTimersByTime(2000); });

        fireEvent.change(screen.getByPlaceholderText(IT_INPUT), { target: { value: 'parlare' } });
        fireEvent.click(screen.getByText('Nakijken'));

        // Nog geen enkele timer vooruit: de write hoort al gedaan te zijn.
        expect(H.state.upsertFsrsState).toHaveBeenCalled();
        expect(H.state.upsertFsrsState.mock.calls[0][1]).toBe('typed_nl_it');
      } finally {
        vi.useRealTimers();
      }
    });

    it('slaat de gebroken beoordeling, de denktijd en het medium op', async () => {
      vi.useFakeTimers();
      try {
        H.state.fsrsStates = running();
        // 4500 ms denken is precies halverwege de band van 1 tot 8 seconden,
        // dus de helft van de zwaai omhoog: 3 + 0,3 x 0,5.
        answerAfter(4500);
        await act(async () => { await vi.advanceTimersByTimeAsync(1200); });

        const log = H.state.addReviewLog.mock.calls[0][0];
        expect(log.effectiveGrade).toBeCloseTo(3.15, 6);
        expect(log.grade).toBe(3); // afgerond, want de kolom is een SMALLINT
        expect(log.thinkMs).toBe(4500);
        // De reactietijd bevat ook het tikken en blijft apart bewaard.
        expect(log.responseMs).toBeGreaterThanOrEqual(4500);
        expect(log.inputMedium).toBe('keyboard');
      } finally {
        vi.useRealTimers();
      }
    });

    it('een moeizaam antwoord zakt onder goed, zonder als fout te tellen', async () => {
      vi.useFakeTimers();
      try {
        H.state.fsrsStates = running();
        answerAfter(20_000);
        await act(async () => { await vi.advanceTimersByTimeAsync(1200); });

        const log = H.state.addReviewLog.mock.calls[0][0];
        expect(log.effectiveGrade).toBeCloseTo(2.7, 6);
        expect(log.grade).toBe(3);
        // Zakken is geen fout: de stabiliteit groeit nog steeds, alleen minder.
        expect(log.sAfter).toBeGreaterThan(log.sBefore as number);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});

describe('Study – woorden in een zin', () => {
  const stage = (open: string[]) => ({
    open,
    sentence: {
      id: 'z1',
      it: [{ text: 'Qualcuno ', wordId: null }, { text: 'bussa', wordId: 'w1' }, { text: ' alla ', wordId: null }, { text: 'porta', wordId: 'w2' }, { text: '.', wordId: null }],
      nl: [{ text: 'Er ', wordId: null }, { text: 'klopt', wordId: 'w1' }, { text: ' iemand op de ', wordId: null }, { text: 'deur', wordId: 'w2' }, { text: '.', wordId: null }],
    },
  });
  const type = (value: string) => {
    fireEvent.change(screen.getByLabelText('Het woord op de open plek'), { target: { value } });
    fireEvent.click(screen.getByText('Nakijken'));
  };
  const flush = () => act(() => { vi.advanceTimersByTime(1100); });

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    H.state.words = [
      H.makeWord({ original: 'bussare', translation: 'kloppen' }),
      H.makeWord({ id: 'w2', original: 'la porta', translation: 'de deur' }),
      H.makeWord({ id: 'w3', original: "l'uscio", translation: 'de deur' }),
    ];
    H.state.queue = [
      { cardId: 'w1', mode: 'typed_nl_it', dueDate: null, stage: stage(['w1', 'w2']) },
      { cardId: 'w2', mode: 'typed_nl_it', dueDate: null, stage: stage(['w2']) },
    ];
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('laat de zin plek voor plek vollopen, en verklapt het volgende woord niet', () => {
    renderStudy();
    expect(screen.queryByText('porta', { exact: false })).not.toBeInTheDocument();
    expect(screen.getByText('klopt')).toBeInTheDocument();
    type('bussa');
    flush();
    expect(screen.getByText('bussa')).toBeInTheDocument();
    type('porta');
    flush();
    expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    expect(H.state.addSession.mock.calls[0][0]).toMatchObject({ wordsStudied: 2, correct: 2 });
  });

  it('rekent het hele werkwoord op de plek van een vorm bijna goed', () => {
    renderStudy();
    type('bussare');
    expect(screen.getByText('Goed woord, andere vorm')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Verder'));
    expect(H.state.upsertFsrsState).toHaveBeenCalledWith('w1', 'typed_nl_it', expect.anything());
    // Bijna goed telt mee en hoeft niet opnieuw: het volgende gat is aan de beurt.
    expect(screen.getByLabelText('Het woord op de open plek')).toBeInTheDocument();
  });

  it('laat een gemist woord later los terugkomen, zonder de zin', () => {
    renderStudy();
    type('finestra');
    fireEvent.click(screen.getByText('Verder'));
    type('porta');
    flush();
    expect(screen.getByPlaceholderText('typ het Italiaans')).toBeInTheDocument();
    expect(screen.queryByLabelText('Het woord op de open plek')).not.toBeInTheDocument();
    expect(screen.getByText('kloppen')).toBeInTheDocument();
  });

  it('rekent een synoniem niet fout maar vraagt om het andere woord', () => {
    renderStudy();
    type('bussa');
    flush();
    type('uscio');
    expect(screen.getByRole('status')).toHaveTextContent('uscio kan ook');
    expect(H.state.upsertFsrsState).toHaveBeenCalledTimes(1);
    type('porta');
    flush();
    expect(H.state.addSession.mock.calls[0][0]).toMatchObject({ correct: 2 });
  });

  it('telt een antwoord met de eerste letter erbij niet als in één keer goed', () => {
    H.state.queue = H.state.queue.slice(0, 1);
    renderStudy();
    fireEvent.click(screen.getByText('Eerste letter'));
    type('bussa');
    flush();
    expect(screen.getByText('0 van 1 (0%)')).toBeInTheDocument();
  });

  it('haalt een zin weg die niet klopt, en vraagt het woord dan los', () => {
    renderStudy();
    type('finestra');
    fireEvent.click(screen.getByText('Zin klopt niet'));
    expect(H.state.retire).toHaveBeenCalledWith('z1');
    expect(H.state.upsertFsrsState).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Het woord op de open plek')).not.toBeInTheDocument();
    expect(screen.getByText('kloppen')).toBeInTheDocument();
  });

  it('laat na de woorden een zin rangeren, en telt die niet mee', () => {
    H.state.queue = H.state.queue.slice(0, 1);
    H.state.after = [{
      id: 'w_z1', construction: null, kind: 'order', source: 'words',
      prompt: 'Er klopt iemand op de deur.', answer: 'Qualcuno bussa alla porta.', accept: ['Qualcuno bussa alla porta.'],
    }];
    renderStudy();
    type('bussa');
    flush();
    expect(screen.getByText('Er klopt iemand op de deur.')).toBeInTheDocument();
    expect(H.state.addSession).not.toHaveBeenCalled();
    for (const tile of ['qualcuno', 'bussa', 'alla', 'porta']) fireEvent.click(screen.getByRole('button', { name: tile }));
    fireEvent.click(screen.getByText('Nakijken'));
    fireEvent.click(screen.getByText('Verder'));
    expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    expect(H.state.addSession.mock.calls[0][0]).toMatchObject({ construction: 'dag', completed: true, wordsStudied: 1 });
    expect(H.state.addLog).not.toHaveBeenCalled();
  });
});

describe('Study – een rit met tussenhaltes', () => {
  const WORDS = [['w1', 'parlare', 'praten'], ['w2', 'la soglia', 'de drempel'], ['w3', 'il rimpianto', 'de spijt']];
  const loose = (id: string) => ({ cardId: id, mode: 'typed_nl_it', dueDate: null });
  const quick = (id: string) => ({ ...loose(id), quick: true });
  const field = () => screen.getByRole<HTMLInputElement>('textbox');
  const type = (value: string) => fireEvent.change(field(), { target: { value } });
  const sessions = () => H.state.addSession.mock.calls.map(c => c[0] as Record<string, unknown>);

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    H.state.words = WORDS.map(([id, original, translation]) => H.makeWord({ id, original, translation }));
    H.state.legs = [
      { form: 'zinnen', cards: [loose('w1')], between: [], after: [] },
      { form: 'snel', cards: [quick('w2'), quick('w3')], between: [], after: [] },
    ];
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  /** Eerste stuk: het ene woord goed of fout, en dan staan we bij de tussenhalte. */
  const firstLeg = (right = true) => {
    renderStudy();
    if (!right) {
      type('mangiare');
      fireEvent.click(screen.getByText('Nakijken'));
      fireEvent.click(screen.getByText('Verder'));
    }
    type('parlare');
    fireEvent.click(screen.getByText('Nakijken'));
    act(() => { vi.advanceTimersByTime(1100); });
  };

  it('bewaart elk stuk apart, en alleen het eerste telt als de rit van vandaag', () => {
    firstLeg();
    expect(screen.getByRole('heading', { name: 'Snelrit' })).toBeInTheDocument();
    expect(sessions()).toEqual([expect.objectContaining({ construction: 'dag', completed: true, wordsStudied: 1, correct: 1 })]);

    fireEvent.click(screen.getByText('Rijd door'));
    type('la soglia');
    type('il rimpianto');
    expect(sessions()[1]).toMatchObject({ construction: null, completed: true, wordsStudied: 2, correct: 2 });
    expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    expect(screen.getByText('3 van 3 (100%)')).toBeInTheDocument();
  });

  it('laat je uitstappen zonder dat er iets verloren gaat', () => {
    firstLeg();
    fireEvent.click(screen.getByText('Stap uit'));
    expect(screen.getByText('1 van 1 (100%)')).toBeInTheDocument();
    expect(sessions()).toHaveLength(1);
  });

  it('telt een woord dat pas bij de herkansing lukte niet als in één keer goed', () => {
    firstLeg(false);
    expect(screen.getByText('0 van de 1 in één keer goed')).toBeInTheDocument();
    expect(sessions()[0]).toMatchObject({ wordsStudied: 1, correct: 0, incorrect: 1 });
  });

  it('laat een gemist woord in de snelrit nog eens meerijden, zonder het dubbel te tellen', () => {
    firstLeg(false);
    fireEvent.click(screen.getByText('Rijd door'));
    type('la soglia');
    type('il rimpianto');
    expect(screen.getByText('praten')).toBeInTheDocument();
    type('parlare');
    expect(sessions()[1]).toMatchObject({ wordsStudied: 2, correct: 2 });
  });

  describe('de snelrit', () => {
    beforeEach(() => { H.state.legs = [{ form: 'snel', cards: [quick('w2'), quick('w3')], between: [], after: [] }]; });

    it('gaat door zodra het hele woord er staat, zonder knop en zonder leeg veld ertussen', () => {
      renderStudy();
      const input = field();
      type('la sogli');
      expect(screen.getByText('de drempel')).toBeInTheDocument();
      type('la soglia');
      expect(screen.getByText('de spijt')).toBeInTheDocument();
      expect(screen.getByText('la soglia')).toBeInTheDocument();
      // Hetzelfde veld, anders klapt op de telefoon het toetsenbord dicht.
      expect(field()).toBe(input);
      expect(input.value).toBe('');
      expect(H.state.upsertFsrsState).toHaveBeenCalledWith('w2', 'typed_nl_it', expect.anything());
    });

    it('gaat niet door op het woord zonder lidwoord, en rekent een verkeerd lidwoord bijna goed', () => {
      renderStudy();
      type('soglia');
      expect(screen.getByText('de drempel')).toBeInTheDocument();
      type('il soglia');
      expect(screen.getByText('de drempel')).toBeInTheDocument();
      type('la soglia');
      expect(screen.getByText('de spijt')).toBeInTheDocument();
      expect(screen.getByText(/let op het lidwoord/)).toBeInTheDocument();
      type('il rimpianto');
      expect(screen.getByText('de drempel')).toBeInTheDocument(); // komt nog een keer terug
      type('la soglia');
      expect(sessions()[0]).toMatchObject({ wordsStudied: 2, correct: 1 });
    });

    it('toont bij een misser het antwoord zonder dat je iets overtypt, en vraagt het later nog eens', () => {
      renderStudy();
      const input = field();
      fireEvent.click(screen.getByText('Ik weet het niet'));
      expect(screen.getByText('Nog niet, dit is het')).toBeInTheDocument();
      expect(screen.getByText('la soglia')).toBeInTheDocument();
      expect(screen.getByText('de drempel')).toBeInTheDocument();
      // Typen doet hier niets; het veld blijft wel bestaan, voor het toetsenbord.
      type('la soglia');
      expect(screen.getByText('Nog niet, dit is het')).toBeInTheDocument();
      expect(field()).toBe(input);
      act(() => { vi.advanceTimersByTime(700); });
      fireEvent.click(screen.getByText('Verder'));
      expect(screen.getByText('de spijt')).toBeInTheDocument();
      expect(field()).toBe(input);
      type('il rimpianto');
      expect(screen.getByText('de drempel')).toBeInTheDocument();
      type('la soglia');
      expect(sessions()[0]).toMatchObject({ wordsStudied: 2, correct: 1 });
    });

    it('slaat het antwoord niet over als je dubbel tikt', () => {
      renderStudy();
      fireEvent.click(screen.getByText('Ik weet het niet'));
      fireEvent.click(screen.getByText('Verder'));
      expect(screen.getByText('Nog niet, dit is het')).toBeInTheDocument();
    });

    it('haalt een fout woord weg dat het toetsenbord voor het volgende plakt', () => {
      renderStudy();
      type('mangiare');
      fireEvent.click(screen.getByText('Nakijken'));
      act(() => { vi.advanceTimersByTime(700); });
      fireEvent.click(screen.getByText('Verder'));
      type('mangiarei');
      expect(field().value).toBe('i');
    });

    it('ziet een Enter vlak na het wisselen niet als "ik weet het niet"', () => {
      renderStudy();
      type('la soglia');
      expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(false);
      act(() => { vi.advanceTimersByTime(700); });
      expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(true);
    });

    it('haalt een vorig woord weg dat het toetsenbord ervoor plakt', () => {
      renderStudy();
      type('la soglia');
      type('la sogliai');
      expect(field().value).toBe('i');
      type('il rimpianto');
      expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    });
  });
});

describe('Study – oefeningen tussen de woorden', () => {
  const loose = (id: string) => ({ cardId: id, mode: 'typed_nl_it', dueDate: null });
  const gap = (id: string, source: string, answer: string) => ({
    id, construction: 'futuro', kind: 'gap', source, prompt: `Vraag ${id} ___.`, answer, accept: [answer],
  });
  const words = ['uno', 'due', 'tre'];
  const field = () => screen.getByRole<HTMLInputElement>('textbox');
  const answer = (value: string) => {
    fireEvent.change(field(), { target: { value } });
    fireEvent.click(screen.getByText('Nakijken'));
    act(() => { vi.advanceTimersByTime(1100); });
    const next = screen.queryByText('Verder');
    if (next) fireEvent.click(next);
  };
  const sessions = () => H.state.addSession.mock.calls.map(c => c[0] as Record<string, unknown>);

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    H.state.words = words.map((original, i) => H.makeWord({ id: `w${i}`, original, translation: `getal ${i}` }));
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('begint met een woord, zet je lesfout ertussen en bewaart beide apart', () => {
    H.state.legs = [{ form: 'zinnen', cards: ['w0', 'w1', 'w2'].map(loose), between: [gap('l_a', 'lesson', 'andrò')], after: [] }];
    renderStudy();
    expect(screen.getByText('getal 0')).toBeInTheDocument();
    answer('uno');
    expect(screen.queryByText('getal 1')).not.toBeInTheDocument();
    answer('andrò');
    expect(screen.getByText('getal 1')).toBeInTheDocument();
    answer('due');
    answer('tre');

    expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    expect(screen.getByText('Oefeningen meteen goed')).toBeInTheDocument();
    expect(H.state.addLog.mock.calls.map(c => c[0])).toEqual([expect.objectContaining({ exerciseId: 'l_a', correct: true, attempt: 1 })]);
    expect(sessions()).toEqual([
      expect.objectContaining({ kind: 'words', construction: 'dag', wordsStudied: 3, completed: true }),
      expect.objectContaining({ kind: 'lesson', construction: null, wordsStudied: 1, correct: 1 }),
    ]);
  });

  it('vraagt een gemiste oefening aan het eind nog één keer, en telt de eerste poging', () => {
    H.state.legs = [{ form: 'zinnen', cards: [loose('w0')], between: [gap('l_a', 'lesson', 'andrò')], after: [] }];
    renderStudy();
    answer('uno');
    answer('vado');
    answer('andrò');
    expect(screen.getByText('Rit gereden')).toBeInTheDocument();
    expect(H.state.addLog.mock.calls.map(c => [c[0].attempt, c[0].correct])).toEqual([[1, false], [2, true]]);
    expect(sessions()[1]).toMatchObject({ kind: 'lesson', wordsStudied: 1, correct: 0 });
  });

  it('legt een nieuw onderwerp eerst uit, en plant het daarna', () => {
    H.state.legs = [{
      form: 'grammatica', cards: [], between: [], topic: { id: 'futuro', first: true },
      after: ['a', 'b', 'c'].map(id => gap(id, 'bank', 'andrò')),
    }];
    renderStudy();
    expect(screen.getByText('Zo werkt het.', { exact: false })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Naar de oefeningen'));
    answer('andrò');
    answer('andrò');
    answer('andrò');
    expect(H.state.reviewed).toHaveBeenCalledWith('futuro', 1);
    expect(sessions()).toEqual([expect.objectContaining({ kind: 'grammar', construction: 'futuro', wordsStudied: 3, completed: true })]);
  });
});
