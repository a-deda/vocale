import { Volume2 } from 'lucide-react';
import { diffWords } from '@/lib/grammar/lessons';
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

const Words = ({ words }: { words: string[] }) => <>{words.join(' ')}</>;

/** Jouw zin en de goede, met alleen het verschil gemarkeerd. */
export function SentenceDiff({ said, right, label = 'Jij schreef' }: { said: string; right: string; label?: string }) {
  const { before, wrong, right: fixed, after } = diffWords(said, right);
  const gapAfter = after.length > 0 ? ' ' : '';
  const gapBefore = before.length > 0 ? ' ' : '';
  return (
    <dl className="grid gap-2.5">
      <div>
        <dt className="text-sm text-ink-weak">{label}</dt>
        <dd lang="it" className="text-lg font-medium leading-snug">
          <Words words={before} />{gapBefore}
          {wrong.length > 0 && <span className="underline decoration-fout decoration-[3px] underline-offset-[5px]"><Words words={wrong} /></span>}
          {gapAfter}<Words words={after} />
        </dd>
      </div>
      <div>
        <dt className="text-sm text-ink-weak">Goed is</dt>
        <dd lang="it" className="italian text-xl leading-snug">
          <Words words={before} />{gapBefore}
          {fixed.length > 0 && <span className="underline decoration-goed decoration-[3px] underline-offset-[5px]"><Words words={fixed} /></span>}
          {gapAfter}<Words words={after} />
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
