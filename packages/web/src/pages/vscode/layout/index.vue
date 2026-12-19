<template>
  <div class="ar-vsc h-full w-full flex flex-col overflow-hidden text-[--foreground]">
    <div class="flex-1 overflow-auto">
      <RouterView v-slot="{ Component, route: routev }">
        <KeepAlive :max="5">
          <component :is="Component" v-if="routev.meta.keepAlive" :key="routev.fullPath" />
        </KeepAlive>
        <component :is="Component" v-if="!routev.meta.keepAlive" :key="routev.fullPath" />
      </RouterView>
    </div>

    <div v-if="!hideBtmBar" class="v-dock">
      <button class="v-iconbtn" title="返回" @click="router.back()">
        <span class="codicon codicon-arrow-left"></span>
      </button>
      <div class="v-dock__spacer"></div>

      <button class="v-iconbtn" :class="{ 'is-active': isHome }" title="首页" @click="router.push('/home')">
        <span class="codicon codicon-home"></span>
      </button>
      <button class="v-iconbtn" :class="{ 'is-active': isFanqie }" title="番茄小说" @click="router.push('/fanqie')">
        <span class="codicon codicon-book"></span>
      </button>

      <div class="v-dock__group">
        <button class="v-iconbtn" :class="{ 'is-active': isSettings }" title="设置" @click="router.push('/settings')">
          <span class="codicon codicon-settings-gear"></span>
        </button>
        <button
          class="v-iconbtn"
          title="GitHub"
          @click="executeCommand({ command: 'vscode.open', data: ['https://github.com/aooiuu/any-reader'] })"
        >
          <span class="codicon codicon-github-alt"></span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import '@/plugins/vsc-ui';

import { executeCommand } from '@/api/modules/vsc';

const route = useRoute();
const router = useRouter();

const hideBtmBar = computed(() => route.meta?.hideBtmBar);

const isHome = computed(() => route.path === '/' || route.path === '/home');
const isFanqie = computed(() => route.path.startsWith('/fanqie'));
const isSettings = computed(() => route.path.startsWith('/settings'));
</script>
