/**
 * POST /v1/live { cityId, placeId } → { token, model, expiresAt, firstTurn, characterId }
 *
 * Beginner 0 (Josh, 2026-12-28): a visit spoken by Gemini Live. The server works out the character from the ids, as /v1/turn does, and mints
 * a short-lived Live token that locks in the character's prompt (open.md, Level 0, lib/live-prompt.ts), voice and the `end_visit` function.
 * The phone connects to Live with it, sends `firstTurn` as text and then the microphone; the Gemini key never leaves the server. Mexico only.
 */
import { z } from 'zod';
import { liveVoiceFor } from '@/content';
import { apiError, apiJson, withLearner } from '@/lib/api';
import { characterForVisit } from '@/lib/characters/for-visit';
import { liveEnding, mintLiveToken } from '@/lib/live-session';
import { loadCharacterMemory } from '@/lib/memory';
import { allow } from '@/lib/rate-limit';
import { logServerError } from '@/lib/server-log';

const Body = z.object({ cityId: z.string(), placeId: z.string() });
const PER_10_MIN = 20;

export async function POST(request: Request) {
  return withLearner(request, 'v1 live', async (learnerId) => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError('bad_request', 'cityId and placeId are required');
    if (!liveVoiceFor('', 'f')) return apiError('bad_request', 'No Live visit for this country');
    if (!allow(`live:${learnerId}`, PER_10_MIN, 10 * 60 * 1000)) return apiError('rate_limited', 'Too many visits started; try again shortly', 60_000);
    const character = characterForVisit(body.data.cityId, body.data.placeId);
    if (!character) return apiError('not_found', 'No one is there');
    try {
      const live = await mintLiveToken(character, 0, await loadCharacterMemory(learnerId, character.id));
      return apiJson({ ...live, characterId: character.id, ending: liveEnding() });
    } catch (e) {
      logServerError(request, 'v1 live', e);
      return apiError('upstream_unavailable', 'Live is not available right now');
    }
  });
}
