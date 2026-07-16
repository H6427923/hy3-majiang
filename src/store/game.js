import { reactive, ref } from 'vue';
import { loadJSON, saveJSON } from './storage.js';
import { CHARACTERS, getChar } from '../config/characters.js';

// 购买价目（钻石）/ 重复购买转化碎片数
const PRICES = {
  '普通': { diamond: 30, repeatFrag: 5 },
  '史诗': { diamond: 80, repeatFrag: 10 },
  '典藏': { diamond: 200, repeatFrag: 20 }
};
export function priceOf(id) { return PRICES[getChar(id).tier]; }
export function upgradeNeed(id) {
  const rec = state.chars[id];
  const c = getChar(id);
  return Math.round(c.upgradeFragsNeeded * Math.pow(1.6, rec.level - 1));
}
export function buyChar(id) {
  const c = getChar(id);
  const p = PRICES[c.tier];
  const rec = state.chars[id];
  if (state.diamonds < p.diamond) return { ok: false, msg: '钻石不足' };
  state.diamonds -= p.diamond;
  if (!rec.owned) rec.owned = true;
  else rec.frags += p.repeatFrag;
  persist();
  return { ok: true, owned: rec.owned, frags: rec.frags };
}
export function upgradeChar(id) {
  const rec = state.chars[id];
  if (!rec.owned) return { ok: false, msg: '尚未拥有' };
  const need = upgradeNeed(id);
  if (rec.frags < need) return { ok: false, msg: '升级碎片不足', need, have: rec.frags };
  rec.frags -= need;
  rec.level += 1;
  persist();
  return { ok: true, level: rec.level, need };
}
export function selectChar(id) {
  if (state.chars[id] && state.chars[id].owned) {
    state.currentChar = id;
    persist();
    return true;
  }
  return false;
}

const SAVE_KEY = 'mahjong_save_v1';

// 段位结构：四大区间 12 段，每段 1-5 星
export const RANKS = [
  { id: 'rookie', name: '初学菜鸟', tier: '新手' },
  { id: 'apprentice', name: '入门学徒', tier: '新手' },
  { id: 'scholar', name: '棋牌小生', tier: '新手' },
  { id: 'wanderer', name: '江湖棋客', tier: '进阶' },
  { id: 'urban', name: '市井达人', tier: '进阶' },
  { id: 'elegant', name: '风雅名士', tier: '进阶' },
  { id: 'tycoon', name: '金玉财主', tier: '高阶' },
  { id: 'official', name: '天官贤士', tier: '高阶' },
  { id: 'beauty', name: '绝代佳人', tier: '高阶' },
  { id: 'dragon', name: '龙雀尊者', tier: '顶阶' },
  { id: 'immortal', name: '仙途道尊', tier: '顶阶' },
  { id: 'supreme', name: '雀神至尊', tier: '顶阶' }
];

// 成套收集加成：集齐指定系列全部角色 → 对局额外金币倍率 + 星级加成（玩法-美术联动）
export const COLLECTION_SETS = [
  { id: 'beauties', name: '四大美人', members: ['diaochan', 'xishi', 'wangzhaojun', 'yangyuhuan'], goldMul: 0.10, starBonus: 1 },
  { id: 'fulushou', name: '福禄寿', members: ['fu', 'lu', 'shou'], goldMul: 0.10, starBonus: 1 },
];
export function activeSets() {
  return COLLECTION_SETS.filter((s) => s.members.every((id) => state.chars[id] && state.chars[id].owned));
}
export function setGoldBonus() {
  return activeSets().reduce((sum, s) => sum + s.goldMul, 0);
}
export function setStarBonus() {
  return activeSets().reduce((sum, s) => sum + s.starBonus, 0);
}
// 金币总倍率 = 1 + 当前角色加成 + 成套加成
export function goldMultiplier() {
  const cur = getChar(state.currentChar);
  return 1 + cur.goldBonus + setGoldBonus();
}

function defaultSave() {
  const chars = {};
  for (const c of CHARACTERS) chars[c.id] = { owned: false, level: 1, frags: 0 };
  return {
    coins: 1000,
    diamonds: 50,
    rankIndex: 0,
    rankStars: 0,
    chars,
    currentChar: CHARACTERS[0].id,
    signDays: 0,
    simplifyEffects: false,
    history: []
  };
}

export const state = reactive(loadJSON(SAVE_KEY, defaultSave()));

// 确保新角色字段存在（配置扩展时兼容旧存档）
for (const c of CHARACTERS) {
  if (!state.chars[c.id]) state.chars[c.id] = { owned: false, level: 1, frags: 0 };
}

export function persist() {
  saveJSON(SAVE_KEY, JSON.parse(JSON.stringify(state)));
}

export function rankOf() {
  return RANKS[state.rankIndex];
}

// 难度由段位推导
export function difficultyByRank() {
  const idx = state.rankIndex;
  if (idx <= 2) return 'casual';
  if (idx <= 5) return 'normal';
  return 'master';
}

// 升段庆祝事件（App 监听后播放全屏动画）
export const rankUpEvent = ref(null);

export function addResult({ win, fan, gold }) {
  const before = state.rankIndex;
  if (win) {
    state.coins += gold;
    // 星级：番越高越多；高段位失败扣星，低段位不扣（叠加成套收集加成）
    const gain = Math.max(1, Math.floor(fan / 2)) + setStarBonus();
    state.rankStars += gain;
    while (state.rankStars > 5) {
      state.rankStars -= 5;
      if (state.rankIndex < RANKS.length - 1) state.rankIndex++;
    }
  } else {
    if (state.rankIndex >= 6) {
      state.rankStars = Math.max(0, state.rankStars - 1);
    }
  }
  state.history.push({ t: Date.now(), win, fan, gold });
  if (state.history.length > 50) state.history.shift();

  if (state.rankIndex > before) {
    // 升段奖励：钻石 + 通用碎片 + 限定头像框
    const reward = { diamonds: state.rankIndex * 20, frags: 5, frame: `frame_${RANKS[state.rankIndex].id}` };
    state.diamonds += reward.diamonds;
    state.chars[state.currentChar].frags += reward.frags;
    rankUpEvent.value = { from: before, to: state.rankIndex, reward, name: RANKS[state.rankIndex].name };
  }
  persist();
}
