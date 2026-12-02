import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const electronMain = require('../electron/main.cjs') as {
  calculateInitialWindowBounds?: (workArea: {
    x?: number;
    y?: number;
    width: number;
    height: number;
  }) => {
    width: number;
    height: number;
    minWidth: number;
    minHeight: number;
    x?: number;
    y?: number;
  };
  calculateRecommendedZoomFactor?: (workAreaHeight: number) => number;
  clampZoomFactor?: (factor: number) => number;
  stepZoomFactor?: (currentFactor: number, direction: 'in' | 'out') => number;
  parseZoomShortcut?: (input: {
    type?: string;
    key?: string;
    code?: string;
    control?: boolean;
    meta?: boolean;
    alt?: boolean;
    shift?: boolean;
  }) => 'in' | 'out' | 'reset' | null;
};

const root = process.cwd();

describe('Sessie 283 — Electron vensterhoogte, workAreaSize-begrenzing & automatische scherm-scaling', () => {
  it('1. begrenst BrowserWindow altijd op workAreaSize met veilige minWidth (1024) en minHeight (680)', () => {
    expect(typeof electronMain.calculateInitialWindowBounds).toBe('function');
    const calc = electronMain.calculateInitialWindowBounds!;

    // Standaard 1920x1080 Linux-scherm met taakbalk (~40px)
    const fhd = calc({ x: 0, y: 0, width: 1920, height: 1040 });
    expect(fhd.width).toBeLessThanOrEqual(1920);
    expect(fhd.height).toBeLessThanOrEqual(1040);
    expect(fhd.minWidth).toBe(1024);
    expect(fhd.minHeight).toBe(680);
    expect(fhd.width).toBeGreaterThanOrEqual(1280);
    expect(fhd.height).toBeGreaterThanOrEqual(800);

    // Compacte 1366x768 laptop met taakbalk
    const laptop = calc({ x: 0, y: 0, width: 1366, height: 728 });
    expect(laptop.width).toBe(1366);
    expect(laptop.height).toBe(728);
    expect(laptop.minWidth).toBeLessThanOrEqual(laptop.width);
    expect(laptop.minHeight).toBeLessThanOrEqual(laptop.height);

    // Zeer klein scherm / smal deelvenster
    const klein = calc({ x: 0, y: 28, width: 960, height: 640 });
    expect(klein.width).toBe(960);
    expect(klein.height).toBe(640);
    expect(klein.minWidth).toBe(960);
    expect(klein.minHeight).toBe(640);

    // Groot 2560x1440 scherm
    const qhd = calc({ x: 0, y: 0, width: 2560, height: 1400 });
    expect(qhd.width).toBeLessThanOrEqual(2560);
    expect(qhd.height).toBeLessThanOrEqual(1400);
    expect(qhd.minWidth).toBe(1024);
    expect(qhd.minHeight).toBe(680);
  });

  it('2. berekent automatische basis-zoomFactor op basis van workArea.height (<=900 -> 0.8, <=1050 -> 0.88, >1050 -> 1.0)', () => {
    expect(typeof electronMain.calculateRecommendedZoomFactor).toBe('function');
    const calcZoom = electronMain.calculateRecommendedZoomFactor!;

    expect(calcZoom(728)).toBe(0.8);
    expect(calcZoom(900)).toBe(0.8);
    expect(calcZoom(1000)).toBe(0.88);
    expect(calcZoom(1040)).toBe(0.88);
    expect(calcZoom(1050)).toBe(0.88);
    expect(calcZoom(1160)).toBe(1.0);
    expect(calcZoom(1400)).toBe(1.0);
  });

  it('3. ondersteunt zoom-stappen en sneltoetsen Ctrl+= / Ctrl++ / Ctrl+- / Ctrl+0 met veilige grenzen', () => {
    expect(typeof electronMain.parseZoomShortcut).toBe('function');
    expect(typeof electronMain.stepZoomFactor).toBe('function');
    expect(typeof electronMain.clampZoomFactor).toBe('function');

    const parse = electronMain.parseZoomShortcut!;
    const step = electronMain.stepZoomFactor!;

    expect(parse({ type: 'keyDown', key: '=', code: 'Equal', control: true })).toBe('in');
    expect(parse({ type: 'keyDown', key: '+', code: 'Equal', control: true, shift: true })).toBe('in');
    expect(parse({ type: 'keyDown', key: '+', code: 'NumpadAdd', control: true })).toBe('in');
    expect(parse({ type: 'keyDown', key: '-', code: 'Minus', control: true })).toBe('out');
    expect(parse({ type: 'keyDown', key: '-', code: 'NumpadSubtract', control: true })).toBe('out');
    expect(parse({ type: 'keyDown', key: '0', code: 'Digit0', control: true })).toBe('reset');
    expect(parse({ type: 'keyDown', key: '0', code: 'Numpad0', control: true })).toBe('reset');
    expect(parse({ type: 'keyDown', key: '=', code: 'Equal', control: true, alt: true })).toBeNull();
    expect(parse({ type: 'keyUp', key: '=', code: 'Equal', control: true })).toBeNull();
    expect(parse({ type: 'keyDown', key: 'a', code: 'KeyA', control: true })).toBeNull();

    expect(step(0.88, 'in')).toBeGreaterThan(0.88);
    expect(step(0.88, 'out')).toBeLessThan(0.88);
    expect(step(1.5, 'in')).toBe(1.5);
    expect(step(0.6, 'out')).toBe(0.6);
  });

  it('4. koppelt workAreaSize, did-finish-load zoomFactor, schermwissel en zoom-sneltoetsen in electron/main.cjs en bewaakt verticale scroll in src/index.css', () => {
    const mainSrc = fs.readFileSync(path.resolve(root, 'electron/main.cjs'), 'utf8');
    expect(mainSrc).toContain('screen');
    expect(mainSrc).toContain('getPrimaryDisplay');
    expect(mainSrc).toContain('workArea');
    expect(mainSrc).toContain('did-finish-load');
    expect(mainSrc).toContain('setZoomFactor');
    expect(mainSrc).toContain('before-input-event');
    expect(mainSrc).toContain('calculateInitialWindowBounds');
    expect(mainSrc).toContain('calculateRecommendedZoomFactor');

    const cssSrc = fs.readFileSync(path.resolve(root, 'src/index.css'), 'utf8');
    expect(cssSrc).toContain('overflow-y: auto');
    expect(cssSrc).toContain('@media (min-width: 1280px) and (max-height: 920px)');
  });
});
