/**
 * Helpers for the app's API (/v1/*, docs/12-native-app.md). Every error has
 * one shape, so the app can decide what to do from `code` alone:
 *   { error: { code, message, retryable, retryAfterMs? } }
 * Codes are stable once an app build ships: add new ones, never rename.
 * Framework-neutral: standard Request and Response.
 */

import { learnerFromRequest } from './auth';
import { logServerError } from './server-log';
import { upgradeRequired } from './app-version';
import { asLearner, atLeast, budgetLevel, type BudgetLevel } from './budget';

export type ApiErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'not_found'
  | 'rate_limited'
  | 'quota'
  | 'bad_audio'
  | 'upstream_unavailable'
  | 'server_error'
  /** This app build is older than MIN_APP_VERSION (lib/app-version.ts) */
  | 'upgrade_required';

const STATUS: Record<ApiErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  not_found: 404,
  rate_limited: 429,
  quota: 402,
  bad_audio: 422,
  upstream_unavailable: 503,
  server_error: 500,
  upgrade_required: 426,
};

const RETRYABLE: ApiErrorCode[] = ['rate_limited', 'upstream_unavailable', 'server_error'];

export function apiError(code: ApiErrorCode, message: string, retryAfterMs?: number): Response {
  return Response.json(
    { error: { code, message, retryable: RETRYABLE.includes(code), ...(retryAfterMs ? { retryAfterMs } : {}) } },
    { status: STATUS[code], headers: { 'cache-control': 'no-store' } }
  );
}

export function apiJson(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, { ...init, headers: { 'cache-control': 'no-store', ...(init?.headers ?? {}) } });
}

/**
 * Run a handler for a signed-in learner (bearer token). A missing or unknown
 * token is 401; anything the handler throws is logged with the request id and
 * returned as server_error, never swallowed.
 */
export async function withLearner(
  request: Request,
  where: string,
  handler: (learnerId: string) => Promise<Response>
): Promise<Response> {
  const tooOld = upgradeRequired(request);
  if (tooOld) return tooOld;
  try {
    const learnerId = await learnerFromRequest(request);
    if (!learnerId) return apiError('unauthorized', 'Sign in with POST /v1/auth/device and send Authorization: Bearer <token>');
    // What the handler spends is counted against this learner's day (lib/budget.ts)
    return await asLearner(learnerId, () => handler(learnerId));
  } catch (err) {
    return serverError(request, where, err);
  }
}

/**
 * The daily budget (lib/budget.ts): the quota answer when this learner's day, or the game's, has reached `floor`,
 * otherwise nothing. Not retryable: the day starts again at midnight UTC.
 */
export async function overBudget(learnerId: string, floor: BudgetLevel): Promise<Response | null> {
  const level = await budgetLevel(learnerId);
  if (!atLeast(level, floor)) return null;
  console.log(JSON.stringify({ level: 'info', event: 'budget-reached', learnerId, budget: level, floor }));
  return apiError('quota', "That's all for today; come back tomorrow");
}

/**
 * An unexpected failure: the details go to the server log, tagged with the
 * request id (x-fuori-id), and the caller gets that id, not the internals.
 */
export function serverError(request: Request, where: string, err: unknown): Response {
  logServerError(request, where, err);
  const id = request.headers.get('x-fuori-id');
  return apiError('server_error', `Something went wrong on the server${id ? ` (${id})` : ''}`);
}
