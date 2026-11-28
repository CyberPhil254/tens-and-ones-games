import { Num } from './Num';
import './blocks.css';

/**
 * A number up to 20 with its two halves, in the one structure of the app: ones, fives and tens.
 * The number stands in the middle as tens and ones usually do: each red ten one tall rod (a five on a five), the blue
 * ones in a column beside it.
 * Halving parts each ten into its two fives, one to each side, and shares the ones into two equal
 * groups, one to each side. Each half is then read as five and some more: for 14, 5 and 2 on each side.
 * Doubling is the same picture run backwards: two equal sides come together.
 *
 * It only draws what it is given: `tens` and `ones` say whether that part still stands whole in the
 * middle or has gone to the sides. The lines under it are the little sums; a "?" stands where the answer
 * has not been given yet, so the picture never says the answer as a digit before she does.
 */
export interface HalfPictureProps {
  n: number;
  /** The tens have been parted into fives, one to each side. */
  tens: boolean;
  /** The ones have been shared, half to each side. */
  ones: boolean;
  /** Halving, or doubling (the lines read the other way round). */
  doubling?: boolean;
  /** How many of the little sums under the picture are shown: 0 to 3. */
  lines?: number;
  /** The whole answer has been given: the last line shows it. */
  known?: boolean;
  /** How many of the small answers (the tens, then the ones) have been given: until then their line ends in "?". */
  small?: number;
  onTapTens?: () => void;
  onTapOnes?: () => void;
  /** The last line shown is being said just now. */
  now?: boolean;
}

const Five = () => <span className="five" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <i key={i} />)}</span>;
const Ones = ({ k }: { k: number }) => <span className="hones" aria-hidden="true">{Array.from({ length: k }, (_, i) => <i key={i} />)}</span>;

export function HalfPicture({ n, tens, ones, doubling, lines = 0, known, small = 2, onTapTens, onTapOnes, now }: HalfPictureProps) {
  const T = Math.floor(n / 10), o = n % 10, half = n / 2, sideOnes = o / 2;
  const side = (which: 'left' | 'right') => (
    <div className={`hside ${which}`} data-fives={tens ? T : 0} data-ones={ones ? sideOnes : 0}>
      {tens && <span className="fives">{Array.from({ length: T }, (_, i) => <Five key={i} />)}</span>}
      {ones && sideOnes > 0 && <Ones k={sideOnes} />}
    </div>
  );
  const label = `${n}: ${tens || !T ? '' : `${T === 1 ? 'a ten' : `${T} tens`} standing as fives`}${!tens && T && o && !ones ? ' and ' : ''}${ones || !o ? '' : `${o} ones`}`
    + `${tens || ones ? `${tens && T ? ` ${T === 1 ? 'a five' : `${T} fives`} on each side` : ''}${ones && o ? ` ${sideOnes} ${sideOnes === 1 ? 'one' : 'ones'} on each side` : ''}` : ''}`;
  // The little sums. A part that is not there has no line.
  const q = (v: number, has: boolean) => (has ? <Num n={v} /> : <b className="q">?</b>);
  // With only tens or only ones there is one little sum, and its answer is the whole answer: it waits for her.
  const both = T > 0 && o > 0, tenKnown = both ? small >= 1 || !!known : !!known, onesKnown = both ? small >= 2 || !!known : !!known;
  const sums: React.ReactNode[] = [];
  // Each is a whole sentence, as Oreo says it while the picture plays.
  if (T) sums.push(doubling
    ? <>{<Num n={T * 5} />} and <Num n={T * 5} /> make {q(T * 10, tenKnown)}{tenKnown && '.'}</>
    : <>Half of <Num n={T * 10} /> is {q(T * 5, tenKnown)}{tenKnown && '.'}</>);
  if (o) sums.push(doubling
    ? <><Num n={sideOnes} /> and <Num n={sideOnes} /> make {q(o, onesKnown)}{onesKnown && '.'}</>
    : <>Half of <Num n={o} /> is {q(sideOnes, onesKnown)}{onesKnown && '.'}</>);
  if (T && o) sums.push(doubling
    ? <><Num n={T * 10} /> and <Num n={o} /> make {q(n, !!known)}{known && '.'}</>
    : <><Num n={T * 5} /> and <Num n={sideOnes} /> make {q(half, !!known)}{known && '.'}</>);
  return (
    <div className="halfwrap" data-testid="halfpic" data-n={n} data-tens={tens ? 'parted' : 'whole'} data-ones={ones ? 'shared' : 'whole'} data-doubling={doubling || undefined}>
      <div className="halfpic" role="img" aria-label={label.trim()}>
        {side('left')}
        <div className="hmid">
          {!tens && T > 0 && (
            <span className={onTapTens ? 'tens tap' : 'tens'} onClick={onTapTens} data-testid="half-tens">
              {Array.from({ length: T }, (_, i) => <span key={i} className="tenpair"><Five />{onTapTens && <b className="cutline" data-testid="half-cut" aria-hidden="true" />}<Five /></span>)}
            </span>
          )}
          {!ones && o > 0 && (
            <span className={onTapOnes ? 'onespair tap' : 'onespair'} onClick={onTapOnes} data-testid="half-ones"><Ones k={o} /></span>
          )}
        </div>
        {side('right')}
      </div>
      <ol className="steplines" data-testid="halflines">
        {sums.slice(0, lines).map((s, i) => <li key={i} className={i === lines - 1 && now ? 'now' : undefined}>{s}</li>)}
      </ol>
    </div>
  );
}
