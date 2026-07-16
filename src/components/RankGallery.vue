<script setup>
import { computed } from 'vue';
import { state, RANKS, COLLECTION_SETS, activeSets } from '../store/game.js';

const groups = computed(() => {
  const byTier = {};
  for (const r of RANKS) (byTier[r.tier] ||= []).push(r);
  return Object.entries(byTier);
});

function statusOf(index) {
  if (index < state.rankIndex) return 'done';
  if (index === state.rankIndex) return 'current';
  return 'locked';
}
function starsOf(index) {
  // 当前段显示当前星；已超越的段显示满星
  if (index < state.rankIndex) return 5;
  if (index === state.rankIndex) return state.rankStars;
  return 0;
}

// 成套收集进度
const active = computed(() => activeSets());
function setProgress(s) {
  const got = s.members.filter((id) => state.chars[id] && state.chars[id].owned).length;
  return `${got}/${s.members.length}`;
}
function setDone(s) {
  return s.members.every((id) => state.chars[id] && state.chars[id].owned);
}
</script>

<template>
  <div class="gallery">
    <div class="g-head">
      <h2>段位图鉴</h2>
      <p class="g-sub">当前：<b>{{ RANKS[state.rankIndex].name }}</b> · {{ state.rankStars }}/5 ★ · 历史最高 {{ RANKS[Math.max(0, state.rankIndex)].name }}</p>
      <p class="g-tip">集齐「四大美人」或「福禄寿」成套角色，对局胜利额外星级与金币加成（已成套会自动生效）。</p>
    </div>

    <!-- 成套收集加成 -->
    <div class="sets">
      <div v-for="s in COLLECTION_SETS" :key="s.id" class="set-card" :class="{ on: setDone(s) }">
        <span class="set-name">{{ s.name }}</span>
        <span class="set-prog">{{ setProgress(s) }}</span>
        <span class="set-bonus">金币 +{{ Math.round(s.goldMul * 100) }}% · 星级 +{{ s.starBonus }}</span>
        <span class="set-flag" v-if="setDone(s)">已激活</span>
      </div>
    </div>

    <!-- 扁平列表：12 段可视化 -->
    <div class="flat">
      <div v-for="(r, index) in RANKS" :key="r.id"
           class="rank-card" :class="statusOf(index)">
        <div class="rc-top">
          <span class="rc-name">{{ r.name }}</span>
          <span class="rc-tier">{{ r.tier }}</span>
        </div>
        <div class="rc-stars">
          <span v-for="s in 5" :key="s" class="star" :class="{ on: s <= starsOf(index) }">★</span>
        </div>
        <div class="rc-reward">
          升段奖励：💎 {{ (index + 1) * 20 }} · 碎片 +5 · 头像框
        </div>
        <div class="rc-flag" v-if="statusOf(index) === 'current'">当前段位</div>
        <div class="rc-flag locked" v-else-if="statusOf(index) === 'locked'">未解锁</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gallery { height: 100%; overflow-y: auto; padding: 16px 20px; scrollbar-width: thin; scrollbar-color: rgba(217,179,106,0.45) transparent; }
.gallery::-webkit-scrollbar { width: 10px; }
.gallery::-webkit-scrollbar-thumb { background: rgba(217,179,106,0.45); border-radius: 6px; border: 2px solid transparent; background-clip: padding-box; }
.g-head h2 { color: var(--gold-soft); letter-spacing: 2px; }
.g-sub { color: var(--text); margin: 6px 0; }
.g-sub b { color: var(--gold); }
.g-tip { color: var(--text-dim); font-size: 13px; }
.sets { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 14px; }
.set-card {
  display: flex; align-items: center; gap: 10px;
  background: rgba(28,32,46,0.7); border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px; padding: 10px 14px;
}
.set-card.on { border-color: var(--gold); box-shadow: 0 0 16px rgba(217,179,106,0.35); }
.set-name { font-weight: 700; color: var(--text); }
.set-prog { color: var(--gold); font-size: 14px; }
.set-bonus { color: var(--text-dim); font-size: 12px; }
.set-flag { font-size: 10px; padding: 2px 7px; border-radius: 6px; background: var(--gold); color: #1a1a1a; font-weight: 700; }
.tier-title { color: var(--gold); margin: 16px 0 8px; font-size: 15px; }

.flat { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; margin-top: 14px; }
.rank-card {
  background: rgba(28,32,46,0.7); border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px; padding: 12px; position: relative; transition: transform .15s ease;
}
.rank-card.current { border-color: var(--gold); box-shadow: 0 0 18px rgba(217,179,106,0.4); }
.rank-card.done { opacity: .85; }
.rank-card.locked { opacity: .5; }
.rc-top { display: flex; justify-content: space-between; align-items: center; }
.rc-name { font-weight: 700; color: var(--text); }
.rc-tier { font-size: 11px; color: var(--text-dim); }
.rc-stars { margin: 8px 0; font-size: 18px; letter-spacing: 2px; }
.star { color: rgba(255,255,255,0.15); }
.star.on { color: var(--gold); text-shadow: 0 0 8px rgba(217,179,106,0.7); }
.rc-reward { font-size: 12px; color: var(--text-dim); }
.rc-flag { position: absolute; top: 8px; right: 8px; font-size: 10px; padding: 2px 6px; border-radius: 6px; background: var(--gold); color: #1a1a1a; font-weight: 700; }
.rc-flag.locked { background: rgba(255,255,255,0.12); color: var(--text-dim); }
</style>
