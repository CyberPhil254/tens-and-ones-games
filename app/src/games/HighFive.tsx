import { useEffect, useRef, useState } from 'react';
import { Choices, Flash, mark, Prompt, Stage, useWait } from '../play/parts';
import type { RoundApi } from '../play/round';
import { SP } from '../speech/script';
import { wording } from '../speech/catalogue';
import { Hands, OnesRow } from '../ui/Hands';
import { TenFrame } from '../ui/TenFrame';
import type { GameProps } from './registry';

/**
 * See how many: five and some more, seen and not counted one by one.
 * Numbers to ten stand on a ten frame, like every number up to 20: a full top row is five.
 *
 * Before her first question Oreo shows it, once: an empty frame, then the whole top row arrives in one
 * move, "a full row is five", then some more underneath, "5 and 1 make 6". She only watches.
 * Then her questions. At every step the frame is seen for a moment and then covered: about two seconds
 * at first, shorter as she gets them right first time, longer again after a miss. She sees no timer and
 * may peek once. After a miss the frame is uncovered with the top row lit as one block: that is five,
 * then the rest. Nothing invites her to count from one.
 * Step 3 is five and some more seen in different pictures, mixed from question to question and each seen
 * for a moment: the ten frame, the two hands (a full hand and some fingers), and a row of ones with the
 * first five dark and the rest light. One structure everywhere: ones, fives and tens.
 * The fingers come back with the answer, and always show the same five and some more as the picture.
 */
type Picture = 'frame' | 'hands' | 'row';
/** Step 3 mixes the pictures. A number below five has no five to see, so it stays on the frame, with its empty places. */
const pictureFor = (level: number, n: number): Picture => (level !== 3 || n < 5 ? 'frame' : (['frame', 'hands', 'row'] as const)[Math.floor(Math.random() * 3)]!);

export function HighFive({ q, level, round, first }: GameProps<'five'>) {
  const [demo, setDemo] = useState(!!first);
  const [done, setDone] = useState(false);
  const [missed, setMissed] = useState(false);
  // How long the frame is seen: fixed when the question appears.
  const [look] = useState(() => round.look);
  const [picture] = useState(() => pictureFor(level, q.n));
  const n = q.n;

  const right = () => {
    setDone(true);
    if (n < 5) round.win(`${n}. You just saw it!`, [n, 'you-just-saw-it']);
    else if (n === 5) round.win('5. One whole hand!', ['5-one-whole-hand']);
    else if (n === 10) round.win('5 and 5 make 10. Two whole hands!', ['5-and-5-make-10-two']);
    else round.win(SP.five(n - 5), [`five.${n - 5}`]);
  };
  const wrong = () => {
    setMissed(true);
    // The hint names the five first, then the rest.
    if (picture !== 'frame') round.wrong(wording('first-see-the-five-then-see'), ['first-see-the-five-then-see']);
    else if (n > 5) round.wrong(wording('the-top-row-is-5-how'), ['the-top-row-is-5-how']);
    else if (n === 5) round.wrong(wording('a-full-row-is-five'), ['a-full-row-is-five']);
    else round.wrong(`${wording('a-full-row-is-five')} ${wording('see-how-many-places-are-empty')}`, ['a-full-row-is-five', 'see-how-many-places-are-empty']);
  };

  if (demo) return <FiveDemo round={round} onDone={() => { round.seen(); setDemo(false); round.clear(); round.started(); }} />;
  return (
    <>
      <Prompt round={round} say={['how-many-look-for-the-five']}>How many?</Prompt>
      <Stage>
        <div className="fiverow" data-testid="fiverow" data-picture={picture}>
          {done && picture !== 'hands' && <Hands n={n} />}
          <Flash stay={done || missed} peeks={1} ms={look}>
            {picture === 'frame' ? <TenFrame n={n} lit={missed && !done} /> : picture === 'hands' ? <Hands n={n} /> : <OnesRow n={n} />}
          </Flash>
        </div>
      </Stage>
      <Choices opts={q.opts} ans={n} round={round} onRight={right} onWrong={wrong} />
    </>
  );
}

/** What Oreo shows: five and one more, then five and three more. */
const EXAMPLES = [6, 8];

/**
 * Oreo shows how to look. For each example: an empty frame; the whole top row arrives in one move and she
 * says that a full row is five; then the rest arrives underneath, also in one move, and she says the two
 * parts and the whole. Nothing here can be tapped except "Now you", when she has finished.
 */
function FiveDemo({ round, onDone }: { round: RoundApi; onDone: () => void }) {
  const wait = useWait();
  const [at, setAt] = useState({ example: 0, n: 0 });
  const [over, setOver] = useState(false);
  const note = useRef(round.note);
  useEffect(() => {
    note.current = round.note;
  });
  useEffect(() => {
    void (async () => {
      await wait(1600); // "Watch Oreo first."
      for (const [i, n] of EXAMPLES.entries()) {
        setAt({ example: i, n: 0 });
        await wait(900);
        setAt({ example: i, n: 5 });
        note.current(wording('a-full-row-is-five'), 'ok', ['a-full-row-is-five']);
        await wait(2600);
        setAt({ example: i, n });
        const last = i === EXAMPLES.length - 1;
        note.current(SP.five(n - 5), 'ok', [`five.${n - 5}`, ...(last ? ['now-it-is-your-turn' as const] : [])]);
        await wait(last ? 2400 : 3000);
      }
      setOver(true);
    })();
  }, [wait]);
  return (
    <>
      <Prompt round={round} say={['watch-oreo-first']}>Watch Oreo first</Prompt>
      <Stage>
        <div className="fiverow" data-testid="fivedemo" data-example={at.example} data-n={at.n} data-over={over || undefined}>
          {/* A new frame for each example, so that the second one starts empty. */}
          <TenFrame key={at.example} n={at.n} lit={at.n >= 5} moving />
        </div>
      </Stage>
      <div className="controls"><button className="ctl go" type="button" disabled={!over} {...mark('next')} onClick={onDone}>Now you</button></div>
    </>
  );
}
