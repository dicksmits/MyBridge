/**
 * Duplicate Bridge scoreberekening conform WBF Laws of Duplicate Bridge 2017.
 *
 * // Law 77 (Duplicate Bridge Scoring Table)
 */

import type {
  FinalContract,
  Speler,
  Vulnerability,
  ContractScore,
  ScoreBreakdown,
} from '../types/scoring';

/**
 * Bepaalt of de leider kwetsbaar is op basis van de toernooikwetsbaarheid.
 */
export function isDeclarerVulnerable(declarer: Speler, vulnerability: Vulnerability): boolean {
  if (vulnerability === 'All') {
    return true;
  }
  if (vulnerability === 'None') {
    return false;
  }
  if (vulnerability === 'NS') {
    return declarer === 'north' || declarer === 'south';
  }
  if (vulnerability === 'EW') {
    return declarer === 'east' || declarer === 'west';
  }
  return false;
}

/**
 * Berekent de score van een contract conform WBF Law 77.
 *
 * // Law 77 (Duplicate Bridge Scoring Table)
 */
export function calculateScore(
  contract: FinalContract,
  tricksMade: number,
  isVulnerableOrVulnerability: boolean | Vulnerability
): ContractScore {
  // Inputvalidatie conform B10
  if (!Number.isInteger(tricksMade)) {
    throw new Error(`Aantal slagen moet een geheel getal zijn, ontvangen: ${tricksMade}`);
  }
  if (tricksMade < 0 || tricksMade > 13) {
    throw new RangeError(`Aantal behaalde slagen moet tussen 0 en 13 liggen, ontvangen: ${tricksMade}`);
  }
  if (!Number.isInteger(contract.level) || contract.level < 1 || contract.level > 7) {
    throw new RangeError(`Contractniveau moet tussen 1 en 7 liggen, ontvangen: ${contract.level}`);
  }

  const isVulnerable =
    typeof isVulnerableOrVulnerability === 'boolean'
      ? isVulnerableOrVulnerability
      : isDeclarerVulnerable(contract.declarer, isVulnerableOrVulnerability);

  const contractTricksNeeded = contract.level + 6;
  const tricksDifference = tricksMade - contractTricksNeeded;
  const contractMade = tricksDifference >= 0;

  const breakdown: ScoreBreakdown = {
    trickScore: 0,
    overtrickScore: 0,
    gameBonus: 0,
    partscoreBonus: 0,
    slamBonus: 0,
    insultBonus: 0,
    penaltyScore: 0,
  };

  if (contractMade) {
    // 1. Trick score (Law 77: odd tricks bid and made)
    let baseTrickScore = 0;

    if (contract.suit === 'clubs' || contract.suit === 'diamonds') {
      baseTrickScore = contract.level * 20;
    } else if (contract.suit === 'hearts' || contract.suit === 'spades') {
      baseTrickScore = contract.level * 30;
    } else if (contract.suit === 'notrump') {
      baseTrickScore = 40 + (contract.level - 1) * 30;
    }

    if (contract.isRedouble) {
      breakdown.trickScore = baseTrickScore * 4;
    } else if (contract.isDouble) {
      breakdown.trickScore = baseTrickScore * 2;
    } else {
      breakdown.trickScore = baseTrickScore;
    }

    // 2. Game vs Partscore Bonus (Law 77: trick score >= 100 is game)
    if (breakdown.trickScore >= 100) {
      breakdown.gameBonus = isVulnerable ? 500 : 300;
      breakdown.partscoreBonus = 0;
    } else {
      breakdown.gameBonus = 0;
      breakdown.partscoreBonus = 50;
    }

    // 3. Slam Bonus (Law 77: Level 6 = small slam, Level 7 = grand slam)
    if (contract.level === 6) {
      breakdown.slamBonus = isVulnerable ? 750 : 500;
    } else if (contract.level === 7) {
      breakdown.slamBonus = isVulnerable ? 1500 : 1000;
    }

    // 4. Insult Bonus (Law 77: making doubled = 50, redoubled = 100)
    if (contract.isRedouble) {
      breakdown.insultBonus = 100;
    } else if (contract.isDouble) {
      breakdown.insultBonus = 50;
    }

    // 5. Overtricks (Law 77: tricks in excess of contract)
    const overtricks = tricksDifference;
    if (overtricks > 0) {
      if (contract.isRedouble) {
        breakdown.overtrickScore = overtricks * (isVulnerable ? 400 : 200);
      } else if (contract.isDouble) {
        breakdown.overtrickScore = overtricks * (isVulnerable ? 200 : 100);
      } else {
        const rate = contract.suit === 'clubs' || contract.suit === 'diamonds' ? 20 : 30;
        breakdown.overtrickScore = overtricks * rate;
      }
    }
  } else {
    // Contract failed: Undertrick penalty (Law 77: scored by opponents)
    const undertricks = -tricksDifference;

    if (!contract.isDouble && !contract.isRedouble) {
      // Undoubled: 50 non-vul, 100 vul per undertrick
      breakdown.penaltyScore = undertricks * (isVulnerable ? 100 : 50);
    } else if (contract.isDouble) {
      // Doubled
      if (!isVulnerable) {
        // Non-vul doubled: 1st trick = 100, 2nd & 3rd = 200 each, 4th+ = 300 each
        if (undertricks === 1) {
          breakdown.penaltyScore = 100;
        } else if (undertricks === 2) {
          breakdown.penaltyScore = 300;
        } else if (undertricks === 3) {
          breakdown.penaltyScore = 500;
        } else {
          breakdown.penaltyScore = 500 + (undertricks - 3) * 300;
        }
      } else {
        // Vul doubled: 1st trick = 200, 2nd+ = 300 each
        breakdown.penaltyScore = 200 + (undertricks - 1) * 300;
      }
    } else if (contract.isRedouble) {
      // Redoubled: exactly 2 * doubled penalty
      if (!isVulnerable) {
        if (undertricks === 1) {
          breakdown.penaltyScore = 200;
        } else if (undertricks === 2) {
          breakdown.penaltyScore = 600;
        } else if (undertricks === 3) {
          breakdown.penaltyScore = 1000;
        } else {
          breakdown.penaltyScore = 1000 + (undertricks - 3) * 600;
        }
      } else {
        breakdown.penaltyScore = 400 + (undertricks - 1) * 600;
      }
    }
  }

  const score = contractMade
    ? breakdown.trickScore +
      breakdown.overtrickScore +
      breakdown.gameBonus +
      breakdown.partscoreBonus +
      breakdown.slamBonus +
      breakdown.insultBonus
    : -breakdown.penaltyScore;

  const isNsDeclarer = contract.declarer === 'north' || contract.declarer === 'south';
  const nsScore = isNsDeclarer ? score : -score;
  const ewScore = isNsDeclarer ? -score : score;

  return {
    contract,
    tricksMade,
    isVulnerable,
    contractMade,
    tricksDifference,
    breakdown,
    score,
    nsScore,
    ewScore,
  };
}
