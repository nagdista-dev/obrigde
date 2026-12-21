export type Language = 'ar' | 'en';

/** The single upstream provider the bridge forwards to (from env). */
export interface ProviderRecord {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
}

export interface AppConfig {
  selectedModel: string | null;
  language: Language;
  collapsedGroups: string[];
}

export interface PublicState {
  selectedModel: string | null;
  language: Language;
  collapsedGroups: string[];
  localBaseUrl: string;
  upstreamBaseUrl: string;
  serverRunning: boolean;
  serverError: string | null;
}

export interface ModelInfo {
  id: string;
  /** Category shown in the GUI, e.g. `ollama`, `opencode`, `upstream`. */
  group?: string;
}

export interface FetchModelsResult {
  models: ModelInfo[];
  state: PublicState;
}

export interface TestChatResult {
  content: string;
  model?: string;
}
