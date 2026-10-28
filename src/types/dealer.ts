/**
 * Types voor dealer-rotatie en kwetsbaarheid van bridge-boards.
 * Conform WBF Standard Board Set rotatie en Law 6E4.
 */

export type Dealer = 'N' | 'E' | 'S' | 'W';

export type Vulnerability = 'None' | 'NS' | 'EW' | 'All';

export interface BoardInfo {
  dealer: Dealer;
  vulnerability: Vulnerability;
  boardNumber: number;
  standardSet: boolean;
}
