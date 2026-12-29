/**
 * POST /v1/live/transcript { characterId, cityId, placeId, endedBy, seconds, lines: [{ who, text }] } → { ok: true }
 *
 * Beginner 0 (Josh, 2026-12-28): the phone sends a Live visit's transcript when the visit ends, so it can be read. Nothing is stored in the
 * database and nothing is built from it: one `live-visit` JSON line in the server log (`railway logs --service Afuera`), with the voice
 * the character had. No memory, no card.
 */
import { z } from 'zod';
import { liveVoiceFor } from '@/content';
import { apiError, apiJson, withLearner } from '@/lib/api';
import { characterForVisit } from '@/lib/characters/for-visit';

const Body = z.object({
  cityId: z.string(),
  placeId: z.string(),
  endedBy: z.enum(['end_visit', 'left']),
  seconds: z.number().min(0).max(24 * 3600),
  lines: z.array(z.object({ who: z.enum(['character', 'learner']), text: z.string().max(4000) })).max(500),
});

export async function POST(request: Request) {
  return withLearner(request, 'v1 live transcript', async (learnerId) => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError('bad_request', 'cityId, placeId, endedBy, seconds and lines are required');
    const character = characterForVisit(body.data.cityId, body.data.placeId);
    console.log(
      JSON.stringify({
        level: 'info',
        kind: 'live-visit',
        learnerId,
        characterId: character?.id,
        character: character?.name,
        voice: character ? liveVoiceFor(character.id, character.gender, character.age) : undefined,
        placeId: body.data.placeId,
        endedBy: body.data.endedBy,
        seconds: Math.round(body.data.seconds),
        turns: body.data.lines.filter((l) => l.who === 'learner').length,
        lines: body.data.lines,
        at: new Date().toISOString(),
      })
    );
    return apiJson({ ok: true });
  });
}
