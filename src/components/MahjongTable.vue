<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue';
import { Engine } from '../core/engine.js';
import { tileLabel, tileKey } from '../core/tiles.js';
import { drawTable } from '../render/table.js';
import CharacterPortrait from './CharacterPortrait.vue';
import { createParticles, stepParticles, drawParticles } from '../render/particles.js';
import { state, addResult, persist, difficultyByRank, goldMultiplier, activeSets, setGoldBonus, setStarBonus } from '../store/game.js';
import { getChar } from '../config/characters.js';
import { getPortrait, getTable, getProp } from '../assets/placeholder.js';

const emit = defineEmits(['exit']);
const canvasRef = ref(null);
let engine = null;
const snap = ref(null);
const resultApplied = ref(false);

const currentChar = computed(() => getChar(state.currentChar));
const tableSrc = computed(() => getTable(currentChar.value));
const propSrc = computed(() => getProp(currentChar.value));
const setBonusText = computed(() => {
  const sets = activeSets();
  if (!sets.length) return '';
  return `成套加成：${sets.map((s) => s.name).join('+')} 金币 +${Math.round(setGoldBonus() * 100)}% · 星级 +${setStarBonus()}`;
});
const result = ref(null);

let raf = null;
let lastTs = 0;
let particles = [];

function renderCanvas() {
  if (!canvasRef.value || !snap.value) return;
  const cv = canvasRef.value;
  drawTable(cv, snap.value, currentChar.value);
  if (particles.length) {
    drawParticles(cv.getContext('2d'), particles, cv.width, cv.height, currentChar.value.primaryColor);
  }
}

function loop(ts) {
  const dt = Math.min(48, ts - lastTs || 16);
  lastTs = ts;
  stepParticles(particles, dt);
  renderCanvas();
  raf = requestAnimationFrame(loop);
}

function startLoop() {
  if (raf) cancelAnimationFrame(raf);
  particles = createParticles(currentChar.value, state.simplifyEffects);
  if (state.simplifyEffects) {
    // 特效简化：仅静态绘制，不启动动画循环（降低显存/CPU）
    renderCanvas();
    return;
  }
  lastTs = performance.now();
  raf = requestAnimationFrame(loop);
}

function refresh() {
  snap.value = engine.snapshot();
}

function drive() {
  if (!engine) return;
  if (engine.phase === 'over') { showResult(); return; }
  if (engine.phase === 'humanDraw') { engine.humanDraw(); refresh(); return; }
  if (engine.turn !== 0 && (engine.phase === 'draw' || engine.phase === 'discard')) {
    setTimeout(() => { engine.aiStep(); refresh(); drive(); }, 650);
    return;
  }
  // 人类交互中等：等待点击
}

function startGame() {
  engine = new Engine({ difficulty: difficultyByRank() });
  resultApplied.value = false;
  result.value = null;
  refresh();
  startLoop();
  drive();
}

function onDiscard(tile) {
  if (engine.phase !== 'humanDiscard') return;
  engine.humanDiscard(tile);
  refresh(); drive();
}
function onSelfWin() {
  if (!engine.humanCanWin()) return;
  engine.humanSelfWin();
  refresh(); drive();
}
function onClaim(type) {
  if (engine.phase !== 'humanClaim') return;
  if (type === 'pass') engine.humanPass();
  else engine.humanClaim(type);
  refresh(); drive();
}

function showResult() {
  if (resultApplied.value) return;
  resultApplied.value = true;
  const w = engine.winner;
  if (w && w.player === 0) {
    const gold = Math.round(w.gold * goldMultiplier());
    addResult({ win: true, fan: w.fan, gold });
    result.value = { win: true, fan: w.fan, gold, detail: w.detail };
  } else if (w && w.player === -1) {
    result.value = { draw: true };
  } else {
    addResult({ win: false, fan: 0, gold: 0 });
    result.value = { win: false, name: getChar(state.currentChar).name };
  }
}

onMounted(startGame);
onUnmounted(() => { if (raf) cancelAnimationFrame(raf); });

// 特效简化开关实时生效：重建粒子/启停动画
watch(() => state.simplifyEffects, () => startLoop());


const hand0 = computed(() => (snap.value ? snap.value.hands[0] : []));
const canSelfWin = computed(() => engine && engine.humanCanWin());
</script>

<template>
  <div class="table-wrap">
    <div class="table-top">
      <button class="ghost" @click="emit('exit')">← 返回</button>
      <span class="char-tag">上阵：{{ currentChar.name }}</span>
      <span class="diff">难度：{{ engine && engine.difficulty }}</span>
      <button @click="startGame">重开一局</button>
    </div>

    <!-- 牌桌层叠：专属牌桌底图 → Canvas（半透明基底+牌局）→ 道具装饰 -->
    <div class="board-stack">
      <img v-if="tableSrc" class="table-bg" :src="tableSrc" alt="">
      <canvas ref="canvasRef" width="760" height="520" class="board"></canvas>
      <img v-if="propSrc" class="prop-deco" :src="propSrc" alt="">
    </div>

    <!-- 人类操作区（DOM 最高层，不遮挡） -->
    <div class="hand-area" v-if="snap && snap.phase === 'humanDiscard'">
      <div class="hand">
        <button
          v-for="(t, i) in hand0"
          :key="tileKey(t) + i"
          class="htile"
          @click="onDiscard(t)"
        >{{ tileLabel(t) }}</button>
      </div>
      <div class="actions">
        <button v-if="canSelfWin" class="win" @click="onSelfWin">自摸 / 胡</button>
      </div>
    </div>

    <div class="claim-area" v-if="snap && snap.phase === 'humanClaim'">
      <span class="claim-tip">可宣告：</span>
      <button v-if="snap.claims.hu" class="win" @click="onClaim('hu')">胡</button>
      <button v-if="snap.claims.pong" @click="onClaim('pong')">碰</button>
      <button v-if="snap.claims.kong" @click="onClaim('kong')">杠</button>
      <button v-if="snap.claims.chow" @click="onClaim('chow')">吃</button>
      <button class="ghost" @click="onClaim('pass')">过</button>
    </div>

    <div class="result" v-if="result">
      <img v-if="tableSrc" class="result-bg" :src="tableSrc" alt="">
      <img v-if="propSrc" class="result-prop" :src="propSrc" alt="">
      <div class="result-card">
        <div class="result-portrait-wrap"><CharacterPortrait :char="currentChar" mode="portrait" :loop="true" /></div>
        <h2 v-if="result.win">🎉 胜利！</h2>
        <h2 v-else-if="result.draw">🀄 荒庄</h2>
        <h2 v-else>💧 惜败</h2>
        <p v-if="result.win">番型：{{ result.detail.join(' / ') }} · 番数 {{ result.fan }} · 获得金币 <b>+{{ result.gold }}</b></p>
        <p v-if="setBonusText" class="set-bonus">{{ setBonusText }}</p>
        <button class="win" @click="startGame">再来一局</button>
        <button class="ghost" @click="emit('exit')">返回大厅</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.table-wrap { display: flex; flex-direction: column; height: 100%; padding: 12px; gap: 10px; }
.table-top { display: flex; align-items: center; gap: 14px; }
.table-top .char-tag { color: var(--gold-soft); }
.table-top .diff { color: var(--text-dim); font-size: 13px; }
.board-stack {
  position: relative; width: 100%; max-width: 760px; margin: 0 auto;
  aspect-ratio: 760 / 520; height: auto; max-height: 56vh;
  border-radius: 16px; overflow: hidden;
}
.table-bg {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  object-fit: cover;
}
.board {
  position: relative; width: 100%; height: 100%;
  border-radius: 16px; background: transparent; display: block;
}
.prop-deco {
  position: absolute; right: 8px; bottom: 8px;
  width: 80px; height: 80px;
  object-fit: contain; pointer-events: none;
  filter: drop-shadow(0 4px 10px rgba(0,0,0,.5));
}
.hand-area { display: flex; flex-direction: column; gap: 8px; align-items: center; }
.hand { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
.htile {
  min-width: 40px; padding: 10px 6px; font-size: 16px; font-weight: 700;
  background: linear-gradient(180deg, #f3ecd8, #d9cfb0); color: #2a2418;
  border: 1px solid #b9a86a; border-radius: 8px;
}
.htile:hover { transform: translateY(-4px); box-shadow: 0 6px 16px rgba(217,179,106,.4); }
.actions { display: flex; gap: 10px; }
.claim-area { display: flex; gap: 10px; align-items: center; justify-content: center; }
.claim-tip { color: var(--text-dim); }
.win { background: linear-gradient(180deg, rgba(217,179,106,.35), rgba(217,179,106,.12)); color: var(--gold-soft); font-weight: 700; }
.ghost { opacity: .8; }
.result {
  position: fixed; inset: 0; display: grid; place-items: center;
  background: rgba(0,0,0,.6); backdrop-filter: blur(4px); z-index: 50; overflow: hidden;
}
.result-bg {
  position: absolute; inset: -10%; width: 120%; height: 120%;
  object-fit: cover; opacity: .16; filter: blur(12px) saturate(1.2);
}
.result-prop {
  position: absolute; right: 7%; bottom: 9%;
  width: 96px; height: 96px; object-fit: contain;
  filter: drop-shadow(0 4px 14px rgba(217,179,106,.5));
}
.result-portrait-wrap {
  width: 130px; height: 188px; border-radius: 12px; overflow: hidden;
  margin: 0 auto 4px; box-shadow: 0 0 22px rgba(217,179,106,.3);
}
.result-card {
  position: relative;
  background: var(--panel); border: 1px solid var(--panel-border); border-radius: 16px;
  padding: 28px 36px; text-align: center; display: flex; flex-direction: column; gap: 14px;
}
.set-bonus { color: var(--gold); font-size: 13px; }
.result-card h2 { color: var(--gold-soft); }
.result-card b { color: var(--gold); }
</style>
