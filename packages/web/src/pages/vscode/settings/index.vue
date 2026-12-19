<template>
  <div class="v-page">
    <div class="v-page__body v-settings">
      <section class="v-section">
        <div class="v-section__title">
          <span class="codicon codicon-keyboard"></span>
          快捷键
        </div>
        <KeyboardShortcuts />
      </section>

      <section class="v-section">
        <div class="v-section__title">
          <span class="codicon codicon-book"></span>
          阅读外观
        </div>
        <ReadPage />
      </section>

      <section class="v-section">
        <div class="v-section__title">
          <span class="codicon codicon-folder"></span>
          本地与缓存
        </div>
        <SettingRow title="本地书籍目录">
          <input v-model="settingStore.data.bookDir" class="v-input v-input--sm" spellcheck="false" />
        </SettingRow>
        <SettingRow title="缓存">
          <button class="v-btn v-btn--secondary v-btn--sm" @click="clearCache">
            <span class="codicon codicon-trash"></span>
            清除缓存
          </button>
        </SettingRow>
      </section>
    </div>
  </div>
</template>

<script setup>
import { message } from 'ant-design-vue';
import { useSettingStore } from '@/stores/setting';
import * as cacheApi from '@/api/modules/cache';
import KeyboardShortcuts from './KeyboardShortcuts/index.vue';
import ReadPage from './ReadPage/index.vue';
import SettingRow from './SettingRow/index.vue';

const settingStore = useSettingStore();

function clearCache() {
  cacheApi.clear().then((res) => {
    if (res?.code === 0) {
      message.success('操作成功');
    }
  });
}
</script>
