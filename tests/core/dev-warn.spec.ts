/**
 * @vitest-environment happy-dom
 */

import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { devWarn, resetDevWarnCache } from '@expcat/tigercat-core'

async function compileCoreDevWarn(
  nodeEnv?: string,
  options: { minify?: boolean; platform?: 'browser' | 'neutral' } = {}
): Promise<string> {
  const { outputFiles } = await build({
    stdin: {
      contents: "export { devWarn } from './packages/core/src/utils/dev-warn'",
      resolveDir: process.cwd()
    },
    bundle: true,
    format: 'cjs',
    platform: options.platform ?? 'browser',
    minify: options.minify ?? false,
    write: false,
    define: nodeEnv === undefined ? undefined : { 'process.env.NODE_ENV': JSON.stringify(nodeEnv) }
  })
  return outputFiles[0].text
}

function runWithOptionalProcess(
  code: string,
  calls: Array<[string, string]>,
  runtimeNodeEnv?: string
): string[] {
  const warned: string[] = []
  const module = { exports: {} as { devWarn?: (key: string, message: string) => void } }
  const sandbox: Record<string, unknown> = {
    module,
    exports: module.exports,
    console: { warn: (message: string) => warned.push(String(message)) }
  }
  if (runtimeNodeEnv !== undefined) sandbox.process = { env: { NODE_ENV: runtimeNodeEnv } }
  runInNewContext(code, sandbox)
  for (const [key, message] of calls) module.exports.devWarn?.(key, message)
  return warned
}

describe('devWarn', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>
  const originalNodeEnv = process.env.NODE_ENV

  beforeEach(() => {
    resetDevWarnCache()
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warnSpy.mockRestore()
    vi.unstubAllEnvs()
    process.env.NODE_ENV = originalNodeEnv
  })

  it('emits a warning once per unique key', () => {
    devWarn('a', 'first')
    devWarn('a', 'first')
    devWarn('b', 'second')
    expect(warnSpy).toHaveBeenCalledTimes(2)
    expect(warnSpy).toHaveBeenCalledWith('first')
    expect(warnSpy).toHaveBeenCalledWith('second')
  })

  it('is silent in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    devWarn('prod-key', 'should not appear')
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('is silent when NODE_ENV is missing', () => {
    delete process.env.NODE_ENV
    devWarn('missing-env', 'should not appear')
    vi.stubEnv('NODE_ENV', '')
    devWarn('empty-env', 'should not appear')
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('warns once per key in browser dev with only literal replacement and prunes prod bundles', async () => {
    const calls: Array<[string, string]> = [
      ['browser-a', 'browser dev first'],
      ['browser-a', 'browser dev first'],
      ['browser-b', 'browser dev second']
    ]
    const devCode = await compileCoreDevWarn('development')
    expect(devCode).not.toContain('globalThis.process')
    expect(runWithOptionalProcess(devCode, calls)).toEqual([
      'browser dev first',
      'browser dev second'
    ])

    const prodCode = await compileCoreDevWarn('production', { minify: true })
    expect(prodCode).not.toContain('browser dev')
    expect(prodCode).not.toContain('process')
    expect(prodCode).not.toContain('console.warn')
    expect(runWithOptionalProcess(prodCode, calls)).toEqual([])

    const unreplacedCode = await compileCoreDevWarn(undefined, { platform: 'neutral' })
    expect(unreplacedCode).toContain('process.env.NODE_ENV')
    expect(runWithOptionalProcess(unreplacedCode, calls)).toEqual([])
    expect(runWithOptionalProcess(unreplacedCode, calls, 'development')).toEqual([
      'browser dev first',
      'browser dev second'
    ])
    expect(runWithOptionalProcess(unreplacedCode, calls, 'production')).toEqual([])
  })
})
