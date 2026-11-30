import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { Card as CardComponent } from '../src/ui/Card';
import { HandView } from '../src/ui/HandView';
import { PlayTable } from '../src/ui/components/PlayTable';
import { GameTable } from '../src/ui/components/GameTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';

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

function maakKaart(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakHand(seedOffset = 0): Card[] {
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  const kleuren = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  return [
    maakKaart(kleuren[(0 + seedOffset) % 4], rangen[0]),
    maakKaart(kleuren[(0 + seedOffset) % 4], rangen[1]),
    maakKaart(kleuren[(0 + seedOffset) % 4], rangen[2]),
    maakKaart(kleuren[(0 + seedOffset) % 4], rangen[3]),
    maakKaart(kleuren[(1 + seedOffset) % 4], rangen[4]),
    maakKaart(kleuren[(1 + seedOffset) % 4], rangen[5]),
    maakKaart(kleuren[(1 + seedOffset) % 4], rangen[6]),
    maakKaart(kleuren[(2 + seedOffset) % 4], rangen[7]),
    maakKaart(kleuren[(2 + seedOffset) % 4], rangen[8]),
    maakKaart(kleuren[(2 + seedOffset) % 4], rangen[9]),
    maakKaart(kleuren[(3 + seedOffset) % 4], rangen[10]),
    maakKaart(kleuren[(3 + seedOffset) % 4], rangen[11]),
    maakKaart(kleuren[(3 + seedOffset) % 4], rangen[12]),
  ];
}

function maakVierHanden() {
  return {
    Noord: maakHand(0),
    Oost: maakHand(1),
    Zuid: maakHand(2),
    West: maakHand(3),
  };
}

function haalClassTokens(openTag: string): string[] {
  const match = openTag.match(/\bclass="([^"]*)"/);
  return match ? match[1].split(/\s+/).filter(Boolean) : [];
}

function haalSuitGroupOpeningTags(html: string): string[] {
  return html.match(/<div\b[^>]*data-suit-group="[^"]+"[^>]*>/g) ?? [];
}

function haalKaartButtons(html: string): string[] {
  return html.match(/<button\b[^>]*mybridge-touch-card[^>]*>/g) ?? [];
}

describe('Sessie 262 — Hotfix: Geen wit achtergrondschild per kleurgroep en geen dubbel kader rond kaarten', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    localStorageMock.clear();
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
  });

  it('1. Card.tsx rendert button met bg-transparent border-0 p-0 opacity-100 en ring-2 ring-amber-400 bij hover/selectie (NL/EN/FR)', () => {
    for (const lang of ['nl', 'en', 'fr'] as const) {
      const interactiefHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={lang}>
          <CardComponent
            kaart={maakKaart(Kleur.Schoppen, Rang.Aas)}
            kaartSet="set1-2color"
            taal={lang}
            onClick={() => {}}
          />
        </I18nProvider>
      );
      const btnTag = interactiefHtml.match(/<button\b[^>]*>/)?.[0] ?? '';
      const tokens = haalClassTokens(btnTag);

      expect(tokens).toContain('bg-transparent');
      expect(tokens).toContain('border-0');
      expect(tokens).toContain('p-0');
      expect(tokens).toContain('opacity-100');
      expect(tokens).toContain('hover:ring-2');
      expect(tokens).toContain('hover:ring-amber-400');
      expect(tokens).not.toContain('bg-white');
      expect(tokens).not.toContain('border');
      expect(tokens).not.toContain('hover:ring-emerald-500');
      expect(tokens).not.toContain('shadow-xs');
    }

    const geselecteerdHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CardComponent
          kaart={maakKaart(Kleur.Harten, Rang.Heer)}
          selected={true}
          onClick={() => {}}
        />
      </I18nProvider>
    );
    const selectedTokens = haalClassTokens(geselecteerdHtml.match(/<button\b[^>]*>/)?.[0] ?? '');
    expect(selectedTokens).toContain('bg-transparent');
    expect(selectedTokens).toContain('border-0');
    expect(selectedTokens).toContain('p-0');
    expect(selectedTokens).toContain('opacity-100');
    expect(selectedTokens).toContain('ring-2');
    expect(selectedTokens).toContain('ring-amber-400');
    expect(selectedTokens).not.toContain('bg-white');
    expect(selectedTokens).not.toContain('border');

    const dimmedHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CardComponent
          kaart={maakKaart(Kleur.Klaveren, Rang.Twee)}
          disabled={true}
          dimmed={true}
        />
      </I18nProvider>
    );
    const dimmedTokens = haalClassTokens(dimmedHtml.match(/<button\b[^>]*>/)?.[0] ?? '');
    expect(dimmedTokens).toContain('bg-transparent');
    expect(dimmedTokens).toContain('border-0');
    expect(dimmedTokens).toContain('p-0');
    expect(dimmedTokens).toContain('opacity-100');
    expect(dimmedTokens).toContain('brightness-[0.82]');
    expect(dimmedTokens).not.toContain('bg-white');
    expect(dimmedTokens).not.toContain('opacity-40');
    expect(dimmedTokens).not.toContain('opacity-45');
  });

  it('2. HandView.tsx verwijdert bg-white/border/rounded/shadow van kleurgroepen en rendert kaarten met bg-transparent border-0 p-0 opacity-100 en ring-2 ring-amber-400', () => {
    const hand = maakHand(0);
    const evaluaties = {
      [`${Kleur.Schoppen}-${Rang.Aas}`]: {
        kaart: hand[0],
        isLegaal: true,
        minSlagen: 9,
        maxSlagen: 9,
        slagen: 9,
        isOptimaal: true,
        slagenVerschil: 0,
        isUitschot: false,
        slagenverwachting: '9 slagen',
        contractVerschil: 0,
        badgeTekst: '=',
        tooltip: 'Optimaal',
      },
      [`${Kleur.Harten}-${Rang.Tien}`]: {
        kaart: hand[4],
        isLegaal: false,
        minSlagen: 0,
        maxSlagen: 0,
        slagen: 0,
        isOptimaal: false,
        slagenVerschil: -1,
        isUitschot: false,
        slagenverwachting: '0 slagen',
        contractVerschil: null,
        badgeTekst: '-',
        tooltip: 'Niet legaal',
      },
    };

    for (const opEenRij of [true, false]) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView
            hand={hand}
            windrichting="Zuid"
            actief={true}
            opEenRij={opEenRij}
            geselecteerdeKaart={hand[0]}
            hoveredKaart={hand[1]}
            kaartEvaluaties={evaluaties}
            toonDdsMarkering={true}
            onKaartKlik={() => {}}
            onKaartHover={() => {}}
          />
        </I18nProvider>
      );

      const suitGroups = haalSuitGroupOpeningTags(html);
      expect(suitGroups.length).toBeGreaterThanOrEqual(4);
      for (const groupTag of suitGroups) {
        const tokens = haalClassTokens(groupTag);
        expect(tokens).not.toContain('bg-white');
        expect(tokens).not.toContain('border');
        expect(tokens).not.toContain('rounded');
        expect(tokens).not.toContain('rounded-md');
        expect(tokens).not.toContain('rounded-lg');
        expect(tokens).not.toContain('shadow');
        expect(tokens).not.toContain('shadow-xs');
      }

      const cardBtns = html.match(/<button\b[^>]*data-testid="kaart-knop-[^"]+"[^>]*>/g) ?? [];
      expect(cardBtns.length).toBe(13);
      for (const btn of cardBtns) {
        const tokens = haalClassTokens(btn);
        expect(tokens).toContain('bg-transparent');
        expect(tokens).toContain('border-0');
        expect(tokens).toContain('p-0');
        expect(tokens).toContain('opacity-100');
        expect(tokens).not.toContain('bg-white');
        expect(tokens).not.toContain('border');
        expect(tokens).not.toContain('opacity-45');
        expect(tokens).not.toContain('opacity-40');
        expect(tokens).not.toContain('hover:ring-emerald-500');
        expect(tokens).not.toContain('ring-emerald-500');
      }

      const geselecteerdBtn = html.match(/<button[^>]*data-testid="kaart-knop-schoppen-A"[^>]*>/)?.[0] ?? '';
      expect(haalClassTokens(geselecteerdBtn)).toContain('ring-2');
      expect(haalClassTokens(geselecteerdBtn)).toContain('ring-amber-400');

      const hoveredBtn = html.match(/<button[^>]*data-testid="kaart-knop-schoppen-K"[^>]*>/)?.[0] ?? '';
      expect(haalClassTokens(hoveredBtn)).toContain('ring-2');
      expect(haalClassTokens(hoveredBtn)).toContain('ring-amber-400');
    }
  });

  it('3. Biedscherm (GameTable Desktop & Mobile Portrait) heeft geen wit achtergrondschild op kleurgroepen en geen dubbel kader op kaarten', () => {
    const handen = maakVierHanden();
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={vp}
          />
        </I18nProvider>
      );

      const suitGroups = haalSuitGroupOpeningTags(html);
      expect(suitGroups.length).toBe(4);
      for (const groupTag of suitGroups) {
        const tokens = haalClassTokens(groupTag);
        expect(tokens).not.toContain('bg-white');
        expect(tokens).not.toContain('border');
        expect(tokens).not.toContain('rounded');
        expect(tokens).not.toContain('shadow');
      }

      const cardBtns = haalKaartButtons(html);
      expect(cardBtns.length).toBeGreaterThanOrEqual(13);
      for (const btn of cardBtns) {
        const tokens = haalClassTokens(btn);
        expect(tokens).toContain('bg-transparent');
        expect(tokens).toContain('border-0');
        expect(tokens).toContain('p-0');
        expect(tokens).toContain('opacity-100');
        expect(tokens).not.toContain('bg-white');
        expect(tokens).not.toContain('border');
      }
    }
  });

  it('4. Speeltafel (PlayTable Noord Dummy, Zuid & middenvierkant) heeft geen wit achtergrondschild op kleurgroepen en rendert kaarten direct op het groene laken', () => {
    const handen = maakVierHanden();
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={[{ speler: 'West', kaart: maakKaart(Kleur.Schoppen, Rang.Tien) }]}
          handSpeler={handen.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={handen}
          contract="3SA door Zuid"
          leider="Zuid"
          dummy="Noord"
          isDummyOpen={true}
          isMensAanDeBeurt={true}
          mensPositie="Zuid"
          slagenStand={{ nz: 0, ow: 0 }}
          renderedInsideGameTable={true}
          containerBreedtePx={1440}
          containerHoogtePx={900}
        />
      </I18nProvider>
    );

    const suitGroups = haalSuitGroupOpeningTags(html);
    expect(suitGroups.length).toBe(8);
    for (const groupTag of suitGroups) {
      const tokens = haalClassTokens(groupTag);
      expect(tokens).not.toContain('bg-white');
      expect(tokens).not.toContain('border');
      expect(tokens).not.toContain('rounded');
      expect(tokens).not.toContain('shadow');
    }

    const cardBtns = haalKaartButtons(html);
    expect(cardBtns.length).toBe(27);
    for (const btn of cardBtns) {
      const tokens = haalClassTokens(btn);
      expect(tokens).toContain('bg-transparent');
      expect(tokens).toContain('border-0');
      expect(tokens).toContain('p-0');
      expect(tokens).toContain('opacity-100');
      expect(tokens).not.toContain('bg-white');
      expect(tokens).not.toContain('border');
    }
  });

  it('5. docs/ui-standaard.md legt bg-transparent border-0 p-0 opacity-100 en ring-2 ring-amber-400 vast', () => {
    const uiStandaard = readFileSync(resolve(process.cwd(), 'docs/ui-standaard.md'), 'utf-8');
    expect(uiStandaard).toContain('bg-transparent');
    expect(uiStandaard).toContain('border-0');
    expect(uiStandaard).toContain('p-0');
    expect(uiStandaard).toContain('opacity-100');
    expect(uiStandaard).toContain('ring-2 ring-amber-400');
  });
});
