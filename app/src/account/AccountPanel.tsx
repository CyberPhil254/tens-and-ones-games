import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { FriendPicture } from '../ui/FriendPicture';
import { useAccount, type Account } from './account';
import { RESEND_AFTER } from './config';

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

/** What went wrong, in words that say what to do. */
const WORDS = {
  invite: 'This invite code is not valid, or it has been used already. Check it, or ask the person who gave it to you for a new one.',
  offline: 'There is no connection to the server just now. Check your internet connection, then try again.',
  code: 'That code is not right, or it is more than an hour old. Check the newest email from us, or send it again.',
  wait: 'An email was sent a moment ago. Wait a minute, then send it again.',
} as const;

/**
 * The email is on its way. She types its six-digit code here, in the window where she started (which also
 * works in the app on a phone's home screen), or opens its link. After a pause she can have it sent again.
 */
function Sent({ account, email, linkFailed, onAgain }: { account: Account; email: string; linkFailed: boolean; onAgain: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  /** Seconds until "send it again" can be used. */
  const [wait, setWait] = useState(RESEND_AFTER);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const digits = code.replace(/\D/g, '');
  const check = (e: FormEvent) => {
    e.preventDefault();
    if (digits.length !== 6 || busy) return;
    setBusy(true);
    setMsg(null);
    void account.verify(digits).then((r) => {
      if (r === 'wrong') setMsg({ text: WORDS.code, bad: true });
      else if (r === 'failed') setMsg({ text: WORDS.offline, bad: true });
    }).finally(() => setBusy(false));
  };
  const again = () => {
    setBusy(true);
    setMsg(null);
    void account.resend().then((r) => {
      if (r === 'sent') { setCode(''); setWait(RESEND_AFTER); setMsg({ text: 'We sent a new email. Use the code from the newest one.', bad: false }); }
      else setMsg({ text: r === 'wait' ? WORDS.wait : WORDS.offline, bad: true });
    }).finally(() => setBusy(false));
  };
  return (
    <form onSubmit={check} data-testid="acc-sent">
      <h3>Check your email</h3>
      {linkFailed && <p role="alert" data-testid="acc-link-failed">That link could not be used: it was too old, or it was opened before. Type the code from the newest email, or send it again.</p>}
      <p>We sent an email to <strong>{email}</strong>. Type the six-digit code from it here. You can also open the link in the email.</p>
      <label className="field">
        <span>Code from the email</span>
        <input value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, '').slice(0, 7))} inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="6 digits" data-testid="acc-otp" />
      </label>
      {msg && <p className="h2note" role={msg.bad ? 'alert' : 'status'} data-testid="acc-msg">{msg.text}</p>}
      <div className="trow">
        <button className="next" type="submit" disabled={busy || digits.length !== 6}>Sign in</button>
      </div>
      <p className="h2note">The email can take a minute. The code and the link work once, for one hour.</p>
      <div className="trow">
        <button className="soundbtn" type="button" disabled={busy || wait > 0} onClick={again} data-testid="acc-resend">Send it again</button>
        <button className="soundbtn" type="button" onClick={onAgain}>Start again with another address</button>
      </div>
      {wait > 0 && <p className="h2note" data-testid="acc-wait">You can send it again in a moment.</p>}
    </form>
  );
}

/** Signed in, but there is no family yet: the invite code and the consent, then the account is made. */
function Finish({ account, email, given, refused, failed, privacy }: { account: Account; email: string; given: { code: string; agreed: boolean }; refused: boolean; failed: boolean; privacy: ReactNode }) {
  const [code, setCode] = useState(given.code);
  const [agreed, setAgreed] = useState(given.agreed);
  const [abroad, setAbroad] = useState(given.agreed);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const join = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    void account.join(code).then((r) => {
      if (r === 'invalid') setMsg(WORDS.invite);
      else if (r === 'failed') setMsg(WORDS.offline);
    }).finally(() => setBusy(false));
  };
  const shown = msg || (refused ? WORDS.invite : failed ? WORDS.offline : '');
  return (
    <form onSubmit={join} data-testid="acc-join">
      <h3>Finish creating your account</h3>
      <p>You are signed in as <strong>{email}</strong>. One step is left: your invite code and your agreement.</p>
      <label className="field"><span>Invite code</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoComplete="off" autoCapitalize="characters" data-testid="acc-code" /></label>
      <Consent agreed={agreed} abroad={abroad} onAgreed={setAgreed} onAbroad={setAbroad} />
      {shown && <p className="h2note" role="alert" data-testid="acc-msg">{shown}</p>}
      <div className="trow">
        <button className="next" type="submit" disabled={busy || !agreed || !abroad || code.trim().length < 6}>Create my account</button>
        <button className="soundbtn" type="button" onClick={() => void account.signOut()}>Use without an account</button>
      </div>
      <p>{privacy}</p>
    </form>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sendError = (r: string): string =>
  r === 'unknown' ? 'There is no account with this address yet. Create one with an invite code.'
  : r === 'wait' ? 'Too many emails were asked for. Please wait a few minutes and try again.'
  : 'The email could not be sent. Check your internet connection, then try again.';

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
    // Signed in, with no family yet: the link was opened in another window than the one she started in, or
    // the sign-up was left half way. What she gave before the email is filled in if it is still here.
    return card(<Finish account={account} email={a.email} given={a.given} refused={a.codeRefused} failed={a.joinFailed} privacy={privacy} />);
  }

  if (a.status === 'sent') return card(<Sent account={account} email={a.email} linkFailed={a.linkFailed} onAgain={() => { account.forget(); setMode('closed'); }} />);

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
          <button className="next" type="submit" disabled={busy || !agreed || !abroad}>Send me the sign-in code</button>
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
        <p>{create ? 'For parents. We email you a code and a link; there is no password.' : 'For parents who have an account. We email you a code and a link; there is no password.'}</p>
        <label className="field"><span>Your email address</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" data-testid="acc-email-in" /></label>
        {create && <label className="field"><span>Invite code</span><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} autoComplete="off" autoCapitalize="characters" data-testid="acc-code" /></label>}
        {create && <p className="h2note">Testing is by invitation. Without a code the app works on this device alone, as it does now.</p>}
        {msg && <p className="h2note" role="alert" data-testid="acc-msg">{msg}</p>}
        <div className="trow">
          <button className="next" type="submit" disabled={busy || !ready}>{create ? 'Next' : 'Send me the sign-in code'}</button>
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
