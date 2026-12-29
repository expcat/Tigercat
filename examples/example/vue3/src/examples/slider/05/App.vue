<script setup lang="ts">
import { ref } from 'vue'
import { Slider } from '@expcat/tigercat-vue/Slider'

const value = ref(30)
</script>

<template>
  <div class="w-full max-w-sm" style="direction: rtl">
    <Slider
      v-model="value"
      :marks="{ 0: '0', 50: '50', 100: '100' }"
      :format-tooltip="(next: number) => `${next}%`"
      aria-label="Volume" />
  </div>
</template>
