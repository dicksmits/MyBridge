import type { WedstrijdKoppeling } from './swiss';

export interface RondeSchema {
  readonly rondeNummer: number;
  readonly koppelingen: readonly WedstrijdKoppeling[];
}
