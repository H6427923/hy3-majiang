// Electron 预加载
// 1) electron-store 暴露为 window.electronAPI（既有存储桥接，保持不变）
// 2) 自动更新桥接暴露为 window.api（新增，contextIsolation 下安全通信）
const { contextBridge, ipcRenderer } = require('electron');
const Store = require('electron-store');

const store = new Store({ name: 'mahjong-save' });

// —— 既有存储桥接（请勿改动）——
contextBridge.exposeInMainWorld('electronAPI', {
  getItem: (key) => {
    const v = store.get(key);
    return v == null ? null : (typeof v === 'string' ? v : JSON.stringify(v));
  },
  setItem: (key, value) => store.set(key, value),
  removeItem: (key) => store.delete(key)
});

// —— 自动更新桥接（新增）——
contextBridge.exposeInMainWorld('api', {
  // 监听主进程转发过来的更新事件：payload = { status, version?, percent?, message? }
  onUpdateEvent: (cb) => {
    ipcRenderer.on('update-event', (_event, payload) => cb(payload));
  },
  // 通知主进程退出并安装已下载的更新
  quitAndInstall: () => {
    ipcRenderer.send('update-install');
  }
});
