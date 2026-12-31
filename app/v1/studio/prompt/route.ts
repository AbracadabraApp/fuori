/**
 * POST /v1/studio/prompt { cityId, placeId } → { prompt, characterId }
 *
 * The Studio (lib/studio.ts): the prompt the person at this place starts with, for the tester to read and edit before talking.
 * Only for learners named in STUDIO_LEARNERS; anyone else gets not_found, as for a route that isn't there.
 */
import { z } from 'zod';
import { apiError, apiJson, withLearner } from '@/lib/api';
import { characterForVisit } from '@/lib/characters/for-visit';
import { logServerError } from '@/lib/server-log';
import { studioAllowed, studioPrompt } from '@/lib/studio';

const Body = z.object({ cityId: z.string(), placeId: z.string() });

export async function POST(request: Request) {
  return withLearner(request, 'v1 studio prompt', async (learnerId) => {
    if (!studioAllowed(learnerId)) return apiError('not_found', 'Not found');
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError('bad_request', 'cityId and placeId are required');
    const character = characterForVisit(body.data.cityId, body.data.placeId);
    if (!character) return apiError('not_found', 'No one is there');
    try {
      return apiJson({ prompt: studioPrompt(character, body.data.cityId), characterId: character.id });
    } catch (e) {
      logServerError(request, 'v1 studio prompt', e);
      return apiError('server_error', `The prompt could not be built: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
  });
}
