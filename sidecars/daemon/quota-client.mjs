import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Resolve the agy CLI binary path on the current platform.
 */
export function resolveAgyBinary() {
  if (process.env.AGY_BIN && fs.existsSync(process.env.AGY_BIN)) {
    return process.env.AGY_BIN;
  }
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const winAppsAgy = path.join(localAppData, 'Microsoft', 'WindowsApps', 'agy.exe');
    if (fs.existsSync(winAppsAgy)) return winAppsAgy;
  }
  return 'agy';
}

function classifyGroup(name) {
  const s = String(name || '').toLowerCase();
  if (/claude|gpt|openai|anthropic/.test(s)) return { id: 'claude', shortName: 'Claude / GPT' };
  if (/argon/.test(s)) return { id: 'argon', shortName: 'Gemini (Argon)' };
  if (/gemini/.test(s)) return { id: 'gemini', shortName: 'Gemini' };
  return { id: s.replace(/[^a-z0-9]+/g, '-') || 'pool', shortName: String(name || 'Quota') };
}

function normalizeWindowKey(rawWindow, id) {
  const s = String(rawWindow || id || '').toLowerCase();
  if (/week|7d|7_days|1w/.test(s)) return 'weekly';
  if (/5h|5hr|five/.test(s)) return '5h';
  return null;
}

/**
 * Parse stdout from `agy usage --json` into a normalized quota snapshot.
 */
export function parseAgyUsageOutput(rawText) {
  const text = String(rawText || '').trim();
  if (!text) throw new Error('Empty agy usage output');
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let parsed = null;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (lines[i].startsWith('{')) {
      try {
        parsed = JSON.parse(lines[i]);
        break;
      } catch {}
    }
  }
  if (!parsed) parsed = JSON.parse(text);

  const rawGroups = parsed?.command?.data?.groups || parsed?.quota_summary?.groups || parsed?.groups;
  if (!Array.isArray(rawGroups)) {
    throw new Error('Missing groups in agy usage JSON');
  }

  const groups = rawGroups.map((g) => {
    const { id, shortName } = classifyGroup(g?.name);
    const windows = {};
    for (const b of Array.isArray(g?.buckets) ? g.buckets : []) {
      const winKey = normalizeWindowKey(b?.window, b?.id);
      if (!winKey) continue;
      const frac = Number(b?.remaining_fraction ?? b?.remainingFraction);
      if (!Number.isFinite(frac)) continue;
      const clamped = Math.max(0, Math.min(1, frac));
      windows[winKey] = {
        id: String(b?.id || `${id}-${winKey}`),
        remainingFraction: clamped,
        pct: Math.round(clamped * 100),
        resetTime: typeof b?.reset_time === 'string' ? b.reset_time : null,
      };
    }
    return {
      id,
      name: shortName,
      rawName: String(g?.name || shortName),
      windows,
    };
  }).filter((g) => g.windows['5h'] || g.windows.weekly);

  return {
    ok: true,
    updatedAt: new Date().toISOString(),
    groups,
    error: null,
  };
}

export class QuotaClient {
  constructor({ agyBin = null, timeoutMs = 30000 } = {}) {
    this.agyBin = agyBin || resolveAgyBinary();
    this.timeoutMs = timeoutMs;
    this.lastSnapshot = null;
    this._inFlight = null;
  }

  async fetch({ force = false } = {}) {
    if (this._inFlight) return this._inFlight;
    if (!force && this.lastSnapshot && Date.now() - Date.parse(this.lastSnapshot.updatedAt) < 15000) {
      return this.lastSnapshot;
    }

    this._inFlight = new Promise((resolve) => {
      execFile(
        this.agyBin,
        ['usage', '--json'],
        { timeout: this.timeoutMs, windowsHide: true, maxBuffer: 1024 * 1024 },
        (err, stdout, stderr) => {
          if (err) {
            const msg = String(stderr || err.message || err).trim().slice(0, 240);
            const fallback = this.lastSnapshot
              ? { ...this.lastSnapshot, error: msg, stale: true }
              : { ok: false, updatedAt: new Date().toISOString(), groups: [], error: msg };
            resolve(fallback);
            return;
          }
          try {
            const snap = parseAgyUsageOutput(stdout);
            this.lastSnapshot = snap;
            resolve(snap);
          } catch (parseErr) {
            const msg = String(parseErr.message || parseErr).slice(0, 240);
            const fallback = this.lastSnapshot
              ? { ...this.lastSnapshot, error: msg, stale: true }
              : { ok: false, updatedAt: new Date().toISOString(), groups: [], error: msg };
            resolve(fallback);
          }
        }
      );
    }).finally(() => {
      this._inFlight = null;
    });

    return this._inFlight;
  }
}
