import type { RondeSchema } from './round-robin';

export interface RoundRobinDeelnemerStatistiek {
  readonly id: string;
  readonly naam: string;
  readonly gespeeld: number;
  readonly gewonnen: number;
  readonly gelijk: number;
  readonly verloren: number;
  readonly totaalVp: number;
  readonly totaalImpsVoor: number;
  readonly totaalImpsTegen: number;
  readonly impSaldo: number;
}

export interface RoundRobinToernooiStaat {
  readonly deelnemersIds: readonly string[];
  readonly schema: readonly RondeSchema[];
  readonly gespeeldeRondes: readonly number[];
  readonly statistieken: Readonly<Record<string, RoundRobinDeelnemerStatistiek>>;
}
