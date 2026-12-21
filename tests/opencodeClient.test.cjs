const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { findOpencodeCliCandidates } = require('../dist/main/opencodeClient.js');

function writeExecutable(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, '#!/bin/sh\nexit 0\n');
  fs.chmodSync(filePath, 0o755);
}

test('windows candidates prefer .exe binaries and skip .cmd shims', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'obrigde-cli-home-'));
  const saved = {
    HOME: process.env.HOME,
    USERPROFILE: process.env.USERPROFILE,
    PATH: process.env.PATH,
    LOCALAPPDATA: process.env.LOCALAPPDATA,
    OPENCODE_CLI_PATH: process.env.OPENCODE_CLI_PATH,
  };
  try {
    const homeExe = path.join(root, '.opencode', 'bin', 'opencode.exe');
    const pathExe = path.join(root, 'pathbin', 'opencode.exe');
    writeExecutable(homeExe);
    writeExecutable(pathExe);
    writeExecutable(path.join(root, 'pathbin', 'opencode.cmd'));
    writeExecutable(path.join(root, '.opencode', 'bin', 'opencode.cmd'));

    process.env.HOME = root;
    process.env.USERPROFILE = root;
    process.env.PATH = path.join(root, 'pathbin');
    delete process.env.LOCALAPPDATA;
    delete process.env.OPENCODE_CLI_PATH;

    const candidates = findOpencodeCliCandidates('win32');
    assert.ok(candidates.includes(homeExe), candidates.join(', '));
    assert.ok(candidates.includes(pathExe), candidates.join(', '));
    assert.ok(
      candidates.every((candidate) => !candidate.endsWith('.cmd')),
      candidates.join(', '),
    );
    assert.equal(candidates[0], homeExe);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    fs.rmSync(root, { recursive: true, force: true });
  }
});
