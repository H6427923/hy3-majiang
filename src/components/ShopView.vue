<script setup>
import { ref, computed, watch, nextTick, onMounted } from 'vue';
import { CHARACTERS, getChar } from '../config/characters.js';
import CharacterPortrait from './CharacterPortrait.vue';
import { getTable, getProp } from '../assets/placeholder.js';
import {
  state, buyChar, upgradeChar, selectChar, priceOf, upgradeNeed
} from '../store/game.js';

const quality = ref('全部');     // 全部/普通/史诗/典藏
const series = ref('全部');      // 全部/日常/四大美人/福禄寿/典藏
const wrapRef = ref(null);
const scrollMemory = {};         // 各筛选组合的记忆滚动位置

const QUALITY_OPTS = ['全部', '普通', '史诗', '典藏'];
const SERIES_OPTS = ['全部', '日常', '四大美人', '福禄寿', '典藏'];

const filtered = computed(() => CHARACTERS.filter((c) => {
  if (quality.value !== '全部' && c.tier !== quality.value) return false;
  if (series.value !== '全部') {
    const map = { '日常': 'daily', '四大美人': 'beauties', '福禄寿': 'deities', '典藏': 'collection' };
    if (c.series !== map[series.value]) return false;
  }
  return true;
}));

const filterKey = computed(() => `${quality.value}|${series.value}`);

// 切筛选：先存再还原
watch([quality, series], () => {
  nextTick(() => {
    const el = wrapRef.value;
    if (el) el.scrollTop = scrollMemory[filterKey.value] || 0;
  });
});
function onScroll() {
  const el = wrapRef.value;
  if (el) scrollMemory[filterKey.value] = el.scrollTop;
}

// 详情弹窗
const detail = ref(null);
const modalOpen = ref(false);
function openDetail(c) {
  detail.value = c;
  modalOpen.value = true;
}
function closeDetail() {
  modalOpen.value = false;
  detail.value = null;
}

// 模拟充值
const rechargeOpen = ref(false);
function recharge(amount) {
  state.diamonds += amount;
  rechargeOpen.value = false;
}

function doBuy(id) {
  const r = buyChar(id);
  if (!r.ok) { alert(r.msg); }
}
function doUpgrade(id) {
  const r = upgradeChar(id);
  if (!r.ok) { alert(r.msg); }
}
function doSelect(id) {
  if (!selectChar(id)) alert('请先拥有该角色');
}

function ownedOf(id) { return state.chars[id]?.owned; }
function levelOf(id) { return state.chars[id]?.level || 1; }
function fragsOf(id) { return state.chars[id]?.frags || 0; }

// 专属牌桌 / 道具（仅精修角色有，UI 据此展示）
const exclTable = computed(() => (detail.value ? getTable(detail.value) : ''));
const exclProp = computed(() => (detail.value ? getProp(detail.value) : ''));

onMounted(() => {
  const el = wrapRef.value;
  if (el) el.scrollTop = scrollMemory[filterKey.value] || 0;
});
</script>

<template>
  <div class="shop">
    <div class="shop-top">
      <h2>角色商城</h2>
      <div class="wallet">
        <span>💰 {{ state.coins }}</span>
        <span>💎 {{ state.diamonds }}</span>
        <button @click="rechargeOpen = true">充值</button>
      </div>
    </div>

    <!-- 双分类筛选栏（磨砂鎏金） -->
    <div class="filters">
      <div class="fgroup">
        <span class="flabel">品质</span>
        <button v-for="q in QUALITY_OPTS" :key="q"
          :class="{ active: quality === q }" @click="quality = q">{{ q }}</button>
      </div>
      <div class="fgroup">
        <span class="flabel">系列</span>
        <button v-for="s in SERIES_OPTS" :key="s"
          :class="{ active: series === s }" @click="series = s">{{ s }}</button>
      </div>
    </div>

    <!-- 独立垂直滚动容器：overflow-y:auto + 自定义滚动条，禁止 display:none -->
    <div class="role-list-wrap" ref="wrapRef" @scroll="onScroll">
      <div class="role-grid">
        <div class="role-card" v-for="c in filtered" :key="c.id">
          <!-- 左栏 40%：动态立绘预览 -->
          <div class="card-left" @click="openDetail(c)">
            <CharacterPortrait :char="c" mode="card" />
            <img v-if="getTable(c)" class="card-table-preview" :src="getTable(c)" alt="">
            <span class="tier-tag" :class="'t-' + c.tier">{{ c.tier }}</span>
          </div>
          <!-- 右栏 60%：信息 + 操作 -->
          <div class="card-right">
            <div class="card-head">
              <span class="cname">{{ c.name }}</span>
              <span class="owned-badge" v-if="ownedOf(c.id)">已解锁</span>
            </div>
            <div class="attrs">
              <div>金币加成 +{{ Math.round(c.goldBonus * 100) }}%</div>
              <div>运气加成 +{{ Math.round(c.luckBonus * 100) }}%</div>
              <div class="frag-line">
                升级碎片 {{ fragsOf(c.id) }} / {{ upgradeNeed(c.id) }}
                <span class="lv">Lv.{{ levelOf(c.id) }}</span>
              </div>
            </div>
            <div class="card-actions">
              <template v-if="!ownedOf(c.id)">
                <button class="buy" @click="doBuy(c.id)">💎 {{ priceOf(c.id).diamond }} 购买</button>
              </template>
              <template v-else>
                <button class="equip" @click="doSelect(c.id)"
                  :disabled="state.currentChar === c.id">
                  {{ state.currentChar === c.id ? '已上阵' : '上阵' }}
                </button>
                <button class="up" @click="doUpgrade(c.id)"
                  :disabled="fragsOf(c.id) < upgradeNeed(c.id)">升级</button>
                <button class="buy-again" @click="doBuy(c.id)"
                  title="重复购买转化为升级碎片">再购+碎片</button>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 详情弹窗 -->
    <div class="modal" v-if="modalOpen" @click.self="closeDetail">
      <div class="modal-card">
        <button class="close" @click="closeDetail">✕</button>
        <div class="modal-body" v-if="detail">
          <div class="modal-portrait"><CharacterPortrait :char="detail" mode="portrait" /></div>
          <div class="modal-info">
            <h3>{{ detail.name }} <span class="tier-tag" :class="'t-' + detail.tier">{{ detail.tier }}</span></h3>
            <p class="series">系列：{{ detail.series }}</p>
            <div class="costumes">
              <span class="ctab active">时装·常服</span>
              <span class="ctab">时装·进阶（待美术）</span>
              <span class="ctab">时装·典藏（待美术）</span>
            </div>
            <ul class="props">
              <li>专属麻将牌主题：{{ detail.tileTheme }}</li>
              <li>专属牌桌主题：{{ detail.tableTheme }}</li>
              <li>对局 BGM：{{ detail.bgm }}</li>
              <li>专属音效：{{ detail.sfx }}</li>
              <li>金币加成 +{{ Math.round(detail.goldBonus * 100) }}% · 运气 +{{ Math.round(detail.luckBonus * 100) }}%</li>
              <li>当前等级 Lv.{{ levelOf(detail.id) }} · 碎片 {{ fragsOf(detail.id) }}/{{ upgradeNeed(detail.id) }}</li>
            </ul>
            <div class="exclusive" v-if="exclTable || exclProp">
              <h4>专属场景</h4>
              <div class="ex-list">
                <img v-if="exclTable" :src="exclTable" class="ex-img" alt="专属牌桌" />
                <img v-if="exclProp" :src="exclProp" class="ex-img" alt="专属道具" />
              </div>
            </div>
            <div class="modal-actions">
              <button v-if="!ownedOf(detail.id)" class="buy" @click="doBuy(detail.id)">💎 {{ priceOf(detail.id).diamond }} 购买</button>
              <button v-else class="equip" @click="doSelect(detail.id)">上阵</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 模拟充值弹窗 -->
    <div class="modal" v-if="rechargeOpen" @click.self="rechargeOpen = false">
      <div class="modal-card small">
        <button class="close" @click="rechargeOpen = false">✕</button>
        <h3>模拟充值（仅虚拟货币）</h3>
        <p class="hint">不会产生任何真实扣款</p>
        <div class="recharge-opts">
          <button @click="recharge(60)">+60 💎</button>
          <button @click="recharge(300)">+300 💎</button>
          <button @click="recharge(980)">+980 💎</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.shop { display: flex; flex-direction: column; height: 100%; padding: 14px 18px; gap: 12px; }
.shop-top { display: flex; align-items: center; justify-content: space-between; }
.shop-top h2 { color: var(--gold-soft); letter-spacing: 2px; }
.wallet { display: flex; gap: 12px; align-items: center; color: var(--text-dim); font-size: 14px; }
.wallet b, .wallet span { color: var(--gold); }

.filters { display: flex; gap: 18px; flex-wrap: wrap; }
.fgroup { display: flex; gap: 6px; align-items: center; }
.flabel { color: var(--text-dim); font-size: 13px; margin-right: 2px; }
.fgroup button {
  padding: 5px 12px; font-size: 13px; border-radius: 8px;
  background: rgba(255,255,255,0.04); border: 1px solid rgba(217,179,106,0.25);
}
.fgroup button.active { background: linear-gradient(180deg, rgba(217,179,106,0.32), rgba(217,179,106,0.1)); color: var(--gold-soft); }

/* —— 独立滚动容器：全场景校验核心 —— */
.role-list-wrap {
  flex: 1; min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  scroll-behavior: smooth;                /* 平滑缓动 */
  scrollbar-width: thin;                  /* Firefox */
  scrollbar-color: rgba(217,179,106,0.45) transparent;
  padding-right: 6px;
}
/* 自定义半透明滚动条（绝不 display:none） */
.role-list-wrap::-webkit-scrollbar { width: 10px; }
.role-list-wrap::-webkit-scrollbar-track { background: rgba(255,255,255,0.04); border-radius: 6px; }
.role-list-wrap::-webkit-scrollbar-thumb {
  background: rgba(217,179,106,0.45); border-radius: 6px;
  border: 2px solid transparent; background-clip: padding-box;
}
.role-list-wrap::-webkit-scrollbar-thumb:hover { background: rgba(217,179,106,0.7); background-clip: padding-box; }
/* 弹窗打开时锁定底层滚动（防穿透），仅弹窗期间 */
.shop:has(.modal) .role-list-wrap { overflow: hidden; }

/* 多列水平平铺（PC 宽屏） */
.role-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(440px, 1fr));
  gap: 12px;
  padding-bottom: 12px;
}

/* 横向长条卡片 */
.role-card {
  display: flex; gap: 12px;
  background: rgba(28,32,46,0.7);
  border: 1px solid rgba(217,179,106,0.3);
  border-radius: 14px; padding: 12px;
  box-shadow: 0 6px 18px rgba(0,0,0,0.3);
  transition: transform .15s ease, box-shadow .15s ease;
}
.role-card:hover { transform: translateY(-3px); box-shadow: 0 10px 26px rgba(217,179,106,0.22); }

.card-left { position: relative; width: 40%; min-width: 120px; cursor: pointer; overflow: hidden; border-radius: 10px; }
.card-table-preview {
  position: absolute; inset: 0; width: 100%; height: 100%;
  object-fit: cover; opacity: 0; transition: opacity .25s ease; pointer-events: none;
}
.role-card:hover .card-table-preview { opacity: 0.3; }
.portrait { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .25s ease; }
.card-left:hover .portrait { transform: scale(1.08); }
.tier-tag {
  position: absolute; top: 6px; left: 6px; font-size: 11px; padding: 2px 7px; border-radius: 6px;
  color: #1a1a1a; font-weight: 700;
}
.t-普通 { background: #9fb0c0; }
.t-史诗 { background: #c08bff; }
.t-典藏 { background: #ffcf6a; }

.card-right { width: 60%; display: flex; flex-direction: column; gap: 8px; }
.card-head { display: flex; align-items: center; gap: 8px; }
.cname { font-size: 18px; font-weight: 700; color: var(--text); }
.owned-badge { font-size: 11px; color: var(--gold); border: 1px solid var(--gold); border-radius: 6px; padding: 1px 6px; }
.attrs { font-size: 12px; color: var(--text-dim); display: flex; flex-direction: column; gap: 3px; }
.frag-line .lv { color: var(--gold); margin-left: 6px; }
.card-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: auto; }
.card-actions button { font-size: 13px; padding: 6px 12px; }
.buy { background: linear-gradient(180deg, rgba(217,179,106,0.32), rgba(217,179,106,0.1)); color: var(--gold-soft); font-weight: 700; }
.equip { color: var(--gold-soft); }
.up { color: #bfe3c0; }
.buy-again { opacity: .75; }

/* 弹窗 */
.modal { position: fixed; inset: 0; display: grid; place-items: center; background: rgba(0,0,0,0.62); backdrop-filter: blur(4px); z-index: 60; }
.modal-card { position: relative; width: min(720px, 92vw); max-height: 88vh; overflow: auto;
  background: var(--panel); border: 1px solid var(--panel-border); border-radius: 16px; padding: 22px; }
.modal-card.small { width: min(420px, 90vw); }
.close { position: absolute; top: 10px; right: 12px; background: transparent; border: none; font-size: 18px; color: var(--text-dim); }
.modal-body { display: flex; gap: 18px; }
.modal-portrait { width: 240px; height: 360px; border-radius: 12px; overflow: hidden; flex-shrink: 0; }
.exclusive { margin-top: 12px; }
.exclusive h4 { color: var(--gold-soft); font-size: 14px; margin-bottom: 6px; }
.ex-list { display: flex; gap: 8px; flex-wrap: wrap; }
.ex-img { width: 110px; height: 110px; object-fit: cover; border-radius: 10px; border: 1px solid rgba(217,179,106,0.3); }
.modal-info { flex: 1; }
.modal-info h3 { color: var(--gold-soft); display: flex; align-items: center; gap: 8px; }
.series { color: var(--text-dim); font-size: 13px; margin: 4px 0 10px; }
.costumes { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
.ctab { font-size: 12px; padding: 3px 9px; border-radius: 7px; background: rgba(255,255,255,0.05); border: 1px solid rgba(217,179,106,0.25); color: var(--text-dim); }
.ctab.active { color: var(--gold-soft); border-color: var(--gold); }
.props { list-style: none; font-size: 13px; color: var(--text); display: flex; flex-direction: column; gap: 6px; }
.props li { padding: 4px 0; border-bottom: 1px dashed rgba(255,255,255,0.08); }
.modal-actions { margin-top: 14px; }
.hint { color: var(--text-dim); font-size: 12px; margin: 4px 0 12px; }
.recharge-opts { display: flex; gap: 10px; }

@media (max-width: 640px) {
  .role-grid { grid-template-columns: 1fr; }   /* 手机单列堆叠 */
  .modal-body { flex-direction: column; }
  .modal-portrait { width: 100%; }
}
</style>
