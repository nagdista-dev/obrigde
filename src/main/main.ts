import path from 'node:path';
import { app, BrowserWindow, ipcMain } from 'electron';
import {
  CHAT_COMPLETIONS_PATH,
  formatLocalBaseUrl,
  IPC_CHANNELS,
  LOCAL_HOST,
} from '../shared/constants';
import type {
  FetchModelsResult,
  Language,
  ProviderRecord,
  PublicState,
  TestChatResult,
} from '../shared/types';
import { ConfigStore } from './configStore';
import { createLocalServer } from './localServer';
import { listBridgeModels } from './modelCatalog';
import { flattenChatMessages, runOpencodeModel } from './opencodeClient';
import { providerErrorMessage } from './providerClient';

let mainWindow: BrowserWindow | null = null;
let store: ConfigStore;
let serverState: { running: boolean; error: string | null; port: number | null } = {
  running: false,
  error: null,
  port: null,
};
let localServer: ReturnType<typeof createLocalServer> | null = null;

const DEFAULT_UPSTREAM_BASE_URL = 'http://127.0.0.1:11434/v1';

function upstreamProvider(): ProviderRecord {
  const rawBaseUrl = (
    process.env.OBRIDGE_UPSTREAM_BASE_URL ??
    process.env.OPEN_BRIDGE_UPSTREAM_BASE_URL ??
    ''
  ).trim();
  let baseUrl = DEFAULT_UPSTREAM_BASE_URL;
  if (rawBaseUrl) {
    try {
      const url = new URL(rawBaseUrl);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        baseUrl = rawBaseUrl.replace(/\/+$/, '');
      }
    } catch {
      // Fall back to the default local upstream.
    }
  }
  return {
    id: 'upstream',
    name: 'Upstream',
    baseUrl,
    apiKey: (
      process.env.OBRIDGE_UPSTREAM_API_KEY ??
      process.env.OPEN_BRIDGE_UPSTREAM_API_KEY ??
      ''
    ).trim(),
  };
}

const UPSTREAM_PROVIDER: ProviderRecord = upstreamProvider();

function defaultLanguage(): Language {
  return app.getLocale().toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

function publicState(): PublicState {
  const config = store.getConfig();
  return {
    selectedModel: config.selectedModel,
    language: config.language,
    collapsedGroups: [...config.collapsedGroups],
    localBaseUrl: formatLocalBaseUrl(serverState.port),
    upstreamBaseUrl: UPSTREAM_PROVIDER.baseUrl,
    serverRunning: serverState.running,
    serverError: serverState.error,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handleErrors<T>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (...args: any[]) => Promise<T> | T,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): (_event: any, ...args: any[]) => Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return async (_event: any, ...args: any[]) => {
    try {
      return await handler(...args);
    } catch (error) {
      throw error instanceof Error ? error : new Error('Unknown error.');
    }
  };
}

async function ensureSelectedModel(): Promise<string> {
  const config = store.getConfig();
  if (config.selectedModel) return config.selectedModel;

  const models = await listBridgeModels(UPSTREAM_PROVIDER);
  const first = models[0]?.id;
  if (!first) throw new Error('No models are available from OpenCode or the upstream provider.');
  store.setSelectedModel(first);
  return first;
}

function registerIpc(): void {
  ipcMain.handle(IPC_CHANNELS.getState, handleErrors(() => publicState()));

  ipcMain.handle(
    IPC_CHANNELS.setLanguage,
    handleErrors((language?: unknown) => {
      if (language !== 'ar' && language !== 'en') throw new Error('Unsupported language.');
      store.setLanguage(language);
      return publicState();
    }),
  );

  ipcMain.handle(
    IPC_CHANNELS.setSelectedModel,
    handleErrors((model?: unknown) => {
      store.setSelectedModel(typeof model === 'string' ? model : null);
      return publicState();
    }),
  );

  ipcMain.handle(
    IPC_CHANNELS.setModelGroupCollapsed,
    handleErrors((group?: unknown, collapsed?: unknown) => {
      if (typeof group !== 'string' || !group.trim()) {
        throw new Error('Model group is required.');
      }
      store.setModelGroupCollapsed(group, collapsed === true);
      return publicState();
    }),
  );

  ipcMain.handle(
    IPC_CHANNELS.fetchModels,
    handleErrors(async (): Promise<FetchModelsResult> => {
      const models = await listBridgeModels(UPSTREAM_PROVIDER);
      const selectedModel = store.getConfig().selectedModel;
      if (models.length > 0 && !models.some((model) => model.id === selectedModel)) {
        store.setSelectedModel(models[0].id);
      }
      return { models, state: publicState() };
    }),
  );

  ipcMain.handle(
    IPC_CHANNELS.testChat,
    handleErrors(async (message?: unknown): Promise<TestChatResult> => {
      const prompt =
        typeof message === 'string' && message.trim()
          ? message.trim()
          : 'Hello! Please reply in one short sentence.';
      const model = await ensureSelectedModel();
      if (!serverState.port) {
        throw new Error('Local server is not running, so the test cannot use the endpoint.');
      }
      const response = await fetch(
        `http://${LOCAL_HOST}:${serverState.port}${CHAT_COMPLETIONS_PATH}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer obrigde-local',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            model,
            stream: false,
            messages: [{ role: 'user', content: prompt }],
          }),
          signal: AbortSignal.timeout(120_000),
        },
      );

      const bodyText = await response.text();
      if (!response.ok) {
        throw new Error(providerErrorMessage(bodyText, response.status));
      }

      let parsed: {
        model?: unknown;
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      try {
        parsed = JSON.parse(bodyText) as typeof parsed;
      } catch {
        throw new Error('Provider response was not valid JSON.');
      }

      const rawContent = parsed.choices?.[0]?.message?.content;
      let content = '';
      if (typeof rawContent === 'string') {
        content = rawContent;
      } else if (Array.isArray(rawContent)) {
        content = rawContent
          .map((part) => {
            if (part && typeof part === 'object') {
              const text = (part as { text?: unknown }).text;
              return typeof text === 'string' ? text : '';
            }
            return '';
          })
          .join('');
      }

      return {
        content: content.trim() || bodyText,
        model: typeof parsed.model === 'string' ? parsed.model : model,
      };
    }),
  );
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 820,
    minWidth: 720,
    minHeight: 560,
    title: 'OBridge',
    icon: path.join(
      __dirname,
      process.platform === 'win32' ? '../../assets/icon.ico' : '../../assets/icon.png',
    ),
    autoHideMenuBar: true,
    backgroundColor: '#f7f7f5',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  void app.whenReady().then(async () => {
    store = new ConfigStore(path.join(app.getPath('userData'), 'config.json'), defaultLanguage());
    registerIpc();

    localServer = createLocalServer({
      getActiveProvider: () => UPSTREAM_PROVIDER,
      listModels: () => listBridgeModels(UPSTREAM_PROVIDER),
      runOpencodeChat: async ({ model, messages }) => {
        const result = await runOpencodeModel({
          model,
          prompt: flattenChatMessages(messages),
          cwd: path.join(app.getPath('userData'), 'opencode-workspace'),
        });
        return result.text;
      },
    });

    try {
      await localServer.start();
      const address = localServer.server.address();
      const port = address && typeof address === 'object' ? address.port : null;
      serverState = { running: true, error: null, port };
    } catch (error) {
      serverState = {
        running: false,
        port: null,
        error:
          error instanceof Error
            ? `${error.message} (${formatLocalBaseUrl(null)})`
            : `Could not start the local endpoint (${formatLocalBaseUrl(null)}).`,
      };
      console.error('Could not start local server:', error);
    }

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('before-quit', () => {
    void localServer?.stop();
  });
}
