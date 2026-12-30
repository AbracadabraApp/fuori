// A Gemini Live session for the open Beginner (Beginner 0): the server mints a short-lived token that carries the character's prompt, voice and the
// `end_visit` function, and the phone connects to Live with it. The Gemini key stays here; the phone sends only the model name, so it can't change what
// the character is told (checked against the live service 2026-12-28). Model: gemini-live-1, as in the Live tests (docs/open-beginner-live.md).
import type { CharacterSheet } from '@/lib/types';
import { liveSystemPrompt } from '@/lib/live-prompt';
import type { RememberedLearner } from '@/lib/prompts/build-turn-prompt';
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
export function liveSetup(character: CharacterSheet, level = 0, memory?: RememberedLearner) {
  const voice = liveVoiceFor(character.id, character.gender, character.age, character.role);
  if (!voice) throw new Error('No Live voice for this country');
  return {
    model: LIVE_MODEL,
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    systemInstruction: { parts: [{ text: liveSystemPrompt(character, level, memory) }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    tools: [{ functionDeclarations: [END_VISIT] }],
  };
}

export async function mintLiveToken(character: CharacterSheet, level = 0, memory?: RememberedLearner): Promise<{ token: string; model: string; expiresAt: string; firstTurn: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const now = Date.now();
  const expiresAt = new Date(now + LIVE_FOR_MS).toISOString();
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ uses: 1, expireTime: expiresAt, newSessionExpireTime: new Date(now + START_WITHIN_MS).toISOString(), bidiGenerateContentSetup: liveSetup(character, level, memory) }),
  });
  const json = (await res.json().catch(() => ({}))) as { name?: string; error?: { message?: string } };
  if (!res.ok || !json.name) throw new Error(`Gemini token request failed (${res.status}): ${json.error?.message ?? 'no token'}`);
  return { token: json.name, model: LIVE_MODEL, expiresAt, firstTurn: LIVE_FIRST_TURN };
}
