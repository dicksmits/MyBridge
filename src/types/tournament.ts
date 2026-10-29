/**
 * Types voor toernooiscoring en vergelijkingen conform WBF Laws of Duplicate Bridge 2017.
 * Law 78: Methods of Scoring and Conditions of Contest.
 */

/**
 * Resultaat van een IMP-berekening volgens WBF Law 78B.
 */
export interface ImpUitslag {
  /** Het absolute of relatieve puntenverschil */
  verschil: number;
  /** Het toegekende aantal International Match Points (0 t/m 24) */
  imp: number;
}

/**
 * Resultaat van een matchpoint-berekening volgens WBF Law 78A.
 */
export interface MatchpointUitslag {
  /** De behaalde score op het bord */
  score: number;
  /** Behaalde matchpoints (2 per lagere score, 1 per gelijke score) */
  matchpoints: number;
  /** Maximaal haalbare matchpoints: 2 * (N - 1) */
  maxMatchpoints: number;
  /** Score-percentage: (matchpoints / maxMatchpoints) * 100 */
  percentage: number;
  /** Positie in het veld, 0-gebaseerd, gesorteerd op score (hoogste eerst, gelijke scores delen positie) */
  positie: number;
}
