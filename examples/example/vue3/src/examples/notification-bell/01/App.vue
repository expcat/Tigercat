<script setup lang="ts">
import { ref } from 'vue'
import { NotificationBell } from '@expcat/tigercat-vue/NotificationBell'
import type { NotificationItem } from '@expcat/tigercat-core'

const items = ref<NotificationItem[]>([
  { id: '1', title: '审批通过', read: false },
  { id: '2', title: '周报已读', read: true }
])
const status = ref('等待操作')

function onItemClick(item: NotificationItem) {
  status.value = `已点击：${item.title}`
}

function onMarkAllRead() {
  items.value = items.value.map((entry) => ({ ...entry, read: true }))
}

function onViewAll() {
  status.value = '查看全部通知'
}

function onItemReadChange(item: NotificationItem, read: boolean) {
  items.value = items.value.map((entry) => (entry.id === item.id ? { ...entry, read } : entry))
}
</script>

<template>
  <div>
    <NotificationBell
      :items="items"
      view-all-text="查看全部通知"
      @item-click="onItemClick"
      @mark-all-read="onMarkAllRead"
      @view-all="onViewAll"
      @item-read-change="onItemReadChange" />
    <p role="status">{{ status }}</p>
  </div>
</template>
