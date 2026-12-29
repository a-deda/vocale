import { useState } from 'react';
import { useGrammar } from '@/components/GrammarProvider';
import { dateRelative, dateShort } from '@/lib/dates';
import { perTurn, shareOf, TREND_FROM, trendOf } from '@/lib/talk';
import type { LessonTalk } from '@/lib/use-talk';
import MeterRow from './MeterRow';
import Pills from './Pills';
import ShareBar, { ShareLegend } from './ShareBar';
import { ChartTable, EmptyNote, StatBlock } from './StatBlock';
import TrendChart from './TrendChart';

/** Zoveel lessen staan er naast elkaar; de rest zit in de trend. */
const SHOWN = 6;

/** Een kleiner verschil dan dit deel is ruis, geen richting. */
const FLAT = 0.1;

const percent = (v: number) => `${Math.round(v * 100)}%`;
const nl = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');

const MEASURES = [
  { id: 'deel', label: 'jouw deel', of: shareOf, format: percent, step: 0.1, line: 'jouw deel van het gesprek' },
  { id: 'woorden', label: 'woorden', of: (t: LessonTalk) => t.mine, format: (v: number) => String(Math.round(v)), step: 500, line: 'het aantal woorden dat je zei' },
  { id: 'beurt', label: 'per beurt', of: perTurn, format: nl, step: 2, line: 'het aantal woorden per beurt' },
] as const;

/** Wat je in je lessen zelf zei, naast je docent, en hoe dat verloopt. */
export default function SpeakingStats({ columns }: { columns: string }) {
  const { talks, today, lessons } = useGrammar();
  const [id, setId] = useState<(typeof MEASURES)[number]['id']>('deel');

  if (talks.length === 0) {
    return (
      <StatBlock label="Nog geen gesprek gemeten">
        <EmptyNote
          title="Deze cijfers komen uit je opgenomen lessen."
          body={lessons.length > 0
            ? 'In je lessen is niet te horen wie er praat. Neem in Aiuto jezelf en je docent elk apart op.'
            : 'Na je eerste les uit Aiuto staat hier hoeveel jij zei.'}
        />
      </StatBlock>
    );
  }

  const [last] = talks;
  const recent = talks.slice(0, SHOWN);
  const most = Math.max(...recent.map(t => t.mine));
  const longest = Math.max(...recent.map(perTurn));

  const oldFirst = [...talks].reverse();
  const measure = MEASURES.find(m => m.id === id)!;
  const values = oldFirst.map(measure.of);
  const trend = trendOf(values);
  const flat = !!trend && Math.abs(trend.to - trend.from) < FLAT * Math.max(trend.from, trend.to);

  return (
    <div className={columns}>
      <StatBlock label="Jij en je docent" note="Geteld in woorden, niet in minuten.">
        <p className="mb-5 flex items-end gap-3">
          <span className="roll text-[64px] leading-[0.85]">{percent(shareOf(last))}</span>
          <span className="sign text-lg leading-tight">van wat er gezegd werd,<br />kwam van jou</span>
        </p>
        <div className="grid gap-2.5">
          {recent.map(t => <ShareBar key={t.id} label={dateShort(t.date)} share={shareOf(t)} strong={t === last} />)}
        </div>
        <div className="mt-3"><ShareLegend /></div>
        <ChartTable
          head={['les', 'jij', 'docent', 'jouw deel']}
          rows={recent.map(t => [dateShort(t.date), t.mine, t.theirs, percent(shareOf(t))])}
        />
      </StatBlock>

      <StatBlock label="Hoeveel je zei" note="Een langere les levert vanzelf meer woorden op.">
        <p className="mb-4"><span className="roll text-[64px] leading-[0.85]">{last.mine}</span> <span className="sign text-xl">woorden</span></p>
        <div className="grid gap-2.5">
          {recent.map(t => <MeterRow key={t.id} label={dateShort(t.date)} share={t.mine / most} value={String(t.mine)} fill="bg-tramgroen" />)}
        </div>
        <p className="mt-4 text-ink-weak">
          {dateRelative(last.date, today) === 'vandaag' ? 'Vandaag' : `Op ${dateShort(last.date)}`} gebruikte je {last.distinct} verschillende woorden.
        </p>
      </StatBlock>

      <StatBlock label="Woorden per beurt" note="Losse antwoorden als sì en certo tellen ook als beurt.">
        <p className="mb-4"><span className="roll text-[64px] leading-[0.85]">{nl(perTurn(last))}</span> <span className="sign text-xl">gemiddeld</span></p>
        <div className="grid gap-2.5">
          {recent.map(t => <MeterRow key={t.id} label={dateShort(t.date)} share={perTurn(t) / longest} value={nl(perTurn(t))} fill="bg-tramgroen" />)}
        </div>
      </StatBlock>

      <StatBlock label="De trend">
        {trend
          ? (
            <>
              <Pills label="Welke maat" className="-mt-1 mb-4" value={id} options={MEASURES} onChange={v => setId(v)} />
              <TrendChart
                key={id} label={measure.label} step={measure.step} format={measure.format} trend={trend}
                points={oldFirst.map((t, i) => ({ key: t.id, title: dateShort(t.date), value: values[i] }))}
              />
              <p className="mt-3">
                {flat
                  ? <>Over {talks.length} lessen bleef {measure.line} gelijk, rond <b>{measure.format((trend.from + trend.to) / 2)}</b>.</>
                  : <>Over {talks.length} lessen ging {measure.line} van ongeveer <b>{measure.format(trend.from)}</b> naar <b>{measure.format(trend.to)}</b>.</>}
              </p>
              <ChartTable head={['les', measure.label]} rows={talks.map(t => [dateShort(t.date), measure.format(measure.of(t))])} />
            </>
          )
          : (
            <EmptyNote
              title={`Nog ${TREND_FROM - talks.length} ${TREND_FROM - talks.length === 1 ? 'les' : 'lessen'} te gaan.`}
              body={`Vanaf ${TREND_FROM} lessen staat hier hoe je spreken verloopt. Met minder kan één druk gesprek alles bepalen.`}
            />
          )}
      </StatBlock>
    </div>
  );
}
