<template>
  <SettingRow :title="props.title">
    <input
      class="v-input v-input--sm v-input--kbd"
      :value="modelValue"
      placeholder="按下快捷键"
      @input="(event: any) => (modelValue = event.target.value)"
      @keydown="keydown"
      @keyup="keyup"
    />
  </SettingRow>
</template>

<script setup lang="ts">
import SettingRow from '../SettingRow/index.vue';

const modelValue = defineModel<string>();

const props = defineProps<{
  title: string;
  keyText: string;
}>();

let isWatch = false;

watch(
  () => props.keyText,
  (v) => {
    if (isWatch) {
      modelValue.value = v;
    }
  }
);

function keydown() {
  isWatch = true;
}

function keyup() {
  isWatch = false;
}
</script>
