import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');

if (!existsSync(tsc)) {
  throw new Error('TypeScript is not installed. Run: npm install');
}

rmSync(path.join(root, 'dist'), { recursive: true, force: true });
mkdirSync(path.join(root, 'dist', 'renderer'), { recursive: true });

for (const config of ['tsconfig.main.json', 'tsconfig.renderer.json']) {
  execFileSync(process.execPath, [tsc, '-p', config], {
    cwd: root,
    stdio: 'inherit',
  });
}

cpSync(
  path.join(root, 'src', 'renderer', 'index.html'),
  path.join(root, 'dist', 'renderer', 'index.html'),
);
cpSync(
  path.join(root, 'src', 'renderer', 'styles.css'),
  path.join(root, 'dist', 'renderer', 'styles.css'),
);
cpSync(
  path.join(root, 'src', 'renderer', 'icon.svg'),
  path.join(root, 'dist', 'renderer', 'icon.svg'),
);
