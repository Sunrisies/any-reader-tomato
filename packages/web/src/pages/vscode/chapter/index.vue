<template>
  <div class="v-page">
    <div v-if="loading" class="v-center">
      <div class="v-spinner"></div>
    </div>
    <template v-else>
      <div class="v-chapter__head">
        <div class="v-search">
          <span class="codicon codicon-search v-search__icon"></span>
          <input v-model="searchQuery" class="v-input v-input--search" placeholder="搜索章节…" spellcheck="false" />
          <button v-if="searchQuery" class="v-search__clear codicon codicon-close" title="清空" @click="searchQuery = ''"></button>
        </div>
        <button v-if="ruleId" class="v-btn v-btn--ghost v-btn--sm" style="align-self: flex-start" @click="star">
          <StarFilled v-if="isStarred" :size="13" />
          <StarOutlined v-else :size="13" />
          {{ isStarred ? '移出收藏' : '加入收藏' }}
        </button>
      </div>

      <div ref="chaptersRef" class="v-chapter__list">
        <div v-if="!filteredList.length" class="v-empty">
          <span class="codicon codicon-list-unordered"></span>
          <div class="v-empty__title">{{ searchQuery.trim() ? '没有匹配的章节' : '暂无章节' }}</div>
        </div>
        <div
          v-for="item in filteredList"
          :key="item.url"
          :data-url="item.chapterPath"
          class="v-chapter-item"
          :class="{
            'is-current': isLastRead(item),
            'is-read': !isLastRead(item) && !!findHistory(item)
          }"
          @click="showContent(item)"
        >
          <span class="v-chapter-item__name">{{ item.name }}</span>
          <button class="v-iconbtn v-iconbtn--sm v-chapter-item__action" title="在新页面打开" @click.stop="openPage(item)">
            <span class="codicon codicon-link-external"></span>
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { executeCommand } from '@/api/modules/vsc';
import { useChapter } from '@/pages/common/chapter';
import qs from 'qs';
import { ref, computed } from 'vue';

const route = useRoute();
const { ruleId, chaptersRef, showContent, list, findHistory, isStarred, star, isLastRead, loading } = useChapter();

// 搜索
const searchQuery = ref('');
const filteredList = computed(() => {
  if (!searchQuery.value) return list.value;
  const query = searchQuery.value.toLowerCase();
  return list.value.filter((item) => item.name.toLowerCase().includes(query));
});

function openPage(item: any) {
  const { filePath, ruleId } = route.query;
  const params = {
    filePath,
    ruleId,
    chapterPath: item.url || item.chapterPath
  };
  executeCommand({ command: 'any-reader.openUrl', data: ['/content?' + qs.stringify(params)] });
}
</script>
