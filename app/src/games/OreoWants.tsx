import { useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { NumberPad } from '../play/NumberPad';
import { Choices, mark, Prompt, Stage, useWait } from '../play/parts';
import { wording } from '../speech/catalogue';
import type { Piece } from '../speech/script';
import { reducedMotion } from '../ui/animate';
import { Box, Num } from '../ui/Num';
import type { GameProps } from './registry';
import './oreo-wants.css';

/**
 * "Oreo wants 9": taking away through ten as a game of its own. 16 − 9, and she makes every move:
 *   ones  she gives the 6 blue ones until the ones are empty
 *   ask   the bowl has 9 places and 3 are still empty: 9 is 6 and ?
 *   open  she opens the red ten: it is ten ones in the same places
 *   give  she gives the 3 that are missing
 *   left  what is left of the ten: 10 − 3 = ?
 * Nothing moves until she moves it. The help goes away over the five steps of the lesson:
 *   13  she does it, one block on each tap
 *   14  she says the split before anything moves ("split"); from here on a tap gives them all at once
 *   15  she says the answer first ("guess") and finds out with the blocks whether it is right
 *   16  numbers only, with the split given: 16 − 6 − 3 ("think")
 *   17  only 16 − 9
 * In 16 and 17 the blocks come when she asks for them, which costs nothing, or after a wrong answer.
 */
type Move = 'split' | 'guess' | 'think' | 'ones' | 'ask' | 'open' | 'give' | 'left';
const START: Record<number, Move> = { 13: 'ones', 14: 'split', 15: 'guess', 16: 'think', 17: 'think' };
const shade = (i: number) => (i < 5 ? 'dark' : 'light');

/** A column of blocks to tap. It works the moment the finger comes down, so a small hand that drags the block gives it too. A key press comes as a click. */
function Column({ act, ...rest }: { act: () => void } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'onPointerDown'> & { 'data-testid': string }) {
  return <button type="button" {...rest} onPointerDown={act} onClick={(e) => { if (e.detail === 0) act(); }} />;
}

export function OreoWants({ q, level, round, oreo }: GameProps<'sums'> & { oreo?: ReactNode }) {
  const wait = useWait();
  const { first, rest } = q.via!;
  const single = level === 13;
  const [move, setMove] = useState<Move>(START[level]!);
  const [given, setGiven] = useState(0);
  const [cracking, setCracking] = useState(false);
  const [done, setDone] = useState(false);
  /** Her answer before she checks it with the blocks. */
  const [guess, setGuess] = useState<number | null>(null);
  /** A miss at the split: the bowl shows which places the blue ones will fill. */
  const [ghost, setGhost] = useState(false);
  /** Why the blocks are there, in the steps where she first works without them. */
  const [found, setFound] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  /** Where the blocks that were just given stood on the shelf: they slide from there into the bowl. */
  const from = useRef<DOMRect[]>([]);
  useLayoutEffect(() => {
    const starts = from.current;
    from.current = [];
    if (reducedMotion()) return;
    starts.forEach((start, k) => {
      const cell = scene.current?.querySelector<HTMLElement>(`[data-place="${given - starts.length + k}"]`);
      if (!cell) return;
      const end = cell.getBoundingClientRect(), x = start.left - end.left, y = start.top - end.top;
      cell.animate?.([
        { transform: `translate(${x}px, ${y}px)`, easing: 'ease-out' },
        { transform: `translate(${x * 0.45}px, ${Math.min(y, 0) - 34}px)`, offset: 0.5, easing: 'ease-in' },
        { transform: 'translateY(0)', offset: 0.86 }, { transform: 'translateY(-5px)', offset: 0.93 }, { transform: 'none' },
      ], { duration: 520, delay: k * 60, fill: 'backwards' });
    });
  }, [given]);

  const next = (to: Move) => { round.clear(); setMove(to); };
  const win = () => {
    setDone(true);
    round.win(`${q.a} − ${first} = 10. 10 − ${rest} = ${q.ans}. So ${q.eq}.`, ['first-down-to-ten-then-take', ...q.sayEq]);
  };
  const give = () => {
    if (round.over || (move !== 'ones' && move !== 'give')) return;
    // The top block of the column goes first.
    const all = [...(scene.current?.querySelectorAll(move === 'ones' ? '[data-testid=ow-ones] i.dark, [data-testid=ow-ones] i.light' : '[data-testid=ow-ten] i.dark, [data-testid=ow-ten] i.light') ?? [])].reverse();
    const goal = move === 'ones' ? first : q.b, now = single ? given + 1 : goal;
    from.current = all.slice(0, now - given).map((e) => e.getBoundingClientRect());
    setGiven(now);
    if (now !== goal) return;
    if (move === 'ones') return next(single ? 'ask' : 'open');
    next('left');
    // She said the answer before: the blocks have shown whether it is right.
    if (guess === q.ans) win();
    else if (guess !== null) round.wrong(`You said ${guess}. ${wording('look-at-what-is-left-of')}`);
  };
  const open = async () => {
    if (round.over || cracking) return;
    // The ten before the ones: she is told what comes first. It is not a mistake.
    if (move === 'ones') return round.note(wording('give-the-blue-ones-first'), 'hint', ['give-the-blue-ones-first']);
    if (move !== 'open') return;
    setCracking(true);
    await wait(500);
    setCracking(false);
    next('give');
  };
  /** The blocks, in the steps that start without them. */
  const blocks = () => { setFound(true); next('ones'); };

  const first1: Piece[] = [`wants.${q.b}`, 'give-the-blue-ones-first'];
  const says: Record<Move, Piece[]> = {
    split: [`wants.${q.b}`, 'first-she-gets-the-blue-ones'],
    guess: q.say,
    think: q.say,
    ones: guess !== null ? ['now-check-it-with-the-blocks', 'give-the-blue-ones-first'] : found ? ['find-out-with-the-blocks', ...first1] : first1,
    ask: ['the-ones-are-empty-how-many'],
    open: ['now-open-the-ten-tap-the'],
    give: [`giveMore.${rest}`],
    left: [guess !== null && guess !== q.ans ? 'look-at-what-is-left-of' : 'oreo-has-all-she-wants-how'],
  };
  const sub = move === 'guess' || move === 'think' ? wording('how-many-are-left') : says[move].map(wording).join(' ');
  const ones = Math.max(0, first - given), opened = move === 'give' || move === 'left', ten = opened ? 10 - (given - first) : 10;
  const tenLive = move === 'open' || move === 'give', bare = move === 'think';
  /** The split is on the screen once she has said it, or where it is given. */
  const split = move === 'open' || opened || (bare && level === 16) || (move === 'ones' && level !== 13 && level !== 15);
  const wrongLeft = () => round.wrong(wording('look-at-what-is-left-of'), ['look-at-what-is-left-of']);
  const wrongThink = () => { blocks(); round.wrong(wording('find-out-with-the-blocks')); };

  return (
    <>
      {/* When she has just won, nothing new is asked. */}
      <Prompt round={round} say={says[move]} sub={done ? undefined : <span data-testid="stepsub">{sub}</span>}>
        <Num n={q.a} /> − <Num n={q.b} /> = <Box found={done ? q.ans : undefined} />
      </Prompt>
      <Stage>
        <div className="owants" ref={scene} data-testid="oreowants" data-move={move} data-given={given} data-bare={bare || undefined}>
          <div className="owscene">
            {!bare && (
              <div className="owshelf">
                <Column className={['owcol', !opened && 'ten', cracking && 'crack', tenLive && 'live'].filter(Boolean).join(' ')} data-testid="ow-ten"
                  aria-label={opened ? `give ${single ? 'one' : rest}: ${ten} left of the ten` : 'the red ten'} disabled={round.over || !['ones', 'open', 'give'].includes(move)}
                  {...mark(tenLive && !cracking && 'next')} act={() => (move === 'give' ? give() : void open())}>
                  <span className="tower">{Array.from({ length: 10 }, (_, i) => <i key={i} className={!opened ? 'red' : i < ten ? shade(i) : 'went'} />)}</span>
                  {done && <b className="owleft"><Num n={q.ans} /></b>}
                </Column>
                {!opened && (
                  <Column className={move === 'ones' ? 'owcol live' : 'owcol'} data-testid="ow-ones" aria-label={`give ${single ? 'one' : 'them'}: ${ones} blue ones`}
                    disabled={round.over || move !== 'ones'} {...mark(move === 'ones' && 'next')} act={give}>
                    <span className="tower">{Array.from({ length: first }, (_, i) => <i key={i} className={i < ones ? shade(i) : 'went'} />)}</span>
                  </Column>
                )}
              </div>
            )}
            <div className="owdog">
              {oreo}
              {!bare && (
                <div className="owbowl" role="img" data-testid="ow-bowl" data-full={given} aria-label={`Oreo’s bowl: ${given} of ${q.b} places are full`}>
                  {Array.from({ length: q.b }, (_, i) => <span key={i} className={ghost && move === 'split' && i < first ? 'place ghost' : 'place'}>{i < given && <i data-place={i} className={shade(i)} />}</span>)}
                </div>
              )}
              <span className="owsays">Oreo wants <Num n={q.b} /></span>
            </div>
          </div>
          {/* One calculation: first how the 9 splits, then the same sum made simpler under a bracket. */}
          <div className="owcalc" data-testid="ow-calc">
            {(move === 'ask' || move === 'split') && <p><Num n={q.b} /> is <Num n={first} /> and <b className="q">?</b></p>}
            {move === 'ones' && guess !== null && <p>You said <Num n={guess} />.</p>}
            {split && (
              <div className="onecalc">
                <span className="join"><Num n={q.a} /> − <Num n={first} /></span><span className="more">− <Num n={rest} /></span><span />
                {move === 'left' && <><span className="joined"><Num n={10} /></span><span className="more">− <Num n={rest} /></span><span className="is">= {done ? <Num n={q.ans} /> : <b className="q">?</b>}</span></>}
              </div>
            )}
            {bare && !round.over && !done && <button type="button" className="ghostbtn" data-auto="picture" onClick={() => { round.helped(); blocks(); }}>Show the blocks</button>}
          </div>
        </div>
      </Stage>
      {move === 'ask' || move === 'split' ? (
        <Choices key="rest" opts={q.restOpts!} ans={rest} round={round} onRight={() => next(move === 'split' ? 'ones' : 'open')}
          onWrong={() => {
            const hint = move === 'split' ? 'the-blue-ones-fill-these-places' : 'look-at-oreos-bowl-see-how';
            setGhost(true);
            round.wrong(wording(hint), [hint]);
          }} />
      ) : move === 'guess' ? (
        // Her answer is neither right nor wrong yet: the blocks will tell her.
        <div className="answers"><div className="choices">
          {q.opts!.map((v) => <button key={v} type="button" className="choice" {...mark(v === q.ans ? 'next' : 'towrong')} onClick={() => { setGuess(v); next('ones'); }}><Num n={v} /></button>)}
        </div></div>
      ) : move === 'think' && level === 17 ? (
        <NumberPad ans={q.ans} round={round} onRight={win} onWrong={wrongThink} />
      ) : move === 'think' ? (
        <Choices key="think" opts={q.opts!} ans={q.ans} round={round} onRight={win} onWrong={wrongThink} />
      ) : move === 'left' ? (
        <Choices key="left" opts={q.opts!} ans={q.ans} round={round} onRight={win} onWrong={wrongLeft} />
      ) : <div className="answers owhold" />}
    </>
  );
}
