<template>
  <div class="relative h-full w-full flex flex-col overflow-hidden">
    <div v-if="loading" class="v-center">
      <div class="v-spinner"></div>
    </div>
    <template v-else>
      <div id="text-container" ref="contentRef" v-focus tabindex="0" class="h-full overflow-y-auto outline-none">
        <div
          class="v-reader__content whitespace-pre-wrap break-words px-8 py-8 indent-2em"
          :style="{
            fontSize: settingStore.data.readStyle.fontSize + 'px',
            letterSpacing: settingStore.data.readStyle.letterSpacing + 'px'
          }"
        >
          <template v-if="contentType === ContentType.MANGA">
            <img v-for="(row, idx) in content" :key="idx" class="center-row" :data-idx="idx" :src="row" />
          </template>
          <template v-else>
            <div v-for="(row, idx) in content" :key="idx" class="center-row" :data-idx="idx" v-html="row"></div>
          </template>

          <div class="v-reader__nav">
            <button v-if="lastChapter" class="v-btn v-btn--secondary v-btn--sm" :title="readStore.preTitle" @click="onPrevChapter">上一章</button>
            <button class="v-btn v-btn--ghost v-btn--sm" :title="readStore.title" @click="init(true)">重载</button>
            <button v-if="nextChapter" class="v-btn v-btn--secondary v-btn--sm" :title="readStore.nextTitle" @click="onNextChapter">下一章</button>
          </div>
        </div>
      </div>

      <!-- 悬停在顶部时滑出的工具条 -->
      <div class="v-reader__hotzone">
        <div class="v-reader__topbar">
          <button v-if="lastChapter" class="v-iconbtn v-iconbtn--sm" :title="`上一章: ${readStore.preTitle}`" @click="onPrevChapter">
            <span class="codicon codicon-arrow-left"></span>
          </button>
          <button v-if="nextChapter" class="v-iconbtn v-iconbtn--sm" :title="`下一章: ${readStore.nextTitle}`" @click="onNextChapter">
            <span class="codicon codicon-arrow-right"></span>
          </button>
          <span class="v-toolbar-sep"></span>
          <button class="v-iconbtn v-iconbtn--sm" title="上一屏" @click="onPageUp">
            <span class="codicon codicon-arrow-up"></span>
          </button>
          <button class="v-iconbtn v-iconbtn--sm" title="下一屏" @click="onPageDown">
            <span class="codicon codicon-arrow-down"></span>
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ContentType } from '@any-reader/rule-utils';
import { useContent, useTheme } from '@/pages/common/content';
import { useReadStore } from '@/stores/read';

const contentRef = ref();

const readStore = useReadStore();

const { content, contentType, settingStore, lastChapter, nextChapter, onPageUp, onPageDown, onPrevChapter, onNextChapter, loading, init } =
  useContent(contentRef);

useTheme(contentRef);
</script>

<style scoped>
:deep(p) {
  margin: 0;
  padding: 0;
}
:deep(img) {
  max-width: 100%;
  margin: 0 auto;
  display: block;
}

#text-container {
  background-color: var(--background-color);
  color: var(--text-color);
  line-height: var(--line-height);
}

.center-row {
  margin-bottom: calc(var(--section-spacing) * 1px);
  font-weight: var(--font-weight);
  opacity: var(--text-opacity);
}
</style>
