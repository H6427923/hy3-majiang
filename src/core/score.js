import { tileKey } from './tiles.js';
import { toCounts } from './rules.js';

// 依据 14 张和牌（含和牌张）计算番数与金币。演示版覆盖主流番型，可扩展。
export function scoreHand(tiles14, winType) {
  const counts = toCounts(tiles14);
  const keys = Object.keys(counts);
  let fan = 1; // 平胡底番
  const detail = ['平胡'];

  const isAllSameSuit = keys.every((k) => k[0] === keys[0][0] && k[0] !== 'z');
  const hasHonor = keys.some((k) => k[0] === 'z');

  // 清一色
  if (isAllSameSuit) { fan += 6; detail.push('清一色'); }

  // 七对子
  if (winType === 'qidui') { fan += 3; detail.push('七对子'); }

  // 大三元（中发白 各 >=3）
  if (['z5', 'z6', 'z7'].every((k) => (counts[k] || 0) >= 3)) {
    fan += 8; detail.push('大三元');
  }
  // 大四喜（东南西北 各 >=3）
  if (['z1', 'z2', 'z3', 'z4'].every((k) => (counts[k] || 0) >= 3)) {
    fan += 13; detail.push('大四喜');
  }

  // 对对胡：所有牌成刻（含将），即无顺子结构（弱化判定：每种 key 数量为 2 或 3/4）
  const allTriplet = keys.every((k) => counts[k] >= 2 && counts[k] !== 1);
  if (allTriplet && winType === 'standard') { fan += 4; detail.push('对对胡'); }

  // 金币：底分 50 × 番数（可叠加角色金币加成在外部）
  const base = 50;
  const gold = base * fan;
  return { fan, gold, detail };
}
