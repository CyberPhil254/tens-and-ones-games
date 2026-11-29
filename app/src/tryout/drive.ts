/**
 * Plays the step on the screen by itself, for "Try every game": to a right answer, to a wrong answer, or to its
 * help picture. It taps what the game itself has marked (see `mark` in play/parts), so what is shown afterwards
 * is exactly what a child would see who tapped the same things.
 */
import { voice } from '../play/voice';

const LIVE = ':not(:disabled):not([aria-disabled="true"])';
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const card = () => document.querySelector<HTMLElement>('.card.game[data-lesson]');
const find = (c: HTMLElement, what: string) => c.querySelector<HTMLElement>(`[data-auto="${what}"]${LIVE}`);

/** Taps a line at a number (0 to 100), where a finger would. */
function tapLine(el: HTMLElement, n: number) {
  const r = el.getBoundingClientRect();
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + (r.width * n) / 100, clientY: r.top + r.height / 2 }));
}

/** Types a number on the pad and taps the tick. */
async function type(pad: HTMLElement, n: number) {
  const keys = [...pad.querySelectorAll<HTMLButtonElement>('button')];
  for (const d of String(n)) {
    keys.find((k) => k.textContent === d)?.click();
    await pause(60);
  }
  keys.find((k) => k.classList.contains('tick'))?.click();
}

/** One tap towards the right answer. False when the game has marked nothing to tap just now (something is still moving). */
async function tapNext(c: HTMLElement): Promise<boolean> {
  const el = find(c, 'next');
  if (el) return el.click(), true;
  const line = c.querySelector<HTMLElement>('[data-auto-next]');
  if (line) return tapLine(line, Number(line.dataset.autoNext)), true;
  const pad = c.querySelector<HTMLElement>('[data-auto-type]');
  if (pad) return await type(pad, Number(pad.dataset.autoType)), true;
  return false;
}

/** One wrong answer, if one can be given from here. */
async function tapWrong(c: HTMLElement): Promise<boolean> {
  const el = find(c, 'wrong');
  if (el) return el.click(), true;
  const line = c.querySelector<HTMLElement>('[data-auto-wrong]');
  if (line) return tapLine(line, Number(line.dataset.autoWrong)), true;
  const pad = c.querySelector<HTMLElement>('[data-auto-type]');
  if (pad) {
    const ans = Number(pad.dataset.autoType), top = pad.dataset.autoDigits === '3' ? 999 : 99;
    return await type(pad, ans + 1 > top ? ans - 1 : ans + 1), true;
  }
  return false;
}

export type Show = 'right' | 'wrong' | 'picture';
/** What came of it: shown, or why it could not be. */
export type Shown = 'done' | 'no-picture' | 'stuck';

const answered = (c: HTMLElement, show: Show) =>
  show === 'right' ? c.dataset.fb === 'right' : show === 'wrong' ? c.dataset.fb === 'wrong' || c.dataset.paused === 'true' : false;

/**
 * Plays the question on the screen until it shows what was asked for. `alive` says whether this is still wanted
 * (another button was tapped, or the screen was left).
 */
export async function drive(show: Show, alive: () => boolean): Promise<Shown> {
  // The moves of a game take a moment each (blocks slide, a ten packs): wait for them rather than tap through.
  let idle = 0;
  for (let i = 0; i < 400 && alive(); i++) {
    const c = card();
    if (!c) { await pause(100); continue; }
    if (answered(c, show)) return 'done';
    if (show === 'picture') {
      const p = find(c, 'picture');
      if (p) return p.click(), 'done';
      // A step with no picture button: give it a moment to appear (a question may still be coming up), then say so.
      if (++idle > 8) return 'no-picture';
      await pause(120);
      continue;
    }
    // Like a child who listens: no tap while Oreo is speaking. So what is heard is what the game says by itself,
    // and a sentence that is cut off was cut by one of the game's own moves.
    if (voice.speaking) { await pause(150); continue; }
    let tapped = false;
    if (show === 'wrong') {
      tapped = await tapWrong(c);
      const lead = tapped ? null : find(c, 'towrong');
      if (lead) { lead.click(); tapped = true; }
    }
    tapped ||= await tapNext(c);
    idle = tapped ? 0 : idle + 1;
    if (idle > 80) return 'stuck';
    await pause(tapped ? 350 : 150);
  }
  return 'stuck';
}
