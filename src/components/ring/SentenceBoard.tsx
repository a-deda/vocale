import type { Stage } from '@/lib/ring/ride';
import type { Piece } from '@/lib/ring/sentence';
import { cn } from '@/lib/utils';

/**
 * Een zin op het bord. Het gevraagde woord is een open plek die meegroeit met wat
 * je typt; woorden die hierna nog komen staan als streepje, anders verklapt de
 * ene vraag de volgende. Zo loopt de zin plek voor plek vol.
 */
export default function SentenceBoard({ stage, fill, settled = false, soft }: {
  stage: Stage;
  /** Wat er nu op de open plek staat. */
  fill: string;
  /** Nagekeken: het woord staat vast in de zin. */
  settled?: boolean;
  /** Kleur van de vertaling eronder. */
  soft: string;
}) {
  const { sentence, open } = stage;
  const [current, ...later] = open;
  return (
    <>
      <p lang="it" className="italian text-2xl sm:text-[29px] sm:leading-[1.3]">
        {sentence.it.map((piece, i) => {
          if (piece.wordId === current && piece.wordId) return <Gap key={i} fill={fill} settled={settled} length={piece.text.length} />;
          if (piece.wordId && later.includes(piece.wordId)) {
            return (
              <span key={i} className="inline-block w-12 border-b-[4px] border-dotted border-current align-baseline opacity-55">
                <span className="sr-only">nog een open plek</span>&nbsp;
              </span>
            );
          }
          return <span key={i}>{piece.text}</span>;
        })}
      </p>
      <p className={cn('mt-2.5 text-lg leading-snug', soft)}>
        <Marked pieces={sentence.nl} wordId={current} />
      </p>
    </>
  );
}

function Gap({ fill, settled, length }: { fill: string; settled: boolean; length: number }) {
  return (
    <span
      className={cn(
        'inline-block rounded-[5px] border-b-[4px] border-current text-center align-baseline leading-[1.15]',
        !settled && 'px-1',
      )}
      // Nagekeken is het weer een gewone zin: geen gat meer vóór de komma.
      style={settled ? undefined : { minWidth: `${Math.min(9, Math.max(3, length * 0.5))}em` }}
    >
      {fill || <span role="img" aria-label="open plek">&nbsp;</span>}
    </span>
  );
}

/** Een zin waarin één woord eruit springt: dat is het woord waar het om gaat. */
export function Marked({ pieces, wordId }: { pieces: Piece[]; wordId: string | undefined }) {
  return (
    <>
      {pieces.map((piece, i) => (wordId && piece.wordId === wordId
        ? <mark key={i} className="rounded-[5px] bg-ink box-decoration-clone px-1.5 py-0.5 font-semibold text-sheet">{piece.text}</mark>
        : <span key={i}>{piece.text}</span>))}
    </>
  );
}
