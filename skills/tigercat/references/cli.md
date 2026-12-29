---
name: tigercat-cli
description: Tigercat CLI commands and validation notes
---

# CLI

Package: `@expcat/tigercat-cli`. CSS / `doctor`: [getting-started.md](getting-started.md).

| Command                          | Purpose                       | Key options                                           |
| -------------------------------- | ----------------------------- | ----------------------------------------------------- |
| `tigercat create <name>`         | Create a Vue 3 or React app   | `--template vue3 \| react`, `--preset blank \| shell` |
| `tigercat migrate`               | Rewrite deleted import names  | `--write`, `--dir`                                    |
| `tigercat add [components...]`   | Add component demos/imports   | `--framework`, `--install`, `--snippet`               |
| `tigercat playground`            | Start a temporary preview app | `--template`, `--port`, `--no-open`                   |
| `tigercat generate test`         | Generate component test stubs | `--framework vue3 \| react \| both`                   |
| `tigercat generate doc-template` | Generate component doc stubs  | `--output`, `--dry-run`                               |
| `tigercat doctor`                | Validate app environment      | `--json`                                              |

CLI templates and `doctor` are Tailwind CSS v4-only. `doctor` fails missing, old, or unverifiable Tailwind and requires `@tailwindcss/vite` v4. The CLI version is the CLI `package.json` version. `doctor` requires that same major. Component names come from `scripts/lib/public-components.mjs`. API docs are `pnpm docs:api`, not a CLI command. `add` writes subpath imports and installs the locked package version. When both Vue and React are installed, pass `--framework`. `create --preset shell` scaffolds `AppShell` with a static route-title table. `create` lists files before overwrite. `migrate` previews import-specifier and deleted-name rewrites (`Kanban`, `ImageViewer`, `DonutChart`, `Stepper`); `--write` updates the listed files and does not rewrite props. Old datepicker declarations that cannot be migrated automatically are preserved unchanged and reported individually. The name list is `REMOVED_PUBLIC_NAMES` in `scripts/lib/public-components.mjs`. `doctor` fails when the packaged skill catalog version or file digest disagrees with this CLI. Templates write `.gitignore` and `packageManager`. Snippet and generate output stay inside the project, and existing files are skipped. An existing playground refreshes its lockfile from the current template before `pnpm exec vite`.

Focused checks: `pnpm --filter @expcat/tigercat-cli build`, `pnpm test -- tests/core/cli.spec.ts`, `pnpm lint`.

Next: [getting-started.md](getting-started.md)
