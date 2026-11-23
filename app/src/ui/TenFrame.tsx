import './pictures.css';

/**
 * A ten frame: two rows of five. `n` blue counters, then `added` yellow ones filling the empty places.
 * It always fills along the top row first, so that five is seen: the app teaches one structure, ones,
 * fives and tens.
 */
export function TenFrame({ n, added = 0, lit = false, moving = false }: { n: number; added?: number; /** The top row is lit as one block: a full row is five. */ lit?: boolean; /** Counters that arrive come in together, as one move (Oreo's demonstration). */ moving?: boolean }) {
  return (
    <div
      className={['frame', lit && 'toplit', moving && 'moving'].filter(Boolean).join(' ')} role="img" aria-label={`ten frame with ${n} counters`}
      data-n={n} data-top={Math.min(n, 5)} data-bottom={Math.max(0, n - 5)} data-lit={lit || undefined}
    >
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="cell">
          {i < n ? <div className="dot" /> : i < n + added ? <div className="dot sun" /> : null}
        </div>
      ))}
    </div>
  );
}
