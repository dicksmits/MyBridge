import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';
import {
  clearGameHistory,
  addCompletedGame,
  getCompletedGames,
} from '../src/store/gameHistoryStore';
import { getAnalyseMoment, resetAnalyse } from '../src/store/analyseStore';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { HandHistoryView } from '../src/ui/components/HandHistoryView';
import {
  MAX_HAND_HISTORY_RECORDS,
  getHandHistory,
  saveHandHistoryRecord,
  updateHandHistoryNote,
  toggleHandHistoryDebugMarkering,
  clearHandHistoryStorage,
  createHandHistoryRecordFromCompletedGame,
  handHistoryRecordToCompletedGame,
  handHistoryRecordToWerkplaatsSpel,
  formatCompactContractResult,
  formatHandHistoryDebugReport,
  type HandHistoryRecord,
} from '../src/utils/handHistory';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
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
    north: rangen.map((r) => k(Kleur.Schoppen, r)),
    east: rangen.map((r) => k(Kleur.Harten, r)),
    south: rangen.map((r) => k(Kleur.Ruiten, r)),
    west: rangen.map((r) => k(Kleur.Klaveren, r)),
  };
}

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

function maakMockCompletedGame(id = 'spel-180-1', overrides?: Partial<CompletedGame>): CompletedGame {
  const deal = maakVolledigeDeal();
  return {
    id,
    timestamp: new Date('2026-11-19T10:15:00Z').getTime(),
    boardNumber: 4,
    contract: {
      bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
      level: 4,
      suit: 'hearts',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '4♥ door Zuid',
    leider: 'Zuid',
    tricksMade: 10,
    score: 420,
    vulnerability: 'None',
    isRondgepast: false,
    deal,
    biedverloop: [
      {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
        speler: 'south',
        alert: false,
        uitleg: '5+ kaart harten, 12-19 HCP',
      },
      {
        type: BodType.Pas,
        speler: 'west',
        uitleg: 'Geen volgbod mogelijk',
      },
      {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        isSansAtout: true,
        speler: 'north',
        alert: true,
        uitleg: 'Jacoby 2SA: mancheforcing met 4+ hartensteun',
      },
      {
        type: BodType.Pas,
        speler: 'east',
      },
      {
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Harten,
        speler: 'south',
        uitleg: 'Minimum opening zonder slemambitie',
      },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Klaveren,
        troefKleur: Kleur.Harten,
        uitkomst: 'West',
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: k(Kleur.Klaveren, Rang.Aas) },
          { speler: 'Noord', kaart: k(Kleur.Schoppen, Rang.Twee) },
          { speler: 'Oost', kaart: k(Kleur.Harten, Rang.Twee) },
          { speler: 'Zuid', kaart: k(Kleur.Ruiten, Rang.Twee) },
        ],
      },
    ],
    gever: 'Zuid',
    modus: 'Vrij spel',
    systeemIdNZ: 'nbb-biedermeijer-groen',
    systeemNaamNZ: 'NBB Biedermeijer Groen',
    systeemIdOW: 'nbb-biedermeijer-blauw',
    systeemNaamOW: 'NBB Biedermeijer Blauw',
    ...overrides,
  };
}

describe('Sessie 180 — Spelgeschiedenis (Hand History) & 1-Klik Debug-Export', () => {
  let memoryStorage: Storage;

  beforeEach(() => {
    memoryStorage = maakMemoryLocalStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: memoryStorage,
      writable: true,
      configurable: true,
    });
    clearGameHistory();
    resetAnalyse();
    clearHandHistoryStorage(memoryStorage);
  });

  it('Scenario 1: slaat gespeeld spel (Vrij spel & Viertallen IMP) op in localStorage met uitkomstkaart, systemen en alerts', () => {
    const completed = maakMockCompletedGame('spel-imp-1', {
      modus: 'Viertallen IMP',
      impResultaat: 6,
      toernooiNaam: 'Zomerviertallen',
    });

    const record = createHandHistoryRecordFromCompletedGame(completed);
    saveHandHistoryRecord(record, memoryStorage);

    const lijst = getHandHistory(memoryStorage);
    expect(lijst).toHaveLength(1);
    expect(lijst[0].id).toBe('spel-imp-1');
    expect(lijst[0].modus).toBe('Viertallen IMP');
    expect(lijst[0].systeemNZ.naam).toBe('NBB Biedermeijer Groen');
    expect(lijst[0].systeemOW.naam).toBe('NBB Biedermeijer Blauw');
    expect(lijst[0].uitkomstKaart).toEqual(k(Kleur.Klaveren, Rang.Aas));
    expect(lijst[0].impResultaat).toBe(6);
    expect(lijst[0].biedverloop[2].alert).toBe(true);
    expect(lijst[0].biedverloop[2].uitleg).toContain('Jacoby 2SA');

    // Compacte notatie voor weergave
    const vrijRecord = createHandHistoryRecordFromCompletedGame(maakMockCompletedGame('spel-vrij'));
    expect(formatCompactContractResult(vrijRecord)).toBe('4♥ C (+420)');
    expect(formatCompactContractResult(lijst[0])).toBe('4♥ C (+420) · +6 IMP');
  });

  it('Scenario 2: handhaaft de maximumlimiet van 100 spellen met FIFO-verwijdering van het oudste spel', () => {
    expect(MAX_HAND_HISTORY_RECORDS).toBe(100);

    for (let i = 1; i <= 105; i++) {
      const game = maakMockCompletedGame(`spel-${i}`, {
        timestamp: 1700000000000 + i * 1000,
        boardNumber: i,
      });
      saveHandHistoryRecord(createHandHistoryRecordFromCompletedGame(game), memoryStorage);
    }

    const lijst = getHandHistory(memoryStorage);
    expect(lijst).toHaveLength(100);
    // Nieuwste spel staat bovenaan (spel-105), oudste bewaarde is spel-6 (spel-1 t/m spel-5 zijn FIFO verwijderd)
    expect(lijst[0].id).toBe('spel-105');
    expect(lijst[99].id).toBe('spel-6');
    expect(lijst.some((r) => r.id === 'spel-1')).toBe(false);
    expect(lijst.some((r) => r.id === 'spel-5')).toBe(false);
  });

  it('Scenario 3: kan een spel markeren voor debug, voorzien van notitie en de geschiedenis wissen', () => {
    const rec1 = createHandHistoryRecordFromCompletedGame(maakMockCompletedGame('g1'));
    const rec2 = createHandHistoryRecordFromCompletedGame(maakMockCompletedGame('g2'));
    saveHandHistoryRecord(rec1, memoryStorage);
    saveHandHistoryRecord(rec2, memoryStorage);

    updateHandHistoryNote('g1', 'vreemd bod Noord bij Jacoby', true, memoryStorage);
    let lijst = getHandHistory(memoryStorage);
    const g1 = lijst.find((r) => r.id === 'g1');
    const g2 = lijst.find((r) => r.id === 'g2');
    expect(g1?.notitie).toBe('vreemd bod Noord bij Jacoby');
    expect(g1?.gemarkeerdVoorDebug).toBe(true);
    expect(g2?.gemarkeerdVoorDebug).toBe(false);

    toggleHandHistoryDebugMarkering('g2', memoryStorage);
    lijst = getHandHistory(memoryStorage);
    expect(lijst.find((r) => r.id === 'g2')?.gemarkeerdVoorDebug).toBe(true);

    clearHandHistoryStorage(memoryStorage);
    expect(getHandHistory(memoryStorage)).toHaveLength(0);
  });

  it('Scenario 4: exporteert een compleet, leesbaar debug-rapport (PBN + biedverloop met alerts + slagen + systeem + notitie)', () => {
    const game = maakMockCompletedGame('g-debug', {
      modus: 'Paren',
    });
    const record: HandHistoryRecord = {
      ...createHandHistoryRecordFromCompletedGame(game),
      notitie: 'slechte uitkomst',
      gemarkeerdVoorDebug: true,
    };

    const rapport = formatHandHistoryDebugReport(record);

    expect(rapport).toContain('MyBridge Debug-Rapport');
    expect(rapport).toContain('Modus: Paren');
    expect(rapport).toContain('NBB Biedermeijer Groen');
    expect(rapport).toContain('NBB Biedermeijer Blauw');
    expect(rapport).toContain('Notitie: slechte uitkomst');
    expect(rapport).toContain('2SA [ALERT]');
    expect(rapport).toContain('Jacoby 2SA');
    expect(rapport).toContain('Uitkomstkaart: ♣A');
    expect(rapport).toContain('Slag 1');
    expect(rapport).toContain('[Event "MyBridge Game"]');
    expect(rapport).toContain('[Deal "');
    expect(rapport).toContain('[Auction "');
    expect(rapport).toContain('[Play "');
  });

  it('Scenario 5: herlaadt een opgeslagen spel in de Analysetafel en Handwerkplaats (4 handen, biedverloop en slagen)', () => {
    const game = maakMockCompletedGame('g-reload');
    const record = createHandHistoryRecordFromCompletedGame(game);
    saveHandHistoryRecord(record, memoryStorage);

    // 1. Herladen naar Analysetafel (CompletedGame -> gameHistoryStore + analyseStore)
    const restoredCompleted = handHistoryRecordToCompletedGame(record);
    addCompletedGame(restoredCompleted);

    expect(getCompletedGames()).toHaveLength(1);
    const moment = getAnalyseMoment();
    expect(moment).not.toBeNull();
    expect(moment?.replayCursor).toBe(0);
    expect(moment?.resterendeHanden.north).toHaveLength(13);
    expect(moment?.resterendeHanden.east).toHaveLength(13);
    expect(moment?.resterendeHanden.south).toHaveLength(13);
    expect(moment?.resterendeHanden.west).toHaveLength(13);
    expect(moment?.maxSteps).toBe(4);

    // 2. Herladen naar Handwerkplaats (WerkplaatsSpel)
    const werkplaatsSpel = handHistoryRecordToWerkplaatsSpel(record);
    expect(werkplaatsSpel.boardNumber).toBe(4);
    expect(werkplaatsSpel.dealer).toBe('S');
    expect(werkplaatsSpel.deal.north).toHaveLength(13);
    expect(werkplaatsSpel.bids).toContain('2NT');
    expect(werkplaatsSpel.contract).toBe('4H');
  });

  it('Scenario 6: HandHistoryView en AnalyseAndComposerView tonen het tabblad Spelgeschiedenis en de 1-klik acties', () => {
    const rec1 = {
      ...createHandHistoryRecordFromCompletedGame(maakMockCompletedGame('ui-1')),
      notitie: 'vreemd bod Noord',
      gemarkeerdVoorDebug: true,
    };
    const rec2 = createHandHistoryRecordFromCompletedGame(
      maakMockCompletedGame('ui-2', {
        contractString: '3SA door Noord',
        score: 430,
        tricksMade: 10,
        contract: {
          bod: { bieder: 'north', niveau: 3, kleur: 'notrump' },
          level: 3,
          suit: 'notrump',
          declarer: 'north',
          isDouble: false,
          isRedouble: false,
        },
      })
    );
    saveHandHistoryRecord(rec1, memoryStorage);
    saveHandHistoryRecord(rec2, memoryStorage);

    const htmlAll = renderToStaticMarkup(
      React.createElement(HandHistoryView, {
        recordsOverride: [rec1, rec2],
        onOpenInAnalysetafel: () => {},
        onOpenInHandwerkplaats: () => {},
      })
    );

    expect(htmlAll).toContain('data-testid="hand-history-view"');
    expect(htmlAll).toContain('4♥ C (+420)');
    expect(htmlAll).toContain('3SA +1 (+430)');
    expect(htmlAll).toContain('vreemd bod Noord');
    expect(htmlAll).toContain('Open in Analysetafel');
    expect(htmlAll).toContain('Open in Handwerkplaats');
    expect(htmlAll).toContain('Kopieer Debug-Rapport');
    expect(htmlAll).toContain('Geschiedenis wissen');

    const htmlDebugOnly = renderToStaticMarkup(
      React.createElement(HandHistoryView, {
        recordsOverride: [rec1, rec2],
        initialFilter: 'debug',
        onOpenInAnalysetafel: () => {},
        onOpenInHandwerkplaats: () => {},
      })
    );
    expect(htmlDebugOnly).toContain('4♥ C (+420)');
    expect(htmlDebugOnly).not.toContain('3SA +1 (+430)');

    const analyseHtml = renderToStaticMarkup(
      React.createElement(AnalyseAndComposerView, {
        actieveSubTab: 'geschiedenis',
        onSubTabWissel: () => {},
      })
    );
    expect(analyseHtml).toContain('data-testid="tab-spelgeschiedenis"');
    expect(analyseHtml).toContain('data-testid="hand-history-view"');
  });
});
