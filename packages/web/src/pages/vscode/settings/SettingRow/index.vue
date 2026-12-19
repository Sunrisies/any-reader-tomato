<template>
  <div class="v-setting">
    <div class="v-setting__label">{{ props.title }}</div>
    <div class="v-setting__control">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  title: string;
}>();
</script>
