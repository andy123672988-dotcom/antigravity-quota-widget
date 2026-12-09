(function () {
  'use strict';
  const HOST_ID = 'ag-quota-sidebar-widget';
  const COMPACT_KEY = 'agQuotaWidget.compact.v1';
  const CONFIG_KEY = 'agQuotaWidget.config.v1';

  try {
    window.__agQuotaWidget?.destroy?.();
  } catch {}

  const I18N = {
    'zh-CN': {
      title: '模型配额',
      settings: '设置',
      back: '返回',
      syncing: '刷新中',
      compact: '紧凑',
      expand: '展开',
      weekly: '每周',
      fiveHour: '5小时',
      healthy: '充裕',
      tight: '注意',
      low: '偏紧',
      resetting: '即将重置',
      loadingEmpty: '正在查询 agy usage…',
      noData: '暂无配额数据，请点击刷新',
      langLabel: '语言',
      langAuto: '自动',
      langZh: '中文',
      langEn: 'EN',
      refreshLabel: '自动刷新',
      refreshOff: '关闭',
      themeLabel: '外观主题',
      themeAuto: '跟随系统',
      themeLight: '浅色',
      themeDark: '深色',
      dayUnit: '天',
    },
    en: {
      title: 'Model Quotas',
      settings: 'Settings',
      back: 'Back',
      syncing: 'Syncing',
      compact: 'Compact',
      expand: 'Expand',
      weekly: 'Weekly',
      fiveHour: '5h',
      healthy: 'Healthy',
      tight: 'Tight',
      low: 'Low',
      resetting: 'Resetting',
      loadingEmpty: 'Querying agy usage…',
      noData: 'No quota data, click refresh',
      langLabel: 'Language',
      langAuto: 'Auto',
      langZh: '中文',
      langEn: 'EN',
      refreshLabel: 'Auto Refresh',
      refreshOff: 'Off',
      themeLabel: 'Appearance',
      themeAuto: 'System',
      themeLight: 'Light',
      themeDark: 'Dark',
      dayUnit: 'd',
    },
  };

  let state = {
    snapshot: null,
    loading: true,
    compact: false,
    showSettings: false,
    destroyed: false,
    config: {
      pollIntervalMs: 180000,
      language: 'auto',
      theme: 'auto',
    },
  };

  try {
    state.compact = localStorage.getItem(COMPACT_KEY) === '1';
    const savedCfg = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null');
    if (savedCfg && typeof savedCfg === 'object') {
      state.config = { ...state.config, ...savedCfg };
    }
  } catch {}

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'display:block;width:100%;box-sizing:border-box;padding:6px 8px 4px 8px;flex-shrink:0;z-index:1;';
  const shadow = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  const rootEl = document.createElement('div');
  shadow.appendChild(styleEl);
  shadow.appendChild(rootEl);

  function resolveLang() {
    if (state.config.language === 'zh-CN' || state.config.language === 'en') {
      return state.config.language;
    }
    const nav = String(navigator.language || document.documentElement?.lang || 'en').toLowerCase();
    return nav.startsWith('zh') ? 'zh-CN' : 'en';
  }

  function t(key) {
    const lang = resolveLang();
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  function isDarkTheme() {
    if (state.config.theme === 'dark') return true;
    if (state.config.theme === 'light') return false;
    try {
      const bg = getComputedStyle(document.body).backgroundColor || '';
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) {
        const lum = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
        if (Math.abs(lum - 0.5) > 0.05) return lum < 0.5;
      }
    } catch {}
    return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
  }

  function applyThemeVars() {
    const dark = isDarkTheme();
    styleEl.textContent = `
      :host {
        --qw-bg: ${dark ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.82)'};
        --qw-border: ${dark ? 'rgba(255,255,255,0.11)' : 'rgba(15,23,42,0.10)'};
        --qw-track: ${dark ? 'rgba(255,255,255,0.11)' : 'rgba(15,23,42,0.08)'};
        --qw-fg: ${dark ? '#e2e8f0' : '#0f172a'};
        --qw-muted: ${dark ? '#94a3b8' : '#64748b'};
        --qw-hover: ${dark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.06)'};
        --qw-pill-bg: ${dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)'};
        --qw-pill-active: ${dark ? 'rgba(56,189,248,0.22)' : 'rgba(37,99,235,0.12)'};
        --qw-pill-active-fg: ${dark ? '#7dd3fc' : '#1d4ed8'};
        --qw-pill-active-bd: ${dark ? 'rgba(56,189,248,0.45)' : 'rgba(37,99,235,0.35)'};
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
        gap: 3px;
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
      .btn:hover, .btn.active {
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
      .set-sec + .set-sec {
        margin-top: 8px;
        padding-top: 7px;
        border-top: 1px solid var(--qw-border);
      }
      .set-lbl {
        font-size: 11px;
        color: var(--qw-muted);
        margin-bottom: 4px;
      }
      .pills {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .pill {
        border: 1px solid var(--qw-border);
        background: var(--qw-pill-bg);
        color: var(--qw-fg);
        border-radius: 6px;
        padding: 3px 7px;
        font-size: 11px;
        cursor: pointer;
        line-height: 1.2;
      }
      .pill:hover {
        background: var(--qw-hover);
      }
      .pill.on {
        background: var(--qw-pill-active);
        color: var(--qw-pill-active-fg);
        border-color: var(--qw-pill-active-bd);
        font-weight: 600;
      }
    `;
  }

  function formatEta(iso) {
    if (!iso) return '';
    const ms = Date.parse(iso) - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return t('resetting');
    const sec = Math.floor(ms / 1000);
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d > 0) return `${d}${t('dayUnit')}${h}h`;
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
    if (minP <= 15) return t('low');
    if (minP <= 35) return t('tight');
    return t('healthy');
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

  function updateConfig(patch) {
    state.config = { ...state.config, ...patch };
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify(state.config)); } catch {}
    try {
      window.__agQuotaWidgetRpc?.(JSON.stringify({ action: 'setConfig', config: patch }));
    } catch {}
    render();
  }

  function renderSettingsBody() {
    const lang = state.config.language;
    const poll = Number(state.config.pollIntervalMs);
    const theme = state.config.theme;
    const pollOpts = [
      [60000, '1m'],
      [180000, '3m'],
      [300000, '5m'],
      [600000, '10m'],
      [0, t('refreshOff')],
    ];
    return `
      <div class="set-sec">
        <div class="set-lbl">${esc(t('langLabel'))}</div>
        <div class="pills">
          <button class="pill ${lang === 'auto' ? 'on' : ''}" data-lang="auto" type="button">${esc(t('langAuto'))}</button>
          <button class="pill ${lang === 'zh-CN' ? 'on' : ''}" data-lang="zh-CN" type="button">${esc(t('langZh'))}</button>
          <button class="pill ${lang === 'en' ? 'on' : ''}" data-lang="en" type="button">${esc(t('langEn'))}</button>
        </div>
      </div>
      <div class="set-sec">
        <div class="set-lbl">${esc(t('refreshLabel'))}</div>
        <div class="pills">
          ${pollOpts.map(([ms, lbl]) => `<button class="pill ${poll === ms ? 'on' : ''}" data-poll="${ms}" type="button">${esc(lbl)}</button>`).join('')}
        </div>
      </div>
      <div class="set-sec">
        <div class="set-lbl">${esc(t('themeLabel'))}</div>
        <div class="pills">
          <button class="pill ${theme === 'auto' ? 'on' : ''}" data-theme="auto" type="button">${esc(t('themeAuto'))}</button>
          <button class="pill ${theme === 'light' ? 'on' : ''}" data-theme="light" type="button">${esc(t('themeLight'))}</button>
          <button class="pill ${theme === 'dark' ? 'on' : ''}" data-theme="dark" type="button">${esc(t('themeDark'))}</button>
        </div>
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
    const timeText = state.loading ? t('syncing') : formatSyncTime(snap?.updatedAt);

    let bodyHtml = '';
    if (state.showSettings) {
      bodyHtml = renderSettingsBody();
    } else if (!groups.length) {
      bodyHtml = `<div class="empty">${esc(state.loading ? t('loadingEmpty') : t('noData'))}</div>`;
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
                  <span class="group-tag">${esc(paceLabel(g))}</span>
                </div>
                <div class="grid2">
                  ${renderWindow(t('weekly'), w.weekly, g.id === 'claude' ? 'claude' : 'weekly')}
                  ${renderWindow(t('fiveHour'), w['5h'], g.id === 'claude' ? 'claude' : '5h')}
                </div>
              </div>
            `;
          }
          return `
            <div class="group">
              <div class="group-head">
                <span class="group-name">${esc(g.name)}</span>
                <span class="group-tag">${esc(paceLabel(g))}</span>
              </div>
              ${renderWindow(t('weekly'), w.weekly, g.id === 'claude' ? 'claude' : 'weekly')}
              ${renderWindow(t('fiveHour'), w['5h'], g.id === 'claude' ? 'claude' : '5h')}
            </div>
          `;
        })
        .join('');
    }

    const errHtml = !state.showSettings && hasErr ? `<div class="err-note">${esc(snap.error)}</div>` : '';

    rootEl.innerHTML = `
      <div class="card">
        <div class="head">
          <div class="title-wrap">
            <span class="${dotCls}"></span>
            <span class="title">${esc(state.showSettings ? t('settings') : t('title'))}</span>
          </div>
          <div class="actions">
            ${state.showSettings ? `<button id="qw-back" class="btn" type="button">${esc(t('back'))}</button>` : `
              <span class="time">${esc(timeText)}</span>
              <button id="qw-compact" class="btn" type="button">${esc(state.compact ? t('expand') : t('compact'))}</button>
              <button id="qw-refresh" class="btn" type="button" title="Refresh">
                <svg class="${state.loading ? 'spin' : ''}" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <polyline points="21 3 21 9 15 9" />
                </svg>
              </button>
            `}
            <button id="qw-settings" class="btn ${state.showSettings ? 'active' : ''}" type="button" title="${esc(t('settings'))}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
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

    const toggleSettings = () => {
      state.showSettings = !state.showSettings;
      render();
    };
    shadow.getElementById('qw-settings')?.addEventListener('click', toggleSettings);
    shadow.getElementById('qw-back')?.addEventListener('click', toggleSettings);

    for (const btn of shadow.querySelectorAll('[data-lang]')) {
      btn.addEventListener('click', () => updateConfig({ language: btn.getAttribute('data-lang') }));
    }
    for (const btn of shadow.querySelectorAll('[data-poll]')) {
      btn.addEventListener('click', () => updateConfig({ pollIntervalMs: Number(btn.getAttribute('data-poll')) }));
    }
    for (const btn of shadow.querySelectorAll('[data-theme]')) {
      btn.addEventListener('click', () => updateConfig({ theme: btn.getAttribute('data-theme') }));
    }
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

  const domObserver = new MutationObserver(scheduleMount);
  if (document.body) {
    domObserver.observe(document.body, { childList: true, subtree: true });
  }

  let lastDark = isDarkTheme();
  const checkThemeChange = () => {
    if (state.destroyed) return;
    const nextDark = isDarkTheme();
    if (nextDark !== lastDark) {
      lastDark = nextDark;
      render();
    }
  };

  const themeObserver = new MutationObserver(checkThemeChange);
  if (document.documentElement) {
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
  }
  if (document.body) {
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
  }
  const colorMql = window.matchMedia?.('(prefers-color-scheme: dark)');
  colorMql?.addEventListener?.('change', checkThemeChange);

  const intervalId = setInterval(() => {
    ensureMounted();
    checkThemeChange();
  }, 3000);

  ensureMounted();
  render();

  window.__agQuotaWidget = {
    update(snapshot) {
      state.snapshot = snapshot;
      state.loading = false;
      ensureMounted();
      render();
    },
    setConfig(cfg) {
      if (!cfg || typeof cfg !== 'object') return;
      state.config = { ...state.config, ...cfg };
      try { localStorage.setItem(CONFIG_KEY, JSON.stringify(state.config)); } catch {}
      render();
    },
    destroy() {
      state.destroyed = true;
      domObserver.disconnect();
      themeObserver.disconnect();
      colorMql?.removeEventListener?.('change', checkThemeChange);
      clearInterval(intervalId);
      if (mountTimer) clearTimeout(mountTimer);
      host.remove();
    },
  };
})();
