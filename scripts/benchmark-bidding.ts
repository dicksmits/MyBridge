/**
 * CLI Bied-Benchmark Runner & Nulmeting (Sessie 222)
 * Aan te roepen via `npm run benchmark:bidding`.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  draaiBiedBenchmark,
  formatteerBiedBenchmarkRapport,
  laadBenchmarkSpellen,
} from '../src/engine/biddingBenchmark';

const FIXTURE_PAD = path.resolve(
  process.cwd(),
  'test/fixtures/bidding-benchmark-100.json',
);

export function runBiddingBenchmarkCli(): void {
  if (!fs.existsSync(FIXTURE_PAD)) {
    console.error(`Benchmark-bestand niet gevonden op pad: ${FIXTURE_PAD}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(FIXTURE_PAD, 'utf8');
  const deals = laadBenchmarkSpellen(raw);

  const rapportNbbStandaardHoog = draaiBiedBenchmark(deals, 'NBB Standaard Hoog');
  const rapportVijfkaartHoog2Over1 = draaiBiedBenchmark(deals, '5-kaart Hoog / 2/1');

  const output = formatteerBiedBenchmarkRapport([
    rapportNbbStandaardHoog,
    rapportVijfkaartHoog2Over1,
  ]);
  console.log(output);
}

const isMain =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('benchmark-bidding');

if (isMain) {
  runBiddingBenchmarkCli();
}
