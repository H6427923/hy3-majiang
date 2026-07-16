<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import MahjongTable from './components/MahjongTable.vue';
import ShopView from './components/ShopView.vue';
import RankGallery from './components/RankGallery.vue';
import { state, rankOf, rankUpEvent, activeSets } from './store/game.js';
import { getChar } from './config/characters.js';
import CharacterPortrait from './components/CharacterPortrait.vue';
import { getTable, getProp } from './assets/placeholder.js';

const view = ref('home'); // home | game | shop | rank
const settingsOpen = ref(false);
const cur = computed(() => getChar(state.currentChar));
const rankCharTable = computed(() => getTable(cur.value));
const rankCharProp = computed(() => getProp(cur.value));
const activeSetList = computed(() => activeSets());

// 升段全屏庆祝（占位动画，后续接繁华特效）
const showRankUp = ref(false);
let rankUpTimer = null;
watch(rankUpEvent, (v) => {
  if (v) {
    showRankUp.value = true;
    clearTimeout(rankUpTimer);
    rankUpTimer = setTimeout(() => { showRankUp.value = false; rankUpEvent.value = null; }, 2800);
  }
});

// 自动更新提示：监听主进程转发的 update-event
// payload: { status: 'checking'|'available'|'progress'|'downloaded'|'error', version?, percent?, message? }
const updateInfo = ref(null);
onMounted(() => {
  const api = window.api;
  if (api && typeof api.onUpdateEvent === 'function') {
    api.onUpdateEvent((payload) => { updateInfo.value = payload; });
  }
});
function installUpdate() {
  const api = window.api;
  if (api && typeof api.quitAndInstall === 'function') api.quitAndInstall();
}
</script>

<template>
  <div class="app-shell">
    <div class="topbar">
      <span class="title">雀神至尊</span>
      <span class="stat">💰 <b>{{ state.coins }}</b></span>
      <span class="stat">💎 <b>{{ state.diamonds }}</b></span>
      <span class="stat">段位 <b>{{ rankOf().name }}</b> · {{ state.rankStars }}★</span>
      <span class="spacer"></span>
      <button :class="{ on: view === 'home' }" @click="view = 'home'">大厅</button>
      <button :class="{ on: view === 'shop' }" @click="view = 'shop'">商城</button>
      <button :class="{ on: view === 'rank' }" @click="view = 'rank'">段位</button>
      <button :class="{ on: view === 'game' }" @click="view = 'game'">对局</button>
      <button class="gear" @click="settingsOpen = true" title="设置">⚙</button>
    </div>

    <!-- 自动更新提示：金色胶囊，无更新时不渲染，不遮挡核心操作 -->
    <div class="update-toast" v-if="updateInfo" :class="'st-' + updateInfo.status">
      <template v-if="updateInfo.status === 'checking'">
        <span>🔄 检查更新…</span>
      </template>
      <template v-else-if="updateInfo.status === 'available'">
        <span>🆕 新版本 v{{ updateInfo.version }}</span>
        <span class="dim">准备下载…</span>
      </template>
      <template v-else-if="updateInfo.status === 'progress'">
        <span>⬇️ 下载中 {{ updateInfo.percent }}%</span>
      </template>
      <template v-else-if="updateInfo.status === 'downloaded'">
        <span>✅ v{{ updateInfo.version }} 已就绪</span>
        <button class="upd-btn" @click="installUpdate">重启并更新</button>
      </template>
      <template v-else-if="updateInfo.status === 'error'">
        <span>⚠️ {{ updateInfo.message }}</span>
        <button class="upd-close" @click="updateInfo = null">✕</button>
      </template>
    </div>

    <div class="main-area">
      <div v-if="view === 'home'" class="home">
        <div class="hero">
          <div class="hero-img"><CharacterPortrait :char="cur" mode="portrait" /></div>
          <div class="hero-info">
            <h1>单机国标麻将</h1>
            <p>当前上阵：<b>{{ cur.name }}</b>（{{ cur.tier }}）</p>
            <p class="dim">金币加成 +{{ Math.round(cur.goldBonus * 100) }}% · 运气 +{{ Math.round(cur.luckBonus * 100) }}%</p>
            <p class="sets-line" v-if="activeSetList.length">
              <span class="set-chip" v-for="s in activeSetList" :key="s.id">✦ {{ s.name }} 金币+{{ Math.round(s.goldMul * 100) }}%</span>
            </p>
            <div class="hero-actions">
              <button class="primary" @click="view = 'game'">开始对局</button>
              <button @click="view = 'shop'">前往商城</button>
              <button @click="view = 'rank'">段位图鉴</button>
            </div>
          </div>
        </div>
        <p class="tip">提示：本版为功能优先占位版，美术为占位图，精修美术与繁华特效将在后续阶段接入。</p>
      </div>

      <MahjongTable v-else-if="view === 'game'" @exit="view = 'home'" />
      <ShopView v-else-if="view === 'shop'" />
      <RankGallery v-else-if="view === 'rank'" />
    </div>

    <!-- 升段全屏庆祝：联动当前角色美术 -->
    <div class="rankup-overlay" v-if="showRankUp && rankUpEvent">
      <img v-if="rankCharTable" class="rankup-bg" :src="rankCharTable" alt="">
      <img v-if="rankCharProp" class="rankup-prop" :src="rankCharProp" alt="">
      <div class="rankup-card">
        <div class="burst">✦</div>
        <div class="rankup-portrait-wrap"><CharacterPortrait :char="cur" mode="portrait" :loop="true" /></div>
        <h2>段位晋升！</h2>
        <p>恭喜晋升至 <b>{{ rankUpEvent.name }}</b></p>
        <p class="rw">获得 💎 {{ rankUpEvent.reward.diamonds }} · 碎片 +{{ rankUpEvent.reward.frags }} · 限定头像框</p>
      </div>
    </div>

    <!-- 设置 -->
    <div class="modal" v-if="settingsOpen" @click.self="settingsOpen = false">
      <div class="modal-card small">
        <button class="close" @click="settingsOpen = false">✕</button>
        <h3>设置</h3>
        <label class="set-row">
          <input type="checkbox" v-model="state.simplifyEffects" />
          <span>特效简化（低配设备：关闭动态粒子，降低显存/CPU）</span>
        </label>
        <p class="hint">开启后仅静态渲染牌桌，关闭环境粒子循环。</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.spacer { flex: 1; }
.topbar button.on { background: linear-gradient(180deg, rgba(217,179,106,0.32), rgba(217,179,106,0.1)); color: var(--gold-soft); }
.home { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 20px; }
.hero { display: flex; gap: 24px; align-items: center; background: var(--panel); border: 1px solid var(--panel-border); border-radius: 18px; padding: 24px; }
.hero-img { width: 180px; height: 270px; border-radius: 14px; overflow: hidden; }
.hero-info h1 { color: var(--gold-soft); letter-spacing: 3px; margin-bottom: 10px; }
.hero-info p { color: var(--text); margin: 4px 0; }
.hero-info .dim { color: var(--text-dim); font-size: 13px; }
.sets-line { display: flex; gap: 8px; flex-wrap: wrap; margin: 2px 0; }
.set-chip {
  font-size: 12px; padding: 3px 10px; border-radius: 999px;
  background: rgba(217,179,106,0.16); border: 1px solid var(--gold); color: var(--gold-soft);
}
.hero-actions { display: flex; gap: 12px; margin-top: 14px; }
.primary { background: linear-gradient(180deg, rgba(217,179,106,0.4), rgba(217,179,106,0.15)); color: var(--gold-soft); font-weight: 700; }
.tip { color: var(--text-dim); font-size: 13px; }

.rankup-overlay { position: fixed; inset: 0; display: grid; place-items: center; z-index: 80;
  background: radial-gradient(circle at 50% 50%, rgba(217,179,106,0.25), rgba(0,0,0,0.7)); backdrop-filter: blur(3px);
  animation: fade .3s ease; overflow: hidden; }
.rankup-bg {
  position: absolute; inset: -10%; width: 120%; height: 120%;
  object-fit: cover; opacity: .18; filter: blur(12px) saturate(1.2);
}
.rankup-prop {
  position: absolute; right: 6%; bottom: 8%;
  width: 100px; height: 100px; object-fit: contain;
  filter: drop-shadow(0 4px 16px rgba(217,179,106,.5));
}
.rankup-portrait-wrap {
  width: 140px; height: 200px; border-radius: 12px; overflow: hidden;
  margin: 0 auto 8px; box-shadow: 0 0 24px rgba(217,179,106,.3);
}
.rankup-card { text-align: center; color: var(--gold-soft); }
.rankup-card h2 { font-size: 34px; letter-spacing: 4px; text-shadow: 0 0 20px rgba(217,179,106,0.8); }
.rankup-card p { margin: 8px 0; }
.rankup-card .rw { color: var(--text); font-size: 14px; }
.burst { font-size: 60px; color: var(--gold); animation: pop .6s ease infinite alternate; }
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes pop { from { transform: scale(0.8); opacity: .6; } to { transform: scale(1.2); opacity: 1; } }

/* 设置弹窗（复用样式，作用域隔离需本地定义） */
.modal { position: fixed; inset: 0; display: grid; place-items: center; background: rgba(0,0,0,0.62); backdrop-filter: blur(4px); z-index: 70; }
.modal-card { position: relative; width: min(420px, 90vw); background: var(--panel); border: 1px solid var(--panel-border); border-radius: 16px; padding: 22px; }
.modal-card.small { width: min(420px, 90vw); }
.close { position: absolute; top: 10px; right: 12px; background: transparent; border: none; font-size: 18px; color: var(--text-dim); }
.set-row { display: flex; gap: 10px; align-items: center; color: var(--text); margin-top: 12px; cursor: pointer; }
.set-row input { width: 18px; height: 18px; accent-color: var(--gold); }
.hint { color: var(--text-dim); font-size: 12px; margin-top: 10px; }

/* 自动更新提示胶囊（金色主题，复用 --gold / --gold-soft） */
.update-toast {
  position: fixed; top: 58px; right: 14px; z-index: 65;
  display: flex; align-items: center; gap: 10px;
  padding: 8px 12px; border-radius: 999px;
  background: rgba(20,18,12,0.92); border: 1px solid var(--gold);
  color: var(--gold-soft); font-size: 13px; white-space: nowrap;
  box-shadow: 0 4px 18px rgba(0,0,0,0.5), 0 0 12px rgba(217,179,106,0.25);
  backdrop-filter: blur(4px);
}
.update-toast .dim { color: var(--text-dim); font-size: 12px; }
.update-toast.st-error { border-color: #d97a7a; color: #f0b4b4; }
.update-toast .upd-btn {
  background: linear-gradient(180deg, rgba(217,179,106,0.45), rgba(217,179,106,0.18));
  color: var(--gold-soft); font-weight: 700; border: none; border-radius: 999px;
  padding: 4px 12px; cursor: pointer; font-size: 13px;
}
.update-toast .upd-btn:hover { filter: brightness(1.12); }
.update-toast .upd-close {
  background: transparent; border: none; color: var(--text-dim); cursor: pointer; font-size: 14px;
}
</style>
