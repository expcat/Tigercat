/**
 * @vitest-environment node
 *
 * 远程模式(HTTP SkillSource)测试:用本地 node:http 服务模拟 GitHub Pages 的
 * /mcp/ 路由(服务仓库根下的 context7.json 与 skills/tigercat/**),不触真网。
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join, resolve } from 'node:path'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import {
  diagnoseTigercatMcp,
  getTigercatComponent,
  loadSkillIndex,
  packagedSkillRoot
} from '@expcat/tigercat-mcp'
import { readReferenceSource } from '../../packages/mcp/src/skill-index'

const execFileAsync = promisify(execFile)
const root = process.cwd()

interface SkillServer {
  server: Server
  failPaths: Set<string>
  overrides: Map<string, string>
}

// prefix 非空时只在该前缀下服务(如 'mcp/'),模拟 Pages 子路径部署。
function createSkillServer(repoRoot: string, prefix = ''): SkillServer {
  const failPaths = new Set<string>()
  const overrides = new Map<string, string>()
  const server = createServer((request, response) => {
    void (async () => {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')
      let pathname = decodeURIComponent(url.pathname).replace(/^\/+/, '')

      if (!pathname || pathname.split('/').includes('..')) {
        response.statusCode = 400
        response.end('bad request')
        return
      }

      if (prefix) {
        if (!pathname.startsWith(prefix)) {
          response.statusCode = 404
          response.end('not found')
          return
        }
        pathname = pathname.slice(prefix.length)
      }

      if (failPaths.has(pathname)) {
        response.statusCode = 404
        response.end('not found')
        return
      }

      const contentType = pathname.endsWith('.json') ? 'application/json' : 'text/markdown'
      const override = overrides.get(pathname)
      if (override !== undefined) {
        response.setHeader('content-type', contentType)
        response.end(override)
        return
      }

      try {
        const content = await readFile(join(repoRoot, pathname))
        response.setHeader('content-type', contentType)
        response.end(content)
      } catch {
        response.statusCode = 404
        response.end('not found')
      }
    })()
  })

  return { server, failPaths, overrides }
}

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolvePromise) => {
    server.listen(0, '127.0.0.1', resolvePromise)
  })
  const { port } = server.address() as AddressInfo
  return `http://127.0.0.1:${port}/`
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolvePromise) => {
    server.close(() => resolvePromise())
  })
}

let skillServer: SkillServer
let baseUrl = ''

beforeAll(async () => {
  skillServer = createSkillServer(join(root, 'packages/mcp/snapshot'))
  baseUrl = await listen(skillServer.server)
})

afterAll(async () => {
  await close(skillServer.server)
})

describe('Tigercat MCP remote skill index', () => {
  it('loads the same inventory and allow-list remotely as from the local checkout', async () => {
    const remote = await loadSkillIndex({ baseUrl })
    const local = await loadSkillIndex(root)

    expect(remote.source.kind).toBe('http')
    expect(remote.root).toBe(baseUrl)
    expect(remote.context7.generated_by).toBe('pnpm docs:api')
    expect(remote.components.size).toBe(185)
    expect(remote.aliasTargetsByNormalizedName.get('grid')).toEqual(['Row', 'Col'])
    expect([...remote.allowedReferencePaths].sort()).toEqual(
      [...local.allowedReferencePaths].sort()
    )
  })

  it('routes component bundles and truncates snippets over HTTP', async () => {
    const index = await loadSkillIndex({ baseUrl })
    const result = await getTigercatComponent(index, {
      component: 'Button',
      framework: 'react',
      maxBytes: 300
    })

    expect(result.found).toBe(true)
    expect(result.matches[0].component.name).toBe('Button')
    expect(result.matches[0].sources.map((source) => source.path)).toEqual(
      expect.arrayContaining([
        'skills/tigercat/references/component-index.md',
        'skills/tigercat/references/shared/props/button.md',
        'skills/tigercat/references/examples/button.md',
        'skills/tigercat/references/react/index.md',
        'skills/tigercat/references/shared/patterns/common.md'
      ])
    )

    const truncated = result.matches[0].sources.find((source) => source.truncated)
    expect(truncated).toBeDefined()
    expect(Buffer.byteLength(truncated?.text ?? '', 'utf8')).toBeLessThanOrEqual(300)
  })

  it('rejects changed context7 bytes before parsing and accepts the restored mirror', async () => {
    skillServer.overrides.set('context7.json', 'tampered context7')
    try {
      await expect(loadSkillIndex({ baseUrl })).rejects.toThrow(
        'Remote skill digest does not match the packaged snapshot: context7.json'
      )
    } finally {
      skillServer.overrides.delete('context7.json')
    }

    expect((await loadSkillIndex({ baseUrl })).components.size).toBe(185)
  })

  it('checks full reference bytes for reads and probes, retries failures, and caches success', async () => {
    const index = await loadSkillIndex({ baseUrl })
    const path = 'skills/tigercat/references/shared/props/button.md'
    const original = await readFile(join(root, 'packages/mcp/snapshot', path), 'utf8')
    skillServer.overrides.set(path, `${original}\nTAMPERED_BODY\n`)
    try {
      await expect(
        getTigercatComponent(index, { component: 'Button', framework: 'react', maxBytes: 300 })
      ).rejects.toThrow(`Remote skill digest does not match the packaged snapshot: ${path}`)
      await expect(index.source.probe(path)).rejects.toThrow('Remote skill digest')

      skillServer.overrides.delete(path)
      const restored = await getTigercatComponent(index, {
        component: 'Button',
        framework: 'react',
        maxBytes: 300
      })
      expect(restored.found).toBe(true)
      expect(restored.matches[0].sources.find((source) => source.path === path)?.text).toContain(
        'ButtonProps'
      )

      skillServer.overrides.set(path, 'changed after successful read')
      expect(await index.source.readText(path)).toBe(original)
    } finally {
      skillServer.overrides.delete(path)
    }
  })

  it('rejects parent segments and non-allow-listed paths without fetching', async () => {
    const index = await loadSkillIndex({ baseUrl })

    await expect(readReferenceSource(index, '../package.json', 'test')).rejects.toThrow(
      'parent segments'
    )
    await expect(
      readReferenceSource(index, 'skills/tigercat/%2e%2e/%2e%2e/package.json', 'test')
    ).rejects.toThrow(/parent segments|not allowed/)
    await expect(readReferenceSource(index, 'docs/MIGRATION.md', 'test')).rejects.toThrow(
      'not allowed'
    )
  })

  it('reports HTTP failures with the URL and local/mirror hints', async () => {
    const path = 'skills/tigercat/references/theme.md'
    skillServer.failPaths.add(path)
    try {
      const index = await loadSkillIndex({ baseUrl })
      const error: unknown = await readReferenceSource(index, path, 'test').catch(
        (caught: unknown) => caught
      )

      expect(error).toBeInstanceOf(Error)
      const message = (error as Error).message
      expect(message).toContain('HTTP 404')
      expect(message).toContain(`${baseUrl}${path}`)
      expect(message).toContain('--root')
      expect(message).toContain('--base-url')
    } finally {
      skillServer.failPaths.delete(path)
    }
  })

  it('fails fast with a fetch hint when the base URL is unreachable', async () => {
    const closed = createServer(() => {})
    const closedUrl = await listen(closed)
    await close(closed)

    const error: unknown = await loadSkillIndex({ baseUrl: closedUrl, timeoutMs: 500 }).catch(
      (caught: unknown) => caught
    )

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('Failed to fetch Tigercat skill source')
    expect((error as Error).message).toContain('--base-url')
  })

  it('ships digests only in manifest.json and still accepts a matching legacy mirror', async () => {
    const snapshot = packagedSkillRoot()
    const version = JSON.parse(await readFile(join(snapshot, 'version.json'), 'utf8'))
    const manifest = JSON.parse(await readFile(join(snapshot, 'manifest.json'), 'utf8'))
    expect(version).toEqual({
      version: manifest.version,
      commit: expect.any(String),
      algorithm: 'sha256'
    })
    expect(manifest.files['context7.json']).toMatch(/^[a-f0-9]{64}$/)
    expect((await diagnoseTigercatMcp()).ok).toBe(true)

    skillServer.overrides.set('version.json', JSON.stringify({ ...version, files: manifest.files }))
    try {
      expect((await diagnoseTigercatMcp({ baseUrl })).remoteVersion).toBe(version.version)
      skillServer.overrides.set('version.json', JSON.stringify({ ...version, files: {} }))
      await expect(loadSkillIndex({ baseUrl })).rejects.toThrow(/version.json digest/)
    } finally {
      skillServer.overrides.delete('version.json')
    }
  })

  it('rejects mismatched versions in both mirror metadata files', async () => {
    skillServer.overrides.set('version.json', JSON.stringify({ version: '9.9.9-test' }))
    try {
      await expect(diagnoseTigercatMcp({ baseUrl })).rejects.toThrow(/does not match package/)
      skillServer.overrides.delete('version.json')
      const manifest = JSON.parse(
        await readFile(join(packagedSkillRoot(), 'manifest.json'), 'utf8')
      )
      skillServer.overrides.set(
        'manifest.json',
        JSON.stringify({ ...manifest, version: '9.9.9-test' })
      )
      await expect(loadSkillIndex({ baseUrl })).rejects.toThrow(/manifest.json/)
      skillServer.overrides.set(
        'manifest.json',
        JSON.stringify({
          ...manifest,
          files: {
            ...manifest.files,
            'context7.json': '0'.repeat(64)
          }
        })
      )
      await expect(loadSkillIndex({ baseUrl })).rejects.toThrow(/Remote skill digest/)
    } finally {
      skillServer.overrides.delete('version.json')
      skillServer.overrides.delete('manifest.json')
    }
  }, 15_000)

  it('normalizes a subpath base URL without a trailing slash (Pages-like layout)', async () => {
    const prefixed = createSkillServer(join(root, 'packages/mcp/snapshot'), 'mcp/')
    const prefixedUrl = await listen(prefixed.server)
    try {
      const index = await loadSkillIndex({ baseUrl: `${prefixedUrl}mcp` })

      expect(index.root).toBe(`${prefixedUrl}mcp/`)
      expect(index.components.size).toBe(185)
    } finally {
      await close(prefixed.server)
    }
  })
})

describe('Tigercat MCP stdio server (remote mode)', () => {
  it('recovers a failed remote session, serves healthy requests and caches reads in it, and doctors via the env fallback', async () => {
    const serverPath = resolve(root, 'packages/mcp/dist/index.js')
    if (!existsSync(serverPath)) {
      throw new Error(`Missing MCP build: ${serverPath}`)
    }

    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [serverPath, '--base-url', baseUrl]
    })
    const client = new Client({ name: 'tigercat-mcp-recovery-test', version: '0.0.0' })
    const skillPath = 'skills/tigercat/SKILL.md'
    skillServer.failPaths.add('context7.json')
    let closedPid: number | null = null
    try {
      await client.connect(transport)
      const failed = await client.callTool({
        name: 'tigercat_search',
        arguments: { query: 'Button' }
      })
      expect(failed.isError).toBe(true)
      expect(JSON.parse(String(failed.content[0].text)).error).toContain('HTTP 404')
      await expect(client.readResource({ uri: 'tigercat://inventory' })).rejects.toThrow('HTTP 404')

      skillServer.failPaths.delete('context7.json')
      const [recovered, inventory] = await Promise.all([
        client.callTool({ name: 'tigercat_search', arguments: { query: 'Button' } }),
        client.readResource({ uri: 'tigercat://inventory' })
      ])
      expect(recovered.isError).not.toBe(true)
      expect(JSON.parse(String(recovered.content[0].text)).results[0].name).toBe('Button')
      expect(JSON.parse(String(inventory.contents[0].text)).componentCount).toBe(185)

      skillServer.failPaths.add('context7.json')
      await expect(client.readResource({ uri: 'tigercat://inventory' })).resolves.toEqual(inventory)

      skillServer.failPaths.delete('context7.json')
      const tools = await client.listTools()
      expect(tools.tools.map((tool) => tool.name)).toEqual(
        expect.arrayContaining([
          'tigercat_search',
          'tigercat_component',
          'tigercat_route',
          'tigercat_reference'
        ])
      )

      const lookup = await client.callTool({
        name: 'tigercat_component',
        arguments: { component: 'Grid', framework: 'react', maxBytes: 500 }
      })
      expect(lookup.isError).not.toBe(true)
      expect(
        JSON.parse(String(lookup.content[0].text)).matches.map((match) => match.component.name)
      ).toEqual(['Row', 'Col'])

      const blocked = await client.callTool({
        name: 'tigercat_reference',
        arguments: { path: '../package.json' }
      })
      expect(blocked.isError).toBe(true)
      expect(JSON.parse(String(blocked.content[0].text)).error).toContain('parent segments')

      const firstRead = await client.callTool({
        name: 'tigercat_reference',
        arguments: { path: skillPath }
      })
      expect(firstRead.isError).not.toBe(true)
      const expectedSkill = await readFile(join(root, 'packages/mcp/snapshot', skillPath), 'utf8')
      expect(String(firstRead.content[1].text)).toBe(
        `===== reference material: ${skillPath} =====\n${expectedSkill}`
      )

      skillServer.failPaths.add(skillPath)
      try {
        const reference = await client.callTool({
          name: 'tigercat_reference',
          arguments: { path: skillPath }
        })
        expect(reference.isError).not.toBe(true)
        expect(reference.content).toEqual(firstRead.content)
      } finally {
        skillServer.failPaths.delete(skillPath)
      }
    } finally {
      skillServer.failPaths.delete('context7.json')
      skillServer.failPaths.delete(skillPath)
      closedPid = transport.pid
      await client.close()
    }

    expect(transport.pid).toBeNull()
    expect(closedPid).not.toBeNull()
    expect(() => process.kill(closedPid as number, 0)).toThrowError(
      expect.objectContaining({ code: 'ESRCH' })
    )
    expect(skillServer.failPaths.size).toBe(0)

    const doctor = await execFileAsync(process.execPath, [serverPath, '--doctor'], {
      timeout: 15_000,
      env: { ...process.env, TIGERCAT_MCP_BASE_URL: baseUrl }
    })
    expect(doctor.stdout).toContain('Tigercat MCP doctor: ok')
    expect(doctor.stdout).toContain('mode: remote')
    expect(doctor.stdout).toContain(baseUrl)
  }, 15_000)
})
