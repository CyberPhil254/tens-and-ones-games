import { Num } from './Num';
import './blocks.css';

/**
 * Taking away through ten: 15 − 8. The mirror of AddThroughTen, drawn the same way.
 * What she has (a red ten as one tall rod, and blue ones in a column beside it), and Oreo's bowl with one outlined
 * place for each one that is taken away, standing in fives (8 is 5 and 3).
 *   stage 0  15 as one ten and five ones; the bowl is empty
 *   stage 1  the five ones have gone into the bowl and stay there; the ten remains; "15 − 5 − 3", the 15 − 5 joined by a bracket
 *   stage 2  the ten has broken into ten ones, and three of them have gone into the bowl; seven remain, as five
 *            and two; under the first line "10 − 3 = ?", the 10 under the bracket: one calculation made simpler
 * Nothing disappears: at the end she sees what is left and the bowl with all that was taken. No number line
 * (Philipp, 28 November: too much going on). The answer is not written anywhere as a digit until she has given it (`known`).
 */
export type ThroughStage = 0 | 1 | 2;

export function ThroughTen({ a, b, stage, known, cracking, onTapOnes, onTapTen, action, small }: {
  /** Smaller blocks: the picture stands over a number pad and must leave it room. */
  small?: boolean;
  a: number; b: number; stage: ThroughStage;
  /** She has given the answer: the last little sum shows it. */
  known?: boolean;
  /** The ten is shaking, about to break. */
  cracking?: boolean;
  onTapOnes?: () => void;
  onTapTen?: () => void;
  /** A round button beside the bowl: the next move, or "Show me again". */
  action?: React.ReactNode;
}) {
  const first = a - 10, rest = b - first, left = 10 - rest;
  const inBowl = stage === 0 ? 0 : stage === 1 ? first : b;
  // The ten as ones stands in two fives, the first dark and the second light. The rest is taken from the end.
  const shade = (i: number) => (i < 5 ? 'dark' : 'light');
  // Where each one in the bowl came from: the loose ones first, then the last ones of the broken ten.
  const bowl = Array.from({ length: b }, (_, i) => (i < first ? shade(i) : shade(9 - (i - first))));
  return (
    <div className="thruwrap" data-testid="thru" data-stage={stage} data-a={a} data-b={b}>
      <div className={small ? 'thru compact' : 'thru'}>
        <div className="has" role="img" data-testid="thru-has" data-tens={stage < 2 ? 1 : 0} data-ones={stage === 0 ? first : stage === 1 ? 0 : left}
          aria-label={stage === 0 ? `one ten and ${first} ones` : stage === 1 ? 'one ten' : `${left} ones left of the ten`}>
          {/* The ten is one tall rod, as a ten stands everywhere. Broken, it is ten ones in the same places: a dark five and a light five. */}
          <span className={['tower', stage < 2 && 'ten', cracking && 'crack', onTapTen && 'tap'].filter(Boolean).join(' ')} onClick={onTapTen} data-testid="thru-ten">
            {Array.from({ length: 10 }, (_, i) => <i key={i} className={stage < 2 ? 'red' : i < left ? shade(i) : 'went'} />)}
          </span>
          {first > 0 && stage < 2 && (
            <span className={onTapOnes ? 'tower loose tap' : 'tower loose'} onClick={onTapOnes} data-testid="thru-ones">
              {Array.from({ length: first }, (_, i) => <i key={i} className={stage === 0 ? shade(i) : 'went'} />)}
            </span>
          )}
        </div>
        <div className="bowlbox">
          <span className="minus" aria-hidden="true">− <Num n={b} /></span>
          <div className="obowl" role="img" data-testid="thru-bowl" data-places={b} data-full={inBowl} aria-label={`Oreo’s bowl: ${inBowl} of ${b} places are full`}>
            {Array.from({ length: b }, (_, i) => <i key={i} className={i < inBowl ? `in ${bowl[i]}${i >= first ? ' second' : ''}` : 'place'} />)}
          </div>
        </div>
        <div className="act">{action}</div>
      </div>
      {/* One calculation, written once and then made simpler: "15 − 5 − 3", and under it "10 − 3 = ?", the 10 standing
          under the bracket that joins the 15 and the 5. Not two sums side by side. */}
      <div className="onecalc" data-testid="steplines" data-rows={stage}>
        {stage >= 1 && (
          <>
            <span className="join" data-testid="calc-top"><Num n={a} /> − <Num n={first} /></span>
            <span className="more">− <Num n={rest} /></span>
            <span />
          </>
        )}
        {stage >= 2 && (
          <>
            <span className="joined" data-testid="calc-ten"><Num n={10} /></span>
            <span className="more">− <Num n={rest} /></span>
            <span className="is">= {known ? <Num n={left} /> : <b className="q">?</b>}</span>
          </>
        )}
      </div>
    </div>
  );
}
