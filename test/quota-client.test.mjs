import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseAgyUsageOutput } from '../sidecars/daemon/quota-client.mjs';
import { isEligibleTarget } from '../sidecars/daemon/cdp-client.mjs';
import { normalizeConfig, saveConfig, loadConfig, DEFAULT_CONFIG } from '../sidecars/daemon/config-store.mjs';

test('parseAgyUsageOutput parses command.data.groups with weekly and 5h buckets', () => {
  const sample = JSON.stringify({
    conversation_id: '',
    status: 'SUCCESS',
    command: {
      name: 'usage',
      data: {
        groups: [
          {
            name: 'Gemini Models',
            buckets: [
              { id: 'gemini-weekly', window: 'weekly', remaining_fraction: 0.6857, reset_time: '2026-12-14T01:23:00Z' },
              { id: 'gemini-5h', window: '5h', remaining_fraction: 0.8356, reset_time: '2026-12-09T13:30:05Z' },
            ],
          },
          {
            name: 'Claude and GPT models',
            buckets: [
              { id: '3p-weekly', window: 'weekly', remaining_fraction: 1 },
              { id: '3p-5h', window: '5h', remaining_fraction: 1 },
            ],
          },
        ],
      },
    },
  });

  const res = parseAgyUsageOutput(sample);
  assert.equal(res.ok, true);
  assert.equal(res.groups.length, 2);
  assert.equal(res.groups[0].id, 'gemini');
  assert.equal(res.groups[0].windows.weekly.pct, 69);
  assert.equal(res.groups[0].windows['5h'].pct, 84);
  assert.equal(res.groups[1].id, 'claude');
  assert.equal(res.groups[1].windows.weekly.pct, 100);
});

test('parseAgyUsageOutput throws on empty or missing groups', () => {
  assert.throws(() => parseAgyUsageOutput(''));
  assert.throws(() => parseAgyUsageOutput('{}'));
});

test('isEligibleTarget filters out devtools and plugin frames', () => {
  assert.equal(isEligibleTarget({ type: 'page', url: 'vscode-file://vscode-app/index.html', webSocketDebuggerUrl: 'ws://127.0.0.1/1' }), true);
  assert.equal(isEligibleTarget({ type: 'page', url: 'devtools://devtools/bundled/inspector.html', webSocketDebuggerUrl: 'ws://127.0.0.1/2' }), false);
  assert.equal(isEligibleTarget({ type: 'page', url: 'plugin://swarm/index.html', webSocketDebuggerUrl: 'ws://127.0.0.1/3' }), false);
  assert.equal(isEligibleTarget({ type: 'page', url: 'data:text/html,hi', webSocketDebuggerUrl: 'ws://127.0.0.1/4' }), false);
});

test('config-store normalizes, saves, and loads settings safely', () => {
  assert.deepEqual(normalizeConfig({ pollIntervalMs: 999, language: 'fr', theme: 'nope' }), DEFAULT_CONFIG);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aqw-cfg-'));
  const cfgPath = path.join(tmpDir, 'config.json');
  saveConfig(cfgPath, { pollIntervalMs: 60000, language: 'en', theme: 'dark' });
  assert.deepEqual(loadConfig(cfgPath), { pollIntervalMs: 60000, language: 'en', theme: 'dark' });
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
