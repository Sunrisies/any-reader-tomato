<template>
  <div class="v-page">
    <!-- 本地搜索 -->
    <div class="v-local__head">
      <div class="v-search">
        <span class="codicon codicon-search v-search__icon"></span>
        <input v-model="keyword" class="v-input v-input--search" placeholder="搜索本地书籍" spellcheck="false" />
        <button v-if="keyword" class="v-search__clear codicon codicon-close" title="清空" @click="keyword = ''"></button>
      </div>
      <div class="v-local__hint">
        <span>{{ listHint }}</span>
        <button class="v-linkbtn v-linkbtn--muted" :disabled="checking" @click="handleCheckUpdates">
          <span class="codicon" :class="checking ? 'codicon-loading v-spin-icon' : 'codicon-sync'"></span>
          {{ checking ? '检查中…' : '检查更新' }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="v-center">
      <div class="v-spinner"></div>
    </div>
    <div v-else ref="listRef" class="v-local__list" @scroll.passive="onListScroll">
      <div v-if="!filtered.length" class="v-empty">
        <span class="codicon" :class="keyword.trim() ? 'codicon-search' : 'codicon-library'"></span>
        <div class="v-empty__title">{{ keyword.trim() ? '没有找到匹配的本地书籍' : '本地书目录为空' }}</div>
        <div v-if="!keyword.trim()">到番茄页搜索并下载一本试试</div>
      </div>

      <div
        v-for="book in filtered"
        :key="book.path"
        :data-path="book.path"
        class="v-book"
        :class="{ 'is-updating': !!activeJobFor(book), 'is-recent': book.path === lastBookPath }"
      >
        <div class="v-book__head">
          <button class="v-book__title" :title="book.name" @click="showChapter(book)">{{ book.name }}</button>
          <button
            v-if="!activeJobFor(book)"
            class="v-iconbtn v-iconbtn--sm v-iconbtn--danger v-book__del"
            title="删除"
            @click.stop="handleDelete(book)"
          >
            <span class="codicon codicon-trash"></span>
          </button>
        </div>

        <template v-if="book.bookId">
          <div class="v-book__meta">
            <span class="v-book__nums">
              已下载 <b>{{ book.localChapters ?? 0 }}</b> 章
              <span class="codicon codicon-arrow-right"></span>
              最新 <b>{{ book.remoteChapters ?? '…' }}</b> 章
            </span>

            <template v-if="activeJobFor(book)">
              <span class="v-chip v-chip--accent">{{ jobProgressText(activeJobFor(book)) }}</span>
              <button class="v-linkbtn v-linkbtn--muted" @click="handleCancelJob(activeJobFor(book))">取消</button>
            </template>
            <template v-else>
              <span v-if="book.newChapters > 0" class="v-chip v-chip--warn">可更新 +{{ book.newChapters }} 章</span>
              <span v-else-if="book.remoteChapters !== null" class="v-chip v-chip--ok">已是最新</span>
              <button
                v-if="book.newChapters > 0"
                class="v-btn v-btn--primary v-btn--xs"
                :disabled="hasActiveJob"
                @click="handleUpdate(book)"
              >
                更新
              </button>
            </template>

            <span v-if="book.source !== 'status'" class="v-chip v-chip--muted" title="没有找到这本书的下载缓存记录，更新会重新下载整本">无缓存记录</span>
          </div>

          <div
            v-if="activeJobFor(book) && jobPercent(activeJobFor(book)) !== null"
            class="v-progress v-book__progress"
          >
            <div class="v-progress__bar" :style="{ width: jobPercent(activeJobFor(book)) + '%' }"></div>
          </div>
        </template>

        <div v-else-if="book.localChapters !== null" class="v-book__note">
          已下载 {{ book.localChapters }} 章 · 未找到对应番茄书源，无法检查更新
        </div>
      </div>
    </div>

    <div class="v-actionbar">
      <button class="v-btn v-btn--ghost" :disabled="openDirLoading" @click="handleOpenDir">
        <span class="codicon codicon-folder-opened"></span>
        打开本地目录
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { message } from 'ant-design-vue';
import { cancelTomatoJob, deleteLocalBook, downloadTomato, getTomatoLocalBooks, listTomatoJobs } from '@/api';
import { openDir } from '@/api/modules/bookshelf';

const router = useRouter();

const list = ref<any[]>([]);
const loading = ref(true);
const openDirLoading = ref(false);
const keyword = ref('');
const checking = ref(false);
const jobs = ref<any[]>([]);
const jobStates = new Map<number, string>();

const listRef = ref<HTMLElement | null>(null);
const lastBookPath = ref('');
const VIEW_STORAGE_KEY = 'any-reader:local-view';
let viewReady = false;
let scrollSaveTimer: any;

interface SavedLocalView {
  scrollTop?: number;
  keyword?: string;
  lastBookPath?: string;
}

function readSavedView(): SavedLocalView {
  try {
    return JSON.parse(sessionStorage.getItem(VIEW_STORAGE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function saveLocalView() {
  if (!viewReady) return;
  try {
    sessionStorage.setItem(
      VIEW_STORAGE_KEY,
      JSON.stringify({
        scrollTop: listRef.value?.scrollTop ?? 0,
        keyword: keyword.value,
        lastBookPath: lastBookPath.value
      })
    );
  } catch {
    // sessionStorage 不可用时忽略
  }
}

function onListScroll() {
  clearTimeout(scrollSaveTimer);
  scrollSaveTimer = setTimeout(saveLocalView, 120);
}

watch(keyword, () => saveLocalView());

function restoreScroll(saved: SavedLocalView) {
  const listEl = listRef.value;
  if (!listEl) return;

  // 优先滚动到刚刚打开的那本书
  if (saved.lastBookPath) {
    const target = Array.from(listEl.querySelectorAll('[data-path]')).find(
      (node) => (node as HTMLElement).dataset.path === saved.lastBookPath
    ) as HTMLElement | undefined;
    if (target) {
      const listRect = listEl.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const centered = listEl.scrollTop + (targetRect.top - listRect.top) - (listEl.clientHeight - targetRect.height) / 2;
      listEl.scrollTop = Math.max(0, centered);
      return;
    }
  }
  if (typeof saved.scrollTop === 'number') listEl.scrollTop = saved.scrollTop;
}

let timer: any;
let jobTimer: any;

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  if (!q) return list.value;
  return list.value.filter((book: any) => String(book.name || '').toLowerCase().includes(q));
});

const listHint = computed(() => {
  const total = list.value.length;
  const shown = filtered.value.length;
  return keyword.value.trim() ? `筛选出 ${shown} / ${total} 本` : `共 ${total} 本`;
});

function hasStaleUpdates() {
  const ttl = 10 * 60 * 1000;
  return list.value.some((book: any) => book.bookId && (!book.remoteChapters || !book.checkedMs || Date.now() - book.checkedMs > ttl));
}

async function getBookList(refresh = false) {
  if (!refresh && checking.value) return;
  try {
    const res = await getTomatoLocalBooks(refresh);
    list.value = res?.data?.books || [];
  } catch {
    // ignore
  } finally {
    loading.value = false;
  }
}

async function handleCheckUpdates() {
  if (checking.value) return;
  checking.value = true;
  try {
    await getBookList(true);
  } finally {
    checking.value = false;
  }
}

function jobState(job: any) {
  return String(job?.state ?? '').toLowerCase();
}

function isActiveState(state: string) {
  return state === 'queued' || state === 'running';
}

const hasActiveJob = computed(() => jobs.value.some((job: any) => isActiveState(jobState(job))));

function activeJobFor(book: any) {
  if (!book?.bookId) return undefined;
  return jobs.value.find((job: any) => String(job.book_id) === String(book.bookId) && isActiveState(jobState(job)));
}

function jobPercent(job: any): number | null {
  const progress = job?.progress;
  if (!progress || !progress.chapter_total) return null;
  return Math.min(100, Math.round(((progress.saved_chapters ?? 0) / progress.chapter_total) * 100));
}

function jobProgressText(job: any) {
  if (jobState(job) === 'queued') return '排队中…';
  const progress = job?.progress;
  if (progress && progress.chapter_total) return `更新中 ${progress.saved_chapters ?? 0}/${progress.chapter_total}`;
  return '更新中…';
}

async function refreshJobs() {
  try {
    const res = await listTomatoJobs();
    const items = (res.data?.items ?? []).slice().sort((a: any, b: any) => b.id - a.id);
    let needRefreshList = false;
    for (const job of items) {
      const state = jobState(job);
      const prev = jobStates.get(job.id);
      if (prev && prev !== state && (state === 'done' || state === 'failed' || state === 'canceled')) needRefreshList = true;
      jobStates.set(job.id, state);
    }
    jobs.value = items;
    if (needRefreshList) await getBookList(false);
  } catch {
    // ignore
  }
}

async function handleUpdate(book: any) {
  if (!book.bookId || hasActiveJob.value) return;
  try {
    await downloadTomato(book.bookId, book.name);
    await refreshJobs();
  } catch {
    // request() 已经弹出提示
  }
}

async function handleCancelJob(job: any) {
  if (!job?.id) return;
  try {
    await cancelTomatoJob(job.id);
  } catch {
    // ignore
  }
  await refreshJobs();
  await getBookList(false);
}

async function handleOpenDir() {
  if (openDirLoading.value) return;
  openDirLoading.value = true;
  await openDir().catch(() => {});
  openDirLoading.value = false;
}

onMounted(async () => {
  const saved = readSavedView();
  if (typeof saved.keyword === 'string') keyword.value = saved.keyword;
  if (saved.lastBookPath) lastBookPath.value = saved.lastBookPath;

  await getBookList(false);
  await nextTick();
  restoreScroll(saved);
  viewReady = true;

  await refreshJobs();
  if (hasStaleUpdates()) handleCheckUpdates();
  timer = setInterval(() => getBookList(false), 5000);
  jobTimer = setInterval(() => refreshJobs(), 1500);
});

onBeforeUnmount(() => {
  clearTimeout(scrollSaveTimer);
  saveLocalView();
  viewReady = false;
  if (timer) clearInterval(timer);
  if (jobTimer) clearInterval(jobTimer);
});

function showChapter(item: any) {
  lastBookPath.value = item.path;
  saveLocalView();
  router.push({
    path: '/chapter',
    query: {
      filePath: item.path,
      name: item.name
    }
  });
}

async function handleDelete(item: any) {
  if (activeJobFor(item)) {
    message.info('这本书正在更新中，请先取消更新再删除');
    return;
  }
  const res = await deleteLocalBook(item.path).catch(() => {});
  if (res?.data?.deleted) {
    if (res.data.cacheCleared) message.success('已删除，并清理了下载缓存');
    await getBookList(false);
  }
}
</script>
