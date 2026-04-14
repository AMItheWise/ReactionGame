import { handleResultsRequest } from '../../src/mockApi/handlers.ts';

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
    },
    status,
  });
}

export async function onRequestPost(context: { request: Request }): Promise<Response> {
  const body = await context.request.json().catch(() => null);
  const result = handleResultsRequest(body);
  return jsonResponse(result.body, result.status);
}
