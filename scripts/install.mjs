#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '..');
const DEST_ROOT = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'antigravity-quota-widget');

const FILES_TO_COPY = [
  'plugin.json',
  'widget.js',
  path.join('assets', 'logo.svg'),
  path.join('sidecars', 'daemon', 'sidecar.json'),
  path.join('sidecars', 'daemon', 'main.mjs'),
  path.join('sidecars', 'daemon', 'config-store.mjs'),
  path.join('sidecars', 'daemon', 'quota-client.mjs'),
  path.join('sidecars', 'daemon', 'cdp-client.mjs'),
];

if (process.argv.includes('--remove')) {
  fs.rmSync(DEST_ROOT, { recursive: true, force: true });
  console.log(`Removed plugin from ${DEST_ROOT}`);
  process.exit(0);
}

for (const rel of FILES_TO_COPY) {
  const src = path.join(SRC_ROOT, rel);
  const dst = path.join(DEST_ROOT, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

console.log(`Installed antigravity-quota-widget to ${DEST_ROOT}`);
console.log('Restart Antigravity (or run `agy plugin enable antigravity-quota-widget`) to activate.');
