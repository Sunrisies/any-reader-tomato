<template>
  <div class="v-page">
    <div v-if="!favoritesStore.list.length" class="v-empty">
      <span class="codicon codicon-star-empty"></span>
      <div class="v-empty__title">还没有收藏</div>
      <div>在章节页点击「加入收藏」后会出现在这里</div>
    </div>
    <div v-else class="v-page__body">
      <div class="v-list">
        <div v-for="item in favoritesStore.list" :key="item.url" class="v-row">
          <span class="codicon codicon-star v-row__icon"></span>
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
import { useFavoritesStore } from '@/stores/favorites';

const router = useRouter();
const favoritesStore = useFavoritesStore();

favoritesStore.sync();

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
  favoritesStore.unstar({
    ...item
  });
}
</script>
