import { stripAnnotations } from '@/lib/translation-utils';
import { ItalianText, SessionScreen } from '@/components/vocale/Primitives';
import { PAROLE } from '@/components/tram/lines';
import { cn } from '@/lib/utils';

/** Plaats in de sessie plus de sluitknop; elke kaart zet die op zijn bord. */
export interface SessionFrame {
  position: number;
  total: number;
  onClose: () => void;
  /** De halte waar je naartoe rijdt, of de vorm van dit stuk. */
  stop?: string;
  stopLang?: string;
}

/** Het scherm van één woord: de vraag op het oranje bord, het antwoord eronder. */
export default function WordScreen({
  frame, label, requirement, prompt, children,
}: {
  frame: SessionFrame;
  label: string;
  requirement?: string;
  prompt: React.ReactNode;
  children: React.ReactNode;
}) {
  const { stop, stopLang, ...rest } = frame;
  return (
    <SessionScreen
      line={PAROLE} {...rest}
      label={stop ? <span className="flex justify-between gap-3">{label}<span lang={stopLang} className="flex-none">{stop}</span></span> : label}
      board={<>{prompt}{requirement && <p className="mt-2 font-semibold">{requirement}</p>}</>}
    >
      {children}
    </SessionScreen>
  );
}

/** Lange omschrijvingen krijgen een kleinere letter, anders duwen ze het veld van het scherm. */
const size = (text: string) => (text.length > 60 ? 'text-xl' : text.length > 26 ? 'text-2xl' : 'text-3xl');

export function ItalianPrompt({ word }: { word: string }) {
  const text = stripAnnotations(word);
  return <ItalianText className={cn('block break-words', size(text))}>{text}</ItalianText>;
}

export function DutchPrompt({ text }: { text: string }) {
  return <p className={cn('sign break-words', size(text))}>{text}</p>;
}

const ITALIAN_ARTICLES = ['il ', 'lo ', 'la ', "l'", 'i ', 'gli ', 'le '];

/** Verwacht het antwoord een lidwoord? Dat staat in het opgeslagen woord zelf. */
export function requiresArticle(original: string): boolean {
  const lower = original.trim().toLowerCase();
  return ITALIAN_ARTICLES.some(article => lower.startsWith(article));
}
