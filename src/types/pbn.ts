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
  bids?: string[];
  result?: string;
  optimumResults?: PbnOptimumResult[];
  playTag?: string;
  playLines?: string[];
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
  declarer?: 'N' | 'S' | 'E' | 'W';
  contract?: string;
  result?: string;
  bids?: string[];
  play?: PbnPlayState;
}

export type PbnSpelState = SpelState;
