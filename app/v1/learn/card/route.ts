/**
 * GET /v1/learn/card?conversation=<id>[&review=1]
 *   → 200 { id, kind, headline, term?, rows: [{ text, en }], note?, said?: { talk, need, rule, text, en } }
 *                                                                                      the learn card (Beginners); said is the line the learner said, drawn over it
 *   → 200 { id, kind: "review", headline, rows: [], worked: [{ text, quote? }], work: [{ problem, example }] }
 *                                                                                      the review card (Intermediate, Advanced)
 *   | 204 (no card, or not ready)
 * POST /v1/learn/card { conversationId }  → 204: the learner closed the sheet
 * POST /v1/learn/card { conversationId, corrections: true }
 *   → 200 { groups: [{ problem, fixes: [{ question, segs: [{ text, kind: same|del|ins }], note }] }] } | 204
 *     the review's corrections, written on this first ask (Show corrections)
 *
 * The learn card (docs/learn-sheet-2-plan.md) is started at the wind-down turn by lib/learn-card-writer.ts, the
 * review (lib/learn-review.ts) at the learner's 7th line, and the GET never waits for either. Only an app that asks
 * with review=1 can draw the review (older builds get no card at those levels: the learn card isn't written for
 * them). No review, the learn card as before. The
 * learn card's source footnote is never sent.
 */
import { z } from 'zod';
import { apiJson, withLearner } from '@/lib/api';
import { badRequest } from '@/lib/onboarding-api';
import { cardClosed, readyCard } from '@/lib/learn-card-writer';
import { readyReview, reviewCorrections, reviewStarted } from '@/lib/learn-review';

export async function GET(request: Request) {
  return withLearner(request, 'v1 learn card', async (learnerId) => {
    const params = new URL(request.url).searchParams;
    const id = z.string().uuid().safeParse(params.get('conversation'));
    if (!id.success) return badRequest(id.error);
    if (reviewStarted(id.data, learnerId) && params.get('review') === '1') {
      const review = await readyReview(id.data, learnerId);
      if (review) return apiJson({ ...review, rows: [] });
    }
    const card = await readyCard(id.data, learnerId);
    return card ? apiJson(card) : new Response(null, { status: 204 });
  });
}

const Post = z.object({ conversationId: z.string().uuid(), corrections: z.boolean().optional() });

export async function POST(request: Request) {
  return withLearner(request, 'v1 learn card closed', async (learnerId) => {
    const body = Post.safeParse(await request.json().catch(() => null));
    if (!body.success) return badRequest(body.error);
    if (body.data.corrections) {
      const c = await reviewCorrections(body.data.conversationId, learnerId);
      return c ? apiJson(c) : new Response(null, { status: 204 });
    }
    await cardClosed(body.data.conversationId, learnerId);
    return new Response(null, { status: 204 });
  });
}
