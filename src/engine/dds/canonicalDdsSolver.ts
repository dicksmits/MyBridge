/**
 * Canonieke DDS Solver Pipeline (Single Source of Truth):
 * - Primaire engine: Bo Haglund WASM DDS (`dds_web_solve_plays` / `dds_web_calc_table`)
 *   zodra de WASM-module geladen en actief is (ondersteunt R = 1..13 en lopende slag 0..3).
 * - Begrensde fallback: TypeScript Alpha-Beta (`berekenExactePartieleDds` / `evalueerKaartenMetExacteDds`)
 *   voor omgevingen zonder geladen WASM (bijv. koude Node-testomgeving of `--no-wasm`).
 * - Nooit stille degradatie: retourneert expliciet `status: 'exact' | 'incomplete'`.
 */

import type { Kaart } from '../../types/cards';
import {
  berekenExactePartieleDds,
  evalueerKaartenMetExacteDds,
} from '../exactPartialDds';
import {
  getCachedDdsMatrix,
  getLoadedDdsWasmModuleSync,
  solvePlaysViaWasm,
} from '../wasm/ddsLoader';
import {
  areCardsCanonicallyEqual,
  isNsPlayer,
  type CanonicalCard,
  type DdsPosition,
} from './canonicalDdsPosition';

export type CanonicalDdsStatus = 'exact' | 'incomplete';
export type CanonicalDdsSource =
  | 'wasm-calc-table'
  | 'wasm-solve-plays'
  | 'ts-exact-partial'
  | 'ts-incomplete';

export interface CanonicalSolveOptions {
  /** Node-limiet voor de TS-fallback indien WASM niet geladen is. */
  maxNodes?: number;
  /** Sta TS-fallback toe als WASM niet geladen is (standaard: true). */
  allowTsFallback?: boolean;
  /** Gebruik WASM zodra geladen (standaard: true). */
  preferWasm?: boolean;
}

export interface CanonicalPositionSolveResult {
  readonly status: CanonicalDdsStatus;
  readonly source: CanonicalDdsSource;
  readonly nsSlagen: number | null;
  readonly ewSlagen: number | null;
  readonly declarerTricks: number | null;
  readonly resterendeSlagen: number;
  readonly nodesBezocht: number;
}

export interface CanonicalCardEvaluationEntry {
  readonly card: CanonicalCard;
  readonly kaart: Kaart;
  readonly isLegal: boolean;
  readonly nsSlagen: number | null;
  readonly ewSlagen: number | null;
  readonly declarerTricks: number | null;
}

export interface CanonicalCardsSolveResult {
  readonly status: CanonicalDdsStatus;
  readonly source: CanonicalDdsSource;
  readonly resterendeSlagen: number;
  readonly cards: readonly CanonicalCardEvaluationEntry[];
}

function solvePositionWithWasm(position: DdsPosition): CanonicalPositionSolveResult | null {
  const mod = getLoadedDdsWasmModuleSync();
  if (!mod) return null;

  // Voor volledige 52-kaarts beginstand zonder lopende slag kunnen we direct gecachte calc_table benutten
  if (position.resterendeSlagen === 13 && position.huidigeSlag.length === 0) {
    const cachedMatrix = getCachedDdsMatrix(position.pbn);
    if (cachedMatrix) {
      const declTricks = cachedMatrix.slagen[position.declarer][position.trump];
      const declIsNs = isNsPlayer(position.declarer);
      const nsSlagen = declIsNs ? declTricks : 13 - declTricks;
      return {
        status: 'exact',
        source: 'wasm-calc-table',
        nsSlagen,
        ewSlagen: 13 - nsSlagen,
        declarerTricks: declTricks,
        resterendeSlagen: 13,
        nodesBezocht: 0,
      };
    }
  }

  const wasmTrick = position.huidigeSlag.map((item) => ({
    suit: item.card.suitIndex,
    rank: item.card.rankValue,
  }));

  const wasmRes = solvePlaysViaWasm(
    mod,
    position.pbn,
    position.trumpIndex,
    position.slagUitkomerIndex,
    wasmTrick
  );

  if (!wasmRes.ok || wasmRes.cards.length === 0) {
    return null;
  }

  const bestSideToMoveTricks = Math.max(...wasmRes.cards.map((c) => c.score));
  const aanZetIsNs = isNsPlayer(position.aanZet);
  const nsSlagen = aanZetIsNs
    ? bestSideToMoveTricks
    : position.resterendeSlagen - bestSideToMoveTricks;
  const ewSlagen = position.resterendeSlagen - nsSlagen;
  const declIsNs = isNsPlayer(position.declarer);

  return {
    status: 'exact',
    source: 'wasm-solve-plays',
    nsSlagen,
    ewSlagen,
    declarerTricks: declIsNs ? nsSlagen : ewSlagen,
    resterendeSlagen: position.resterendeSlagen,
    nodesBezocht: 0,
  };
}

function evaluateCardsWithWasm(position: DdsPosition): CanonicalCardsSolveResult | null {
  const mod = getLoadedDdsWasmModuleSync();
  if (!mod) return null;

  const wasmTrick = position.huidigeSlag.map((item) => ({
    suit: item.card.suitIndex,
    rank: item.card.rankValue,
  }));

  const wasmRes = solvePlaysViaWasm(
    mod,
    position.pbn,
    position.trumpIndex,
    position.slagUitkomerIndex,
    wasmTrick
  );

  if (!wasmRes.ok || wasmRes.cards.length === 0) {
    return null;
  }

  const scoreByKey = new Map<string, number>();
  for (const entry of wasmRes.cards) {
    scoreByKey.set(`${entry.suit}:${entry.rank}`, entry.score);
  }

  const hand = position.hands[position.aanZet];
  const leadKleur =
    position.huidigeSlag.length > 0 ? position.huidigeSlag[0].card.kleur : null;
  const mustFollow =
    leadKleur !== null && hand.some((c) => c.kleur === leadKleur);

  const aanZetIsNs = isNsPlayer(position.aanZet);
  const declIsNs = isNsPlayer(position.declarer);
  const R = position.resterendeSlagen;

  const cards: CanonicalCardEvaluationEntry[] = hand.map((card) => {
    const isLegal = !mustFollow || card.kleur === leadKleur;
    if (!isLegal) {
      return {
        card,
        kaart: { kleur: card.kleur, rang: card.rang, id: card.id },
        isLegal: false,
        nsSlagen: null,
        ewSlagen: null,
        declarerTricks: null,
      };
    }

    const sideTricks = scoreByKey.get(`${card.suitIndex}:${card.rankValue}`);
    if (sideTricks === undefined) {
      return {
        card,
        kaart: { kleur: card.kleur, rang: card.rang, id: card.id },
        isLegal: true,
        nsSlagen: null,
        ewSlagen: null,
        declarerTricks: null,
      };
    }

    const nsSlagen = aanZetIsNs ? sideTricks : R - sideTricks;
    const ewSlagen = R - nsSlagen;
    return {
      card,
      kaart: { kleur: card.kleur, rang: card.rang, id: card.id },
      isLegal: true,
      nsSlagen,
      ewSlagen,
      declarerTricks: declIsNs ? nsSlagen : ewSlagen,
    };
  });

  const hasMissingLegalScore = cards.some((c) => c.isLegal && c.nsSlagen === null);
  return {
    status: hasMissingLegalScore ? 'incomplete' : 'exact',
    source: 'wasm-solve-plays',
    resterendeSlagen: R,
    cards,
  };
}

/**
 * Lost het exacte resterende slagenaantal op voor een canonieke `DdsPosition`.
 * Gebruikt Bo Haglund WASM DDS als primaire bron en valt alleen bij niet-geladen WASM
 * terug op de begrensde TS-eindspelsolver, met expliciete `status: 'exact' | 'incomplete'`.
 */
export function solveCanonicalPosition(
  position: DdsPosition,
  options?: CanonicalSolveOptions
): CanonicalPositionSolveResult {
  const R = position.resterendeSlagen;
  if (R === 0) {
    return {
      status: 'exact',
      source: options?.preferWasm === false ? 'ts-exact-partial' : 'wasm-solve-plays',
      nsSlagen: 0,
      ewSlagen: 0,
      declarerTricks: 0,
      resterendeSlagen: 0,
      nodesBezocht: 0,
    };
  }

  if (options?.preferWasm !== false) {
    const wasmRes = solvePositionWithWasm(position);
    if (wasmRes) {
      return wasmRes;
    }
  }

  if (options?.allowTsFallback === false) {
    return {
      status: 'incomplete',
      source: 'ts-incomplete',
      nsSlagen: null,
      ewSlagen: null,
      declarerTricks: null,
      resterendeSlagen: R,
      nodesBezocht: 0,
    };
  }

  const maxNodes = options?.maxNodes ?? (R <= 8 ? 350_000 : R === 9 ? 500_000 : 600_000);
  const exactRes = berekenExactePartieleDds({
    deal: position.deal,
    troef: position.trump,
    aanZet: position.aanZet,
    huidigeSlag: position.huidigeSlag.map((s) => ({
      speler: s.speler,
      kaart: { kleur: s.card.kleur, rang: s.card.rang, id: s.card.id },
    })),
    maxNodes,
  });

  if (exactRes === null) {
    return {
      status: 'incomplete',
      source: 'ts-incomplete',
      nsSlagen: null,
      ewSlagen: null,
      declarerTricks: null,
      resterendeSlagen: R,
      nodesBezocht: maxNodes,
    };
  }

  const declIsNs = isNsPlayer(position.declarer);
  return {
    status: 'exact',
    source: 'ts-exact-partial',
    nsSlagen: exactRes.nsSlagen,
    ewSlagen: exactRes.ewSlagen,
    declarerTricks: declIsNs ? exactRes.nsSlagen : exactRes.ewSlagen,
    resterendeSlagen: R,
    nodesBezocht: exactRes.nodesBezocht,
  };
}

/**
 * Evalueert alle kaarten in de hand van `position.aanZet` via de canonieke solver-pipeline.
 * Retourneert expliciet `status: 'incomplete'` indien een node-limiet wordt bereikt.
 */
export function evaluateCanonicalPlayableCards(
  position: DdsPosition,
  options?: CanonicalSolveOptions
): CanonicalCardsSolveResult {
  const R = position.resterendeSlagen;
  const hand = position.hands[position.aanZet];

  if (R === 0) {
    return {
      status: 'exact',
      source: options?.preferWasm === false ? 'ts-exact-partial' : 'wasm-solve-plays',
      resterendeSlagen: 0,
      cards: [],
    };
  }

  if (options?.preferWasm !== false) {
    const wasmRes = evaluateCardsWithWasm(position);
    if (wasmRes) {
      return wasmRes;
    }
  }

  if (options?.allowTsFallback === false) {
    return {
      status: 'incomplete',
      source: 'ts-incomplete',
      resterendeSlagen: R,
      cards: hand.map((card) => ({
        card,
        kaart: { kleur: card.kleur, rang: card.rang, id: card.id },
        isLegal: true,
        nsSlagen: null,
        ewSlagen: null,
        declarerTricks: null,
      })),
    };
  }

  const maxNodes = options?.maxNodes ?? (R <= 8 ? 350_000 : 1_200_000);
  const tsEvals = evalueerKaartenMetExacteDds({
    deal: position.deal,
    troef: position.trump,
    aanZet: position.aanZet,
    huidigeSlag: position.huidigeSlag.map((s) => ({
      speler: s.speler,
      kaart: { kleur: s.card.kleur, rang: s.card.rang, id: s.card.id },
    })),
    maxNodes,
  });

  if (tsEvals === null) {
    const leadKleur =
      position.huidigeSlag.length > 0 ? position.huidigeSlag[0].card.kleur : null;
    const mustFollow =
      leadKleur !== null && hand.some((c) => c.kleur === leadKleur);
    return {
      status: 'incomplete',
      source: 'ts-incomplete',
      resterendeSlagen: R,
      cards: hand.map((card) => ({
        card,
        kaart: { kleur: card.kleur, rang: card.rang, id: card.id },
        isLegal: !mustFollow || card.kleur === leadKleur,
        nsSlagen: null,
        ewSlagen: null,
        declarerTricks: null,
      })),
    };
  }

  const declIsNs = isNsPlayer(position.declarer);
  const cards: CanonicalCardEvaluationEntry[] = hand.map((card) => {
    const match = tsEvals.find((ev) => areCardsCanonicallyEqual(ev.kaart, card));
    if (!match || !match.isLegaal) {
      return {
        card,
        kaart: { kleur: card.kleur, rang: card.rang, id: card.id },
        isLegal: false,
        nsSlagen: null,
        ewSlagen: null,
        declarerTricks: null,
      };
    }
    const ewSlagen = R - match.nsSlagen;
    return {
      card,
      kaart: { kleur: card.kleur, rang: card.rang, id: card.id },
      isLegal: true,
      nsSlagen: match.nsSlagen,
      ewSlagen,
      declarerTricks: declIsNs ? match.nsSlagen : ewSlagen,
    };
  });

  return {
    status: 'exact',
    source: 'ts-exact-partial',
    resterendeSlagen: R,
    cards,
  };
}
