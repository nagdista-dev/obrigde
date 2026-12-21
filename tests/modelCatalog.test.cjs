const assert = require('node:assert/strict');
const test = require('node:test');

const { listBridgeModels } = require('../dist/main/modelCatalog.js');
const { OLLAMA_BASE_URL } = require('../dist/shared/constants.js');

test('catalog merges OpenCode CLI models with upstream models and dedupes Ollama', async () => {
  const models = await listBridgeModels(
    { id: 'upstream', name: 'Ollama', baseUrl: OLLAMA_BASE_URL, apiKey: '' },
    {
      listCliModels: async () => ['ollama/qwen2.5:3b', 'opencode/big-pickle'],
      fetchUpstreamModels: async () => [{ id: 'qwen2.5:3b' }, { id: 'qwen3.5:latest' }],
    },
  );
  assert.deepEqual(models, [
    { id: 'ollama/qwen2.5:3b', group: 'ollama' },
    { id: 'opencode/big-pickle', group: 'opencode' },
    { id: 'ollama/qwen3.5:latest', group: 'ollama' },
  ]);
});

test('catalog keeps bare upstream ids for non-Ollama providers', async () => {
  const models = await listBridgeModels(
    { id: 'upstream', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', apiKey: 'x' },
    {
      listCliModels: async () => ['opencode/big-pickle'],
      fetchUpstreamModels: async () => [{ id: 'llama-3.3-70b-versatile' }],
    },
  );
  assert.deepEqual(
    models.map((model) => model.id),
    ['opencode/big-pickle', 'llama-3.3-70b-versatile'],
  );
});

test('catalog still returns CLI models when the upstream is unreachable', async () => {
  const models = await listBridgeModels(
    { id: 'upstream', name: 'Down', baseUrl: 'http://127.0.0.1:9/v1', apiKey: '' },
    {
      listCliModels: async () => ['opencode/big-pickle'],
      fetchUpstreamModels: async () => {
        throw new Error('connection refused');
      },
    },
  );
  assert.deepEqual(models.map((model) => model.id), ['opencode/big-pickle']);
});
