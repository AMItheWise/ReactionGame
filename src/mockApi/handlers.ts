import type {
  ApiErrorResponse,
  ExtendedResultsRequest,
  ExtendedResultsResponse,
  LeadSubmissionRequest,
  LeadSubmissionResponse,
} from '../api/types.ts';
import { hashString } from '../utils/random.ts';
import { deriveExtendedResults } from '../utils/scoring.ts';
import { isValidEmail, normalizeEmail } from '../utils/validation.ts';

export interface ApiHandlerResult<TBody> {
  body: ApiErrorResponse | TBody;
  status: number;
}

function badRequest(message: string): ApiHandlerResult<never> {
  return {
    body: { message },
    status: 400,
  };
}

function ok<TBody>(body: TBody): ApiHandlerResult<TBody> {
  return {
    body,
    status: 200,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isFalseStartPayload(falseStart: boolean, reactionMs: number | null): boolean {
  return falseStart || reactionMs !== null;
}

function buildUnlockToken(email: string, attemptId: string, reactionMs: number | null, falseStart: boolean): string {
  const hash = hashString(`${email}:${attemptId}:${reactionMs ?? 'jump'}:${falseStart ? '1' : '0'}`);
  return `unlock_${hash.toString(16)}`;
}

export function handleLeadRequest(input: unknown): ApiHandlerResult<LeadSubmissionResponse> {
  if (!isRecord(input)) {
    return badRequest('Expected a JSON payload.');
  }

  const payload = input as Partial<LeadSubmissionRequest>;
  const email = typeof payload.email === 'string' ? normalizeEmail(payload.email) : '';
  const attemptId = typeof payload.attemptId === 'string' ? payload.attemptId.trim() : '';
  const falseStart = payload.falseStart === true;
  const reactionMs = asNullableNumber(payload.reactionMs);

  if (!attemptId) {
    return badRequest('Attempt id is required.');
  }

  if (!isValidEmail(email)) {
    return badRequest('A valid email is required.');
  }

  if (!isFalseStartPayload(falseStart, reactionMs)) {
    return badRequest('Reaction timing is required unless the attempt was a false start.');
  }

  return ok({
    message: 'Mock lead captured. Extended results unlocked.',
    ok: true,
    submittedAt: new Date().toISOString(),
    unlockToken: buildUnlockToken(email, attemptId, reactionMs, falseStart),
  });
}

export function handleResultsRequest(input: unknown): ApiHandlerResult<ExtendedResultsResponse> {
  if (!isRecord(input)) {
    return badRequest('Expected a JSON payload.');
  }

  const payload = input as Partial<ExtendedResultsRequest>;
  const attemptId = typeof payload.attemptId === 'string' ? payload.attemptId.trim() : '';
  const falseStart = payload.falseStart === true;
  const reactionMs = asNullableNumber(payload.reactionMs);
  const unlockToken = typeof payload.unlockToken === 'string' ? payload.unlockToken.trim() : '';

  if (!attemptId) {
    return badRequest('Attempt id is required.');
  }

  if (!unlockToken.startsWith('unlock_')) {
    return badRequest('Unlock token is invalid.');
  }

  if (!isFalseStartPayload(falseStart, reactionMs)) {
    return badRequest('Reaction timing is required unless the attempt was a false start.');
  }

  return ok(
    deriveExtendedResults({
      attemptId,
      falseStart,
      reactionMs,
    }),
  );
}
