import type { AvatarShape, AvatarSize } from '@expcat/tigercat-core'

export interface AvatarGroupContext {
  size?: AvatarSize
  shape?: AvatarShape
  itemClass: string
}

export const AVATAR_GROUP_INJECTION_KEY = Symbol('TigerAvatarGroup')
