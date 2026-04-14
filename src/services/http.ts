import type { ApiErrorResponse } from '../api/types.ts';

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  return typeof value === 'object' && value !== null && 'message' in value && typeof value.message === 'string';
}

export async function postJson<TResponse>(url: string, payload: unknown): Promise<TResponse> {
  const response = await fetch(url, {
    body: JSON.stringify(payload),
    headers: {
      'Content-Type': 'application/json',
    },
    method: 'POST',
  });

  const data = (await response.json().catch(() => null)) as ApiErrorResponse | TResponse | null;

  if (!response.ok) {
    const message = isApiErrorResponse(data) ? data.message : 'The request failed.';
    throw new Error(message);
  }

  return data as TResponse;
}
