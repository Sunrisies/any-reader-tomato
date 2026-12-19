<template>
  <div class="v-page">
    <div class="v-searchpage__head">
      <button class="v-iconbtn" :title="expand ? '收起筛选' : '展开筛选'" @click="expand = !expand">
        <span class="codicon" :class="[expand ? 'codicon-chevron-down' : 'codicon-chevron-right']"></span>
      </button>
      <div class="flex-1 min-w-0">
        <div class="v-search">
          <span class="codicon codicon-search v-search__icon"></span>
          <input v-model="searchText" class="v-input v-input--search" placeholder="输入书名或作者，回车搜索" spellcheck="false" @keyup.enter="onSearch" />
          <button v-if="searchText" class="v-search__clear codicon codicon-close" title="清空" @click="searchText = ''"></button>
        </div>
        <div v-if="expand" class="v-searchpage__filters">
          <select v-model.number="contentType" class="v-select" title="内容类型">
            <option v-for="item in CONTENT_TYPES.filter((e) => e.value !== ContentType.GAME)" :key="item.value" :value="item.value">
              {{ item.label }}
            </option>
          </select>
          <select v-model.number="filterType" class="v-select" title="过滤方式">
            <option :value="1">默认</option>
            <option :value="2">只保留含关键字的</option>
          </select>
        </div>
      </div>
    </div>

    <div v-if="loading" class="v-searchpage__status">
      <div class="v-spinner v-spinner--inline"></div>
      <span class="flex-1">搜索中 {{ runCount }}/{{ total }}</span>
      <button class="v-btn v-btn--secondary v-btn--xs" @click="cancelSearch">取消</button>
    </div>

    <div v-if="!rulesStore.list.length" class="v-empty">
      <span class="codicon codicon-extensions"></span>
      <div class="v-empty__title">还没有配置书源规则</div>
      <div>配置规则后才能使用搜索功能</div>
    </div>

    <div v-else class="v-page__body">
      <div v-if="!displayList.length && !loading" class="v-empty">
        <span class="codicon codicon-search"></span>
        <div class="v-empty__title">{{ searchText.trim() ? '没有找到结果' : '输入关键词开始搜索' }}</div>
        <div v-if="!searchText.trim()">按回车后会并发搜索所有已启用的书源</div>
      </div>

      <template v-for="item in displayList" :key="item.rule.id">
        <div class="v-group" @click="changeOpened(item.rule.id)">
          <span class="codicon v-group__chevron" :class="[item.opened ? 'codicon-chevron-down' : 'codicon-chevron-right']"></span>
          <span class="v-group__name" :title="item.rule.name">{{ item.rule.name }}</span>
          <span class="v-group__count">{{ item.list.length }}</span>
        </div>
        <div v-if="item.opened" class="v-group__children">
          <div v-for="(row, idx) in item.list" :key="idx" class="v-search-row" :title="row.name" @click="getChapter(row, item.rule)">
            <span class="v-search-row__name">{{ row.name }}</span>
            <span v-if="row.author" class="v-search-row__author">{{ row.author }}</span>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
<script setup lang="tsx">
import { ContentType } from '@any-reader/rule-utils';
import { CONTENT_TYPES } from '@/constants';
import { useSearch } from '@/pages/common/search';
import { useRulesStore } from '@/stores/rules';

const rulesStore = useRulesStore();

const expand = ref(false);
const filterType = ref(1);

const { contentType, searchText, onSearch, cancelSearch, loading, runCount, total, list, getChapter } = useSearch();

const displayList = computed<any[]>(() => {
  if (filterType.value === 1) {
    return list.value;
  }
  return list.value
    .map((ruleRow: any) => {
      return {
        ...ruleRow,
        list: ruleRow.list.filter((e: any) => e.name.includes(searchText.value))
      };
    })
    .filter((ruleRow: any) => ruleRow.list.length);
});

function changeOpened(ruleId: string) {
  const row = list.value.find((e) => e.rule.id === ruleId);
  if (row) {
    row.opened = !row.opened;
  }
}
</script>
