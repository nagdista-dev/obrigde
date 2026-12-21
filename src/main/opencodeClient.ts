import { execFile } from 'node:child_process';
import { accessSync, constants as fsConstants, mkdirSync, readdirSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function isExecutable(filePath: string): boolean {
  try {
    accessSync(filePath, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Candidate OpenCode CLI binaries, most specific first. Note that on
 * some machines `opencode` in PATH is a desktop app rather than the
 * CLI, so candidates are probed with `models` before being trusted
 * (see listOpencodeModels).
 */
export function findOpencodeCliCandidates(platform: NodeJS.Platform = process.platform): string[] {
  const override = process.env.OPENCODE_CLI_PATH?.trim();
  if (override) return [override];

  const home = os.homedir();
  const candidates: string[] = [];
  const add = (candidate: string) => {
    if (candidate && !candidates.includes(candidate)) candidates.push(candidate);
  };
  const isWindows = platform === 'win32';

  const runeCliBase = path.join(home, '.local', 'share', 'rune-opencode.stable', 'cli');
  try {
    readdirSync(runeCliBase)
      .map((name) => path.join(runeCliBase, name, isWindows ? 'opencode-cli.exe' : 'opencode-cli'))
      .filter((candidate) => isExecutable(candidate))
      .sort((a, b) => {
        try {
          return statSync(path.dirname(b)).mtimeMs - statSync(path.dirname(a)).mtimeMs;
        } catch {
          return 0;
        }
      })
      .forEach(add);
  } catch {
    // No Rune CLI directory; try the other common locations below.
  }

  if (isWindows) {
    // Official CLI installs put a real .exe under ~/.opencode/bin.
    // npm .cmd/.bat shims are skipped on purpose: Node's execFile
    // refuses to spawn them directly.
    const localAppData = process.env.LOCALAPPDATA?.trim();
    const knownLocations = [
      path.join(home, '.opencode', 'bin', 'opencode.exe'),
      path.join(home, '.opencode', 'bin', 'opencode-cli.exe'),
      ...(localAppData
        ? [
            path.join(localAppData, 'Programs', 'opencode', 'opencode.exe'),
            path.join(localAppData, 'Programs', 'opencode-cli', 'opencode-cli.exe'),
          ]
        : []),
    ];
    knownLocations.forEach((candidate) => {
      if (isExecutable(candidate)) add(candidate);
    });
  } else {
    [
      path.join(home, '.opencode', 'bin', 'opencode'),
      '/usr/local/bin/opencode-cli',
      '/usr/local/bin/opencode',
      '/usr/bin/opencode-cli',
    ].forEach((candidate) => {
      if (isExecutable(candidate)) add(candidate);
    });
  }

  const pathNames = isWindows
    ? ['opencode.exe', 'opencode-cli.exe']
    : ['opencode-cli', 'opencode'];
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    if (!dir) continue;
    for (const name of pathNames) {
      const candidate = path.join(dir, name);
      if (isExecutable(candidate)) add(candidate);
    }
  }

  if (candidates.length === 0) candidates.push(isWindows ? 'opencode.exe' : 'opencode-cli');
  return candidates;
}

export function findOpencodeCli(): string | null {
  return findOpencodeCliCandidates()[0] ?? null;
}

interface ExecResult {
  stdout: string;
  stderr: string;
}

function execFileText(
  binary: string,
  args: string[],
  options: { cwd?: string; timeoutMs: number },
): Promise<ExecResult> {
  return new Promise((resolve, reject) => {
    execFile(
      binary,
      args,
      {
        cwd: options.cwd,
        timeout: options.timeoutMs,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (error) {
          (error as NodeJS.ErrnoException & { stdout?: string; stderr?: string }).stdout =
            String(stdout ?? '');
          (error as NodeJS.ErrnoException & { stdout?: string; stderr?: string }).stderr =
            String(stderr ?? '');
          reject(error);
          return;
        }
        resolve({ stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
      },
    );
  });
}

let cachedWorkingCli: string | null | undefined;

function parseModelLines(stdout: string): string[] {
  return stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[^\s/]+\/[^\s]+$/.test(line));
}

/** Model slugs exactly as OpenCode lists them, e.g. `opencode/big-pickle`. */
export async function listOpencodeModels(): Promise<string[]> {
  if (cachedWorkingCli) {
    try {
      const { stdout } = await execFileText(cachedWorkingCli, ['models'], {
        timeoutMs: 15_000,
      });
      const models = parseModelLines(stdout);
      if (models.length > 0) return models;
    } catch {
      cachedWorkingCli = undefined;
    }
  }

  for (const candidate of findOpencodeCliCandidates()) {
    try {
      const { stdout } = await execFileText(candidate, ['models'], { timeoutMs: 15_000 });
      const models = parseModelLines(stdout);
      if (models.length > 0) {
        cachedWorkingCli = candidate;
        return models;
      }
    } catch {
      // Not a working CLI binary; try the next candidate.
    }
  }
  return [];
}

async function resolveOpencodeCli(): Promise<string | null> {
  if (cachedWorkingCli !== undefined) return cachedWorkingCli;
  const models = await listOpencodeModels();
  if (models.length > 0) return cachedWorkingCli ?? null;
  if (cachedWorkingCli === undefined) {
    cachedWorkingCli = findOpencodeCliCandidates()[0] ?? null;
  }
  return cachedWorkingCli;
}

export function flattenChatMessages(messages: unknown): string {
  if (!Array.isArray(messages)) return '';
  const parts: Array<{ role: string; text: string }> = [];
  for (const message of messages) {
    if (!message || typeof message !== 'object') continue;
    const role = typeof (message as { role?: unknown }).role === 'string'
      ? (message as { role: string }).role
      : 'user';
    const content = (message as { content?: unknown }).content;
    let text = '';
    if (typeof content === 'string') {
      text = content;
    } else if (Array.isArray(content)) {
      text = content
        .map((part) => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
            return (part as { text: string }).text;
          }
          return '';
        })
        .join('');
    }
    if (text.trim()) parts.push({ role, text: text.trim() });
  }
  if (parts.length === 1 && parts[0].role === 'user') return parts[0].text;
  return parts.map((part) => `${part.role}: ${part.text}`).join('\n\n');
}

export interface RunOpencodeResult {
  text: string;
}

/**
 * Run one prompt through the OpenCode CLI (`opencode run`) and return
 * the assistant text. This is how models that only exist inside
 * OpenCode (its free/Zen models) can be used through the bridge.
 */
export async function runOpencodeModel(options: {
  model: string;
  prompt: string;
  cwd?: string;
  timeoutMs?: number;
}): Promise<RunOpencodeResult> {
  const binary = await resolveOpencodeCli();
  if (!binary) {
    throw new Error('OpenCode CLI was not found on this machine.');
  }
  const cwd = options.cwd ?? path.join(os.tmpdir(), 'obrigde-opencode');
  mkdirSync(cwd, { recursive: true });

  let stdout = '';
  try {
    const result = await execFileText(
      binary,
      [
        'run',
        '--model',
        options.model,
        '--format',
        'json',
        '--archived',
        '--title',
        'OBridge',
        options.prompt,
      ],
      { cwd, timeoutMs: options.timeoutMs ?? 300_000 },
    );
    stdout = result.stdout;
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
    const detail = (err.stderr || err.stdout || err.message || 'OpenCode run failed.')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 400);
    throw new Error(detail || 'OpenCode run failed.');
  }

  const texts: string[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const event = JSON.parse(trimmed) as {
        type?: unknown;
        part?: { type?: unknown; text?: unknown };
        text?: unknown;
      };
      const partText =
        event.part && typeof event.part.text === 'string' ? event.part.text : undefined;
      if (event.type === 'text' && partText) {
        texts.push(partText);
      } else if (typeof event.text === 'string' && event.type === 'text') {
        texts.push(event.text);
      }
    } catch {
      // Ignore non-JSON lines from the CLI.
    }
  }

  const text = texts.join('').trim();
  if (!text) {
    throw new Error('OpenCode returned no text for this model.');
  }
  return { text };
}
