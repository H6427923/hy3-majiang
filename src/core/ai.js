import { tileKey, tileLabel } from './tiles.js';
import { isWinning, canPong, canKong } from './rules.js';

// 三档难度参数
export const AI_TIERS = {
  casual: { winRate: 0.35, pong: false, smartDiscard: false },
  normal: { winRate: 0.75, pong: true, smartDiscard: true },
  master: { winRate: 1.0, pong: true, smartDiscard: true }
};

// 单张“价值”：相邻/同种越多越高；孤张字牌/幺九最低
function tileValue(t, hand) {
  if (t.suit === 'z') {
    const cnt = hand.filter((h) => tileKey(h) === tileKey(t)).length;
    return cnt >= 2 ? 6 : 1;
  }
  let v = 2;
  const r = t.rank;
  const same = hand.filter((h) => h.suit === t.suit && h.rank === r).length;
  if (same >= 2) v += 4;
  if (r >= 2 && hand.some((h) => h.suit === t.suit && h.rank === r - 1)) v += 2;
  if (r <= 8 && hand.some((h) => h.suit === t.suit && h.rank === r + 1)) v += 2;
  if (r >= 3 && hand.some((h) => h.suit === t.suit && h.rank === r - 2)) v += 1;
  if (r <= 7 && hand.some((h) => h.suit === t.suit && h.rank === r + 2)) v += 1;
  return v;
}

// AI 选弃牌：丢弃价值最低的牌
export function aiChooseDiscard(hand, tier) {
  if (!AI_TIERS[tier].smartDiscard) {
    // 休闲：随机弃一张孤张优先
    const isolated = hand.filter((t) => tileValue(t, hand) <= 2);
    const pool = isolated.length ? isolated : hand;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  let worst = hand[0];
  let min = Infinity;
  for (const t of hand) {
    const v = tileValue(t, hand);
    if (v < min) { min = v; worst = t; }
  }
  return worst;
}

// AI 是否宣告胡牌（含难度概率）
export function aiShouldWin(hand14, tier) {
  if (!isWinning(hand14)) return false;
  return Math.random() < AI_TIERS[tier].winRate;
}

export function aiCanPong(hand, tile, tier) {
  return AI_TIERS[tier].pong && canPong(hand, tile);
}
export function aiCanKong(hand, tile, tier) {
  return AI_TIERS[tier].pong && canKong(hand, tile);
}

export { tileLabel };
