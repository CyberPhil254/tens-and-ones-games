/**
 * Review notes on the steps, for whoever is looking through the games with "#review" in the address:
 * a thumb and a note for each step. They are kept in this browser and nowhere else: nothing here is ever
 * sent to a server, and no child's data is touched.
 */
import { stepName, TRY_STEPS } from './steps';

export interface Note {
  thumb?: 'up' | 'down';
  note?: string;
}
export type Notes = Record<string, Note>;

const KEY = 'pawstep.review';

export function readNotes(): Notes {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Notes) : {};
  } catch {
    return {};
  }
}

/** Keeps the note of one step; an empty one is forgotten. Returns all of them as they now are. */
export function writeNote(address: string, n: Note): Notes {
  const all = readNotes();
  const note = n.note?.trim() ? n.note : undefined;
  if (n.thumb || note) all[address] = { ...(n.thumb ? { thumb: n.thumb } : {}), ...(note ? { note } : {}) };
  else delete all[address];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // A browser that keeps nothing: the notes last as long as the page.
  }
  return all;
}

/** All notes as plain text, in path order: lesson, step, address, thumb and note. `base` is the app's address without "#…". */
export function notesText(notes: Notes, base: string): string {
  const out: string[] = [];
  const one = (name: string, address: string) => {
    const n = notes[address];
    if (!n || (!n.thumb && !n.note)) return;
    out.push(`${name}\n${base}${address}\n${n.thumb === 'up' ? 'Thumb: up.' : n.thumb === 'down' ? 'Thumb: down.' : 'Thumb: none.'}${n.note ? `\n${n.note.trim()}` : ''}`);
  };
  for (const s of TRY_STEPS) one(stepName(s), s.address);
  // Notes on single game levels, opened by their own address.
  const known = new Set(TRY_STEPS.map((s) => s.address));
  for (const address of Object.keys(notes).sort()) if (!known.has(address)) one(`Game level ${address.slice('#try='.length)}`, address);
  return out.length ? `Pawstep review notes\n\n${out.join('\n\n')}\n` : 'Pawstep review notes\n\nNothing noted yet.\n';
}
