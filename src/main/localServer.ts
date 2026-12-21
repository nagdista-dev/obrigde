import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import {
  CHAT_COMPLETIONS_PATH,
  HEALTH_PATH,
  LOCAL_HOST,
  LOCAL_PREFERRED_PORT,
  MODELS_PATH,
  OLLAMA_BASE_URL,
} from '../shared/constants';
import type { ModelInfo, ProviderRecord } from '../shared/types';
import { providerHeaders, upstreamUrl } from './providerClient';

const MAX_BODY_BYTES = 10 * 1024 * 1024;

export interface LocalServerHandle {
  server: Server;
  start: () => Promise<void>;
  stop: () => Promise<void>;
}

export interface LocalServerOptions {
  getActiveProvider: () => ProviderRecord | null;
  port?: number;
  host?: string;
  /** Combined model list (OpenCode CLI + upstream). Falls back to a
   *  plain upstream `/models` forward when not provided. */
  listModels?: () => Promise<ModelInfo[]>;
  /** Runs a chat request through the OpenCode CLI for `opencode/*`
   *  models and resolves with the assistant text. */
  runOpencodeChat?: (args: { model: string; messages: unknown }) => Promise<string>;
  ollamaBaseUrl?: string;
}

function sendOpenAiError(
  response: ServerResponse,
  status: number,
  message: string,
  type = 'server_error',
): void {
  if (response.headersSent) {
    response.destroy();
    return;
  }
  const body = JSON.stringify({
    error: { message, type, param: null, code: null },
  });
  response.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  response.end(body);
}

function sendJson(response: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  response.end(body);
}

function sendChatResult(
  response: ServerResponse,
  model: string,
  text: string,
  stream: boolean,
): void {
  const id = `chatcmpl-${Date.now()}`;
  const created = Math.floor(Date.now() / 1000);
  if (stream) {
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    const chunk = (delta: unknown, finishReason: string | null) =>
      `data: ${JSON.stringify({
        id,
        object: 'chat.completion.chunk',
        created,
        model,
        choices: [{ index: 0, delta, finish_reason: finishReason }],
      })}\n\n`;
    response.write(chunk({ role: 'assistant' }, null));
    if (text) response.write(chunk({ content: text }, null));
    response.write(chunk({}, 'stop'));
    response.end('data: [DONE]\n\n');
    return;
  }
  sendJson(response, 200, {
    id,
    object: 'chat.completion',
    created,
    model,
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content: text },
        finish_reason: 'stop',
      },
    ],
  });
}

function setCors(response: ServerResponse): void {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    total += buffer.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error('Request body is too large.');
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function upstreamHeaders(upstream: Response): Record<string, string> {
  const headers: Record<string, string> = {};
  const contentType = upstream.headers.get('content-type');
  if (contentType) headers['Content-Type'] = contentType;
  const cacheControl = upstream.headers.get('cache-control');
  if (cacheControl) headers['Cache-Control'] = cacheControl;
  return headers;
}

function pipeUpstream(response: ServerResponse, upstream: Response): void {
  response.writeHead(upstream.status, upstream.statusText || undefined, upstreamHeaders(upstream));
  if (upstream.body) {
    Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]).pipe(response);
  } else {
    response.end();
  }
}

export function createLocalServer(options: LocalServerOptions): LocalServerHandle {
  // Preferred fixed port when free; fall back to an OS-assigned
  // free port (0) when it is already taken.
  const preferredPort = options.port ?? LOCAL_PREFERRED_PORT;
  const host = options.host ?? LOCAL_HOST;
  const ollamaBaseUrl = options.ollamaBaseUrl ?? OLLAMA_BASE_URL;

  const server: Server = createServer(async (request, response) => {
    setCors(response);

    try {
      const url = new URL(request.url ?? '/', `http://${host}`);
      const pathname = url.pathname;

      if (request.method === 'OPTIONS') {
        response.writeHead(204);
        response.end();
        return;
      }

      if (request.method === 'GET' && pathname === HEALTH_PATH) {
        const body = JSON.stringify({
          ok: true,
          providerConfigured: Boolean(options.getActiveProvider()),
        });
        response.writeHead(200, {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        });
        response.end(body);
        return;
      }

      // Accept the canonical OpenAI paths plus common client
      // variants: some apps POST straight to the configured base
      // address (`/v1` or `/`) instead of appending the route.
      const isModels =
        request.method === 'GET' && (pathname === MODELS_PATH || pathname === '/models');
      const isChat =
        request.method === 'POST' &&
        (pathname === CHAT_COMPLETIONS_PATH ||
          pathname === '/chat/completions' ||
          pathname === '/v1' ||
          pathname === '/');
      if (!isModels && !isChat) {
        sendOpenAiError(response, 404, `Route not found: ${request.method ?? 'GET'} ${pathname}`);
        return;
      }

      const provider = options.getActiveProvider();

      if (isModels) {
        if (options.listModels) {
          let models: ModelInfo[];
          try {
            models = await options.listModels();
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Could not list models.';
            sendOpenAiError(response, 502, message);
            return;
          }
          sendJson(response, 200, {
            object: 'list',
            data: models.map((model) => ({
              id: model.id,
              object: 'model',
              created: 0,
              owned_by: model.group ?? 'open-bridge',
              ...(model.group ? { group: model.group } : {}),
            })),
          });
          return;
        }

        if (!provider) {
          sendOpenAiError(
            response,
            503,
            'No upstream provider is available in Open Bridge. Launch it with an upstream configured.',
          );
          return;
        }
        const upstream = await fetch(upstreamUrl(provider.baseUrl, '/models'), {
          method: 'GET',
          headers: providerHeaders(provider, { Accept: 'application/json' }),
          signal: AbortSignal.timeout(20_000),
        });
        pipeUpstream(response, upstream);
        return;
      }

      // Chat: routing depends on the requested model slug.
      const body = await readBody(request);
      let parsed: Record<string, unknown> | null = null;
      try {
        const candidate = JSON.parse(body.toString('utf8')) as unknown;
        if (candidate && typeof candidate === 'object') {
          parsed = candidate as Record<string, unknown>;
        }
      } catch {
        parsed = null;
      }
      const requestedModel = typeof parsed?.model === 'string' ? parsed.model : '';

      // Models that live inside OpenCode itself (`opencode/...`) are
      // executed through the OpenCode CLI, using the user's existing
      // OpenCode setup (including its free models).
      if (requestedModel.startsWith('opencode/') && options.runOpencodeChat) {
        const text = await options.runOpencodeChat({
          model: requestedModel,
          messages: parsed?.messages,
        });
        sendChatResult(response, requestedModel, text, parsed?.stream === true);
        return;
      }

      if (!provider) {
        sendOpenAiError(
          response,
          503,
          'No upstream provider is available in Open Bridge. Launch it with an upstream configured.',
        );
        return;
      }

      // Local Ollama models copied as `ollama/<id>` route to Ollama
      // with the bare model id.
      if (requestedModel.startsWith('ollama/')) {
        const upstream = await fetch(upstreamUrl(ollamaBaseUrl, '/chat/completions'), {
          method: 'POST',
          headers: {
            'Content-Type': request.headers['content-type'] ?? 'application/json',
            Accept: request.headers.accept ?? 'application/json',
          },
          body: JSON.stringify({
            ...parsed,
            model: requestedModel.slice('ollama/'.length),
          }),
        });
        pipeUpstream(response, upstream);
        return;
      }

      const upstream = await fetch(upstreamUrl(provider.baseUrl, '/chat/completions'), {
        method: 'POST',
        headers: providerHeaders(provider, {
          'Content-Type': request.headers['content-type'] ?? 'application/json',
          Accept: request.headers.accept ?? 'application/json',
        }),
        body,
      });
      pipeUpstream(response, upstream);
    } catch (error) {
      console.error('Local proxy request failed:', error);
      const message = error instanceof Error ? error.message : 'Unknown proxy error.';
      if (/too large/i.test(message)) {
        sendOpenAiError(response, 413, message, 'invalid_request_error');
      } else if (/not found|no text/i.test(message) && options.runOpencodeChat) {
        sendOpenAiError(response, 502, message);
      } else if (!response.headersSent) {
        sendOpenAiError(
          response,
          502,
          `Could not reach the configured provider at ${options.getActiveProvider()?.baseUrl ?? 'its base URL'}.`,
        );
      } else {
        response.destroy();
      }
    }
  });

  const listenOn = (portToTry: number): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      const onError = (error: Error) => {
        server.off('listening', onListening);
        reject(error);
      };
      const onListening = () => {
        server.off('error', onError);
        resolve();
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(portToTry, host);
    });

  return {
    server,
    start: async () => {
      try {
        await listenOn(preferredPort);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== 'EADDRINUSE' || preferredPort === 0) {
          throw error;
        }
        await listenOn(0);
      }
    },
    stop: () =>
      new Promise<void>((resolve) => {
        if (!server.listening) {
          resolve();
          return;
        }
        server.close(() => resolve());
        server.closeAllConnections?.();
      }),
  };
}
