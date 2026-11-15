export const STANDAARD_DELAY_MS: number;

export interface CliOpties {
  club: string;
  datum: string;
  lijn: string;
  output: string;
  eigen: string;
  delayMs: number;
  headless: boolean;
  nietInteractief: boolean;
  help: boolean;
}

export interface NbbClub {
  id: string;
  naam: string;
}

export interface NbbCompetitie {
  naam: string;
  href: string;
}

export interface NbbZitting {
  naam: string;
  href: string;
  datumIso?: string;
}

export interface PaarInfo {
  id: string;
  isEigen: boolean;
  naam: string;
}

export interface NbbFrequentieRij {
  nzId: string;
  owId: string;
  contract: string;
  declarer: string;
  slagen: string;
  lead: string;
  scoreNz: string;
  mpNz: string;
  pctNz: string;
  note: string;
  eigenRichting: 'NS' | 'EW' | null;
  eigenNamen: string | null;
}

export interface NbbZittingData {
  lijnLabel: string;
  basisPbn: string;
  frequentiesPerSpel: Map<number, NbbFrequentieRij[]>;
}

export interface NbbAdapter {
  zoekClubs(zoekterm: string): Promise<NbbClub[]>;
  haalCompetitiesOp(clubId: string): Promise<NbbCompetitie[]>;
  haalZittingenOp(competitieHref: string): Promise<NbbZitting[]>;
  haalBeschikbareLijnenOp(zittingHref: string): Promise<string[]>;
  haalZittingDataOp(zittingHref: string, lijn: string): Promise<NbbZittingData>;
  sluit?: () => Promise<void>;
}

export interface ImporteerNbbZittingOpties {
  club?: string;
  datum?: string;
  lijn?: string;
  output?: string;
  eigen?: string;
  delayMs?: number;
  headless?: boolean;
  nietInteractief?: boolean;
}

export interface ImporteerNbbZittingDeps {
  adapter?: NbbAdapter;
  sleep?: (ms: number) => Promise<void>;
  schrijfBestand?: (pad: string, inhoud: string) => void;
  log?: (melding: string) => void;
  vraag?: (promptTekst: string) => Promise<string>;
}

export interface ImporteerNbbZittingResultaat {
  clubId: string;
  datum: string;
  lijn: string;
  zittingNaam: string;
  outputPad: string;
  aantalSpellen: number;
  pbnInhoud: string;
}

export function decodeHtmlEntities(str: string): string;
export function bouwNbbClubUrl(clubId: string | number): string;
export function bouwNbbClubZoekUrl(): string;
export function valideerDatumIso(datumStr: string): string;
export function normaliseerLijn(lijnStr: string): string;
export function maakStandaardOutputBestand(params: {
  clubId: string;
  datum?: string;
  lijn?: string;
}): string;
export function maakHelpTekst(): string;
export function parseCliArgs(argv: string[]): CliOpties;
export function extraheerDatumIsoUitTekst(tekst: string): string | null;
export function matchZittingOpDatum(
  zittingen: NbbZitting[],
  datumIso: string
): NbbZitting | undefined;
export function extraheerBeschikbareLijnen(kopTeksten: string[]): string[];
export function parseContractEnSlagen(resultaatTekst: string): {
  contract: string;
  slagen: string;
};
export function parseUitkomst(uitkomstTekst: string): string;
export function maakPseudonimiseerder(
  lijnCode: string,
  eigenTerm?: string
): (paarNaam: string) => PaarInfo;
export function verrijkPbnMetFrequenties(params: {
  basisPbn: string;
  frequentiesPerSpel: Map<number, NbbFrequentieRij[]>;
  zittingNaam: string;
  lijnLabel: string;
  clubId: string;
  datum?: string;
}): string;
export function maakPlaywrightNbbAdapter(opties?: {
  headless?: boolean;
  eigenZoekterm?: string;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}): Promise<NbbAdapter>;
export function importeerNbbZitting(
  opties?: ImporteerNbbZittingOpties,
  deps?: ImporteerNbbZittingDeps
): Promise<ImporteerNbbZittingResultaat>;
