# 自动更新接入说明（electron-updater + GitHub Releases）

## 一、现状概览
- 已用 [`electron-updater`](https://www.electron.build/auto-update) 接入主进程自动更新，更新源 = **GitHub Releases**。
- 仅在 `app.isPackaged === true`（即打包后的生产环境运行）时执行 `autoUpdater.checkForUpdates()`；开发模式（`npm run electron:dev` / `vite` 直接起网页）**跳过**，避免误报与无谓联网。
- 配置 `autoUpdater.autoDownload = false`：发现新版本后由主进程显式调用 `downloadUpdate()` 开始下载，渲染端通过**金色胶囊**实时展示「下载中 NN%」，下载完成后显示「重启并更新」按钮，点击后 `quitAndInstall()` 退出并安装。
- 不引入自建更新服务器，签名维持现状（暂不代码签名）。

## 二、数据流（主进程 ↔ 渲染进程）
```
主进程 electron/main.js                 预加载 electron/preload.js              渲染进程 src/App.vue
autoUpdater 事件 ──webContents.send──▶  ipcRenderer.on('update-event')  ─────▶  window.api.onUpdateEvent(cb)
                                       contextBridge.exposeInMainWorld('api')
UI 点击「重启并更新」 ──ipcRenderer.send('update-install')──▶  ipcMain.on('update-install') → autoUpdater.quitAndInstall()
```
- `package.json` 的 `build.publish` 提供 GitHub `owner`/`repo`，electron-updater 据此拉取 `latest.yml` 比对版本。

## 三、如何发布一版更新（给维护者）
1. 把 `package.json` 中占位的 `build.publish` 改为真实仓库：
   ```json
   "publish": [ { "provider": "github", "owner": "你的GitHub用户名", "repo": "你的仓库名" } ]
   ```
2. 准备发布权限与 `GH_TOKEN`（Personal Access Token，需 `repo` 权限）：
   ```powershell
   # Windows PowerShell（或在 CI secrets 中配置）
   $env:GH_TOKEN = "ghp_xxxx"
   ```
   > 仅“检查更新”（已装用户运行时）不需要 token；**发布上传**才需要 `GH_TOKEN`。
3. 升级版本号：修改 `package.json` 的 `"version"`（当前 `0.1.0`）→ 例如 `0.1.1`。
4. 一键发布：
   ```bash
   npm run release
   ```
   等价于 `vite build && electron-builder --win --x64 --publish always`，会自动构建并把以下产物上传到 GitHub Release：
   - `雀神至尊 Setup 0.1.1.exe`
   - `雀神至尊 Setup 0.1.1.exe.blockmap`（增量更新所需）
   - `latest.yml`（**必须随 Release 上传**，客户端靠它比对版本与哈希）
5. 已安装旧版（如 0.1.0）的用户下次启动即自动检测并增量更新到 0.1.1。

## 四、本地模拟测试更新（无需联网真实仓库）
1. 准备“伪 Release”目录，例如 `D:/fake-release/`，放入：
   - `latest.yml`：版本号写高于当前的（如 `0.1.99`），electron-builder 生成的格式即可（本地模拟只验证 UI 流转时路径/sha512 可占位）。
   - 对应 `雀神至尊 Setup 0.1.99.exe`（可直接复用现有 Setup 改名）。
2. 临时把 `package.json` 的 `build.publish` 改为本地 generic 源（**测试完务必还原**）：
   ```json
   "publish": [ { "provider": "generic", "url": "http://localhost:8080/" } ]
   ```
   用静态服务器把该目录挂到 8080：
   ```bash
   npx http-server D:/fake-release -p 8080
   ```
3. 调试 UI 流转（不打包）：在 `electron/main.js` 临时加 `autoUpdater.forceDevUpdateConfig = true;`，再 `npm run electron:dev`，即可看到胶囊经历「检查更新 → 可用 → 下载中 → 重启并更新」。**提交前移除该调试行**。
4. 真实打包联调：由主理人统一执行 `npm run pack`，安装生成的 Setup，启动即向配置的 publish 源检测更新。

## 五、暂不代码签名的已知限制
- **安装器（Setup.exe）未签名**：新用户首次下载安装时可能被 Windows SmartScreen / 杀软拦截，需手动「仍要运行」。
- **已安装用户的自动更新不受影响**：增量/升级安装由已安装的进程拉起安装器完成，一般不触发 SmartScreen 拦截，因此**已装用户可平滑升级到新版**；拦截主要影响“从未安装过的新用户首次安装”。
- 后续若要消除首次安装拦截，再评估购买代码签名证书，并在 `electron-builder` 配置 `certificateFile` / `sign`。

## 六、本次改动文件清单
| 文件 | 改动 |
| --- | --- |
| `electron/main.js` | 接入 `electron-updater`；`did-finish-load` 后注册事件并（仅打包态）`checkForUpdates()`；`ipcMain.on('update-install')` 触发 `quitAndInstall()` |
| `electron/preload.js` | **新增** `window.api` 桥接（`onUpdateEvent` / `quitAndInstall`）；原有 `window.electronAPI` 存储桥接保持不变，`contextIsolation: true` 维持 |
| `src/App.vue` | 右上角金色胶囊更新提示（无更新不渲染、不遮挡核心操作） |
| `package.json` | `dependencies` 加 `electron-updater`；`scripts` 加 `release`；`build` 加 `publish`（github 占位） |
| `UPDATE.md` | 本说明文档 |
