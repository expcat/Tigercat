<script setup lang="ts">
import { Mentions } from '@expcat/tigercat-vue/Mentions'

const options = Array.from({ length: 1000 }, (_, index) => ({
  label: `成员 ${index + 1}`,
  value: `member${index + 1}`
}))
</script>

<template>
  <Mentions
    aria-label="查找成员"
    placeholder="输入 @ 提及成员"
    :options="options"
    :list-height="256" />
</template>
