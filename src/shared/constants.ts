export const LOCAL_HOST = '127.0.0.1';

/** Preferred port: used when free, otherwise the OS assigns another. */
export const LOCAL_PREFERRED_PORT = 18080;

/**
 * The GUI always shows the actual port chosen for this launch.
 */
export function formatLocalBaseUrl(port: number | null): string {
  return port
    ? `http://${LOCAL_HOST}:${port}/v1`
    : `http://${LOCAL_HOST}:<free-port>/v1`;
}

export const OLLAMA_BASE_URL = 'http://127.0.0.1:11434/v1';

export const MODELS_PATH = '/v1/models';
export const CHAT_COMPLETIONS_PATH = '/v1/chat/completions';
export const HEALTH_PATH = '/health';

export const IPC_CHANNELS = {
  getState: 'app:get-state',
  setLanguage: 'app:set-language',
  setSelectedModel: 'app:set-selected-model',
  setModelGroupCollapsed: 'app:set-model-group-collapsed',
  fetchModels: 'app:fetch-models',
  testChat: 'app:test-chat',
} as const;
