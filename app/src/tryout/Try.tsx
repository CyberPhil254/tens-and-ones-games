import { useEffect, useRef, useState } from 'react';
import { PATH, unitOf } from '../engine/curriculum';
import { drive, type Show } from './drive';
import { notesText, readNotes, writeNote, type Note, type Notes } from './review';
import { actName, addressOf, KIND, stepName, type Tried, type TryStep } from './steps';

const base = () => window.location.href.split('#')[0]!;
const go = (address: string, review: boolean) => { window.location.hash = address + (review ? '#review' : ''); };

/** Puts all the notes on the clipboard as plain text. Where the browser will not, the text is shown to be copied by hand. */
function CopyNotes({ notes }: { notes: Notes }) {
  const [said, setSaid] = useState('');
  const [text, setText] = useState('');
  const copy = async () => {
    const t = notesText(notes, base());
    try {
      await navigator.clipboard.writeText(t);
      setText('');
      setSaid('Copied. Paste the notes where you want them.');
    } catch {
      setText(t);
      setSaid('Select the text below and copy it.');
    }
  };
  return (
    <div className="trycopy">
      <button type="button" className="ghostbtn" data-testid="try-copy" onClick={() => void copy()}>Copy all notes</button>
      <span className="h2note" role="status">{said}</span>
      {text && <textarea className="trynotes" readOnly rows={8} value={text} data-testid="try-copied" onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}

/** Every lesson and every step, in the order of the path. */
export function TryAll({ review, onBack }: { review: boolean; onBack: () => void }) {
  const [notes] = useState(readNotes);
  return (
    <section className="parents" data-testid="try-all">
      <div className="gbar"><button className="back" type="button" onClick={onBack}>← Back</button></div>
      <h1 className="ptitle">Try every game</h1>
      <p className="h2note">Every lesson and every step, in the order of the path. Playing here counts for nothing: no progress, bones, rewards or reviews.</p>
      {review && <div className="pcard"><h2>Review notes</h2><p className="h2note">Each step has a note and a thumb. They stay on this device.</p><CopyNotes notes={notes} /></div>}
      {PATH.map((l, i) => {
        const unit = unitOf(l.id), first = i === 0 || unitOf(PATH[i - 1]!.id).id !== unit.id;
        return (
          <div key={l.id}>
            {first && <h2 className="tryunit">{unit.stretch ? 'Stretch' : `Stage ${unit.stage}`}: {unit.title}</h2>}
            <div className="pcard trylesson" data-lesson={l.id}>
              <h3>{l.title}</h3>
              <p className="pskill">{l.skill}.</p>
              {!l.steps.length && <p className="h2note">Not built yet.</p>}
              <ol className="trysteps">
                {l.steps.map((s, k) => {
                  const address = addressOf(l.id, k), n = notes[address];
                  return (
                    <li key={k}>
                      <a className="trylink" href={address + (review ? '#review' : '')} data-testid="try-step" data-address={address}>
                        <strong>Step {k + 1}</strong> <span>{KIND[s.kind]}</span> <small>{s.from.map(actName).join(', ')}</small>
                        {review && n && <em data-testid="try-noted">{n.thumb === 'up' ? '👍' : n.thumb === 'down' ? '👎' : ''}{n.note ? ' ✎' : ''}</em>}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        );
      })}
    </section>
  );
}

const SHOWS: [Show, string][] = [['right', 'Show after a right answer'], ['wrong', 'Show after a wrong answer'], ['picture', 'Show the picture']];
const SAID = { 'no-picture': 'This step has no picture button to tap at this point.', stuck: 'The step did not get there by itself. Tap “New question” and try again.', done: '' } as const;

/**
 * The small controls over a tried step. `onNew` brings a fresh question (and waits until it is on the screen).
 * Each "show" plays the question that is on the screen, or a fresh one when that one is already answered.
 */
export function TryBar({ tried, onNew }: { tried: Extract<Tried, { what: 'step' }> & { at: TryStep }; onNew: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<Show | null>(null);
  const [said, setSaid] = useState('');
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);
  // A fresh question was asked for, or another step opened: whatever was playing stops.
  const fresh = () => { run.current++; setBusy(null); setSaid(''); onNew(); };
  const show = async (what: Show) => {
    const mine = ++run.current;
    setSaid('');
    setBusy(what);
    const card = document.querySelector<HTMLElement>('.card.game');
    // Answered already, or the round is at its end: start from a new question.
    if (!card?.dataset.lesson || card.dataset.over || (what !== 'picture' && card.dataset.fb === 'wrong')) {
      onNew();
      // The new question starts being read a moment after it appears: give the voice that moment, so the first tap waits for it.
      await new Promise((r) => setTimeout(r, 900));
    }
    const out = await drive(what, () => run.current === mine);
    if (run.current !== mine) return;
    setBusy(null);
    setSaid(SAID[out]);
  };
  // The controls float over a corner of the screen, so the game under them is laid out exactly as a child sees it.
  // On a narrow screen they are folded into one small button; on a wide one they stand open beside the game.
  return (
    <div className="trybar" data-testid="try-bar" data-open={open || undefined}>
      <button type="button" className="tryopen" aria-expanded={open} data-testid="try-open" onClick={() => setOpen(!open)}>Try {open ? '▴' : '▾'}</button>
      <div className="trypanel">
        <strong data-testid="try-name">{stepName(tried.at)}</strong>
        <button type="button" className="ghostbtn" data-testid="try-new" onClick={() => { setOpen(false); fresh(); }}>New question</button>
        {SHOWS.map(([what, label]) => (
          <button key={what} type="button" className="ghostbtn" data-testid={`try-${what}`} aria-pressed={busy === what} onClick={() => { setOpen(false); void show(what); }}>{label}</button>
        ))}
        <button type="button" className="ghostbtn" onClick={() => go('#try', tried.review)}>← Every game</button>
      </div>
      {said && <p className="trysaid" role="status" data-testid="try-said">{said}</p>}
    </div>
  );
}

/** The note and the thumb of one step, kept on this device as they are changed. */
export function TryReview({ address }: { address: string }) {
  const [notes, setNotes] = useState(readNotes);
  const mine: Note = notes[address] ?? {};
  const set = (n: Note) => setNotes(writeNote(address, n));
  const thumb = (t: 'up' | 'down') => set({ ...mine, thumb: mine.thumb === t ? undefined : t });
  return (
    <div className="pcard tryreview" data-testid="try-review">
      <h2>Your note on this step</h2>
      <div className="trythumbs">
        <button type="button" className="ghostbtn" aria-label="Thumbs up" aria-pressed={mine.thumb === 'up'} data-testid="try-up" onClick={() => thumb('up')}>👍</button>
        <button type="button" className="ghostbtn" aria-label="Thumbs down" aria-pressed={mine.thumb === 'down'} data-testid="try-down" onClick={() => thumb('down')}>👎</button>
      </div>
      <textarea className="trynotes" rows={3} aria-label="Note on this step" data-testid="try-note" value={mine.note ?? ''} onChange={(e) => set({ ...mine, note: e.target.value })} />
      <p className="h2note">Kept on this device only.</p>
      <CopyNotes notes={notes} />
    </div>
  );
}
