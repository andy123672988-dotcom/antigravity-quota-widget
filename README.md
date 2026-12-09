# Antigravity Quota Sidebar Widget

一个轻量级 Antigravity 插件：通过官方 `agy usage --json` 查询当前账号的 **5 小时额度** 与 **每周额度（Weekly）**，并将小卡片显示在 Antigravity 左侧栏底部**「设置 / Settings」**按钮正上方。

## 特性

- **零额外 OAuth 配置**：直接调用本机 `agy usage --json` 获取最新配额快照（支持 Gemini、Claude / GPT 等模型池）。
- **左侧栏原生位置**：Shadow DOM 隔离样式，紧贴左侧栏底部「设置」按钮上方显示，自适应深浅主题。
- **自动重注与手动刷新**：支持页面重载（`Reload Window`）后自动重新注入，支持每 3 分钟自动轮询及点击卡片右上角按钮立即刷新。
- **紧凑 / 展开模式**：支持一键切换紧凑/展开视图，状态持久化保存。

## 前置条件

1. **Node.js >= 22**（使用内置 `WebSocket` 与 `node:test`）
2. **Antigravity CLI (`agy`)** 已安装并登录：
   - Windows 可通过 WinGet 安装：
     ```powershell
     winget install --id Google.AntigravityCLI --exact
     ```
   - 运行 `agy usage --json` 确认能正常输出配额 JSON。
3. **Antigravity 开启了 CDP 调试端口**（写入 `%APPDATA%\Antigravity\DevToolsActivePort`）。

## 安装方法

```bash
git clone https://github.com/andy123672988-dotcom/antigravity-quota-widget.git
cd antigravity-quota-widget
npm run install:plugin
```

安装完成后重启 Antigravity 即可生效。

## 卸载

```bash
npm run uninstall:plugin
```

## 测试

```bash
npm test
```
