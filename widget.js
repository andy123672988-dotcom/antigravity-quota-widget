(function () {
  'use strict';
  const HOST_ID = 'ag-quota-sidebar-widget';
  const COMPACT_KEY = 'agQuotaWidget.compact.v1';

  try {
    window.__agQuotaWidget?.destroy?.();
  } catch {}

  let state = {
    snapshot: null,
    loading: true,
    compact: false,
    destroyed: false,
  };

  try {
    state.compact = localStorage.getItem(COMPACT_KEY) === '1';
  } catch {}

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'display:block;width:100%;box-sizing:border-box;padding:6px 8px 4px 8px;flex-shrink:0;z-index:1;';
  const shadow = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  const rootEl = document.createElement('div');
  shadow.appendChild(styleEl);
  shadow.appendChild(rootEl);

  function isDarkTheme() {
    try {
      const bg = getComputedStyle(document.body).backgroundColor || '';
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) {
        const lum = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
        return lum < 0.5;
      }
    } catch {}
    return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
  }

  function applyThemeVars() {
    const dark = isDarkTheme();
    styleEl.textContent = `
      :host {
        --qw-bg: ${dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.78)'};
        --qw-border: ${dark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.10)'};
        --qw-track: ${dark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.08)'};
        --qw-fg: ${dark ? '#e2e8f0' : '#0f172a'};
        --qw-muted: ${dark ? '#94a3b8' : '#64748b'};
        --qw-hover: ${dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)'};
        --qw-blue: ${dark ? '#38bdf8' : '#2563eb'};
        --qw-teal: ${dark ? '#2dd4bf' : '#0ea5e9'};
        --qw-green: ${dark ? '#34d399' : '#10b981'};
        --qw-amber: #f59e0b;
        --qw-red: #ef4444;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      }
      * { box-sizing: border-box; }
      .card {
        background: var(--qw-bg);
        border: 1px solid var(--qw-border);
        border-radius: 10px;
        padding: 9px 10px;
        color: var(--qw-fg);
        font-size: 12px;
        line-height: 1.35;
        backdrop-filter: blur(8px);
      }
      .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 7px;
      }
      .title-wrap {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: var(--qw-green);
        flex-shrink: 0;
      }
      .dot.warn { background: var(--qw-amber); }
      .dot.err { background: var(--qw-red); }
      .title {
        font-weight: 600;
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .actions {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      .time {
        font-size: 11px;
        color: var(--qw-muted);
        font-variant-numeric: tabular-nums;
      }
      .btn {
        border: none;
        background: transparent;
        color: var(--qw-muted);
        cursor: pointer;
        padding: 2px 4px;
        border-radius: 5px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        line-height: 1;
      }
      .btn:hover {
        background: var(--qw-hover);
        color: var(--qw-fg);
      }
      .spin {
        animation: qw-spin 0.8s linear infinite;
      }
      @keyframes qw-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      .group + .group {
        margin-top: 8px;
        padding-top: 7px;
        border-top: 1px solid var(--qw-border);
      }
      .group-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 4px;
      }
      .group-name {
        font-weight: 600;
        font-size: 12px;
      }
      .group-tag {
        font-size: 11px;
        color: var(--qw-muted);
      }
      .group > .win + .win {
        margin-top: 5px;
      }
      .win-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 3px;
        font-size: 11.5px;
      }
      .win-lbl { color: var(--qw-muted); }
      .win-val {
        font-variant-numeric: tabular-nums;
        font-weight: 500;
        white-space: nowrap;
      }
      .win-eta {
        color: var(--qw-muted);
        font-weight: 400;
      }
      .bar {
        height: 5px;
        width: 100%;
        border-radius: 999px;
        background: var(--qw-track);
        overflow: hidden;
      }
      .fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.25s ease;
      }
      .grid2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .empty {
        color: var(--qw-muted);
        font-size: 11.5px;
        padding: 4px 0;
      }
      .err-note {
        margin-top: 5px;
        font-size: 11px;
        color: var(--qw-amber);
        word-break: break-word;
      }
    `;
  }

  function formatEta(iso) {
    if (!iso) return '';
    const ms = Date.parse(iso) - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return '即将重置';
    const sec = Math.floor(ms / 1000);
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d > 0) return `${d}天${h}h`;
    if (h > 0) return `${h}h${m}m`;
    return `${Math.max(1, m)}m`;
  }

  function formatSyncTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function barColor(pct, kind) {
    if (pct <= 15) return 'var(--qw-red)';
    if (pct <= 35) return 'var(--qw-amber)';
    if (kind === 'claude') return 'var(--qw-green)';
    return kind === '5h' ? 'var(--qw-teal)' : 'var(--qw-blue)';
  }

  function paceLabel(group) {
    const pW = group.windows?.weekly?.pct ?? 100;
    const p5 = group.windows?.['5h']?.pct ?? 100;
    const minP = Math.min(pW, p5);
    if (minP <= 15) return '偏紧';
    if (minP <= 35) return '注意';
    return '充裕';
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderWindow(label, win, colorKind) {
    if (!win) return '';
    const pct = Math.max(0, Math.min(100, Number(win.pct ?? 0)));
    const eta = !state.compact && win.resetTime ? formatEta(win.resetTime) : '';
    return `
      <div class="win">
        <div class="win-row">
          <span class="win-lbl">${esc(label)}</span>
          <span class="win-val">${pct}%${eta ? ` <span class="win-eta">· ${esc(eta)}</span>` : ''}</span>
        </div>
        <div class="bar"><div class="fill" style="width:${pct}%;background:${barColor(pct, colorKind)}"></div></div>
      </div>
    `;
  }

  function render() {
    if (state.destroyed) return;
    applyThemeVars();
    const snap = state.snapshot;
    const groups = Array.isArray(snap?.groups) ? snap.groups : [];
    const hasErr = Boolean(snap?.error);
    const dotCls = !snap || state.loading ? 'dot warn' : hasErr ? (groups.length ? 'dot warn' : 'dot err') : 'dot';
    const timeText = state.loading ? '刷新中' : formatSyncTime(snap?.updatedAt);

    let bodyHtml = '';
    if (!groups.length) {
      bodyHtml = `<div class="empty">${state.loading ? '正在查询 agy usage…' : '暂无配额数据，请点击刷新'}</div>`;
    } else {
      bodyHtml = groups
        .map((g, idx) => {
          const w = g.windows || {};
          const useGrid = state.compact || idx > 0;
          if (useGrid && w.weekly && w['5h']) {
            return `
              <div class="group">
                <div class="group-head">
                  <span class="group-name">${esc(g.name)}</span>
                  <span class="group-tag">${paceLabel(g)}</span>
                </div>
                <div class="grid2">
                  ${renderWindow('每周', w.weekly, g.id === 'claude' ? 'claude' : 'weekly')}
                  ${renderWindow('5小时', w['5h'], g.id === 'claude' ? 'claude' : '5h')}
                </div>
              </div>
            `;
          }
          return `
            <div class="group">
              <div class="group-head">
                <span class="group-name">${esc(g.name)}</span>
                <span class="group-tag">${paceLabel(g)}</span>
              </div>
              ${renderWindow('每周', w.weekly, g.id === 'claude' ? 'claude' : 'weekly')}
              ${renderWindow('5小时', w['5h'], g.id === 'claude' ? 'claude' : '5h')}
            </div>
          `;
        })
        .join('');
    }

    const errHtml = hasErr ? `<div class="err-note">${esc(snap.error)}</div>` : '';

    rootEl.innerHTML = `
      <div class="card">
        <div class="head">
          <div class="title-wrap">
            <span class="${dotCls}"></span>
            <span class="title">模型配额</span>
          </div>
          <div class="actions">
            <span class="time">${esc(timeText)}</span>
            <button id="qw-compact" class="btn" type="button" title="切换紧凑/展开">${state.compact ? '展开' : '紧凑'}</button>
            <button id="qw-refresh" class="btn" type="button" title="刷新配额">
              <svg class="${state.loading ? 'spin' : ''}" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <polyline points="21 3 21 9 15 9" />
              </svg>
            </button>
          </div>
        </div>
        ${bodyHtml}
        ${errHtml}
      </div>
    `;

    shadow.getElementById('qw-compact')?.addEventListener('click', () => {
      state.compact = !state.compact;
      try { localStorage.setItem(COMPACT_KEY, state.compact ? '1' : '0'); } catch {}
      render();
    });

    shadow.getElementById('qw-refresh')?.addEventListener('click', () => {
      if (state.loading) return;
      state.loading = true;
      render();
      try {
        window.__agQuotaWidgetRpc?.(JSON.stringify({ action: 'refresh' }));
      } catch {}
    });
  }

  function findSettingsInsertionPoint() {
    const candidates = document.querySelectorAll('button, [role="button"], a');
    let best = null;
    for (const el of candidates) {
      if (host.contains(el)) continue;
      const txt = (el.textContent || '').trim();
      const aria = (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
      if (!/^(?:设置|Settings)$/i.test(txt) && !/^(?:设置|Settings)$/i.test(aria)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.left > 320) continue;
      if (rect.top < window.innerHeight * 0.45) continue;
      if (!best || rect.top > best.rect.top) {
        best = { el, rect };
      }
    }
    if (!best) return null;

    // Walk up until we find the sidebar footer row / container whose parent stacks vertically
    let anchor = best.el;
    while (anchor.parentElement && anchor.parentElement !== document.body) {
      const parent = anchor.parentElement;
      const pr = parent.getBoundingClientRect();
      const cs = getComputedStyle(parent);
      if (pr.height > 120 && (cs.display === 'flex' || cs.display === 'grid' || parent.children.length >= 2)) {
        return { parent, before: anchor };
      }
      anchor = parent;
    }
    return best.el.parentElement ? { parent: best.el.parentElement, before: best.el } : null;
  }

  function ensureMounted() {
    if (state.destroyed) return;
    const target = findSettingsInsertionPoint();
    if (!target) return;
    if (host.parentElement === target.parent && host.nextElementSibling === target.before) return;
    try {
      target.parent.insertBefore(host, target.before);
    } catch {}
  }

  let mountTimer = null;
  const scheduleMount = () => {
    if (mountTimer || state.destroyed) return;
    mountTimer = setTimeout(() => {
      mountTimer = null;
      ensureMounted();
    }, 150);
  };

  const observer = new MutationObserver(scheduleMount);
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
  const intervalId = setInterval(ensureMounted, 3000);

  ensureMounted();
  render();

  window.__agQuotaWidget = {
    update(snapshot) {
      state.snapshot = snapshot;
      state.loading = false;
      ensureMounted();
      render();
    },
    destroy() {
      state.destroyed = true;
      observer.disconnect();
      clearInterval(intervalId);
      if (mountTimer) clearTimeout(mountTimer);
      host.remove();
    },
  };
})();
