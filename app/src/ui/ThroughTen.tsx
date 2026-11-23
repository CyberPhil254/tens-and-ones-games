import { Num } from './Num';
import './blocks.css';

/**
 * Taking away through ten, with the whole computation on the screen: 15 − 8.
 * Three areas that are always there: what she has (a red ten, standing as two fives, and blue ones), Oreo's bowl with one outlined
 * place for each one that is taken away, standing in fives (8 is 5 and 3), and under both a number line
 * from 0 to 20.
 *   stage 0  15 as one ten and five ones; the bowl is empty; a marker stands at 15
 *   stage 1  the five ones have gone into the bowl and stay there; the ten remains; one hop back from 15
 *            to 10, "− 5"; the line "15 − 5 = 10"
 *   stage 2  the ten has broken into ten ones in two fives, and three of them have gone into the bowl;
 *            seven remain, as five and two; a second hop from 10 back to 7, "− 3"; the line "10 − 3 = ?"
 * Nothing disappears: at the end she sees what is left, the bowl with all that was taken, both hops and
 * both little sums. The answer is not written anywhere as a digit until she has given it (`known`).
 */
export type ThroughStage = 0 | 1 | 2;

export function ThroughTen({ a, b, stage, known, cracking, onTapOnes, onTapTen, action }: {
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
  // The number line: 0 to 20, twenty steps across.
  const W = 420, X0 = 12, STEP = (W - 2 * X0) / 20, Y = 46, x = (n: number) => X0 + n * STEP;
  const hop = (from: number, to: number, label: string, key: string) => {
    const x1 = x(from), x2 = x(to), mid = (x1 + x2) / 2, up = Math.min(30, 12 + (x1 - x2) / 5);
    return (
      <g key={key} className="hop" data-from={from} data-to={to}>
        <path d={`M ${x1} ${Y - 4} Q ${mid} ${Y - 4 - up * 1.6} ${x2} ${Y - 4}`} />
        <path d={`M ${x2} ${Y - 4} l 7 -3 l -2 7 z`} className="tip" />
        <text x={mid} y={Y - 8 - up * 0.8} textAnchor="middle">{label}</text>
      </g>
    );
  };
  const at = stage === 0 ? a : stage === 1 ? 10 : left;
  return (
    <div className="thruwrap" data-testid="thru" data-stage={stage} data-a={a} data-b={b}>
      <div className="thru">
        <div className="has" role="img" data-testid="thru-has" data-tens={stage < 2 ? 1 : 0} data-ones={stage === 0 ? first : stage === 1 ? 0 : left}
          aria-label={stage === 0 ? `one ten and ${first} ones` : stage === 1 ? 'one ten' : `${left} ones left of the ten`}>
          {/* The ten stands as two fives side by side. Broken, it is ten ones in the same places: a dark five and a light five. */}
          <span className={['fives', stage < 2 && 'ten', cracking && 'crack', onTapTen && 'tap'].filter(Boolean).join(' ')} onClick={onTapTen} data-testid="thru-ten">
            {[0, 1].map((c) => (
              <span key={c} className="col">
                {Array.from({ length: 5 }, (_, r) => { const i = c * 5 + r; return <i key={r} className={stage < 2 ? 'red' : i < left ? shade(i) : 'went'} />; })}
              </span>
            ))}
          </span>
          {first > 0 && stage < 2 && (
            <span className={onTapOnes ? 'loose tap' : 'loose'} onClick={onTapOnes} data-testid="thru-ones">
              {[0, 1].filter((c) => c * 5 < first).map((c) => (
                <span key={c} className="col">
                  {Array.from({ length: Math.min(5, first - c * 5) }, (_, r) => <i key={r} className={stage === 0 ? shade(c * 5 + r) : 'went'} />)}
                </span>
              ))}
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
        <svg className="tline" viewBox={`0 0 ${W} 64`} role="img" data-testid="thru-line" data-at={at}
          aria-label={`number line from 0 to 20: ${stage === 0 ? `at ${a}` : stage === 1 ? `one hop back from ${a} to 10` : `a hop back from ${a} to 10 and a second hop back from 10`}`}>
          <line x1={X0} y1={Y} x2={W - X0} y2={Y} className="axis" />
          {Array.from({ length: 21 }, (_, n) => <line key={n} x1={x(n)} y1={Y - (n % 5 ? 4 : 7)} x2={x(n)} y2={Y + (n % 5 ? 4 : 7)} className={n % 5 ? 'tick' : 'tick big'} />)}
          {[0, 10, 20].map((n) => <text key={n} x={x(n)} y={Y + 17} textAnchor="middle" className="num">{n}</text>)}
          {stage >= 1 && hop(a, 10, `− ${first}`, 'h1')}
          {stage >= 2 && hop(10, left, `− ${rest}`, 'h2')}
          <circle cx={x(a)} cy={Y} r="5" className="from" />
          <circle cx={x(at)} cy={Y} r="6.5" className="at" />
        </svg>
      </div>
      <ol className="steplines" data-testid="steplines">
        {stage >= 1 && <li><Num n={a} /> − <Num n={first} /> = <Num n={10} /></li>}
        {stage >= 2 && <li><Num n={10} /> − <Num n={rest} /> = {known ? <Num n={left} /> : <b className="q">?</b>}</li>}
      </ol>
    </div>
  );
}
