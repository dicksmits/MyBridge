/**
 * Types voor Toernooiverloop-orkestratie (Tournament Orchestration).
 * Conform Sessie 21 specificatie en WBF Law 80A1 / Law 78D.
 */

import type { DeelnemerStand, WedstrijdKoppeling } from './swiss';

export interface RondeUitslag {
  readonly team1Id: string;
  readonly team2Id: string | null; // null = Bye
  readonly impTeam1?: number;
  readonly impTeam2?: number;
  readonly verschilImps?: number;
  readonly vpTeam1?: number;
  readonly vpTeam2?: number;
  readonly aantalBorden: number;
}

export interface ToernooiRondeResultaat {
  readonly rondeNummer: number;
  readonly stand: readonly DeelnemerStand[];
  readonly volgendeKoppelingen: readonly WedstrijdKoppeling[];
}
