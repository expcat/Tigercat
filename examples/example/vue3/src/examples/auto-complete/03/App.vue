<script setup lang="ts">
import { ref, watch } from 'vue'
import { AutoComplete } from '@expcat/tigercat-vue/AutoComplete'

const initialOptions = [
  { id: 'framework-react', label: 'React', value: 'react' },
  { id: 'framework-vue', label: 'Vue', value: 'vue' },
  { id: 'framework-svelte', label: 'Svelte', value: 'svelte' }
]
const rankedOptions = [...initialOptions].sort((a, b) => b.label.localeCompare(a.label))
const value = ref<string | number | undefined>()
const searchValue = ref('')
const options = ref(initialOptions)

watch(searchValue, (query, _previous, onCleanup) => {
  const timer = window.setTimeout(() => {
    options.value = query ? rankedOptions : initialOptions
  }, 1200)
  onCleanup(() => window.clearTimeout(timer))
})
</script>

<template>
  <div class="space-y-2">
    <p class="text-sm text-[var(--tiger-text-secondary)]">
      输入 e，悬停 Vue。指针停在原处，等候选重新排序，再按 Enter 提交 Vue。
    </p>
    <AutoComplete
      v-model="value"
      v-model:search-value="searchValue"
      :options="options"
      allow-free-input
      placeholder="输入或选择框架"
      class="w-full max-w-sm" />
    <p class="text-sm text-[var(--tiger-text-secondary)]">
      query: {{ searchValue || '空' }} · value: {{ value ?? '未提交' }}
    </p>
  </div>
</template>
