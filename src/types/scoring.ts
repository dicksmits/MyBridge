/**
 * Types voor Duplicate Bridge scoreberekening conform WBF Laws of Duplicate Bridge 2017, Law 77 (Duplicate Bridge Scoring Table).
 */

import type { FinalContract, BodKleur, Speler } from './bidding';
import type { Vulnerability } from './dealer';

export interface ScoreBreakdown {
  trickScore: number;
  overtrickScore: number;
  gameBonus: number;
  partscoreBonus: number;
  slamBonus: number;
  insultBonus: number; // bonus voor het maken van een gedoubleerd (50) of geredoubleerd (100) contract
  penaltyScore: number; // strafpunten voor downslagen (positief getal indien down, 0 indien gemaakt)
}

export interface ContractScore {
  contract: FinalContract;
  tricksMade: number;
  isVulnerable: boolean;
  contractMade: boolean;
  tricksDifference: number; // positief voor overslagen, negatief voor downslagen
  breakdown: ScoreBreakdown;
  score: number; // score vanuit het perspectief van de leider (+ bij contract gemaakt, - bij down)
  nsScore: number; // score vanuit perspectief van Noord-Zuid (+ indien NZ punten haalt, - indien OW punten haalt)
  ewScore: number; // score vanuit perspectief van Oost-West (+ indien OW punten haalt, - indien NZ punten haalt)
}

export type { FinalContract, BodKleur, Speler, Vulnerability };
