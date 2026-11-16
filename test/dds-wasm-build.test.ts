import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

describe('WASM DDS productie-build compatibiliteit (Vite / Rollup)', () => {
  it('ddsLoader.ts bevat geen statische browser-onveilige fs/path imports', () => {
    const loaderBron = fs.readFileSync(
      path.resolve(process.cwd(), 'src/engine/wasm/ddsLoader.ts'),
      'utf8'
    );

    expect(loaderBron).not.toMatch(/from\s+['"](?:node:)?fs['"]/);
    expect(loaderBron).not.toMatch(/from\s+['"](?:node:)?path['"]/);
    expect(loaderBron).not.toMatch(/import\(\s*['"](?:node:)?fs['"]\s*\)/);
    expect(loaderBron).not.toMatch(/import\(\s*['"](?:node:)?path['"]\s*\)/);
    expect(loaderBron).toContain('@vite-ignore');
  });

  it('vite.config.ts bevat een browser-stub voor node:module createRequire', () => {
    const viteConfigBron = fs.readFileSync(
      path.resolve(process.cwd(), 'vite.config.ts'),
      'utf8'
    );

    expect(viteConfigBron).toContain('node:module');
    expect(viteConfigBron).toContain('createRequire');
  });

  it('public/wasm/dds.wasm bestaat en is niet leeg zodat Vite dit in dist/ opneemt', () => {
    const wasmPad = path.resolve(process.cwd(), 'public/wasm/dds.wasm');
    expect(fs.existsSync(wasmPad)).toBe(true);
    const stat = fs.statSync(wasmPad);
    expect(stat.size).toBeGreaterThan(1024);
  });
});
