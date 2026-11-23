import { PathStrip } from './Garden';
import { useEffect, useState, type ReactNode } from 'react';
import type { ProfileData, Settings } from '../data/profile';
import { doneToday } from '../engine/apply';
import { LESSON } from '../engine/curriculum';
import { nextGoal } from '../engine/rewards';
import { lessonState, type Day } from '../engine/state';
import { planToday } from '../engine/today';
import { chime } from '../speech/chime';
import { Blocks } from '../ui/Blocks';
import { FriendPicture } from '../ui/FriendPicture';
import { Num } from '../ui/Num';
import { Oreo, OreoAnim } from '../ui/Oreo';
import { goalLine, PawRow } from './Reward';
import { VoiceRetry } from './Play';
import { speak, useVoiceSilent, voice } from './voice';

/** Quick Paws is for speed, so it opens only once the two lessons its questions come from are mastered. */
export const quickOpen = (d: ProfileData) => !!lessonState(d.child, 's1-ten').mastered && !!lessonState(d.child, 's2-calc').mastered;

export interface HomeProps {
  data: ProfileData;
  settings: Settings;
  today: Day;
  /** More than one child uses this device. */
  shared: boolean;
  onSettings: (s: Settings) => void;
  onToday: () => void;
  /** The path, Oreo's things, and playing together: each its own screen. */
  onPath: () => void;
  onThings: () => void;
  onTogether: () => void;
  onSwitch: () => void;
  /** The parents' area, behind its check. */
  onParents: () => void;
}

/** Oreo has said hello since the app was opened. */
let greeted = false;

/** What today's games are, in words. Read out by a screen reader with the button; the screen itself shows only the button. */
function todayText(data: ProfileData, today: Day, done: boolean): ReactNode {
  if (done) return 'Today’s games are done. Well done! See you tomorrow.';
  const plan = planToday(data.child, today);
  const fresh = plan.find((p) => p.kind === 'new');
  const title = fresh && 'slot' in fresh ? LESSON.get(fresh.slot.lesson)!.title : null;
  return title ? <>{plan[0]!.kind === 'warm' ? 'A warm-up, then ' : 'Two rounds of '}<b>{title}</b>. About ten minutes.</> : 'A warm-up and a round to stay strong. About ten minutes.';
}

/**
 * Home: one screen, no scrolling. The garden fills it, Oreo stands in the middle, and there is one
 * thing to do: play today's games. Above Oreo a small strip always shows where she is on the path; it
 * opens the path, which can be looked at at any time. Under the button, the paws towards the next reward;
 * they open "Oreo's things". When today's games are done, the same screen offers playing together.
 * The child's picture and name, the sound and the grown-ups' door are small, in the corners.
 */
export function Home({ data, settings, today, shared, onSettings, onToday, onPath, onThings, onTogether, onSwitch, onParents }: HomeProps) {
  const done = doneToday(data, today);
  // Oreo says hello once, when the app is opened: coming back to this screen later, she is still.
  const [greet] = useState(() => !greeted);
  useEffect(() => {
    greeted = true;
  }, []);
  const silent = useVoiceSilent();
  const goal = nextGoal(data, today);

  const toggleSound = () => {
    const soundOff = !settings.soundOff;
    onSettings({ ...settings, soundOff });
    if (soundOff) voice.stop();
    else {
      chime();
      speak(['sound-on'], 0.3);
    }
  };

  return (
    <section className="home" data-testid="home" data-done={done || undefined}>
      <h1 className="sr">Pawstep</h1>
      <div className="hometop">
        <button type="button" className="whoami" onClick={onSwitch} disabled={!shared} aria-label={shared ? `${data.profile.nickname}. Change who is playing` : data.profile.nickname}>
          <FriendPicture friend={data.profile.picture} size={36} />
          <strong>{data.profile.nickname}</strong>
        </button>
        <div className="corner">
          <button className="soundbtn" type="button" aria-pressed={!settings.soundOff} onClick={toggleSound}>
            {settings.soundOff ? 'Sound off' : 'Sound on'}
          </button>
          <button className="soundbtn" type="button" onClick={onParents} aria-label="For grown-ups: progress, settings, and why the app teaches this way">For grown-ups</button>
        </div>
      </div>

      <PathStrip data={data} today={today} onPath={onPath} />

      <div className="homeoreo">
        {done ? <Oreo pose="sleeping" className="bigpup" /> : <OreoAnim name="wave-hello" className="bigpup" still={!greet} />}
      </div>

      <div className="homeact">
        {done ? (
          <>
            <div className="homepair">
              <button className="next" type="button" onClick={onTogether}>Play together</button>
              <button className="next quiet" type="button" onClick={onToday}>Play again anyway</button>
            </div>
          </>
        ) : (
          <button className="next big" type="button" onClick={onToday} aria-describedby="today-text">Play today’s games</button>
        )}
        <button className="goalchip" type="button" onClick={onThings} data-testid="home-goal" aria-label={`Oreo’s things. ${goal ? goalLine(goal) : ''}`}>
          {goal?.kind === 'treasure' || goal?.kind === 'trick' ? <PawRow goal={goal} /> : null}
          <span>{goal ? goalLine(goal) : 'Oreo’s things'}</span>
        </button>
        {silent && <VoiceRetry />}
      </div>
      <p className="sr" id="today-text" data-testid="today-text">{todayText(data, today, done)}</p>
      <p className="sr" role="img" aria-label={`${data.bones} bones`} data-testid="store" />
    </section>
  );
}

/** Playing together, and the number machine: offered when today's games are done. */
export function Together({ data, onRace, onQuick, onHome }: { data: ProfileData; onRace: () => void; onQuick: () => void; onHome: () => void }) {
  return (
    <section className="kidpage" data-testid="together">
      <div className="gbar"><button className="back" type="button" onClick={onHome}>← Home</button></div>
      <h2>Play together</h2>
      <ol className="stations">
        <li>
          <button className="station" type="button" data-game="race" onClick={onRace}>
            <span className="no tag">2P</span>
            <span><strong>Race to 100</strong><span className="d">A board game for two players.</span></span>
          </button>
        </li>
        <li>
          <button className="station" type="button" disabled={!quickOpen(data)} data-game="quick" onClick={onQuick}>
            <span className="no tag">GO</span>
            <span>
              <strong>Quick Paws</strong>
              <span className="d">{quickOpen(data) ? 'Ten fast questions. Beat your own time.' : 'Opens when Friends of ten and Tens and ones sums are mastered.'}</span>
            </span>
            {data.best > 0 && <span className="st"><small>Best: {data.best} s</small></span>}
          </button>
        </li>
      </ol>
      <h2>Number machine</h2>
      <Machine />
    </section>
  );
}

/** Free play: a number from 0 to 99 as blocks, one ten or one one more or fewer. */
function Machine() {
  const [n, setN] = useState(34);
  const step = (by: number) => setN((v) => (v + by < 0 || v + by > 99 ? v : v + by));
  const t = Math.floor(n / 10), o = n % 10;
  return (
    <div className="machine" data-testid="machine">
      <div className="mread">
        <span className="mnum" aria-live="polite"><Num n={n} /></span>
        <div className="mwords">{t === 1 ? '1 ten' : `${t} tens`} and {o === 1 ? '1 one' : `${o} ones`}</div>
      </div>
      <Blocks tens={t} ones={o} />
      <div className="mbtns">
        <button className="mbtn ten" type="button" aria-label="take away ten" onClick={() => step(-10)}>− 10</button>
        <button className="mbtn one" type="button" aria-label="take away one" onClick={() => step(-1)}>− 1</button>
        <button className="mbtn one" type="button" aria-label="add one" onClick={() => step(1)}>+ 1</button>
        <button className="mbtn ten" type="button" aria-label="add ten" onClick={() => step(10)}>+ 10</button>
      </div>
    </div>
  );
}
