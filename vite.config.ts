import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

function nodeBuiltinsBrowserStub(): Plugin {
  const VIRTUAL_PREFIX = '\0node-browser-stub:'
  const MODULE_STUB =
    'export const createRequire = () => () => ({});\nexport default { createRequire };\n'
  const FS_STUB =
    'export const existsSync = () => false;\nexport const readFileSync = () => new Uint8Array();\nexport default { existsSync, readFileSync };\n'
  const PATH_STUB =
    'export const resolve = (...parts) => parts.join("/");\nexport default { resolve };\n'
  const EMPTY_STUB = 'export default {};\n'

  const STUBS: Record<string, string> = {
    'node:module': MODULE_STUB,
    module: MODULE_STUB,
    'node:fs': FS_STUB,
    fs: FS_STUB,
    'node:path': PATH_STUB,
    path: PATH_STUB,
    'node:worker_threads': EMPTY_STUB,
    worker_threads: EMPTY_STUB,
  }

  return {
    name: 'node-builtins-browser-stub',
    enforce: 'pre',
    resolveId(id, _importer, options) {
      if (options?.ssr || process.env.VITEST) {
        return null
      }
      if (id in STUBS) {
        return `${VIRTUAL_PREFIX}${id}`
      }
      return null
    },
    load(id) {
      if (id.startsWith(VIRTUAL_PREFIX)) {
        const key = id.slice(VIRTUAL_PREFIX.length)
        return STUBS[key] ?? EMPTY_STUB
      }
      return null
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [nodeBuiltinsBrowserStub(), react(), tailwindcss()],
  worker: {
    format: 'es',
    plugins: () => [nodeBuiltinsBrowserStub()],
  },

  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },

  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'test/**/*.{test,spec}.{ts,tsx}'],
  },
})
