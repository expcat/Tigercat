---
name: tigercat-command-apis
description: Imperative Message, notification, and LoadingBar root APIs
---

# Command APIs

`Message`、`notification`、`LoadingBar` 是根入口命令式 API，不是空组件。从包根导入；PascalCase 子路径 `/Message`、`/LoadingBar` 是懒加载 Root。不要渲染空的 `<Message />`。

```ts
import { Message, notification, LoadingBar } from '@expcat/tigercat-react'
// Vue: '@expcat/tigercat-vue'

Message.info('Saved')
Message.loading({ content: 'Saving', duration: 0 })
notification.info({
  title: 'Done',
  actions: [{ label: 'Undo', onClick: () => {} }]
})
LoadingBar.start()
LoadingBar.set(40)
LoadingBar.finish()
```

## Rules

- `notification` **不是**公开组件；收件箱 UI 用 `NotificationCenter`。
- 命令参数类型是 `MessageOptions` / `NotificationOptions`。`MessageProps` / `NotificationProps` / `LoadingBarProps` 是条目/容器字段。
- `Message` 和 `notification` 只改当前 `ConfigProvider` 渲染的队列，读这一层的文案和方向。调用点不另开 React root 或 Vue app。服务端调用什么都不做。先挂上 `ConfigProvider`。
- 同一个 `key` 替换那一条。`onClose` 抛错也不会把条目留在界面上。宿主 `ConfigProvider` 卸载时，该宿主队列里尚未关闭的 Message 与 `notification` 会立即各触发一次 `onClose` 并清空（含 `duration: 0` 与暂停计时中的条目），已手动关闭的不重复触发，外层 Provider 的队列不受影响。
- `Message` 默认可关闭。指针或焦点在条目上时暂停计时。同一位置超出上限时丢掉最旧的一条。`loading` 不自动关。负时长和 `NaN` 不自动关。
- `notification` 的主动作是一颗按钮（`actionLabel`，默认 locale 的查看文案）。`onCardClick` 可另外处理非交互卡片区域的点击，上下文同 `actions` 的 `{ id, close }`；按钮和链接不触发它，卡片不获得键盘焦点，也不自动关闭。需要「整条点击加一个按钮」时只传 `onCardClick` 与 `actions`，需要关闭时调用 `close()` 或用 `closeOnClick`。
- 声明式容器：Vue 发 `close`（`@close`），不要只绑 `:on-close`。
- 关闭名走 locale：`common.closeMessageAriaLabel` / `closeNotificationAriaLabel`。LoadingBar 默认名是 `common.loadingText`。
- `Message.loading({ duration })` 尊重传入 duration。`LoadingBar` 省略选项的 `start()` 沿用上次 color，直到 hide 或 clear。`error` 和 `finish` 共用 `start` 计数；还有未结束的 `start` 时保持加载。

条目/容器 props 见 [message.md](shared/props/message.md) 的 `## Message`、[loading-bar.md](shared/props/loading-bar.md) 的 `## LoadingBar`、[notification-container.md](shared/props/notification-container.md) 的 `## NotificationContainer`。绑定差异见 [common.md](shared/patterns/common.md)。文案见 [i18n.md](i18n.md)。

Next: [getting-started.md](getting-started.md) · [i18n.md](i18n.md) · [component-index.md](component-index.md)
