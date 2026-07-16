// 轻量粒子层：按角色主色/品质梯度生成环境粒子，受 simplify 开关节制。
// 纯视觉覆盖，不影响回合状态机。
export function createParticles(char, simplify) {
  if (simplify) return [];
  const tierCount = { '普通': 18, '史诗': 38, '典藏': 64 };
  const n = tierCount[char.tier] != null ? tierCount[char.tier] : 18;
  const arr = [];
  for (let i = 0; i < n; i++) {
    arr.push({
      x: Math.random(), y: Math.random(),
      r: 1 + Math.random() * 2.5,
      vy: 0.0006 + Math.random() * 0.0012,
      vx: (Math.random() - 0.5) * 0.0006,
      a: 0.25 + Math.random() * 0.5,
      ph: Math.random() * Math.PI * 2
    });
  }
  return arr;
}

export function stepParticles(arr, dt) {
  for (const p of arr) {
    p.y -= p.vy * dt;
    p.x += p.vx * dt + Math.sin(p.ph + p.y * 6) * 0.0002 * dt;
    if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
    if (p.x < -0.05) p.x = 1.05;
    if (p.x > 1.05) p.x = -0.05;
  }
}

export function drawParticles(ctx, arr, w, h, color) {
  ctx.save();
  for (const p of arr) {
    ctx.globalAlpha = p.a;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
