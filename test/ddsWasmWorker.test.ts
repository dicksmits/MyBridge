/**
 * Sessie 234 — Single-Threaded Bo Haglund WASM in Standaard Web Worker & Async Kaartentafel
 *
 * Verifieert conform Grondregel B2 & B16 (100% meertalig NL / EN / FR):
 * 1. Dat isDdsEnvironmentSupported() niet langer afhankelijk is van window.crossOriginIsolated === true
 *    of SharedArrayBuffer (werkt zodra WebAssembly ondersteund is).
 * 2. Dat de PBN-cache exacte 20-cellen matrices hergebruikt zonder dubbele berekeningen (0 ms).
 * 3. Dat de fallback naar berekenDoubleDummySlagen geruisloos en foutloos werkt wanneer Worker
 *    of WebAssembly ontbreekt (PLAY-002).
 * 4. Dat de referentiedeal uit Bord 2 (N:KT6.T9.8765.A864 AQJ532.A6.KT32.K 94.KQ832.Q.QT975 87.J754.AJ94.J32)
 *    zowel via de single-threaded Bo Haglund WASM-module als in de Kaartentafel-flow (NL / EN / FR)
 *    exact Zuid SA = 2 (<= 6), Zuid ♣ = 8 en Par -460 (3NT E +2 / 3SA O +2) oplevert.
 */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  berekenDoubleDummySlagen,
  berekenExacteDdsMatrixAsync,
  converteerDealNaarPbn,
  parseDealFromPbn,
  setWasmDdsEnabled,
} from '../src/engine/double-dummy';
import {
  berekenViaWasm,
  clearDdsMatrixCache,
  ensureSingleThreadedWasmBinary,
  getCachedDdsMatrix,
  getDdsMatrixCacheSize,
  isDdsEnvironmentSupported,
  loadSingleThreadedDdsWasmModule,
  setCachedDdsMatrix,
} from '../src/engine/wasm/ddsLoader';
import { verwerkDdsWorkerBericht } from '../src/engine/wasm/ddsWorker';
import { bepaalOptimaalContract } from '../src/engine/ddsOptimalContract';
import { Kleur } from '../src/types/cards';
import { laadSpelVoorAnalyse, resetAnalyse, useAnalyse } from '../src/store/analyseStore';
import { addCompletedGame, clearGameHistory, setActiveGameId } from '../src/store/gameHistoryStore';
import { stelActieveTaalIn, I18nProvider } from '../src/i18n';
import { BoardTable, type BoardTableProps } from '../src/ui/BoardTable';

const PBN_BORD_2 =
  'N:KT6.T9.8765.A864 AQJ532.A6.KT32.K 94.KQ832.Q.QT975 87.J754.AJ94.J32';

describe('Sessie 234 — Single-Threaded Bo Haglund WASM in Standaard Web Worker & Async Kaartentafel', () => {
  beforeEach(() => {
    clearDdsMatrixCache();
    setWasmDdsEnabled(true);
    clearGameHistory();
    resetAnalyse();
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    clearDdsMatrixCache();
    setWasmDdsEnabled(true);
    stelActieveTaalIn('nl');
    vi.restoreAllMocks();
  });

  it('1) isDdsEnvironmentSupported() vereist geen window.crossOriginIsolated === true of SharedArrayBuffer meer', () => {
    const originalWindow = (globalThis as unknown as { window?: unknown }).window;
    const originalProcess = (globalThis as unknown as { process?: unknown }).process;
    const originalSab = (globalThis as unknown as { SharedArrayBuffer?: unknown }).SharedArrayBuffer;

    try {
      // Simuleer iPad Safari / Android Chrome op http://<ip>:8080 (crossOriginIsolated = false, geen SharedArrayBuffer)
      delete (globalThis as unknown as { process?: unknown }).process;
      delete (globalThis as unknown as { SharedArrayBuffer?: unknown }).SharedArrayBuffer;
      (globalThis as unknown as { window?: unknown }).window = {
        crossOriginIsolated: false,
      };

      expect(isDdsEnvironmentSupported()).toBe(true);
      expect(isDdsEnvironmentSupported({ ignoreNodeCheck: true })).toBe(true);
    } finally {
      if (originalWindow !== undefined) {
        (globalThis as unknown as { window?: unknown }).window = originalWindow;
      } else {
        delete (globalThis as unknown as { window?: unknown }).window;
      }
      if (originalProcess !== undefined) {
        (globalThis as unknown as { process?: unknown }).process = originalProcess;
      }
      if (originalSab !== undefined) {
        (globalThis as unknown as { SharedArrayBuffer?: unknown }).SharedArrayBuffer = originalSab;
      }
    }
  });

  it('2) PBN-cache hergebruikt exacte 20-cellen matrices zonder dubbele berekeningen en voedt berekenDoubleDummySlagen synchroon', async () => {
    const deal = parseDealFromPbn(PBN_BORD_2);
    const canonicalPbn = converteerDealNaarPbn(deal);

    expect(getDdsMatrixCacheSize()).toBe(0);
    expect(getCachedDdsMatrix(canonicalPbn)).toBeUndefined();

    // Eerste async berekening vult de PBN-cache
    const firstRes = await berekenExacteDdsMatrixAsync(deal, { allowNodeWasm: true });
    expect(firstRes.matrix.slagen.south.sans_atout).toBe(2);
    expect(firstRes.matrix.slagen.south[Kleur.Klaveren]).toBe(8);
    expect(getDdsMatrixCacheSize()).toBe(1);
    expect(getCachedDdsMatrix(canonicalPbn)).toEqual(firstRes.matrix);

    // Tweede async aanroep leest direct uit de PBN-cache (bron === 'cache')
    const secondRes = await berekenExacteDdsMatrixAsync(deal, { allowNodeWasm: true });
    expect(secondRes.bron).toBe('cache');
    expect(secondRes.matrix).toEqual(firstRes.matrix);

    // Ook synchrone aanroep (voor PBN-export & toernooi-overzicht) profiteert direct van de PBN-cache
    const customMatrix = {
      slagen: {
        north: { [Kleur.Schoppen]: 4, [Kleur.Harten]: 6, [Kleur.Ruiten]: 2, [Kleur.Klaveren]: 8, sans_atout: 2 },
        east: { [Kleur.Schoppen]: 10, [Kleur.Harten]: 7, [Kleur.Ruiten]: 11, [Kleur.Klaveren]: 5, sans_atout: 11 },
        south: { [Kleur.Schoppen]: 2, [Kleur.Harten]: 5, [Kleur.Ruiten]: 1, [Kleur.Klaveren]: 8, sans_atout: 2 },
        west: { [Kleur.Schoppen]: 10, [Kleur.Harten]: 7, [Kleur.Ruiten]: 11, [Kleur.Klaveren]: 5, sans_atout: 11 },
      },
    };
    setCachedDdsMatrix(canonicalPbn, customMatrix);
    const syncFromCache = berekenDoubleDummySlagen(deal);
    expect(syncFromCache.slagen.north[Kleur.Schoppen]).toBe(4);
  });

  it('3) Waterdichte fallback (PLAY-002): valt zonder console.error terug op berekenDoubleDummySlagen wanneer Worker of WebAssembly ontbreekt', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const deal = parseDealFromPbn(PBN_BORD_2);

    // Schakel WASM uit om een omgeving zonder Worker/WebAssembly te simuleren
    setWasmDdsEnabled(false);
    const res = await berekenExacteDdsMatrixAsync(deal);

    expect(res.bron).toBe('ts-fallback');
    expect(res.matrix.slagen.south.sans_atout).toBe(2);
    expect(res.matrix.slagen.south[Kleur.Klaveren]).toBe(8);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('4) Single-threaded Bo Haglund WASM, Worker-handler en Kaartentafel (NL / EN / FR) leveren op Bord 2 exact Zuid SA = 2, Zuid ♣ = 8 en Par -460 (3NT E +2)', async () => {
    const deal = parseDealFromPbn(PBN_BORD_2);

    // A. Verifieer dat de echte single-threaded Bo Haglund C++ WASM binary laadt zonder SharedArrayBuffer
    const wasmMod = await loadSingleThreadedDdsWasmModule({ ignoreNodeCheck: true });
    expect(wasmMod).not.toBeNull();

    const wasmMatrix = berekenViaWasm(wasmMod!, PBN_BORD_2);
    expect(wasmMatrix.slagen.south.sans_atout).toBe(2);
    expect(wasmMatrix.slagen.south.sans_atout).toBeLessThanOrEqual(6);
    expect(wasmMatrix.slagen.south[Kleur.Klaveren]).toBe(8);
    expect(wasmMatrix.slagen.east.sans_atout).toBe(11);
    expect(wasmMatrix.slagen.west.sans_atout).toBe(11);

    // B. Verifieer de Worker message handler (verwerkDdsWorkerBericht) en ensureSingleThreadedWasmBinary
    const dummyHeader = new Uint8Array([
      0x00, 0x61, 0x73, 0x6d, 0x03, 0x65, 0x6e, 0x76, 0x06, 0x6d, 0x65, 0x6d, 0x6f, 0x72, 0x79, 0x02, 0x03,
    ]);
    const patchedHeader = ensureSingleThreadedWasmBinary(dummyHeader);
    expect(patchedHeader[16]).toBe(0x01);

    const workerResp = await verwerkDdsWorkerBericht(
      { id: 42, pbn: PBN_BORD_2 },
      { ignoreNodeCheck: true }
    );
    expect(workerResp.ok).toBe(true);
    expect(workerResp.id).toBe(42);
    expect(workerResp.matrix?.slagen.south.sans_atout).toBe(2);
    expect(workerResp.matrix?.slagen.south[Kleur.Klaveren]).toBe(8);

    // C. Verifieer Par-contract (-460 / 3SA door Oost +2)
    const parNone = bepaalOptimaalContract(wasmMatrix, 'None');
    expect(parNone.algemeenOptimum.parScoreNs).toBe(-460);
    expect(parNone.algemeenOptimum.contractTekst).toContain('3SA');

    // D. Verifieer Kaartentafel (<BoardTable />) en analyseStore in NL, EN en FR (Grondregel B16)
    const completedGame = {
      id: 'bord-2-ref-234',
      timestamp: 1700002340000,
      boardNumber: 2,
      contract: {
        bod: { bieder: 'south' as const, niveau: 3 as const, kleur: 'clubs' as const },
        level: 3,
        suit: 'clubs' as const,
        declarer: 'south' as const,
        isDouble: false,
        isRedouble: false,
      },
      contractString: '3♣ door Zuid',
      leider: 'Zuid' as const,
      tricksMade: 8,
      score: -50,
      vulnerability: 'None' as const,
      isRondgepast: false,
      deal,
      biedverloop: [],
      slagen: [],
      gever: 'Oost' as const,
    };

    addCompletedGame(completedGame);
    setActiveGameId(completedGame.id);
    laadSpelVoorAnalyse(completedGame);

    function TestBoardWrapper() {
      const analyse = useAnalyse();
      return React.createElement(
        'div',
        { 'data-bron': analyse.exacteDdsBron ?? 'none' },
        React.createElement<BoardTableProps>(BoardTable, { initialAnalyseModus: 'trainer' })
      );
    }

    for (const [lang, expectedTitle] of [
      ['nl', 'Double Dummy Solver (DDS) & Optimaal Contract'],
      ['en', 'Double Dummy Solver (DDS) & Par Contract'],
      ['fr', 'Double Dummy Solver (DDS) & Contrat Par'],
    ] as const) {
      stelActieveTaalIn(lang);
      const html = renderToStaticMarkup(
        React.createElement(
          I18nProvider,
          { initieleTaal: lang },
          React.createElement(TestBoardWrapper)
        )
      );
      expect(html).toContain(expectedTitle.replace('&', '&amp;'));
      expect(html).toContain('460');
    }
  });
});
