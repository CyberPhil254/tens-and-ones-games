import { useEffect, useRef, useState } from 'react';
import { NumberPad } from '../play/NumberPad';
import { Choices, mark, Prompt, Stage, useWait } from '../play/parts';
import type { Piece } from '../speech/script';
import { wording } from '../speech/catalogue';
import { Blocks } from '../ui/Blocks';
import { Rows } from '../ui/Frames';
import { HalfPicture } from '../ui/HalfPicture';
import { AddThroughTen, type AddStage } from '../ui/AddThroughTen';
import { ThroughTen, type ThroughStage } from '../ui/ThroughTen';
import { Box, Num } from '../ui/Num';
import type { GameProps } from './registry';

/** Levels answered in her head: the picture is not there unless she asks or has missed. */
const HEAD = [3, 6, 8, 11, 12];

/**
 * Sums to 20: adding, taking away and doubles in red tens and blue ones, then in her head.
 * The ones that are added are yellow; the ones that are taken away are crossed out and stay in their places.
 * Taking away through ten (13 − 5) is shown in tens and ones instead, with Oreo's bowl and a number line:
 * the ones go into the bowl, the ten breaks, the rest goes into the bowl.
 * A wrong answer is told what to look at, the picture comes back, and the move through ten is replayed.
 */
export function SumsTo20(props: GameProps<'sums'>) {
  return props.level === 10 ? <StepByStep {...props} /> : props.level === 9 ? <AddSteps {...props} /> : <Sums {...props} />;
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
      a={a} b={b} stage={stage} known={done} small onTapOnes={stage === 0 ? move : undefined} onTapTen={stage === 1 ? move : undefined}
      action={stage < 2
        ? <button type="button" className="actbtn" aria-label={stage === 0 ? 'Take away the ones' : 'Take the rest from the ten'} onClick={move}>▶</button>
        : <button type="button" className="actbtn" aria-label="Show me again" disabled={replaying} onClick={() => void again()}>↻</button>}
    />
  );
}

/**
 * Adding through ten, step by step: 4 + 9. The mirror of taking away step by step, and she does every step herself.
 *   1. She fills the ten (one tap on the blue ones: one of the 4 goes into the empty place, and the ten ones pack
 *      into a red ten). The picture says 9 + 1 = 10, one hop on.
 *   2. "How many are still left to add?" The ones beside the ten show it: 3.
 *   3. She puts them beside the ten (one tap).
 *   4. "10 + 3 = ?" The 13 appears only when she gives it.
 */
function AddSteps({ q, round }: GameProps<'sums'>) {
  const wait = useWait();
  const { first, rest } = q.via!, big = Math.max(q.a, q.b);
  const [stage, setStage] = useState<AddStage>(0);
  const [packing, setPacking] = useState(false);
  const [knows, setKnows] = useState(false);
  const [done, setDone] = useState(false);
  const say: Piece[] =
    stage === 0 ? [q.a, 'frag.plus', q.b, 'first-fill-the-ten-tap-the']
    : !knows ? [big, 'frag.plus', first, 'frag.is', 10, 'how-many-are-still-left-to']
    : stage === 1 ? ['now-put-them-beside-the-ten']
    : [10, 'frag.plus', rest, 'how-many-is-that'];
  const fill = async () => {
    if (stage !== 0 || packing || round.over) return;
    round.clear();
    setPacking(true);
    await wait(750);
    setPacking(false);
    setStage(1);
  };
  const putBeside = () => {
    if (stage !== 1 || !knows || round.over) return;
    round.clear();
    setStage(2);
  };
  const sub =
    stage === 0 ? wording('first-fill-the-ten-tap-the')
    : !knows ? wording('how-many-are-still-left-to')
    : stage === 1 ? wording('now-put-them-beside-the-ten')
    : <><Num n={10} /> + <Num n={rest} />. How many is that?</>;
  return (
    <>
      <Prompt round={round} say={say} sub={done ? undefined : <span data-testid="stepsub">{sub}</span>}>
        <Num n={q.a} /> + <Num n={q.b} /> = <Box found={done ? q.ans : undefined} />
      </Prompt>
      <Stage>
        <AddThroughTen
          a={q.a} b={q.b} stage={stage} packing={packing} known={done}
          onTap={round.over || packing ? undefined : stage === 0 ? () => void fill() : stage === 1 && knows ? putBeside : undefined}
        />
      </Stage>
      {stage === 0 ? (
        <div className="answers"><button type="button" className="ctl o" {...mark('next')} onClick={() => void fill()} disabled={round.over || packing}>Fill the ten</button></div>
      ) : !knows ? (
        <Choices
          key="rest" opts={q.restOpts!} ans={rest} round={round} onRight={() => { round.clear(); setKnows(true); }}
          onWrong={() => round.wrong(wording('count-the-blue-ones-beside-the'), ['count-the-blue-ones-beside-the'])}
        />
      ) : stage === 1 ? (
        <div className="answers"><button type="button" className="ctl o" {...mark('next')} onClick={putBeside} disabled={round.over}>Put {rest === 1 ? 'the one' : `the ${rest}`} beside the ten</button></div>
      ) : (
        <Choices
          key="sum" opts={q.opts!} ans={q.ans} round={round}
          onRight={() => {
            setDone(true);
            round.win(`${big} + ${first} = 10. 10 + ${rest} = ${q.ans}. So ${q.eq}.`, ['first-fill-the-ten-then-add', ...q.sayEq]);
          }}
          onWrong={() => round.wrong(wording('count-the-blue-ones-beside-the'), ['count-the-blue-ones-beside-the'])}
        />
      )}
    </>
  );
}

/**
 * Adding through ten in tens and ones: the picture of AddThroughTen, with its two moves.
 * Opened as a help (she asked for it, she missed, or she answered) it plays by itself from the start, one move at a
 * time. Where it is the picture of the question from the beginning, it waits for her: she makes the moves with the
 * round button or by tapping the ones. `plays` counts the times it is to play itself; "Show me again" replays it.
 */
function AddPlay({ a, b, done, plays }: { a: number; b: number; done: boolean; plays: number }) {
  const wait = useWait();
  const [at, setAt] = useState<AddStage>(0);
  const [packing, setPacking] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = useRef(0);
  /** The first move: the place is filled, a short look at ten ones, then they pack into a red ten. */
  const pack = async (mine: number) => {
    setPacking(true);
    await wait(750);
    if (run.current !== mine) return false;
    setPacking(false);
    setAt(1);
    return true;
  };
  const playFrom = async (from: AddStage) => {
    const mine = ++run.current;
    setBusy(true);
    if (from === 0) {
      setAt(0);
      setPacking(false);
      await wait(900);
      if (run.current !== mine || !(await pack(mine))) return;
    }
    if (from <= 1) {
      await wait(1400);
      if (run.current !== mine) return;
      setAt(2);
    }
    setBusy(false);
  };
  const move = () => {
    if (busy || at === 2) return;
    if (at === 1) return setAt(2);
    const mine = ++run.current;
    setBusy(true);
    void pack(mine).then((ok) => ok && setBusy(false));
  };
  // It plays itself each time it is asked to, and once to its end when she has answered before making the moves.
  const asked = useRef({ plays: 0, done: false });
  useEffect(() => {
    const was = asked.current;
    asked.current = { plays, done };
    if (plays > was.plays) void playFrom(0);
    else if (done && !was.done && at < 2 && !busy) void playFrom(at);
    // Only a new request or the answer starts it; its own moves do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plays, done]);
  useEffect(() => () => { run.current++; }, []);
  return (
    <AddThroughTen
      a={a} b={b} stage={at} packing={packing} known={done && at === 2} small onTap={!busy && at < 2 && !done ? move : undefined}
      action={at < 2 && !busy && !done
        ? <button type="button" className="actbtn" aria-label={at === 0 ? 'Fill the ten' : 'Put the rest beside the ten'} onClick={move}>▶</button>
        : <button type="button" className="actbtn" aria-label="Show me again" disabled={busy} onClick={() => void playFrom(0)}>↻</button>}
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
  /** Adding through ten has the mirror picture: it packs a ten. How often it has been asked to play itself. */
  const up = q.kind === 'add' && !!q.via;
  const [plays, setPlays] = useState(0);
  /** Replays adding through ten: one counter at a time to the ten, a pause, then the rest. */
  const replay = async () => {
    if (!q.via || down) return;
    if (up) return setPlays((p) => p + 1);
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
          : up ? <AddPlay a={q.a} b={q.b} done={done} plays={plays + (head ? 1 : 0)} />
          : q.kind === 'add' ? <Blocks tens={Math.floor(q.a / 10)} ones={(q.a % 10) + shown} sunOnes={shown} counted={done} />
          : down ? <ThroughPlay a={q.a} b={q.b} done={done} />
          // Taking away without breaking a ten: the ones that go are crossed out and stay in their places. Ten itself stands as ten ones.
          : <Blocks tens={q.a === 10 ? 0 : Math.floor(q.a / 10)} ones={q.a === 10 ? 10 : q.a % 10} goneOnes={shown} />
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
