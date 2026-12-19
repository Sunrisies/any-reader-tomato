<template>
  <div class="v-page">
    <div class="v-tabs">
      <button v-for="(nav, idx) in navs" :key="nav.title" class="v-tab" :class="{ 'is-active': activeNavIdx === idx }" @click="activeNavIdx = idx">
        {{ nav.title }}
      </button>
    </div>
    <div class="flex-1 min-h-0 overflow-hidden">
      <component :is="navs[activeNavIdx].component" />
    </div>
  </div>
</template>

<script setup>
import Local from './Local.vue';
import Favorites from './Favorites.vue';
import History from './History.vue';

const navs = [
  { title: '本地', component: Local },
  { title: '收藏', component: Favorites },
  { title: '历史', component: History }
];

const TAB_STORAGE_KEY = 'any-reader:home-tab';
const savedTab = Number(sessionStorage.getItem(TAB_STORAGE_KEY) || 0);
const activeNavIdx = ref(savedTab >= 0 && savedTab < navs.length ? savedTab : 0);

watch(activeNavIdx, (idx) => {
  try {
    sessionStorage.setItem(TAB_STORAGE_KEY, String(idx));
  } catch {
    // ignore
  }
});
</script>
