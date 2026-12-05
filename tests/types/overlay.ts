import type { DrawerProps } from '../../packages/react/src/components/Drawer'
import type { ModalProps } from '../../packages/react/src/components/Modal'

// @ts-expect-error Drawer owns the dialog tab stop.
export const drawerTabIndex: DrawerProps = { tabIndex: 0 }

// @ts-expect-error Modal owns the dialog tab stop.
export const modalTabIndex: ModalProps = { tabIndex: 0 }
