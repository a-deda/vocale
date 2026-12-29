import { Fragment } from 'react';
import { Volume2 } from 'lucide-react';
import { diffParts, recognisable } from '@/lib/grammar/diff';
import type { Part } from '@/lib/grammar/diff';
import { canSpeak, speak } from '@/lib/speak';
import { cn } from '@/lib/utils';

/** Een Italiaanse zin met een open plek, waar je antwoord meteen in verschijnt. */
export function GapSentence({ prompt, fill, tone }: {
  prompt: string;
  fill: string;
  tone: 'open' | 'right' | 'wrong';
}) {
  const [before, after = ''] = prompt.split('___');
  return (
    <span lang="it">
      {before}
      <span
        className={cn(
          'inline-block min-w-[68px] rounded-[5px] border-b-[4px] border-current px-1 text-center align-baseline leading-[1.15]',
          tone === 'wrong' && 'line-through decoration-[3px]',
        )}
      >
        {fill || <span role="img" aria-label="open plek">&nbsp;</span>}
      </span>
      {after}
    </span>
  );
}

/** Eén van de twee zinnen, met onderstreept wat er in de andere anders is. */
function Marked({ parts, side, mark }: { parts: Part[]; side: 'wrong' | 'right'; mark: string | null }) {
  const shown = parts.map(p => ({ text: p[side].join(' '), differs: !p.same })).filter(p => p.text);
  return (
    <>
      {shown.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          {p.differs && mark ? <span className={cn('underline decoration-[3px] underline-offset-[5px]', mark)}>{p.text}</span> : p.text}
        </Fragment>
      ))}
    </>
  );
}

/** Jouw zin en de goede, met alleen het verschil gemarkeerd. */
export function SentenceDiff({ said, right, label = 'Jij schreef' }: { said: string; right: string; label?: string }) {
  const parts = diffParts(said, right);
  // Is het een andere zin geworden, dan staat er onder elk woord een streep en zegt die niets.
  const marked = recognisable(parts) || right.split(/\s+/).length <= 3;
  return (
    <dl className="grid gap-2.5">
      <div>
        <dt className="text-sm text-ink-weak">{label}</dt>
        <dd lang="it" className="text-lg font-medium leading-snug">
          <Marked parts={parts} side="wrong" mark={marked ? 'decoration-fout' : null} />
        </dd>
      </div>
      <div>
        <dt className="text-sm text-ink-weak">Goed is</dt>
        <dd lang="it" className="italian text-xl leading-snug">
          <Marked parts={parts} side="right" mark={marked ? 'decoration-goed' : null} />
        </dd>
      </div>
    </dl>
  );
}

export function SpeakButton({ text, className }: { text: string; className?: string }) {
  if (!canSpeak()) return null;
  return (
    <button
      type="button"
      onClick={() => speak(text)}
      aria-label="Voorlezen"
      className={cn('grid h-11 w-11 flex-none place-items-center rounded-full transition-colors duration-150 hover:bg-ink/10', className)}
    >
      <Volume2 className="h-[22px] w-[22px]" strokeWidth={2.2} aria-hidden />
    </button>
  );
}
