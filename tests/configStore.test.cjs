const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { ConfigStore } = require('../dist/main/configStore.js');

test('collapsed model groups persist across store instances', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'open-bridge-config-'));
  const file = path.join(dir, 'config.json');
  try {
    const first = new ConfigStore(file, 'en');
    first.setModelGroupCollapsed('opencode', true);
    first.setModelGroupCollapsed('ollama', true);
    first.setModelGroupCollapsed('ollama', false);

    const second = new ConfigStore(file, 'en');
    assert.deepEqual(second.getConfig().collapsedGroups, ['opencode']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
