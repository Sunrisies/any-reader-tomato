<template>
  <div class="v-page">
    <div class="v-page__top">
      <!-- 服务状态 -->
      <div class="v-fanqie__status">
        <span
          class="codicon"
          :class="status ? 'codicon-pass-filled' : 'codicon-error'"
          :style="{ color: status ? 'var(--v-ok)' : 'var(--v-danger)' }"
        ></span>
        <span class="v-fanqie__status-text" :title="statusText">{{ statusText }}</span>
        <button v-if="statusError" class="v-btn v-btn--ghost v-btn--xs" @click="loadStatus">重试</button>
      </div>

      <!-- 搜索 -->
      <div class="v-search">
        <span class="codicon codicon-search v-search__icon"></span>
        <input v-model="keyword" class="v-input v-input--search" placeholder="搜索番茄小说，回车搜索" spellcheck="false" @keyup.enter="onSearch" />
        <button v-if="keyword" class="v-search__clear codicon codicon-close" title="清空" @click="keyword = ''"></button>
      </div>
    </div>

    <!-- 下载任务: 放在结果列表上方, 避免侧栏较矮时被挤出可视区域 -->
    <div v-if="jobs.length" class="v-card v-jobs">
      <div class="v-jobs__head">
        <span class="codicon codicon-cloud-download"></span>
        下载任务
      </div>
      <div v-for="job in jobs" :key="job.id" class="v-job">
        <div class="v-job__row">
          <span class="v-job__name" :title="job.title">{{ job.title || job.book_id }}</span>
          <span class="v-job__state">{{ jobLabel(job) }}</span>
          <button v-if="isActive(job)" class="v-btn v-btn--ghost v-btn--xs" @click="doCancel(job)">取消</button>
          <button v-else class="v-iconbtn v-iconbtn--sm v-iconbtn--danger" title="删除任务记录" @click="doDeleteJob(job)">
            <span class="codicon codicon-trash"></span>
          </button>
        </div>
        <div v-if="isActive(job)" class="v-progress v-job__progress">
          <div class="v-progress__bar" :style="{ width: percent(job) + '%' }"></div>
        </div>
      </div>
    </div>

    <!-- 搜索结果 -->
    <div class="flex-1 min-h-0 overflow-auto">
      <div v-if="searching" class="v-empty">
        <div class="v-spinner"></div>
        <div class="v-empty__title">搜索中…</div>
      </div>
      <div v-else-if="searched && !items.length" class="v-empty">
        <span class="codicon codicon-search"></span>
        <div class="v-empty__title">没有找到相关作品</div>
        <div>换个书名或作者关键词试试</div>
      </div>
      <div v-else-if="!searched" class="v-empty">
        <span class="codicon codicon-book"></span>
        <div class="v-empty__title">搜索番茄小说</div>
        <div>输入书名或作者，按回车开始搜索</div>
      </div>
      <div v-else class="v-results">
        <div v-for="item in items" :key="item.book_id" class="v-result">
          <div class="v-result__top">
            <div class="v-result__main">
              <div class="v-result__title" :title="item.title" @click="toggleDetail(item)">{{ item.title }}</div>
              <div class="v-result__author">{{ item.author || '未知作者' }}</div>
              <div class="v-result__meta">
                <span v-if="rawOf(item).category" class="v-chip">{{ rawOf(item).category }}</span>
                <span v-if="rawOf(item).serial_count" class="v-chip">{{ rawOf(item).serial_count }} 章</span>
                <span v-if="rawOf(item).word_number" class="v-chip">{{ formatWords(rawOf(item).word_number) }}</span>
                <span v-if="rawOf(item).read_cnt_text" class="v-chip">{{ rawOf(item).read_cnt_text }}</span>
                <span v-if="rawOf(item).score" class="v-chip">评分 {{ rawOf(item).score }}</span>
              </div>
              <div v-if="rawOf(item).last_chapter_title" class="v-result__latest" :title="rawOf(item).last_chapter_title">
                最新：{{ rawOf(item).last_chapter_title }}
              </div>
              <div v-if="rawOf(item).abstract" class="v-result__abstract" :title="rawOf(item).abstract">{{ rawOf(item).abstract }}</div>
            </div>
            <button class="v-btn v-btn--secondary v-btn--sm" :disabled="busy" @click="doDownload(item)">下载</button>
          </div>

          <div v-if="detailId === item.book_id" class="v-result__detail">
            <div v-if="detailLoading">加载详情…</div>
            <template v-else-if="detail">
              <div class="flex flex-wrap gap-x-3 gap-y-1">
                <span v-if="detail.category">分类: {{ detail.category }}</span>
                <span v-if="detail.chapter_count">章节: {{ detail.chapter_count }}</span>
                <span v-if="detail.word_count">字数: {{ detail.word_count }}</span>
                <span v-if="detail.finished !== undefined && detail.finished !== null">{{ detail.finished ? '已完结' : '连载中' }}</span>
              </div>
              <div v-if="detail.tags" class="mt-1">标签: {{ detail.tags }}</div>
              <div v-if="detail.description" class="v-result__desc">{{ detail.description }}</div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  cancelTomatoJob,
  deleteTomatoJob,
  downloadTomato,
  getTomatoStatus,
  listTomatoJobs,
  previewTomato,
  searchTomato
} from '@/api';

const status = ref<any>(null);
const statusError = ref('');

function rawOf(item: any): any {
  return item?.raw || {};
}

function formatWords(value: any): string {
  const n = Number(value);
  if (!n || Number.isNaN(n)) return '';
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, '')} 万字`;
  return `${n} 字`;
}

const keyword = ref('');
const items = ref<any[]>([]);
const searching = ref(false);
const searched = ref(false);

const detailId = ref('');
const detail = ref<any>(null);
const detailLoading = ref(false);

const jobs = ref<any[]>([]);

let timer: any;

const statusText = computed(() => {
  if (status.value) {
    const saveDir = status.value.save_dir ? ` · 保存目录 ${status.value.save_dir}` : '';
    return `番茄下载器已连接 (v${status.value.version}, 端口 ${status.value.port})${saveDir}`;
  }
  return statusError.value || '正在连接番茄下载器…';
});

const busy = computed(() => jobs.value.some(isActive));

function jobState(job: any) {
  // 服务端 JobState 用 snake_case 序列化, 统一转小写比较
  return String(job?.state ?? '').toLowerCase();
}

function isActive(job: any) {
  const state = jobState(job);
  return state === 'queued' || state === 'running';
}

function percent(job: any) {
  const progress = job.progress;
  if (!progress || !progress.chapter_total) return 0;
  return Math.min(100, Math.round((progress.saved_chapters / progress.chapter_total) * 100));
}

function jobLabel(job: any) {
  switch (jobState(job)) {
    case 'queued':
      return '排队中';
    case 'running':
      return `${job.progress?.saved_chapters ?? 0}/${job.progress?.chapter_total ?? '?'}`;
    case 'done':
      return '已完成';
    case 'failed':
      return job.message ? `失败: ${job.message}` : '失败';
    case 'canceled':
      return '已取消';
    default:
      return job.state;
  }
}

async function loadStatus() {
  statusError.value = '';
  try {
    const res = await getTomatoStatus();
    status.value = res.data;
  } catch (err: any) {
    status.value = null;
    statusError.value = err?.msg || '番茄下载器未连接, 请检查设置中的 exe 路径';
  }
}

async function onSearch() {
  const q = keyword.value.trim();
  if (!q) return;
  searching.value = true;
  detailId.value = '';
  detail.value = null;
  try {
    const res = await searchTomato(q);
    items.value = res.data?.items ?? [];
    searched.value = true;
  } catch {
    items.value = [];
    searched.value = true;
  } finally {
    searching.value = false;
  }
}

async function toggleDetail(item: any) {
  if (detailId.value === item.book_id) {
    detailId.value = '';
    detail.value = null;
    return;
  }
  detailId.value = item.book_id;
  detail.value = null;
  detailLoading.value = true;
  try {
    const res = await previewTomato(item.book_id);
    if (detailId.value === item.book_id) detail.value = res.data;
  } catch {
    if (detailId.value === item.book_id) detailId.value = '';
  } finally {
    detailLoading.value = false;
  }
}

async function doDownload(item: any) {
  try {
    await downloadTomato(item.book_id, item.title);
    await refreshJobs();
  } catch {
    // request() 已经弹出提示
  }
}

async function doCancel(job: any) {
  try {
    await cancelTomatoJob(job.id);
    await refreshJobs();
  } catch {
    // ignore
  }
}

async function doDeleteJob(job: any) {
  try {
    const res = await deleteTomatoJob(job.id);
    if (res.data?.deleted) await refreshJobs();
  } catch {
    // 已取消
  }
}

async function refreshJobs() {
  if (!status.value) return;
  try {
    const res = await listTomatoJobs();
    jobs.value = (res.data?.items ?? []).slice().sort((a: any, b: any) => b.id - a.id);
  } catch {
    // ignore
  }
}

onMounted(async () => {
  await loadStatus();
  await refreshJobs();
  timer = setInterval(() => {
    if (status.value) refreshJobs();
  }, 3000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>
