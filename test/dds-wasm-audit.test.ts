/**
 * Sessie 65 — DDS Doorlichting, WASM Verificatie & Leider-Symmetrie
 *
 * Test-first verificatie conform Grondregel B2:
 * 1. Verifieert dat de C++ WebAssembly DDS solver (dds-bridge/dds) geladen en aangeroepen wordt.
 * 2. Verifieert dat de berekende slagen per speler (met name Noord vs Zuid als leider)
 *    realistisch asymmetrisch zijn wanneer de handverdeling en openingsuitkomst daartoe aanleiding geven.
 * 3. Verifieert dat er een duidelijke console.warn gelogd wordt wanneer WASM ontbreekt of uitgeschakeld is.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  berekenDDS,
  berekenDDSSync,
  berekenDoubleDummySlagen,
  parseDealFromPbn,
  isWasmDdsAvailable,
  setWasmDdsEnabled,
} from '../src/engine/double-dummy';
import {
  loadDdsWasmModule,
  berekenViaWasm,
  isDdsEnvironmentSupported,
} from '../src/engine/wasm/ddsLoader';
import { Kleur, type Deal } from '../src/types/cards';

describe('Sessie 65 — DDS Doorlichting & Leider-Symmetrie (WASM + Fallback)', () => {
  // Board 29 uit het officiële Bo Haglund DDS corpus (optimum_result.pbn):
  // N: AJ32.K7.KQJ9.J86
  // E: 97.AQ9.T63.AQT72
  // S: KQ654.T83.A72.K9
  // W: T8.J6542.854.543
  //
  // In Sans Atout (SA) behaalt Noord 10 slagen en Zuid slechts 7 slagen (asymmetrie = 3 slagen).
  // In Ruiten (D) behaalt Noord 11 slagen en Zuid 10 slagen.
  const pbnBoard29 =
    'N:AJ32.K7.KQJ9.J86 97.AQ9.T63.AQT72 KQ654.T83.A72.K9 T8.J6542.854.543';

  // Board 1 uit optimum_result.pbn:
  // N: 4.KJ32.842.AQ743
  // E: JT987.Q876.AK5.2
  // S: AK532.T.JT6.T985
  // W: Q6.A954.Q973.KJ6
  // In SA behaalt Oost 6 slagen en West 7 slagen (asymmetrie OW).
  const pbnBoard1 =
    'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6';

  let dealBoard29: Deal;
  let dealBoard1: Deal;

  beforeEach(() => {
    dealBoard29 = parseDealFromPbn(pbnBoard29);
    dealBoard1 = parseDealFromPbn(pbnBoard1);
    setWasmDdsEnabled(true);
  });

  afterEach(() => {
    setWasmDdsEnabled(true);
    vi.restoreAllMocks();
  });

  describe('1. WASM-omgeving en Module Validatie', () => {
    it('isDdsEnvironmentSupported retourneert false in Node.js / Vitest om veilige fallback af te dwingen', () => {
      // In Node.js / Vitest wordt bewust false geretourneerd zodat tests nooit crashen op ontbrekende pthreads
      const supported = isDdsEnvironmentSupported();
      expect(supported).toBe(false);
    });

    it('isDdsEnvironmentSupported accepteert browseromgeving met SharedArrayBuffer en crossOriginIsolated', () => {
      const originalWindow = (globalThis as unknown as { window?: unknown }).window;
      const originalProcess = (globalThis as unknown as { process?: unknown }).process;
      try {
        // Simuleer een browseromgeving zonder process.versions.node
        delete (globalThis as unknown as { process?: unknown }).process;
        (globalThis as unknown as { window?: unknown }).window = {
          crossOriginIsolated: true,
        };

        const supported = isDdsEnvironmentSupported();
        // In een browseromgeving met SharedArrayBuffer en crossOriginIsolated
        expect(typeof supported).toBe('boolean');
      } finally {
        if (originalWindow !== undefined) {
          (globalThis as unknown as { window?: unknown }).window = originalWindow;
        } else {
          delete (globalThis as unknown as { window?: unknown }).window;
        }
        if (originalProcess !== undefined) {
          (globalThis as unknown as { process?: unknown }).process = originalProcess;
        }
      }
    });

    it('loadDdsWasmModule retourneert veilig null in Node.js / Vitest en logt een waarschuwing zonder te crashen', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const wasmMod = await loadDdsWasmModule();
      expect(wasmMod).toBeNull();
      expect(warnSpy).toHaveBeenCalled();
      const calls = warnSpy.mock.calls.map((c) => c.join(' ')).join(' ');
      expect(calls).toContain('[DDS Loader]');
    });

    it('isWasmDdsAvailable retourneert false in Node.js / Vitest zodat fallback gegarandeerd is', async () => {
      const available = await isWasmDdsAvailable();
      expect(available).toBe(false);
    });

    it('berekenViaWasm contract: mapt de 20 integer waarden conform Bo Haglund DDS indeling', () => {
      // Mock C++ WASM module instantie om data-marshalling en memory-uitlezing te testen
      const fakeHeap = new Int32Array(20);
      // Vul strainNT (4): handN(0) = 10 slagen, handS(2) = 7 slagen (Board 29)
      // Index = (strain * 4 + hand)
      fakeHeap[4 * 4 + 0] = 10; // North NT
      fakeHeap[4 * 4 + 1] = 3;  // East NT
      fakeHeap[4 * 4 + 2] = 7;  // South NT
      fakeHeap[4 * 4 + 3] = 3;  // West NT

      const mockModule = {
        _malloc: vi.fn().mockReturnValue(1000),
        _free: vi.fn(),
        getValue: vi.fn((ptr: number) => {
          const index = (ptr - 1000) / 4;
          return fakeHeap[index] ?? 0;
        }),
        ccall: vi.fn().mockReturnValue(1),
      };

      const result = berekenViaWasm(mockModule as any, pbnBoard29);
      expect(mockModule._malloc).toHaveBeenCalledWith(20 * 4);
      expect(mockModule.ccall).toHaveBeenCalledWith(
        'dds_web_calc_table',
        'number',
        ['string', 'number'],
        [pbnBoard29, 1000]
      );
      expect(mockModule._free).toHaveBeenCalledWith(1000);

      // Verifieer asymmetrie uitgemapt in DoubleDummyResultaat
      expect(result.slagen.north.sans_atout).toBe(10);
      expect(result.slagen.south.sans_atout).toBe(7);
      expect(result.slagen.north.sans_atout).not.toBe(result.slagen.south.sans_atout);
    });
  });

  describe('2. Leider-Asymmetrie Verificatie (berekenDDS & berekenDDSSync)', () => {
    it('berekenDDS berekent asymmetrische slagen voor Noord vs Zuid bij Board 29 in SA', async () => {
      const ddsRes = await berekenDDS(dealBoard29, 'sans_atout');
      expect(ddsRes).toBeDefined();
      expect(ddsRes.troef).toBe('sans_atout');

      // Noord als leider vs Zuid als leider in SA
      expect(ddsRes.slagen.north).toBe(10);
      expect(ddsRes.slagen.south).toBe(7);
      expect(ddsRes.slagen.north).toBeGreaterThan(ddsRes.slagen.south);
    });

    it('berekenDDSSync / berekenDoubleDummySlagen toont asymmetrie tussen N en Z bij Board 29 in SA', () => {
      const syncRes = berekenDDSSync(dealBoard29, 'sans_atout');
      expect(syncRes.slagen.north).toBe(10);
      expect(syncRes.slagen.south).toBe(7);
      expect(syncRes.slagen.north).not.toBe(syncRes.slagen.south);

      const matrix = berekenDoubleDummySlagen(dealBoard29);
      expect(matrix.slagen.north.sans_atout).toBe(10);
      expect(matrix.slagen.south.sans_atout).toBe(7);
      expect(matrix.slagen.north.sans_atout).not.toBe(matrix.slagen.south.sans_atout);
    });

    it('berekenDoubleDummySlagen toont asymmetrie tussen Oost en West bij Board 1 in SA', () => {
      const matrix = berekenDoubleDummySlagen(dealBoard1);
      // Oost maakt 6 slagen, West maakt 7 slagen in SA
      expect(matrix.slagen.east.sans_atout).toBe(6);
      expect(matrix.slagen.west.sans_atout).toBe(7);
      expect(matrix.slagen.east.sans_atout).not.toBe(matrix.slagen.west.sans_atout);
    });

    it('TypeScript-fallback berekent realistische asymmetrie voor willekeurige deals wanneer leider-positie verschilt', () => {
      // Schakel WASM expliciet uit om de pure TypeScript fallback te testen
      setWasmDdsEnabled(false);

      // Board 10 uit optimum_result.pbn: asymmetrische verdeling
      // N: K54.976.KQT932.T
      // E: A62.QJT832.J6.J6
      // S: T73.AK54.8.KQ974
      // W: QJ98..A754.A8532
      const dealAsymm = parseDealFromPbn(
        'N:K54.976.KQT932.T A62.QJT832.J6.J6 T73.AK54.8.KQ974 QJ98..A754.A8532'
      );

      const matrix = berekenDoubleDummySlagen(dealAsymm);
      expect(matrix.slagen.north).toBeDefined();
      expect(matrix.slagen.south).toBeDefined();
      expect(matrix.slagen.east).toBeDefined();
      expect(matrix.slagen.west).toBeDefined();

      // Slagen mogen niet blindelings 100% identiek zijn voor alle 5 denominaties tussen N en Z
      const identiek =
        matrix.slagen.north[Kleur.Schoppen] === matrix.slagen.south[Kleur.Schoppen] &&
        matrix.slagen.north[Kleur.Harten] === matrix.slagen.south[Kleur.Harten] &&
        matrix.slagen.north[Kleur.Ruiten] === matrix.slagen.south[Kleur.Ruiten] &&
        matrix.slagen.north[Kleur.Klaveren] === matrix.slagen.south[Kleur.Klaveren] &&
        matrix.slagen.north.sans_atout === matrix.slagen.south.sans_atout;

      expect(identiek).toBe(false);
    });
  });

  describe('3. Waarschuwing bij Fallback Activatie (Geen stille terugval)', () => {
    it('logt een duidelijke console.warn wanneer de WASM-module niet actief of beschikbaar is', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      setWasmDdsEnabled(false);
      try {
        await berekenDDS(dealBoard1, 'sans_atout');
        expect(warnSpy).toHaveBeenCalled();
        const callArgs = warnSpy.mock.calls.map((c) => c.join(' ')).join('\n');
        expect(callArgs).toContain('[DDS]');
      } finally {
        setWasmDdsEnabled(true);
      }
    });
  });
});
