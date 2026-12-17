/**
 * Centraal robotgedrag voor MyBridge (Sessie 387):
 * - Biedagressiviteit (`defensive` | `normal` | `aggressive`, standaard `normal`)
 * - Speelpauze robots (`fast` | `normal` | `relaxed`, standaard `normal`)
 *
 * Alle standaardwaarden (`normal`) houden het bestaande bied- en speelgedrag
 * volledig ongewijzigd zodat regressietests en wedstrijdstandaarden 100% stabiel blijven.
 */

import type { BiedConditie, BiedRegel } from '../biddingSchema';
import type { BiedContext } from '../../types/bidding';
import type { HandBeoordeling } from '../../types/cards';

export type RobotBiedAgressiviteit = 'defensive' | 'normal' | 'aggressive';
export type RobotSpeelPauze = 'fast' | 'normal' | 'relaxed';
export type RobotAnimatieSnelheid = 'langzaam' | 'normaal' | 'snel' | 'instant';

export const DEFAULT_ROBOT_BIED_AGRESSIVITEIT: RobotBiedAgressiviteit = 'normal';
export const DEFAULT_ROBOT_SPEELPAUZE: RobotSpeelPauze = 'normal';

export const ROBOT_BIED_AGRESSIVITEIT_VOLGORDE: readonly RobotBiedAgressiviteit[] = [
  'defensive',
  'normal',
  'aggressive',
] as const;

export const ROBOT_SPEELPAUZE_VOLGORDE: readonly RobotSpeelPauze[] = [
  'fast',
  'normal',
  'relaxed',
] as const;

export interface RobotSpeelPauzeConfig {
  readonly stand: RobotSpeelPauze;
  /** Richtpauze in ms voor een robotbod of robotkaart (verminderd met echte rekentijd). */
  readonly actieVertragingMs: number;
}

export const ROBOT_SPEELPAUZE_CONFIGS: Readonly<
  Record<RobotSpeelPauze, RobotSpeelPauzeConfig>
> = {
  fast: {
    stand: 'fast',
    actieVertragingMs: 250,
  },
  normal: {
    stand: 'normal',
    actieVertragingMs: 700,
  },
  relaxed: {
    stand: 'relaxed',
    actieVertragingMs: 1300,
  },
} as const;

let actieveRobotBiedAgressiviteit: RobotBiedAgressiviteit =
  DEFAULT_ROBOT_BIED_AGRESSIVITEIT;
let actieveRobotSpeelPauze: RobotSpeelPauze = DEFAULT_ROBOT_SPEELPAUZE;
let actieveRobotAnimatieSnelheid: RobotAnimatieSnelheid | undefined;

export function isGeldigeRobotBiedAgressiviteit(
  waarde: unknown
): waarde is RobotBiedAgressiviteit {
  return waarde === 'defensive' || waarde === 'normal' || waarde === 'aggressive';
}

export function normaliseerRobotBiedAgressiviteit(
  waarde: unknown,
  fallback: RobotBiedAgressiviteit = DEFAULT_ROBOT_BIED_AGRESSIVITEIT
): RobotBiedAgressiviteit {
  return isGeldigeRobotBiedAgressiviteit(waarde) ? waarde : fallback;
}

export function isGeldigeRobotSpeelPauze(waarde: unknown): waarde is RobotSpeelPauze {
  return waarde === 'fast' || waarde === 'normal' || waarde === 'relaxed';
}

export function normaliseerRobotSpeelPauze(
  waarde: unknown,
  fallback: RobotSpeelPauze = DEFAULT_ROBOT_SPEELPAUZE
): RobotSpeelPauze {
  return isGeldigeRobotSpeelPauze(waarde) ? waarde : fallback;
}

export function getActieveRobotBiedAgressiviteit(): RobotBiedAgressiviteit {
  return actieveRobotBiedAgressiviteit;
}

export function setActieveRobotBiedAgressiviteit(
  waarde: unknown
): RobotBiedAgressiviteit {
  actieveRobotBiedAgressiviteit = normaliseerRobotBiedAgressiviteit(waarde);
  return actieveRobotBiedAgressiviteit;
}

export function getActieveRobotSpeelPauze(): RobotSpeelPauze {
  return actieveRobotSpeelPauze;
}

export function setActieveRobotSpeelPauze(waarde: unknown): RobotSpeelPauze {
  actieveRobotSpeelPauze = normaliseerRobotSpeelPauze(waarde);
  return actieveRobotSpeelPauze;
}

export function getActieveRobotAnimatieSnelheid(): RobotAnimatieSnelheid | undefined {
  return actieveRobotAnimatieSnelheid;
}

export function setActieveRobotAnimatieSnelheid(
  waarde: RobotAnimatieSnelheid | undefined
): void {
  if (
    waarde === 'langzaam' ||
    waarde === 'normaal' ||
    waarde === 'snel' ||
    waarde === 'instant'
  ) {
    actieveRobotAnimatieSnelheid = waarde;
  } else {
    actieveRobotAnimatieSnelheid = undefined;
  }
}

export function resetActiefRobotGedrag(): void {
  actieveRobotBiedAgressiviteit = DEFAULT_ROBOT_BIED_AGRESSIVITEIT;
  actieveRobotSpeelPauze = DEFAULT_ROBOT_SPEELPAUZE;
  actieveRobotAnimatieSnelheid = undefined;
}

export function isTestOmgevingActief(): boolean {
  if (typeof process === 'undefined' || !process.env) return false;
  return Boolean(process.env.VITEST) || process.env.NODE_ENV === 'test';
}

export interface RobotVertragingOpties {
  speelPauze?: RobotSpeelPauze;
  animatieSnelheid?: RobotAnimatieSnelheid;
  explicieteDelayMs?: number;
  isTestEnv?: boolean;
}

/**
 * Bepaalt de effectieve wachttijd in ms voor een robotactie (bieden of kaartspel).
 * - Expliciete override (`explicieteDelayMs`) gaat altijd voor (bijv. benchmarks met `0`).
 * - Instant-modus (`animatieSnelheid === 'instant'`) en Vitest/testomgeving geven `0`.
 * - Anders geldt de gekozen 3-staps robotpauze (`fast` / `normal` / `relaxed`).
 */
export function bepaalRobotActieVertragingMs(
  opties?: RobotVertragingOpties
): number {
  if (opties?.explicieteDelayMs !== undefined) {
    return Math.max(0, Math.round(opties.explicieteDelayMs));
  }
  const snelheid = opties?.animatieSnelheid ?? actieveRobotAnimatieSnelheid;
  if (snelheid === 'instant') {
    return 0;
  }
  const inTest = opties?.isTestEnv ?? isTestOmgevingActief();
  if (inTest) {
    return 0;
  }
  const stand = normaliseerRobotSpeelPauze(
    opties?.speelPauze ?? actieveRobotSpeelPauze
  );
  return ROBOT_SPEELPAUZE_CONFIGS[stand].actieVertragingMs;
}

export interface BiedAgressiviteitDrempelAanpassing {
  readonly hcpMinDelta: number;
  readonly zarMinDelta: number;
}

const GEEN_AANPASSING: BiedAgressiviteitDrempelAanpassing = {
  hcpMinDelta: 0,
  zarMinDelta: 0,
};

const EEN_NIVEAU_KLEUR_OPENINGEN = new Set(['1C', '1D', '1R', '1H', '1S']);
const VOLGBOD_KLEUREN_1_2 = new Set([
  '1D',
  '1R',
  '1H',
  '1S',
  '2C',
  '2D',
  '2R',
  '2H',
  '2S',
]);

function isPasBod(b: unknown): boolean {
  if (!b || typeof b !== 'object') return false;
  const obj = b as { type?: unknown; bod?: { type?: unknown } };
  const rawType = String(obj.bod?.type ?? obj.type ?? '').toUpperCase();
  return rawType.startsWith('PAS');
}

function isContractBod(b: unknown): boolean {
  if (!b || typeof b !== 'object') return false;
  const obj = b as { type?: unknown; bod?: { type?: unknown } };
  const rawType = String(obj.bod?.type ?? obj.type ?? '').toLowerCase();
  return rawType === 'bod';
}

/**
 * Herkent de uitpaspositie (balans): laatste 2 biedingen zijn Pas na een contractbod
 * van tegenstander, terwijl partner niet heeft geboden.
 */
function isUitpasPositie(context: BiedContext): boolean {
  const verloop = context.biedverloop ?? [];
  if (verloop.length < 3) return false;
  if (!isPasBod(verloop[verloop.length - 1]) || !isPasBod(verloop[verloop.length - 2])) {
    return false;
  }
  const laatsteActieIndex = verloop.length - 3;
  const laatsteActie = verloop[laatsteActieIndex];
  if (!isContractBod(laatsteActie)) return false;

  // Controleer of partner (2 stappen eerder) heeft gepast — alleen dan zitten we in uitpaspositie
  return isPasBod(verloop[verloop.length - 2]);
}

/**
 * Bepaalt een gerichte, subtiele drempelaanpassing voor grensgevallen op basis van
 * `Biedagressiviteit` (`defensive` | `normal` | `aggressive`).
 *
 * - Bij `normal`: altijd exact `{ hcpMinDelta: 0, zarMinDelta: 0 }` (nul regressie).
 * - Raakt uitsluitend vrijwillige grensgevallen:
 *   1. Lichte 1-niveau kleuropeningen (11–12 HCP / Zar-grens)
 *   2. Krappe 1- en 2-niveau kleurvolgbiedingen
 *   3. Heropenen / balanceren in de uitpaspositie
 * - Laat sterke handen, SA-bereiken, antwoorden op partner en forcerende conventies ongemoeid.
 */
export function berekenBiedAgressiviteitDrempelAanpassing(
  agressiviteit: RobotBiedAgressiviteit | undefined,
  regel: BiedRegel | undefined,
  conditie: BiedConditie,
  context: BiedContext,
  beoordeling: HandBeoordeling
): BiedAgressiviteitDrempelAanpassing {
  if (!agressiviteit || agressiviteit === 'normal' || !regel) {
    return GEEN_AANPASSING;
  }

  const bodCode = regel.bod.toUpperCase();
  if (bodCode === 'PAS') {
    return GEEN_AANPASSING;
  }

  // 1. Grensgevallen bij 1-niveau natuurlijke kleuropeningen (niet voor sterke 16+ 1♣ of 1SA)
  if (regel.biedFase === 'opening' && EEN_NIVEAU_KLEUR_OPENINGEN.has(bodCode)) {
    const hcpMin = conditie.hcp?.min;
    const zarMin = conditie.zarPunten?.min;

    let hcpMinDelta = 0;
    let zarMinDelta = 0;

    if (hcpMin !== undefined && hcpMin >= 11 && hcpMin <= 12) {
      if (agressiviteit === 'defensive') {
        hcpMinDelta = 1;
      } else if (
        agressiviteit === 'aggressive' &&
        beoordeling.zarPunten >= 24
      ) {
        hcpMinDelta = -1;
      }
    }

    if (zarMin !== undefined && zarMin >= 25 && zarMin <= 27) {
      if (agressiviteit === 'defensive') {
        zarMinDelta = 2;
      } else if (agressiviteit === 'aggressive') {
        zarMinDelta = -2;
      }
    }

    if (hcpMinDelta !== 0 || zarMinDelta !== 0) {
      return { hcpMinDelta, zarMinDelta };
    }
    return GEEN_AANPASSING;
  }

  // 2. Heropenen / balanceren in de uitpaspositie (bijv. 1♣ - Pas - Pas - ?)
  // Beschermt de S396 misfit-drempel (13+ HCP na 1x – Pas – 1y/1SA – Pas – Pas).
  if (
    isUitpasPositie(context) &&
    (regel.biedFase === 'competitief' ||
      regel.biedFase === 'volgbod' ||
      regel.familieId === 'heropenings-doublet')
  ) {
    const hcpMin = conditie.hcp?.min;
    if (hcpMin !== undefined && hcpMin >= 7 && hcpMin <= 12) {
      return {
        hcpMinDelta: agressiviteit === 'defensive' ? 2 : -1,
        zarMinDelta: 0,
      };
    }
    return GEEN_AANPASSING;
  }

  // 3. Krappe 1- en 2-niveau kleurvolgbiedingen in directe positie
  if (regel.biedFase === 'volgbod' && VOLGBOD_KLEUREN_1_2.has(bodCode)) {
    const hcpMin = conditie.hcp?.min;
    if (hcpMin !== undefined && hcpMin >= 7 && hcpMin <= 12) {
      if (agressiviteit === 'defensive') {
        return {
          hcpMinDelta: hcpMin <= 9 ? 2 : 1,
          zarMinDelta: 0,
        };
      }
      if (beoordeling.zarPunten >= 22) {
        return {
          hcpMinDelta: -1,
          zarMinDelta: 0,
        };
      }
    }
  }

  return GEEN_AANPASSING;
}
