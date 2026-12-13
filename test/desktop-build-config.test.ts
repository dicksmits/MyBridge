import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('Electron desktop-wrapper en multi-platform buildconfiguratie', () => {
  it('electron/main.cjs bestaat en configureert loadFile, downloads, print/PDF en navigatiebeveiliging', () => {
    const mainPath = path.resolve(root, 'electron/main.cjs');
    expect(fs.existsSync(mainPath)).toBe(true);

    const mainSrc = fs.readFileSync(mainPath, 'utf8');
    expect(mainSrc).toContain('loadFile');
    expect(mainSrc).toContain('../dist/index.html');
    expect(mainSrc).toContain('will-download');
    expect(mainSrc).toContain('printToPDF');
    expect(mainSrc).toContain('will-navigate');
    expect(mainSrc).toContain('setWindowOpenHandler');
    expect(mainSrc).toContain('contextIsolation: true');
    expect(mainSrc).toContain('nodeIntegration: false');
  });

  it('vite.config.ts ondersteunt relatieve paden via base: "./"', () => {
    const viteSrc = fs.readFileSync(path.resolve(root, 'vite.config.ts'), 'utf8');
    expect(viteSrc).toMatch(/base:\s*['"]\.\/['"]/);
  });

  it('package.json bevat desktop:build scripts, main entry en electron devDependencies', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(root, 'package.json'), 'utf8')
    ) as {
      main?: string;
      scripts?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };

    expect(pkg.main).toBe('electron/main.cjs');
    expect(pkg.scripts?.['desktop:build:linux']).toBe(
      'npm run build && electron-builder --linux AppImage --publish never'
    );
    expect(pkg.scripts?.['desktop:build:win']).toBe(
      'npm run build && electron-builder --win portable --publish never'
    );
    expect(pkg.scripts?.['desktop:build:mac']).toBe(
      'npm run build && electron-builder --mac zip --publish never'
    );
    expect(pkg.devDependencies?.electron).toBeTruthy();
    expect(pkg.devDependencies?.['electron-builder']).toBeTruthy();
  });

  it('electron-builder.yml heeft juiste appId, productName, release-map en unsigned hobby-instellingen', () => {
    const ymlPath = path.resolve(root, 'electron-builder.yml');
    expect(fs.existsSync(ymlPath)).toBe(true);

    const yml = fs.readFileSync(ymlPath, 'utf8');
    expect(yml).toContain('appId: nl.mybridge.app');
    expect(yml).toContain('productName: MyBridge');
    expect(yml).toMatch(/output:\s*release/);
    expect(yml).toContain('identity: null');
    expect(yml).toContain('sign: null');
    expect(yml).toContain('AppImage');
    expect(yml).toContain('portable');
    expect(yml).toContain('zip');
  });

  it('workflows in .github/ worden buiten deze tree onderhouden', () => {
    const wfPath = path.resolve(root, '.github/workflows/desktop-test-build.yml');
    // Workflows worden buiten deze applet-tree beheerd; desktop-test-build.yml is in-tree niet aanwezig
    expect(fs.existsSync(wfPath)).toBe(false);
  });

  it('docs/DESKTOP_BUILD.md documenteert lokale Linux Mint build, ZIP-export werkwijze, SmartScreen en Gatekeeper', () => {
    const docPath = path.resolve(root, 'docs/DESKTOP_BUILD.md');
    expect(fs.existsSync(docPath)).toBe(true);

    const doc = fs.readFileSync(docPath, 'utf8');
    expect(doc).toContain('npm run desktop:build:linux');
    expect(doc).toContain('ZIP-export');
    expect(doc).toContain('SmartScreen');
    expect(doc).toContain('Gatekeeper');
  });
});
