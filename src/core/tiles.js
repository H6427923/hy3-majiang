// 牌库模型：万(m)1-9 / 条(s)1-9 / 筒(p)1-9 / 字牌(z) 1-7(东南西北中发白) 各 4 张 = 136
export const WIND = { EAST: 1, SOUTH: 2, WEST: 3, NORTH: 4 };
export const DRAGON = { RED: 5, GREEN: 6, WHITE: 7 };

export function buildDeck() {
  const deck = [];
  for (let c = 0; c < 4; c++) {
    for (let r = 1; r <= 9; r++) {
      deck.push({ suit: 'm', rank: r });
      deck.push({ suit: 's', rank: r });
      deck.push({ suit: 'p', rank: r });
    }
    for (let r = 1; r <= 7; r++) deck.push({ suit: 'z', rank: r });
  }
  return deck;
}

export function tileKey(t) {
  return t.suit + t.rank;
}

export function tileLabel(t) {
  if (t.suit === 'z') {
    const z = ['东', '南', '西', '北', '中', '发', '白'];
    return z[t.rank - 1];
  }
  const m = { m: '万', s: '条', p: '筒' };
  return t.rank + m[t.suit];
}

// 公平洗牌（Fisher–Yates）
export function shuffle(deck) {
  const d = deck.slice();
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}
