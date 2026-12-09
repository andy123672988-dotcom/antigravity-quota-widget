import fs from 'node:fs';
import path from 'node:path';

const VALID_POLL_MS = new Set([0, 60_000, 180_000, 300_000, 600_000]);
const VALID_LANGS = new Set(['auto', 'zh-CN', 'en']);
const VALID_THEMES = new Set(['auto', 'light', 'dark']);

export const DEFAULT_CONFIG = Object.freeze({
  pollIntervalMs: 180_000,
  language: 'auto',
  theme: 'auto',
});

export function normalizeConfig(raw = {}) {
  const poll = Number(raw?.pollIntervalMs);
  const pollIntervalMs = VALID_POLL_MS.has(poll) ? poll : DEFAULT_CONFIG.pollIntervalMs;
  const language = VALID_LANGS.has(raw?.language) ? raw.language : DEFAULT_CONFIG.language;
  const theme = VALID_THEMES.has(raw?.theme) ? raw.theme : DEFAULT_CONFIG.theme;
  return { pollIntervalMs, language, theme };
}

export function loadConfig(configPath) {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return normalizeConfig(raw);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(configPath, nextConfig) {
  const normalized = normalizeConfig(nextConfig);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(normalized, null, 2) + '\n', 'utf8');
  return normalized;
}
