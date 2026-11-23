import { useState, type FormEvent, type ReactNode } from 'react';
import { FriendPicture } from '../ui/FriendPicture';
import { useAccount, type Account } from './account';

/**
 * The consent screen, word for word as in docs/data-protection.md (consent version 2026-11-24): what is
 * stored, where and why, and two boxes, both unticked and both needed. One is the parent's agreement,
 * the other her agreement to the data being kept outside Kenya.
 */
export function Consent({ agreed, abroad, onAgreed, onAbroad }: { agreed: boolean; abroad: boolean; onAgreed: (v: boolean) => void; onAbroad: (v: boolean) => void }) {
  return (
    <>
      <p>
        We store your email address, so that you can sign in, and for each child the nickname, the animal picture, the stage and the progress in the
        lessons (which lessons, right or wrong, how long an answer took, and when). We use it only to teach your child and to show you how she is getting on.
      </p>
      <p>
        It is kept on a server in Frankfurt, Germany, so that the progress follows your child to any device. The sign-in email is delivered by a mail
        service in the United States, which is given your email address for that and nothing else. Nothing is used for advertising, and nothing is sold or passed on.
      </p>
      <p>
        You can see it, download it and delete it at any time, here in the grown-ups’ area. Deleting your account takes back your agreement. Without
        an account the app works on this device alone.
      </p>
      <label className="agree"><input type="checkbox" checked={agreed} onChange={(e) => onAgreed(e.target.checked)} data-testid="acc-agree" /> <span>I am an adult and this child’s parent or guardian, and I agree to this being stored for my child.</span></label>
      <label className="agree"><input type="checkbox" checked={abroad} onChange={(e) => onAbroad(e.target.checked)} data-testid="acc-abroad" /> <span>I agree that it is kept outside Kenya, in Germany and, for the sign-in email, in the United States.</span></label>
    </>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sendError = (r: string): string =>
  r === 'unknown' ? 'There is no account with this address yet. Create one with an invite code.'
  : r === 'wait' ? 'Too many emails were asked for. Please wait a few minutes and try again.'
  : 'The email could not be sent. Check the connection and try again.';

/**
 * Everything about the parent's account: creating one (invite code, consent, emailed link), signing in,
 * and, once signed in, signing out, downloading and deleting. Shown in the parents' area, and by itself
 * when the parent comes back from the emailed link. A child never sees it.
 */
export function AccountPanel({ account, onPrivacy, start }: { account: Account; onPrivacy: () => void; /** Opened from the welcome screen: straight to creating an account, or to signing in. */ start?: 'create' | 'signin' }) {
  const a = useAccount(account);
  const [mode, setMode] = useState<'closed' | 'create' | 'consent' | 'signin'>(start ?? 'closed');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [abroad, setAbroad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const privacy = <button type="button" className="linkbtn" onClick={onPrivacy}>Privacy: what is stored and your rights</button>;
  const working = async (what: () => Promise<void>) => {
    setBusy(true);
    setMsg('');
    try { await what(); } finally { setBusy(false); }
  };
  const card = (children: ReactNode) => <div className="pcard account" data-testid="p-account" data-status={a.status}><h2>Your account</h2>{children}</div>;

  if (a.status === 'in') {
    const sync = a.sync;
    return card(
      <>
        <p data-testid="acc-email">Signed in as <strong>{a.email}</strong>.</p>
        <p className="h2note" data-testid="acc-sync" data-phase={sync.phase}>
          {sync.phase === 'waiting' ? 'The server cannot be reached just now. Everything is safe on this device and is sent as soon as there is a connection.'
            : sync.ask.length ? 'One thing to decide:'
            : sync.phase === 'ok' ? 'Your account is up to date with this device.'
            : 'Saving to your account.'}
        </p>
        {sync.ask.map((p) => (
          <div key={p.id} className="askkeep" data-testid="acc-ask" data-child={p.id}>
            <p><FriendPicture friend={p.picture} size={36} /> <strong>{p.nickname}</strong> is on this device only. Keep this progress in your account?</p>
            <div className="trow">
              <button className="next" type="button" onClick={() => void account.answer(p.id, true)}>Yes, keep it in my account</button>
              <button className="soundbtn" type="button" onClick={() => void account.answer(p.id, false)}>Leave it on this device only</button>
            </div>
          </div>
        ))}
        <div className="trow">
          <button
            className="soundbtn" type="button" disabled={busy}
            onClick={() => void working(async () => {
              const text = await account.download();
              if (!text) return setMsg('The server cannot be reached just now. Try again when there is a connection.');
              const link = document.createElement('a');
              link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
              link.download = 'pawstep-my-family.json';
              link.click();
              setTimeout(() => URL.revokeObjectURL(link.href), 5000);
              setMsg('The file has everything stored about your family.');
            })}
          >Download everything stored</button>
          <button className="soundbtn" type="button" disabled={busy} onClick={() => void account.signOut()}>Sign out</button>
        </div>
        <div className="trow">
          {sure ? (
            <>
              <button
                className="soundbtn danger" type="button" disabled={busy} data-testid="acc-delete-yes"
                onClick={() => void working(async () => {
                  const ok = await account.deleteAccount();
                  setSure(false);
                  setMsg(ok ? 'Your account and everything in it are deleted. What is on this device stays here until you remove it.' : 'The account could not be deleted just now. Try again when there is a connection.');
                })}
              >Yes, delete my account and everything in it</button>
              <button className="soundbtn" type="button" onClick={() => setSure(false)}>Keep my account</button>
            </>
          ) : <button className="soundbtn" type="button" onClick={() => setSure(true)}>Delete my account</button>}
        </div>
        <p className="h2note">Signing out leaves the children on this device. To delete one child everywhere, remove her under “Children on this device”.</p>
        {msg && <p className="h2note" role="status" data-testid="acc-msg">{msg}</p>}
        <p>{privacy}</p>
      </>,
    );
  }

  if (a.status === 'join') {
    const join = (e: FormEvent) => {
      e.preventDefault();
      void working(async () => {
        const r = await account.join(code);
        if (r === 'invalid') setMsg('This invite code is not valid. Check it with the person who gave it to you.');
        else if (r === 'failed') setMsg('The server cannot be reached just now. Try again in a moment.');
      });
    };
    return card(
      <form onSubmit={join} data-testid="acc-join">
        <p>You are signed in as <strong>{a.email}</strong>. One step is left: your invite code and your agreement.</p>
        {a.codeRefused && !msg && <p className="h2note" role="alert" data-testid="acc-msg">This invite code is not valid. Check it with the person who gave it to you.</p>}
        <label className="field"><span>Invite code</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoComplete="off" autoCapitalize="characters" data-testid="acc-code" /></label>
        <Consent agreed={agreed} abroad={abroad} onAgreed={setAgreed} onAbroad={setAbroad} />
        {msg && <p className="h2note" role="alert" data-testid="acc-msg">{msg}</p>}
        <div className="trow">
          <button className="next" type="submit" disabled={busy || !agreed || !abroad || code.trim().length < 6}>Create my account</button>
          <button className="soundbtn" type="button" onClick={() => void account.signOut()}>Use without an account</button>
        </div>
        <p>{privacy}</p>
      </form>,
    );
  }

  if (a.status === 'sent') {
    return card(
      <div data-testid="acc-sent">
        {a.linkFailed
          ? <p role="alert">That link could not be used: it was too old, or it was opened before. Ask for a new one.</p>
          : <p>We sent a link to <strong>{a.email}</strong>. Open it on this device, in this browser, and you are signed in.</p>}
        <p className="h2note">The email can take a minute. The link works once and for one hour.</p>
        <div className="trow">
          <button className="soundbtn" type="button" onClick={() => { account.forget(); setMode('closed'); }}>Start again with another address</button>
        </div>
      </div>,
    );
  }

  const ask = (create: boolean) => (e: FormEvent) => {
    e.preventDefault();
    void working(async () => {
      const r = create ? await account.create(email, code) : await account.signIn(email);
      if (r !== 'sent') setMsg(sendError(r));
    });
  };
  if (mode === 'consent') {
    return card(
      <form onSubmit={ask(true)} data-testid="acc-consent">
        <h3>Before your account is made</h3>
        <Consent agreed={agreed} abroad={abroad} onAgreed={setAgreed} onAbroad={setAbroad} />
        {msg && <p className="h2note" role="alert" data-testid="acc-msg">{msg}</p>}
        <div className="trow">
          <button className="next" type="submit" disabled={busy || !agreed || !abroad}>Send me the sign-in link</button>
          <button className="soundbtn" type="button" onClick={() => setMode('create')}>Back</button>
        </div>
        <p>{privacy}</p>
      </form>,
    );
  }
  if (mode === 'create' || mode === 'signin') {
    const create = mode === 'create';
    const ready = EMAIL.test(email.trim()) && (!create || /^[A-Za-z0-9]{6,20}$/.test(code.trim()));
    return card(
      <form onSubmit={create ? (e) => { e.preventDefault(); setMsg(''); setMode('consent'); } : ask(false)} data-testid={create ? 'acc-create' : 'acc-signin'}>
        <h3>{create ? 'Create an account' : 'Sign in'}</h3>
        <p>{create ? 'For parents. We email you a link; there is no password.' : 'For parents who have an account. We email you a link; there is no password.'}</p>
        <label className="field"><span>Your email address</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" data-testid="acc-email-in" /></label>
        {create && <label className="field"><span>Invite code</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoComplete="off" autoCapitalize="characters" data-testid="acc-code" /></label>}
        {create && <p className="h2note">Testing is by invitation. Without a code the app works on this device alone, as it does now.</p>}
        {msg && <p className="h2note" role="alert" data-testid="acc-msg">{msg}</p>}
        <div className="trow">
          <button className="next" type="submit" disabled={busy || !ready}>{create ? 'Next' : 'Send me the sign-in link'}</button>
          <button className="soundbtn" type="button" onClick={() => { setMode('closed'); setMsg(''); }}>Use without an account</button>
        </div>
        <p>{privacy}</p>
      </form>,
    );
  }
  return card(
    <>
      <p>With an account, your child’s progress follows her to any device and is safe if this one is lost or cleared.</p>
      <div className="trow">
        <button className="soundbtn" type="button" onClick={() => setMode('create')}>Create an account</button>
        <button className="soundbtn" type="button" onClick={() => setMode('signin')}>Sign in</button>
      </div>
      <p className="h2note">Without an account everything stays on this device, as it does now.</p>
      {msg && <p className="h2note" role="status" data-testid="acc-msg">{msg}</p>}
      <p>{privacy}</p>
    </>,
  );
}
