<template>
  <div class="v-tree-item" :title="title">
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title?: string;
}>();
</script>
