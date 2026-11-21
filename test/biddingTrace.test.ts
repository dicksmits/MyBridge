import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur as CardsKleur, Rang, type Card, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding } from '../src/types/bidding';
import { INGEBOUWDE_JSON_SYSTEMEN, ALLE_BASIS_FAMILIES, ALLE_BASIS_REGELS } from '../src/data/bidding';
import { bepaalBiedContext } from '../src/engine/biddingEngine';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import {
  createBiddingTrace,
  createSuggestedBidTrace,
  kiesBiedingMetTrace,
  formatBiddingTraceText,
  formatBiddingTraceJson,
  type BiddingTrace,
} from '../src/engine/bridge/tracing';
import {
  DEV_BIDDING_TRACE_STORAGE_KEY,
  isDevBiddingTraceEnabled,
  setDevBiddingTraceEnabled,
  toggleDevBiddingTraceEnabled,
  resolveDevBiddingTraceFromLocation,
} from '../src/utils/devMode';
import {
  createHandHistoryRecordFromCompletedGame,
  formatHandHistoryDebugReport,
} from '../src/utils/handHistory';
import type { CompletedGame } from '../src/types/gameHistory';
import { BiddingTracePanel } from '../src/ui/components/BiddingTracePanel';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { GameTable } from '../src/ui/components/GameTable';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';

function k(kleur: CardsKleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakMemoryStorage(): Storage {
  let data: Record<string, string> = {};
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, val: string) => {
      data[key] = val;
    },
    removeItem: (key: string) => {
      delete data[key];
    },
    clear: () => {
      data = {};
    },
    key: (idx: number) => Object.keys(data)[idx] ?? null,
    get length() {
      return Object.keys(data).length;
    },
  } as Storage;
}

function maak16HcpGebalanceerdeHand(): Hand {
  // ♠ A B 7 3 (5 HCP) · ♥ H 9 4 (3 HCP) · ♦ H 8 2 (3 HCP) · ♣ A B 6 (5 HCP) = 16 HCP, 4-3-3-3
  return [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Boer),
    k(CardsKleur.Schoppen, Rang.Zeven),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Negen),
    k(CardsKleur.Harten, Rang.Vier),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Aas),
    k(CardsKleur.Klaveren, Rang.Boer),
    k(CardsKleur.Klaveren, Rang.Zes),
  ];
}

function maak10HcpZwakkeOpeningHand(): Hand {
  // ♠ H V 9 4 2 (5 HCP) · ♥ B 8 3 (1 HCP) · ♦ V 7 4 (2 HCP) · ♣ V 3 (2 HCP) = 10 HCP, 5-3-3-2
  return [
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Schoppen, Rang.Vrouw),
    k(CardsKleur.Schoppen, Rang.Negen),
    k(CardsKleur.Schoppen, Rang.Vier),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Zeven),
    k(CardsKleur.Ruiten, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Vrouw),
    k(CardsKleur.Klaveren, Rang.Drie),
  ];
}

function maakVolledigeDeal(): CompletedGame['deal'] {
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
  return {
    north: rangen.map((r) => k(CardsKleur.Schoppen, r)),
    east: rangen.map((r) => k(CardsKleur.Harten, r)),
    south: rangen.map((r) => k(CardsKleur.Ruiten, r)),
    west: rangen.map((r) => k(CardsKleur.Klaveren, r)),
  };
}

function maakVolledigeHandenNl() {
  const deal = maakVolledigeDeal();
  return {
    Noord: deal.north,
    Oost: deal.east,
    Zuid: deal.south,
    West: deal.west,
  };
}

describe('Opdracht 183 — Developer Trace-Switch & Biedmotor-Inspector (BiddingTrace)', () => {
  let memoryStorage: Storage;

  beforeEach(() => {
    memoryStorage = maakMemoryStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: memoryStorage,
      writable: true,
      configurable: true,
    });
    setDevBiddingTraceEnabled(false, memoryStorage);
  });

  it('Scenario 1: devMode staat standaard uit, persisteert in localStorage en reageert op ?dev=1 / ?dev=0', () => {
    expect(isDevBiddingTraceEnabled(memoryStorage, '')).toBe(false);

    setDevBiddingTraceEnabled(true, memoryStorage);
    expect(memoryStorage.getItem(DEV_BIDDING_TRACE_STORAGE_KEY)).toBe('true');
    expect(isDevBiddingTraceEnabled(memoryStorage, '')).toBe(true);

    const flipped = toggleDevBiddingTraceEnabled(memoryStorage);
    expect(flipped).toBe(false);
    expect(isDevBiddingTraceEnabled(memoryStorage, '')).toBe(false);

    // URL parameter override ?dev=1 en ?dev=0
    expect(resolveDevBiddingTraceFromLocation('?dev=1')).toBe(true);
    expect(resolveDevBiddingTraceFromLocation('?foo=bar&dev=1')).toBe(true);
    expect(resolveDevBiddingTraceFromLocation('?dev=0')).toBe(false);
    expect(isDevBiddingTraceEnabled(memoryStorage, '?dev=1')).toBe(true);
  });

  it('Scenario 2: jsonBiddingEngine & createBiddingTrace registreren handevaluatie, MATCHED/REJECTED regels met concrete redenen en fallback/suggested-bid metadata', () => {
    const systeem = INGEBOUWDE_JSON_SYSTEMEN[0];
    const hand16 = maak16HcpGebalanceerdeHand();
    const openContext: BiedContext = {
      biedverloop: [],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
      speler: 'south',
      fase: 'opening',
      kwetsbaarheid: { wij: true, zij: false },
    };

    const jsonRes = bepaalBiedingMetJSON(
      systeem,
      ALLE_BASIS_REGELS,
      ALLE_BASIS_FAMILIES,
      openContext,
      hand16,
      { collectEvaluatedRules: true }
    );

    expect(jsonRes.gecontroleerdeRegels).toBeDefined();
    expect(jsonRes.gecontroleerdeRegels!.length).toBeGreaterThan(1);
    const matchedJson = jsonRes.gecontroleerdeRegels!.filter((r) => r.status === 'MATCHED');
    const rejectedJson = jsonRes.gecontroleerdeRegels!.filter((r) => r.status === 'REJECTED');
    expect(matchedJson.length).toBeGreaterThan(0);
    expect(rejectedJson.length).toBeGreaterThan(0);
    for (const r of rejectedJson) {
      expect(r.rejectionReason).toBeDefined();
      expect(r.rejectionReason!.length).toBeGreaterThan(3);
    }

    const { bid, trace } = kiesBiedingMetTrace(
      hand16,
      openContext,
      { dealer: 'south', kwetsbaarheid: { wij: true, zij: false } },
      systeem,
      { developerMode: true }
    );

    expect(bid.trace).toBe(trace);
    expect(trace.handEvaluation.hcp).toBe(16);
    expect(trace.handEvaluation.distributionPoints).toBeDefined();
    expect(trace.handEvaluation.distributionPoints).toBeGreaterThanOrEqual(0);
    expect(trace.handEvaluation.totalPoints).toBe(
      trace.handEvaluation.hcp + (trace.handEvaluation.distributionPoints ?? 0)
    );
    expect(trace.handEvaluation.distribution).toEqual([4, 3, 3, 3]);
    expect(trace.dealer).toBe('South');
    expect(trace.vulnerability).toBe('NS');
    expect(trace.biddingPhase).toBe('opening');
    expect(trace.systeemNaam).toBe(systeem.naam);
    expect(trace.selectedBid.forcingStatus).toBeDefined();

    // Zowel MATCHED als REJECTED met concrete reden aanwezig in consideredRules
    const matched = trace.consideredRules.filter((r) => r.status === 'MATCHED' && r.matched);
    const rejected = trace.consideredRules.filter((r) => r.status === 'REJECTED' && !r.matched);
    expect(matched.length).toBeGreaterThan(0);
    expect(rejected.length).toBeGreaterThan(0);
    expect(rejected.some((r) => Boolean(r.rejectionReason && r.rejectionReason.length > 5))).toBe(true);

    // Fallback naar Pas bij 10 HCP hand registreert fallbackReason + afwijzingsredenen
    const hand10 = maak10HcpZwakkeOpeningHand();
    const pasTrace = createBiddingTrace(
      hand10,
      openContext,
      { type: BodType.Pas, speler: 'south' },
      { dealer: 'west', kwetsbaarheid: { wij: false, zij: false } },
      systeem
    );
    expect(pasTrace.selectedBid.bid).toBe('Pas');
    expect(pasTrace.selectedBid.fallbackReason).toBeDefined();
    expect(pasTrace.consideredRules.some((r) => r.status === 'REJECTED' && r.rejectionReason?.includes('HCP'))).toBe(
      true
    );

    // Suggested-bid trace voor menselijke speler
    const humanBod: Bieding = { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'south' };
    const suggestedTrace = createSuggestedBidTrace(hand16, openContext, humanBod, undefined, systeem);
    expect(suggestedTrace.isSuggestedBid).toBe(true);
    expect(suggestedTrace.selectedBid.bid).toBe('1♣');
    expect(suggestedTrace.suggestedBidTrace?.selectedBid.bid).toBe('1SA');
  });

  it('Scenario 3: UI-paneel blijft volledig verborgen wanneer devMode UIT staat en toont volledige trace wanneer devMode AAN staat', () => {
    const hand16 = maak16HcpGebalanceerdeHand();
    const context = bepaalBiedContext([], { speler: 'south', dealer: 'south' });
    const { trace } = kiesBiedingMetTrace(hand16, context, { dealer: 'south' }, undefined, {
      developerMode: true,
    });

    // 1. Panel zelf rendert niets als enabled=false
    const disabledPanelHtml = renderToStaticMarkup(
      React.createElement(BiddingTracePanel, {
        enabled: false,
        trace,
        bids: [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south', trace }],
        selectedIndex: 0,
      })
    );
    expect(disabledPanelHtml).toBe('');

    // 2. GameTable & AnalyseAndComposerView tonen GEEN trace-paneel als devMode UIT staat
    const gameTableOffHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        initialHanden: maakVolledigeHandenNl(),
        autoStartVeiling: false,
      })
    );
    expect(gameTableOffHtml).not.toContain('data-testid="bidding-trace-panel"');

    const analyseOffHtml = renderToStaticMarkup(
      React.createElement(AnalyseAndComposerView, {
        actieveSubTab: 'inspector',
        initialComposedInspectie: {
          deal: maakVolledigeDeal(),
          dealer: 'N',
          bids: [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' }],
        },
      })
    );
    expect(analyseOffHtml).not.toContain('data-testid="bidding-trace-panel"');

    // 3. Met devMode AAN: BiddingTracePanel, PlayerPreferencesModal, GameTable & AnalyseAndComposerView tonen de trace
    setDevBiddingTraceEnabled(true, memoryStorage);

    const enabledPanelHtml = renderToStaticMarkup(
      React.createElement(BiddingTracePanel, {
        enabled: true,
        trace,
        bids: [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south', trace }],
        selectedIndex: 0,
        defaultExpanded: true,
      })
    );
    expect(enabledPanelHtml).toContain('data-testid="bidding-trace-panel"');
    expect(enabledPanelHtml).toContain('Biedmotor Trace');
    expect(enabledPanelHtml).toContain('MATCHED');
    expect(enabledPanelHtml).toContain('REJECTED');
    expect(enabledPanelHtml).toContain('16 HCP');
    expect(enabledPanelHtml).toContain('Kopieer Bied-Trace');

    const prefsHtml = renderToStaticMarkup(
      React.createElement(PlayerPreferencesModal, {
        onSave: () => {},
        onClose: () => {},
        initieleTab: 'niveau',
      })
    );
    expect(prefsHtml).toContain('data-testid="dev-bidding-trace-toggle"');

    const gameTableOnHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        initialHanden: maakVolledigeHandenNl(),
        autoStartVeiling: false,
      })
    );
    // Conform Opdracht 188: geen zichtbare trace-panels op Speeltafel en Analyseschermen
    expect(gameTableOnHtml).not.toContain('data-testid="bidding-trace-panel"');

    const analyseOnHtml = renderToStaticMarkup(
      React.createElement(AnalyseAndComposerView, {
        actieveSubTab: 'inspector',
        initialComposedInspectie: {
          deal: maakVolledigeDeal(),
          dealer: 'N',
          bids: [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' }],
        },
      })
    );
    expect(analyseOnHtml).not.toContain('data-testid="bidding-trace-panel"');
  });

  it('Scenario 4: formatBiddingTraceText / JSON en formatHandHistoryDebugReport integreren met developer trace', () => {
    const hand16 = maak16HcpGebalanceerdeHand();
    const context = bepaalBiedContext([], { speler: 'south', dealer: 'south' });
    const { bid, trace } = kiesBiedingMetTrace(hand16, context, { dealer: 'south' }, undefined, {
      developerMode: true,
    });

    const tekst = formatBiddingTraceText(trace, 'nl');
    expect(tekst).toContain('1SA');
    expect(tekst).toContain('16 HCP');
    expect(tekst).toContain('♠4 ♥3 ♦3 ♣3');
    expect(tekst).toContain('[MATCHED]');
    expect(tekst).toContain('[REJECTED]');

    const jsonStr = formatBiddingTraceJson(trace);
    const parsed = JSON.parse(jsonStr) as BiddingTrace;
    expect(parsed.selectedBid.bid).toBe('1SA');
    expect(parsed.handEvaluation.hcp).toBe(16);

    const deal = maakVolledigeDeal();
    const completed: CompletedGame = {
      id: 'trace-history-1',
      timestamp: Date.now(),
      boardNumber: 7,
      contract: {
        bod: { bieder: 'south', niveau: 1, kleur: 'notrump' },
        level: 1,
        suit: 'notrump',
        declarer: 'south',
        isDouble: false,
        isRedouble: false,
      },
      contractString: '1SA door Zuid',
      leider: 'Zuid',
      tricksMade: 7,
      score: 90,
      vulnerability: 'None',
      isRondgepast: false,
      deal,
      biedverloop: [
        { ...bid, speler: 'south', trace },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      biddingTraces: [trace],
      slagen: [],
      gever: 'Zuid',
      modus: 'Vrij spel',
      systeemIdNZ: 'nbb-biedermeijer-groen',
      systeemNaamNZ: 'NBB Biedermeijer Groen',
      systeemIdOW: 'nbb-biedermeijer-blauw',
      systeemNaamOW: 'NBB Biedermeijer Blauw',
    };

    const record = createHandHistoryRecordFromCompletedGame(completed);
    const rapportUit = formatHandHistoryDebugReport(record, { includeBiddingTrace: false });
    expect(rapportUit).not.toContain('--- Biedmotor Trace (Developer) ---');

    const rapportAan = formatHandHistoryDebugReport(record, { includeBiddingTrace: true });
    expect(rapportAan).toContain('--- Biedmotor Trace (Developer) ---');
    expect(rapportAan).toContain('16 HCP');
    expect(rapportAan).toContain('[MATCHED]');
  });
});
