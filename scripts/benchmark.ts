/**
 * Sessie 318 — CLI 4-Bots + DDS Full-Game Benchmark Runner
 *
 * Gebruik:
 *   npm run benchmark -- --file benchmarks/referentieset.pbn
 *   npm run benchmark -- --file exports/toernooi.pbn --limit 50 --json-out tmp/run.json --md-out tmp/run.md
 *   npm run benchmark -- --file exports/toernooi.pbn --system nbb-biedermeijer-groen --compare tmp/run.json
 *   npm run benchmark -- --file exports/toernooi.pbn --aggressiveness aggressive --thinking diep --pimc-budget 200
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import {
  draaiFullGameBenchmark,
  formatteerFullBenchmarkMarkdownRapport,
  formatteerFullBenchmarkTerminalRapport,
  laadPbnBenchmarkSpellen,
  parseBenchmarkCliArgs,
  vergelijkBenchmarkRapporten,
  type FullGameBenchmarkRapport,
  type FullGameBenchmarkVergelijking,
} from '../src/engine/fullGameBenchmark';

function toonHelp(): void {
  console.log(`MyBridge 4-Bots + DDS Benchmark-runner

Gebruik:
  npm run benchmark -- [opties]

Opties:
  --file <pad.pbn>       PBN-invoerbestand (standaard: benchmarks/referentieset.pbn)
  --system <profiel>     Biedsysteem-ID, naam of pad naar JSON-systeemkaart
                         (standaard: NBB Standaard Hoog voor clubspelers)
  --limit <N>            Maximaal aantal spellen om te verwerken
  --board <nr>           Verwerk uitsluitend het bord met dit bordnummer
  --aggressiveness <lvl> Biedagressiviteit: defensive | normal | aggressive
                         (standaard: normal)
  --thinking <niveau>    Denkniveau (3-staps slider): basis | standaard | diep
                         (koppelt aan vlot | wedstrijd | doordacht; standaard: standaard)
  --pimc-budget <ms>     Overschrijf het PIMC-tijdbudget in ms (veilig begrensd op 15–250 ms)
  --rood-heuristics <on|off>
                         Schakel Biedermeijer Rood 09/10 spelheuristieken aan of uit (standaard: on)
  --no-rood-heuristics   Korte vorm voor --rood-heuristics off (handig voor A/B met --compare)
  --json-out <pad.json>  Schrijf het volledige benchmarkrapport als JSON
  --md-out <pad.md>      Schrijf het benchmarkrapport als Markdown
  --compare <vorig.json> Vergelijk met een eerder gegenereerd JSON-rapport
  --no-wasm              Gebruik de TypeScript DDS-fallback i.p.v. WASM DDS
  --help, -h             Toon deze hulptekst
`);
}

function laadSysteemOptie(rawSystem?: string): string | BiedSysteem | undefined {
  if (!rawSystem) return undefined;
  const resolvedPad = path.resolve(process.cwd(), rawSystem);
  if (rawSystem.endsWith('.json') && fs.existsSync(resolvedPad)) {
    const inhoud = fs.readFileSync(resolvedPad, 'utf-8');
    return JSON.parse(inhoud) as BiedSysteem;
  }
  return rawSystem;
}

export async function runFullGameBenchmarkCli(
  argv: readonly string[] = process.argv.slice(2)
): Promise<number> {
  const opties = parseBenchmarkCliArgs(argv);
  if (opties.help) {
    toonHelp();
    return 0;
  }

  const pbnPad = path.resolve(process.cwd(), opties.file);
  if (!fs.existsSync(pbnPad)) {
    console.error(`PBN-bestand niet gevonden: ${pbnPad}`);
    return 1;
  }

  const pbnTekst = fs.readFileSync(pbnPad, 'utf-8');
  const spellen = laadPbnBenchmarkSpellen(pbnTekst, {
    limit: opties.limit,
    board: opties.board,
  });

  if (spellen.length === 0) {
    console.error(
      `Geen geldige 52-kaarts spellen gevonden in ${opties.file}${opties.board ? ` (filter --board ${opties.board})` : ''}.`
    );
    return 1;
  }

  const systeemOptie = laadSysteemOptie(opties.system);
  const rapport = await draaiFullGameBenchmark(spellen, {
    systeem: systeemOptie,
    bronBestand: opties.file,
    gebruikWasmDds: opties.gebruikWasmDds,
    aggressiveness: opties.aggressiveness,
    thinking: opties.thinking,
    pimcBudgetMs: opties.pimcBudgetMs,
    ...(opties.roodHeuristics === false ? { rood0910Heuristieken: false } : {}),
  });

  let vergelijking: FullGameBenchmarkVergelijking | undefined;
  if (opties.compare) {
    const comparePad = path.resolve(process.cwd(), opties.compare);
    if (!fs.existsSync(comparePad)) {
      console.error(`Vergelijkingsbestand (--compare) niet gevonden: ${comparePad}`);
      return 1;
    }
    const vorig = JSON.parse(
      fs.readFileSync(comparePad, 'utf-8')
    ) as FullGameBenchmarkRapport;
    vergelijking = vergelijkBenchmarkRapporten(vorig, rapport);
  }

  if (opties.jsonOut) {
    const jsonPad = path.resolve(process.cwd(), opties.jsonOut);
    fs.mkdirSync(path.dirname(jsonPad), { recursive: true });
    fs.writeFileSync(
      jsonPad,
      JSON.stringify(
        vergelijking ? { ...rapport, vergelijking } : rapport,
        null,
        2
      ) + '\n',
      'utf-8'
    );
  }

  if (opties.mdOut) {
    const mdPad = path.resolve(process.cwd(), opties.mdOut);
    fs.mkdirSync(path.dirname(mdPad), { recursive: true });
    fs.writeFileSync(
      mdPad,
      formatteerFullBenchmarkMarkdownRapport(rapport, vergelijking) + '\n',
      'utf-8'
    );
  }

  console.log(formatteerFullBenchmarkTerminalRapport(rapport, vergelijking));
  return 0;
}

const isMain =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  /scripts[\\/]benchmark\.ts$/.test(process.argv[1] ?? '');

if (isMain) {
  runFullGameBenchmarkCli()
    .then((code) => {
      if (code !== 0) process.exit(code);
    })
    .catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`Benchmark-fout: ${msg}`);
      process.exit(1);
    });
}
