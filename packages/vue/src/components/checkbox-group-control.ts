import type { ComputedRef } from 'vue'
import type { CheckboxGroupContext } from './CheckboxGroup'

export const checkboxGroupControlModes = /* @__PURE__ */ new WeakMap<
  ComputedRef<CheckboxGroupContext>,
  ComputedRef<boolean>
>()
