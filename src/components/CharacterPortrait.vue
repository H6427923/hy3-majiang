<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { getFrames, getHalf, frameDurationMs } from '../assets/placeholder.js';
import { state } from '../store/game.js';

const props = defineProps({
  char: { type: Object, required: true },
  // card=卡片动态立绘(优先全帧) | portrait=弹窗/大厅主立绘(全帧) | half=半身静态
  mode: { type: String, default: 'card' },
  loop: { type: Boolean, default: true }
});

// 帧源：half 模式只用半身静态；其余走动态帧序列
const frames = computed(() => {
  if (props.mode === 'half') return [getHalf(props.char)];
  return getFrames(props.char);
});

const idx = ref(0);
let timer = null;
const current = computed(() => frames.value[idx.value] || frames.value[0]);

// 仅在多帧且未开启特效简化时循环
const animate = computed(
  () => props.loop && frames.value.length > 1 && !state.simplifyEffects
);

function stop() {
  if (timer) { clearInterval(timer); timer = null; }
}
function start() {
  stop();
  if (!animate.value) { idx.value = 0; return; }
  timer = setInterval(() => {
    idx.value = (idx.value + 1) % frames.value.length;
  }, frameDurationMs(props.char.tier));
}

onMounted(start);
onUnmounted(stop);
watch(animate, start);
watch(frames, start);
</script>

<template>
  <div class="char-portrait" :class="'mode-' + mode">
    <transition name="cp-fade" mode="out-in">
      <img :key="current" :src="current" :alt="char.name" class="cp-img" />
    </transition>
  </div>
</template>

<style scoped>
.char-portrait {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.15);
}
.cp-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.25s ease;
}
/* 卡片悬停微缩放（大厅/弹窗不缩放） */
.char-portrait.mode-card { cursor: pointer; }
.char-portrait.mode-card:hover .cp-img { transform: scale(1.08); }

.cp-fade-enter-active,
.cp-fade-leave-active { transition: opacity 0.35s ease; }
.cp-fade-enter-from,
.cp-fade-leave-to { opacity: 0; }
</style>
