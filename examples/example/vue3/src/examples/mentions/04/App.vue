<script setup lang="ts">
import { ref, watch } from 'vue'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { Mentions } from '@expcat/tigercat-vue/Mentions'

const users = [
  { id: 'member-1', value: 'alpha', label: 'Alpha' },
  { id: 'member-2', value: 'beta', label: 'Beta' },
  { id: 'member-3', value: 'charlie', label: 'Charlie' }
]
const refreshedUsers = [users[2], users[0], users[1]]

const value = ref('')
const query = ref('')
const options = ref(users)
const picked = ref('')

watch(query, (value, _, onCleanup) => {
  options.value = users
  if (value !== 'a') return
  const timer = window.setTimeout(() => (options.value = refreshedUsers), 2500)
  onCleanup(() => window.clearTimeout(timer))
})
</script>

<template>
  <div class="w-full max-w-lg space-y-2">
    <FormItem label="异步提及">
      <Mentions
        v-model="value"
        :options="options"
        :filter-option="false"
        @search="query = $event"
        @select="picked = $event.id ?? $event.value" />
    </FormItem>
    <p class="text-sm">输入 @a，用方向键或鼠标高亮 Beta，等候选重排后按 Enter。</p>
    <output v-if="picked">已选成员 ID {{ picked }}</output>
  </div>
</template>
