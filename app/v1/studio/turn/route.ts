/**
 * POST /v1/studio/turn { cityId, placeId, prompt, lines } → { text, model, characterId }
 *
 * The Studio (lib/studio.ts) with Claude: the person's next line, from the prompt in the tester's window and the conversation so far.
 * `lines` alternates, starting and ending with the tester's ({ who: 'learner' | 'character', text }); the phone keeps the conversation
 * and nothing is saved here. The phone speaks the reply through /v1/speak in that person's voice. Only for learners named in
 * STUDIO_LEARNERS; anyone else gets not_found. Claude's own reason is passed back when a turn fails.
 */
import { z } from 'zod';
import { apiError, apiJson, withLearner } from '@/lib/api';
import { characterForVisit } from '@/lib/characters/for-visit';
import { TURN_MODEL } from '@/lib/claude';
import { allow } from '@/lib/rate-limit';
import { logServerError } from '@/lib/server-log';
import { STUDIO_LINES_MAX, STUDIO_PROMPT_MAX, studioAllowed, studioLine } from '@/lib/studio';

const Body = z.object({
  cityId: z.string(),
  placeId: z.string(),
  prompt: z.string(),
  lines: z.array(z.object({ who: z.enum(['learner', 'character']), text: z.string().max(4000) })).min(1).max(STUDIO_LINES_MAX),
});
const PER_10_MIN = 150;

export async function POST(request: Request) {
  return withLearner(request, 'v1 studio turn', async (learnerId) => {
    if (!studioAllowed(learnerId)) return apiError('not_found', 'Not found');
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError('bad_request', `cityId, placeId, prompt and lines (1 to ${STUDIO_LINES_MAX}) are required`);
    const prompt = body.data.prompt.trim();
    if (!prompt) return apiError('bad_request', 'The prompt is empty');
    if (prompt.length > STUDIO_PROMPT_MAX) return apiError('bad_request', `The prompt is longer than ${STUDIO_PROMPT_MAX} characters`);
    const lines = body.data.lines.map((l) => ({ who: l.who, text: l.text.trim() }));
    // Claude reads a conversation that alternates and ends on the other side's line
    if (lines.some((l, i) => !l.text || l.who !== (i % 2 === 0 ? 'learner' : 'character')) || lines.length % 2 === 0) {
      return apiError('bad_request', 'lines must alternate, starting and ending with the learner, with no empty line');
    }
    if (!allow(`studio-turn:${learnerId}`, PER_10_MIN, 10 * 60 * 1000)) return apiError('rate_limited', 'Too many turns; try again shortly', 60_000);
    const character = characterForVisit(body.data.cityId, body.data.placeId);
    if (!character) return apiError('not_found', 'No one is there');
    try {
      const text = await studioLine(prompt, lines);
      if (!text) return apiError('upstream_unavailable', 'Claude answered with nothing');
      return apiJson({ text, model: TURN_MODEL, characterId: character.id });
    } catch (e) {
      logServerError(request, 'v1 studio turn', e);
      return apiError('upstream_unavailable', `Claude did not answer: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
  });
}
