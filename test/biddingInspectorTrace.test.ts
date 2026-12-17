import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BiddingInspector } from '../src/ui/components/BiddingInspector';
import { kiesBiedingMetTrace } from '../src/engine/bridge/tracing';
import {
  bepaalBiedContext,
  setActiefJsonSysteem,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
} from '../src/engine/biddingEngine';
import {
  UserBiddingSystemStore,
  userBiddingSystemStore,
} from '../src/storage/userBiddingSystemStore';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';

function maakMemoryLocalStorage(): Storage {
  let opslag: Record<string, string> = {};
  return {
    getItem: (sleutel: string) => opslag[sleutel] ?? null,
    setItem: (sleutel: string, waarde: string) => {
      opslag[sleutel] = waarde;
    },
    removeItem: (sleutel: string) => {
      delete opslag[sleutel];
    },
    clear: () => {
      opslag = {};
    },
    key: (index: number) => Object.keys(opslag)[index] ?? null,
    get length() {
      return Object.keys(opslag).length;
    },
  } as Storage;
}

function k(kleur: Kleur, rang: Rang) {
  return { kleur, rang };
}

describe('Opdracht 158 — Bidding Inspector (Traceability) met Actief Extern/Custom Biedsysteem (Bridge TV)', () => {
  const bridgeTvPad = path.resolve(process.cwd(), 'examples/bridge-tv/bridge-tv.json');
  const bridgeTvJson = fs.readFileSync(bridgeTvPad, 'utf8');

  beforeEach(() => {
    const localStorageMock = maakMemoryLocalStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    new UserBiddingSystemStore(localStorageMock);
    const geimporteerd = userBiddingSystemStore.importeerSysteemUitJson(bridgeTvJson);
    setActiefJsonSysteem(geimporteerd);
    setActiefSysteemIdNZ(geimporteerd.id);
    setActiefSysteemIdOW(geimporteerd.id);
  });

  it('1. kiesBiedingMetTrace vult BiddingTrace met actief extern systeem ("Bridge TV Systeem (v1.12)"), actieve customFamilies en de Amersfoort customRule + familienaam bij 1♣ – 1♦ met 4-kaart ♥', () => {
    // Zuid heeft 10 HCP en 4-kaart ♥ (♠ V32 ♥ AH42 ♦ B42 ♣ 1042) na Noord 1♣ - Oost Pas
    const amersfoortHand: Hand = [
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    const context = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      { speler: 'south' }
    );

    const { bid, trace } = kiesBiedingMetTrace(
      amersfoortHand,
      context,
      undefined,
      undefined,
      { developerMode: true }
    );

    expect(bid.type).toBe(BodType.Bod);
    expect(bid.niveau).toBe(1);
    expect(bid.kleur).toBe(BiedKleur.Ruiten);

    // Metadata van het werkelijk actieve biedsysteem in de trace
    expect(trace.systeemId).toBe('bridge-tv-v1-12');
    expect(trace.systeemNaam).toBe('Bridge TV Systeem (v1.12)');
    expect(trace.isCustomSysteem).toBe(true);
    expect(
      trace.actieveFamilies?.some(
        (f) => f.id === 'btv-opening-1-amersfoort' && f.naam.includes('Amersfoort') && f.isCustom
      )
    ).toBe(true);

    // Gekozen bod en gekoppelde custom regel + familienaam
    expect(trace.selectedBid.bid).toBe('1♦');
    expect(trace.selectedBid.triggeringRuleId).toBe('btv-antw-1c-1d');
    expect(trace.selectedBid.triggeringRuleName).toContain('Amersfoort 1♦');
    expect(trace.selectedBid.familieId).toBe('btv-opening-1-amersfoort');
    expect(trace.selectedBid.familieNaam).toContain('Amersfoort');
    expect(trace.selectedBid.isCustomRule).toBe(true);

    // Overwogen regels bevatten de Amersfoort customRule met haar volledige regel- en familienaam
    const amersfoortRule = trace.consideredRules.find((r) => r.ruleId === 'btv-antw-1c-1d');
    expect(amersfoortRule).toBeDefined();
    expect(amersfoortRule?.matched).toBe(true);
    expect(amersfoortRule?.ruleName).toContain('Amersfoort 1♦');
    expect(amersfoortRule?.familieId).toBe('btv-opening-1-amersfoort');
    expect(amersfoortRule?.familieNaam).toContain('Amersfoort');
    expect(amersfoortRule?.isCustomRule).toBe(true);
  });

  it('2. BiddingInspector toont bovenaan de badge "Actief systeem: Bridge TV Systeem (v1.12)" en markeert customRules herkenbaar met hun familienaam (zoals Amersfoort, Two-Way Checkback Stayman, Landy)', () => {
    const amersfoortHand: Hand = [
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    const context = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      { speler: 'south' }
    );

    const { bid, trace } = kiesBiedingMetTrace(
      amersfoortHand,
      context,
      undefined,
      undefined,
      { developerMode: true }
    );

    // 2a. Trainer-weergave (Educatieve Uitleg)
    const trainerHtml = renderToStaticMarkup(
      React.createElement(BiddingInspector, {
        trace,
        bod: bid,
        speler: 'Zuid',
        isOpen: true,
        onClose: () => {},
        mode: 'trainer',
      })
    );

    expect(trainerHtml).toContain('data-testid="inspector-active-system-badge"');
    expect(trainerHtml).toContain('Actief systeem: Bridge TV Systeem (v1.12)');
    expect(trainerHtml).toContain('Amersfoort 1♦');
    expect(trainerHtml).toContain('1-Openingen &amp; Amersfoort (1♣ 4♠-4♥-3♦-2♣, 1♦/1♥-transfers)');

    // 2b. Developer-weergave (Overwogen Regels)
    const devHtml = renderToStaticMarkup(
      React.createElement(BiddingInspector, {
        trace,
        bod: bid,
        speler: 'Zuid',
        isOpen: true,
        onClose: () => {},
        mode: 'developer',
        initialTab: 'rules',
      })
    );

    expect(devHtml).toContain('Actief systeem: Bridge TV Systeem (v1.12)');
    expect(devHtml).toContain('btv-antw-1c-1d');
    expect(devHtml).toContain('Amersfoort 1♦');
    expect(devHtml).toContain('data-testid="custom-rule-family-badge"');
    expect(devHtml).toContain('1-Openingen &amp; Amersfoort (1♣ 4♠-4♥-3♦-2♣, 1♦/1♥-transfers)');

    // 2c. Regelcatalogus-tab gebruikt eveneens de samengestelde regelset inclusief Bridge TV customRules & customFamilies
    const catalogHtml = renderToStaticMarkup(
      React.createElement(BiddingInspector, {
        trace,
        bod: bid,
        speler: 'Zuid',
        isOpen: true,
        onClose: () => {},
        mode: 'developer',
        initialTab: 'catalog',
      })
    );

    expect(catalogHtml).toContain('Amersfoort');
    expect(catalogHtml).toContain('Two-Way Checkback Stayman');
    expect(catalogHtml).toContain('Landy');
  });
});
