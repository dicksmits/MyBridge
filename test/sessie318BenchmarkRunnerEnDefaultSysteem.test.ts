import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BIDDING_SYSTEM_ID,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefJsonSysteem,
} from '../src/engine/biddingEngine';
import { STANDAARD_FALLBACK_SYSTEEM_ID } from '../src/engine/systemCardHelpers';
import {
  UserPreferencesStore,
} from '../src/stores/userPreferencesStore';
import {
  maakInMemoryIndexedDB,
  PersistentStorageService,
} from '../src/services/persistentStorage';
import {
  resolveFullBenchmarkSysteem,
  laadPbnBenchmarkSpellen,
  draaiFullGameBenchmark,
  vergelijkBenchmarkRapporten,
  formatteerFullBenchmarkTerminalRapport,
  formatteerFullBenchmarkMarkdownRapport,
  parseBenchmarkCliArgs,
} from '../src/engine/fullGameBenchmark';

describe('Sessie 318 — Gedeelde default systeemkaart (NBB Standaard Hoog) & 4-bots + DDS Benchmark-runner', () => {
  it('1) hanteert NBB Standaard Hoog (nbb-standaard-hoog-clubspelers) als één gedeelde centrale default voor engine, app-voorkeuren en benchmark-runner, met vrije overschrijving', async () => {
    expect(DEFAULT_BIDDING_SYSTEM_ID).toBe('nbb-standaard-hoog-clubspelers');
    expect(STANDAARD_FALLBACK_SYSTEEM_ID).toBe('nbb-standaard-hoog-clubspelers');

    // Engine start standaard op NBB Standaard Hoog
    expect(getActiefSysteemIdNZ()).toBe('nbb-standaard-hoog-clubspelers');
    expect(getActiefSysteemIdOW()).toBe('nbb-standaard-hoog-clubspelers');

    // Nieuwe UserPreferencesStore start eveneens op de gedeelde default
    const storage = new PersistentStorageService({ indexedDB: maakInMemoryIndexedDB() });
    const prefStore = new UserPreferencesStore(storage, 10);
    expect(prefStore.haalActieveSysteemIdsOp().systeemIdNZ).toBe(
      'nbb-standaard-hoog-clubspelers'
    );
    expect(prefStore.haalActieveSysteemIdsOp().systeemIdOW).toBe(
      'nbb-standaard-hoog-clubspelers'
    );

    // Benchmark-runner gebruikt zonder --system dezelfde default en toont actieve conventies
    const defaultResolved = resolveFullBenchmarkSysteem();
    expect(defaultResolved.systeemId).toBe('nbb-standaard-hoog-clubspelers');
    expect(defaultResolved.systeemNaam).toContain('NBB Standaard Hoog');
    expect(defaultResolved.actieveConventies.length).toBeGreaterThan(5);

    // Zowel app als benchmark-runner laten vrije systeemkeuze toe
    const groenResolved = resolveFullBenchmarkSysteem('nbb-biedermeijer-groen');
    expect(groenResolved.systeemId).toBe('nbb-biedermeijer-groen');

    const vijfkaartResolved = resolveFullBenchmarkSysteem('standaard-vijfkaart-hoog');
    expect(vijfkaartResolved.systeemId).toBe('standaard-vijfkaart-hoog');

    setActiefJsonSysteem('nbb-biedermeijer-groen');
    expect(getActiefSysteemIdNZ()).toBe('nbb-biedermeijer-groen');
    setActiefJsonSysteem(DEFAULT_BIDDING_SYSTEM_ID);
    expect(getActiefSysteemIdNZ()).toBe('nbb-standaard-hoog-clubspelers');
  });

  it('2) parset CLI-argumenten (--file, --system, --limit, --board, --json-out, --md-out, --compare) correct', () => {
    const args = parseBenchmarkCliArgs([
      '--file',
      'benchmarks/referentieset.pbn',
      '--system',
      'nbb-biedermeijer-groen',
      '--limit',
      '50',
      '--board',
      '8',
      '--json-out',
      'tmp/run.json',
      '--md-out',
      'tmp/run.md',
      '--compare',
      'tmp/vorig.json',
    ]);

    expect(args.file).toBe('benchmarks/referentieset.pbn');
    expect(args.system).toBe('nbb-biedermeijer-groen');
    expect(args.limit).toBe(50);
    expect(args.board).toBe(8);
    expect(args.jsonOut).toBe('tmp/run.json');
    expect(args.mdOut).toBe('tmp/run.md');
    expect(args.compare).toBe('tmp/vorig.json');
  });

  it('3) rooktest: draait de 4-bots + DDS benchmark-runner foutloos op benchmarks/referentieset.pbn en rapporteert bieden, afspel, tegenspel, Top 10 en A/B-vergelijking', async () => {
    const refPad = path.resolve(process.cwd(), 'benchmarks/referentieset.pbn');
    expect(fs.existsSync(refPad)).toBe(true);

    const pbnTekst = fs.readFileSync(refPad, 'utf-8');
    const alleSpellen = laadPbnBenchmarkSpellen(pbnTekst);
    expect(alleSpellen.length).toBeGreaterThanOrEqual(4);

    // Filter op specifiek bord (--board 8) en op limiet (--limit 2)
    const alleenBord8 = laadPbnBenchmarkSpellen(pbnTekst, { board: 8 });
    expect(alleenBord8).toHaveLength(1);
    expect(alleenBord8[0]!.boardNumber).toBe(8);

    const beperkt = laadPbnBenchmarkSpellen(pbnTekst, { limit: 2 });
    expect(beperkt).toHaveLength(2);

    // Draai volledige 4-bots + DDS benchmark op de referentieset (zonder WASM-afhankelijkheid in test)
    const rapport = await draaiFullGameBenchmark(alleSpellen, {
      bronBestand: 'benchmarks/referentieset.pbn',
      gebruikWasmDds: false,
    });

    // Context & systeemkaart
    expect(rapport.systeem.systeemId).toBe('nbb-standaard-hoog-clubspelers');
    expect(rapport.systeem.systeemNaam).toContain('NBB Standaard Hoog');
    expect(rapport.systeem.actieveConventies.length).toBeGreaterThan(0);
    expect(rapport.totaalSpellen).toBe(alleSpellen.length);
    expect(rapport.resultaten).toHaveLength(alleSpellen.length);
    expect(rapport.doorlooptijdMs).toBeGreaterThanOrEqual(0);

    // Elke bord-uitkomst bevat volledige veiling, contract, slagen, DDS-slagen, par-score en slagfouten
    for (const r of rapport.resultaten) {
      expect(r.biedverloop.length).toBeGreaterThanOrEqual(4);
      expect(typeof r.parScoreNs).toBe('number');
      expect(r.parContractTekst.length).toBeGreaterThan(0);
      if (!r.isRondgepast) {
        expect(r.contractTekst).not.toBe('Pass');
        expect(r.behaaldeSlagen).toBeGreaterThanOrEqual(0);
        expect(r.behaaldeSlagen).toBeLessThanOrEqual(13);
        expect(r.ddsSlagenGespeeldContract).toBeGreaterThanOrEqual(0);
        expect(r.ddsSlagenGespeeldContract).toBeLessThanOrEqual(13);
        expect(r.slagVerloopPotentieel).toHaveLength(13);
      }
    }

    // Geaggregeerde bied- & kaartspelstatistieken
    expect(rapport.biedStatistieken.totaalSpellen).toBe(alleSpellen.length);
    expect(rapport.biedStatistieken.referentieSpellen).toBeGreaterThanOrEqual(1);
    expect(rapport.kaartspelStatistieken.gespeeldeSpellen).toBeGreaterThanOrEqual(1);
    expect(rapport.topUitschieters.length).toBeGreaterThanOrEqual(1);
    expect(rapport.topUitschieters.length).toBeLessThanOrEqual(10);

    // A/B-vergelijking met een vorige run (--compare)
    const vergelijking = vergelijkBenchmarkRapporten(rapport, rapport);
    expect(vergelijking.deltaGemiddeldAbsImpTovPar).toBe(0);
    expect(vergelijking.deltaAfspelFouten).toBe(0);
    expect(vergelijking.deltaTegenspelFouten).toBe(0);

    // Terminal- en Markdown-rapport bevatten alle verplichte secties
    const terminalTekst = formatteerFullBenchmarkTerminalRapport(rapport, vergelijking);
    expect(terminalTekst).toContain('NBB Standaard Hoog');
    expect(terminalTekst).toContain('Biedstatistieken');
    expect(terminalTekst).toContain('Kaartspelstatistieken');
    expect(terminalTekst).toContain('Top 10');
    expect(terminalTekst).toContain('Vergelijking met vorige run');

    const mdTekst = formatteerFullBenchmarkMarkdownRapport(rapport, vergelijking);
    expect(mdTekst).toContain('# MyBridge 4-Bots + DDS Benchmarkrapport');
    expect(mdTekst).toContain('## Biedstatistieken');
    expect(mdTekst).toContain('## Kaartspelstatistieken');
    expect(mdTekst).toContain('## Top 10 grootste uitschieters');
    expect(mdTekst).toContain('## Vergelijking met vorige run');
  }, 30_000);
});
