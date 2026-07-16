import { tileLabel } from '../core/tiles.js';

// Canvas 分层渲染：牌桌基底 → 副露 → 中央出牌 → 四家手牌(背) → 高亮(当前回合)
// 人类手牌与操作按钮由 DOM 层绘制（最高层级），不在此处遮挡。
export function drawTable(canvas, snap, char) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // 牌桌基底（半透明：DOM 层专属牌桌图会透出作为视觉底板）
  const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
  g.addColorStop(0, mix(char.primaryColor, '#1a1d28', 0.75));
  g.addColorStop(1, '#0c0e14');
  ctx.fillStyle = g;
  ctx.globalAlpha = 0.55;
  roundRect(ctx, 8, 8, W - 16, H - 16, 18); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(217,179,106,0.45)';
  ctx.lineWidth = 2; ctx.stroke();

  // 中央出牌区
  const cx = W / 2, cy = H / 2;
  for (let p = 0; p < 4; p++) {
    const ds = snap.discards[p];
    const cols = Math.ceil(Math.sqrt(Math.max(1, ds.length)));
    const tile = 22;
    let ox, oy, dx, dy;
    if (p === 0) { ox = cx - (cols * tile) / 2; oy = cy + 30; dx = tile; dy = 0; }
    else if (p === 2) { ox = cx - (cols * tile) / 2; oy = cy - 30 - tile; dx = tile; dy = 0; }
    else if (p === 1) { ox = cx + 40; oy = cy - (cols * tile) / 2; dx = 0; dy = tile; }
    else { ox = cx - 40 - tile; oy = cy - (cols * tile) / 2; dx = 0; dy = tile; }
    ds.forEach((t, i) => {
      const x = ox + dx * (i % cols);
      const y = oy + dy * Math.floor(i / cols);
      drawMiniTile(ctx, x, y, tile, tileLabel(t), p === 0);
    });
  }

  // 各家手牌（背）与副露
  const back = (x, y, w, h) => {
    ctx.fillStyle = mix(char.primaryColor, '#222', 0.6);
    roundRect(ctx, x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(217,179,106,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  };
  // 上家(2) 顶部
  back(W / 2 - 60, 16, 120, 16);
  // 右家(1)
  back(W - 28, H / 2 - 60, 16, 120);
  // 左家(3)
  back(12, H / 2 - 60, 16, 120);
  // 副露
  snap.melds.forEach((m, p) => {
    if (!m.length) return;
    const baseX = p === 2 ? W / 2 - 80 : p === 1 ? W - 60 : p === 3 ? 30 : W / 2 - 80;
    const baseY = p === 2 ? 36 : p === 1 ? H / 2 - 80 : p === 3 ? H / 2 - 80 : H - 40;
    let x = baseX, y = baseY;
    m.forEach((group) => group.forEach((t) => {
      drawMiniTile(ctx, x, y, 18, tileLabel(t), false);
      x += 20;
    }));
    x = baseX;
  });

  // 当前回合高亮
  const tp = snap.turn;
  const ring = (x, y) => {
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.stroke();
  };
  if (tp === 2) ring(W / 2, 30);
  else if (tp === 1) ring(W - 18, H / 2);
  else if (tp === 3) ring(18, H / 2);
  else if (tp === 0) ring(W / 2, H - 18);
}

function drawMiniTile(ctx, x, y, s, label, face) {
  ctx.fillStyle = face ? '#f3ecd8' : mix('#888', '#222', 0.4);
  roundRect(ctx, x, y, s - 2, s - 2, 3); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.font = `${Math.floor(s * 0.5)}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + (s - 2) / 2, y + (s - 2) / 2);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function mix(hex, hex2, t) {
  const a = parse(hex), b = parse(hex2);
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}
function parse(hex) {
  const c = hex.replace('#', '');
  const n = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
