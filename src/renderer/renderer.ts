import type {
  FetchModelsResult,
  Language,
  ModelInfo,
  PublicState,
  TestChatResult,
} from '../shared/types';

interface OBridgeApi {
  getState: () => Promise<PublicState>;
  setLanguage: (language: Language) => Promise<PublicState>;
  setSelectedModel: (model: string | null) => Promise<PublicState>;
  setModelGroupCollapsed: (group: string, collapsed: boolean) => Promise<PublicState>;
  fetchModels: () => Promise<FetchModelsResult>;
  testChat: (message: string) => Promise<TestChatResult>;
}

declare global {
  interface Window {
    obrigde: OBridgeApi;
  }
}

type TranslationKey =
  | 'subtitle'
  | 'endpointTitle'
  | 'endpointHelp'
  | 'copy'
  | 'copied'
  | 'serverRunning'
  | 'serverStopped'
  | 'modelsTitle'
  | 'modelsHelp'
  | 'upstream'
  | 'fetchModels'
  | 'selectedModel'
  | 'noModels'
  | 'modelsLoaded'
  | 'copyModel'
  | 'modelCopied'
  | 'keyTitle'
  | 'localKeyHelp'
  | 'copyKey'
  | 'localKeyCopied'
  | 'testTitle'
  | 'testHelp'
  | 'testMessage'
  | 'testPlaceholder'
  | 'sendTest'
  | 'reply'
  | 'working';

const translations: Record<Language, Record<TranslationKey, string>> = {
  ar: {
    subtitle: 'وصّل أي برنامج بالذكاء الاصطناعي عن طريق مزود مجاني متوافق مع OpenAI API من خلال عنوان محلي واحد.',
    endpointTitle: 'العنوان المحلي لبرنامجك',
    endpointHelp: 'حط العنوان ده كـ Base URL في برنامجك.',
    copy: 'نسخ العنوان',
    copied: 'تم نسخ العنوان المحلي.',
    serverRunning: 'الخادم المحلي شغال',
    serverStopped: 'الخادم المحلي متوقف',
    modelsTitle: 'المودلز المجانية',
    modelsHelp: 'بتظهر تلقائيًا — اختار أي اسم أو انسخه.',
    upstream: 'المصدر',
    fetchModels: 'تحديث المودلز',
    selectedModel: 'المودل المختار',
    noModels: 'لسه مفيش قايمة مودلز معروضة.',
    modelsLoaded: 'تم تحميل {count} مودل.',
    copyModel: 'نسخ الاسم',
    modelCopied: 'تم نسخ اسم المودل.',
    keyTitle: 'المفتاح',
    localKeyHelp: 'لو برنامجك طلب API key، حط ده — التطبيق بيستبدله بمفتاح المصدر الحقيقي قبل الإرسال.',
    copyKey: 'نسخ المفتاح',
    localKeyCopied: 'تم نسخ المفتاح المحلي.',
    testTitle: 'تجربة إرسال',
    testHelp: 'ده بيبعت طلب حقيقي عن طريق العنوان المحلي لنفس المصدر والمودل المختار.',
    testMessage: 'رسالتك التجريبية',
    testPlaceholder: 'اكتب سؤال قصير هنا…',
    sendTest: 'إرسال التجربة',
    reply: 'الرد',
    working: 'شغال…',
  },
  en: {
    subtitle: 'Connect any app to a free OpenAI-compatible provider through one local address.',
    endpointTitle: 'Local endpoint for your app',
    endpointHelp: 'Paste this address as the Base URL in your app.',
    copy: 'Copy address',
    copied: 'Local endpoint copied.',
    serverRunning: 'Local server is running',
    serverStopped: 'Local server is stopped',
    modelsTitle: 'Free models',
    modelsHelp: 'Loaded automatically — select or copy any name.',
    upstream: 'Source',
    fetchModels: 'Refresh models',
    selectedModel: 'Selected model',
    noModels: 'No models loaded yet.',
    modelsLoaded: 'Loaded {count} models.',
    copyModel: 'Copy name',
    modelCopied: 'Model name copied.',
    keyTitle: 'API key',
    localKeyHelp: 'If your app asks for an API key, use this one — the app replaces it with the upstream’s real key before sending.',
    copyKey: 'Copy key',
    localKeyCopied: 'Local key copied.',
    testTitle: 'Send a test request',
    testHelp: 'This sends a real request through the local endpoint to the same source and selected model.',
    testMessage: 'Your test message',
    testPlaceholder: 'Write a short prompt here…',
    sendTest: 'Send test',
    reply: 'Reply',
    working: 'Working…',
  },
};

const api = window.obrigde;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element: ${id}`);
  return found as T;
}

const languageSelect = element<HTMLSelectElement>('languageSelect');
const statusText = element('appStatus');
const errorBox = element('errorBox');
const endpointValue = element('endpointValue');
const serverDot = element('serverDot');
const serverStatus = element('serverStatus');
const upstreamValue = element('upstreamValue');
const fetchModelsBtn = element<HTMLButtonElement>('fetchModelsBtn');
const selectedModelValue = element('selectedModelValue');
const modelsList = element<HTMLDivElement>('modelsList');
const modelsEmpty = element('modelsEmpty');
const testMessageInput = element<HTMLTextAreaElement>('testMessage');
const sendTestBtn = element<HTMLButtonElement>('sendTestBtn');
const testResponseWrap = element('testResponseWrap');
const testResponse = element('testResponse');

let state: PublicState | null = null;
let models: ModelInfo[] = [];

function t(key: TranslationKey): string {
  const language = state?.language ?? languageSelect.value;
  return translations[language === 'en' ? 'en' : 'ar'][key];
}

function restartAnimation(elementToAnimate: HTMLElement, className: string): void {
  elementToAnimate.classList.remove(className);
  void elementToAnimate.offsetWidth;
  elementToAnimate.classList.add(className);
}

function flashCopied(button: HTMLButtonElement): void {
  const original = button.textContent ?? '';
  button.textContent = '✓';
  restartAnimation(button, 'is-copied');
  window.setTimeout(() => {
    button.textContent = original;
    button.classList.remove('is-copied');
  }, 1200);
}

function setStatus(message: string): void {
  statusText.textContent = message;
  errorBox.hidden = true;
  errorBox.textContent = '';
  if (message) restartAnimation(statusText, 'is-entering');
}

function showError(error: unknown): void {
  statusText.textContent = '';
  errorBox.hidden = false;
  errorBox.textContent = error instanceof Error ? error.message : String(error);
  restartAnimation(errorBox, 'is-entering');
}

function applyLanguage(): void {
  const language = (state?.language ?? 'ar') as Language;
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  languageSelect.value = language;

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    if (node.classList.contains('is-copied')) return;
    const key = node.getAttribute('data-i18n') as TranslationKey | null;
    if (key && translations[language][key]) {
      node.textContent = translations[language][key];
    }
  });

  testMessageInput.placeholder = translations[language].testPlaceholder;
}

function makeButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `button ${className}`;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

async function runAction(
  button: HTMLButtonElement | null,
  action: () => Promise<void>,
): Promise<void> {
  const previousContent = button?.innerHTML ?? '';
  if (button) {
    button.disabled = true;
    button.innerHTML = '';
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    spinner.setAttribute('aria-hidden', 'true');
    button.append(spinner, document.createTextNode(t('working')));
  }
  setStatus(t('working'));
  try {
    await action();
  } catch (error) {
    showError(error);
  } finally {
    if (button) {
      button.disabled = false;
      button.innerHTML = previousContent;
    }
    if (state) applyLanguage();
  }
}

function showModelsSkeleton(): void {
  modelsList.replaceChildren();
  modelsEmpty.hidden = false;
  modelsEmpty.textContent = '';
  modelsList.setAttribute('aria-busy', 'true');
  const skeleton = document.createElement('div');
  skeleton.className = 'model-skeleton';
  skeleton.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 3; i += 1) {
    const row = document.createElement('div');
    row.className = 'skeleton-row';
    skeleton.append(row);
  }
  modelsList.append(skeleton);
}

async function loadModels(button: HTMLButtonElement | null = fetchModelsBtn): Promise<void> {
  await runAction(button, async () => {
    showModelsSkeleton();
    const result = await api.fetchModels();
    state = result.state;
    models = result.models;
    render();
    setStatus(t('modelsLoaded').replace('{count}', String(models.length)));
  });
}

function groupLabel(group: string): string {
  if (group === 'opencode') return 'OpenCode';
  if (group === 'ollama') return 'Ollama';
  if (group === 'upstream') return t('upstream');
  return group;
}

function renderModels(): void {
  if (!state) return;
  const currentState = state;
  selectedModelValue.textContent = currentState.selectedModel ?? '—';
  modelsList.replaceChildren();
  modelsList.removeAttribute('aria-busy');
  modelsEmpty.hidden = models.length > 0;
  modelsEmpty.textContent = t('noModels');

  const groups = new Map<string, ModelInfo[]>();
  models.forEach((model) => {
    const group = model.group ?? model.id.split('/')[0] ?? 'upstream';
    const existing = groups.get(group);
    if (existing) existing.push(model);
    else groups.set(group, [model]);
  });

  const collapsedGroups = new Set(currentState.collapsedGroups ?? []);

  groups.forEach((groupModels, group) => {
    const section = document.createElement('section');
    section.className = 'model-group';

    const isCollapsed = collapsedGroups.has(group);
    const safeGroupId = group.replace(/[^a-zA-Z0-9_-]/g, '-');
    const listId = `model-group-list-${safeGroupId}`;

    const heading = document.createElement('h3');
    heading.className = 'model-group-title';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'model-group-toggle';
    toggle.id = `model-group-toggle-${safeGroupId}`;
    toggle.setAttribute('aria-expanded', String(!isCollapsed));
    toggle.setAttribute('aria-controls', listId);

    const chevron = document.createElement('span');
    chevron.className = `model-group-chevron${isCollapsed ? ' collapsed' : ''}`;
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = '▾';

    const label = document.createElement('span');
    label.textContent = groupLabel(group);

    const count = document.createElement('span');
    count.className = 'muted';
    count.textContent = `(${groupModels.length})`;

    toggle.append(chevron, label, ' ', count);
    toggle.addEventListener('click', () => {
      void runAction(null, async () => {
        state = await api.setModelGroupCollapsed(group, !isCollapsed);
        render();
        setStatus('');
      });
    });
    heading.append(toggle);
    section.append(heading);

    const collapsible = document.createElement('div');
    collapsible.className = `model-group-collapsible${isCollapsed ? ' collapsed' : ''}`;
    collapsible.id = listId;

    const list = document.createElement('ul');
    list.className = 'model-list';

    groupModels.forEach((model) => {
      const item = document.createElement('li');
      item.className = `model-item${model.id === currentState.selectedModel ? ' selected' : ''}`;

      const selectButton = document.createElement('button');
      selectButton.type = 'button';
      selectButton.className = 'model-select';
      const code = document.createElement('code');
      code.dir = 'ltr';
      code.textContent = model.id;
      selectButton.append(code);
      selectButton.addEventListener('click', () => {
        void runAction(null, async () => {
          state = await api.setSelectedModel(model.id);
          render();
        });
      });

      const copyButton = makeButton(t('copyModel'), 'secondary', () => {
        void runAction(null, async () => {
          await navigator.clipboard.writeText(model.id);
          flashCopied(copyButton);
          setStatus(t('modelCopied'));
        });
      });

      item.append(selectButton, copyButton);
      list.append(item);
    });

    collapsible.append(list);
    section.append(collapsible);
    modelsList.append(section);
  });
}

function render(): void {
  if (!state) return;
  applyLanguage();
  endpointValue.textContent = state.localBaseUrl;
  upstreamValue.textContent = state.upstreamBaseUrl;
  serverDot.classList.toggle('running', state.serverRunning);
  serverStatus.textContent = state.serverRunning
    ? t('serverRunning')
    : `${t('serverStopped')}${state.serverError ? `: ${state.serverError}` : ''}`;
  renderModels();
}

languageSelect.addEventListener('change', () => {
  const language = languageSelect.value === 'en' ? 'en' : 'ar';
  void runAction(null, async () => {
    state = await api.setLanguage(language);
    render();
  });
});

const copyEndpointBtn = element<HTMLButtonElement>('copyEndpointBtn');
copyEndpointBtn.addEventListener('click', () => {
  void runAction(null, async () => {
    const value = state?.localBaseUrl ?? endpointValue.textContent ?? '';
    await navigator.clipboard.writeText(value);
    flashCopied(copyEndpointBtn);
    setStatus(t('copied'));
  });
});

const copyLocalKeyBtn = element<HTMLButtonElement>('copyLocalKeyBtn');
copyLocalKeyBtn.addEventListener('click', () => {
  void runAction(null, async () => {
    await navigator.clipboard.writeText('obrigde-local');
    flashCopied(copyLocalKeyBtn);
    setStatus(t('localKeyCopied'));
  });
});

fetchModelsBtn.addEventListener('click', () => {
  void loadModels(fetchModelsBtn);
});

sendTestBtn.addEventListener('click', () => {
  void runAction(sendTestBtn, async () => {
    const result = await api.testChat(testMessageInput.value);
    testResponse.textContent = result.content;
    testResponseWrap.hidden = false;
    restartAnimation(testResponseWrap, 'response-enter');
    if (result.model && state) {
      state = { ...state, selectedModel: result.model };
      renderModels();
    }
    setStatus('');
    testResponseWrap.hidden = false;
  });
});

void (async () => {
  try {
    state = await api.getState();
    render();
    void loadModels(fetchModelsBtn);
  } catch (error) {
    showError(error);
  }
})();
