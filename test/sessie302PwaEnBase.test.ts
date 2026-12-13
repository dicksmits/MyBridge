import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang } from '../src/types/cards';
import { getCardAssetPath, getCardBackPath } from '../src/utils/cardAssets';
import { getWasmAssetUrl } from '../src/engine/wasm/ddsLoader';
import {
  MANIFEST_RELATIVE_URL,
  TOURNAMENTS_BASE_URL,
} from '../src/engine/competition/sampleTournamentsLoader';
import {
  registerServiceWorker,
  shouldRegisterServiceWorker,
} from '../src/utils/pwa';
import { PWAInstallButton } from '../src/ui/components/PWAInstallButton';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

const ROOT = process.cwd();
const PUBLIC_DIR = path.resolve(ROOT, 'public');

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < pngSignature.length; i++) {
    expect(buf[i]).toBe(pngSignature[i]);
  }
  const chunkType = buf.toString('ascii', 12, 16);
  expect(chunkType).toBe('IHDR');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

describe('Sessie 302 — GitHub Pages (base: "./") & PWA-ondersteuning', () => {
  it('1. vite.config.ts gebruikt base: "./" en index.html koppelt relatieve PWA-links en meta-tags', () => {
    const viteSrc = fs.readFileSync(path.resolve(ROOT, 'vite.config.ts'), 'utf8');
    expect(viteSrc).toMatch(/base:\s*['"]\.\/['"]/);

    const html = fs.readFileSync(path.resolve(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest"');
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="./favicon.svg"');
    expect(html).toContain('<link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png"');
    expect(html).toContain('<meta name="theme-color" content="#1E5631"');
    expect(html).toContain('<meta name="mobile-web-app-capable" content="yes"');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="MyBridge"');

    // Geen harde root-relatieve /manifest, /icon, /pwa of /apple-touch-icon paden
    expect(html).not.toMatch(/href=["']\/(?:manifest|icon|pwa|apple-touch-icon)/);
  });

  it('2. kaart-, kaartrug-, WASM- en toernooi-paden gebruiken uitsluitend relatieve ./-URLs', () => {
    const kaartPad = getCardAssetPath(
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      'set1-2color',
      'nl'
    );
    const rugPad = getCardBackPath('blauw_grijs');

    expect(kaartPad).toBe('./cards/set1-2color/nl/S_A.svg');
    expect(kaartPad.startsWith('/')).toBe(false);
    expect(rugPad).toBe('./cardbacks/bridgekaart_rug_blauw_grijs.png');
    expect(rugPad.startsWith('/')).toBe(false);

    expect(getWasmAssetUrl('dds.wasm', './')).toBe('./wasm/dds.wasm');
    expect(getWasmAssetUrl('dds.wasm', '')).toBe('./wasm/dds.wasm');
    expect(TOURNAMENTS_BASE_URL).toBe('./data/tournaments');
    expect(MANIFEST_RELATIVE_URL).toBe('./data/tournaments/manifest.json');
  });

  it('3. public/manifest.webmanifest is geldig geconfigureerd voor GitHub Pages subpath & mobile standalone PWA', () => {
    const manifestPath = path.resolve(PUBLIC_DIR, 'manifest.webmanifest');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      id?: string;
      name?: string;
      short_name?: string;
      description?: string;
      start_url?: string;
      scope?: string;
      display?: string;
      orientation?: string;
      theme_color?: string;
      background_color?: string;
      icons?: Array<{
        src: string;
        sizes?: string;
        type?: string;
        purpose?: string;
      }>;
    };

    expect(manifest.id).toBe('./');
    expect(manifest.name).toBe('MyBridge');
    expect(manifest.short_name).toBe('MyBridge');
    expect((manifest.short_name ?? '').length).toBeLessThanOrEqual(12);
    expect((manifest.description ?? '').length).toBeGreaterThan(10);
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('any');
    expect(manifest.theme_color).toBe('#1E5631');
    expect(manifest.background_color).toBe('#F9F7F2');

    const icons = manifest.icons ?? [];
    expect(icons.length).toBeGreaterThanOrEqual(3);
    for (const icon of icons) {
      expect(icon.src.startsWith('./')).toBe(true);
      const absIcon = path.resolve(PUBLIC_DIR, icon.src.replace(/^\.\//, ''));
      expect(fs.existsSync(absIcon)).toBe(true);
      expect(fs.statSync(absIcon).size).toBeGreaterThan(0);
    }

    expect(icons.some((i) => i.sizes === '192x192' && i.type === 'image/png' && i.purpose === 'any')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'any')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'maskable')).toBe(true);
    expect(icons.some((i) => i.type === 'image/svg+xml' && i.src === './icon.svg')).toBe(true);
  });

  it('4. app-iconen (192x192, 512x512, maskable 512x512, apple-touch-icon 180x180 en icon.svg) hebben geldige PNG/SVG-formaten', () => {
    expect(readPngDimensions(path.resolve(PUBLIC_DIR, 'pwa-192x192.png'))).toEqual({
      width: 192,
      height: 192,
    });
    expect(readPngDimensions(path.resolve(PUBLIC_DIR, 'pwa-512x512.png'))).toEqual({
      width: 512,
      height: 512,
    });
    expect(readPngDimensions(path.resolve(PUBLIC_DIR, 'pwa-maskable-512x512.png'))).toEqual({
      width: 512,
      height: 512,
    });
    expect(readPngDimensions(path.resolve(PUBLIC_DIR, 'apple-touch-icon.png'))).toEqual({
      width: 180,
      height: 180,
    });

    const svg = fs.readFileSync(path.resolve(PUBLIC_DIR, 'icon.svg'), 'utf8');
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });

  it('5. public/sw.js heeft een veilige cache-strategie met relatieve paden en versienaam', () => {
    const swPath = path.resolve(PUBLIC_DIR, 'sw.js');
    expect(fs.existsSync(swPath)).toBe(true);

    const swSrc = fs.readFileSync(swPath, 'utf8');
    expect(swSrc).toMatch(/mybridge-v0\.\d+/);
    expect(swSrc).toContain('./index.html');
    expect(swSrc).toContain('./manifest.webmanifest');
    expect(swSrc).toContain('./data/tournaments/manifest.json');
    expect(swSrc).toContain("addEventListener('install'");
    expect(swSrc).toContain("addEventListener('activate'");
    expect(swSrc).toContain("addEventListener('fetch'");
    expect(swSrc).toContain('caches.delete');
    expect(swSrc).toContain('skipWaiting');
    expect(swSrc).toContain('clients.claim');
  });

  it('6. registerServiceWorker slaat Electron (file://), SSR en dev veilig over en registreert ./sw.js in productie', async () => {
    expect(
      shouldRegisterServiceWorker({
        hasWindow: false,
        protocol: 'https:',
        hasServiceWorker: true,
        isProd: true,
      })
    ).toBe(false);

    expect(
      shouldRegisterServiceWorker({
        hasWindow: true,
        protocol: 'file:',
        hasServiceWorker: true,
        isProd: true,
      })
    ).toBe(false);

    expect(
      shouldRegisterServiceWorker({
        hasWindow: true,
        protocol: 'https:',
        hasServiceWorker: true,
        isProd: false,
      })
    ).toBe(false);

    expect(
      shouldRegisterServiceWorker({
        hasWindow: true,
        protocol: 'https:',
        hasServiceWorker: false,
        isProd: true,
      })
    ).toBe(false);

    expect(
      shouldRegisterServiceWorker({
        hasWindow: true,
        protocol: 'https:',
        hasServiceWorker: true,
        isProd: true,
      })
    ).toBe(true);

    const registerMock = vi.fn().mockResolvedValue({ scope: './' });
    const ok = await registerServiceWorker({
      isProd: true,
      protocol: 'https:',
      serviceWorker: { register: registerMock },
    });
    expect(ok).toBe(true);
    expect(registerMock).toHaveBeenCalledWith('./sw.js', { scope: './' });

    const skippedFile = await registerServiceWorker({
      isProd: true,
      protocol: 'file:',
      serviceWorker: { register: registerMock },
    });
    expect(skippedFile).toBe(false);

    const failingRegister = vi.fn().mockRejectedValue(new Error('offline'));
    const gracefulFail = await registerServiceWorker({
      isProd: true,
      protocol: 'https:',
      serviceWorker: { register: failingRegister },
    });
    expect(gracefulFail).toBe(false);
  });

  it('7. PWAInstallButton rendert niets in SSR/Electron zonder prompt en heeft complete NL/EN/FR teksten', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(PWAInstallButton),
      })
    );
    expect(html).toBe('');

    for (const vertaling of [nlVertalingen, enVertalingen, frVertalingen]) {
      expect(vertaling.pwa).toBeDefined();
      expect(vertaling.pwa?.installeerKnop?.length ?? 0).toBeGreaterThan(3);
      expect(vertaling.pwa?.iosTitel?.length ?? 0).toBeGreaterThan(5);
      expect(vertaling.pwa?.iosUitleg?.length ?? 0).toBeGreaterThan(10);
      expect(vertaling.pwa?.sluiten?.length ?? 0).toBeGreaterThan(2);
    }
  });
});
