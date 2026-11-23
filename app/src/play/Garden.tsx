import { useRef, useState } from 'react';
import signpost from '../art/garden/signpost.webp';
import stone from '../art/garden/stepping-stone.webp';
import ball from '../art/garden/treasure-ball.webp';
import bandana from '../art/garden/treasure-bandana.webp';
import bed from '../art/garden/treasure-bed.webp';
import bowl from '../art/garden/treasure-bowl.webp';
import kennelToy from '../art/garden/treasure-kennel.webp';
import rope from '../art/garden/treasure-rope-toy.webp';
import type { ProfileData } from '../data/profile';
import { UNITS, type Lesson, type Unit } from '../engine/curriculum';
import type { Treasure } from '../engine/rewards';
import { opens, pathFor, plotOf, statusOf, stepBack, type LessonStatus } from '../engine/rules';
import { lessonState, type Day } from '../engine/state';
import { wording } from '../speech/catalogue';
import { Oreo, Paw } from '../ui/Oreo';
import { speak } from './voice';

/** The treasures Oreo can be given, from art/props/. */
export const TREASURES: Record<Treasure, string> = { ball, bandana, bed, bowl, 'rope-toy': rope, kennel: kennelToy };
export const TREASURE_NAMES: Record<Treasure, string> = { ball: 'a ball', bandana: 'a bandana', bed: 'a bed', bowl: 'a bowl', 'rope-toy': 'a rope toy', kennel: 'a kennel' };

/** What a stone is for the child: the engine's status, with "known from the starting check" told apart from mastered by playing. */
type Look = LessonStatus | 'known';

function describe(look: Look, l: Lesson, data: ProfileData, next: boolean): string {
  const st = lessonState(data.child, l.id);
  switch (look) {
    case 'coming': return 'Coming soon.';
    case 'locked': return 'Further along the path.';
    case 'known': return st.known ? 'Known, and checked in a warm-up.' : 'Known, to be checked in a warm-up.';
    case 'mastered': return 'Mastered. It comes back in the warm-ups.';
    case 'resting': return 'Last step done today. Once more on another day.';
    case 'passed': return 'Every step done. Once more to master it.';
    default: return `${next ? 'Next. ' : ''}Step ${st.step + 1} of ${l.steps.length}.`;
  }
}

/** A padlock, drawn in code like every other sign on the path. */
const Padlock = () => (
  <svg className="ic lock" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 10V7.5a5 5 0 0 1 10 0V10h1.2c.7 0 1.3.6 1.3 1.3v8.4c0 .7-.6 1.3-1.3 1.3H5.8c-.7 0-1.3-.6-1.3-1.3v-8.4c0-.7.6-1.3 1.3-1.3H7zm2.4 0h5.2V7.5a2.6 2.6 0 0 0-5.2 0V10z" />
  </svg>
);
const Tick = () => (
  <svg className="ic tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.2 17.6 4 12.4l2-2 3.2 3.2L18 4.8l2 2z" /></svg>
);

export interface GardenProps {
  data: ProfileData;
  today: Day;
  /** Today's games are done, so stones she has already passed can be tapped for free play. */
  open: boolean;
  soundOff: boolean;
  onLesson: (l: Lesson) => void;
  onHome: () => void;
}

const stones = (n: number) => `${n} ${n === 1 ? 'stone' : 'stones'}`;

/**
 * The path, a screen of its own: a walk through the garden, one stepping stone per lesson and one part of
 * the garden per unit, in one fixed order. It shows the part she is in: the stones done, the next stone,
 * larger and lit, with Oreo on it, and the few that follow. Every other part is one line ("Counting in
 * steps: 4 stones") that opens on a tap: the parts she has finished, and the parts further along.
 * Stones she has passed show their steps, then a paw when the lesson is mastered. Tapping a stone further
 * along makes Oreo point at the stone that opens it.
 */
/**
 * Where she is on the path: her next stone, the part it is in, and the parts in their order.
 * The path screen and the strip on the home screen both read it from here, so they always agree.
 */
export function whereOnPath(data: ProfileData) {
  const child = data.child, order = pathFor(child), nextLesson = opens(child);
  // A child who started in Stage 2 sees the Stage 2 path. Stage 1 is folded away under one banner that a parent can open.
  const below = data.profile.stage === 2 ? UNITS.filter((u) => u.stage === 1 && !u.stretch) : [];
  const onPath = UNITS.filter((u) => !below.includes(u));
  const lessonsOf = (u: Unit) => order.filter((l) => plotOf(child, l) === u);
  /** The part she is in: where her next stone is, or the last part once everything is done. */
  const here = (nextLesson && onPath.find((u) => lessonsOf(u).some((l) => l.id === nextLesson.id))) ?? onPath.filter((u) => lessonsOf(u).length).pop();
  return { nextLesson, below, onPath, lessonsOf, here };
}

/**
 * The path, small, for the home screen: every stone of the part she is in, in order. The stones she has
 * finished are filled and carry a tick, the stone she is on is larger and has Oreo's paw on it, the stones
 * ahead are pale. Beside them the name of the part and how far along she is in it. The stones drawn are
 * always as many as the text says; a long part has smaller stones, never fewer. One tap opens the path.
 */
export function PathStrip({ data, today, onPath: open }: { data: ProfileData; today: Day; onPath: () => void }) {
  const { nextLesson, lessonsOf, here } = whereOnPath(data);
  if (!here) return null;
  const stones = lessonsOf(here), at = nextLesson ? stones.findIndex((l) => l.id === nextLesson.id) : stones.length - 1;
  const where = `stone ${at + 1} of ${stones.length}`;
  /** A stone is finished when she has passed its last step at least once, mastered it, or knew it already. */
  const finished = (l: Lesson) => ['passed', 'resting', 'mastered'].includes(statusOf(data.child, l, today));
  return (
    <button className="pathstrip" type="button" onClick={open} data-testid="home-path" data-part={here.id} data-stone={at + 1} data-stones={stones.length} aria-label={`The path. ${here.title}, ${where}`}>
      <span className="ministones" aria-hidden="true" data-count={stones.length}>
        {stones.map((l, i) => {
          const kind = nextLesson && i === at ? 'here' : finished(l) ? 'done' : 'ahead';
          return (
            <span key={l.id} className={`mini ${kind}`} data-stone={l.id} data-kind={kind}>
              <img src={stone} alt="" draggable={false} />
              {kind === 'here' ? <Paw /> : kind === 'done' ? <Tick /> : null}
            </span>
          );
        })}
      </span>
      <span className="pathwhere"><strong>{here.title}</strong><span>{where}</span></span>
      <span className="go" aria-hidden="true">›</span>
    </button>
  );
}

export function Garden({ data, today, open, soundOff, onLesson, onHome }: GardenProps) {
  const root = useRef<HTMLDivElement>(null);
  /** Oreo is pointing at the next stone, after a locked one was tapped. Counted, so that every tap is answered. */
  const [pointing, setPointing] = useState(0);
  const child = data.child;
  const { nextLesson, below, onPath, lessonsOf, here } = whereOnPath(data);
  /** The parts that stand open. Hers to begin with; any other opens and folds on a tap. */
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set(here ? [here.id] : []));
  const fold = (id: string, isOpen: boolean) => setShown((s) => {
    if (s.has(id) === isOpen) return s;
    const next = new Set(s);
    if (isOpen) next.add(id);
    else next.delete(id);
    return next;
  });
  const point = () => {
    if (!nextLesson) return;
    if (here) fold(here.id, true);
    setPointing((n) => n + 1);
    if (!soundOff) speak(['first-finish-this-one']);
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => root.current?.querySelector(`[data-lesson="${nextLesson.id}"]`)?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }), 0);
  };
  let n = 0; // stones alternate sides all the way down, across the units
  const plot = (u: Unit) => {
    const lessons = lessonsOf(u);
    if (!lessons.length) return null;
    const finished = lessons.every((l) => statusOf(child, l, today) === 'mastered');
    return (
      <details key={u.id} className="plot" data-unit={u.id} data-here={u === here || undefined} data-finished={finished || undefined} open={shown.has(u.id)} onToggle={(e) => fold(u.id, e.currentTarget.open)}>
        <summary className="post">
          <img src={signpost} alt="" draggable={false} />
          <span>{u.title}: {stones(lessons.length)}</span>
          {finished && <Paw />}
        </summary>
        <ol className="stones">
          {lessons.map((l) => {
            const status = statusOf(child, l, today), st = lessonState(child, l.id);
            const look: Look = status === 'mastered' && (st.placed || st.known) ? 'known' : status;
            const isNext = nextLesson?.id === l.id, locked = look === 'locked', back = stepBack(child, l);
            // Free play is for what she has passed at least once, never for what is still ahead.
            const canPlay = open && ['passed', 'resting', 'mastered', 'known'].includes(look);
            const stepsDone = ['passed', 'resting'].includes(look) ? l.steps.length : look === 'open' ? Math.min(st.step, l.steps.length) : 0;
            const side = n++ % 2 ? 'right' : 'left';
            return (
              <li key={l.id} className={side}>
                <button
                  className={['stone', look, isNext && 'nextstone', back && 'back'].filter(Boolean).join(' ')} type="button" data-lesson={l.id} data-status={look} data-next={isNext || undefined} data-back={back || undefined}
                  data-steps={['open', 'passed', 'resting'].includes(look) ? `${stepsDone}/${l.steps.length}` : undefined}
                  disabled={!canPlay && !locked} data-locked={locked || undefined} onClick={() => (locked ? point() : onLesson(l))}
                >
                  <span className="stonepic">
                    <img src={stone} alt="" draggable={false} />
                    <span className="mark">
                      {look === 'mastered' ? <Paw /> : look === 'known' ? <Tick /> : locked ? <Padlock /> : look === 'coming' ? '' : (
                        <span className="pips">{l.steps.map((_, i) => <i key={i} className={i < stepsDone ? 'on' : undefined} />)}</span>
                      )}
                    </span>
                    {isNext && <Oreo key={pointing ? 'pointing' : 'standing'} pose={pointing ? 'pointing' : 'standing'} className="herepup" />}
                  </span>
                  <span className="cap">
                    {back && <span className="backtag">A quick step back</span>}
                    <strong>{l.title}</strong>
                    {/* What the picture on the stone already shows, in words for a screen reader. */}
                    <span className="d sr">{describe(look, l, data, isNext)}</span>
                  </span>
                </button>
                {isNext && pointing > 0 && <p key={pointing} className="pointsay" role="status" data-testid="pointsay">{wording('first-finish-this-one')}</p>}
              </li>
            );
          })}
        </ol>
      </details>
    );
  };
  return (
    <section className="kidpage pathpage">
      <div className="gbar"><button className="back" type="button" onClick={onHome}>← Home</button></div>
      <h2>The path</h2>
      <div className="garden" data-testid="garden" ref={root}>
        {below.length > 0 && (
          <details className="year1" data-testid="year1">
            <summary>Year 1: known</summary>
            {below.map(plot)}
          </details>
        )}
        {onPath.map(plot)}
      </div>
    </section>
  );
}
