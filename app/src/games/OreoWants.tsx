import { useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Choices, mark, Prompt, Stage, useWait } from '../play/parts';
import { wording } from '../speech/catalogue';
import type { Piece } from '../speech/script';
import { reducedMotion } from '../ui/animate';
import { Box, Num } from '../ui/Num';
import type { GameProps } from './registry';
import './oreo-wants.css';

/**
 * "Oreo wants 9": taking away through ten as a game of its own. 16 − 9, and she makes every move:
 *   ones  she gives the 6 blue ones, one on each tap, until the ones are empty
 *   ask   the bowl has 9 places and 3 are still empty: 9 is 6 and ?
 *   open  she opens the red ten: it is ten ones in the same places
 *   give  she gives the 3 that are missing
 *   left  what is left of the ten: 10 − 3 = ?
 * Nothing moves until she moves it, and there is no picture to ask for: the picture is the game.
 */
type Move = 'ones' | 'ask' | 'open' | 'give' | 'left';
const shade = (i: number) => (i < 5 ? 'dark' : 'light');

/** A column of blocks to tap. It works the moment the finger comes down, so a small hand that drags the block gives it too. A key press comes as a click. */
function Column({ act, ...rest }: { act: () => void } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'onPointerDown'> & { 'data-testid': string }) {
  return <button type="button" {...rest} onPointerDown={act} onClick={(e) => { if (e.detail === 0) act(); }} />;
}

export function OreoWants({ q, round, oreo }: GameProps<'sums'> & { oreo?: ReactNode }) {
  const wait = useWait();
  const { first, rest } = q.via!;
  const [move, setMove] = useState<Move>('ones');
  const [given, setGiven] = useState(0);
  const [cracking, setCracking] = useState(false);
  const [done, setDone] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  /** Where the block that was just given stood on the shelf: it slides from there into the bowl. */
  const from = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    const start = from.current, cell = scene.current?.querySelector<HTMLElement>(`[data-place="${given - 1}"]`);
    from.current = null;
    if (!start || !cell || reducedMotion()) return;
    const end = cell.getBoundingClientRect(), x = start.left - end.left, y = start.top - end.top;
    cell.animate?.([
      { transform: `translate(${x}px, ${y}px)`, easing: 'ease-out' },
      { transform: `translate(${x * 0.45}px, ${Math.min(y, 0) - 34}px)`, offset: 0.5, easing: 'ease-in' },
      { transform: 'translateY(0)', offset: 0.86 }, { transform: 'translateY(-5px)', offset: 0.93 }, { transform: 'none' },
    ], { duration: 520 });
  }, [given]);

  const next = (to: Move) => { round.clear(); setMove(to); };
  const give = () => {
    if (round.over || (move !== 'ones' && move !== 'give')) return;
    // The top block of the column goes first.
    const all = scene.current?.querySelectorAll(move === 'ones' ? '[data-testid=ow-ones] i.dark, [data-testid=ow-ones] i.light' : '[data-testid=ow-ten] i.dark, [data-testid=ow-ten] i.light');
    from.current = all?.length ? all[all.length - 1]!.getBoundingClientRect() : null;
    const now = given + 1;
    setGiven(now);
    if (move === 'ones' && now === first) next('ask');
    if (move === 'give' && now === q.b) next('left');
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

  const says: Record<Move, Piece[]> = {
    ones: [`wants.${q.b}`, 'give-the-blue-ones-first'],
    ask: ['the-ones-are-empty-how-many'],
    open: ['now-open-the-ten-tap-the'],
    give: [`giveMore.${rest}`],
    left: ['oreo-has-all-she-wants-how'],
  };
  const ones = Math.max(0, first - given), opened = move === 'give' || move === 'left', ten = opened ? 10 - (given - first) : 10;
  const tenLive = move === 'open' || move === 'give';

  return (
    <>
      <Prompt round={round} say={says[move]} sub={done ? undefined : <span data-testid="stepsub">{says[move].map(wording).join(' ')}</span>}>
        <Num n={q.a} /> − <Num n={q.b} /> = <Box found={done ? q.ans : undefined} />
      </Prompt>
      <Stage>
        <div className="owants" ref={scene} data-testid="oreowants" data-move={move} data-given={given}>
          <div className="owscene">
            <div className="owshelf">
              <Column className={['owcol', !opened && 'ten', cracking && 'crack', tenLive && 'live'].filter(Boolean).join(' ')} data-testid="ow-ten"
                aria-label={opened ? `give one: ${ten} left of the ten` : 'the red ten'} disabled={round.over || move === 'ask' || move === 'left'}
                {...mark(tenLive && !cracking && 'next')} act={() => (move === 'give' ? give() : void open())}>
                <span className="tower">{Array.from({ length: 10 }, (_, i) => <i key={i} className={!opened ? 'red' : i < ten ? shade(i) : 'went'} />)}</span>
                {done && <b className="owleft"><Num n={q.ans} /></b>}
              </Column>
              {!opened && (
                <Column className={move === 'ones' ? 'owcol live' : 'owcol'} data-testid="ow-ones" aria-label={`give one: ${ones} blue ones`}
                  disabled={round.over || move !== 'ones'} {...mark(move === 'ones' && 'next')} act={give}>
                  <span className="tower">{Array.from({ length: first }, (_, i) => <i key={i} className={i < ones ? shade(i) : 'went'} />)}</span>
                </Column>
              )}
            </div>
            <div className="owdog">
              {oreo}
              <div className="owbowl" role="img" data-testid="ow-bowl" data-full={given} aria-label={`Oreo’s bowl: ${given} of ${q.b} places are full`}>
                {Array.from({ length: q.b }, (_, i) => <span key={i} className="place">{i < given && <i data-place={i} className={shade(i)} />}</span>)}
              </div>
              <span className="owsays">Oreo wants <Num n={q.b} /></span>
            </div>
          </div>
          {/* One calculation: first how the 9 splits, then the same sum made simpler under a bracket. */}
          <div className="owcalc" data-testid="ow-calc">
            {move === 'ask' && <p><Num n={q.b} /> is <Num n={first} /> and <b className="q">?</b></p>}
            {(move === 'open' || opened) && (
              <div className="onecalc">
                <span className="join"><Num n={q.a} /> − <Num n={first} /></span><span className="more">− <Num n={rest} /></span><span />
                {move === 'left' && <><span className="joined"><Num n={10} /></span><span className="more">− <Num n={rest} /></span><span className="is">= {done ? <Num n={q.ans} /> : <b className="q">?</b>}</span></>}
              </div>
            )}
          </div>
        </div>
      </Stage>
      {move === 'ask' ? (
        <Choices key="rest" opts={q.restOpts!} ans={rest} round={round} onRight={() => next('open')}
          onWrong={() => round.wrong(wording('look-at-oreos-bowl-see-how'), ['look-at-oreos-bowl-see-how'])} />
      ) : move === 'left' ? (
        <Choices key="left" opts={q.opts!} ans={q.ans} round={round}
          onRight={() => { setDone(true); round.win(`${q.a} − ${first} = 10. 10 − ${rest} = ${q.ans}. So ${q.eq}.`, ['first-down-to-ten-then-take', ...q.sayEq]); }}
          onWrong={() => round.wrong(wording('look-at-what-is-left-of'), ['look-at-what-is-left-of'])} />
      ) : <div className="answers owhold" />}
    </>
  );
}
