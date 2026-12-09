#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { QuotaClient } from './quota-client.mjs';
import { discoverActivePort, listCdpPages, isEligibleTarget, CdpPageSession } from './cdp-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..', '..');
const WIDGET_JS_PATH = path.join(PLUGIN_ROOT, 'widget.js');
const PID_FILE = path.join(PLUGIN_ROOT, 'daemon.pid');
const LOG_FILE = path.join(PLUGIN_ROOT, 'daemon.log');

const POLL_MS = 180_000; // 3 minutes
const ATTACH_MS = 4_000;
const BINDING_NAME = '__agQuotaWidgetRpc';

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    fs.appendFileSync(LOG_FILE, line, 'utf8');
  } catch {}
}

function acquirePidLock() {
  try {
    const oldPid = Number(fs.readFileSync(PID_FILE, 'utf8').trim());
    if (Number.isInteger(oldPid) && oldPid > 0 && oldPid !== process.pid) {
      try {
        process.kill(oldPid, 0);
        // Existing daemon is still alive; replace it cleanly
        process.kill(oldPid, 'SIGTERM');
      } catch {}
    }
  } catch {}
  try {
    fs.writeFileSync(PID_FILE, String(process.pid), 'utf8');
  } catch {}
}

function releasePidLock() {
  try {
    const cur = Number(fs.readFileSync(PID_FILE, 'utf8').trim());
    if (cur === process.pid) fs.unlinkSync(PID_FILE);
  } catch {}
}

const quotaClient = new QuotaClient();
const sessions = new Map(); // targetId -> { session, url }
let latestSnapshot = null;
let widgetSourceCache = '';
let widgetMtimeMs = 0;
let shuttingDown = false;

function readWidgetSource() {
  let changed = false;
  try {
    const st = fs.statSync(WIDGET_JS_PATH);
    if (!widgetSourceCache || st.mtimeMs !== widgetMtimeMs) {
      widgetSourceCache = fs.readFileSync(WIDGET_JS_PATH, 'utf8');
      widgetMtimeMs = st.mtimeMs;
      changed = true;
    }
  } catch {}
  return { src: widgetSourceCache, changed };
}

async function injectIntoSession(session, label = '') {
  if (session.closed) return;
  const { src } = readWidgetSource();
  if (!src) return;
  try {
    await session.evaluate(src);
    if (latestSnapshot) {
      await pushSnapshotToSession(session, latestSnapshot);
    }
    if (label) log(`Injected widget into ${label}`);
  } catch {}
}

async function pushSnapshotToSession(session, snapshot) {
  if (!snapshot || session.closed) return;
  try {
    const json = JSON.stringify(snapshot);
    await session.evaluate(`window.__agQuotaWidget?.update?.(${json});`);
  } catch {}
}

async function broadcastSnapshot(snapshot) {
  latestSnapshot = snapshot;
  for (const entry of sessions.values()) {
    await pushSnapshotToSession(entry.session, snapshot);
  }
}

async function refreshAndBroadcast({ force = false } = {}) {
  const snap = await quotaClient.fetch({ force });
  await broadcastSnapshot(snap);
  return snap;
}

async function attachTarget(target) {
  if (sessions.has(target.id) || shuttingDown) return;
  let reinjectTimer = null;
  const session = new CdpPageSession(target.webSocketDebuggerUrl, {
    onBindingCalled: (params) => {
      if (params?.name !== BINDING_NAME) return;
      let payload = null;
      try { payload = JSON.parse(params.payload || '{}'); } catch {}
      if (payload?.action === 'refresh') {
        void refreshAndBroadcast({ force: true });
      }
    },
    onContextCreated: (params) => {
      if (params?.context?.auxData?.isDefault === false) return;
      if (reinjectTimer) clearTimeout(reinjectTimer);
      reinjectTimer = setTimeout(() => {
        reinjectTimer = null;
        void injectIntoSession(session, `${target.title || target.id} (reload)`);
      }, 250);
    },
    onClose: () => {
      if (reinjectTimer) clearTimeout(reinjectTimer);
      sessions.delete(target.id);
    },
  });

  sessions.set(target.id, { session, url: target.url, title: target.title || target.id });
  try {
    await session.connect();
    await session.send('Runtime.enable');
    await session.send('Runtime.addBinding', { name: BINDING_NAME });
    await injectIntoSession(session, target.title || target.id);
  } catch (err) {
    sessions.delete(target.id);
    session.close();
    log(`Attach failed (${target.id}): ${err.message}`);
  }
}

async function syncWindows() {
  if (shuttingDown) return;
  const port = discoverActivePort();
  if (!port) return;
  let pages = [];
  try {
    pages = await listCdpPages(port);
  } catch {
    return;
  }
  const eligible = pages.filter(isEligibleTarget);
  const activeIds = new Set(eligible.map((p) => p.id));

  for (const [id, entry] of sessions.entries()) {
    if (!activeIds.has(id) || entry.session.closed) {
      entry.session.close();
      sessions.delete(id);
    }
  }
  for (const target of eligible) {
    if (!sessions.has(target.id)) {
      void attachTarget(target);
    }
  }
  const { changed } = readWidgetSource();
  if (changed) {
    for (const entry of sessions.values()) {
      void injectIntoSession(entry.session, `${entry.title} (hot-reload)`);
    }
  }
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const entry of sessions.values()) {
    try {
      void entry.session.evaluate('window.__agQuotaWidget?.destroy?.();');
    } catch {}
    entry.session.close();
  }
  sessions.clear();
  releasePidLock();
  process.exit(0);
}

acquirePidLock();
log(`Quota Sidebar Widget daemon started (pid=${process.pid})`);

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

void syncWindows();
void refreshAndBroadcast({ force: true });

setInterval(() => { void syncWindows(); }, ATTACH_MS);
setInterval(() => { void refreshAndBroadcast({ force: true }); }, POLL_MS);
