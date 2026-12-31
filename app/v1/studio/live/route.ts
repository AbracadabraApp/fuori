/**
 * POST /v1/studio/live { cityId, placeId, prompt } → { token, model, expiresAt, firstTurn, characterId }
 *
 * The Studio (lib/studio.ts): a Gemini Live session whose prompt is the text the tester sends, with the voice of the person at this
 * place. As /v1/live, but nothing is remembered and there are no ending notes: the tester stops it. Only for learners named in
 * STUDIO_LEARNERS; anyone else gets not_found. The reason Gemini gave is passed back when a session can't start, since the person
 * asking is the one who has to fix it.
 */
import { z } from 'zod';
import { liveVoiceFor } from '@/content';
import { apiError, apiJson, withLearner } from '@/lib/api';
import { characterForVisit } from '@/lib/characters/for-visit';
import { mintLiveToken } from '@/lib/live-session';
import { allow } from '@/lib/rate-limit';
import { logServerError } from '@/lib/server-log';
import { STUDIO_PROMPT_MAX, studioAllowed } from '@/lib/studio';

const Body = z.object({ cityId: z.string(), placeId: z.string(), prompt: z.string() });
const PER_10_MIN = 40;

export async function POST(request: Request) {
  return withLearner(request, 'v1 studio live', async (learnerId) => {
    if (!studioAllowed(learnerId)) return apiError('not_found', 'Not found');
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError('bad_request', 'cityId, placeId and prompt are required');
    const prompt = body.data.prompt.trim();
    if (!prompt) return apiError('bad_request', 'The prompt is empty');
    if (prompt.length > STUDIO_PROMPT_MAX) return apiError('bad_request', `The prompt is longer than ${STUDIO_PROMPT_MAX} characters`);
    if (!liveVoiceFor('', 'f')) return apiError('bad_request', 'No Live voice for this country');
    if (!allow(`studio-live:${learnerId}`, PER_10_MIN, 10 * 60 * 1000)) return apiError('rate_limited', 'Too many sessions started; try again shortly', 60_000);
    const character = characterForVisit(body.data.cityId, body.data.placeId);
    if (!character) return apiError('not_found', 'No one is there');
    try {
      const live = await mintLiveToken(character, 0, undefined, prompt);
      return apiJson({ ...live, characterId: character.id });
    } catch (e) {
      logServerError(request, 'v1 studio live', e);
      return apiError('upstream_unavailable', `Live did not start: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
  });
}
