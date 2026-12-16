<script setup lang="ts">
import { AutoComplete } from '@expcat/tigercat-vue/AutoComplete'

const options = Array.from({ length: 1000 }, (_, index) => ({
  label: `条目 ${index + 1}`,
  value: index + 1
}))
</script>

<template>
  <AutoComplete
    aria-label="查找条目"
    placeholder="搜索条目"
    :options="options"
    :list-height="256" />
</template>
