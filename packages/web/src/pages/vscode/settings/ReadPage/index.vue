<template>
  <div>
    <SettingRow title="字体大小">
      <input v-model.number="settingStore.data.readStyle.fontSize" type="number" min="10" max="48" class="v-input v-input--sm v-input--num" />
      <span class="v-muted" style="font-size: 11px">px</span>
    </SettingRow>
    <SettingRow title="字体粗细">
      <input v-model.number="settingStore.data.readStyle.fontWeight" type="number" min="100" max="900" step="100" class="v-input v-input--sm v-input--num" />
    </SettingRow>
    <SettingRow title="行高">
      <input v-model.number="settingStore.data.readStyle.lineHeight" type="number" min="1" max="3" step="0.1" class="v-input v-input--sm v-input--num" />
    </SettingRow>
    <SettingRow title="文字间距">
      <input v-model.number="settingStore.data.readStyle.letterSpacing" type="number" min="0" max="10" step="0.5" class="v-input v-input--sm v-input--num" />
      <span class="v-muted" style="font-size: 11px">px</span>
    </SettingRow>
    <SettingRow title="段落间距">
      <input v-model.number="settingStore.data.readStyle.sectionSpacing" type="number" min="0" max="60" step="1" class="v-input v-input--sm v-input--num" />
      <span class="v-muted" style="font-size: 11px">px</span>
    </SettingRow>
    <SettingRow title="文字颜色">
      <div class="v-color-wrap">
        <input v-model="settingStore.data.readStyle.textColor" type="color" class="v-color" />
        <button class="v-btn v-btn--ghost v-btn--sm" @click="settingStore.data.readStyle.textColor = ''">重置</button>
      </div>
    </SettingRow>
    <SettingRow title="背景颜色">
      <div class="v-color-wrap">
        <input v-model="settingStore.data.readStyle.backgroundColor" type="color" class="v-color" />
        <button class="v-btn v-btn--ghost v-btn--sm" @click="settingStore.data.readStyle.backgroundColor = ''">重置</button>
      </div>
    </SettingRow>
    <SettingRow title="文字透明度">
      <input v-model.number="settingStore.data.readStyle.textOpacity" type="number" min="0" max="1" step="0.05" class="v-input v-input--sm v-input--num" />
      <button class="v-btn v-btn--ghost v-btn--sm" @click="settingStore.data.readStyle.textOpacity = 1">重置</button>
    </SettingRow>
  </div>
</template>

<script setup>
import { useSettingStore } from '@/stores/setting';
import SettingRow from '../SettingRow/index.vue';

const settingStore = useSettingStore();
</script>
