import { useCallback, useEffect, useRef, useState } from 'react';
import { useAccountMaybe } from './account/account';
import { AccountPanel } from './account/AccountPanel';
import { Privacy } from './account/Privacy';
import { today, useData } from './app/useData';
import { importCode, newProfile, type ProfileData } from './data/profile';
import { checkLessons, doneToday, finishToday, skipCheck } from './engine/apply';
import { CONFIG } from './engine/config';
import { UNITS, type Lesson } from './engine/curriculum';
import { earnedKey, give, nextEarned } from './engine/rewards';
import { lessonState } from './engine/state';
import { choiceToday, nextPart, type Choice, type Part } from './engine/today';
import { Approach } from './parents/Approach';
import { Gate, Parents } from './parents/Parents';
import { Pieces } from './Pieces';
import { Garden } from './play/Garden';
import { Home, Together } from './play/Home';
import { Play, type Round } from './play/Play';
import { QUICK_FROM, QUICK_N } from './play/quick';
import { Race } from './play/Race';
import { Reward, Things } from './play/Reward';
import { AddChild, WhoIsPlaying, Welcome } from './play/Setup';
import { ChoiceCard, StartCheck } from './play/Cards';
import { carryOver, dropOldProgress, heldOldProgress, holdOldProgress } from './data/oldGame';
import { Carry } from './parents/Carry';
import { parseTry } from './tryout/steps';
import { TryAll, TryBar, TryReview } from './tryout/Try';
import './play/app.css';
import './play/kid.css';

/** Today's games so far: the parts finished, and what she chose on the choice card. */
interface Today {
  done: Part['kind'][];
  chosen?: string;
  strongerFirst?: boolean;
  /** The choice card has been shown (or there was no choice to make). */
  asked: boolean;
}

type Screen =
  | { at: 'home' }
  | { at: 'add' }
  | { at: 'race' }
  /** The child's other screens: the path, Oreo's things, and playing together. */
  | { at: 'path' }
  | { at: 'things' }
  | { at: 'together' }
  /** The parents' area: first its check, then the area, and the page about the approach. */
  | { at: 'gate'; to?: 'account'; start?: 'create' | 'signin' }
  /** The parent's account by itself: after the emailed link, or to sign in on a device with no child yet. */
  | { at: 'account'; start?: 'create' | 'signin' }
  | { at: 'privacy'; back: 'parents' | 'account' }
  | { at: 'parents' }
  /** The page about the approach, from the parents' area. */
  | { at: 'approach' }
  | { at: 'choose'; choice: Choice; today: Today }
  /** A reward is being given in the middle of today's games; they go on afterwards. */
  | { at: 'reward'; today: Today }
  /** `run` counts rounds started, so that the next round starts fresh. */
  | { at: 'play'; round: Round; run: number; today: Today | null };

const asRound = (p: Part): Round => (p.kind === 'warm' ? p : p.kind === 'new' ? { ...p, counts: true } : p);

/**
 * "Try every game" (tryout/steps.ts): "#try" lists every step, "#try=s1-add.2" plays one, "#try=friends.2" plays
 * one game level. For grown-ups looking through the games, and for the browser tests. Nothing played there is saved.
 */
/** From the emailed link on to adding the first child, once the store itself says that no child is saved. */
function GoOn({ ask, go }: { ask: () => Promise<number>; go: () => void }) {
  const goNow = useRef(go);
  useEffect(() => { goNow.current = go; });
  useEffect(() => {
    let alive = true;
    void ask().then((n) => { if (alive && !n) goNow.current(); });
    return () => { alive = false; };
  }, [ask]);
  return null;
}


export function App() {
  const data = useData();
  const [screen, setScreen] = useState<Screen>({ at: 'home' });
  const [hash, setHash] = useState(() => window.location.hash);
  const [tries, setTries] = useState(0);
  /** Progress brought from the old game and not yet given to a child; and whether she has put the question off for now. */
  const [old, setOld] = useState(heldOldProgress);
  const [later, setLater] = useState(false);
  /** A profile code that came in a link, until it has been put on the device. */
  const [linked, setLinked] = useState<string | null>(null);
  const placed = useRef<string | null>(null);
  useEffect(() => {
    const code = linked;
    if (!code || !data.ready || placed.current === code) return;
    placed.current = code;
    const d = importCode(code, today());
    if (!d) return;
    // A child who is on this device already keeps what she has here: the link only chooses her.
    if (data.profiles.some((p) => p.id === d.profile.id)) data.choose(d.profile.id);
    else data.adopt(d);
  }, [linked, data]);
  // The address carried "#review" at some point: "Try every game" keeps offering the notes.
  const [review, setReview] = useState(() => window.location.hash.endsWith('#review'));
  if (!review && hash.endsWith('#review')) setReview(true);
  const [guest] = useState<ProfileData>(() => newProfile('guest', 'Guest', 'zebra', 2, today()));

  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0); // every screen starts at its top
  }, [screen]);
  // The child's screens wear the colours of the garden; the grown-ups' pages are plain.
  const grown = screen.at === 'gate' || screen.at === 'parents' || screen.at === 'approach' || screen.at === 'account' || screen.at === 'privacy' || hash === '#privacy' || hash === '#pieces' || hash === '#try' || hash === '#try#review' || (!!old && !later && !!data.current && screen.at !== 'play');
  useEffect(() => {
    document.body.classList.toggle('kid', !grown);
  }, [grown]);

  const home = useCallback(() => setScreen({ at: 'home' }), []);
  // What is saved was changed in another window (a child was started again there, say): whatever this
  // window was showing was built on data that is gone, so it goes back to the start.
  const [seen, setSeen] = useState(data.changedElsewhere);
  if (seen !== data.changedElsewhere) {
    setSeen(data.changedElsewhere);
    setScreen({ at: 'home' });
  }
  const run = screen.at === 'play' ? screen.run + 1 : 0;
  const account = useAccountMaybe(data.account);
  // A sign-up left half way is finished on the account screen, and she stays there afterwards: she sees that she
  // is signed in, and what the account asks about the children on this device.
  const half = account?.status === 'join';
  const [wasHalf, setWasHalf] = useState(false);
  if (half !== wasHalf) {
    setWasHalf(half);
    if (half && screen.at !== 'account' && screen.at !== 'privacy') setScreen({ at: 'account' });
    // She chose to go on without an account: back to where the app starts.
    if (!half && account?.status === 'out') setScreen({ at: 'home' });
  }

  // A link from the old game brings its saved progress in the address. It is put aside on this device and taken out
  // of the address; once a child is chosen, a grown-up is asked whether it is hers.
  // A link that carries a whole profile (a profile code, as "Move to another device" makes it): it is put on this
  // device and chosen, once the saved data has been read. It is taken out of the address at once.
  if (hash.startsWith('#profile=')) {
    try { setLinked(decodeURIComponent(hash.slice('#profile='.length))); } catch { /* an address that cannot be read brings nothing */ }
    window.history.replaceState(null, '', window.location.pathname);
    setHash('');
  }
  if (hash.startsWith('#from-game=')) {
    try { holdOldProgress(decodeURIComponent(hash.slice('#from-game='.length))); } catch { /* an address that cannot be read brings nothing */ }
    window.history.replaceState(null, '', window.location.pathname);
    setHash('');
    setOld(heldOldProgress());
  }
  if (hash === '#pieces') return <Pieces />;
  if (!data.ready) return <main aria-busy="true" />;
  if (hash === '#privacy') return <main><Privacy onBack={() => { window.location.hash = ''; }} /></main>;
  if (screen.at === 'privacy') {
    const back = screen.back;
    return <main><Privacy onBack={() => setScreen({ at: back })} /></main>;
  }
  // A parent who comes back from the emailed link sees her account first, whatever the device was showing.
  // Signed in with no family yet (the link was opened in another window, or the sign-up was left half way): she is
  // never shown the welcome or home as if nothing had happened. She finishes her account, or chooses to go without one.
  if (data.account && (screen.at === 'account' || account?.fromLink || account?.status === 'join')) {
    const acc = data.account;
    // The link was opened on a device with no child yet, and her account has none either: on to adding the first child.
    const goOn = account?.status === 'in' && !data.profiles.length && account.sync.phase === 'ok' && !account.sync.ask.length;
    return (
      <main>
        <section className="parents" data-testid="account-screen">
          {/* While her account is half made there is nowhere to go back to: she finishes it, or chooses "Use without an account". */}
          {account?.status !== 'join' && <div className="gbar"><button className="back" type="button" onClick={() => { acc.seenLink(); home(); }}>← {data.profiles.length ? 'Home' : 'Back'}</button></div>}
          <h1 className="ptitle">For grown-ups</h1>
          {goOn && <GoOn ask={data.countSaved} go={() => { acc.seenLink(); home(); }} />}
          <AccountPanel account={acc} start={screen.at === 'account' ? screen.start : undefined} onPrivacy={() => { acc.seenLink(); setScreen({ at: 'privacy', back: 'account' }); }} />
        </section>
      </main>
    );
  }
  if (screen.at === 'gate' && screen.to === 'account') { const start = screen.start; return <main><Gate onOpen={() => setScreen({ at: 'account', start })} onHome={home} /></main>; }

  const tried = parseTry(hash);
  if (tried?.what === 'list') return <main><TryAll review={tried.review} onBack={() => { window.location.hash = ''; }} /></main>;
  if (tried) {
    const leave = () => { window.location.hash = ''; };
    return (
      <main>
        {/* A step of the path has the small controls. A single game level (the browser tests' door) is the plain game. */}
        {tried.at && <TryBar key={tried.address} tried={{ ...tried, at: tried.at }} onNew={() => setTries((t) => t + 1)} />}
        {/* Nothing played here is saved: no progress, bones, rewards or reviews. */}
        <Play
          key={`${tried.address}-${tries}`} round={{ kind: 'try', n: CONFIG.round, from: tried.from, at: tried.at ? { lesson: tried.at.lesson.id, step: tried.at.step } : undefined, seed: tries === 0 ? tried.seed : undefined }}
          data={data.current ?? guest} soundOff={data.settings.soundOff}
          onFinish={() => ({ more: false, lastToday: false })}
          onHome={leave} onNext={leave} onAgain={() => setTries((t) => t + 1)}
        />
        {tried.review && <TryReview key={`r-${tried.address}`} address={tried.address} />}
      </main>
    );
  }

  // A build with accounts, no child on this device and nobody signed in: the grown-up is welcomed first and chooses how to start.
  const welcome = !!data.account && !data.profiles.length && account?.status !== 'in';
  if (welcome && screen.at !== 'add') {
    return (
      <main>
        <Welcome
          onCreate={() => setScreen({ at: 'gate', to: 'account', start: 'create' })}
          onSignIn={() => setScreen({ at: 'gate', to: 'account', start: 'signin' })}
          onStart={() => setScreen({ at: 'add' })}
        />
      </main>
    );
  }
  if (screen.at === 'add' || !data.profiles.length) {
    return (
      <main>
        <AddChild
          first={!data.profiles.length}
          onAdd={(n, p, s) => { data.create(n, p, s); home(); }}
          onCancel={data.profiles.length || welcome ? home : undefined}
          signedIn={account?.status === 'in'}
        />
      </main>
    );
  }
  const child = data.current;
  if (!child) {
    return <main><WhoIsPlaying profiles={data.profiles} onChoose={data.choose} onAdd={() => setScreen({ at: 'add' })} /></main>;
  }

  const day = today();
  if (old && !later && screen.at !== 'play') {
    return (
      <main>
        <Carry
          old={old} name={child.profile.nickname}
          onGive={() => { data.save(carryOver(child, old, day)); dropOldProgress(); setOld(null); home(); }}
          onOther={() => data.choose(null)} onLater={() => setLater(true)}
        />
      </main>
    );
  }
  if (screen.at === 'gate') return <main><Gate onOpen={() => setScreen({ at: 'parents' })} onHome={home} /></main>;
  if (screen.at === 'approach') return <main><Approach onBack={() => setScreen({ at: 'parents' })} /></main>;
  if (screen.at === 'parents') {
    return (
      <main>
        <Parents
          data={child} profiles={data.profiles} settings={data.settings} today={day}
          onSettings={data.saveSettings} onSave={data.save} onAdopt={data.adopt} onRemove={(id) => { data.remove(id); home(); }} onChoose={data.choose}
          onAdd={() => setScreen({ at: 'add' })} onApproach={() => setScreen({ at: 'approach' })} onHome={home}
          onTry={() => { window.location.hash = review ? '#try#review' : '#try'; }}
          account={data.account} onPrivacy={() => setScreen({ at: 'privacy', back: 'parents' })}
        />
      </main>
    );
  }
  const lessons = child.checked ? [] : checkLessons(child.profile.stage, UNITS);
  if (lessons.length && screen.at !== 'play') {
    const skip = () => data.save(skipCheck(child, today()));
    return (
      <main>
        <StartCheck
          name={child.profile.nickname} n={lessons.length} soundOff={data.settings.soundOff} starsSister={data.settings.starsSister} onSkip={skip}
          onStart={() => setScreen({ at: 'play', round: { kind: 'check', n: lessons.length, slots: lessons.map((l) => ({ lesson: l.id, step: l.steps.length - 1 })) }, run, today: null })}
        />
      </main>
    );
  }

  /** Goes on with today's games: the choice card once, after the warm-up, then the next part, then home. */
  const goOn = (c: ProfileData, t: Today) => {
    const first = nextPart(c.child, day, t.done, t.chosen, t.strongerFirst);
    if (!t.asked && first && first.kind !== 'warm') {
      const choice = choiceToday(c.child, day, t.done);
      if (choice) return setScreen({ at: 'choose', choice, today: { ...t, asked: true } });
    }
    if (first) setScreen({ at: 'play', round: asRound(first), run, today: t });
    else home();
  };
  const startToday = () => goOn(child, { done: [], asked: false });

  // A reward comes when today's games are finished, one a day. It comes before anything else, except a round in play.
  const owed = screen.at === 'play' ? null : nextEarned(child, day);
  if (owed) {
    return (
      <main>
        <Reward
          key={earnedKey(owed)} earned={owed} soundOff={data.settings.soundOff}
          onDone={(pick) => {
            const d = give(child, owed, day, pick);
            data.save(d);
            if (screen.at === 'reward') goOn(d, screen.today);
          }}
        />
      </main>
    );
  }
  const freePlay = (l: Lesson) =>
    setScreen({ at: 'play', round: { kind: 'free', n: CONFIG.round, slot: { lesson: l.id, step: Math.min(lessonState(child.child, l.id).step, l.steps.length - 1) } }, run, today: null });
  const quick = () => setScreen({ at: 'play', round: { kind: 'quick', n: QUICK_N, from: QUICK_FROM }, run, today: null });
  const after = (t: Today, kind: Round['kind']): Today => ({ ...t, done: [...t.done, kind as Part['kind']] });

  return (
    <main>
      {screen.at === 'race' ? (
        <Race soundOff={data.settings.soundOff} onHome={home} />
      ) : screen.at === 'choose' ? (
        <ChoiceCard
          choice={screen.choice} soundOff={data.settings.soundOff} onHome={home}
          onChoose={(l) => {
            const t = screen.today;
            // Whatever she picks is done today; a choice is always honoured.
            goOn(child, screen.choice.kind === 'stone' ? { ...t, chosen: l.id } : { ...t, chosen: screen.choice.options[0].id, strongerFirst: l.id !== screen.choice.options[0].id });
          }}
        />
      ) : screen.at === 'play' ? (
        <Play
          key={screen.run} round={screen.round} data={child} soundOff={data.settings.soundOff}
          onFinish={(d) => {
            if (!screen.today) {
              data.save(d);
              return { more: false, lastToday: false };
            }
            // One of today's parts is done. Is there another, or is that today finished?
            const t = after(screen.today, screen.round.kind);
            const more = nextPart(d.child, day, t.done, t.chosen, t.strongerFirst) !== null;
            data.save(more ? d : finishToday(d, day));
            return { more, lastToday: !more };
          }}
          onHome={home}
          onNext={() => {
            if (!screen.today) return home();
            const t = after(screen.today, screen.round.kind);
            if (nextEarned(child, day)) setScreen({ at: 'reward', today: t });
            else goOn(child, t);
          }}
          onAgain={() => setScreen({ ...screen, run })}
        />
      ) : screen.at === 'path' || hash === '#path' ? (
        <Garden data={child} today={day} open={doneToday(child, day)} soundOff={data.settings.soundOff} onLesson={freePlay} onHome={() => { if (hash === '#path') window.location.hash = ''; home(); }} />
      ) : screen.at === 'things' ? (
        <Things data={child} soundOff={data.settings.soundOff} today={day} onHome={home} />
      ) : screen.at === 'together' ? (
        <Together data={child} onRace={() => setScreen({ at: 'race' })} onQuick={quick} onHome={home} />
      ) : (
        <Home
          data={child} settings={data.settings} today={day} shared={data.profiles.length > 1}
          onSettings={data.saveSettings} onToday={startToday} onPath={() => setScreen({ at: 'path' })} onThings={() => setScreen({ at: 'things' })} onTogether={() => setScreen({ at: 'together' })}
          onSwitch={() => data.choose(null)} onParents={() => setScreen({ at: 'gate' })}
        />
      )}
    </main>
  );
}
