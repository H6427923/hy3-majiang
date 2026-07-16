import { buildDeck, shuffle, tileKey } from './tiles.js';
import {
  deal, sortHand, isWinning, canPong, canKong, canChow
} from './rules.js';
import { scoreHand } from './score.js';
import { aiChooseDiscard, aiShouldWin, aiCanPong, aiCanKong } from './ai.js';

// 对局状态机。UI 只负责渲染与转发人类操作；AI 回合由 uiStep() 驱动。
export class Engine {
  constructor(opts = {}) {
    this.difficulty = opts.difficulty || 'casual';
    this.reset();
  }

  reset() {
    const { hands, wall } = deal(shuffle(buildDeck()));
    this.hands = hands;            // 每家手牌（人类为 0 号）
    this.wall = wall;              // 牌墙
    this.melds = [[], [], [], []]; // 副露（碰/杠）
    this.discards = [[], [], [], []];
    this.turn = 0;
    this.phase = 'humanDiscard';   // 庄家(人类)起手 14 张，等待出牌
    this.lastDiscard = null;       // { player, tile }
    this.claims = null;            // 人类可宣告动作
    this.winner = null;            // { player, selfDraw, fan, gold, tiles, detail }
    this.log = [];
  }

  get wallCount() { return this.wall.length; }

  // 人类摸牌（轮到人类且需摸时调用）
  humanDraw() {
    if (this.phase !== 'humanDraw' || this.wall.length === 0) return;
    const t = this.wall.pop();
    this.hands[0].push(t);
    sortHand(this.hands[0]);
    this.phase = 'humanDiscard';
  }

  humanCanWin() {
    if (this.phase !== 'humanDiscard') return false;
    return !!isWinning(this.hands[0]);
  }
  humanCanSelfDraw() { return this.humanCanWin(); }

  // 人类自摸胡牌
  humanSelfWin() {
    if (this.phase !== 'humanDiscard' || !this.humanCanWin()) return;
    this._setWin(0, true, this.hands[0].slice());
  }

  // 人类出牌
  humanDiscard(tile) {
    if (this.phase !== 'humanDiscard') return;
    const i = this.hands[0].findIndex((t) => tileKey(t) === tileKey(tile));
    if (i < 0) return;
    const [t] = this.hands[0].splice(i, 1);
    this.discards[0].push(t);
    this.lastDiscard = { player: 0, tile: t };
    this._resolveClaims(0);
  }

  // 人类宣告：pong / kong / chow / hu / pass
  humanClaim(type) {
    if (this.phase !== 'humanClaim' || !this.claims || !this.claims[type]) return;
    const t = this.lastDiscard.tile;
    const from = this.lastDiscard.player;
    if (type === 'hu') { this._setWin(0, false, [...this.hands[0], t]); return; }
    // 从手牌移除相应牌
    const need = type === 'kong' ? 3 : 2;
    const removed = [];
    for (let n = 0; n < need; n++) {
      const i = this.hands[0].findIndex((x) => tileKey(x) === tileKey(t));
      removed.push(this.hands[0].splice(i, 1)[0]);
    }
    if (type === 'chow') {
      // chow 用 claims.chow 选中的另两张
      const combo = this.claims.chow[0];
      for (const k of combo) {
        const i = this.hands[0].findIndex((x) => tileKey(x) === k);
        removed.push(this.hands[0].splice(i, 1)[0]);
      }
      this.melds[0].push([...removed, t]);
    } else {
      this.melds[0].push([...removed, t]);
    }
    this.lastDiscard = null;
    this.claims = null;
    if (type === 'kong') this.hands[0].push(this.wall.pop()); // 杠后补摸
    sortHand(this.hands[0]);
    this.turn = 0;
    this.phase = 'humanDiscard';
  }

  humanPass() {
    if (this.phase !== 'humanClaim') return;
    this.claims = null;
    this.lastDiscard = null;
    this._advanceAfterDiscard();
  }

  // AI 回合推进（UI 用 setTimeout 循环调用，直到 phase 变为人类交互或结束）
  aiStep() {
    if (this.phase === 'over') return;
    const p = this.turn;
    if (p === 0) return; // 不应由 AI 处理人类

    if (this.phase === 'draw') {
      if (this.wall.length === 0) { this._drawGame(); return; }
      const t = this.wall.pop();
      this.hands[p].push(t);
      sortHand(this.hands[p]);
      // 自摸判定
      if (aiShouldWin(this.hands[p], this.difficulty)) {
        this._setWin(p, true, this.hands[p].slice());
        return;
      }
      this.phase = 'discard';
      return;
    }

    if (this.phase === 'discard') {
      const t = aiChooseDiscard(this.hands[p], this.difficulty);
      const i = this.hands[p].findIndex((x) => tileKey(x) === tileKey(t));
      this.hands[p].splice(i, 1);
      this.discards[p].push(t);
      this.lastDiscard = { player: p, tile: t };
      this._resolveClaims(p);
      return;
    }
  }

  // 解析一次出牌后的吃碰杠胡宣告
  _resolveClaims(discarder) {
    // 收集各家资格
    const elig = [];
    for (let p = 0; p < 4; p++) {
      if (p === discarder) continue;
      const hand = this.hands[p];
      const t = this.lastDiscard.tile;
      const e = { p, hu: false, pong: false, kong: false, chow: null };
      const testWin = isWinning([...hand, t]);
      if (testWin) e.hu = true;
      if (canPong(hand, t)) e.pong = true;
      if (canKong(hand, t)) e.kong = true;
      if (p === 0 && discarder === 3) { // 人类只能吃上家(3号)打出的牌
        const c = canChow(hand, t);
        if (c.length) e.chow = c;
      }
      if (e.hu || e.pong || e.kong || e.chow) elig.push(e);
    }
    // 人类资格优先弹窗
    const human = elig.find((e) => e.p === 0);
    if (human) {
      this.claims = { hu: human.hu, pong: human.pong, kong: human.kong, chow: human.chow };
      this.phase = 'humanClaim';
      return;
    }
    // AI 自动宣告：胡 > 杠/碰
    for (const e of elig) {
      if (e.p === 0) continue;
      if (e.hu && aiShouldWin([...this.hands[e.p], this.lastDiscard.tile], this.difficulty)) {
        this._setWin(e.p, false, [...this.hands[e.p], this.lastDiscard.tile]);
        return;
      }
      if ((e.kong && aiCanKong(this.hands[e.p], this.lastDiscard.tile, this.difficulty)) ||
          (e.pong && aiCanPong(this.hands[e.p], this.lastDiscard.tile, this.difficulty))) {
        const t = this.lastDiscard.tile;
        const need = e.kong ? 3 : 2;
        const removed = [];
        for (let n = 0; n < need; n++) {
          const i = this.hands[e.p].findIndex((x) => tileKey(x) === tileKey(t));
          removed.push(this.hands[e.p].splice(i, 1)[0]);
        }
        this.melds[e.p].push([...removed, t]);
        if (e.kong) this.hands[e.p].push(this.wall.pop());
        sortHand(this.hands[e.p]);
        this.turn = e.p;
        this.lastDiscard = null;
        this.phase = 'discard';
        return;
      }
    }
    this._advanceAfterDiscard();
  }

  _advanceAfterDiscard() {
    const next = (this.lastDiscard ? this.lastDiscard.player : this.turn) + 1;
    this.turn = next % 4;
    this.lastDiscard = null;
    if (this.wall.length === 0) { this._drawGame(); return; }
    if (this.turn === 0) this.phase = 'humanDraw';
    else this.phase = 'draw';
  }

  _setWin(player, selfDraw, tiles14) {
    const win = isWinning(tiles14);
    const sc = scoreHand(tiles14, win ? win.type : 'standard');
    this.winner = {
      player, selfDraw,
      fan: sc.fan, gold: sc.gold, detail: sc.detail,
      tiles: tiles14
    };
    this.phase = 'over';
  }

  _drawGame() {
    this.winner = { player: -1, draw: true };
    this.phase = 'over';
  }

  // 快照（供 UI/渲染读取）
  snapshot() {
    return {
      hands: this.hands,
      melds: this.melds,
      discards: this.discards,
      turn: this.turn,
      phase: this.phase,
      claims: this.claims,
      winner: this.winner,
      wallCount: this.wall.length,
      lastDiscard: this.lastDiscard
    };
  }
}
