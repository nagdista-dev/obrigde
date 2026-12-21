import { contextBridge, ipcRenderer } from 'electron';

// Keep this preload self-contained: sandboxed preload scripts cannot
// require local modules, so channel names are repeated here instead
// of imported from shared code. Keep them in sync with
// src/shared/constants.ts.
const IPC_CHANNELS = {
  getState: 'app:get-state',
  setLanguage: 'app:set-language',
  setSelectedModel: 'app:set-selected-model',
  setModelGroupCollapsed: 'app:set-model-group-collapsed',
  fetchModels: 'app:fetch-models',
  testChat: 'app:test-chat',
} as const;

contextBridge.exposeInMainWorld('openBridge', {
  getState: () => ipcRenderer.invoke(IPC_CHANNELS.getState),
  setLanguage: (language: string) => ipcRenderer.invoke(IPC_CHANNELS.setLanguage, language),
  setSelectedModel: (model: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.setSelectedModel, model),
  setModelGroupCollapsed: (group: string, collapsed: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.setModelGroupCollapsed, group, collapsed),
  fetchModels: () => ipcRenderer.invoke(IPC_CHANNELS.fetchModels),
  testChat: (message: string) => ipcRenderer.invoke(IPC_CHANNELS.testChat, message),
});
