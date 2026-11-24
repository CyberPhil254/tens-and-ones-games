import { useState } from 'react';
import { NumberPad } from '../play/NumberPad';
import { Choices, mark, Prompt, Stage, useWait } from '../play/parts';
import type { Piece } from '../speech/script';
import { wording } from '../speech/catalogue';
import { Frames, Rows } from '../ui/Frames';
import { HalfPicture } from '../ui/HalfPicture';
import { ThroughTen, type ThroughStage } from '../ui/ThroughTen';
import { Box, Num } from '../ui/Num';
import type { GameProps } from './registry';

/** Levels answered in her head: the picture is not there unless she asks or has missed. */
const HEAD = [3, 6, 8, 11, 12];

/**
 * Sums to 20: adding, taking away and doubles on ten frames, then in her head.
 * The counters fill one frame before the next, so a sum that goes through ten shows it:
 * 8 + 5 is two across to fill the ten, and three more.
 * Taking away through ten (13 − 5) is shown in tens and ones instead, with Oreo's bowl and a number line:
 * the ones go into the bowl, the ten breaks, the rest goes into the bowl.
 * A wrong answer is told what to look at, the picture comes back, and the move through ten is replayed.
 */
export function SumsTo20(props: GameProps<'sums'>) {
  return props.level === 10 ? <StepByStep {...props} /> : <Sums {...props} />;
}

/**
 * Taking away through ten, step by step: 15 − 8. The whole computation stays on the screen (see ThroughTen):
 * what she has, Oreo's bowl with a place for each of the 8, and a number line.
 *   1. She takes away the ones (one tap: all 5 go into the bowl). The picture says 15 − 5 = 10, one hop back.
 *   2. "How many more do you still have to take away?" The empty places in the bowl show it: 3.
 *   3. She takes them from the ten (one tap): the ten breaks into ten ones in two fives, 3 go into the bowl.
 *   4. "10 − 3 = ?" The 7 appears only when she gives it.
 */
function StepByStep({ q, round }: GameProps<'sums'>) {
  const wait = useWait();
  const { first, rest } = q.via!;
  const [stage, setStage] = useState<ThroughStage>(0);
  const [cracking, setCracking] = useState(false);
  /** She has said how many more are to go: now she takes them from the ten. */
  const [knows, setKnows] = useState(false);
  const [done, setDone] = useState(false);
  const [replaying, setReplaying] = useState(false);
  /** Both moves have been made once: from then on she can have them shown again. */
  const [shownAll, setShownAll] = useState(false);
  const say: Piece[] =
    stage === 0 ? [q.a, 'frag.take-away', q.b, 'first-take-away-the-ones-tap']
    : !knows ? [q.a, 'frag.take-away', first, 'frag.is', 10, 'how-many-more-do-you-still']
    : stage === 1 ? ['now-take-the-rest-from-the', 'tap-the-red-ten']
    : [10, 'frag.take-away', rest, 'how-many-are-left'];
  const takeOnes = () => {
    if (stage !== 0 || round.over) return;
    round.clear();
    setStage(1);
  };
  const takeRest = async () => {
    if (stage !== 1 || !knows || round.over || cracking) return;
    round.clear();
    setCracking(true);
    await wait(450);
    setCracking(false);
    setStage(2);
    setShownAll(true);
  };
  /** The moves again, from the start, by themselves. Oreo is still. */
  const again = async () => {
    if (replaying) return;
    setReplaying(true);
    setStage(0);
    await wait(900);
    setStage(1);
    await wait(1300);
    setStage(2);
    setReplaying(false);
  };
  const sub =
    stage === 0 ? 'First take away the ones. Tap the blue ones.'
    : !knows ? 'How many more do you still have to take away?'
    : stage === 1 ? 'Now take the rest from the ten. Tap the red ten.'
    : <><Num n={10} /> − <Num n={rest} />. How many are left?</>;
  return (
    <>
      <Prompt round={round} say={say} sub={done ? undefined : <span data-testid="stepsub">{sub}</span>}>
        <Num n={q.a} /> − <Num n={q.b} /> = <Box found={done ? q.ans : undefined} />
      </Prompt>
      <Stage>
        <ThroughTen
          a={q.a} b={q.b} stage={stage} known={done} cracking={cracking}
          onTapOnes={stage === 0 && !round.over ? takeOnes : undefined} onTapTen={stage === 1 && knows && !round.over ? () => void takeRest() : undefined}
          action={shownAll && <button type="button" className="actbtn" aria-label="Show me again" disabled={replaying} onClick={() => void again()}>↻</button>}
        />
      </Stage>
      {stage === 0 ? (
        <div className="answers"><button type="button" className="ctl o" {...mark('next')} onClick={takeOnes} disabled={round.over}>Take away the {first === 1 ? 'one' : `${first} ones`}</button></div>
      ) : !knows ? (
        <Choices
          key="rest" opts={q.restOpts!} ans={rest} round={round} onRight={() => { round.clear(); setKnows(true); }}
          onWrong={() => round.wrong(wording('look-at-oreos-bowl-see-how'), ['look-at-oreos-bowl-see-how'])}
        />
      ) : stage === 1 ? (
        <div className="answers"><button type="button" className="ctl t" {...mark('next')} onClick={() => void takeRest()} disabled={round.over || cracking}>Take {rest} from the ten</button></div>
      ) : (
        <Choices
          key="left" opts={q.opts!} ans={q.ans} round={round}
          onRight={() => {
            setDone(true);
            round.win(`${q.a} − ${first} = 10. 10 − ${rest} = ${q.ans}. So ${q.eq}.`, ['first-down-to-ten-then-take', ...q.sayEq]);
          }}
          onWrong={() => round.wrong(wording('look-at-what-is-left-of'), ['look-at-what-is-left-of'])}
        />
      )}
    </>
  );
}

/**
 * The same picture where she is not led through it: after a miss, when she asks for it, and in a story.
 * It plays on her taps, one move at a time, and "Show me again" replays both from the start.
 * Once she has answered it stands at the end, with the answer in the last little sum.
 */
function ThroughPlay({ a, b, done }: { a: number; b: number; done: boolean }) {
  const wait = useWait();
  const [at, setAt] = useState<ThroughStage>(0);
  const [replaying, setReplaying] = useState(false);
  const stage: ThroughStage = done && !replaying ? 2 : at;
  const move = () => setAt((s) => (s < 2 ? ((s + 1) as ThroughStage) : s));
  const again = async () => {
    if (replaying) return;
    setReplaying(true);
    setAt(0);
    await wait(900);
    setAt(1);
    await wait(1300);
    setAt(2);
    setReplaying(false);
  };
  return (
    <ThroughTen
      a={a} b={b} stage={stage} known={done} onTapOnes={stage === 0 ? move : undefined} onTapTen={stage === 1 ? move : undefined}
      action={stage < 2
        ? <button type="button" className="actbtn" aria-label={stage === 0 ? 'Take away the ones' : 'Take the rest from the ten'} onClick={move}>▶</button>
        : <button type="button" className="actbtn" aria-label="Show me again" disabled={replaying} onClick={() => void again()}>↻</button>}
    />
  );
}

function Sums({ q, level, round }: GameProps<'sums'>) {
  const wait = useWait();
  const head = HEAD.includes(level);
  const [done, setDone] = useState(false);
  const [missed, setMissed] = useState(false);
  const [asked, setAsked] = useState(false);
  /** While the move through ten is replayed: how many counters have moved so far. */
  const [moved, setMoved] = useState<number | null>(null);
  const picture = !head || done || missed || asked;
  const countOn = level === 2 && !done && !missed;
  const shown = moved ?? q.b;

  /** Taking away through ten has its own picture, which she plays herself, one move on each tap. */
  const down = q.kind === 'sub' && !!q.via;
  /** Replays adding through ten: one counter at a time to the ten, a pause, then the rest. */
  const replay = async () => {
    if (!q.via || down) return;
    setMoved(0);
    await wait(350);
    for (let i = 1; i <= q.b; i++) {
      setMoved(i);
      await wait(i === q.via.first ? 650 : 170);
    }
    setMoved(null);
  };

  const right = () => {
    setDone(true);
    const lead: Piece[] = q.via ? [q.kind === 'add' ? 'first-fill-the-ten-then-add' : 'first-down-to-ten-then-take'] : [];
    const text =
      q.via && q.kind === 'add' ? `${q.via.first} ${q.via.first === 1 ? 'fills' : 'fill'} the ten. 10 and ${q.via.rest} make ${q.ans}.`
      : q.via ? `First down to 10, then ${q.via.rest} more. ${q.eq}.`
      : q.kind === 'double' ? `Double ${q.a} is ${q.ans}. ${q.eq}.`
      : q.kind === 'diff' ? `${q.eq}. ${q.ans} ${q.ans === 1 ? 'has' : 'have'} no partner.`
      : `${q.eq}.`;
    round.win(text, [...lead, ...q.sayEq]);
  };
  const wrong = () => {
    setMissed(true);
    round.wrong(q.hint, q.sayHint);
    void replay();
  };

  const sum = q.kind === 'diff' ? null : <><Num n={q.a} /> {q.kind === 'sub' ? '−' : '+'} <Num n={q.b} /> = <Box found={done ? q.ans : undefined} /></>;
  return (
    <>
      <Prompt round={round} say={q.say} sub={q.kind === 'double' ? `Double ${q.a}` : q.story && done ? <span data-testid="equation">{q.eq}</span> : undefined}>
        {q.story ? <span className="storytxt">{q.story}</span> : q.kind === 'diff' ? 'How many more?' : sum}
      </Prompt>
      <Stage>
        {countOn ? (
          <div className="counton" data-testid="counton">
            <span className="startnum"><Num n={q.a} /></span>
            <span className="plus">+</span>
            <div className="crow" role="img" aria-label={`${q.b} more`}>{Array.from({ length: q.b }, (_, i) => <span key={i} className="dot lone" />)}</div>
          </div>
        ) : picture ? (
          q.kind === 'double' ? <HalfPicture n={q.ans} doubling tens={!(missed || done)} ones={!(missed || done)} lines={missed || done ? 3 : 0} known={done} />
          : q.kind === 'diff' ? <Rows top={q.a} bottom={q.b} pairs={missed || done} />
          : q.kind === 'add' ? <Frames blue={q.a} sun={shown} />
          : down ? <ThroughPlay a={q.a} b={q.b} done={done} />
          : <Frames blue={q.a} gone={shown} />
        ) : (
          !round.over && <button type="button" className="ghostbtn" data-auto="picture" onClick={() => { round.helped(); setAsked(true); }}>Show a picture</button>
        )}
      </Stage>
      {q.opts
        ? <Choices opts={q.opts} ans={q.ans} round={round} onRight={right} onWrong={wrong} />
        : <NumberPad ans={q.ans} round={round} onRight={right} onWrong={wrong} />}
    </>
  );
}
