import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang } from '../src/types/cards';
import { Card } from '../src/ui/Card';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = String(value);
    },
  };
})();

describe('Sessie 257 — Card.tsx kaartweergave gelijkgetrokken aan HandView.tsx', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  it('rendert het <img>-element in Card met object-fill bg-transparent, alt="" en aria-hidden="true" zonder object-cover', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <Card
          kaart={{ kleur: Kleur.Schoppen, rang: Rang.Aas }}
          kaartSet="set4-4color"
          taal="nl"
        />
      </I18nProvider>
    );

    const imgMatch = html.match(/<img\b[^>]*>/);
    expect(imgMatch).not.toBeNull();
    const imgTag = imgMatch![0];

    expect(imgTag).toContain('src="./cards/set4-4color/nl/S_A.svg"');
    expect(imgTag).toContain('object-fill');
    expect(imgTag).toContain('bg-transparent');
    expect(imgTag).not.toContain('bg-white');
    expect(imgTag).not.toContain('object-cover');
    expect(imgTag).toContain('alt=""');
    expect(imgTag).toContain('aria-hidden="true"');
  });

  it('behoudt aria-label op de omsluitende button en CSS-fallbacktekst in NL, EN en FR', () => {
    const cases = [
      { taal: 'nl' as const, set: 'set3-2color' as const, label: 'Aas van Harten', rang: 'A', src: './cards/set3-2color/nl/H_A.svg' },
      { taal: 'en' as const, set: 'set4-4color' as const, label: 'King of Hearts', rang: 'K', src: './cards/set4-4color/en/H_K.svg' },
      { taal: 'fr' as const, set: 'set3-2color' as const, label: 'Roi de Cœur', rang: 'R', src: './cards/set3-2color/fr/H_R.svg' },
    ];

    for (const c of cases) {
      const rang = c.label.startsWith('Aas') ? Rang.Aas : Rang.Heer;
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={c.taal}>
          <Card kaart={{ kleur: Kleur.Harten, rang }} kaartSet={c.set} taal={c.taal} />
        </I18nProvider>
      );

      expect(html).toContain(`aria-label="${c.label}"`);
      expect(html).toContain(`src="${c.src}"`);
      expect(html).toContain(`>${c.rang}<`);
      expect(html).toContain('alt=""');
      expect(html).toContain('aria-hidden="true"');
    }
  });
});
