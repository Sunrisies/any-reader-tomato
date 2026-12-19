<template>
  <div class="v-page">
    <div v-if="!historyStore.list.length" class="v-empty">
      <span class="codicon codicon-history"></span>
      <div class="v-empty__title">还没有阅读历史</div>
      <div>读过的章节会自动记录在这里</div>
    </div>
    <div v-else class="v-page__body">
      <div class="v-list">
        <div v-for="item in historyStore.list" :key="item.url" class="v-row">
          <span class="codicon codicon-history v-row__icon"></span>
          <span class="v-row__text" :title="item.name" @click="showChapter(item)">{{ item.name }}</span>
          <button class="v-iconbtn v-iconbtn--sm v-iconbtn--danger v-row__action" title="删除" @click.stop="remove(item)">
            <span class="codicon codicon-trash"></span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useHistoryStore } from '@/stores/history';
import { removeHistory } from '@/api';

const router = useRouter();

const historyStore = useHistoryStore();

historyStore.sync();

function showChapter(item) {
  router.push({
    path: '/chapter',
    query: {
      ...item,
      filePath: item.url,
      ruleId: item.ruleId
    }
  });
}

async function remove(item) {
  await removeHistory({ ruleId: item.ruleId, url: item.url });
  historyStore.sync();
}
</script>
