const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const test = require('node:test');

const { createLocalServer } = require('../dist/main/localServer.js');

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

test('local endpoint forwards models and injects the provider key', async () => {
  const seen = [];
  const upstream = createServer((request, response) => {
    seen.push({ url: request.url, authorization: request.headers.authorization });
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ data: [{ id: 'free-model' }] }));
  });
  const upstreamPort = await listen(upstream);

  const provider = {
    id: 'provider-1',
    name: 'Fake',
    baseUrl: `http://127.0.0.1:${upstreamPort}/v1`,
    apiKey: 'provider-secret',
  };
  const bridge = createLocalServer({ getActiveProvider: () => provider, port: 0 });
  await bridge.start();
  const bridgePort = bridge.server.address().port;

  try {
    const response = await fetch(`http://127.0.0.1:${bridgePort}/v1/models`, {
      headers: { Authorization: 'Bearer local-placeholder' },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: [{ id: 'free-model' }] });
    assert.equal(seen[0].url, '/v1/models');
    assert.equal(seen[0].authorization, 'Bearer provider-secret');
  } finally {
    await bridge.stop();
    await close(upstream);
  }
});

test('local endpoint passes chat body and model through unchanged', async () => {
  const seen = [];
  const upstream = createServer((request, response) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      seen.push({
        authorization: request.headers.authorization,
        body: Buffer.concat(chunks).toString('utf8'),
      });
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      response.write('data: {"choices":[{"delta":{"content":"hi"}}]}\n\n');
      response.end('data: [DONE]\n\n');
    });
  });
  const upstreamPort = await listen(upstream);

  const provider = {
    id: 'provider-1',
    name: 'Fake',
    baseUrl: `http://127.0.0.1:${upstreamPort}/v1`,
    apiKey: 'provider-secret',
  };
  const bridge = createLocalServer({ getActiveProvider: () => provider, port: 0 });
  await bridge.start();
  const bridgePort = bridge.server.address().port;
  const payload = {
    model: 'requested-model',
    stream: true,
    messages: [{ role: 'user', content: 'hello' }],
  };

  try {
    const response = await fetch(`http://127.0.0.1:${bridgePort}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer local-placeholder',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'text/event-stream');
    const text = await response.text();
    assert.match(text, /hi/);
    assert.match(text, /\[DONE\]/);
    assert.equal(seen[0].authorization, 'Bearer provider-secret');
    assert.deepEqual(JSON.parse(seen[0].body), payload);
  } finally {
    await bridge.stop();
    await close(upstream);
  }
});

test('preferred port falls back to a free port when occupied', async () => {
  const blocker = createServer((request, response) => response.end('busy'));
  const occupiedPort = await listen(blocker);
  const bridge = createLocalServer({ getActiveProvider: () => null, port: occupiedPort });
  await bridge.start();

  try {
    assert.notEqual(bridge.server.address().port, occupiedPort);
    const health = await fetch(`http://127.0.0.1:${bridge.server.address().port}/health`);
    assert.equal(health.status, 200);
  } finally {
    await bridge.stop();
    await close(blocker);
  }
});

test('local endpoint returns 503 when no upstream provider is available', async () => {
  const bridge = createLocalServer({ getActiveProvider: () => null, port: 0 });
  await bridge.start();
  const bridgePort = bridge.server.address().port;

  try {
    const response = await fetch(`http://127.0.0.1:${bridgePort}/v1/models`);
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.match(body.error.message, /No upstream provider/);
  } finally {
    await bridge.stop();
  }
});

test('opencode/ models are handled by the OpenCode runner', async () => {
  const seen = [];
  const bridge = createLocalServer({
    getActiveProvider: () => ({
      id: 'upstream',
      name: 'Upstream',
      baseUrl: 'http://127.0.0.1:9/v1',
      apiKey: '',
    }),
    port: 0,
    runOpencodeChat: async ({ model, messages }) => {
      seen.push({ model, messages });
      return 'OK from opencode';
    },
  });
  await bridge.start();
  const bridgePort = bridge.server.address().port;

  try {
    const response = await fetch(`http://127.0.0.1:${bridgePort}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'opencode/big-pickle',
        messages: [{ role: 'user', content: 'hello' }],
      }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.model, 'opencode/big-pickle');
    assert.equal(body.choices[0].message.content, 'OK from opencode');
    assert.equal(seen[0].model, 'opencode/big-pickle');
    assert.deepEqual(seen[0].messages, [{ role: 'user', content: 'hello' }]);
  } finally {
    await bridge.stop();
  }
});

test('ollama/ models are forwarded to Ollama with the bare model id', async () => {
  const seen = [];
  const upstream = createServer((request, response) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      seen.push(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ choices: [{ message: { content: 'hi' } }] }));
    });
  });
  const upstreamPort = await listen(upstream);
  const bridge = createLocalServer({
    getActiveProvider: () => ({
      id: 'upstream',
      name: 'Upstream',
      baseUrl: 'http://127.0.0.1:9/v1',
      apiKey: '',
    }),
    port: 0,
    ollamaBaseUrl: `http://127.0.0.1:${upstreamPort}/v1`,
  });
  await bridge.start();
  const bridgePort = bridge.server.address().port;

  try {
    const response = await fetch(`http://127.0.0.1:${bridgePort}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'ollama/qwen2.5:3b',
        messages: [{ role: 'user', content: 'hello' }],
      }),
    });
    assert.equal(response.status, 200);
    assert.equal(seen[0].model, 'qwen2.5:3b');
  } finally {
    await bridge.stop();
    await close(upstream);
  }
});

test('combined models endpoint uses the injected model list', async () => {
  const bridge = createLocalServer({
    getActiveProvider: () => ({
      id: 'upstream',
      name: 'Upstream',
      baseUrl: 'http://127.0.0.1:9/v1',
      apiKey: '',
    }),
    port: 0,
    listModels: async () => [{ id: 'opencode/big-pickle' }, { id: 'ollama/qwen2.5:3b' }],
  });
  await bridge.start();
  const bridgePort = bridge.server.address().port;

  try {
    const response = await fetch(`http://127.0.0.1:${bridgePort}/v1/models`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(
      body.data.map((model) => model.id),
      ['opencode/big-pickle', 'ollama/qwen2.5:3b'],
    );

    const aliasModels = await fetch(`http://127.0.0.1:${bridgePort}/models`);
    assert.equal(aliasModels.status, 200);
  } finally {
    await bridge.stop();
  }
});

test('chat alias routes (/v1 and /chat/completions) reach the same handler', async () => {
  const bridge = createLocalServer({
    getActiveProvider: () => ({
      id: 'upstream',
      name: 'Upstream',
      baseUrl: 'http://127.0.0.1:9/v1',
      apiKey: '',
    }),
    port: 0,
    runOpencodeChat: async () => 'alias ok',
  });
  await bridge.start();
  const bridgePort = bridge.server.address().port;

  try {
    for (const route of ['/v1', '/chat/completions', '/']) {
      const response = await fetch(`http://127.0.0.1:${bridgePort}${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'opencode/big-pickle',
          messages: [{ role: 'user', content: 'hi' }],
        }),
      });
      assert.equal(response.status, 200, route);
      const body = await response.json();
      assert.equal(body.choices[0].message.content, 'alias ok', route);
    }
  } finally {
    await bridge.stop();
  }
});
