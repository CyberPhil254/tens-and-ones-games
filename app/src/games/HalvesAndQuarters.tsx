import { useEffect, useRef, useState } from 'react';
import type { Cut } from '../maths/parts';
import { NumberPad } from '../play/NumberPad';
import { Choices, mark, Prompt, Stage, useWait } from '../play/parts';
import type { RoundApi } from '../play/round';
import type { Piece } from '../speech/script';
import { wording } from '../speech/catalogue';
import { HalfPicture } from '../ui/HalfPicture';
import { Box, Num } from '../ui/Num';
import type { GameProps } from './registry';

const WORD = { 1: 'a quarter', 2: 'one half', 3: 'three quarters' } as const;
const OF = { 1: 'A quarter of', 2: 'Half of', 3: 'Three quarters of' } as const;

/** A shape with its cuts drawn on it. */
function CutShape({ c }: { c: Cut }) {
  const w = c.base === 'wide' ? 130 : 96, h = c.base === 'wide' ? 72 : 96;
  return (
    <svg className="cutshape" viewBox={`-3 -3 ${w + 6} ${h + 6}`} width={w} height={h} aria-hidden="true">
      {c.base === 'circle' ? <circle cx={w / 2} cy={h / 2} r={w / 2} className="body" /> : <rect width={w} height={h} rx="5" className="body" />}
      <g clipPath={c.base === 'circle' ? 'circle(50%)' : undefined}>
        {c.v.map((x) => <line key={`v${x}`} x1={x * w} y1="0" x2={x * w} y2={h} className="cutline" />)}
        {c.h.map((y) => <line key={`h${y}`} x1="0" y1={y * h} x2={w} y2={y * h} className="cutline" />)}
        {c.diag && <line x1="0" y1="0" x2={w} y2={h} className="cutline" />}
      </g>
    </svg>
  );
}
/** The pieces of a shape laid one over the other, from the same edge: equal pieces end together. */
const Laid = ({ c }: { c: Cut }) => (
  <span className="laid" role="img" aria-label={`its ${c.parts.length} parts, laid over each other`}>
    {c.parts.map((p, i) => <i key={i} style={{ width: `${Math.round(p * 100 * (c.parts.length / 2))}%` }} />)}
  </span>
);

/** The bar from 0 to 1, cut into four. `yellow` parts are filled; with `onTap` the three cuts can be tapped. */
function Bar({ yellow = 0, onTap, off, right, named, ans }: { yellow?: number; onTap?: (k: number) => void; off?: number[]; right?: number; named: boolean; ans?: number }) {
  return (
    <div className="fbar" data-testid="bar" role="group" aria-label="a bar from 0 to 1, cut into four equal parts">
      <div className="fcells">{[0, 1, 2, 3].map((i) => <i key={i} className={i < yellow ? 'on' : undefined} />)}</div>
      <div className="fends"><span>0</span><span>1</span></div>
      {[1, 2, 3].map((k) => onTap
        ? <button key={k} type="button" className={['fpoint', right === k && 'yes', off?.includes(k) && 'no'].filter(Boolean).join(' ')} style={{ left: `${k * 25}%` }}
            aria-label={`the cut after ${k} ${k === 1 ? 'part' : 'parts'}`} disabled={right !== undefined || off?.includes(k)} {...mark(k === ans ? 'next' : 'wrong')} onClick={() => onTap(k)}>{named ? ['', '¼', '½', '¾'][k] : ''}</button>
        : named && <span key={k} className="fname" style={{ left: `${k * 25}%` }}>{['', '¼', '½', '¾'][k]}</span>)}
    </div>
  );
}

/**
 * Halves and quarters. Which shape is cut fairly; half of a number, in tens and ones; a quarter of a set,
 * by sharing it out; the bar from 0 to 1. A wrong answer lays the parts over each other, parts the number
 * into its two halves, shares the set into groups, or names the cuts of the bar.
 */
export function HalvesAndQuarters(props: GameProps<'parts'>) {
  return props.q.steps ? <HalfSteps {...props} /> : <Parts {...props} />;
}

/**
 * Half of 14, step by step, in tens and ones. 14 is a red ten, standing as two fives, and 4 blue ones.
 *   0  she parts the ten: one five goes to each side
 *   1  she shares the ones: half of them to each side
 *   2  "half of 10?"   3  "half of 4?"   4  "half of 14?": each side is read as five and some more
 * Nothing on the screen says an answer as a digit before she has given it.
 */
function HalfSteps({ q, round }: GameProps<'parts'>) {
  const n = q.n!, o = n % 10, k = o / 2;
  const [step, setStep] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [done, setDone] = useState(false);
  const go = (to: 1 | 2 | 3 | 4, say: Piece[]) => { setStep(to); round.clear(); round.ask(say); };
  const sub =
    step === 0 ? wording('tap-the-line-to-cut-the')
    : step === 1 ? wording('now-share-the-ones-tap')
    : step === 2 ? <>What is half of <Num n={10} />?</>
    : step === 3 ? <>What is half of <Num n={o} />?</>
    : <>Now put them together. What is half of <Num n={n} />?</>;
  const partTen = () => go(1, ['now-share-the-ones-tap']);
  const shareOnes = () => go(2, ['frag.half-of', 10, 'how-many-is-that']);
  return (
    <>
      <Prompt round={round} say={[...q.say, 'tap-the-line-to-cut-the']} sub={done ? undefined : <span data-testid="stepsub">{sub}</span>}>
        Half of <Num n={n} /> = <Box found={done ? q.ans : undefined} />
      </Prompt>
      <Stage>
        <div data-testid="halfsteps" data-step={step}>
          <HalfPicture
            n={n} tens={step >= 1} ones={step >= 2} lines={step <= 2 ? (step === 2 ? 1 : 0) : step === 3 ? 2 : 3} small={step <= 2 ? 0 : step === 3 ? 1 : 2} known={done}
            onTapTens={step === 0 && !round.over ? partTen : undefined} onTapOnes={step === 1 && !round.over ? shareOnes : undefined}
          />
        </div>
      </Stage>
      {step === 0 ? (
        <div className="answers"><button type="button" className="ctl t" {...mark('next')} onClick={partTen} disabled={round.over}>Cut the ten in two</button></div>
      ) : step === 1 ? (
        <div className="answers"><button type="button" className="ctl o" {...mark('next')} onClick={shareOnes} disabled={round.over}>Share the {o} ones</button></div>
      ) : step === 2 ? (
        <Choices key="ten" opts={q.steps!.tenOpts} ans={5} round={round} onRight={() => go(3, ['frag.half-of', o, 'how-many-is-that'])}
          onWrong={() => round.wrong(wording('a-ten-is-two-fives-half'), ['a-ten-is-two-fives-half'])} />
      ) : step === 3 ? (
        <Choices key="ones" opts={q.steps!.onesOpts} ans={k} round={round} onRight={() => go(4, ['frag.half-of', n, 'how-many-is-that'])}
          onWrong={() => round.wrong(wording('look-at-one-side-see-how'), ['look-at-one-side-see-how'])} />
      ) : (
        <Choices key="whole" opts={q.opts!} ans={q.ans} round={round}
          onRight={() => { setDone(true); round.win(`Half of 10 is 5, half of ${o} is ${k}. 5 and ${k} make ${q.ans}.`, ['frag.half-of', 10, 'frag.is', 5, 'frag.half-of', o, 'frag.is', k, `five.${k}`]); }}
          onWrong={() => round.wrong(wording('put-the-five-and-the-ones'), ['put-the-five-and-the-ones'])} />
      )}
    </>
  );
}

/** How often the halving picture has played to its end since the app was opened: after a few times it plays shorter. */
let halfSeen = 0;

/**
 * The halving picture, playing itself: one move at a time, each with one short sentence from Oreo, spoken and shown
 * under the picture. The next move starts when the sentence has ended.
 *   half of 16:  the ten parts into two fives, "Half of 10 is 5."  the ones are shared, "Half of 6 is 3."
 *                each side is five and three, "5 and 3 make 8."
 * Before she has answered, the last sentence asks instead of telling ("5 and 3. How many is that?").
 * `help`: the picture was opened as a help and plays at once. Otherwise it stands at its start as the picture of the
 * question. `plays` counts her misses: each one plays it again. A right answer plays it once, if it has not played
 * in this question already; "Show me again" replays it.
 */
function HalfPlay({ n, round, done, help, plays }: { n: number; round: RoundApi; done: boolean; help: boolean; plays: number }) {
  const wait = useWait();
  const T = Math.floor(n / 10), o = n % 10, k = o / 2;
  const moves = (T ? 1 : 0) + (o ? 1 : 0) + (T && o ? 1 : 0);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [told, setTold] = useState(false);
  const run = useRef(0);
  const known = useRef(done);
  useEffect(() => { known.current = done; });
  /** What Oreo says at move `i` (1 to `moves`). The last one tells the answer only once she has given it. */
  const sentence = (i: number): Piece[] => {
    const kinds = [...(T ? ['tens'] : []), ...(o ? ['ones'] : []), ...(T && o ? ['sum'] : [])];
    const last = i === moves, kind = kinds[i - 1];
    if (last && !known.current) return kind === 'sum' ? [T * 5, 'frag.and', k, 'how-many-is-that'] : ['frag.half-of', n, 'how-many-is-that'];
    if (kind === 'tens') return ['frag.half-of', T * 10, 'frag.is', T * 5];
    if (kind === 'ones') return ['frag.half-of', o, 'frag.is', k];
    return T === 1 && k <= 4 ? [`five.${k}`] : [T * 5, 'frag.and', k, 'frag.is', n / 2];
  };
  const play = async (short: boolean) => {
    const mine = ++run.current;
    setBusy(true);
    setAt(0);
    // Whatever Oreo was saying (the hint, the praise) is heard to its end first.
    await round.tell([], true);
    for (let i = 1; i <= moves; i++) {
      if (run.current !== mine) return;
      setAt(i);
      setTold(true);
      await round.tell(sentence(i), short);
      if (run.current !== mine) return;
      setTold(false);
      await wait(250);
    }
    if (run.current !== mine) return;
    halfSeen++;
    setBusy(false);
  };
  const asked = useRef({ plays: -1, done: false, played: false });
  useEffect(() => {
    const was = asked.current;
    const first = was.plays < 0;
    asked.current = { plays, done, played: was.played };
    const again = first ? help : plays > was.plays;
    // After a right answer it plays once, unless it has played in this question already; shorter once she knows it well.
    const forRight = done && !was.done && !was.played;
    if (again || forRight) { asked.current.played = true; void play(forRight && halfSeen >= 3); }
    // Only a new request or the answer starts it; its own moves do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plays, done]);
  useEffect(() => () => { run.current++; }, []);
  const tensGone = T > 0 && at >= 1, onesGone = o > 0 && at >= (T ? 2 : 1);
  return (
    <div className="playpic" data-testid="halfplay" data-at={at} data-moves={moves} data-busy={busy || undefined}>
      <HalfPicture n={n} tens={tensGone} ones={onesGone} lines={at} small={Math.min(at, 2)} known={done && at === moves} now={told} />
      {!busy && at === moves && <button type="button" className="ghostbtn again" onClick={() => void play(false)}>Show me again</button>}
    </div>
  );
}

function Parts({ q, round }: GameProps<'parts'>) {
  const [done, setDone] = useState(false);
  const [missed, setMissed] = useState(false);
  const [asked, setAsked] = useState(false);
  const [tried, setTried] = useState<number[]>([]);
  const shown = missed || done;
  const win = (text: string) => { setDone(true); round.win(text, q.sayEq); };
  const [plays, setPlays] = useState(0);
  const miss = (v: number) => { setMissed(true); setTried((t) => [...t, v]); setPlays((p) => p + 1); round.wrong(q.hint, q.sayHint); };

  if (q.kind === 'cut') {
    const what = q.into === 2 ? 'in half' : 'in quarters';
    return (
      <>
        <Prompt round={round} say={q.say}>Which one is cut {what}?</Prompt>
        <Stage>
          <div className="cuts" data-testid="cuts">
            {q.shapes!.map((c, i) => (
              <button key={i} type="button" className={['cutbtn', done && i === q.ans && 'yes', tried.includes(i) && 'no'].filter(Boolean).join(' ')} aria-label={`shape ${i + 1}`}
                disabled={round.over || tried.includes(i)} {...mark(i === q.ans ? 'next' : 'wrong')}
                onClick={() => (i === q.ans ? win(q.into === 2 ? 'Two parts of the same size. Two halves make a whole.' : 'Four parts of the same size. Four quarters make a whole.') : miss(i))}>
                <CutShape c={c} />
                {shown && <Laid c={c} />}
              </button>
            ))}
          </div>
        </Stage>
      </>
    );
  }

  if (q.kind === 'set') {
    const n = q.n!, groups = q.quarters === 2 ? 2 : 4, each = n / groups, take = q.quarters === 2 ? 1 : q.quarters;
    const picture = !!q.opts || shown || asked;
    const said = `${OF[q.quarters]} ${n} is ${q.ans}.`;
    return (
      <>
        <Prompt round={round} say={q.say}>{OF[q.quarters]} <Num n={n} /> = <Box found={done ? q.ans : undefined} /></Prompt>
        <Stage>
          {!picture ? (
            !round.over && <button type="button" className="ghostbtn" data-auto="picture" onClick={() => { round.helped(); setAsked(true); }}>Show a picture</button>
          ) : q.quarters === 2 ? (
            // Half of a number: tens and ones, parted to two sides once she has answered or missed.
            <HalfPlay n={n} round={round} done={done} help={!q.opts} plays={plays} />
          ) : (
            <div className={shown ? 'setshare shared' : 'setshare infives'} role="img" aria-label={shown ? `${n} counters shared into ${groups} groups of ${each}` : `${n} counters`} data-testid="set">
              {/* Before they are shared the counters lie in rows of ten, each row in two fives. */}
              {!shown ? Array.from({ length: n }, (_, i) => <i key={i} />) : Array.from({ length: groups }, (_, g) => (
                <span key={g} className={shown && g < take ? 'sgroup take' : 'sgroup'}>{Array.from({ length: each }, (_, i) => <i key={i} />)}</span>
              ))}
            </div>
          )}
        </Stage>
        {q.opts
          ? <Choices opts={q.opts} ans={q.ans} round={round} onRight={() => win(said)} onWrong={miss} />
          : <NumberPad ans={q.ans} round={round} onRight={() => win(said)} onWrong={miss} />}
      </>
    );
  }

  if (q.kind === 'bar') {
    return (
      <>
        <Prompt round={round} say={q.say}>Tap {WORD[q.quarters]}</Prompt>
        <Stage><Bar ans={q.ans} onTap={(k) => (k === q.ans ? win(`That is ${WORD[q.quarters]}.`) : miss(k))} off={tried} right={done ? q.ans : undefined} named={shown} /></Stage>
      </>
    );
  }

  return (
    <>
      <Prompt round={round} say={q.say}>How much is yellow?</Prompt>
      <Stage><Bar yellow={q.quarters} named={shown} /></Stage>
      <div className="answers"><div className="choices">
        {q.opts!.map((k) => (
          <button key={k} type="button" className={['choice wordbtn', done && k === q.ans && 'yes', tried.includes(k) && 'no'].filter(Boolean).join(' ')} disabled={round.over || tried.includes(k)} {...mark(k === q.ans ? 'next' : 'wrong')}
            onClick={() => (k === q.ans ? win(k === 2 ? 'Two quarters are the same as one half.' : `That is ${WORD[q.quarters]}.`) : miss(k))}>{WORD[k as 1 | 2 | 3]}</button>
        ))}
      </div></div>
    </>
  );
}
