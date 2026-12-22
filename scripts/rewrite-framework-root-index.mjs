import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const framework = process.argv[2]

const frameworkConfig = {
  react: {
    packageDir: 'packages/react',
    sourceFile: 'src/index.tsx'
  },
  vue: {
    packageDir: 'packages/vue',
    sourceFile: 'src/index.ts'
  }
}

const config = frameworkConfig[framework]

if (!config) {
  throw new Error('Usage: node scripts/rewrite-framework-root-index.mjs <react|vue>')
}

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const packageDir = join(repoRoot, config.packageDir)
const sourcePath = join(packageDir, config.sourceFile)
const distPath = join(packageDir, 'dist', 'index.mjs')

const source = readFileSync(sourcePath, 'utf8')
const lines = source.split(/\r?\n/)
const output = []

let isTypeExportBlock = false
let wroteMessageRoot = false
let wroteNotificationRoot = false
let wroteLoadingBarRoot = false

function toRuntimeSpecifier(specifier) {
  if (!specifier.startsWith('.')) {
    return specifier
  }

  return `${specifier}.mjs`
}

function assertRelativeTarget(specifier) {
  if (!specifier.startsWith('.')) {
    return
  }

  const targetPath = join(packageDir, 'dist', specifier.replace(/^\.\//, ''))

  if (!existsSync(targetPath)) {
    throw new Error(`Missing root export target for ${framework}: ${targetPath}`)
  }
}

function createMessageRootExport() {
  wroteMessageRoot = true

  return `import { messageBridge } from './internal/imperative-bridge.mjs';
function loadMessage() {
  return import('./components/MessageRoot.mjs');
}
function forwardMessage(method, options) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }
  let closeMessage = null;
  let requestedClose = false;
  messageBridge.run((Message) => {
    const close = Message[method](options);
    if (requestedClose) {
      close();
    } else {
      closeMessage = close;
    }
  }, loadMessage);
  return () => {
    if (closeMessage) {
      closeMessage();
      closeMessage = null;
    } else {
      requestedClose = true;
    }
  };
}
const Message = {
  success(options) {
    return forwardMessage('success', options);
  },
  warning(options) {
    return forwardMessage('warning', options);
  },
  error(options) {
    return forwardMessage('error', options);
  },
  info(options) {
    return forwardMessage('info', options);
  },
  loading(options) {
    return forwardMessage('loading', options);
  },
  clear() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    messageBridge.run((Message) => {
      Message.clear();
    }, loadMessage);
  }
};
export { Message };`
}

function createNotificationRootExport() {
  wroteNotificationRoot = true

  return `import { notificationBridge } from './internal/imperative-bridge.mjs';
function loadNotification() {
  return import('./components/NotificationRoot.mjs');
}
function forwardNotification(method, options) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }
  let closeNotification = null;
  let requestedClose = false;
  notificationBridge.run((notification) => {
    const close = notification[method](options);
    if (requestedClose) {
      close();
    } else {
      closeNotification = close;
    }
  }, loadNotification);
  return () => {
    if (closeNotification) {
      closeNotification();
      closeNotification = null;
    } else {
      requestedClose = true;
    }
  };
}
const notification = {
  success(options) {
    return forwardNotification('success', options);
  },
  warning(options) {
    return forwardNotification('warning', options);
  },
  error(options) {
    return forwardNotification('error', options);
  },
  info(options) {
    return forwardNotification('info', options);
  },
  clear(position) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    notificationBridge.run((notification) => {
      notification.clear(position);
    }, loadNotification);
  }
};
export { notification };`
}

function createLoadingBarRootExport() {
  wroteLoadingBarRoot = true

  return `import { loadingBarBridge } from './internal/imperative-bridge.mjs';
function loadLoadingBar() {
  return import('./components/LoadingBarRoot.mjs');
}
function enqueueLoadingBar(command) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  loadingBarBridge.run((LoadingBar) => {
    applyLoadingBarCommand(LoadingBar, command);
  }, loadLoadingBar);
}
function applyLoadingBarCommand(api, command) {
  if (command.type === 'start') {
    api.start(command.options);
    return;
  }
  if (command.type === 'set') {
    api.set(command.percentage);
    return;
  }
  if (command.type === 'inc') {
    api.inc(command.delta);
    return;
  }
  api[command.type]();
}
const LoadingBar = {
  start(options) {
    enqueueLoadingBar({ type: 'start', options });
  },
  set(percentage) {
    enqueueLoadingBar({ type: 'set', percentage });
  },
  inc(delta) {
    enqueueLoadingBar({ type: 'inc', delta });
  },
  finish() {
    enqueueLoadingBar({ type: 'finish' });
  },
  error() {
    enqueueLoadingBar({ type: 'error' });
  },
  clear() {
    enqueueLoadingBar({ type: 'clear' });
  }
};
export { LoadingBar };`
}

for (let index = 0; index < lines.length; index += 1) {
  const trimmed = lines[index].trim()

  if (isTypeExportBlock) {
    if (trimmed.includes('} from ')) {
      isTypeExportBlock = false
    }

    continue
  }

  if (!trimmed || trimmed.startsWith('//')) {
    continue
  }

  if (trimmed.startsWith('export type {')) {
    if (!trimmed.includes('} from ')) {
      isTypeExportBlock = true
    }

    continue
  }

  if (trimmed.startsWith('export * from ')) {
    if (trimmed === "export * from '@expcat/tigercat-core'") {
      continue
    }
    output.push(trimmed.endsWith(';') ? trimmed : `${trimmed};`)
    continue
  }

  if (!trimmed.startsWith('export {')) {
    continue
  }

  let statement = trimmed

  while (!statement.includes(' from ') && index + 1 < lines.length) {
    index += 1
    statement = `${statement} ${lines[index].trim()}`
  }

  statement = statement.replace(/\s+/g, ' ').replace(/;$/, '')

  const match = statement.match(/ from '([^']+)'$/)

  if (!match) {
    continue
  }

  const nextSpecifier = toRuntimeSpecifier(match[1])

  if (statement === "export { Message } from './components/MessageRoot'") {
    if (!wroteMessageRoot) {
      output.push(createMessageRootExport())
    }

    continue
  }

  if (statement === "export { notification } from './components/NotificationRoot'") {
    if (!wroteNotificationRoot) {
      output.push(createNotificationRootExport())
    }

    continue
  }

  if (statement === "export { LoadingBar } from './components/LoadingBarRoot'") {
    if (!wroteLoadingBarRoot) {
      output.push(createLoadingBarRootExport())
    }

    continue
  }

  assertRelativeTarget(nextSpecifier)

  output.push(`${statement.replace(match[1], nextSpecifier)};`)
}

writeFileSync(distPath, `${output.join('\n')}\n`)
