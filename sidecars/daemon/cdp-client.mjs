import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

export function resolvePortFileCandidates() {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return [path.join(appData, 'Antigravity', 'DevToolsActivePort')];
  }
  if (process.platform === 'darwin') {
    return [path.join(os.homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort')];
  }
  const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return [path.join(xdg, 'Antigravity', 'DevToolsActivePort')];
}

export function discoverActivePort() {
  if (process.env.AG_CDP_PORT) {
    const p = Number(process.env.AG_CDP_PORT);
    if (Number.isInteger(p) && p > 0 && p <= 65535) return p;
  }
  for (const file of resolvePortFileCandidates()) {
    try {
      const raw = fs.readFileSync(file, 'utf8').trim();
      const firstLine = raw.split(/\r?\n/)[0]?.trim();
      const port = Number(firstLine);
      if (Number.isInteger(port) && port > 0 && port <= 65535) return port;
    } catch {}
  }
  return null;
}

export function listCdpPages(port, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const req = http.get(
      { hostname: '127.0.0.1', port, path: '/json/list', timeout: timeoutMs },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { body += c; });
        res.on('end', () => {
          try {
            const list = JSON.parse(body);
            resolve(Array.isArray(list) ? list : []);
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('CDP /json/list timeout')));
    req.on('error', reject);
  });
}

export function isEligibleTarget(target) {
  if (!target || target.type !== 'page' || !target.webSocketDebuggerUrl) return false;
  const url = String(target.url || '');
  if (!url || url.startsWith('devtools://') || url.startsWith('chrome-extension://') || url.startsWith('plugin://') || url.startsWith('data:')) {
    return false;
  }
  return true;
}

export class CdpPageSession {
  constructor(wsUrl, { onBindingCalled = null, onContextCreated = null, onClose = null } = {}) {
    this.wsUrl = wsUrl;
    this.onBindingCalled = onBindingCalled;
    this.onContextCreated = onContextCreated;
    this.onClose = onClose;
    this._ws = null;
    this._nextId = 1;
    this._pending = new Map();
    this.closed = false;
  }

  connect(timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this._ws = ws;
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error('CDP WebSocket connect timeout'));
      }, timeoutMs);

      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      });

      ws.addEventListener('message', (ev) => {
        let msg;
        try {
          msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data));
        } catch {
          return;
        }
        if (msg.id && this._pending.has(msg.id)) {
          const { resolve: res, reject: rej, t } = this._pending.get(msg.id);
          clearTimeout(t);
          this._pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message || 'CDP error'));
          else res(msg.result);
          return;
        }
        if (msg.method === 'Runtime.bindingCalled' && typeof this.onBindingCalled === 'function') {
          this.onBindingCalled(msg.params);
        } else if (msg.method === 'Runtime.executionContextCreated' && typeof this.onContextCreated === 'function') {
          this.onContextCreated(msg.params);
        }
      });

      ws.addEventListener('close', () => {
        clearTimeout(timer);
        this.closed = true;
        for (const { reject: rej, t } of this._pending.values()) {
          clearTimeout(t);
          rej(new Error('CDP closed'));
        }
        this._pending.clear();
        this.onClose?.();
      });

      ws.addEventListener('error', (err) => {
        clearTimeout(timer);
        if (!this._pending.size && !this.closed) {
          reject(err instanceof Error ? err : new Error('CDP WebSocket error'));
        }
      });
    });
  }

  send(method, params = {}, timeoutMs = 8000) {
    if (this.closed || !this._ws || this._ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('CDP not connected'));
    }
    const id = this._nextId++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        this._pending.delete(id);
        reject(new Error(`CDP ${method} timeout`));
      }, timeoutMs);
      this._pending.set(id, { resolve, reject, t });
      this._ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    return this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: false,
    });
  }

  close() {
    this.closed = true;
    try { this._ws?.close(); } catch {}
  }
}
