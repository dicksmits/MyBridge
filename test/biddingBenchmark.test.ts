import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  draaiBiedBenchmark,
  formatteerBiedBenchmarkRapport,
  laadBenchmarkSpellen,
  normaliseerBenchmarkBod,
  normaliseerBenchmarkContract,
  simuleerBenchmarkDeal,
  type BenchmarkDeal,
} from '../src/engine/biddingBenchmark';

const BENCHMARK_FIXTURE_PAD = path.resolve(
  __dirname,
  './fixtures/bidding-benchmark-100.json',
);

describe('Sessie 222 — Bied-Benchmark Runner & Nulmeting (bidding-benchmark-100.json)', () => {
  it('1. Laadt alle benchmark-spellen uit test/fixtures/bidding-benchmark-100.json met geldige PBN-handen en verwachtingen', () => {
    expect(fs.existsSync(BENCHMARK_FIXTURE_PAD)).toBe(true);
    const raw = fs.readFileSync(BENCHMARK_FIXTURE_PAD, 'utf8');
    const spellen = laadBenchmarkSpellen(raw);

    expect(spellen.length).toBeGreaterThanOrEqual(90);
    for (const spel of spellen) {
      expect(spel.id).toMatch(/^BM-\d{3}$/);
      expect(spel.pbnDeal).toMatch(/^[NESW]:/);
      expect(['N', 'E', 'S', 'W']).toContain(spel.gever);
      expect(['None', 'NS', 'EW', 'All']).toContain(spel.kwetsbaar);
      expect(Array.isArray(spel.verwachting.acceptabeleContracten)).toBe(true);
      expect(spel.verwachting.acceptabeleContracten.length).toBeGreaterThan(0);
    }
  });

  it('2. Normaliseert Nederlandse en PBN contract- en bodnotaties foutloos (3SA <-> 3NT, 4♠ <-> 4S, Pas <-> Pass)', () => {
    expect(normaliseerBenchmarkContract('3SA')).toBe('3NT');
    expect(normaliseerBenchmarkContract('3NT')).toBe('3NT');
    expect(normaliseerBenchmarkContract('4♠')).toBe('4S');
    expect(normaliseerBenchmarkContract('4S')).toBe('4S');
    expect(normaliseerBenchmarkContract('4♥X')).toBe('4HX');
    expect(normaliseerBenchmarkContract('5♦XX')).toBe('5DXX');
    expect(normaliseerBenchmarkContract('6♣')).toBe('6C');
    expect(normaliseerBenchmarkContract('6K')).toBe('6C');
    expect(normaliseerBenchmarkContract('5R')).toBe('5D');
    expect(normaliseerBenchmarkContract('Pas')).toBe('PASS');
    expect(normaliseerBenchmarkContract('Pass')).toBe('PASS');
    expect(normaliseerBenchmarkContract('Rondgepast')).toBe('PASS');

    expect(normaliseerBenchmarkBod('1SA')).toBe('1NT');
    expect(normaliseerBenchmarkBod('2♣')).toBe('2C');
    expect(normaliseerBenchmarkBod('2♦')).toBe('2D');
    expect(normaliseerBenchmarkBod('Doublet')).toBe('X');
    expect(normaliseerBenchmarkBod('Redoublet')).toBe('XX');
    expect(normaliseerBenchmarkBod('Pas')).toBe('PASS');
  });

  it('3. Simuleert een individueel benchmark-spel (BM-001) voor alle 4 de stoelen tot 3x Pas en beoordeelt contract, sleutelbiedingen en fallbacks', () => {
    const raw = fs.readFileSync(BENCHMARK_FIXTURE_PAD, 'utf8');
    const spellen = laadBenchmarkSpellen(raw);
    const bm001 = spellen.find((s) => s.id === 'BM-001') as BenchmarkDeal;
    expect(bm001).toBeDefined();

    const resNbb = simuleerBenchmarkDeal(bm001, 'NBB Standaard Hoog');
    expect(resNbb.id).toBe('BM-001');
    expect(resNbb.biedverloop.length).toBeGreaterThanOrEqual(4);
    expect(resNbb.regelIds.length).toBe(resNbb.biedverloop.length);
    expect(typeof resNbb.gebodenContract).toBe('string');
    expect(typeof resNbb.geslaagd).toBe('boolean');
  });

  it('4. Draait de volledige nulmeting onder NBB Standaard Hoog en 5-kaart Hoog / 2/1 en rapporteert categorie-scores en gefaalde spellen', () => {
    const raw = fs.readFileSync(BENCHMARK_FIXTURE_PAD, 'utf8');
    const spellen = laadBenchmarkSpellen(raw);

    const rapportNbb = draaiBiedBenchmark(spellen, 'NBB Standaard Hoog');
    const rapport2over1 = draaiBiedBenchmark(spellen, '5-kaart Hoog / 2/1');

    expect(rapportNbb.totaalSpellen).toBe(spellen.length);
    expect(rapport2over1.totaalSpellen).toBe(spellen.length);

    // Controleer dat alle categorieën uit het fixture in de uitsplitsing aanwezig zijn
    const verwachteCategorieen = [
      '1sa',
      'fit_hoog',
      'tweekleuren',
      'sterk',
      'preempt',
      'doublet',
      'slem',
    ];
    for (const cat of verwachteCategorieen) {
      expect(rapportNbb.perCategorie[cat]).toBeDefined();
      expect(rapport2over1.perCategorie[cat]).toBeDefined();
      expect(rapportNbb.perCategorie[cat].totaal).toBeGreaterThan(0);
    }

    // Geformatteerd rapport bevat systeemnaam, categorie-overzicht en lijst van gefaalde spellen
    const consoleTekst = formatteerBiedBenchmarkRapport([rapportNbb, rapport2over1]);
    expect(consoleTekst).toContain('NBB Standaard Hoog');
    expect(consoleTekst).toContain('5-kaart Hoog / 2/1');
    expect(consoleTekst).toContain('1sa');
    expect(consoleTekst).toContain('fit_hoog');

    // Regressiedrempel (bijgewerkt na Sessie 226: nulmeting 17/22, na S223 48/55, na S224 60/63, na S225 79/80, na S226 85/86)
    expect(rapportNbb.geslaagdAantal).toBeGreaterThanOrEqual(85);
    expect(rapport2over1.geslaagdAantal).toBeGreaterThanOrEqual(86);
  }, 15000);
});
