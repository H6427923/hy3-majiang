// 占位美术：用 Canvas 按角色主色生成带名字的立绘/缩略图 dataURL，保证无图不崩。
// 后续精修美术只需替换 config 中的路径并由资源系统加载。
export function makePlaceholder(char, w = 300, h = 460) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  // 背景渐变
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, shade(char.primaryColor, 0.25));
  g.addColorStop(1, shade(char.primaryColor, -0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // 角色剪影
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.42, w * 0.18, h * 0.22, 0, 0, Math.PI * 2); // 头
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.95);
  ctx.quadraticCurveTo(w / 2, h * 0.5, w * 0.78, h * 0.95);
  ctx.closePath();
  ctx.fill();
  // 描边
  ctx.strokeStyle = char.primaryColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  // 名字
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.floor(w * 0.12)}px "PingFang SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(char.name, w / 2, h - 24);
  // 品质标签
  ctx.fillStyle = tierColor(char.tier);
  ctx.font = `${Math.floor(w * 0.08)}px sans-serif`;
  ctx.fillText(tierLabel(char.tier), w / 2, 30);
  return canvas.toDataURL('image/png');
}

function tierLabel(t) { return t === '普通' ? 'NORMAL' : t === '史诗' ? 'EPIC' : 'COLLECTION'; }
function tierColor(t) {
  return t === '普通' ? '#9fb0c0' : t === '史诗' ? '#c08bff' : '#ffcf6a';
}
function shade(hex, amt) {
  const c = hex.replace('#', '');
  const num = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16);
  let r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
  r = Math.max(0, Math.min(255, Math.round(r + 255 * amt)));
  g = Math.max(0, Math.min(255, Math.round(g + 255 * amt)));
  b = Math.max(0, Math.min(255, Math.round(b + 255 * amt)));
  return `rgb(${r},${g},${b})`;
}

// 资源绑定：按角色 ID 取立绘；真实美术就位后改为加载路径，否则回退占位。
const cache = {};
export function getPortrait(char) {
  // 精修美术已接入：直接返回配置路径（Vite 以 public 为根，base 为相对路径）
  if (char.art && char.art.portrait) return char.art.portrait;
  if (cache[char.id]) return cache[char.id];
  const url = makePlaceholder(char);
  cache[char.id] = url;
  return url;
}

// 半身立绘：有真实半身用真实图，否则回退主立绘 / 占位
export function getHalf(char) {
  if (char.art && char.art.half) return char.art.half;
  return getPortrait(char);
}

// 动态帧序列：优先真实帧；其次主立绘；最后占位（保证数组永非空）
export function getFrames(char) {
  if (char.art && Array.isArray(char.art.frames) && char.art.frames.length) {
    return char.art.frames;
  }
  if (char.art && char.art.portrait) return [char.art.portrait];
  if (cache[char.id]) return [cache[char.id]];
  const url = makePlaceholder(char);
  cache[char.id] = url;
  return [url];
}

// 缩略图：有 thumb 用 thumb，否则回退半身 / 主立绘 / 占位
export function getThumb(char) {
  if (char.art && char.art.thumb) return char.art.thumb;
  return getHalf(char);
}

// 专属牌桌 / 道具：无则返空串（UI 据此判断是否渲染）
export function getTable(char) { return (char.art && char.art.table) || ''; }
export function getProp(char) { return (char.art && char.art.prop) || ''; }

// 动态帧循环时长（ms）：品质越高停留越久，突出典藏稀缺感
export function frameDurationMs(tier) {
  if (tier === '典藏') return 5000;
  if (tier === '史诗') return 4000;
  return 3000;
}
