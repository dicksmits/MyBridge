import type { Card } from './cards';
import type { Bid, FinalContract } from './bidding';
import type { Kleur } from './cards';
import type { Vulnerability } from './dealer';
import type { CardPlayTrace } from './cardPlayTracing';
import type { BiddingTrace } from '../engine/bridge/tracing';

export type SpelerWindrichting = 'Noord' | 'Oost' | 'Zuid' | 'West';

export interface CompletedTrickCard {
  speler: SpelerWindrichting;
  kaart: Card;
}

export interface CompletedTrick {
  slagNummer: number;
  leadKleur: Kleur;
  troefKleur: Kleur | null;
  winnaar: SpelerWindrichting;
  uitkomst?: SpelerWindrichting;
  kaarten: CompletedTrickCard[];
}

export interface CompletedGame {
  id: string;
  timestamp: number;
  boardNumber?: number;
  contract: FinalContract | null;
  contractString: string;
  leider: SpelerWindrichting | null;
  tricksMade: number;
  score: number;
  vulnerability: Vulnerability;
  isRondgepast: boolean;
  deal: {
    north: Card[];
    east: Card[];
    south: Card[];
    west: Card[];
    [speler: string]: Card[];
  };
  biedverloop: Bid[];
  biddingTraces?: BiddingTrace[];
  slagen: CompletedTrick[];
  gever: SpelerWindrichting;
  cardPlayTraces?: CardPlayTrace[];
  mensPositie?: SpelerWindrichting;
  spelers?: {
    north?: string;
    east?: string;
    south?: string;
    west?: string;
  };
  robotPosities?: readonly SpelerWindrichting[];
  modus?: 'Vrij spel' | 'Paren' | 'Viertallen IMP';
  systeemIdNZ?: string;
  systeemIdOW?: string;
  systeemNaamNZ?: string;
  systeemNaamOW?: string;
  impResultaat?: number;
  toernooiNaam?: string;
  clubavondReferentie?: import('../engine/tournament/clubavondReplay').ClubavondSpelReferentie;
}
