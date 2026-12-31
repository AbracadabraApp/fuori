// A Gemini Live session for the open Beginner (Beginner 0): the server mints a short-lived token that carries the character's prompt, voice and the
// `end_visit` function, and the phone connects to Live with it. The Gemini key stays here; the phone sends only the model name, so it can't change what
// the character is told (checked against the live service 2026-12-28). Model: gemini-live-1, as in the Live tests (docs/open-beginner-live.md).
import type { CharacterSheet } from '@/lib/types';
import { liveSystemPrompt } from '@/lib/live-prompt';
import type { RememberedLearner } from '@/lib/prompts/build-turn-prompt';
import { ENDING_AT } from '@/lib/dialogue/ending';
import { readPromptFile } from '@/lib/prompts/template';
import { liveVoiceFor } from '@/content';

export const LIVE_MODEL = process.env.GEMINI_LIVE_MODEL || 'models/gemini-live-1';
/** The visit's first message to the model, as in the Live tests */
export const LIVE_FIRST_TURN = 'Someone approaches.';
const TOKEN_URL = 'https://generativelanguage.googleapis.com/v1alpha/auth_tokens';
/** The phone has this long to open the connection; once open it can run for the token's lifetime */
const START_WITHIN_MS = 60_000;
const LIVE_FOR_MS = 30 * 60_000;

export const END_VISIT = { name: 'end_visit', description: 'Call this when the conversation is over.' };

/** The setup the token locks in: the character's prompt, voice, the transcript of what they say, and end_visit */
/**
 * The visit's ending (2026-12-29, Josh: "go with 7"): production's own notes (dialogue.md, Wind down and Close) and its Beginner count
 * (lib/dialogue/ending.ts). The token locks the prompt, so the phone sends each note into her context after her `windDownAfter`th turn
 * (her first turn is the opener, so the next is her answer to the learner's 7th reply) and after the one following it.
 */
export function liveEnding() {
  const dialogue = readPromptFile('dialogue.md');
  return { windDownAfter: ENDING_AT.beginner.windDown, windDown: dialogue.block('Wind down'), close: dialogue.block('Close') };
}

/** `system`: the whole prompt to lock in instead of the one built for this character (the Studio's, lib/studio.ts) */
export function liveSetup(character: CharacterSheet, level = 0, memory?: RememberedLearner, system?: string) {
  const voice = liveVoiceFor(character.id, character.gender, character.age, character.role);
  if (!voice) throw new Error('No Live voice for this country');
  return {
    model: LIVE_MODEL,
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    systemInstruction: { parts: [{ text: system ?? liveSystemPrompt(character, level, memory) }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    tools: [{ functionDeclarations: [END_VISIT] }],
  };
}

export async function mintLiveToken(character: CharacterSheet, level = 0, memory?: RememberedLearner, system?: string): Promise<{ token: string; model: string; expiresAt: string; firstTurn: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const now = Date.now();
  const expiresAt = new Date(now + LIVE_FOR_MS).toISOString();
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ uses: 1, expireTime: expiresAt, newSessionExpireTime: new Date(now + START_WITHIN_MS).toISOString(), bidiGenerateContentSetup: liveSetup(character, level, memory, system) }),
  });
  const json = (await res.json().catch(() => ({}))) as { name?: string; error?: { message?: string } };
  if (!res.ok || !json.name) throw new Error(`Gemini token request failed (${res.status}): ${json.error?.message ?? 'no token'}`);
  return { token: json.name, model: LIVE_MODEL, expiresAt, firstTurn: LIVE_FIRST_TURN };
}

/** The time each line of a Live transcript is saved with. The phone stamps a line when its first words arrive (`at`, ISO); a time that is
 *  missing, unreadable, from before the visit began or from the future is replaced by `now`, which is also what a phone that sends no
 *  times (before 2026-12-30) always gets, as before. A phone's clock can be wrong, so only a visit's own span is believed. */
export function lineTimes(lines: { at?: string }[], now: Date, seconds: number): string[] {
  const earliest = now.getTime() - (seconds + 60) * 1000;
  const latest = now.getTime() + 60 * 1000;
  return lines.map((l) => {
    const t = l.at ? Date.parse(l.at) : NaN;
    return !isNaN(t) && t >= earliest && t <= latest ? new Date(t).toISOString() : now.toISOString();
  });
}
