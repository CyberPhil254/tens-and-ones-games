import { useState } from 'react';
import { Choices, Flash, Prompt, Stage } from '../play/parts';
import { SP } from '../speech/script';
import { Hands } from '../ui/Hands';
import { TenFrame } from '../ui/TenFrame';
import type { GameProps } from './registry';

/**
 * High Five: see five and some more, without counting one by one.
 * Numbers to ten are shown on a ten frame, like every number up to 20: the top row is five.
 * Level 1: fingers and the ten frame side by side. Level 2: the ten frame for a moment.
 * Level 3: the ten frame for a moment, filled in pairs (the top and bottom of each column, from the left;
 * an odd number has one single at the end), so that she sees twos as well as fives.
 * The fingers come back with the answer.
 */
export function HighFive({ q, level, round }: GameProps<'five'>) {
  const [done, setDone] = useState(false);
  const n = q.n;
  const pairs = level === 3;
  const picture = <TenFrame n={n} pairs={pairs} />;

  const right = () => {
    setDone(true);
    // In pairs there is no row of five to point at: she saw how many.
    if (n < 5 || pairs) round.win(`${n}. You just saw it!`, [n, 'you-just-saw-it']);
    else if (n === 5) round.win('5. One whole hand!', ['5-one-whole-hand']);
    else if (n === 10) round.win('5 and 5 make 10. Two whole hands!', ['5-and-5-make-10-two']);
    else round.win(SP.five(n - 5), [`five.${n - 5}`]);
  };
  const wrong = () => pairs
    ? round.wrong('Count the pairs in twos. Then see if one is left over.', ['count-the-pairs-in-twos-then'])
    : round.wrong('The top row is 5. How many more are there?', ['the-top-row-is-5-how']);

  return (
    <>
      <Prompt round={round} say={['how-many-look-for-the-five']}>How many?</Prompt>
      <Stage>
        <div className="fiverow">
          {(level === 1 || done) && <Hands n={n} />}
          {level === 1 ? picture : <Flash stay={done}>{picture}</Flash>}
        </div>
      </Stage>
      <Choices opts={q.opts} ans={n} round={round} onRight={right} onWrong={wrong} />
    </>
  );
}
