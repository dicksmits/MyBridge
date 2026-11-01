/**
 * Types voor multi-bord aggregatie (wedstrijd-sommatie).
 * Grondslag: Law 78D (Conditions of Contest) — aggregatie van bordresultaten tot wedstrijduitslag.
 */

export interface BordImps {
  readonly bordId: string;
  readonly teamA: string;
  readonly teamB: string;
  readonly impA: number;
  readonly impB: number;
}

export interface WedstrijdResultaat {
  readonly teamA: { readonly naam: string; readonly totalImps: number };
  readonly teamB: { readonly naam: string; readonly totalImps: number };
  readonly verschilImps: number; // teamA.totalImps - teamB.totalImps
  readonly aantalBorden: number;
}

export interface VpUitslag {
  readonly teamA: { readonly naam: string; readonly totalImps: number; readonly vp: number };
  readonly teamB: { readonly naam: string; readonly totalImps: number; readonly vp: number };
  readonly verschilImps: number;
  readonly aantalBorden: number;
}

