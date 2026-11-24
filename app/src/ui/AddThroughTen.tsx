import { Num } from './Num';
import './blocks.css';

/**
 * Adding through ten, in tens and ones: 4 + 9. The mirror of ThroughTen: taking away unpacks a ten, adding packs one.
 * It starts from the bigger number, whichever comes first in the sum.
 *   stage 0  the 9 as blue ones, standing as five and four, with one empty outlined place up to ten; beside them the 4;
 *            a marker stands at 9 on the number line
 *   packing  one of the 4 has gone into the empty place: ten blue ones stand there for a moment
 *   stage 1  the ten ones have packed into one red ten; three ones wait beside it; "9 + 1 = 10"; a hop from 9 to 10
 *   stage 2  the three ones stand beside the red ten; "10 + 3 = ?"; a second hop from 10 to 13
 * The answer is not written anywhere as a digit until she has given it (`known`): then the red 1 and the blue 3
 * of 13 stand above the ten and the ones.
 */
export type AddStage = 0 | 1 | 2;

export function AddThroughTen({ a, b, stage, packing, known, onTap, action }: {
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
  // The number line: 0 to 20, twenty steps across.
  const W = 420, X0 = 12, STEP = (W - 2 * X0) / 20, Y = 46, x = (n: number) => X0 + n * STEP;
  const hop = (from: number, to: number, label: string, key: string) => {
    const x1 = x(from), x2 = x(to), mid = (x1 + x2) / 2, up = Math.min(30, 12 + (x2 - x1) / 5);
    return (
      <g key={key} className="hop" data-from={from} data-to={to}>
        <path d={`M ${x1} ${Y - 4} Q ${mid} ${Y - 4 - up * 1.6} ${x2} ${Y - 4}`} />
        <path d={`M ${x2} ${Y - 4} l -7 -3 l 2 7 z`} className="tip" />
        <text x={mid} y={Y - 8 - up * 0.8} textAnchor="middle">{label}</text>
      </g>
    );
  };
  const at = stage === 0 ? big : stage === 1 ? 10 : ans;
  return (
    <div className="thruwrap addwrap" data-testid="addthru" data-stage={stage} data-packing={filled || undefined} data-a={a} data-b={b}>
      <div className="thru addthru">
        <div className="addcol">
          {/* The number she made, once she has said it: its tens digit red over the ten, its ones digit blue over the ones. */}
          {known && <div className="addnum" data-testid="addthru-num"><Num n={ans} /></div>}
          <div className="has" role="img" data-testid="addthru-has" data-tens={stage > 0 ? 1 : 0} data-ones={stage === 0 ? (filled ? 10 : big) + waiting : rest}
            aria-label={stage === 0 ? `${big} ones with ${first === 1 ? 'one empty place' : `${first} empty places`} up to ten, and ${small} more ones` : `one ten and ${rest} ${rest === 1 ? 'one' : 'ones'}`}>
            {/* Ten places in two fives. Packed, they are one red ten standing as two fives. */}
            <span className={['fives', stage > 0 && 'ten', stage > 0 && 'packed'].filter(Boolean).join(' ')} data-testid="addthru-ten">
              {[0, 1].map((c) => (
                <span key={c} className="col">
                  {Array.from({ length: 5 }, (_, r) => {
                    const i = c * 5 + r;
                    return <i key={r} className={stage > 0 ? 'red' : i < big ? shade(i) : tenth ? `${shade(i)} came` : 'place'} />;
                  })}
                </span>
              ))}
            </span>
            {stage < 2 && <span className="plus" aria-hidden="true">+</span>}
            {/* The smaller number. The ones that went to fill the ten leave their places outlined until the rest moves up. */}
            <span className={[stage === 2 ? 'loose beside' : 'loose', onTap && 'tap'].filter(Boolean).join(' ')} onClick={onTap} data-testid="addthru-ones">
              {[0, 1].filter((c) => c * 5 < (stage === 2 ? rest : small)).map((c) => (
                <span key={c} className="col">
                  {Array.from({ length: Math.min(5, (stage === 2 ? rest : small) - c * 5) }, (_, r) => { const i = c * 5 + r; return <i key={r} className={i < waiting ? shade(i) : 'went'} />; })}
                </span>
              ))}
            </span>
          </div>
        </div>
        <div className="act">{action}</div>
        <svg className="tline" viewBox={`0 0 ${W} 64`} role="img" data-testid="addthru-line" data-at={at}
          aria-label={`number line from 0 to 20: ${stage === 0 ? `at ${big}` : stage === 1 ? `one hop on from ${big} to 10` : `a hop on from ${big} to 10 and a second hop on from 10`}`}>
          <line x1={X0} y1={Y} x2={W - X0} y2={Y} className="axis" />
          {Array.from({ length: 21 }, (_, n) => <line key={n} x1={x(n)} y1={Y - (n % 5 ? 4 : 7)} x2={x(n)} y2={Y + (n % 5 ? 4 : 7)} className={n % 5 ? 'tick' : 'tick big'} />)}
          {[0, 10, 20].map((n) => <text key={n} x={x(n)} y={Y + 17} textAnchor="middle" className="num">{n}</text>)}
          {stage >= 1 && hop(big, 10, `+ ${first}`, 'h1')}
          {stage >= 2 && hop(10, ans, `+ ${rest}`, 'h2')}
          <circle cx={x(big)} cy={Y} r="5" className="from" />
          <circle cx={x(at)} cy={Y} r="6.5" className="at" />
        </svg>
      </div>
      <ol className="steplines" data-testid="steplines">
        {stage >= 1 && <li><Num n={big} /> + <Num n={first} /> = <Num n={10} /></li>}
        {stage >= 2 && <li><Num n={10} /> + <Num n={rest} /> = {known ? <Num n={ans} /> : <b className="q">?</b>}</li>}
      </ol>
    </div>
  );
}
