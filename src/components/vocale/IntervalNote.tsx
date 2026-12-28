import { useEffect, useState } from 'react';

/** Ook het kortste interval moet zichtbaar zijn op wit. */
const MIN_ALPHA = 0.22;

/**
 * Het briefje dat na een goed antwoord op het invoerveld verschijnt: wanneer
 * dit woord terugkomt, bondig: `+6 d`, `+4 wk`, `+2 mnd`.
 *
 * Eén kleur in oplopende sterkte. Vol oranje valt samen met de drempel voor
 * "vast", dus de kleur zegt hoe vast het woord zit.
 */
export default function IntervalNote({ text, tone }: { text: string; tone: number }) {
  const [shown, setShown] = useState(false);

  // Meteen opkomen, samen met de groene flits. Twee frames wachten omdat de
  // beginstand eerst geschilderd moet zijn; anders staat het briefje er in één
  // keer en loopt de overgang niet.
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setShown(true));
    });
    return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
  }, []);

  const alpha = MIN_ALPHA + (1 - MIN_ALPHA) * Math.min(1, Math.max(0, tone));

  return (
    <div
      aria-live="polite"
      className={
        `pointer-events-none absolute right-3 top-1/2 rotate-[-1.5deg] ` +
        `sign tabular rounded-key px-3 py-1.5 text-base text-ink ` +
        `transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.2,0,0.2,1)] ` +
        (shown
          ? 'translate-y-[-50%] opacity-100'
          : 'translate-y-[calc(-50%+6px)] scale-[0.98] opacity-0')
      }
      style={{ backgroundColor: `oklch(var(--arancio) / ${alpha.toFixed(3)})` }}
    >
      {text}
    </div>
  );
}
