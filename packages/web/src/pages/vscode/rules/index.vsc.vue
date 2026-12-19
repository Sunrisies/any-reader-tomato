<template>
  <div class="v-page">
    <div class="v-rules__head">
      <select v-model="contentType" class="v-select" title="按内容类型筛选">
        <option :value="null">全部规则</option>
        <option v-for="item in CONTENT_TYPES" :key="item.value" :value="item.value">
          {{ item.label }}
        </option>
      </select>
    </div>

    <div v-if="!rulesStore.list.length" class="v-empty" @drop="dropRules.drop" @dragover.prevent @dragenter.prevent>
      <span class="codicon codicon-extensions"></span>
      <div class="v-empty__title">{{ dropRules.loading.value ? '导入中…' : '还没有配置规则' }}</div>
      <div>把规则文件拖到这里可以快速导入</div>
      <button class="v-btn v-btn--primary v-btn--sm mt-1" @click="executeCommand({ command: 'any-reader.openUrl', data: ['/rules'] })">打开规则编辑页面</button>
    </div>

    <div v-else class="v-rules__list">
      <div v-for="item in rules" :key="item.id" class="v-rule-item">
        <span class="codicon codicon-globe" style="opacity: 0.5; font-size: 13px"></span>
        <span class="v-rule-item__name" :title="item.name">{{ item.name }}</span>
        <button
          class="v-iconbtn v-iconbtn--sm v-rule-item__action"
          title="打开站点"
          @click.stop="executeCommand({ command: 'any-reader.openUrl', data: ['/iframe?url=' + item.host] })"
        >
          <span class="codicon codicon-link-external"></span>
        </button>
      </div>
    </div>

    <div class="v-actionbar">
      <button class="v-btn v-btn--ghost" @click="executeCommand({ command: 'any-reader.openUrl', data: ['/rules'] })">
        <span class="codicon codicon-edit"></span>
        编辑规则
      </button>
    </div>
  </div>
</template>

<script setup>
import { CONTENT_TYPES } from '@/constants';
import { useRulesStore } from '@/stores/rules';
import { executeCommand } from '@/api/modules/vsc';
import { useDropRules } from '@/hooks/useDropRules';

const contentType = ref(null);
const rulesStore = useRulesStore();
const dropRules = useDropRules();

const rules = computed(() => {
  if (!contentType.value) {
    return rulesStore.list;
  }
  return rulesStore.list.filter((e) => e.contentType === contentType.value);
});
</script>
