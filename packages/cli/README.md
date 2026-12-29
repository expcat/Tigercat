# @expcat/tigercat-cli

CLI tooling for the [Tigercat](https://github.com/expcat/Tigercat) UI component library.

## Installation

The commands below use the preview channel `@next`; omit it for stable. Current versions and compatibility are in the [root README](https://github.com/expcat/Tigercat/blob/main/README.md).

```bash
pnpm add -g @expcat/tigercat-cli@next
# or
npx @expcat/tigercat-cli@next
```

## Usage Examples

### Start a Vue 3 project

```bash
tigercat create admin-console --template vue3
cd admin-console
pnpm install
pnpm dev
```

Preview the generated file list without writing files:

```bash
tigercat create admin-console --template vue3 --dry-run
```

### Start a React project

```bash
tigercat create design-lab --template react
cd design-lab
pnpm install
pnpm dev
```

### Add component boilerplate to an existing project

Run from a project that already depends on `@expcat/tigercat-vue` or `@expcat/tigercat-react`:

```bash
tigercat add Button Form Input Select
tigercat add --framework vue3 --install --snippet src/tigercat-components.ts
```

When no component names are provided, `add` opens an interactive multi-select prompt.
The command prints the correct package import, detects missing peer dependencies,
can install them with `--install`, and creates `src/components/*Demo.vue` or
`src/components/*Demo.tsx` files when a `src/components` directory exists.

```bash
tigercat add Button Form Input Select --dry-run
```

### Open a temporary playground

```bash
tigercat playground --template vue3 --port 3456
tigercat playground --template react --port 3457
tigercat playground --template react --no-open
```

Playground files are created under `.tigercat-playground/` in the current working directory.

Re-running `playground` in an existing directory refreshes `package.json` and `.gitignore`, then runs `pnpm install`. It does not rewrite `src/style.css` or other template files. For an older playground, register the installed Tigercat dist files in its existing `src/style.css` while preserving your custom CSS; see [manual installation](../../README.md#手动安装).

```bash
tigercat playground --template react --port 3457 --dry-run
```

### Generate starter tests and doc templates

```bash
tigercat generate test Button --framework both
tigercat generate doc-template Button --output docs/components
```

API reference docs are generated inside the monorepo with `pnpm docs:api`; the CLI does not bundle that generator.

### Check project compatibility

```bash
tigercat doctor
tigercat doctor --json
```

`doctor` verifies `package.json`, Node.js, pnpm, Tailwind CSS, Tigercat peer dependencies,
template dependency compatibility, and the supported version compatibility matrix. JSON output is
designed for CI and automated diagnostics.

### Rewrite deleted import names

`migrate` previews replacements for removed export names and obsolete import paths. It preserves local bindings and does not migrate props. Old datepicker declarations that cannot be migrated automatically are preserved unchanged and reported individually. Pass `--write` to update the listed files:

```bash
tigercat migrate
tigercat migrate --write
```

The full command matrix for agents is
[cli.md](https://github.com/expcat/Tigercat/blob/main/skills/tigercat/references/cli.md).

## Windows Support

The CLI is fully cross-platform. All template file paths use forward slashes and are
resolved via Node.js `path.resolve()` at write time, so they work correctly on Windows
with backslash paths, paths containing spaces, and UNC paths.

### Package Manager `.cmd` Shims

When installed globally or locally, each package manager creates platform-specific shims
so that `tigercat` can be invoked directly from PowerShell, CMD, or Git Bash:

| Package manager | Global install                          | Shim files created                              |
| --------------- | --------------------------------------- | ----------------------------------------------- |
| **pnpm**        | `pnpm add -g @expcat/tigercat-cli@next` | `tigercat.cmd`, `tigercat` (sh)                 |
| **npm**         | `npm i -g @expcat/tigercat-cli@next`    | `tigercat.cmd`, `tigercat` (sh), `tigercat.ps1` |
| **bun**         | `bun add -g @expcat/tigercat-cli@next`  | `tigercat.cmd`, `tigercat` (sh)                 |

For local (non-global) installs, run via `npx tigercat`, `pnpm exec tigercat`, or
`bunx tigercat`. The `#!/usr/bin/env node` shebang in the built output is used by all
three package managers to locate the Node.js runtime.

On Windows, spawn pnpm with `shell: true` when using Corepack; repo scripts
already do this via `scripts/utils/pnpm.mjs`.

## License

MIT
