import './pictures.css';

/**
 * A ten frame: two rows of five. `n` blue counters, then `added` yellow ones filling the empty places.
 * Usually it fills along the top row first, so that five is seen. With `pairs` it fills in pairs: the top
 * and the bottom of each column, from the left, so that twos are seen; an odd number has one single at the end.
 */
export function TenFrame({ n, added = 0, pairs = false }: { n: number; added?: number; pairs?: boolean }) {
  return (
    <div className="frame" role="img" aria-label={pairs ? `ten frame with ${n} counters, in pairs` : `ten frame with ${n} counters`} data-n={n} data-fill={pairs ? 'pairs' : 'rows'}>
      {Array.from({ length: 10 }, (_, i) => {
        // The place of this cell in the order of filling: along the rows, or down each column in turn.
        const k = pairs ? (i % 5) * 2 + Math.floor(i / 5) : i;
        return (
          <div key={i} className="cell">
            {k < n ? <div className="dot" /> : k < n + added ? <div className="dot sun" /> : null}
          </div>
        );
      })}
    </div>
  );
}
