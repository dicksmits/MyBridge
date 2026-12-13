import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { MyBridgeIcon, MyBridgeLogo } from '../src/ui/components/MyBridgeLogo';
import { Header } from '../src/ui/Header';
import { AppShell } from '../src/ui/components/AppShell';
import { StartHub } from '../src/ui/components/StartHub';
import App from '../src/App';

const ROOT = process.cwd();
const PUBLIC_DIR = path.resolve(ROOT, 'public');
const ELECTRON_ICONS_DIR = path.resolve(ROOT, 'electron/icons');

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < pngSignature.length; i++) {
    expect(buf[i]).toBe(pngSignature[i]);
  }
  expect(buf.toString('ascii', 12, 16)).toBe('IHDR');
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function assertValidIcoFile(filePath: string): void {
  expect(fs.existsSync(filePath)).toBe(true);
  const buf = fs.readFileSync(filePath);
  expect(buf.length).toBeGreaterThan(22);
  // ICO header: reserved = 0, type = 1, count >= 1
  expect(buf.readUInt16LE(0)).toBe(0);
  expect(buf.readUInt16LE(2)).toBe(1);
  expect(buf.readUInt16LE(4)).toBeGreaterThanOrEqual(1);
}

describe('Sessie 366 — Branding "MyBridge Classic Light", PWA/Favicons & Desktop-iconen', () => {
  afterEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. MyBridgeIcon en MyBridgeLogo renderen de donkergroene schop (#1E5631) met gouden boog (#D4AF37) zonder sci-fi effecten', () => {
    const plainHtml = renderToStaticMarkup(<MyBridgeIcon size={32} />);
    expect(plainHtml).toContain('data-testid="mybridge-brand-icon"');
    expect(plainHtml).toContain('#1E5631');
    expect(plainHtml).toContain('#D4AF37');
    expect(plainHtml).not.toContain('feGaussianBlur');
    expect(plainHtml).not.toContain('drop-shadow');

    const badgeHtml = renderToStaticMarkup(<MyBridgeIcon size={40} variant="badge" />);
    expect(badgeHtml).toContain('#F9F7F2');
    expect(badgeHtml).toContain('#1E5631');
    expect(badgeHtml).toContain('#D4AF37');

    const logoHtml = renderToStaticMarkup(<MyBridgeLogo size="md" />);
    expect(logoHtml).toContain('data-testid="mybridge-brand-logo"');
    expect(logoHtml).toContain('MyBridge');
    expect(logoHtml).toContain('font-display');
    expect(logoHtml).toContain('#1E5631');
    expect(logoHtml).toContain('#D4AF37');
  });

  it('2. Header, AppShell, StartHub en Over MyBridge tonen het nieuwe MyBridge SVG-merkicoon en geharmoniseerde kleuren (NL / EN / FR)', () => {
    for (const taal of ['nl', 'en', 'fr'] as const) {
      stelActieveTaalIn(taal);
      const headerHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <Header
            actieveTab="spelen"
            onTabWissel={() => {}}
            onNieuwSpel={() => {}}
          />
        </I18nProvider>
      );
      expect(headerHtml).toContain('data-testid="mybridge-brand-logo"');
      expect(headerHtml).toContain('MyBridge');
      expect(headerHtml).toContain('#1E5631');
      // Primaire Nieuwe Deal-knop gebruikt Classic Light groen i.p.v. hard zwart
      expect(headerHtml).not.toContain('bg-slate-900 dark:bg-emerald-700');

      const shellHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <AppShell
            actieveTab="spelen"
            onTabWissel={() => {}}
            isSpeeltafelActief={false}
          >
            <div>Inhoud</div>
          </AppShell>
        </I18nProvider>
      );
      expect(shellHtml).toContain('data-testid="mybridge-brand-logo"');

      const startHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <StartHub
            onStartVrijSpel={() => {}}
            onOpenToernooien={() => {}}
            onOpenGeschiedenis={() => {}}
            onOpenHandwerkplaats={() => {}}
            onHervatTafel={() => {}}
            heeftLopendSpel={true}
          />
        </I18nProvider>
      );
      expect(startHtml).toContain('data-testid="start-hub-logo-slot"');
      expect(startHtml).toContain('data-testid="mybridge-brand-icon"');
      expect(startHtml).toContain('bg-[#1E5631]');
      expect(startHtml).toContain('bg-[#D4AF37]');
    }

    stelActieveTaalIn('nl');
    const overHtml = renderToStaticMarkup(<App initieleTab="over" />);
    expect(overHtml).toContain('data-testid="over-mybridge-container"');
    expect(overHtml).toContain('data-testid="mybridge-brand-icon"');
    expect(overHtml).toContain('bg-[#F9F7F2]');
    expect(overHtml).not.toMatch(/omnibridge/i);
  });

  it('3. Favicons, PWA-iconen en public/manifest.webmanifest gebruiken MyBridge Classic Light (#1E5631 / #D4AF37 / #F9F7F2)', () => {
    const faviconSvg = fs.readFileSync(path.resolve(PUBLIC_DIR, 'favicon.svg'), 'utf8');
    const canonicalSvg = fs.readFileSync(
      path.resolve(PUBLIC_DIR, 'icons/mybridge-icon.svg'),
      'utf8'
    );
    const horizontalLogoSvg = fs.readFileSync(
      path.resolve(PUBLIC_DIR, 'icons/mybridge-logo-horizontal.svg'),
      'utf8'
    );
    const verticalLogoSvg = fs.readFileSync(
      path.resolve(PUBLIC_DIR, 'icons/mybridge-logo-vertical.svg'),
      'utf8'
    );
    const legacyIconSvg = fs.readFileSync(path.resolve(PUBLIC_DIR, 'icon.svg'), 'utf8');

    for (const svg of [
      faviconSvg,
      canonicalSvg,
      horizontalLogoSvg,
      verticalLogoSvg,
      legacyIconSvg,
    ]) {
      expect(svg).toContain('<svg');
      expect(svg).toContain('#1E5631');
      expect(svg).toContain('#D4AF37');
      expect(svg).toContain('clipPath');
      expect(svg).toContain('fill-rule="evenodd"');
      expect(svg).not.toMatch(/omnibridge/i);
    }
    expect(faviconSvg).toContain('<circle');
    expect(horizontalLogoSvg).toContain('MyBridge');
    expect(horizontalLogoSvg).toContain('BRIDGE PLATFORM');
    expect(verticalLogoSvg).toContain('MyBridge');
    expect(verticalLogoSvg).toContain('BRIDGE PLATFORM');

    assertValidIcoFile(path.resolve(PUBLIC_DIR, 'favicon.ico'));
    expect(readPngDimensions(path.resolve(PUBLIC_DIR, 'apple-touch-icon.png'))).toEqual({
      width: 180,
      height: 180,
    });
    expect(readPngDimensions(path.resolve(PUBLIC_DIR, 'icon-192.png'))).toEqual({
      width: 192,
      height: 192,
    });
    expect(readPngDimensions(path.resolve(PUBLIC_DIR, 'icon-512.png'))).toEqual({
      width: 512,
      height: 512,
    });
    expect(readPngDimensions(path.resolve(PUBLIC_DIR, 'icon-maskable-512.png'))).toEqual({
      width: 512,
      height: 512,
    });

    const manifest = JSON.parse(
      fs.readFileSync(path.resolve(PUBLIC_DIR, 'manifest.webmanifest'), 'utf8')
    ) as {
      name: string;
      short_name: string;
      theme_color: string;
      background_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
    };

    expect(manifest.name).toBe('MyBridge');
    expect(manifest.short_name).toBe('MyBridge');
    expect(manifest.theme_color).toBe('#1E5631');
    expect(manifest.background_color).toBe('#F9F7F2');
    expect(
      manifest.icons.some((i) => i.src === './icon-192.png' && i.sizes === '192x192' && i.purpose === 'any')
    ).toBe(true);
    expect(
      manifest.icons.some((i) => i.src === './icon-512.png' && i.sizes === '512x512' && i.purpose === 'any')
    ).toBe(true);
    expect(
      manifest.icons.some(
        (i) => i.src === './icon-maskable-512.png' && i.sizes === '512x512' && i.purpose === 'maskable'
      )
    ).toBe(true);

    const html = fs.readFileSync(path.resolve(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('<meta name="theme-color" content="#1E5631"');
    expect(html).toContain('href="./favicon.svg"');
    expect(html).toContain('href="./favicon.ico"');
    expect(html).toContain('href="./apple-touch-icon.png"');
    expect(html).toContain('Plus+Jakarta+Sans');
    expect(html).toContain('Inter');
    expect(html).not.toMatch(/omnibridge/i);
  });

  it('4. Desktop-app-iconen (electron/icons/icon.png, icon.ico, icon.svg) zijn aanwezig in een door Git gevolgde map en gekoppeld in Electron-configuratie', () => {
    expect(readPngDimensions(path.resolve(ELECTRON_ICONS_DIR, 'icon.png'))).toEqual({
      width: 512,
      height: 512,
    });
    assertValidIcoFile(path.resolve(ELECTRON_ICONS_DIR, 'icon.ico'));
    const desktopSvg = fs.readFileSync(path.resolve(ELECTRON_ICONS_DIR, 'icon.svg'), 'utf8');
    expect(desktopSvg).toContain('#1E5631');
    expect(desktopSvg).toContain('#D4AF37');

    const yml = fs.readFileSync(path.resolve(ROOT, 'electron-builder.yml'), 'utf8');
    expect(yml).toContain('buildResources: electron/icons');
    expect(yml).toContain('electron/icons/icon.png');
    expect(yml).toContain('electron/icons/icon.ico');
    expect(yml).not.toMatch(/omnibridge/i);

    const electronMain = fs.readFileSync(path.resolve(ROOT, 'electron/main.cjs'), 'utf8');
    expect(electronMain).toContain('resolveWindowIconPath');
    expect(electronMain).not.toMatch(/omnibridge/i);
  });

  it('5. Global CSS definieert Classic Light kleurenpalet, Plus Jakarta Sans + Inter typografie en er zijn geen Omnibridge-restanten in metadata/UI', () => {
    const css = fs.readFileSync(path.resolve(ROOT, 'src/index.css'), 'utf8');
    expect(css).toContain('#1E5631');
    expect(css).toContain('#163E23');
    expect(css).toContain('#D4AF37');
    expect(css).toContain('#F9F7F2');
    expect(css).toContain('Plus Jakarta Sans');
    expect(css).toContain('Inter');

    const indexHtml = fs.readFileSync(path.resolve(ROOT, 'index.html'), 'utf8');
    expect(indexHtml).toContain('MyBridge');
    expect(indexHtml).not.toMatch(/omnibridge/i);

    const metadataPath = path.resolve(ROOT, 'metadata.json');
    if (fs.existsSync(metadataPath)) {
      const metadata = fs.readFileSync(metadataPath, 'utf8');
      expect(metadata).toContain('MyBridge');
      expect(metadata).not.toMatch(/omnibridge/i);
    }
  });

  it('6. De 3 gekleurde hoofdknoppen op het startscherm staan via subgrid exact op dezelfde hoogte (NL / EN / FR)', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onImporteerSpel={() => {}}
          onOpenGeschiedenis={() => {}}
          onOpenHandwerkplaats={() => {}}
          onHervatTafel={() => {}}
          heeftLopendSpel={true}
        />
      </I18nProvider>
    );

    const gridTag = html.match(/<div[^>]*data-testid="start-hub-cards-grid"[^>]*>/)?.[0] ?? '';
    expect(gridTag).toContain('md:grid-rows-[auto_auto_1fr]');
    expect(gridTag).toContain(
      '[@media(orientation:landscape)_and_(max-height:520px)]:grid-rows-[auto_auto_1fr]'
    );

    for (const cardId of [
      'start-hub-card-vrij-spel',
      'start-hub-card-toernooi',
      'start-hub-card-verder',
    ]) {
      const cardTag = html.match(new RegExp(`<div[^>]*data-testid="${cardId}"[^>]*>`))?.[0] ?? '';
      expect(cardTag).toContain('md:row-span-3');
      expect(cardTag).toContain('md:grid-rows-subgrid');
      expect(cardTag).not.toContain('justify-between');
    }

    const primarySlots = html.match(/data-testid="start-hub-primary-action-slot"/g) ?? [];
    expect(primarySlots).toHaveLength(3);
  });
});
