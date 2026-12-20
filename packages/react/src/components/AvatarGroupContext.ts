import { createContext } from 'react'
import type { AvatarShape, AvatarSize } from '@expcat/tigercat-core'

export interface AvatarGroupContextValue {
  size?: AvatarSize
  shape?: AvatarShape
  itemClass: string
}

export const AvatarGroupContext = createContext<AvatarGroupContextValue | null>(null)
