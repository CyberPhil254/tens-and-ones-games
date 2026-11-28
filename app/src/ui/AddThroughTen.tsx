import { Num } from './Num';
import './blocks.css';

/**
 * Adding through ten, in tens and ones: 4 + 9. The mirror of ThroughTen: taking away unpacks a ten, adding packs one.
 * It starts from the bigger number, whichever comes first in the sum.
 *   stage 0  the 9 as blue ones in one tall column, five and four, with one empty outlined place up to ten; beside them the 4
 *   packing  one of the 4 has gone into the empty place: ten blue ones stand there for a moment
 *   stage 1  the ten ones have packed into one red ten; three ones wait beside it; "9 + 1 + 3", the 9 + 1 joined by a bracket
 *   stage 2  the three ones stand beside the red ten; under it "10 + 3 = ?", the 10 under the bracket: one calculation made simpler
 * Only the blocks and the two little sums: no number line here (Philipp, 28 November: too much going on).
 * The answer is not written anywhere as a digit until she has given it (`known`): then the red 1 and the blue 3
 * of 13 stand above the ten and the ones.
 */
export type AddStage = 0 | 1 | 2;

export function AddThroughTen({ a, b, stage, packing, known, onTap, action, small: compact }: {
  /** Smaller blocks: the picture stands over a number pad and must leave it room. */
  small?: boolean;
  a: number; b: number; stage: AddStage;
  /** Between stage 0 and 1: the place is filled, and the ten ones are about to pack. */
  packing?: boolean;
  /** She has given the answer: the number stands above the blocks, and the last little sum shows it. */
  known?: boolean;
  /** She can make the next move by tapping the ones. */
  onTap?: () => void;
  /** A round button beside the picture: the next move, or "Show me again". */
  action?: React.ReactNode;
}) {
  const big = Math.max(a, b), small = Math.min(a, b), first = 10 - big, rest = small - first, ans = a + b;
  const shade = (i: number) => (i < 5 ? 'dark' : 'light');
  const filled = stage === 0 && !!packing;
  const tenth = stage > 0 || filled;
  /** How many of the smaller number still stand in their own group. */
  const waiting = stage === 0 && !filled ? small : rest;
  return (
    <div className="thruwrap addwrap" data-testid="addthru" data-stage={stage} data-packing={filled || undefined} data-a={a} data-b={b}>
      <div className={compact ? "thru addthru compact" : "thru addthru"}>
        <div className="addcol">
          {/* The number she made, once she has said it: its tens digit red over the ten, its ones digit blue over the ones. */}
          {known && <div className="addnum" data-testid="addthru-num"><Num n={ans} /></div>}
          <div className="has" role="img" data-testid="addthru-has" data-tens={stage > 0 ? 1 : 0} data-ones={stage === 0 ? (filled ? 10 : big) + waiting : rest}
            aria-label={stage === 0 ? `${big} ones with ${first === 1 ? 'one empty place' : `${first} empty places`} up to ten, and ${small} more ones` : `one ten and ${rest} ${rest === 1 ? 'one' : 'ones'}`}>
            {/* Ten places in one tall column, with a gap after the fifth, as a ten stands everywhere. Packed, it is one red ten. */}
            <span className={['tower', stage > 0 && 'ten', stage > 0 && 'packed'].filter(Boolean).join(' ')} data-testid="addthru-ten">
              {Array.from({ length: 10 }, (_, i) => <i key={i} className={stage > 0 ? 'red' : i < big ? shade(i) : tenth ? `${shade(i)} came` : 'place'} />)}
            </span>
            {stage < 2 && <span className="plus" aria-hidden="true">+</span>}
            {/* The smaller number, in a column of its own. The ones that went to fill the ten leave their places outlined until the rest moves up. */}
            <span className={['tower', 'loose', stage === 2 && 'beside', onTap && 'tap'].filter(Boolean).join(' ')} onClick={onTap} data-testid="addthru-ones">
              {Array.from({ length: stage === 2 ? rest : small }, (_, i) => <i key={i} className={i < waiting ? shade(i) : 'went'} />)}
            </span>
          </div>
        </div>
        <div className="act">{action}</div>
      </div>
      {/* One calculation, written once and then made simpler: "9 + 1 + 4", and under it "10 + 4 = ?", the 10 standing
          under the bracket that joins the 9 and the 1. Not two sums side by side. */}
      <div className="onecalc" data-testid="steplines" data-rows={stage}>
        {stage >= 1 && (
          <>
            <span className="join" data-testid="calc-top"><Num n={big} /> + <Num n={first} /></span>
            <span className="more">+ <Num n={rest} /></span>
            <span />
          </>
        )}
        {stage >= 2 && (
          <>
            <span className="joined" data-testid="calc-ten"><Num n={10} /></span>
            <span className="more">+ <Num n={rest} /></span>
            <span className="is">= {known ? <Num n={ans} /> : <b className="q">?</b>}</span>
          </>
        )}
      </div>
    </div>
  );
}
