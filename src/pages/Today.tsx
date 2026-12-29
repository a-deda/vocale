import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import RideBoard from '@/components/today/RideBoard';
import StreakRow from '@/components/today/StreakRow';
import TalkCard from '@/components/today/TalkCard';
import ThemeCard from '@/components/today/ThemeCard';
import Tiles from '@/components/today/Tiles';
import type { TileInfo } from '@/components/today/Tiles';
import { CAPOLINEA, LEZIONE, lineOfConstruction, PAROLE, SNELRIT, STRUIKEL } from '@/components/tram/lines';
import { Label, Notice, Screen, ScreenHeader } from '@/components/vocale/Primitives';
import { dateItalian, weekdayItalian } from '@/lib/dates';
import { minutesFor, QUICK_SIZE, STUMBLE_SIZE } from '@/lib/ring/legs';
import { themeNews } from '@/lib/ring/themes';
import { studiedDays } from '@/lib/streak';

/** Op de dag van je les en de dag erna staat hier wat je zelf zei. */
const TALK_DAYS = 1;

const wordsAndTime = (n: number, minutes: number) => `${n} ${n === 1 ? 'woord' : 'woorden'}, ${minutes} min`;

/** Vandaag: je reeks, één bord om te vertrekken, en vier tegels om zelf te kiezen. */
export default function Today() {
  const { words, sessions, stats, reviewLogs, loading } = useStore();
  const { today, route, streak, ready, themes, known, talks, lastLesson, daysSinceLesson, stumbles, quickCount } = useGrammar();

  const studied = useMemo(() => studiedDays(sessions), [sessions]);
  const news = useMemo(() => themeNews(themes, words, reviewLogs, today), [themes, words, reviewLogs, today]);

  const header = <ScreenHeader lang="it" title={<><span className="block">{weekdayItalian(today)}</span><span className="block text-ink-weak">{dateItalian(today)}</span></>} />;

  if (loading || !ready) {
    return (
      <Screen wide>
        {header}
        <div className="grid gap-3" aria-busy="true" aria-label="Laden">
          {[64, 156, 280, 200].map(h => <div key={h} className="animate-pulse rounded-sign bg-press" style={{ height: h }} />)}
        </div>
      </Screen>
    );
  }

  const quick = Math.min(QUICK_SIZE, quickCount);
  const stumble = Math.min(STUMBLE_SIZE, stumbles.length);
  const { topic } = route;
  const tiles: TileInfo[] = [
    words.length > 0 && {
      to: '/snelrit', line: SNELRIT, name: 'Snelrit',
      about: quick > 0 ? wordsAndTime(quick, minutesFor('snel', quick)) : 'vooruit oefenen',
    },
    lastLesson && { to: '/laatste-les', line: LEZIONE, name: 'Laatste les', about: 'fouten en woorden' },
    { to: `/les/${topic.id}`, line: lineOfConstruction(topic.id), name: 'Grammatica', about: 'één onderwerp, 5 min' },
    stumble > 0 && { to: '/struikelwoorden', line: STRUIKEL, name: 'Lastig', about: wordsAndTime(stumble, minutesFor('struikel', stumble)) },
    // Reserves, zodat er altijd vier liggen.
    themes.length > 0 && { to: '/woorden', line: PAROLE, name: 'Thema', about: 'zelf een thema kiezen' },
    { to: '/capolinea', line: CAPOLINEA, name: 'Weekles', about: 'een half uur de diepte in' },
  ].filter((t): t is TileInfo => !!t).slice(0, 4);

  const justHadLesson = daysSinceLesson !== null && daysSinceLesson >= 0 && daysSinceLesson <= TALK_DAYS;
  const [talk, before] = talks;
  const showTalk = justHadLesson && talk?.id === lastLesson?.id;

  return (
    <Screen wide>
      {header}
      <div className="grid gap-3 lg:gap-4">
        <StreakRow today={today} studied={studied} streak={streak} scioperi={stats.streakFreezes} />
        {words.length > 0 ? <RideBoard rode={route.rode} /> : (
          <Notice
            title="Nog geen woorden"
            action={
              <Link to="/toevoegen" className="sign inline-flex min-h-[44px] items-center gap-2 underline decoration-2 underline-offset-4">
                Woorden toevoegen <ArrowRight className="h-5 w-5" strokeWidth={2.4} aria-hidden />
              </Link>
            }
          >
            Je rit vult zich zodra je woorden toevoegt. Eén per regel, de vertaling mag de app maken.
          </Notice>
        )}
      </div>

      <section className="mt-6" aria-label="Zelf kiezen">
        <Label className="mb-2.5">Of kies zelf</Label>
        <Tiles tiles={tiles} />
      </section>

      <div className="mt-6 lg:max-w-[560px]">
        {showTalk ? <TalkCard last={talk} before={before} />
          : themes.length > 0 && <ThemeCard themes={themes} total={known.count ? known.known / known.count : 0} {...news} />}
      </div>
    </Screen>
  );
}
