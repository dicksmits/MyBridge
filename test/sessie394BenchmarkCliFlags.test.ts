import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_ROBOT_BIED_AGRESSIVITEIT,
  getActieveRobotBiedAgressiviteit,
  resetActiefRobotGedrag,
  setActieveRobotBiedAgressiviteit,
} from '../src/engine/ai/robotGedrag';
import {
  DEFAULT_ROBOT_REKENBUDGET,
  MAX_VEILIGE_PIMC_TIJD_MS,
  ROBOT_REKENBUDGET_CONFIGS,
  getActiefRobotRekenBudgetProfiel,
  resetActiefRobotRekenBudgetProfiel,
  setActiefRobotRekenBudgetProfiel,
} from '../src/engine/ai/robotRekenBudget';
import {
  draaiFullGameBenchmark,
  formatteerFullBenchmarkMarkdownRapport,
  formatteerFullBenchmarkTerminalRapport,
  laadPbnBenchmarkSpellen,
  parseBenchmarkCliArgs,
  resolveBenchmarkRobotInstellingen,
  vergelijkBenchmarkRapporten,
  type FullGameBenchmarkRapport,
} from '../src/engine/fullGameBenchmark';
import { runFullGameBenchmarkCli } from '../scripts/benchmark';

const GRENSGEVAL_OPENING_PBN = `
[Event "Sessie 394 Agressiviteit Grensgeval"]
[Board "94"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AK974.Q84.Q63.95 Q65.JT92.K85.KT4 832.K75.JT72.Q72 JT.A63.A94.AJ863"]
`;

afterEach(() => {
  resetActiefRobotGedrag();
  resetActiefRobotRekenBudgetProfiel();
});

describe('Sessie 394 — CLI-ondersteuning voor --aggressiveness, --thinking en --pimc-budget in benchmark.ts', () => {
  it('1) hanteert zonder vlaggen exact het bestaande standaardgedrag (normal / standaard -> wedstrijd / geen override)', () => {
    const args = parseBenchmarkCliArgs([]);

    expect(args.file).toBe('benchmarks/referentieset.pbn');
    expect(args.aggressiveness).toBe(DEFAULT_ROBOT_BIED_AGRESSIVITEIT);
    expect(args.aggressiveness).toBe('normal');
    expect(args.thinking).toBe('standaard');
    expect(args.pimcBudgetMs).toBeUndefined();

    const instellingen = resolveBenchmarkRobotInstellingen();
    expect(instellingen).toEqual({
      aggressiveness: 'normal',
      thinking: 'standaard',
      rekenBudgetProfiel: DEFAULT_ROBOT_REKENBUDGET,
      pimcHoofdWerelden: ROBOT_REKENBUDGET_CONFIGS.wedstrijd.hoofdWerelden,
      pimcHoofdMaxTijdMs: ROBOT_REKENBUDGET_CONFIGS.wedstrijd.hoofdMaxTijdMs,
      pimcTactischWerelden: ROBOT_REKENBUDGET_CONFIGS.wedstrijd.tactischWerelden,
      pimcTactischMaxTijdMs: ROBOT_REKENBUDGET_CONFIGS.wedstrijd.tactischMaxTijdMs,
      pimcBudgetOverrideMs: null,
    });
  });

  it('2) parset geldige waarden voor --aggressiveness, --thinking en --pimc-budget (inclusief = syntax) en koppelt exact aan de 3-staps slider', () => {
    const args1 = parseBenchmarkCliArgs([
      '--aggressiveness',
      'defensive',
      '--thinking',
      'basis',
      '--pimc-budget',
      '90',
    ]);
    expect(args1.aggressiveness).toBe('defensive');
    expect(args1.thinking).toBe('basis');
    expect(args1.pimcBudgetMs).toBe(90);

    const args2 = parseBenchmarkCliArgs([
      '--aggressiveness=AGGRESSIVE',
      '--thinking=diep',
      '--pimc-budget=180',
    ]);
    expect(args2.aggressiveness).toBe('aggressive');
    expect(args2.thinking).toBe('diep');
    expect(args2.pimcBudgetMs).toBe(180);

    // Koppeling 3-staps slider: basis -> vlot, standaard -> wedstrijd, diep -> doordacht
    expect(resolveBenchmarkRobotInstellingen({ thinking: 'basis' })).toMatchObject({
      thinking: 'basis',
      rekenBudgetProfiel: 'vlot',
      pimcHoofdWerelden: ROBOT_REKENBUDGET_CONFIGS.vlot.hoofdWerelden,
      pimcHoofdMaxTijdMs: ROBOT_REKENBUDGET_CONFIGS.vlot.hoofdMaxTijdMs,
      pimcTactischWerelden: ROBOT_REKENBUDGET_CONFIGS.vlot.tactischWerelden,
      pimcTactischMaxTijdMs: ROBOT_REKENBUDGET_CONFIGS.vlot.tactischMaxTijdMs,
      pimcBudgetOverrideMs: null,
    });

    expect(resolveBenchmarkRobotInstellingen({ thinking: 'diep' })).toMatchObject({
      thinking: 'diep',
      rekenBudgetProfiel: 'doordacht',
      pimcHoofdWerelden: ROBOT_REKENBUDGET_CONFIGS.doordacht.hoofdWerelden,
      pimcHoofdMaxTijdMs: ROBOT_REKENBUDGET_CONFIGS.doordacht.hoofdMaxTijdMs,
      pimcTactischWerelden: ROBOT_REKENBUDGET_CONFIGS.doordacht.tactischWerelden,
      pimcTactischMaxTijdMs: ROBOT_REKENBUDGET_CONFIGS.doordacht.tactischMaxTijdMs,
      pimcBudgetOverrideMs: null,
    });

    // Excessieve --pimc-budget wordt veilig begrensd tot MAX_VEILIGE_PIMC_TIJD_MS
    expect(
      resolveBenchmarkRobotInstellingen({ thinking: 'standaard', pimcBudgetMs: 999 })
    ).toMatchObject({
      pimcHoofdMaxTijdMs: MAX_VEILIGE_PIMC_TIJD_MS,
      pimcBudgetOverrideMs: MAX_VEILIGE_PIMC_TIJD_MS,
    });
  });

  it('3) geeft nette foutmeldingen bij ongeldige of ontbrekende waarden voor --aggressiveness, --thinking en --pimc-budget', () => {
    expect(() => parseBenchmarkCliArgs(['--aggressiveness', 'roekeloos'])).toThrow(
      /aggressiveness/i
    );
    expect(() => parseBenchmarkCliArgs(['--aggressiveness'])).toThrow(/aggressiveness/i);
    expect(() => parseBenchmarkCliArgs(['--thinking', 'turbo'])).toThrow(/thinking/i);
    expect(() => parseBenchmarkCliArgs(['--thinking'])).toThrow(/thinking/i);
    expect(() => parseBenchmarkCliArgs(['--pimc-budget', '0'])).toThrow(/pimc-budget/i);
    expect(() => parseBenchmarkCliArgs(['--pimc-budget', '-15'])).toThrow(/pimc-budget/i);
    expect(() => parseBenchmarkCliArgs(['--pimc-budget', 'abc'])).toThrow(/pimc-budget/i);
    expect(() => parseBenchmarkCliArgs(['--pimc-budget'])).toThrow(/pimc-budget/i);
  });

  it('4) stuurt aggressiveness, thinking en pimcBudgetMs door naar draaiFullGameBenchmark, beïnvloedt grensgevallen en herstelt globale voorkeuren na afloop', async () => {
    const spellen = laadPbnBenchmarkSpellen(GRENSGEVAL_OPENING_PBN);
    expect(spellen).toHaveLength(1);

    // Zet afwijkende globale instellingen vóór de run om te controleren dat ze hersteld worden
    setActieveRobotBiedAgressiviteit('defensive');
    setActiefRobotRekenBudgetProfiel('vlot');

    const basisRapport = await draaiFullGameBenchmark(spellen, {
      bronBestand: 'inline-grensgeval.pbn',
      gebruikWasmDds: false,
      aggressiveness: 'defensive',
      thinking: 'basis',
    });

    const agressiefRapport = await draaiFullGameBenchmark(spellen, {
      bronBestand: 'inline-grensgeval.pbn',
      gebruikWasmDds: false,
      aggressiveness: 'aggressive',
      thinking: 'diep',
      pimcBudgetMs: 180,
    });

    // Globale instellingen moeten exact hersteld zijn
    expect(getActieveRobotBiedAgressiviteit()).toBe('defensive');
    expect(getActiefRobotRekenBudgetProfiel()).toBe('vlot');

    // Agressieve robot opent de lichte 11-HCP 5-kaart ♠-hand van Noord; defensieve robot past
    expect(basisRapport.resultaten[0]!.biedverloop[0]).toBe('Pass');
    expect(agressiefRapport.resultaten[0]!.biedverloop[0]).toBe('1S');

    // Rapport bevat exacte robotInstellingen
    expect(basisRapport.robotInstellingen).toMatchObject({
      aggressiveness: 'defensive',
      thinking: 'basis',
      rekenBudgetProfiel: 'vlot',
      pimcBudgetOverrideMs: null,
    });
    expect(agressiefRapport.robotInstellingen).toMatchObject({
      aggressiveness: 'aggressive',
      thinking: 'diep',
      rekenBudgetProfiel: 'doordacht',
      pimcHoofdMaxTijdMs: 180,
      pimcBudgetOverrideMs: 180,
    });

    // Markdown-header onder Context & Systeemkaart en terminalrapport tonen de instellingen
    const vergelijking = vergelijkBenchmarkRapporten(basisRapport, agressiefRapport);
    const md = formatteerFullBenchmarkMarkdownRapport(agressiefRapport, vergelijking);
    expect(md).toContain('## Context & Systeemkaart');
    expect(md).toContain('**Biedagressiviteit:** `aggressive`');
    expect(md).toContain('**Denkniveau:** `diep`');
    expect(md).toContain('doordacht');
    expect(md).toContain('180 ms');

    const terminal = formatteerFullBenchmarkTerminalRapport(agressiefRapport, vergelijking);
    expect(terminal).toContain('aggressive');
    expect(terminal).toContain('diep');
    expect(terminal).toContain('180 ms');
  }, 20_000);

  it('5) laat zonder vlaggen het bestaande standaardgedrag van draaiFullGameBenchmark ongewijzigd', async () => {
    const refPad = path.resolve(process.cwd(), 'benchmarks/referentieset.pbn');
    const spellen = laadPbnBenchmarkSpellen(fs.readFileSync(refPad, 'utf-8'), { limit: 1 });

    const zonderVlaggen = await draaiFullGameBenchmark(spellen, {
      bronBestand: 'benchmarks/referentieset.pbn',
      gebruikWasmDds: false,
    });
    const explicietStandaard = await draaiFullGameBenchmark(spellen, {
      bronBestand: 'benchmarks/referentieset.pbn',
      gebruikWasmDds: false,
      aggressiveness: 'normal',
      thinking: 'standaard',
    });

    expect(zonderVlaggen.robotInstellingen).toEqual(explicietStandaard.robotInstellingen);
    expect(zonderVlaggen.resultaten[0]!.biedverloop).toEqual(
      explicietStandaard.resultaten[0]!.biedverloop
    );
    expect(zonderVlaggen.resultaten[0]!.contractTekst).toBe(
      explicietStandaard.resultaten[0]!.contractTekst
    );
    expect(zonderVlaggen.resultaten[0]!.behaaldeSlagen).toBe(
      explicietStandaard.resultaten[0]!.behaaldeSlagen
    );
  }, 20_000);

  it('6) verwerkt --aggressiveness, --thinking en --pimc-budget end-to-end via runFullGameBenchmarkCli en schrijft ze in JSON en Markdown', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mybridge-bench-394-'));
    const jsonOut = path.join(tmpDir, 'run.json');
    const mdOut = path.join(tmpDir, 'run.md');
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    try {
      const code = await runFullGameBenchmarkCli([
        '--file',
        'benchmarks/referentieset.pbn',
        '--limit',
        '1',
        '--no-wasm',
        '--aggressiveness',
        'aggressive',
        '--thinking',
        'basis',
        '--pimc-budget',
        '150',
        '--json-out',
        jsonOut,
        '--md-out',
        mdOut,
      ]);

      expect(code).toBe(0);
      expect(fs.existsSync(jsonOut)).toBe(true);
      expect(fs.existsSync(mdOut)).toBe(true);

      const jsonRapport = JSON.parse(
        fs.readFileSync(jsonOut, 'utf-8')
      ) as FullGameBenchmarkRapport;
      expect(jsonRapport.robotInstellingen).toEqual({
        aggressiveness: 'aggressive',
        thinking: 'basis',
        rekenBudgetProfiel: 'vlot',
        pimcHoofdWerelden: ROBOT_REKENBUDGET_CONFIGS.vlot.hoofdWerelden,
        pimcHoofdMaxTijdMs: 150,
        pimcTactischWerelden: ROBOT_REKENBUDGET_CONFIGS.vlot.tactischWerelden,
        pimcTactischMaxTijdMs: 150,
        pimcBudgetOverrideMs: 150,
      });

      const mdTekst = fs.readFileSync(mdOut, 'utf-8');
      expect(mdTekst).toContain('## Context & Systeemkaart');
      expect(mdTekst).toContain('**Biedagressiviteit:** `aggressive`');
      expect(mdTekst).toContain('**Denkniveau:** `basis`');
      expect(mdTekst).toContain('150 ms');
    } finally {
      logSpy.mockRestore();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }, 20_000);
});
