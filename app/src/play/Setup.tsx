import { useState } from 'react';
import { cleanNickname, FRIENDS, type Friend, type Profile } from '../data/profile';
import { FriendPicture } from '../ui/FriendPicture';
import { Oreo } from '../ui/Oreo';

/**
 * The very first screen of a build with accounts, for the grown-up, before any nickname is asked:
 * what this is, and three ways on of equal weight. Creating an account and signing in are behind the
 * grown-ups' sum; starting without an account goes straight to "who is going to play?".
 */
export function Welcome({ onCreate, onSignIn, onStart }: { onCreate: () => void; onSignIn: () => void; onStart: () => void }) {
  const way = (id: string, title: string, note: string, go: () => void) => (
    <button className="waybtn" type="button" data-testid={id} onClick={go}>
      <strong>{title}</strong>
      <span>{note}</span>
    </button>
  );
  return (
    <section className="setup welcome" data-testid="welcome">
      <Oreo pose="hello" className="welcomepup" />
      <h1 className="title">Pawstep</h1>
      <p className="welcomeline" data-testid="welcome-line">Ten minutes of maths practice a day for children in their first school years, with Oreo the puppy.</p>
      <div className="ways">
        {way('way-create', 'Create an account', 'I have an invite code', onCreate)}
        {way('way-signin', 'Sign in', 'I already have an account', onSignIn)}
        {way('way-start', 'Start without an account', 'Everything stays on this device', onStart)}
      </div>
    </section>
  );
}

/** For a grown-up: add a child. A nickname, an animal and the stage, nothing else. */
export function AddChild({ first, onAdd, onCancel, signedIn }: {
  first: boolean;
  onAdd: (nickname: string, picture: Friend, stage: 1 | 2) => void;
  onCancel?: () => void;
  /** A parent is signed in on this device: the new child goes to her account. */
  signedIn?: boolean;
}) {
  const [name, setName] = useState('');
  const [picture, setPicture] = useState<Friend>('zebra');
  const [stage, setStage] = useState<1 | 2>(2);
  const nickname = cleanNickname(name);
  return (
    <section className="setup">
      <div className="top">
        <h1 className="title">Pawstep</h1>
        <Oreo pose="hello" className="toppup" />
      </div>
      <form
        className="today"
        onSubmit={(e) => {
          e.preventDefault();
          if (nickname) onAdd(nickname, picture, stage);
        }}
      >
        <h2>{first ? 'For a grown-up: who is going to play?' : 'For a grown-up: add a child'}</h2>
        {first && signedIn && <p className="h2note" role="status" data-testid="add-signed-in">You are signed in. Now add your first child.</p>}
        <label className="field">
          <span>A nickname</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="off" placeholder="For example Amani" />
        </label>
        <fieldset className="field">
          <legend>A picture</legend>
          <div className="friends">
            {FRIENDS.map((f) => (
              <button key={f} type="button" className="friendbtn" aria-pressed={picture === f} aria-label={f} onClick={() => setPicture(f)}>
                <FriendPicture friend={f} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="field">
          <legend>Where to start</legend>
          <div className="stages">
            <button type="button" className="stagebtn" aria-pressed={stage === 1} onClick={() => setStage(1)}>
              <strong>Stage 1</strong><span>Numbers to 20</span>
            </button>
            <button type="button" className="stagebtn" aria-pressed={stage === 2} onClick={() => setStage(2)}>
              <strong>Stage 2</strong><span>Numbers to 100</span>
            </button>
          </div>
        </fieldset>
        <p className="h2note" data-testid="add-where">
          {signedIn
            ? 'Only this is saved, on this device and in your account: the nickname, the picture, the stage and how she gets on.'
            : 'Only this is saved, on this device: the nickname, the picture, the stage and how she gets on. There is no account and no email.'}
        </p>
        <div className="trow">
          <button className="next" type="submit" disabled={!nickname}>Start</button>
          {onCancel && <button className="soundbtn" type="button" onClick={onCancel}>{first ? 'Back' : 'Cancel'}</button>}
        </div>
      </form>
    </section>
  );
}

/** Several children share the device: who is playing now? Pictures, so a child can choose herself. */
export function WhoIsPlaying({ profiles, onChoose, onAdd }: { profiles: Profile[]; onChoose: (id: string) => void; onAdd: () => void }) {
  return (
    <section className="setup">
      <div className="top">
        <h1 className="title">Who is playing?</h1>
        <Oreo pose="hello" className="toppup" />
      </div>
      <div className="who">
        {profiles.map((p) => (
          <button key={p.id} type="button" className="whobtn" onClick={() => onChoose(p.id)}>
            <FriendPicture friend={p.picture} size={96} />
            <strong>{p.nickname}</strong>
          </button>
        ))}
      </div>
      <button className="soundbtn" type="button" onClick={onAdd}>For a grown-up: add a child</button>
    </section>
  );
}
