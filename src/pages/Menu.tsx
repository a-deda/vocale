import { useRef, useState } from 'react';
import { CalendarPlus, ChevronRight, Download, LogOut, Upload } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import Choice from '@/components/vocale/Choice';
import { FIELD } from '@/components/vocale/Input';
import { BackHeader, Button, Label, Notice, Screen } from '@/components/vocale/Primitives';
import { supabase } from '@/integrations/supabase/client';
import type { AiState } from '@/lib/ai';
import { WEEKDAYS_NL, WEEKDAYS_NL_SHORT } from '@/lib/dates';
import { buildCalendar, downloadCalendar } from '@/lib/reminder';
import { minutesFor } from '@/lib/ring/legs';
import { useBack } from '@/lib/use-back';
import { cn } from '@/lib/utils';

const SESSION_SIZES = [10, 15, 20, 30];

const AI_TEXT: Record<AiState, [string, string]> = {
  unknown: ['Wordt nagekeken', ''],
  ready: ['Staat aan', 'Je kunt verse oefeningen laten maken en je eigen zinnen laten nakijken.'],
  off: ['Staat uit', 'In Vercel ontbreekt ANTHROPIC_API_KEY of ALLOWED_EMAILS. Alle lessen werken gewoon met de vaste oefeningen.'],
  not_allowed: ['Niet voor dit account', 'Zet dit e-mailadres in ALLOWED_EMAILS in Vercel om het aan te zetten.'],
  unreachable: ['Nu niet bereikbaar', 'Alle lessen werken gewoon met de vaste oefeningen.'],
};

/** Instellingen: hoe lang, wanneer, en je gegevens. */
export default function Menu() {
  const navigate = useNavigate();
  const back = useBack('/');
  const { words, stats, fsrsStates, updateStats } = useStore();
  const { prefs, setPrefs, today, ai, sync, unsent } = useGrammar();
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportWords = () => {
    const payload = words.map(word => ({
      original:    word.original,
      translation: word.translation,
      fsrs:        fsrsStates[word.id] ?? {},
    }));
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `vocale-${today}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  /** Import levert regels aan; bevestigen gebeurt op het toevoegscherm zelf. */
  const importWords = async (file: File) => {
    const text = await file.text();
    let lines = text;
    try {
      const parsed = JSON.parse(text);
      lines = (Array.isArray(parsed) ? parsed : [])
        .map((row: { original?: string; translation?: string }) =>
          row.translation ? `${row.original} - ${row.translation}` : String(row.original ?? ''))
        .filter(Boolean)
        .join('\n');
    } catch { /* geen JSON: een kale woordenlijst */ }
    navigate('/toevoegen', { state: { prefill: lines } });
  };

  const saveCalendar = () => {
    downloadCalendar(buildCalendar({ today, time: prefs.reminder, deepDay: prefs.deepDay, url: window.location.origin }));
    setSaved(true);
  };

  const [aiShort, aiLong] = AI_TEXT[ai];

  return (
    <Screen>
      <BackHeader onBack={back} title="Instellingen" />

      <div className="grid gap-8">
        {sync === 'missing' && (
          <Notice title="Grammatica staat alleen op dit toestel" tone="warn">
            De tabellen voor grammatica ontbreken in Supabase. Draai één keer het bestand
            {' '}<code className="break-all text-sm font-semibold">supabase/migrations/20261224000000_add_grammar.sql</code>.
            Wat hier al staat, gaat daarna vanzelf mee.
          </Notice>
        )}
        {sync === 'offline' && unsent > 0 && (
          <Notice title="Nog niet alles is verstuurd">Er wachten {unsent} antwoorden. Ze gaan mee zodra er verbinding is.</Notice>
        )}

        <section>
          <Label>Woorden per rit</Label>
          <p className="mt-0.5 text-sm text-ink-weak">{stats.dailyGoal} woorden in zinnen is ongeveer {minutesFor('zinnen', stats.dailyGoal)} minuten. De snelrit en grammatica komen daar nog achteraan; na elk stuk kun je stoppen.</p>
          <Choice
            label="Woorden per rit" className="mt-3" value={stats.dailyGoal}
            options={SESSION_SIZES.map(n => ({ value: n, label: n }))}
            onChange={dailyGoal => void updateStats({ dailyGoal })}
          />
        </section>

        <section>
          <Label>Dag van de weekles</Label>
          <p className="mt-0.5 text-sm text-ink-weak">
            {WEEKDAYS_NL[prefs.deepDay][0].toUpperCase() + WEEKDAYS_NL[prefs.deepDay].slice(1)} is de dag die de app voorstelt. Een andere dag in dezelfde week telt net zo goed.
          </p>
          <Choice
            label="Dag van de weekles" className="mt-3" value={prefs.deepDay}
            options={WEEKDAYS_NL_SHORT.map((label, value) => ({ value, label, title: WEEKDAYS_NL[value] }))}
            onChange={deepDay => { setPrefs({ deepDay }); setSaved(false); }}
          />
        </section>

        <section>
          <Label>Herinnering in je agenda</Label>
          <p className="mt-0.5 text-sm text-ink-weak">
            Zet elke dag een korte afspraak en één keer per week de weekles in je agenda.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <input
              type="time" value={prefs.reminder} aria-label="Tijd van de herinnering"
              onChange={e => { if (e.target.value) setPrefs({ reminder: e.target.value }); setSaved(false); }}
              className={cn(FIELD, 'tabular h-[54px] min-w-0')}
            />
            <Button variant="secondary" className="px-3" onClick={saveCalendar}>
              <CalendarPlus className="h-5 w-5" strokeWidth={2.2} aria-hidden /> Naar agenda
            </Button>
          </div>
          {saved && (
            <p role="status" className="mt-2 text-sm">
              Open het bestand vocale.ics om de afspraken toe te voegen. Verander je later de tijd, haal dan eerst de oude weg.
            </p>
          )}
        </section>

        <section>
          <Label>Verse oefeningen en nakijken</Label>
          <p className="mt-1"><b>{aiShort}.</b> <span className="text-ink-weak">{aiLong}</span></p>
        </section>

        <section>
          <Label>Je gegevens</Label>
          <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet">
            <li><Row onClick={() => fileRef.current?.click()} icon={<Upload className="h-5 w-5" strokeWidth={2.2} aria-hidden />}>Woorden importeren</Row></li>
            <li><Row onClick={exportWords} icon={<Download className="h-5 w-5" strokeWidth={2.2} aria-hidden />}>Woorden exporteren</Row></li>
            <li><RowLink to="/fsrs">Hoe de planning rekent</RowLink></li>
            <li><RowLink to="/profiel">Naam en foto</RowLink></li>
            <li><Row onClick={() => void supabase.auth.signOut()} icon={<LogOut className="h-5 w-5" strokeWidth={2.2} aria-hidden />}>Uitloggen</Row></li>
          </ul>
        </section>
      </div>

      <input
        ref={fileRef} type="file" accept=".json,.txt,.csv" className="hidden" tabIndex={-1} aria-hidden
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) void importWords(file);
          e.target.value = '';
        }}
      />
    </Screen>
  );
}

const ROW = 'flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left font-semibold transition-colors duration-150 hover:bg-press/60';

function Row({ icon, onClick, children }: { icon: React.ReactNode; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={ROW}>{children}<span className="text-ink-weak">{icon}</span></button>;
}

function RowLink({ to, children }: { to: string; children: React.ReactNode }) {
  return <Link to={to} className={ROW}>{children}<ChevronRight className="h-5 w-5 text-ink-weak" strokeWidth={2.4} aria-hidden /></Link>;
}
