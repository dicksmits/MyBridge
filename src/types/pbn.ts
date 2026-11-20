/**
 * PBN 2.1 (Portable Bridge Notation) types.
 * Conform officiële specificatie PBN 2.1 (https://www.sackab.fi/data/PBN/PBN21a_1.pdf).
 */

export interface PbnTag {
  name: string;
  value: string;
}

export interface PbnHand {
  north: string;
  south: string;
  east: string;
  west: string;
}

export interface PbnOptimumResult {
  declarer?: string;
  denomination?: string;
  tricks?: number;
}

export interface PbnScoreTableRow {
  table?: number;
  pairNs?: string;
  pairEw?: string;
  namesNs?: string;
  namesEw?: string;
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  result?: number;
  scoreNs?: number;
  scoreEw?: number;
  mpNs?: number;
  mpEw?: number;
  impNs?: number;
  impEw?: number;
  percentageNs?: number;
  percentageEw?: number;
  lead?: string;
  rawColumns?: Record<string, string>;
}

export interface PbnPlayers {
  north?: string;
  south?: string;
  east?: string;
  west?: string;
}

export interface PbnDeal {
  tags: PbnTag[];
  dealer?: 'N' | 'S' | 'E' | 'W';
  vulnerable?: 'None' | 'NS' | 'EW' | 'All';
  board?: number;
  hands: {
    north: string;
    south: string;
    east: string;
    west: string;
  };
  players?: PbnPlayers;
  bids?: string[];
  result?: string;
  optimumResults?: PbnOptimumResult[];
  playTag?: string;
  playLines?: string[];
  scoreTableColumns?: string[];
  scoreTable?: PbnScoreTableRow[];
  comment?: string;
  commentFr?: string;
  commentNl?: string;
  commentEn?: string;
  notes?: string[];
}

export type PbnParserResult = PbnDeal[];

import type { Deal } from './cards';

export interface PbnPlayState {
  leader?: 'N' | 'S' | 'E' | 'W';
  lines?: string[];
}

export interface SpelState {
  event?: string;
  site?: string;
  date?: string;
  board?: number;
  dealer?: 'N' | 'S' | 'E' | 'W';
  vulnerable?: 'None' | 'NS' | 'EW' | 'All';
  deal: Deal;
  players?: PbnPlayers;
  declarer?: 'N' | 'S' | 'E' | 'W';
  contract?: string;
  result?: string;
  bids?: string[];
  play?: PbnPlayState;
  scoreTable?: PbnScoreTableRow[];
  comment?: string;
  commentFr?: string;
  commentNl?: string;
  commentEn?: string;
  notes?: string[];
}

export type PbnSpelState = SpelState;
