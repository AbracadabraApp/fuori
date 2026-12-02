/**
 * What the learner said, read against what they were offered (docs/dialogue-model.md
 * → Four fixes, 1; Josh, 2026-11-05). The character only ever saw the words
 * speech-to-text heard, so a garbled say-back ("¿Owen me ayuda?" for "Joven,
 * ¿me ayuda?") read as a mistake and got coached. Now the app works it out and
 * tells her as a fact. Any language, no phrase list: words and letters only.
 */
import { isSaidBack } from '@/lib/conversation-record';

export type Heard = 'said-back' | 'other';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}\s…]/gu, ' ').replace(/\s+/g, ' ').trim();

function letterDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

/** Close enough letter by letter: speech-to-text bends a word or two ("owen" for "joven"), the sentence stays */
export const CLOSE = 0.3;

/** The share of letters by which what was heard differs from an answer (both already normalised) */
const off = (heard: string, answer: string) => letterDistance(heard, answer) / Math.max(heard.length, answer.length, 1);

function closeTo(said: string, answer: string): boolean {
  const parts = norm(answer).split('…').map((p) => p.trim()).filter(Boolean);
  const heard = norm(said);
  if (!parts.length || !heard) return false;
  // A frame ("Sono di …"): each fixed part close to the same stretch of what was heard, whatever filled the blank
  if (parts.length > 1 || answer.includes('…')) {
    return parts.every((p) => {
      const words = p.split(' ').length;
      const hw = heard.split(' ');
      for (let i = 0; i + words <= hw.length; i++) if (letterDistance(hw.slice(i, i + words).join(' '), p) / p.length <= CLOSE) return true;
      return false;
    });
  }
  return off(heard, parts[0]) <= CLOSE;
}

/** Said one of the offered answers back (close counts), or something else; null when nothing was offered */
export function readHeard(said: string, offered: string[]): Heard | null {
  if (!offered.length || !said.trim()) return null;
  return isSaidBack(said, offered) || offered.some((a) => closeTo(said, a)) ? 'said-back' : 'other';
}

/** Plainly nearer one answer than the other: under NEAR of its letters off, and every other answer at least APART further */
export const NEAR = 0.45;
export const APART = 0.25;

/**
 * Which of the offered answers they said, for a visit whose reply to each is already written (lib/app-tree.ts): the
 * one that reads as said back, or failing that the one what was heard is plainly nearer; -1 when neither. B79: Josh
 * said an answer back on 11 turns of two tree visits and 4 missed the 30% check, 3 of them far nearer one answer than
 * the other ("Viva Aciote!" for "Lleva achiote." beside "Lleva queso.": 0.31 against 0.82); each miss threw the tree
 * away for a rewrite, 4 to 19 s. On 319 real lines that weren't said back (the archive, 2026-12-02), this takes 31.
 */
export function saidWhich(said: string, offered: string[]): number {
  const back = offered.findIndex((a) => readHeard(said, [a]) === 'said-back');
  const heard = norm(said);
  if (back >= 0 || offered.length < 2 || !heard || offered.some((a) => a.includes('…'))) return back;
  const far = offered.map((a) => off(heard, norm(a)));
  const best = far.indexOf(Math.min(...far));
  return far[best] <= NEAR && far.every((f, i) => i === best || f - far[best] >= APART) ? best : -1;
}
