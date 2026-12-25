import { useEffect, useRef, useState } from 'react';
import { NumberPad } from '../play/NumberPad';
import { Choices, mark, Prompt, Stage, useWait } from '../play/parts';
import type { RoundApi } from '../play/round';
import type { Piece } from '../speech/script';
import { wording } from '../speech/catalogue';
import { Blocks } from '../ui/Blocks';
import { Rows } from '../ui/Frames';
import { HalfPicture } from '../ui/HalfPicture';
import { AddThroughTen, type AddStage } from '../ui/AddThroughTen';
import { ThroughTen, type ThroughStage } from '../ui/ThroughTen';
import { Box, Num } from '../ui/Num';
import { OreoWants } from './OreoWants';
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
  if (props.level === 13) return <OreoWants {...props} />;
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
 * The through-ten pictures as a help (she asked for the picture, she missed, or she has answered): they play
 * themselves from start to end, one move at a time, each move with one short sentence from Oreo, and the next move
 * waits until the sentence has ended. Before she has answered, the last sentence asks instead of telling.
 * `plays` counts her misses: each one plays it again. "Show me again" replays it.
 */
function useSelfPlay(round: RoundApi, plays: number, done: boolean, sentence: (move: 1 | 2, known: boolean) => Piece[], onMove: (stage: 0 | 1 | 2) => Promise<void> | void) {
  const wait = useWait();
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);
  const run = useRef(0);
  const known = useRef(done);
  useEffect(() => { known.current = done; });
  const play = async () => {
    const mine = ++run.current;
    setBusy(true);
    await onMove(0);
    // Whatever Oreo was saying (the hint, the praise) is heard to its end first.
    await round.tell([], true);
    for (const move of [1, 2] as const) {
      if (run.current !== mine) return;
      await onMove(move);
      if (run.current !== mine) return;
      await round.tell(sentence(move, known.current));
      if (run.current !== mine) return;
      await wait(250);
    }
    setBusy(false);
    setEnded(true);
  };
  const seen = useRef(-1);
  useEffect(() => {
    if (plays === seen.current) return;
    seen.current = plays;
    void play();
    // Only being opened, or a miss, starts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plays]);
  useEffect(() => () => { run.current++; }, []);
  const again = <button type="button" className="actbtn" aria-label="Show me again" disabled={busy} onClick={() => void play()}>↻</button>;
  return { busy, ended, again };
}

function ThroughPlay({ a, b, done, round, plays }: { a: number; b: number; done: boolean; round: RoundApi; plays: number }) {
  const first = a - 10, rest = b - first;
  const [at, setAt] = useState<ThroughStage>(0);
  const { ended, again } = useSelfPlay(round, plays, done,
    (move, known) => (move === 1 ? [a, 'frag.take-away', first, 'frag.is', 10] : known ? [10, 'frag.take-away', rest, 'frag.is', a - b] : [10, 'frag.take-away', rest, 'how-many-are-left']),
    (stage) => setAt(stage));
  return <ThroughTen a={a} b={b} stage={at} known={done && at === 2} small action={ended ? again : undefined} />;
}

function AddPlay({ a, b, done, round, plays }: { a: number; b: number; done: boolean; round: RoundApi; plays: number }) {
  const wait = useWait();
  const big = Math.max(a, b), first = 10 - big, rest = Math.min(a, b) - first;
  const [at, setAt] = useState<AddStage>(0);
  const [packing, setPacking] = useState(false);
  const { ended, again } = useSelfPlay(round, plays, done,
    (move, known) => (move === 1 ? [big, 'frag.plus', first, 'frag.is', 10] : known ? [10, 'frag.plus', rest, 'frag.is', a + b] : [10, 'frag.plus', rest, 'how-many-is-that']),
    async (stage) => {
      if (stage === 1) {
        // The place is filled, a short look at ten ones, then they pack into a red ten.
        setPacking(true);
        await wait(750);
        setPacking(false);
      }
      setAt(stage);
    });
  return <AddThroughTen a={a} b={b} stage={at} packing={packing} known={done && at === 2} small action={ended ? again : undefined} />;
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
    if (up || down) return setPlays((p) => p + 1);
    if (!q.via) return;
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
          : up ? <AddPlay a={q.a} b={q.b} done={done} round={round} plays={plays} />
          : q.kind === 'add' ? <Blocks tens={Math.floor(q.a / 10)} ones={(q.a % 10) + shown} sunOnes={shown} counted={done} />
          : down ? <ThroughPlay a={q.a} b={q.b} done={done} round={round} plays={plays} />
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
