import { tileKey } from './tiles.js';

// 发牌：每人 13 张，庄家(0 号)再摸 1 张起手 14 张；返回 { hands, wall }
export function deal(deck) {
  const hands = [[], [], [], []];
  const d = deck.slice();
  for (let i = 0; i < 13; i++) {
    for (let p = 0; p < 4; p++) hands[p].push(d.pop());
  }
  hands[0].push(d.pop()); // 庄家补一张
  sortHand(hands[0]);
  return { hands, wall: d };
}

export function sortHand(hand) {
  hand.sort((a, b) => {
    if (a.suit !== b.suit) return a.suit < b.suit ? -1 : 1;
    return a.rank - b.rank;
  });
  return hand;
}

export function toCounts(tiles) {
  const c = {};
  for (const t of tiles) {
    const k = tileKey(t);
    c[k] = (c[k] || 0) + 1;
  }
  return c;
}

// 14 张能否拆成若干面子（递归）
function canFormMelds(counts) {
  const keys = Object.keys(counts).filter((k) => counts[k] > 0);
  if (keys.length === 0) return true;
  const k = keys[0];
  const suit = k[0];
  const rank = +k.slice(1);

  // 刻子
  if (counts[k] >= 3) {
    counts[k] -= 3;
    const ok = canFormMelds(counts);
    counts[k] += 3;
    if (ok) return true;
  }
  // 顺子（仅数牌，且起张 <=7）
  if (suit !== 'z' && rank <= 7) {
    const k1 = suit + (rank + 1);
    const k2 = suit + (rank + 2);
    if (counts[k1] > 0 && counts[k2] > 0) {
      counts[k]--; counts[k1]--; counts[k2]--;
      const ok = canFormMelds(counts);
      counts[k]++; counts[k1]++; counts[k2]++;
      if (ok) return true;
    }
  }
  return false;
}

// 胡牌判定：标准型(4面子+1将) 或 七对子
export function isWinning(tiles14) {
  if (tiles14.length !== 14) return false;
  const counts = toCounts(tiles14);

  // 七对子
  let pairs = 0;
  let sevenOk = true;
  for (const k in counts) {
    if (counts[k] % 2 !== 0) { sevenOk = false; break; }
    pairs += counts[k] / 2;
  }
  if (sevenOk && pairs === 7) return { type: 'qidui' };

  // 标准型：枚举将牌
  for (const k in counts) {
    if (counts[k] >= 2) {
      counts[k] -= 2;
      const ok = canFormMelds(counts);
      counts[k] += 2;
      if (ok) return { type: 'standard' };
    }
  }
  return false;
}

export function canPong(hand, tile) {
  return hand.filter((t) => tileKey(t) === tileKey(tile)).length >= 2;
}
export function canKong(hand, tile) {
  return hand.filter((t) => tileKey(t) === tileKey(tile)).length >= 3;
}
// 吃：仅数牌，返回可吃的组合（每组为另两张 key）
export function canChow(hand, tile) {
  if (tile.suit === 'z') return [];
  const r = tile.rank;
  const have = new Set(hand.map(tileKey));
  const s = tile.suit;
  const opts = [];
  if (r >= 3 && have.has(s + (r - 2)) && have.has(s + (r - 1))) opts.push([s + (r - 2), s + (r - 1)]);
  if (r >= 2 && r <= 8 && have.has(s + (r - 1)) && have.has(s + (r + 1))) opts.push([s + (r - 1), s + (r + 1)]);
  if (r <= 7 && have.has(s + (r + 1)) && have.has(s + (r + 2))) opts.push([s + (r + 1), s + (r + 2)]);
  return opts;
}
