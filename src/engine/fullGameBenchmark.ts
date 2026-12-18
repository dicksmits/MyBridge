/**
 * Sessie 318 — Geautomatiseerde 4-Bots + DDS Full-Game Benchmark Runner
 *
 * Pure engine-module (zonder Node fs-afhankelijkheden) die een set PBN-spellen
 * volledig laat bieden en spelen door 4 AI-robots (`RobotSpeler` + `GameTable`),
 * elke uitkomst vergelijkt met de Double Dummy Solver (DDS) en par-score,
 * en afspel-/tegenspelfouten per slag, biedstatistieken, Top 10 uitschieters
 * en A/B-vergelijkingen (`--compare`) rapporteert.
 */

import {
  ALLE_BASIS_FAMILIES,
  DEFAULT_BIDDING_SYSTEM_ID,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../data/bidding';
import bridgeTvJsonRaw from '../../examples/bridge-tv/bridge-tv.json';
import { Kleur, type Deal, type Kaart, type Speler } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import type { BodKleur, FinalContract } from '../types/bidding';
import type { Denominatie, DoubleDummyResultaat } from '../types/double-dummy';
import {
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefJsonSysteem,
  setPaarBiedSystemen,
} from './biddingEngine';
import {
  resolveBiedTekst,
  type BiedSysteem,
  type UitkomenEnSignalerenConfig,
} from './biddingSchema';
import { isFamilieActiefVoorSysteem } from './jsonBiddingEngine';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from './systemCardHelpers';
import { normaliseerBenchmarkContract } from './biddingBenchmark';
import {
  converteerPbnDealNaarSpelState,
  parsePBN,
} from './pbn';
import { GameTable, type SlagVoltooid } from './table/gameTable';
import { RobotSpeler } from './players/robotPlayer';
import type { DdsStrategieOpties } from './ai/ddsStrategy';
import {
  DEFAULT_ROBOT_BIED_AGRESSIVITEIT,
  getActieveRobotBiedAgressiviteit,
  isGeldigeRobotBiedAgressiviteit,
  setActieveRobotBiedAgressiviteit,
  type RobotBiedAgressiviteit,
} from './ai/robotGedrag';
import {
  DEFAULT_ROBOT_REKENBUDGET,
  ROBOT_REKENBUDGET_CONFIGS,
  getActiefRobotRekenBudgetProfiel,
  isGeldigRobotRekenBudgetProfiel,
  losEffectiefPimcBudgetOp,
  setActiefRobotRekenBudgetProfiel,
  type RobotRekenBudgetProfiel,
} from './ai/robotRekenBudget';
import {
  DEFAULT_ROOD_0910_HEURISTIEKEN,
  getActieveRood0910Heuristieken,
  setActieveRood0910Heuristieken,
} from './ai/rood0910Heuristieken';
import {
  berekenDoubleDummySlagen,
  converteerDealNaarPbn,
} from './double-dummy';
import {
  berekenViaDdsWorkerAsync,
  getCachedDdsMatrix,
  setCachedDdsMatrix,
} from './wasm/ddsLoader';
import { bepaalOptimaalContract } from './ddsOptimalContract';
import { berekenAnalyseDdsSlagenStatus } from './ddsCardEvaluation';
import { berekenExactePartieleDds } from './exactPartialDds';
import { calculateScore } from './scoring';
import { impVerschil } from './tournament';

export type BenchmarkThinkingNiveau = 'basis' | 'standaard' | 'diep';

export const DEFAULT_BENCHMARK_THINKING: BenchmarkThinkingNiveau = 'standaard';

export const BENCHMARK_THINKING_NAAR_REKENBUDGET: Readonly<
  Record<BenchmarkThinkingNiveau, RobotRekenBudgetProfiel>
> = {
  basis: 'vlot',
  standaard: 'wedstrijd',
  diep: 'doordacht',
};

export const REKENBUDGET_NAAR_BENCHMARK_THINKING: Readonly<
  Record<RobotRekenBudgetProfiel, BenchmarkThinkingNiveau>
> = {
  vlot: 'basis',
  wedstrijd: 'standaard',
  doordacht: 'diep',
};

export interface FullBenchmarkRobotInstellingen {
  aggressiveness: RobotBiedAgressiviteit;
  thinking: BenchmarkThinkingNiveau;
  rekenBudgetProfiel: RobotRekenBudgetProfiel;
  pimcHoofdWerelden: number;
  pimcHoofdMaxTijdMs: number;
  pimcTactischWerelden: number;
  pimcTactischMaxTijdMs: number;
  pimcBudgetOverrideMs: number | null;
  rood0910Heuristieken?: boolean;
}

export interface BenchmarkCliOpties {
  file: string;
  system?: string;
  limit?: number;
  board?: number;
  aggressiveness: RobotBiedAgressiviteit;
  thinking: BenchmarkThinkingNiveau;
  pimcBudgetMs?: number;
  roodHeuristics: boolean;
  jsonOut?: string;
  mdOut?: string;
  compare?: string;
  gebruikWasmDds: boolean;
  help: boolean;
}

export interface FullBenchmarkSysteemInfo {
  systeem: BiedSysteem;
  systeemId: string;
  systeemNaam: string;
  isIngebouwd: boolean;
  actieveConventies: string[];
  uitkomenSamenvatting: string;
}

export interface FullBenchmarkSysteemSamenvatting {
  systeemId: string;
  systeemNaam: string;
  isIngebouwd: boolean;
  actieveConventies: string[];
  uitkomenSamenvatting: string;
}

export interface PbnReferentieResultaat {
  contractTekst: string;
  contractNorm: string;
  declarer: Speler | null;
  slagen: number | null;
}

export interface FullBenchmarkSpel {
  boardNumber: number;
  event?: string;
  dealer: Speler;
  vulnerability: Vulnerability;
  deal: Deal;
  pbnDeal: string;
  referentie?: PbnReferentieResultaat;
}

export interface SlagPotentieelStap {
  slagNummer: number;
  potentieelVoor: number;
  potentieelNa: number;
  delta: number;
  type: 'optimaal' | 'afspel_fout' | 'tegenspel_fout';
}

export type ContractCategorie = 'deelscore' | 'manche' | 'slem';

export interface FullBenchmarkBordResultaat {
  boardNumber: number;
  event?: string;
  dealer: Speler;
  vulnerability: Vulnerability;
  pbnDeal: string;
  biedverloop: string[];
  isRondgepast: boolean;
  contractTekst: string;
  contractNorm: string;
  contractCategorie: ContractCategorie | null;
  isTroefContract: boolean | null;
  leider: Speler | null;
  behaaldeSlagen: number;
  ddsSlagenGespeeldContract: number;
  slagVerschilLeiderVsDds: number;
  werkelijkeScoreNs: number;
  ddsScoreGespeeldContractNs: number;
  parScoreNs: number;
  parContractTekst: string;
  biedImpTovPar: number;
  totaalImpTovPar: number;
  gemisteManche: boolean;
  gemistSlem: boolean;
  overbodenContract: boolean;
  gemisteHogeKleurFit: boolean;
  afspelFouten: number;
  afspelSlagVerlies: number;
  tegenspelFouten: number;
  tegenspelSlagVerlies: number;
  grootsteSlagFout: SlagPotentieelStap | null;
  slagVerloopPotentieel: SlagPotentieelStap[];
  referentie?: PbnReferentieResultaat;
  referentieMatchContract: boolean | null;
  ddsBron: 'wasm-direct' | 'cache' | 'ts-fallback';
}

export interface BiedBenchmarkStatistieken {
  totaalSpellen: number;
  rondgepast: number;
  gemisteManches: number;
  gemisteSlems: number;
  overbodenContracten: number;
  gemisteHogeKleurFits: number;
  gemiddeldBiedImpTovPar: number;
  gemiddeldAbsBiedImpTovPar: number;
  gemiddeldTotaalImpTovPar: number;
  gemiddeldAbsTotaalImpTovPar: number;
  referentieSpellen: number;
  referentieExactMatch: number;
}

export interface CategorieKaartspelStatistiek {
  aantal: number;
  gemiddeldSlagVerschil: number;
}

export interface KaartspelBenchmarkStatistieken {
  gespeeldeSpellen: number;
  gemiddeldSlagVerschilLeiderVsDds: number;
  gemiddeldAbsSlagVerschil: number;
  aantalTroefContracten: number;
  gemiddeldSlagVerschilTroef: number;
  aantalSaContracten: number;
  gemiddeldSlagVerschilSa: number;
  perCategorie: Record<ContractCategorie, CategorieKaartspelStatistiek>;
  totaalAfspelFouten: number;
  totaalAfspelSlagVerlies: number;
  totaalTegenspelFouten: number;
  totaalTegenspelSlagVerlies: number;
}

export interface TopUitschieterItem {
  rang: number;
  boardNumber: number;
  pbnDeal: string;
  contractTekst: string;
  leider: Speler | null;
  referentieContractTekst: string | null;
  behaaldeSlagen: number;
  ddsSlagenGespeeldContract: number;
  parContractTekst: string;
  biedImpTovPar: number;
  totaalImpTovPar: number;
  grootsteFoutSlag: number | null;
  grootsteFoutDelta: number;
  grootsteFoutType: 'optimaal' | 'afspel_fout' | 'tegenspel_fout' | null;
}

export interface FullGameBenchmarkRapport {
  versie: 1;
  gegenereerdOp: string;
  bronBestand: string;
  ddsBackendSamenvatting: string;
  doorlooptijdMs: number;
  totaalSpellen: number;
  systeem: FullBenchmarkSysteemSamenvatting;
  robotInstellingen: FullBenchmarkRobotInstellingen;
  biedStatistieken: BiedBenchmarkStatistieken;
  kaartspelStatistieken: KaartspelBenchmarkStatistieken;
  topUitschieters: TopUitschieterItem[];
  resultaten: FullBenchmarkBordResultaat[];
}

export interface BordVergelijkingDelta {
  boardNumber: number;
  vorigContract: string;
  huidigContract: string;
  vorigTotaalImpTovPar: number;
  huidigTotaalImpTovPar: number;
  deltaAbsImp: number;
}

export interface FullGameBenchmarkVergelijking {
  vorigSysteemId: string;
  huidigSysteemId: string;
  vorigGegenereerdOp: string;
  huidigGegenereerdOp: string;
  vorigRobotInstellingen?: FullBenchmarkRobotInstellingen;
  huidigRobotInstellingen?: FullBenchmarkRobotInstellingen;
  vergelekenBorden: number;
  deltaGemiddeldAbsImpTovPar: number;
  deltaGemiddeldAbsBiedImpTovPar: number;
  deltaGemisteManches: number;
  deltaGemisteSlems: number;
  deltaOverbodenContracten: number;
  deltaGemisteHogeKleurFits: number;
  deltaGemiddeldSlagVerschil: number;
  deltaAfspelFouten: number;
  deltaTegenspelFouten: number;
  verbeterdeBorden: BordVergelijkingDelta[];
  verslechterdeBorden: BordVergelijkingDelta[];
}

export interface FullBenchmarkOpties {
  systeem?: string | BiedSysteem;
  bronBestand?: string;
  gebruikWasmDds?: boolean;
  aggressiveness?: RobotBiedAgressiviteit;
  thinking?: BenchmarkThinkingNiveau | RobotRekenBudgetProfiel;
  pimcBudgetMs?: number;
  rood0910Heuristieken?: boolean;
  onVoortgang?: (
    index: number,
    totaal: number,
    resultaat: FullBenchmarkBordResultaat
  ) => void;
}

const BODKLEUR_NAAR_DENOM: Readonly<Record<BodKleur, Denominatie>> = {
  spades: Kleur.Schoppen,
  hearts: Kleur.Harten,
  diamonds: Kleur.Ruiten,
  clubs: Kleur.Klaveren,
  notrump: 'sans_atout',
};

const BODKLEUR_NAAR_SYMBOOL: Readonly<Record<BodKleur, string>> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  notrump: 'SA',
};

const BODKLEUR_NAAR_PBN: Readonly<Record<BodKleur, string>> = {
  spades: 'S',
  hearts: 'H',
  diamonds: 'D',
  clubs: 'C',
  notrump: 'NT',
};

const SPELER_NAAR_KORT_NL: Readonly<Record<Speler, string>> = {
  north: 'N',
  east: 'O',
  south: 'Z',
  west: 'W',
};

const PBN_DIR_NAAR_SPELER: Readonly<Record<string, Speler>> = {
  N: 'north',
  E: 'east',
  S: 'south',
  W: 'west',
};

const PARTNER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

function rondAf(waarde: number, decimalen = 2): number {
  const factor = 10 ** decimalen;
  const r = Math.round((waarde + Number.EPSILON) * factor) / factor;
  return r === 0 ? 0 : r;
}

function gemiddelde(waarden: readonly number[]): number {
  if (waarden.length === 0) return 0;
  const som = waarden.reduce((acc, v) => acc + v, 0);
  return rondAf(som / waarden.length, 2);
}

function formatteerUitkomenSamenvatting(cfg: UitkomenEnSignalerenConfig): string {
  const kleurLead = cfg.uitkomstTegenKleur || 'Standaard';
  const saLead = cfg.uitkomstTegenSA || 'Standaard';
  const aanloop = cfg.aanloopSignaal || 'Standaard';
  const tellen = cfg.tellenSignaal || 'Standaard';
  return `Kleur: ${kleurLead} · SA: ${saLead} · Aanloop: ${aanloop} · Tellen: ${tellen}`;
}

function verzamelActieveConventies(systeem: BiedSysteem): string[] {
  const namen: string[] = [];
  for (const fam of ALLE_BASIS_FAMILIES) {
    if (isFamilieActiefVoorSysteem(systeem, fam.id, ALLE_BASIS_FAMILIES)) {
      namen.push(resolveBiedTekst(fam.naam, 'nl'));
    }
  }
  if (systeem.customFamilies && systeem.customFamilies.length > 0) {
    const alleFamilies = [...ALLE_BASIS_FAMILIES, ...systeem.customFamilies];
    for (const cf of systeem.customFamilies) {
      if (isFamilieActiefVoorSysteem(systeem, cf.id, alleFamilies)) {
        namen.push(resolveBiedTekst(cf.naam, 'nl'));
      }
    }
  }
  return namen;
}

/**
 * Lost een systeem-ID, leesbare alias of direct BiedSysteem-object op voor de benchmark-runner.
 * Zonder expliciet systeem wordt altijd de gedeelde centrale default (`DEFAULT_BIDDING_SYSTEM_ID`,
 * NBB Standaard Hoog voor clubspelers) gebruikt.
 */
export function resolveFullBenchmarkSysteem(
  systeemOfId?: string | BiedSysteem
): FullBenchmarkSysteemInfo {
  const bouwInfo = (systeem: BiedSysteem, isIngebouwd: boolean): FullBenchmarkSysteemInfo => {
    const leads = bepaalStandaardUitkomenEnSignaleren(systeem);
    return {
      systeem,
      systeemId: systeem.id,
      systeemNaam: resolveBiedTekst(systeem.naamI18n ?? systeem.naam, 'nl'),
      isIngebouwd,
      actieveConventies: verzamelActieveConventies(systeem),
      uitkomenSamenvatting: formatteerUitkomenSamenvatting(leads),
    };
  };

  if (typeof systeemOfId === 'object' && systeemOfId !== null) {
    const isIngebouwd = INGEBOUWDE_JSON_SYSTEMEN.some((s) => s.id === systeemOfId.id);
    return bouwInfo(systeemOfId, isIngebouwd);
  }

  const raw = (systeemOfId ?? '').trim();
  const norm = raw.toLowerCase();

  if (
    !norm ||
    norm === 'default' ||
    norm === DEFAULT_BIDDING_SYSTEM_ID ||
    norm === 'nbb standaard hoog' ||
    norm === 'nbb-standaard-hoog' ||
    norm === 'nbb standaard hoog voor clubspelers' ||
    norm === 'standaard hoog'
  ) {
    const defaultSys =
      INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === DEFAULT_BIDDING_SYSTEM_ID) ??
      INGEBOUWDE_JSON_SYSTEMEN[0];
    return bouwInfo(defaultSys, true);
  }

  const aliasMap: Record<string, string> = {
    '5-kaart hoog': 'standaard-vijfkaart-hoog',
    'vijfkaart hoog': 'standaard-vijfkaart-hoog',
    'standaard vijfkaart hoog': 'standaard-vijfkaart-hoog',
    'biedermeijer groen': 'nbb-biedermeijer-groen',
    groen: 'nbb-biedermeijer-groen',
    'biedermeijer blauw': 'nbb-biedermeijer-blauw',
    blauw: 'nbb-biedermeijer-blauw',
    acol: 'acol-standaard',
    'acol standaard': 'acol-standaard',
  };

  const doelId = aliasMap[norm] ?? norm;
  const ingebouwd = INGEBOUWDE_JSON_SYSTEMEN.find(
    (s) =>
      s.id.toLowerCase() === doelId ||
      s.naam.toLowerCase() === norm ||
      resolveBiedTekst(s.naamI18n ?? s.naam, 'nl').toLowerCase() === norm
  );
  if (ingebouwd) {
    return bouwInfo(ingebouwd, true);
  }

  if (
    norm === '2/1' ||
    norm === '5-kaart hoog / 2/1' ||
    norm === '5-kaart hoog (2/1)' ||
    norm === 'vijfkaart-hoog-2over1' ||
    norm === 'bridge-tv-v1-12'
  ) {
    const btv = bridgeTvJsonRaw as unknown as BiedSysteem;
    return bouwInfo(btv, false);
  }

  throw new Error(
    `Onbekend biedsysteem "${raw}". Beschikbare profielen: ${INGEBOUWDE_JSON_SYSTEMEN.map((s) => s.id).join(', ')}, 2/1, of een pad naar een geldig JSON-systeembestand.`
  );
}

export function parseBenchmarkAggressiveness(raw: string): RobotBiedAgressiviteit {
  const norm = raw.trim().toLowerCase();
  if (isGeldigeRobotBiedAgressiviteit(norm)) {
    return norm;
  }
  throw new Error(
    `Ongeldige waarde voor --aggressiveness: "${raw}" (verwacht: defensive | normal | aggressive).`
  );
}

export function parseBenchmarkThinking(raw: string): BenchmarkThinkingNiveau {
  const norm = raw.trim().toLowerCase();
  if (norm === 'basis' || norm === 'standaard' || norm === 'diep') {
    return norm;
  }
  if (isGeldigRobotRekenBudgetProfiel(norm)) {
    return REKENBUDGET_NAAR_BENCHMARK_THINKING[norm];
  }
  throw new Error(
    `Ongeldige waarde voor --thinking: "${raw}" (verwacht: basis | standaard | diep).`
  );
}

export function parseBenchmarkPimcBudgetMs(raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(
      `Ongeldige waarde voor --pimc-budget: "${raw}" (verwacht positief aantal milliseconden, bijv. 120).`
    );
  }
  const num = parseInt(trimmed, 10);
  if (Number.isNaN(num) || num <= 0) {
    throw new Error(
      `Ongeldige waarde voor --pimc-budget: "${raw}" (verwacht positief aantal milliseconden, bijv. 120).`
    );
  }
  return num;
}

function parseBenchmarkRoodHeuristics(raw: string): boolean {
  const norm = raw.trim().toLowerCase();
  if (norm === 'on' || norm === 'true' || norm === 'aan' || norm === '1') {
    return true;
  }
  if (norm === 'off' || norm === 'false' || norm === 'uit' || norm === '0') {
    return false;
  }
  throw new Error(
    `Ongeldige waarde voor --rood-heuristics: "${raw}" (verwacht: on | off).`
  );
}

/**
 * Koppelt CLI- en API-opties (`aggressiveness`, `thinking`, `pimcBudgetMs`, `rood0910Heuristieken`) exact aan de
 * 3-staps robot-sliderdefinitie (`robotGedrag.ts` & `robotRekenBudget.ts`).
 */
export function resolveBenchmarkRobotInstellingen(opties?: {
  aggressiveness?: RobotBiedAgressiviteit;
  thinking?: BenchmarkThinkingNiveau | RobotRekenBudgetProfiel;
  pimcBudgetMs?: number;
  rood0910Heuristieken?: boolean;
}): FullBenchmarkRobotInstellingen {
  const aggressiveness: RobotBiedAgressiviteit =
    opties?.aggressiveness !== undefined
      ? parseBenchmarkAggressiveness(opties.aggressiveness)
      : DEFAULT_ROBOT_BIED_AGRESSIVITEIT;

  const thinking: BenchmarkThinkingNiveau =
    opties?.thinking !== undefined
      ? parseBenchmarkThinking(opties.thinking)
      : REKENBUDGET_NAAR_BENCHMARK_THINKING[DEFAULT_ROBOT_REKENBUDGET];

  const rekenBudgetProfiel: RobotRekenBudgetProfiel =
    BENCHMARK_THINKING_NAAR_REKENBUDGET[thinking];
  const profielCfg = ROBOT_REKENBUDGET_CONFIGS[rekenBudgetProfiel];
  const roodOptie =
    opties?.rood0910Heuristieken !== undefined
      ? { rood0910Heuristieken: opties.rood0910Heuristieken }
      : {};

  if (opties?.pimcBudgetMs !== undefined) {
    if (
      typeof opties.pimcBudgetMs !== 'number' ||
      !Number.isFinite(opties.pimcBudgetMs) ||
      opties.pimcBudgetMs <= 0
    ) {
      throw new Error(
        `Ongeldige waarde voor --pimc-budget: "${String(opties.pimcBudgetMs)}" (verwacht positief aantal milliseconden, bijv. 120).`
      );
    }
    const effHoofd = losEffectiefPimcBudgetOp(
      'hoofd',
      { profiel: rekenBudgetProfiel, maxTijdMs: opties.pimcBudgetMs },
      { isTestEnv: false }
    );
    const effTactisch = losEffectiefPimcBudgetOp(
      'tactisch',
      { profiel: rekenBudgetProfiel, maxTijdMs: opties.pimcBudgetMs },
      { isTestEnv: false }
    );
    return {
      aggressiveness,
      thinking,
      rekenBudgetProfiel,
      pimcHoofdWerelden: effHoofd.aantalWerelden,
      pimcHoofdMaxTijdMs: effHoofd.maxTijdMs,
      pimcTactischWerelden: effTactisch.aantalWerelden,
      pimcTactischMaxTijdMs: effTactisch.maxTijdMs,
      pimcBudgetOverrideMs: effHoofd.maxTijdMs,
      ...roodOptie,
    };
  }

  return {
    aggressiveness,
    thinking,
    rekenBudgetProfiel,
    pimcHoofdWerelden: profielCfg.hoofdWerelden,
    pimcHoofdMaxTijdMs: profielCfg.hoofdMaxTijdMs,
    pimcTactischWerelden: profielCfg.tactischWerelden,
    pimcTactischMaxTijdMs: profielCfg.tactischMaxTijdMs,
    pimcBudgetOverrideMs: null,
    ...roodOptie,
  };
}

/**
 * Parset CLI-argumenten voor `npm run benchmark -- ...`.
 */
export function parseBenchmarkCliArgs(
  argv: readonly string[]
): BenchmarkCliOpties {
  const opties: BenchmarkCliOpties = {
    file: 'benchmarks/referentieset.pbn',
    aggressiveness: DEFAULT_ROBOT_BIED_AGRESSIVITEIT,
    thinking: DEFAULT_BENCHMARK_THINKING,
    roodHeuristics: DEFAULT_ROOD_0910_HEURISTIEKEN,
    gebruikWasmDds: true,
    help: false,
  };

  const leesWaarde = (flag: string, i: number, inlineVal?: string): { val: string; nextIdx: number } => {
    if (inlineVal !== undefined) {
      return { val: inlineVal, nextIdx: i };
    }
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      throw new Error(`Optie ${flag} vereist een waarde.`);
    }
    return { val: next, nextIdx: i + 1 };
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      opties.help = true;
      continue;
    }
    if (token === '--no-wasm') {
      opties.gebruikWasmDds = false;
      continue;
    }
    if (token === '--no-rood-heuristics') {
      opties.roodHeuristics = false;
      continue;
    }

    const eqIdx = token.indexOf('=');
    const flag = eqIdx >= 0 ? token.slice(0, eqIdx) : token;
    const inlineVal = eqIdx >= 0 ? token.slice(eqIdx + 1) : undefined;

    if (flag === '--file' || flag === '-f') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.file = val;
      i = nextIdx;
    } else if (flag === '--system' || flag === '-s') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.system = val;
      i = nextIdx;
    } else if (flag === '--limit' || flag === '-l') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      const num = parseInt(val, 10);
      if (Number.isNaN(num) || num <= 0) {
        throw new Error(`Ongeldige waarde voor --limit: "${val}" (verwacht positief geheel getal).`);
      }
      opties.limit = num;
      i = nextIdx;
    } else if (flag === '--board' || flag === '-b') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      const num = parseInt(val, 10);
      if (Number.isNaN(num) || num <= 0) {
        throw new Error(`Ongeldige waarde voor --board: "${val}" (verwacht positief bordnummer).`);
      }
      opties.board = num;
      i = nextIdx;
    } else if (flag === '--aggressiveness') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.aggressiveness = parseBenchmarkAggressiveness(val);
      i = nextIdx;
    } else if (flag === '--thinking') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.thinking = parseBenchmarkThinking(val);
      i = nextIdx;
    } else if (flag === '--pimc-budget') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.pimcBudgetMs = parseBenchmarkPimcBudgetMs(val);
      i = nextIdx;
    } else if (flag === '--rood-heuristics') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.roodHeuristics = parseBenchmarkRoodHeuristics(val);
      i = nextIdx;
    } else if (flag === '--json-out') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.jsonOut = val;
      i = nextIdx;
    } else if (flag === '--md-out') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.mdOut = val;
      i = nextIdx;
    } else if (flag === '--compare') {
      const { val, nextIdx } = leesWaarde(flag, i, inlineVal);
      opties.compare = val;
      i = nextIdx;
    }
  }

  return opties;
}

/**
 * Leest één of meerdere spellen uit PBN-tekst in voor de 4-bots + DDS benchmark-runner.
 */
export function laadPbnBenchmarkSpellen(
  pbnTekst: string,
  opties?: { limit?: number; board?: number }
): FullBenchmarkSpel[] {
  const pbnDeals = parsePBN(pbnTekst);
  const spellen: FullBenchmarkSpel[] = [];

  for (let idx = 0; idx < pbnDeals.length; idx++) {
    const pbnDeal = pbnDeals[idx];
    if (
      !pbnDeal.hands.north &&
      !pbnDeal.hands.east &&
      !pbnDeal.hands.south &&
      !pbnDeal.hands.west
    ) {
      continue;
    }

    const state = converteerPbnDealNaarSpelState(pbnDeal);
    const { deal } = state;
    if (
      deal.north.length !== 13 ||
      deal.east.length !== 13 ||
      deal.south.length !== 13 ||
      deal.west.length !== 13
    ) {
      continue;
    }

    const boardNumber = state.board ?? idx + 1;
    if (opties?.board !== undefined && boardNumber !== opties.board) {
      continue;
    }

    const dealer = PBN_DIR_NAAR_SPELER[state.dealer ?? 'N'] ?? 'north';
    const vulnerability: Vulnerability = state.vulnerable ?? 'None';

    let referentie: PbnReferentieResultaat | undefined;
    if (state.contract && state.contract.trim() !== '' && state.contract.trim() !== '-') {
      const contractNorm = normaliseerBenchmarkContract(state.contract);
      const parsedResult =
        state.result !== undefined && state.result.trim() !== ''
          ? parseInt(state.result.trim(), 10)
          : NaN;
      referentie = {
        contractTekst: state.contract.trim(),
        contractNorm,
        declarer: state.declarer ? (PBN_DIR_NAAR_SPELER[state.declarer] ?? null) : null,
        slagen: Number.isNaN(parsedResult) ? null : parsedResult,
      };
    }

    spellen.push({
      boardNumber,
      event: state.event,
      dealer,
      vulnerability,
      deal,
      pbnDeal: converteerDealNaarPbn(deal),
      referentie,
    });

    if (opties?.limit !== undefined && spellen.length >= opties.limit) {
      break;
    }
  }

  return spellen;
}

function isContractManche(level: number, suit: BodKleur): boolean {
  if (suit === 'notrump') return level >= 3;
  if (suit === 'spades' || suit === 'hearts') return level >= 4;
  return level >= 5;
}

function bepaalContractCategorie(contract: FinalContract): ContractCategorie {
  if (contract.level >= 6) return 'slem';
  if (isContractManche(contract.level, contract.suit)) return 'manche';
  return 'deelscore';
}

function kanPartijMancheMaken(
  dd: DoubleDummyResultaat,
  partij: 'NS' | 'EW'
): boolean {
  const spelers: readonly Speler[] =
    partij === 'NS' ? ['north', 'south'] : ['east', 'west'];
  for (const sp of spelers) {
    const rij = dd.slagen[sp];
    if (
      rij.sans_atout >= 9 ||
      rij[Kleur.Schoppen] >= 10 ||
      rij[Kleur.Harten] >= 10 ||
      rij[Kleur.Ruiten] >= 11 ||
      rij[Kleur.Klaveren] >= 11
    ) {
      return true;
    }
  }
  return false;
}

function kanPartijSlemMaken(
  dd: DoubleDummyResultaat,
  partij: 'NS' | 'EW'
): boolean {
  const spelers: readonly Speler[] =
    partij === 'NS' ? ['north', 'south'] : ['east', 'west'];
  for (const sp of spelers) {
    const rij = dd.slagen[sp];
    if (
      rij.sans_atout >= 12 ||
      rij[Kleur.Schoppen] >= 12 ||
      rij[Kleur.Harten] >= 12 ||
      rij[Kleur.Ruiten] >= 12 ||
      rij[Kleur.Klaveren] >= 12
    ) {
      return true;
    }
  }
  return false;
}

function telKleurInPartij(deal: Deal, leider: Speler, kleur: Kleur): number {
  const partner = PARTNER_MAP[leider];
  return (
    deal[leider].filter((k) => k.kleur === kleur).length +
    deal[partner].filter((k) => k.kleur === kleur).length
  );
}

function formatteerContractTekst(contract: FinalContract | null): string {
  if (!contract) return 'Pass';
  const sym = BODKLEUR_NAAR_SYMBOOL[contract.suit];
  const dbl = contract.isRedouble ? 'XX' : contract.isDouble ? 'X' : '';
  return `${contract.level}${sym}${dbl}`;
}

function formatteerContractNorm(contract: FinalContract | null): string {
  if (!contract) return 'PASS';
  const pbn = BODKLEUR_NAAR_PBN[contract.suit];
  const dbl = contract.isRedouble ? 'XX' : contract.isDouble ? 'X' : '';
  return `${contract.level}${pbn}${dbl}`;
}

function formatteerBiedCallNaarPbn(call: GameTable['biedverloop'][number]): string {
  if (call.callType === 'pass') return 'Pass';
  if (call.callType === 'double') return 'X';
  if (call.callType === 'redouble') return 'XX';
  if (call.bod) {
    return `${call.bod.niveau}${BODKLEUR_NAAR_PBN[call.bod.kleur]}`;
  }
  return 'Pass';
}

function isZelfdeKaart(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && a.rang === b.rang;
}

export function analyseerSlagPotentieel(
  deal: Deal,
  contract: FinalContract,
  slagen: readonly SlagVoltooid[],
  ddsInitieleSlagen: number
): {
  stappen: SlagPotentieelStap[];
  afspelFouten: number;
  afspelSlagVerlies: number;
  tegenspelFouten: number;
  tegenspelSlagVerlies: number;
  grootsteSlagFout: SlagPotentieelStap | null;
} {
  const troefDenom = BODKLEUR_NAAR_DENOM[contract.suit];
  const leiderIsNs =
    contract.declarer === 'north' || contract.declarer === 'south';

  const resterendeHanden: Deal = {
    north: [...deal.north],
    east: [...deal.east],
    south: [...deal.south],
    west: [...deal.west],
  };

  interface BevrorenSlagSnapshot {
    stapIndex: number;
    handen: Deal;
    winnaar: Speler;
    reedsBehaaldLeider: number;
    resterendeSlagen: number;
  }

  const bevrorenSnapshots: BevrorenSlagSnapshot[] = [];
  const stappen: SlagPotentieelStap[] = [];
  let vorigPotentieel = ddsInitieleSlagen;
  let reedsBehaaldLeider = 0;
  let reedsBehaaldVerdediging = 0;

  for (let i = 0; i < slagen.length; i++) {
    const slag = slagen[i];
    const slagNummer = i + 1;
    const gespeeldeKaarten =
      slag.kaarten && slag.kaarten.length > 0
        ? slag.kaarten
        : (['north', 'east', 'south', 'west'] as const)
            .filter((sp) => slag.bieders[sp] !== null)
            .map((sp) => ({ speler: sp, kaart: slag.bieders[sp]! }));

    for (const item of gespeeldeKaarten) {
      resterendeHanden[item.speler] = resterendeHanden[item.speler].filter(
        (k) => !isZelfdeKaart(k, item.kaart)
      );
    }

    const winnaarIsNs = slag.winnaar === 'north' || slag.winnaar === 'south';
    if (winnaarIsNs === leiderIsNs) {
      reedsBehaaldLeider += 1;
    } else {
      reedsBehaaldVerdediging += 1;
    }

    let nieuwPotentieel: number;
    const resterendeSlagen = Math.max(0, 13 - slagNummer);
    let exactOpgelostInDezeStap = false;
    if (resterendeSlagen === 0) {
      nieuwPotentieel = reedsBehaaldLeider;
      exactOpgelostInDezeStap = true;
    } else if (resterendeSlagen <= 7) {
      // Sessie 338: Eén directe pass op Slag 6 (150k nodes, zonder dubbele 350k-herhaling);
      // lukt deze niet, dan wordt Slag 6 pas opgelost als een latere slag daadwerkelijk een delta toont.
      const exactRes = berekenExactePartieleDds({
        deal: resterendeHanden,
        troef: troefDenom,
        aanZet: slag.winnaar,
        huidigeSlag: [],
        maxNodes: resterendeSlagen <= 6 ? 80_000 : 280_000,
      });
      if (exactRes !== null) {
        const nogTeGaan = leiderIsNs ? exactRes.nsSlagen : exactRes.ewSlagen;
        nieuwPotentieel = reedsBehaaldLeider + nogTeGaan;
        exactOpgelostInDezeStap = true;
      } else {
        if (resterendeSlagen === 7) {
          bevrorenSnapshots.push({
            stapIndex: i,
            handen: {
              north: [...resterendeHanden.north],
              east: [...resterendeHanden.east],
              south: [...resterendeHanden.south],
              west: [...resterendeHanden.west],
            },
            winnaar: slag.winnaar,
            reedsBehaaldLeider,
            resterendeSlagen,
          });
        }
        nieuwPotentieel = Math.max(
          reedsBehaaldLeider,
          Math.min(reedsBehaaldLeider + resterendeSlagen, vorigPotentieel)
        );
      }
    } else if (
      resterendeSlagen >= 10 &&
      getCachedDdsMatrix(converteerDealNaarPbn(deal)) !== undefined
    ) {
      const status = berekenAnalyseDdsSlagenStatus({
        actieveDeal: deal,
        displayDeal: resterendeHanden,
        troef: troefDenom,
        declarer: contract.declarer,
        contractLevel: contract.level,
        reedsBehaaldLeider,
        reedsBehaaldVerdediging,
        currentTrickCards: [],
        spelerAanZet: slag.winnaar,
      });
      nieuwPotentieel = status.totaalVerwachtLeider;
    } else if (resterendeSlagen >= 10) {
      nieuwPotentieel = Math.max(
        reedsBehaaldLeider,
        Math.min(reedsBehaaldLeider + resterendeSlagen, vorigPotentieel)
      );
    } else {
      // Slag 4 en 5 (9 en 8 resterende slagen): bewaar huidige potentieel begrensd binnen [reedsBehaald, reedsBehaald + rest]
      // én maak een snapshot zodat we bij een non-zero delta op Slag 6 exact kunnen terugrekenen welke slag de fout veroorzaakte.
      bevrorenSnapshots.push({
        stapIndex: i,
        handen: {
          north: [...resterendeHanden.north],
          east: [...resterendeHanden.east],
          south: [...resterendeHanden.south],
          west: [...resterendeHanden.west],
        },
        winnaar: slag.winnaar,
        reedsBehaaldLeider,
        resterendeSlagen,
      });
      nieuwPotentieel = Math.max(
        reedsBehaaldLeider,
        Math.min(reedsBehaaldLeider + resterendeSlagen, vorigPotentieel)
      );
    }

    // Sessie 335–338: Zodra Slag 6 (of de eerstvolgende opgeloste slag) een delta != 0 toont t.o.v. bevroren
    // Slag 4–6 snapshots, los deze achterwaarts (Slag 6 -> 5 -> 4) in één pass per slag op met een strikt
    // bord-nodeplafond en directe early-exit bij ongewijzigd potentieel of overschrijding.
    if (
      exactOpgelostInDezeStap &&
      resterendeSlagen <= 7 &&
      nieuwPotentieel !== vorigPotentieel &&
      bevrorenSnapshots.length > 0
    ) {
      const priorPotentieel =
        bevrorenSnapshots[0].stapIndex > 0
          ? stappen[bevrorenSnapshots[0].stapIndex - 1].potentieelNa
          : ddsInitieleSlagen;
      const opgelostePotentielen: Array<number | null> = new Array(
        bevrorenSnapshots.length
      ).fill(null);

      const maxBordSnapshotNodes = 2_100_000;
      let verbruikteBordSnapshotNodes = 0;

      for (let sIdx = bevrorenSnapshots.length - 1; sIdx >= 0; sIdx--) {
        const snap = bevrorenSnapshots[sIdx];
        const enkelPassBudget =
          snap.resterendeSlagen <= 7
            ? 350_000
            : snap.resterendeSlagen <= 8
              ? 400_000
              : 1_700_000;
        const toegestaanBudget = Math.min(
          enkelPassBudget,
          maxBordSnapshotNodes - verbruikteBordSnapshotNodes
        );
        if (toegestaanBudget < 80_000) {
          break;
        }

        const exactSnap = berekenExactePartieleDds({
          deal: snap.handen,
          troef: troefDenom,
          aanZet: snap.winnaar,
          huidigeSlag: [],
          maxNodes: toegestaanBudget,
        });

        if (exactSnap === null) {
          verbruikteBordSnapshotNodes += toegestaanBudget;
          // Zwaardere bovenliggende slag (bijv. Slag 4 na falende Slag 5/6) hoeft niet te worden doorzocht.
          break;
        }

        verbruikteBordSnapshotNodes += exactSnap.nodesBezocht;

        const opgelost =
          snap.reedsBehaaldLeider +
          (leiderIsNs ? exactSnap.nsSlagen : exactSnap.ewSlagen);
        opgelostePotentielen[sIdx] = opgelost;

        if (opgelost === priorPotentieel) {
          // Geen netto verandering vóór deze slag: vul eerdere bevroren slagen direct met priorPotentieel.
          for (let prevIdx = 0; prevIdx < sIdx; prevIdx++) {
            opgelostePotentielen[prevIdx] = priorPotentieel;
          }
          break;
        }
      }

      let lopendPotentieel = priorPotentieel;
      for (let sIdx = 0; sIdx < bevrorenSnapshots.length; sIdx++) {
        const snap = bevrorenSnapshots[sIdx];
        const exactWaarde = opgelostePotentielen[sIdx];
        const opgelostPotentieel =
          exactWaarde !== null
            ? exactWaarde
            : Math.max(
                snap.reedsBehaaldLeider,
                Math.min(
                  snap.reedsBehaaldLeider + snap.resterendeSlagen,
                  lopendPotentieel
                )
              );
        const snapDelta = opgelostPotentieel - lopendPotentieel;
        stappen[snap.stapIndex] = {
          slagNummer: snap.stapIndex + 1,
          potentieelVoor: lopendPotentieel,
          potentieelNa: opgelostPotentieel,
          delta: snapDelta,
          type:
            snapDelta < 0
              ? 'afspel_fout'
              : snapDelta > 0
                ? 'tegenspel_fout'
                : 'optimaal',
        };
        lopendPotentieel = opgelostPotentieel;
      }
      bevrorenSnapshots.length = 0;
      vorigPotentieel = lopendPotentieel;
    } else if (exactOpgelostInDezeStap && resterendeSlagen <= 7) {
      bevrorenSnapshots.length = 0;
    }

    const delta = nieuwPotentieel - vorigPotentieel;
    const type: SlagPotentieelStap['type'] =
      delta < 0 ? 'afspel_fout' : delta > 0 ? 'tegenspel_fout' : 'optimaal';

    stappen.push({
      slagNummer,
      potentieelVoor: vorigPotentieel,
      potentieelNa: nieuwPotentieel,
      delta,
      type,
    });

    vorigPotentieel = nieuwPotentieel;
  }

  let afspelFouten = 0;
  let afspelSlagVerlies = 0;
  let tegenspelFouten = 0;
  let tegenspelSlagVerlies = 0;
  let grootsteSlagFout: SlagPotentieelStap | null = null;

  for (const stap of stappen) {
    if (stap.delta < 0) {
      afspelFouten += 1;
      afspelSlagVerlies += Math.abs(stap.delta);
    } else if (stap.delta > 0) {
      tegenspelFouten += 1;
      tegenspelSlagVerlies += stap.delta;
    }
    if (
      stap.delta !== 0 &&
      (grootsteSlagFout === null ||
        Math.abs(stap.delta) > Math.abs(grootsteSlagFout.delta))
    ) {
      grootsteSlagFout = stap;
    }
  }

  return {
    stappen,
    afspelFouten,
    afspelSlagVerlies,
    tegenspelFouten,
    tegenspelSlagVerlies,
    grootsteSlagFout,
  };
}

/**
 * Voert de volledige 4-bots + DDS benchmark uit op de aangeleverde PBN-spellen.
 */
export async function draaiFullGameBenchmark(
  spellen: readonly FullBenchmarkSpel[],
  opties?: FullBenchmarkOpties
): Promise<FullGameBenchmarkRapport> {
  const startTijd = Date.now();
  const resolved = resolveFullBenchmarkSysteem(opties?.systeem);
  const robotInstellingen = resolveBenchmarkRobotInstellingen({
    aggressiveness: opties?.aggressiveness,
    thinking: opties?.thinking,
    pimcBudgetMs: opties?.pimcBudgetMs,
    rood0910Heuristieken: opties?.rood0910Heuristieken,
  });
  const gebruikWasmDds = opties?.gebruikWasmDds !== false;
  const leads = bepaalStandaardUitkomenEnSignaleren(resolved.systeem);
  const uitkomsten = bepaalStandaardUitkomsten(resolved.systeem);

  const vorigeIdNZ = getActiefSysteemIdNZ();
  const vorigeIdOW = getActiefSysteemIdOW();
  const vorigeAgressiviteit = getActieveRobotBiedAgressiviteit();
  const vorigRekenBudget = getActiefRobotRekenBudgetProfiel();
  const vorigeRood0910 = getActieveRood0910Heuristieken();

  if (!resolved.isIngebouwd) {
    setActiefJsonSysteem(resolved.systeem);
  }
  const effectieveRood0910 =
    robotInstellingen.rood0910Heuristieken ?? DEFAULT_ROOD_0910_HEURISTIEKEN;
  setActieveRobotBiedAgressiviteit(robotInstellingen.aggressiveness);
  setActiefRobotRekenBudgetProfiel(robotInstellingen.rekenBudgetProfiel);
  setActieveRood0910Heuristieken(effectieveRood0910);

  const robotDdsOpties: DdsStrategieOpties = {
    rekenBudgetProfiel: robotInstellingen.rekenBudgetProfiel,
    tactischeOpties: {
      rood0910Heuristieken: effectieveRood0910,
    },
    ...(robotInstellingen.pimcBudgetOverrideMs !== null
      ? { maxTijdMs: robotInstellingen.pimcBudgetOverrideMs }
      : {}),
  };

  const resultaten: FullBenchmarkBordResultaat[] = [];
  const gebruikteDdsBronnen = new Set<string>();

  try {
    for (let i = 0; i < spellen.length; i++) {
      const spel = spellen[i];
      const tafelSpelers: Record<Speler, RobotSpeler> = {
        north: new RobotSpeler('bench-n', 'Bot Noord', 'north', {
          hand: [...spel.deal.north],
          thinkingDelayMs: 0,
          biedAgressiviteit: robotInstellingen.aggressiveness,
          ddsOpties: robotDdsOpties,
          uitkomenEnSignaleren: leads,
          uitkomsten,
          slaBiedTraceOver: true,
          slaDdsTraceVerrijkingOver: true,
        }),
        east: new RobotSpeler('bench-e', 'Bot Oost', 'east', {
          hand: [...spel.deal.east],
          thinkingDelayMs: 0,
          biedAgressiviteit: robotInstellingen.aggressiveness,
          ddsOpties: robotDdsOpties,
          uitkomenEnSignaleren: leads,
          uitkomsten,
          slaBiedTraceOver: true,
          slaDdsTraceVerrijkingOver: true,
        }),
        south: new RobotSpeler('bench-s', 'Bot Zuid', 'south', {
          hand: [...spel.deal.south],
          thinkingDelayMs: 0,
          biedAgressiviteit: robotInstellingen.aggressiveness,
          ddsOpties: robotDdsOpties,
          uitkomenEnSignaleren: leads,
          uitkomsten,
          slaBiedTraceOver: true,
          slaDdsTraceVerrijkingOver: true,
        }),
        west: new RobotSpeler('bench-w', 'Bot West', 'west', {
          hand: [...spel.deal.west],
          thinkingDelayMs: 0,
          biedAgressiviteit: robotInstellingen.aggressiveness,
          ddsOpties: robotDdsOpties,
          uitkomenEnSignaleren: leads,
          uitkomsten,
          slaBiedTraceOver: true,
          slaDdsTraceVerrijkingOver: true,
        }),
      };

      const tafel = new GameTable({
        spelers: tafelSpelers,
        dealer: spel.dealer,
        vulnerability: spel.vulnerability,
        deal: spel.deal,
        ...(resolved.isIngebouwd
          ? {
              systeemIdNZ: resolved.systeemId,
              systeemIdOW: resolved.systeemId,
            }
          : {}),
      });

      const gameRes = await tafel.speelVolledigSpel();
      const biedverloop = tafel.biedverloop.map(formatteerBiedCallNaarPbn);

      // DDS-matrix berekenen (WASM direct in Node indien toegestaan, anders deterministische TS-solver)
      let ddMatrix: DoubleDummyResultaat | null = null;
      let ddsBron: 'wasm-direct' | 'cache' | 'ts-fallback' = 'ts-fallback';
      if (gebruikWasmDds) {
        const wasmRes = await berekenViaDdsWorkerAsync(spel.pbnDeal, {
          allowNodeWasm: true,
        });
        if (wasmRes.matrix) {
          ddMatrix = wasmRes.matrix;
          ddsBron = wasmRes.bron === 'cache' ? 'cache' : 'wasm-direct';
        }
      }
      if (!ddMatrix) {
        ddMatrix = berekenDoubleDummySlagen(spel.deal);
        setCachedDdsMatrix(spel.pbnDeal, ddMatrix);
        ddsBron = 'ts-fallback';
      }
      gebruikteDdsBronnen.add(ddsBron);

      const optimaal = bepaalOptimaalContract(ddMatrix, spel.vulnerability, 'nl');
      const parScoreNs = optimaal.algemeenOptimum.parScoreNs;
      const parContractTekst = optimaal.algemeenOptimum.contractTekst;
      const sterkerePartij: 'NS' | 'EW' | null =
        parScoreNs > 0 ? 'NS' : parScoreNs < 0 ? 'EW' : null;

      const isRondgepast = gameRes.isIngegooid || gameRes.contract === null;
      const contract = isRondgepast ? null : gameRes.contract;
      const contractTekst = formatteerContractTekst(contract);
      const contractNorm = formatteerContractNorm(contract);
      const contractCategorie = contract ? bepaalContractCategorie(contract) : null;
      const isTroefContract = contract ? contract.suit !== 'notrump' : null;
      const leider = contract ? contract.declarer : null;

      let behaaldeSlagen = 0;
      let ddsSlagenGespeeldContract = 0;
      let slagVerschilLeiderVsDds = 0;
      let werkelijkeScoreNs = 0;
      let ddsScoreGespeeldContractNs = 0;
      let overbodenContract = false;
      let gemisteHogeKleurFit = false;
      let afspelFouten = 0;
      let afspelSlagVerlies = 0;
      let tegenspelFouten = 0;
      let tegenspelSlagVerlies = 0;
      let grootsteSlagFout: SlagPotentieelStap | null = null;
      let slagVerloopPotentieel: SlagPotentieelStap[] = [];

      if (contract) {
        const leiderIsNs =
          contract.declarer === 'north' || contract.declarer === 'south';
        behaaldeSlagen = leiderIsNs ? gameRes.slagenNs : gameRes.slagenEw;
        const troefDenom = BODKLEUR_NAAR_DENOM[contract.suit];
        ddsSlagenGespeeldContract = ddMatrix.slagen[contract.declarer][troefDenom];
        slagVerschilLeiderVsDds = behaaldeSlagen - ddsSlagenGespeeldContract;

        werkelijkeScoreNs = gameRes.scoreResultaat?.nsScore ?? 0;
        ddsScoreGespeeldContractNs = calculateScore(
          contract,
          ddsSlagenGespeeldContract,
          spel.vulnerability
        ).nsScore;

        const doelSlagen = contract.level + 6;
        overbodenContract = ddsSlagenGespeeldContract < doelSlagen;

        // Gemiste hoge-kleur fit: 8+ kaart ♠ of ♥ bij de spelende partij, maar eindcontract in SA of lage kleur
        if (
          contract.suit === 'notrump' ||
          contract.suit === 'clubs' ||
          contract.suit === 'diamonds'
        ) {
          const schoppenFit = telKleurInPartij(
            spel.deal,
            contract.declarer,
            Kleur.Schoppen
          );
          const hartenFit = telKleurInPartij(
            spel.deal,
            contract.declarer,
            Kleur.Harten
          );
          if (schoppenFit >= 8 || hartenFit >= 8) {
            gemisteHogeKleurFit = true;
          }
        }

        const slagAnalyse = analyseerSlagPotentieel(
          spel.deal,
          contract,
          gameRes.slagen,
          ddsSlagenGespeeldContract
        );
        slagVerloopPotentieel = slagAnalyse.stappen;
        afspelFouten = slagAnalyse.afspelFouten;
        afspelSlagVerlies = slagAnalyse.afspelSlagVerlies;
        tegenspelFouten = slagAnalyse.tegenspelFouten;
        tegenspelSlagVerlies = slagAnalyse.tegenspelSlagVerlies;
        grootsteSlagFout = slagAnalyse.grootsteSlagFout;
      }

      const biedImpTovPar = impVerschil(ddsScoreGespeeldContractNs, parScoreNs);
      const totaalImpTovPar = impVerschil(werkelijkeScoreNs, parScoreNs);

      const leiderPartij: 'NS' | 'EW' | null =
        leider === null
          ? null
          : leider === 'north' || leider === 'south'
            ? 'NS'
            : 'EW';

      const kanSterkereManche =
        sterkerePartij !== null && kanPartijMancheMaken(ddMatrix, sterkerePartij);
      const kanSterkereSlem =
        sterkerePartij !== null && kanPartijSlemMaken(ddMatrix, sterkerePartij);

      const gebodenMancheDoorSterkere =
        contract !== null &&
        leiderPartij === sterkerePartij &&
        isContractManche(contract.level, contract.suit);
      const gebodenSlemDoorSterkere =
        contract !== null &&
        leiderPartij === sterkerePartij &&
        contract.level >= 6;
      const isGeldigOfferDoorZwakker =
        contract !== null &&
        sterkerePartij !== null &&
        leiderPartij !== sterkerePartij &&
        Math.abs(biedImpTovPar) <= 2;

      const gemisteManche =
        kanSterkereManche &&
        !gebodenMancheDoorSterkere &&
        !isGeldigOfferDoorZwakker;
      const gemistSlem =
        kanSterkereSlem &&
        !gebodenSlemDoorSterkere &&
        !isGeldigOfferDoorZwakker;

      const referentieMatchContract = spel.referentie
        ? contractNorm.replace(/X+$/, '') ===
          spel.referentie.contractNorm.replace(/X+$/, '')
        : null;

      const bordResultaat: FullBenchmarkBordResultaat = {
        boardNumber: spel.boardNumber,
        event: spel.event,
        dealer: spel.dealer,
        vulnerability: spel.vulnerability,
        pbnDeal: spel.pbnDeal,
        biedverloop,
        isRondgepast,
        contractTekst,
        contractNorm,
        contractCategorie,
        isTroefContract,
        leider,
        behaaldeSlagen,
        ddsSlagenGespeeldContract,
        slagVerschilLeiderVsDds,
        werkelijkeScoreNs,
        ddsScoreGespeeldContractNs,
        parScoreNs,
        parContractTekst,
        biedImpTovPar,
        totaalImpTovPar,
        gemisteManche,
        gemistSlem,
        overbodenContract,
        gemisteHogeKleurFit,
        afspelFouten,
        afspelSlagVerlies,
        tegenspelFouten,
        tegenspelSlagVerlies,
        grootsteSlagFout,
        slagVerloopPotentieel,
        referentie: spel.referentie,
        referentieMatchContract,
        ddsBron,
      };

      resultaten.push(bordResultaat);
      opties?.onVoortgang?.(i + 1, spellen.length, bordResultaat);
    }
  } finally {
    setActieveRobotBiedAgressiviteit(vorigeAgressiviteit);
    setActiefRobotRekenBudgetProfiel(vorigRekenBudget);
    setActieveRood0910Heuristieken(vorigeRood0910);
    if (!resolved.isIngebouwd) {
      setPaarBiedSystemen({
        systeemIdNZ: vorigeIdNZ,
        systeemIdOW: vorigeIdOW,
      });
    }
  }

  const doorlooptijdMs = Date.now() - startTijd;

  // Aggregeer biedstatistieken
  const referentieResultaten = resultaten.filter((r) => r.referentie !== undefined);
  const biedStatistieken: BiedBenchmarkStatistieken = {
    totaalSpellen: resultaten.length,
    rondgepast: resultaten.filter((r) => r.isRondgepast).length,
    gemisteManches: resultaten.filter((r) => r.gemisteManche).length,
    gemisteSlems: resultaten.filter((r) => r.gemistSlem).length,
    overbodenContracten: resultaten.filter((r) => r.overbodenContract).length,
    gemisteHogeKleurFits: resultaten.filter((r) => r.gemisteHogeKleurFit).length,
    gemiddeldBiedImpTovPar: gemiddelde(resultaten.map((r) => r.biedImpTovPar)),
    gemiddeldAbsBiedImpTovPar: gemiddelde(
      resultaten.map((r) => Math.abs(r.biedImpTovPar))
    ),
    gemiddeldTotaalImpTovPar: gemiddelde(resultaten.map((r) => r.totaalImpTovPar)),
    gemiddeldAbsTotaalImpTovPar: gemiddelde(
      resultaten.map((r) => Math.abs(r.totaalImpTovPar))
    ),
    referentieSpellen: referentieResultaten.length,
    referentieExactMatch: referentieResultaten.filter(
      (r) => r.referentieMatchContract === true
    ).length,
  };

  // Aggregeer kaartspelstatistieken
  const gespeeld = resultaten.filter((r) => !r.isRondgepast);
  const troefSpellen = gespeeld.filter((r) => r.isTroefContract === true);
  const saSpellen = gespeeld.filter((r) => r.isTroefContract === false);
  const perCat = (cat: ContractCategorie): CategorieKaartspelStatistiek => {
    const subset = gespeeld.filter((r) => r.contractCategorie === cat);
    return {
      aantal: subset.length,
      gemiddeldSlagVerschil: gemiddelde(
        subset.map((r) => r.slagVerschilLeiderVsDds)
      ),
    };
  };

  const kaartspelStatistieken: KaartspelBenchmarkStatistieken = {
    gespeeldeSpellen: gespeeld.length,
    gemiddeldSlagVerschilLeiderVsDds: gemiddelde(
      gespeeld.map((r) => r.slagVerschilLeiderVsDds)
    ),
    gemiddeldAbsSlagVerschil: gemiddelde(
      gespeeld.map((r) => Math.abs(r.slagVerschilLeiderVsDds))
    ),
    aantalTroefContracten: troefSpellen.length,
    gemiddeldSlagVerschilTroef: gemiddelde(
      troefSpellen.map((r) => r.slagVerschilLeiderVsDds)
    ),
    aantalSaContracten: saSpellen.length,
    gemiddeldSlagVerschilSa: gemiddelde(
      saSpellen.map((r) => r.slagVerschilLeiderVsDds)
    ),
    perCategorie: {
      deelscore: perCat('deelscore'),
      manche: perCat('manche'),
      slem: perCat('slem'),
    },
    totaalAfspelFouten: gespeeld.reduce((acc, r) => acc + r.afspelFouten, 0),
    totaalAfspelSlagVerlies: gespeeld.reduce(
      (acc, r) => acc + r.afspelSlagVerlies,
      0
    ),
    totaalTegenspelFouten: gespeeld.reduce(
      (acc, r) => acc + r.tegenspelFouten,
      0
    ),
    totaalTegenspelSlagVerlies: gespeeld.reduce(
      (acc, r) => acc + r.tegenspelSlagVerlies,
      0
    ),
  };

  // Top 10 grootste uitschieters (op totale IMP-afwijking t.o.v. Par, daarna slagverschil en slagfouten)
  const topUitschieters: TopUitschieterItem[] = [...resultaten]
    .sort((a, b) => {
      const impDiff = Math.abs(b.totaalImpTovPar) - Math.abs(a.totaalImpTovPar);
      if (impDiff !== 0) return impDiff;
      const slagDiff =
        Math.abs(b.slagVerschilLeiderVsDds) - Math.abs(a.slagVerschilLeiderVsDds);
      if (slagDiff !== 0) return slagDiff;
      const foutDiff =
        b.afspelSlagVerlies +
        b.tegenspelSlagVerlies -
        (a.afspelSlagVerlies + a.tegenspelSlagVerlies);
      if (foutDiff !== 0) return foutDiff;
      return a.boardNumber - b.boardNumber;
    })
    .slice(0, 10)
    .map((r, idx) => ({
      rang: idx + 1,
      boardNumber: r.boardNumber,
      pbnDeal: r.pbnDeal,
      contractTekst: r.contractTekst,
      leider: r.leider,
      referentieContractTekst: r.referentie?.contractTekst ?? null,
      behaaldeSlagen: r.behaaldeSlagen,
      ddsSlagenGespeeldContract: r.ddsSlagenGespeeldContract,
      parContractTekst: r.parContractTekst,
      biedImpTovPar: r.biedImpTovPar,
      totaalImpTovPar: r.totaalImpTovPar,
      grootsteFoutSlag: r.grootsteSlagFout?.slagNummer ?? null,
      grootsteFoutDelta: r.grootsteSlagFout?.delta ?? 0,
      grootsteFoutType: r.grootsteSlagFout?.type ?? null,
    }));

  const ddsBackendSamenvatting =
    gebruikteDdsBronnen.has('wasm-direct') || gebruikteDdsBronnen.has('cache')
      ? 'Bo Haglund C++ DDS (WASM)'
      : 'TypeScript DDS-solver (fallback)';

  return {
    versie: 1,
    gegenereerdOp: new Date().toISOString(),
    bronBestand: opties?.bronBestand ?? '<in-memory>',
    ddsBackendSamenvatting,
    doorlooptijdMs,
    totaalSpellen: resultaten.length,
    systeem: {
      systeemId: resolved.systeemId,
      systeemNaam: resolved.systeemNaam,
      isIngebouwd: resolved.isIngebouwd,
      actieveConventies: resolved.actieveConventies,
      uitkomenSamenvatting: resolved.uitkomenSamenvatting,
    },
    robotInstellingen,
    biedStatistieken,
    kaartspelStatistieken,
    topUitschieters,
    resultaten,
  };
}

/**
 * Vergelijkt de huidige benchmark-run met een eerder opgeslagen JSON-rapport (`--compare`).
 */
export function vergelijkBenchmarkRapporten(
  vorig: FullGameBenchmarkRapport,
  huidig: FullGameBenchmarkRapport
): FullGameBenchmarkVergelijking {
  const vorigOpBord = new Map<string, FullBenchmarkBordResultaat>();
  for (const r of vorig.resultaten) {
    vorigOpBord.set(`${r.boardNumber}:${r.pbnDeal}`, r);
  }

  const verbeterdeBorden: BordVergelijkingDelta[] = [];
  const verslechterdeBorden: BordVergelijkingDelta[] = [];
  let vergelekenBorden = 0;

  for (const hr of huidig.resultaten) {
    const vr = vorigOpBord.get(`${hr.boardNumber}:${hr.pbnDeal}`);
    if (!vr) continue;
    vergelekenBorden += 1;

    const deltaAbsImp = Math.abs(hr.totaalImpTovPar) - Math.abs(vr.totaalImpTovPar);
    if (deltaAbsImp < 0) {
      verbeterdeBorden.push({
        boardNumber: hr.boardNumber,
        vorigContract: vr.contractTekst,
        huidigContract: hr.contractTekst,
        vorigTotaalImpTovPar: vr.totaalImpTovPar,
        huidigTotaalImpTovPar: hr.totaalImpTovPar,
        deltaAbsImp,
      });
    } else if (deltaAbsImp > 0) {
      verslechterdeBorden.push({
        boardNumber: hr.boardNumber,
        vorigContract: vr.contractTekst,
        huidigContract: hr.contractTekst,
        vorigTotaalImpTovPar: vr.totaalImpTovPar,
        huidigTotaalImpTovPar: hr.totaalImpTovPar,
        deltaAbsImp,
      });
    }
  }

  verbeterdeBorden.sort((a, b) => a.deltaAbsImp - b.deltaAbsImp);
  verslechterdeBorden.sort((a, b) => b.deltaAbsImp - a.deltaAbsImp);

  return {
    vorigSysteemId: vorig.systeem.systeemId,
    huidigSysteemId: huidig.systeem.systeemId,
    vorigGegenereerdOp: vorig.gegenereerdOp,
    huidigGegenereerdOp: huidig.gegenereerdOp,
    ...(vorig.robotInstellingen ? { vorigRobotInstellingen: vorig.robotInstellingen } : {}),
    ...(huidig.robotInstellingen ? { huidigRobotInstellingen: huidig.robotInstellingen } : {}),
    vergelekenBorden,
    deltaGemiddeldAbsImpTovPar: rondAf(
      huidig.biedStatistieken.gemiddeldAbsTotaalImpTovPar -
        vorig.biedStatistieken.gemiddeldAbsTotaalImpTovPar,
      2
    ),
    deltaGemiddeldAbsBiedImpTovPar: rondAf(
      huidig.biedStatistieken.gemiddeldAbsBiedImpTovPar -
        vorig.biedStatistieken.gemiddeldAbsBiedImpTovPar,
      2
    ),
    deltaGemisteManches:
      huidig.biedStatistieken.gemisteManches -
      vorig.biedStatistieken.gemisteManches,
    deltaGemisteSlems:
      huidig.biedStatistieken.gemisteSlems - vorig.biedStatistieken.gemisteSlems,
    deltaOverbodenContracten:
      huidig.biedStatistieken.overbodenContracten -
      vorig.biedStatistieken.overbodenContracten,
    deltaGemisteHogeKleurFits:
      huidig.biedStatistieken.gemisteHogeKleurFits -
      vorig.biedStatistieken.gemisteHogeKleurFits,
    deltaGemiddeldSlagVerschil: rondAf(
      huidig.kaartspelStatistieken.gemiddeldSlagVerschilLeiderVsDds -
        vorig.kaartspelStatistieken.gemiddeldSlagVerschilLeiderVsDds,
      2
    ),
    deltaAfspelFouten:
      huidig.kaartspelStatistieken.totaalAfspelFouten -
      vorig.kaartspelStatistieken.totaalAfspelFouten,
    deltaTegenspelFouten:
      huidig.kaartspelStatistieken.totaalTegenspelFouten -
      vorig.kaartspelStatistieken.totaalTegenspelFouten,
    verbeterdeBorden: verbeterdeBorden.slice(0, 10),
    verslechterdeBorden: verslechterdeBorden.slice(0, 10),
  };
}

function formatteerSigned(n: number, decimalen = 2): string {
  const afgerond = rondAf(n, decimalen);
  const str = decimalen > 0 ? afgerond.toFixed(decimalen) : String(afgerond);
  return afgerond > 0 ? `+${str}` : str;
}

function formatteerLeiderKort(leider: Speler | null): string {
  return leider ? SPELER_NAAR_KORT_NL[leider] : '-';
}

function formatteerFoutOmschrijving(item: TopUitschieterItem): string {
  if (item.grootsteFoutSlag === null || item.grootsteFoutType === null) {
    return '-';
  }
  const rol = item.grootsteFoutType === 'afspel_fout' ? 'afspel' : 'tegenspel';
  return `Slag ${item.grootsteFoutSlag} (${rol} ${formatteerSigned(item.grootsteFoutDelta, 0)})`;
}

/**
 * Formatteert het volledige benchmarkrapport als overzichtelijk terminalrapport.
 */
export function formatteerFullBenchmarkTerminalRapport(
  rapport: FullGameBenchmarkRapport,
  vergelijking?: FullGameBenchmarkVergelijking
): string {
  const b = rapport.biedStatistieken;
  const k = rapport.kaartspelStatistieken;
  const lijnen: string[] = [];

  lijnen.push('================================================================================');
  lijnen.push(' MYBRIDGE 4-BOTS + DDS BENCHMARKRAPPORT');
  lijnen.push('================================================================================');
  const robot = rapport.robotInstellingen ?? resolveBenchmarkRobotInstellingen();
  const budgetExtra =
    robot.pimcBudgetOverrideMs !== null
      ? ` (override: ${robot.pimcBudgetOverrideMs} ms)`
      : '';
  lijnen.push(`Bronbestand       : ${rapport.bronBestand}`);
  lijnen.push(`Systeemkaart      : ${rapport.systeem.systeemNaam} (${rapport.systeem.systeemId})`);
  lijnen.push(`Biedagressiviteit : ${robot.aggressiveness}`);
  lijnen.push(
    `Denkniveau        : ${robot.thinking} (profiel ${robot.rekenBudgetProfiel} · ${robot.pimcHoofdWerelden} werelden · ${robot.pimcHoofdMaxTijdMs} ms hoofd / ${robot.pimcTactischMaxTijdMs} ms tactisch${budgetExtra})`
  );
  lijnen.push(
    `Rood 09/10        : ${robot.rood0910Heuristieken === false ? 'uit' : 'aan'}`
  );
  lijnen.push(`Uitkomst/Signalen : ${rapport.systeem.uitkomenSamenvatting}`);
  lijnen.push(
    `Actieve conventies: ${rapport.systeem.actieveConventies.length} (${rapport.systeem.actieveConventies.slice(0, 10).join(', ')}${rapport.systeem.actieveConventies.length > 10 ? ', ...' : ''})`
  );
  lijnen.push(`Verwerkte spellen : ${rapport.totaalSpellen}`);
  lijnen.push(`DDS-backend       : ${rapport.ddsBackendSamenvatting}`);
  lijnen.push(`Doorlooptijd      : ${(rapport.doorlooptijdMs / 1000).toFixed(2)}s`);
  lijnen.push('');

  lijnen.push('1. Biedstatistieken');
  lijnen.push('--------------------------------------------------------------------------------');
  lijnen.push(`Rondgepaste spellen           : ${b.rondgepast} / ${b.totaalSpellen}`);
  lijnen.push(`Gemiste manches               : ${b.gemisteManches}`);
  lijnen.push(`Gemiste slems                 : ${b.gemisteSlems}`);
  lijnen.push(`Overboden contracten (DDS)    : ${b.overbodenContracten}`);
  lijnen.push(`Gemiste 8+ hoge-kleur fits    : ${b.gemisteHogeKleurFits}`);
  lijnen.push(
    `Gem. |IMP| bieden t.o.v. Par  : ${b.gemiddeldAbsBiedImpTovPar.toFixed(2)} (netto NZ: ${formatteerSigned(b.gemiddeldBiedImpTovPar)})`
  );
  lijnen.push(
    `Gem. |IMP| totaal t.o.v. Par  : ${b.gemiddeldAbsTotaalImpTovPar.toFixed(2)} (netto NZ: ${formatteerSigned(b.gemiddeldTotaalImpTovPar)})`
  );
  if (b.referentieSpellen > 0) {
    const pct = ((b.referentieExactMatch / b.referentieSpellen) * 100).toFixed(1);
    lijnen.push(
      `Match met PBN-referentie      : ${b.referentieExactMatch} / ${b.referentieSpellen} (${pct}%)`
    );
  }
  lijnen.push('');

  lijnen.push('2. Kaartspelstatistieken');
  lijnen.push('--------------------------------------------------------------------------------');
  lijnen.push(`Gespeelde contracten          : ${k.gespeeldeSpellen}`);
  lijnen.push(
    `Gem. slagverschil leider-DDS  : ${formatteerSigned(k.gemiddeldSlagVerschilLeiderVsDds)} (|diff|: ${k.gemiddeldAbsSlagVerschil.toFixed(2)})`
  );
  lijnen.push(
    `  - Troefcontracten (${k.aantalTroefContracten})     : ${formatteerSigned(k.gemiddeldSlagVerschilTroef)}`
  );
  lijnen.push(
    `  - SA-contracten (${k.aantalSaContracten})        : ${formatteerSigned(k.gemiddeldSlagVerschilSa)}`
  );
  lijnen.push(
    `  - Deelscore (${k.perCategorie.deelscore.aantal}) / Manche (${k.perCategorie.manche.aantal}) / Slem (${k.perCategorie.slem.aantal}) : ${formatteerSigned(k.perCategorie.deelscore.gemiddeldSlagVerschil)} / ${formatteerSigned(k.perCategorie.manche.gemiddeldSlagVerschil)} / ${formatteerSigned(k.perCategorie.slem.gemiddeldSlagVerschil)}`
  );
  lijnen.push(
    `Afspelfouten (DDS-daling)     : ${k.totaalAfspelFouten} momenten (-${k.totaalAfspelSlagVerlies} slagen)`
  );
  lijnen.push(
    `Tegenspelfouten (DDS-stijging): ${k.totaalTegenspelFouten} momenten (+${k.totaalTegenspelSlagVerlies} slagen weggegeven)`
  );
  lijnen.push('');

  lijnen.push('3. Top 10 grootste uitschieters');
  lijnen.push('--------------------------------------------------------------------------------');
  lijnen.push(
    `${'#'.padEnd(3)} | ${'Bord'.padEnd(5)} | ${'Contract'.padEnd(10)} | ${'Ref'.padEnd(6)} | ${'Slag/DDS'.padEnd(8)} | ${'IMP/Par'.padStart(7)} | ${'Grootste slagfout'}`
  );
  lijnen.push('--------------------------------------------------------------------------------');
  for (const item of rapport.topUitschieters) {
    const cStr = `${item.contractTekst} (${formatteerLeiderKort(item.leider)})`;
    const refStr = item.referentieContractTekst ?? '-';
    const slStr =
      item.contractTekst === 'Pass'
        ? '-'
        : `${item.behaaldeSlagen}/${item.ddsSlagenGespeeldContract}`;
    const impStr = formatteerSigned(item.totaalImpTovPar, 0);
    lijnen.push(
      `${String(item.rang).padEnd(3)} | #${String(item.boardNumber).padEnd(4)} | ${cStr.padEnd(10)} | ${refStr.padEnd(6)} | ${slStr.padEnd(8)} | ${impStr.padStart(7)} | ${formatteerFoutOmschrijving(item)}`
    );
    lijnen.push(`      Par: ${item.parContractTekst} | Deal: ${item.pbnDeal}`);
  }
  lijnen.push('');

  if (vergelijking) {
    lijnen.push('4. Vergelijking met vorige run (--compare)');
    lijnen.push('--------------------------------------------------------------------------------');
    lijnen.push(
      `Vorig systeem -> huidig       : ${vergelijking.vorigSysteemId} -> ${vergelijking.huidigSysteemId} (${vergelijking.vergelekenBorden} gedeelde borden)`
    );
    if (vergelijking.vorigRobotInstellingen || vergelijking.huidigRobotInstellingen) {
      const vr = vergelijking.vorigRobotInstellingen;
      const hr = vergelijking.huidigRobotInstellingen;
      const formatRobot = (r?: FullBenchmarkRobotInstellingen): string =>
        r
          ? `${r.aggressiveness} / ${r.thinking} (${r.pimcHoofdMaxTijdMs} ms, Rood 09/10: ${r.rood0910Heuristieken === false ? 'uit' : 'aan'})`
          : 'standaard';
      lijnen.push(
        `Robot-instellingen            : ${formatRobot(vr)} -> ${formatRobot(hr)}`
      );
    }
    lijnen.push(
      `Delta gem. |IMP| totaal/Par   : ${formatteerSigned(vergelijking.deltaGemiddeldAbsImpTovPar)} (negatief = beter)`
    );
    lijnen.push(
      `Delta gem. |IMP| bieden/Par   : ${formatteerSigned(vergelijking.deltaGemiddeldAbsBiedImpTovPar)}`
    );
    lijnen.push(
      `Delta gemiste manches / slems : ${formatteerSigned(vergelijking.deltaGemisteManches, 0)} / ${formatteerSigned(vergelijking.deltaGemisteSlems, 0)}`
    );
    lijnen.push(
      `Delta overboden / 8+ fit mis  : ${formatteerSigned(vergelijking.deltaOverbodenContracten, 0)} / ${formatteerSigned(vergelijking.deltaGemisteHogeKleurFits, 0)}`
    );
    lijnen.push(
      `Delta gem. slagverschil       : ${formatteerSigned(vergelijking.deltaGemiddeldSlagVerschil)}`
    );
    lijnen.push(
      `Delta afspel- / tegenspelfout : ${formatteerSigned(vergelijking.deltaAfspelFouten, 0)} / ${formatteerSigned(vergelijking.deltaTegenspelFouten, 0)}`
    );
    lijnen.push('');
  }

  return lijnen.join('\n');
}

/**
 * Formatteert het volledige benchmarkrapport als Markdown (voor `--md-out` en docs/analyses).
 */
export function formatteerFullBenchmarkMarkdownRapport(
  rapport: FullGameBenchmarkRapport,
  vergelijking?: FullGameBenchmarkVergelijking
): string {
  const b = rapport.biedStatistieken;
  const k = rapport.kaartspelStatistieken;
  const md: string[] = [];

  const robot = rapport.robotInstellingen ?? resolveBenchmarkRobotInstellingen();
  const budgetToelichting =
    robot.pimcBudgetOverrideMs !== null
      ? ` (override: ${robot.pimcBudgetOverrideMs} ms)`
      : ' (profielstandaard)';

  md.push('# MyBridge 4-Bots + DDS Benchmarkrapport');
  md.push('');
  md.push('## Context & Systeemkaart');
  md.push('');
  md.push(`- **Bronbestand:** \`${rapport.bronBestand}\``);
  md.push(
    `- **Actieve systeemkaart:** ${rapport.systeem.systeemNaam} (\`${rapport.systeem.systeemId}\`)`
  );
  md.push(`- **Biedagressiviteit:** \`${robot.aggressiveness}\``);
  md.push(
    `- **Denkniveau:** \`${robot.thinking}\` (profiel \`${robot.rekenBudgetProfiel}\`, ${robot.pimcHoofdWerelden} werelden hoofd / ${robot.pimcTactischWerelden} werelden tactisch)`
  );
  md.push(
    `- **PIMC-tijdbudget:** ${robot.pimcHoofdMaxTijdMs} ms hoofd / ${robot.pimcTactischMaxTijdMs} ms tactisch${budgetToelichting}`
  );
  md.push(
    `- **Rood 09/10 heuristieken:** \`${robot.rood0910Heuristieken === false ? 'uit' : 'aan'}\``
  );
  md.push(`- **Uitkomsten & signaleren:** ${rapport.systeem.uitkomenSamenvatting}`);
  md.push(
    `- **Ingeschakelde conventies (${rapport.systeem.actieveConventies.length}):** ${rapport.systeem.actieveConventies.join(', ')}`
  );
  md.push(`- **Verwerkte spellen:** ${rapport.totaalSpellen}`);
  md.push(`- **DDS-backend:** ${rapport.ddsBackendSamenvatting}`);
  md.push(`- **Doorlooptijd:** ${(rapport.doorlooptijdMs / 1000).toFixed(2)} s`);
  md.push(`- **Gegenereerd op:** ${rapport.gegenereerdOp}`);
  md.push('');

  md.push('## Biedstatistieken');
  md.push('');
  md.push('| Metriek | Waarde |');
  md.push('| --- | ---: |');
  md.push(`| Totaal spellen | ${b.totaalSpellen} |`);
  md.push(`| Rondgepast | ${b.rondgepast} |`);
  md.push(`| Gemiste manches | ${b.gemisteManches} |`);
  md.push(`| Gemiste slems | ${b.gemisteSlems} |`);
  md.push(`| Overboden contracten (onmaakbaar volgens DDS) | ${b.overbodenContracten} |`);
  md.push(`| Gemiste 8+ hoge-kleur fits | ${b.gemisteHogeKleurFits} |`);
  md.push(`| Gem. \\|IMP\\| bieden t.o.v. Par | ${b.gemiddeldAbsBiedImpTovPar.toFixed(2)} |`);
  md.push(`| Gem. \\|IMP\\| totaal t.o.v. Par | ${b.gemiddeldAbsTotaalImpTovPar.toFixed(2)} |`);
  if (b.referentieSpellen > 0) {
    md.push(
      `| Match met PBN-referentiecontract | ${b.referentieExactMatch} / ${b.referentieSpellen} |`
    );
  }
  md.push('');

  md.push('## Kaartspelstatistieken');
  md.push('');
  md.push('| Metriek | Waarde |');
  md.push('| --- | ---: |');
  md.push(`| Gespeelde contracten | ${k.gespeeldeSpellen} |`);
  md.push(
    `| Gem. slagverschil leider t.o.v. DDS | ${formatteerSigned(k.gemiddeldSlagVerschilLeiderVsDds)} |`
  );
  md.push(`| Gem. \\|slagverschil\\| | ${k.gemiddeldAbsSlagVerschil.toFixed(2)} |`);
  md.push(
    `| Troefcontracten (${k.aantalTroefContracten}) | ${formatteerSigned(k.gemiddeldSlagVerschilTroef)} |`
  );
  md.push(
    `| SA-contracten (${k.aantalSaContracten}) | ${formatteerSigned(k.gemiddeldSlagVerschilSa)} |`
  );
  md.push(
    `| Deelscores (${k.perCategorie.deelscore.aantal}) | ${formatteerSigned(k.perCategorie.deelscore.gemiddeldSlagVerschil)} |`
  );
  md.push(
    `| Manches (${k.perCategorie.manche.aantal}) | ${formatteerSigned(k.perCategorie.manche.gemiddeldSlagVerschil)} |`
  );
  md.push(
    `| Slems (${k.perCategorie.slem.aantal}) | ${formatteerSigned(k.perCategorie.slem.gemiddeldSlagVerschil)} |`
  );
  md.push(
    `| Afspelfouten (DDS-potentieel daalt) | ${k.totaalAfspelFouten} (-${k.totaalAfspelSlagVerlies} slagen) |`
  );
  md.push(
    `| Tegenspelfouten (DDS-potentieel stijgt) | ${k.totaalTegenspelFouten} (+${k.totaalTegenspelSlagVerlies} slagen) |`
  );
  md.push('');

  md.push('## Top 10 grootste uitschieters');
  md.push('');
  md.push('| # | Bord | Contract | Referentie | Slagen / DDS | Par | IMP t.o.v. Par | Grootste slagfout | Deal (PBN) |');
  md.push('| ---: | ---: | --- | --- | :---: | --- | ---: | --- | --- |');
  for (const item of rapport.topUitschieters) {
    const contractCol = `${item.contractTekst} (${formatteerLeiderKort(item.leider)})`;
    const refCol = item.referentieContractTekst ?? '-';
    const slagenCol =
      item.contractTekst === 'Pass'
        ? '-'
        : `${item.behaaldeSlagen} / ${item.ddsSlagenGespeeldContract}`;
    md.push(
      `| ${item.rang} | #${item.boardNumber} | ${contractCol} | ${refCol} | ${slagenCol} | ${item.parContractTekst} | ${formatteerSigned(item.totaalImpTovPar, 0)} | ${formatteerFoutOmschrijving(item)} | \`${item.pbnDeal}\` |`
    );
  }
  md.push('');

  if (vergelijking) {
    md.push('## Vergelijking met vorige run');
    md.push('');
    md.push(
      `- **Vorig systeem:** \`${vergelijking.vorigSysteemId}\` (${vergelijking.vorigGegenereerdOp})`
    );
    md.push(
      `- **Huidig systeem:** \`${vergelijking.huidigSysteemId}\` (${vergelijking.huidigGegenereerdOp})`
    );
    if (vergelijking.vorigRobotInstellingen || vergelijking.huidigRobotInstellingen) {
      const formatMdRobot = (r?: FullBenchmarkRobotInstellingen): string =>
        r
          ? `\`${r.aggressiveness}\` / \`${r.thinking}\` (\`${r.rekenBudgetProfiel}\`, ${r.pimcHoofdMaxTijdMs} ms, Rood 09/10: \`${r.rood0910Heuristieken === false ? 'uit' : 'aan'}\`)`
          : 'standaard';
      md.push(
        `- **Robot-instellingen:** ${formatMdRobot(vergelijking.vorigRobotInstellingen)} → ${formatMdRobot(vergelijking.huidigRobotInstellingen)}`
      );
    }
    md.push(`- **Gedeelde borden:** ${vergelijking.vergelekenBorden}`);
    md.push('');
    md.push('| Metriek | Delta (huidig - vorig) |');
    md.push('| --- | ---: |');
    md.push(
      `| Gem. \\|IMP\\| totaal t.o.v. Par | ${formatteerSigned(vergelijking.deltaGemiddeldAbsImpTovPar)} |`
    );
    md.push(
      `| Gem. \\|IMP\\| bieden t.o.v. Par | ${formatteerSigned(vergelijking.deltaGemiddeldAbsBiedImpTovPar)} |`
    );
    md.push(`| Gemiste manches | ${formatteerSigned(vergelijking.deltaGemisteManches, 0)} |`);
    md.push(`| Gemiste slems | ${formatteerSigned(vergelijking.deltaGemisteSlems, 0)} |`);
    md.push(
      `| Overboden contracten | ${formatteerSigned(vergelijking.deltaOverbodenContracten, 0)} |`
    );
    md.push(
      `| Gemiste 8+ hoge-kleur fits | ${formatteerSigned(vergelijking.deltaGemisteHogeKleurFits, 0)} |`
    );
    md.push(
      `| Gem. slagverschil leider-DDS | ${formatteerSigned(vergelijking.deltaGemiddeldSlagVerschil)} |`
    );
    md.push(`| Afspelfouten | ${formatteerSigned(vergelijking.deltaAfspelFouten, 0)} |`);
    md.push(`| Tegenspelfouten | ${formatteerSigned(vergelijking.deltaTegenspelFouten, 0)} |`);
    md.push('');
  }

  return md.join('\n');
}
