/**
 * Centraal, veilig begrensd reken- en tijdbudget voor kaartspel-robots (Monte-Carlo PIMC & DDS).
 *
 * Belangrijk (Sessie 381):
 * - Het bieden in MyBridge is 100% regelgebaseerd (JSON-systeemkaarten + modulaire conventies)
 *   en voert geen Monte-Carlo-simulaties of DDS-berekeningen uit.
 * - Dit budget stuurt uitsluitend de speel-AI (PIMC-werelden en per-zet tijdsdeadline) aan
 *   met 3 praktische, veilig begrensde keuzes zodat de browser-/WASM-UI altijd soepel blijft.
 */

export type RobotRekenBudgetProfiel = 'vlot' | 'wedstrijd' | 'doordacht';

export const DEFAULT_ROBOT_REKENBUDGET: RobotRekenBudgetProfiel = 'wedstrijd';

export const ROBOT_REKENBUDGET_VOLGORDE: readonly RobotRekenBudgetProfiel[] = [
  'vlot',
  'wedstrijd',
  'doordacht',
] as const;

/** Harde veiligheidsgrenzen ter bescherming van UI-responsiviteit in web/PWA en Electron. */
export const MIN_VEILIGE_PIMC_WERELDEN = 4;
export const MAX_VEILIGE_PIMC_WERELDEN = 48;
export const MIN_VEILIGE_PIMC_TIJD_MS = 15;
export const MAX_VEILIGE_PIMC_TIJD_MS = 250;

export interface RobotRekenBudgetConfig {
  readonly profiel: RobotRekenBudgetProfiel;
  /** Hoofd-PIMC / analytische DDS-evaluatie (`evalueerMetPimc` & `ddsAnalytischeKiezer`). */
  readonly hoofdWerelden: number;
  readonly hoofdMaxTijdMs: number;
  /** Korte tactische PIMC-checks tijdens middenspel & 3e hand (`playPipeline`). */
  readonly tactischWerelden: number;
  readonly tactischMaxTijdMs: number;
  /** Schaalvermenigvuldiger voor het adaptieve slem-afspel (`slemAfspel`). */
  readonly slemSchaalFactor: number;
}

export const ROBOT_REKENBUDGET_CONFIGS: Readonly<
  Record<RobotRekenBudgetProfiel, RobotRekenBudgetConfig>
> = {
  vlot: {
    profiel: 'vlot',
    hoofdWerelden: 12,
    hoofdMaxTijdMs: 55,
    tactischWerelden: 5,
    tactischMaxTijdMs: 22,
    slemSchaalFactor: 0.7,
  },
  wedstrijd: {
    profiel: 'wedstrijd',
    hoofdWerelden: 24,
    hoofdMaxTijdMs: 120,
    tactischWerelden: 8,
    tactischMaxTijdMs: 35,
    slemSchaalFactor: 1.0,
  },
  doordacht: {
    profiel: 'doordacht',
    hoofdWerelden: 40,
    hoofdMaxTijdMs: 220,
    tactischWerelden: 14,
    tactischMaxTijdMs: 65,
    slemSchaalFactor: 1.4,
  },
} as const;

export type PimcBudgetSoort = 'hoofd' | 'tactisch';

export interface PimcBudgetOverride {
  aantalWerelden?: number;
  maxTijdMs?: number;
  profiel?: RobotRekenBudgetProfiel;
}

export interface EffectiefPimcBudget {
  aantalWerelden: number;
  maxTijdMs: number;
  profiel: RobotRekenBudgetProfiel;
}

let actiefRobotRekenBudgetProfiel: RobotRekenBudgetProfiel = DEFAULT_ROBOT_REKENBUDGET;

export function isGeldigRobotRekenBudgetProfiel(
  waarde: unknown
): waarde is RobotRekenBudgetProfiel {
  return waarde === 'vlot' || waarde === 'wedstrijd' || waarde === 'doordacht';
}

export function normaliseerRobotRekenBudgetProfiel(
  waarde: unknown,
  fallback: RobotRekenBudgetProfiel = DEFAULT_ROBOT_REKENBUDGET
): RobotRekenBudgetProfiel {
  if (isGeldigRobotRekenBudgetProfiel(waarde)) {
    return waarde;
  }
  return fallback;
}

export function haalRobotRekenBudgetConfig(
  profiel: RobotRekenBudgetProfiel = actiefRobotRekenBudgetProfiel
): RobotRekenBudgetConfig {
  return ROBOT_REKENBUDGET_CONFIGS[normaliseerRobotRekenBudgetProfiel(profiel)];
}

export function getActiefRobotRekenBudgetProfiel(): RobotRekenBudgetProfiel {
  return actiefRobotRekenBudgetProfiel;
}

export function setActiefRobotRekenBudgetProfiel(
  profiel: unknown
): RobotRekenBudgetProfiel {
  actiefRobotRekenBudgetProfiel = normaliseerRobotRekenBudgetProfiel(profiel);
  return actiefRobotRekenBudgetProfiel;
}

export function resetActiefRobotRekenBudgetProfiel(): void {
  actiefRobotRekenBudgetProfiel = DEFAULT_ROBOT_REKENBUDGET;
}

/**
 * Kapt wereldaantallen en tijdsdeadlines altijd veilig af binnen [MIN, MAX].
 * Alleen wanneer `staOneindigeTijdToe` expliciet waar is (bijv. in deterministische Vitest-runs)
 * mag `maxTijdMs === Infinity` behouden blijven; eindige excessieve waarden worden ook dan afgekapt.
 */
export function begrensPimcBudget(
  invoer: { aantalWerelden: number; maxTijdMs: number },
  opties?: { staOneindigeTijdToe?: boolean }
): { aantalWerelden: number; maxTijdMs: number } {
  const standaard = ROBOT_REKENBUDGET_CONFIGS[DEFAULT_ROBOT_REKENBUDGET];

  let aantalWerelden: number;
  if (typeof invoer.aantalWerelden !== 'number' || Number.isNaN(invoer.aantalWerelden)) {
    aantalWerelden = standaard.hoofdWerelden;
  } else if (!Number.isFinite(invoer.aantalWerelden)) {
    aantalWerelden =
      invoer.aantalWerelden > 0 ? MAX_VEILIGE_PIMC_WERELDEN : MIN_VEILIGE_PIMC_WERELDEN;
  } else {
    aantalWerelden = Math.min(
      MAX_VEILIGE_PIMC_WERELDEN,
      Math.max(MIN_VEILIGE_PIMC_WERELDEN, Math.round(invoer.aantalWerelden))
    );
  }

  let maxTijdMs: number;
  if (opties?.staOneindigeTijdToe && invoer.maxTijdMs === Infinity) {
    maxTijdMs = Infinity;
  } else if (typeof invoer.maxTijdMs !== 'number' || Number.isNaN(invoer.maxTijdMs)) {
    maxTijdMs = standaard.hoofdMaxTijdMs;
  } else if (!Number.isFinite(invoer.maxTijdMs)) {
    maxTijdMs = invoer.maxTijdMs > 0 ? MAX_VEILIGE_PIMC_TIJD_MS : MIN_VEILIGE_PIMC_TIJD_MS;
  } else {
    maxTijdMs = Math.min(
      MAX_VEILIGE_PIMC_TIJD_MS,
      Math.max(MIN_VEILIGE_PIMC_TIJD_MS, Math.round(invoer.maxTijdMs))
    );
  }

  return { aantalWerelden, maxTijdMs };
}

/**
 * Bepaalt het effectieve, veilig begrensde PIMC-budget op basis van:
 * 1. Eventuele expliciete override (bijv. uit test of specifieke callsite)
 * 2. Het gekozen/actieve gebruikersprofiel (`vlot` / `wedstrijd` / `doordacht`)
 * 3. Harde veiligheidsgrenzen (`begrensPimcBudget`).
 */
export function losEffectiefPimcBudgetOp(
  soort: PimcBudgetSoort,
  overrides?: PimcBudgetOverride,
  opties?: { isTestEnv?: boolean }
): EffectiefPimcBudget {
  const profiel = normaliseerRobotRekenBudgetProfiel(
    overrides?.profiel ?? actiefRobotRekenBudgetProfiel
  );
  const cfg = ROBOT_REKENBUDGET_CONFIGS[profiel];
  const isTestEnv = Boolean(opties?.isTestEnv);

  const basisWerelden =
    soort === 'tactisch' ? cfg.tactischWerelden : cfg.hoofdWerelden;
  const basisTijdMs =
    soort === 'tactisch' ? cfg.tactischMaxTijdMs : cfg.hoofdMaxTijdMs;

  const ruweWerelden =
    overrides?.aantalWerelden !== undefined ? overrides.aantalWerelden : basisWerelden;
  const ruweTijdMs =
    overrides?.maxTijdMs !== undefined
      ? overrides.maxTijdMs
      : isTestEnv
        ? Infinity
        : basisTijdMs;

  const begrensd = begrensPimcBudget(
    { aantalWerelden: ruweWerelden, maxTijdMs: ruweTijdMs },
    { staOneindigeTijdToe: isTestEnv }
  );

  return {
    ...begrensd,
    profiel,
  };
}
