import { spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const electronBinary = require('electron');

const build = spawnSync(process.execPath, [path.join(root, 'scripts', 'build.mjs')], {
  cwd: root,
  stdio: 'inherit',
});
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

const args = ['.'];
if (process.platform !== 'win32') {
  const sandboxHelper = path.join(path.dirname(electronBinary), 'chrome-sandbox');
  try {
    const stat = statSync(sandboxHelper);
    const properlyConfigured = stat.uid === 0 && (stat.mode & 0o4000) !== 0;
    if (!properlyConfigured) {
      console.warn(
        'OBridge: Electron sandbox helper is not owned by root with mode 4755, ' +
          'so this source run uses --no-sandbox. Fix it once with:\n' +
          '  sudo chown root:root node_modules/electron/dist/chrome-sandbox && ' +
          'sudo chmod 4755 node_modules/electron/dist/chrome-sandbox',
      );
      args.push('--no-sandbox');
    }
  } catch {
    // No helper file: let Electron/Chromium decide its default behaviour.
  }
}

args.push(...process.argv.slice(2));

const child = spawnSync(electronBinary, args, { cwd: root, stdio: 'inherit' });
process.exit(child.status ?? 1);
