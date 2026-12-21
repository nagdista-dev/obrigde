import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { AppConfig, Language } from '../shared/types';

function isLanguage(value: unknown): value is Language {
  return value === 'ar' || value === 'en';
}

export class ConfigStore {
  private config: AppConfig;

  constructor(
    private readonly filePath: string,
    defaultLanguage: Language = 'ar',
  ) {
    this.config = this.load(defaultLanguage);
  }

  private load(defaultLanguage: Language): AppConfig {
    const fallback: AppConfig = {
      selectedModel: null,
      language: defaultLanguage,
      collapsedGroups: [],
    };

    if (!existsSync(this.filePath)) {
      return fallback;
    }

    try {
      // Legacy config files may still contain provider entries; they
      // are intentionally ignored now (upstream comes from env).
      const parsed = JSON.parse(readFileSync(this.filePath, 'utf8')) as Partial<AppConfig>;
      return {
        selectedModel:
          typeof parsed.selectedModel === 'string' && parsed.selectedModel.trim()
            ? parsed.selectedModel.trim()
            : null,
        language: isLanguage(parsed.language) ? parsed.language : defaultLanguage,
        collapsedGroups: Array.isArray(parsed.collapsedGroups)
          ? [...new Set(parsed.collapsedGroups.filter(
              (group): group is string => typeof group === 'string' && group.trim().length > 0,
            ))]
          : [],
      };
    } catch {
      return fallback;
    }
  }

  private save(): void {
    mkdirSync(path.dirname(this.filePath), { recursive: true, mode: 0o700 });
    const tempPath = `${this.filePath}.tmp`;
    writeFileSync(tempPath, `${JSON.stringify(this.config, null, 2)}\n`, { mode: 0o600 });
    renameSync(tempPath, this.filePath);
    try {
      chmodSync(this.filePath, 0o600);
    } catch {
      // Windows and some filesystems do not support POSIX modes.
    }
  }

  getConfig(): AppConfig {
    return structuredClone(this.config);
  }

  setLanguage(language: Language): AppConfig {
    if (!isLanguage(language)) throw new Error('Unsupported language.');
    this.config.language = language;
    this.save();
    return this.getConfig();
  }

  setSelectedModel(model: string | null): AppConfig {
    this.config.selectedModel = model && model.trim() ? model.trim() : null;
    this.save();
    return this.getConfig();
  }

  setModelGroupCollapsed(group: string, collapsed: boolean): AppConfig {
    const clean = group.trim();
    if (!clean) throw new Error('Model group is required.');
    const groups = new Set(this.config.collapsedGroups);
    if (collapsed) groups.add(clean);
    else groups.delete(clean);
    this.config.collapsedGroups = [...groups];
    this.save();
    return this.getConfig();
  }
}
