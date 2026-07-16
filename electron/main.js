// Electron 主进程：加载已构建的 dist/index.html，挂载 preload（electron-store 桥接 + 更新桥接）
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

// 是否在「发现新版本」后自动开始下载。
// 当前 UI 流为「检查 → 发现新版本 → 自动下载并显示进度 → 下载完成点击重启安装」，故默认 true。
// 若想改为「先提示用户再手动点下载」，请置 false 并自行新增一个 IPC 触发 autoUpdater.downloadUpdate()。
const AUTO_DOWNLOAD_ON_AVAILABLE = true;

let mainWindow = null;

// 把更新事件转发给渲染进程（payload: { status, version?, percent?, message? }）
function sendUpdate(payload) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
    mainWindow.webContents.send('update-event', payload);
  }
}

function setupAutoUpdater() {
  // 由我们显式控制下载时机，而非 checkForUpdates 后立即自动下载
  autoUpdater.autoDownload = false;
  // 下载完成后不自动退出安装，交由 UI「重启并更新」按钮触发
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on('checking-for-update', () => {
    sendUpdate({ status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdate({ status: 'available', version: info.version });
    if (AUTO_DOWNLOAD_ON_AVAILABLE) {
      autoUpdater.downloadUpdate().catch((err) => {
        sendUpdate({ status: 'error', message: '下载启动失败：' + ((err && err.message) || err) });
      });
    }
  });

  autoUpdater.on('download-progress', (info) => {
    sendUpdate({ status: 'progress', percent: Math.round(info.percent) });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdate({ status: 'downloaded', version: info.version });
  });

  autoUpdater.on('error', (err) => {
    sendUpdate({ status: 'error', message: (err && err.message) || String(err) });
  });

  // 渲染进程点击「重启并更新」后退出并安装
  ipcMain.on('update-install', () => {
    autoUpdater.quitAndInstall();
  });

  // 仅打包后（生产环境）才检查更新；开发模式跳过，避免误报/联网
  if (app.isPackaged) {
    autoUpdater.checkForUpdates().catch((err) => {
      sendUpdate({ status: 'error', message: '检查更新失败：' + ((err && err.message) || err) });
    });
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: '#0c0e14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow = win;

  // 优先加载本地构建产物（pack/electron:dev）；如需联调网页端可改 dev server
  const file = path.join(__dirname, '..', 'dist', 'index.html');
  win.loadFile(file).catch(() => {
    win.loadURL('http://localhost:5173');
  });

  // 页面加载完成后再检查更新，确保渲染端 onMounted 已注册监听，避免丢失首条事件
  win.once('did-finish-load', () => {
    setupAutoUpdater();
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
