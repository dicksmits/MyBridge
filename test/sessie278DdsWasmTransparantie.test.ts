import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  berekenExacteDdsMatrixAsync,
  berekenDDS,
  kleurNaarDdsIndex,
  parseDealFromPbn,
  isWasmDdsAvailable,
  setWasmDdsEnabled,
} from '../src/engine/double-dummy';
import {
  isDdsEnvironmentSupported,
  isWasmAvailable,
  loadDdsWasmModule,
  clearDdsMatrixCache,
  getDdsMatrixCacheSize,
  setWasmEnabled,
} from '../src/engine/wasm/ddsLoader';
import { Kleur } from '../src/types/cards';

describe('Opdracht 278 (Stap 3) — WASM-beschikbaarheid, ignoreNodeCheck & fallback-transparantie', () => {
  const sampleDeal = parseDealFromPbn(
    'N:T72.K2.AQ732.AQJ AJ8.AJT963.J.T92 6.Q74.T964.K7643 KQ9543.85.K85.85'
  );

  afterEach(() => {
    setWasmEnabled(true);
    setWasmDdsEnabled(true);
    clearDdsMatrixCache();
    vi.restoreAllMocks();
  });

  it('1. ondersteunt { ignoreNodeCheck: true } in loadDdsWasmModule, isWasmAvailable en isWasmDdsAvailable terwijl default Node-gedrag behouden blijft', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Default Node/Vitest gedrag blijft veilig false/null
    expect(isDdsEnvironmentSupported()).toBe(false);
    expect(await isWasmAvailable()).toBe(false);
    expect(await isWasmDdsAvailable()).toBe(false);
    expect(await loadDdsWasmModule()).toBeNull();

    // Met ignoreNodeCheck: true wordt public/wasm/dds.wasm in Node/CLI daadwerkelijk herkend en geladen
    expect(isDdsEnvironmentSupported({ ignoreNodeCheck: true })).toBe(true);
    expect(await isWasmAvailable({ ignoreNodeCheck: true })).toBe(true);
    expect(await isWasmDdsAvailable({ ignoreNodeCheck: true })).toBe(true);
    const mod = await loadDdsWasmModule({ ignoreNodeCheck: true });
    expect(mod).not.toBeNull();
    expect(typeof mod?.ccall).toBe('function');
  });

  it('2. valt bij uitgeschakelde/afwezige WASM deterministisch terug op ts-fallback en behoudt de PBN-cache', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    clearDdsMatrixCache();
    setWasmDdsEnabled(false);

    expect(await isWasmAvailable({ ignoreNodeCheck: true })).toBe(false);
    expect(await loadDdsWasmModule({ ignoreNodeCheck: true })).toBeNull();

    const cold = await berekenExacteDdsMatrixAsync(sampleDeal);
    expect(cold.bron).toBe('ts-fallback');
    expect(getDdsMatrixCacheSize()).toBe(1);

    const warm = await berekenExacteDdsMatrixAsync(sampleDeal);
    expect(warm.bron).toBe('cache');
    expect(warm.matrix).toEqual(cold.matrix);
  });

  it('3. gebruikt denominatie sans_atout overal consistent in kleurNaarDdsIndex en berekenDDS', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(kleurNaarDdsIndex(Kleur.Schoppen)).toBe(0);
    expect(kleurNaarDdsIndex(Kleur.Harten)).toBe(1);
    expect(kleurNaarDdsIndex(Kleur.Ruiten)).toBe(2);
    expect(kleurNaarDdsIndex(Kleur.Klaveren)).toBe(3);
    expect(kleurNaarDdsIndex('sans_atout')).toBe(4);
    expect(() => kleurNaarDdsIndex('no_trump' as unknown as 'sans_atout')).toThrow();

    const ddsRes = await berekenDDS(sampleDeal, 'sans_atout');
    expect(ddsRes.troef).toBe('sans_atout');
    expect(ddsRes.ddsFormat.trump).toBe(4);
    expect(ddsRes.ddsFormat.trumpDenominatie).toBe('sans_atout');
  });
});
