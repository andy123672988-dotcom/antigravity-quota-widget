# Antigravity Quota Sidebar Widget

A lightweight Antigravity plugin that queries your **5-hour** and **weekly** model quota pools via the official `agy usage --json` CLI and displays a compact status card directly above the sidebar **Settings / 设置** button.

一个轻量级 Antigravity 插件：通过官方 `agy usage --json` 查询当前账号的 **5 小时额度** 与 **每周额度（Weekly）**，并将小卡片直接显示在 Antigravity 左侧栏底部**「设置 / Settings」**按钮正上方。

![Antigravity Quota Sidebar Widget](assets/preview.svg)

## Features / 特性

- **Zero Extra OAuth Setup / 零额外 OAuth 配置**: Uses your local `agy usage --json` session directly (supports Gemini, Claude / GPT pools).
- **Native Sidebar Placement / 左侧栏原生位置**: Shadow DOM isolated styling anchored right above the sidebar Settings button, with automatic light/dark theme adaptation.
- **Auto Re-injection & Manual Refresh / 自动重注与手动刷新**: Automatically re-injects on `Reload Window`, polls every 3 minutes, and supports instant manual refresh via the card's refresh button.
- **Compact / Expanded Toggle / 紧凑与展开切换**: One-click toggle between compact and detailed ETA views, persisted in `localStorage`.

## Prerequisites / 前置条件

1. **Node.js >= 22** (uses built-in `WebSocket` and `node:test`)
2. **Antigravity CLI (`agy`)** installed and signed in / 已安装并登录：
   - Windows (WinGet):
     ```powershell
     winget install --id Google.AntigravityCLI --exact
     ```
   - Verify with / 验证命令：`agy usage --json`
3. **Antigravity CDP debugging port enabled / 已开启 CDP 调试端口** (writes `%APPDATA%\Antigravity\DevToolsActivePort`).

## Installation / 安装方法

```bash
git clone https://github.com/andy123672988-dotcom/antigravity-quota-widget.git
cd antigravity-quota-widget
npm run install:plugin
```

Restart Antigravity after installation to activate the plugin.
安装完成后重启 Antigravity 即可生效。

## Uninstall / 卸载

```bash
npm run uninstall:plugin
```

## Tests / 测试

```bash
npm test
```

## License

MIT
