import { createContext, useContext } from 'react'

const FormItemRawValueContext = createContext<unknown>(undefined)

export const FormItemRawValueProvider = FormItemRawValueContext.Provider

export function useFormItemRawValue(): unknown {
  return useContext(FormItemRawValueContext)
}
