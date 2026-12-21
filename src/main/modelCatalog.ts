import type { ModelInfo, ProviderRecord } from '../shared/types';
import { OLLAMA_BASE_URL } from '../shared/constants';
import { fetchModels } from './providerClient';
import { listOpencodeModels } from './opencodeClient';

export interface BridgeModelDeps {
  listCliModels?: () => Promise<string[]>;
  fetchUpstreamModels?: (provider: ProviderRecord) => Promise<ModelInfo[]>;
}

/**
 * Combined model list shown in the GUI and served at GET /v1/models:
 * OpenCode CLI slugs first (`opencode/...`, `ollama/...`), then the
 * upstream provider's models. When the upstream is the default local
 * Ollama, its bare ids are normalized to `ollama/<id>` and deduped.
 */
export async function listBridgeModels(
  upstream: ProviderRecord,
  deps: BridgeModelDeps = {},
): Promise<ModelInfo[]> {
  const listCli = deps.listCliModels ?? listOpencodeModels;
  const fetchUpstream = deps.fetchUpstreamModels ?? fetchModels;

  let cliModels: string[] = [];
  try {
    cliModels = await listCli();
  } catch {
    cliModels = [];
  }

  let upstreamModels: ModelInfo[] = [];
  let upstreamError: unknown = null;
  try {
    upstreamModels = await fetchUpstream(upstream);
  } catch (error) {
    upstreamError = error;
  }

  const seen = new Set<string>();
  const models: ModelInfo[] = [];
  const add = (id: string, group: string) => {
    const clean = id.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      models.push({ id: clean, group });
    }
  };

  cliModels.forEach((slug) => {
    const prefix = slug.split('/')[0]?.trim();
    add(slug, prefix ? prefix : 'upstream');
  });

  const upstreamBase = upstream.baseUrl.replace(/\/+$/, '');
  const isOllamaUpstream = upstreamBase === OLLAMA_BASE_URL;
  upstreamModels.forEach((model) => {
    if (isOllamaUpstream) {
      add(`ollama/${model.id}`, 'ollama');
    } else {
      add(model.id, 'upstream');
    }
  });

  if (models.length === 0 && upstreamError) {
    throw upstreamError;
  }
  return models;
}
