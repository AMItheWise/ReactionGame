import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Connect, type Plugin } from 'vite';
import type { ApiHandlerResult } from './src/mockApi/handlers.ts';
import { handleLeadRequest, handleResultsRequest } from './src/mockApi/handlers.ts';

type Handler = (body: unknown) => ApiHandlerResult<unknown>;

const jsonHeaders = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
};

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Uint8Array[] = [];

  for await (const chunk of request) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf-8')) as unknown;
  } catch {
    return null;
  }
}

function sendJson(response: ServerResponse, result: ApiHandlerResult<unknown>): void {
  response.writeHead(result.status, jsonHeaders);
  response.end(JSON.stringify(result.body));
}

function createApiMiddleware(): Connect.NextHandleFunction {
  return async (request, response, next) => {
    if (request.method !== 'POST') {
      next();
      return;
    }

    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    let handler: Handler | null = null;

    if (pathname === '/api/lead') {
      handler = handleLeadRequest;
    } else if (pathname === '/api/results') {
      handler = handleResultsRequest;
    }

    if (!handler) {
      next();
      return;
    }

    const body = await readBody(request);
    sendJson(response, handler(body));
  };
}

function mockApiPlugin(): Plugin {
  const attach = (server: { middlewares: Connect.Server }) => {
    server.middlewares.use(createApiMiddleware());
  };

  return {
    name: 'gridlight-mock-api',
    configurePreviewServer: attach,
    configureServer: attach,
  };
}

export default defineConfig({
  plugins: [mockApiPlugin()],
});
