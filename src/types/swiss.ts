/**
 * Types voor de Zwitserse Toernooi-indeling (Swiss Pairing Engine).
 * Conform Sessie 20 specificatie.
 */

export interface DeelnemerStand {
  readonly id: string;
  readonly naam: string;
  readonly totaalVp: number;
  readonly totaalImps: number;
  readonly tegenstanders: readonly string[]; // IDs van eerdere tegenstanders
  readonly heeftBye: boolean; // heeft deze deelnemer al een Bye gehad?
}

export interface WedstrijdKoppeling {
  readonly deelnemer1Id: string;
  readonly deelnemer2Id: string | null; // null = Bye
}
