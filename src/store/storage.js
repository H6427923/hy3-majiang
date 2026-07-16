// 统一本地存储抽象：浏览器用 localStorage，Electron 用 electron-store（通过 preload 暴露）
// 自动选择后端；损坏时回退内存备份，避免白屏。
const MEM = {};
const BACKUP_KEY = '__mahjong_backup__';

function hasElectron() {
  return typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.getItem === 'function';
}

export const storage = {
  getItem(key) {
    try {
      if (hasElectron()) return window.electronAPI.getItem(key);
      const v = localStorage.getItem(key);
      return v == null ? null : v;
    } catch (e) {
      return MEM[key] != null ? MEM[key] : null;
    }
  },
  setItem(key, value) {
    const str = typeof value === 'string' ? value : JSON.stringify(value);
    try {
      if (hasElectron()) return window.electronAPI.setItem(key, str);
      localStorage.setItem(key, str);
    } catch (e) {
      MEM[key] = str;
    }
    // 损坏回退：写一份备份
    try { MEM[BACKUP_KEY + key] = str; } catch (e) {}
  },
  removeItem(key) {
    try {
      if (hasElectron()) return window.electronAPI.removeItem(key);
      localStorage.removeItem(key);
    } catch (e) {}
    delete MEM[key];
  }
};

// 读取并解析 JSON，损坏则尝试备份
export function loadJSON(key, fallback) {
  const raw = storage.getItem(key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    const bak = storage.getItem(BACKUP_KEY + key);
    if (bak != null) {
      try { return JSON.parse(bak); } catch (e2) {}
    }
    return fallback;
  }
}

export function saveJSON(key, value) {
  storage.setItem(key, JSON.stringify(value));
}
