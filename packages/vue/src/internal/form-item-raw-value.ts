import type { ComputedRef, InjectionKey } from 'vue'

export const FORM_ITEM_RAW_VALUE_INJECTION_KEY: InjectionKey<ComputedRef<unknown>> =
  Symbol('TigerFormItemRawValue')
