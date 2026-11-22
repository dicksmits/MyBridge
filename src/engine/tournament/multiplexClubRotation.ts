/**
 * Sessie 213: Echte Clubavond-rotatie in Toernooimodus op basis van
 * het gecertificeerde NBB '93 12-paren Multiplex-schema (6 tafels × 6 ronden × 4 spellen).
 *
 * // Law 80 (Regulation of Procedure) — NBB '93 12-paren Multiplex loopschema
 */

import { genereerMultiplexNbb93Schema } from '../multiplex-nbb93-movements';

export type SpelerLijn = 'NS' | 'EW';
export type WindrichtingNl = 'Noord' | 'Oost' | 'Zuid' | 'West';

export interface ClubRotatieBordAssignment {
  readonly boardNumber: number;
  readonly rondeNummer: number;
  readonly tafelNummer: number;
  readonly serieLetter: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  readonly spelSetNummer: number;
  readonly lijn: SpelerLijn;
  readonly tegenstanderPaar: number;
  readonly spelerPositieNl: 'Zuid' | 'West';
  readonly spelerPositieEn: 'south' | 'west';
}

export interface SpelerBordPositie {
  readonly lijn: SpelerLijn;
  readonly spelerPositieNl: 'Zuid' | 'West';
  readonly spelerPositieEn: 'south' | 'west';
  readonly rondeNummer?: number;
  readonly tafelNummer?: number;
  readonly tegenstanderPaar?: number;
}

const AANTAL_PAREN_MULTIPLEX = 12;
const BORDEN_PER_RONDE = 4;
const BASIS_BORDEN_AANTAL = 24;

/**
 * Kiest een paarnummer (1 t/m 12) met injecteerbare willekeur-generator (Grondregel B10).
 */
export function kiesWillekeurigPaarNummer(rng: () => number = Math.random): number {
  const sample = rng();
  const clamped = Number.isFinite(sample) ? Math.min(0.999999999999, Math.max(0, sample)) : 0;
  return Math.floor(clamped * AANTAL_PAREN_MULTIPLEX) + 1;
}

/**
 * Bouwt het volledige loopschema voor een paarnummer (1..12) uit het NBB '93 12-paren Multiplex-schema,
 * oplopend gesorteerd op spelnummer (1..24) zodat spellen altijd in natuurlijke volgorde worden gespeeld.
 *
 * Kortere zittingslengtes (bijv. 8, 12, 16, 20) snijden exact de eerste N borden af;
 * langere zittingen (> 24) roteren cyclisch door.
 */
export function bepaalClubRotatieSchema(
  paarNummer: number,
  totaalBorden: number = BASIS_BORDEN_AANTAL
): ClubRotatieBordAssignment[] {
  if (!Number.isInteger(paarNummer) || paarNummer < 1 || paarNummer > AANTAL_PAREN_MULTIPLEX) {
    throw new RangeError(
      `Ongeldig paarnummer voor clubrotatie: ${paarNummer}. Verwacht 1 t/m ${AANTAL_PAREN_MULTIPLEX}.`
    );
  }
  if (!Number.isInteger(totaalBorden) || totaalBorden < 1) {
    throw new RangeError(`Ongeldig aantal borden voor clubrotatie: ${totaalBorden}.`);
  }

  const rondes = genereerMultiplexNbb93Schema(AANTAL_PAREN_MULTIPLEX);
  const basisOpdrachten: ClubRotatieBordAssignment[] = [];

  for (const ronde of rondes) {
    for (const tafel of ronde.tafels) {
      if (tafel.isDoorgeeftafel) continue;
      if (tafel.nsPaar !== paarNummer && tafel.ewPaar !== paarNummer) continue;

      const lijn: SpelerLijn = tafel.nsPaar === paarNummer ? 'NS' : 'EW';
      const tegenstanderPaar = lijn === 'NS' ? (tafel.ewPaar ?? 0) : (tafel.nsPaar ?? 0);
      const spelSetNummer = tafel.spelSetNummer ?? 1;
      const serieLetter = tafel.serieLetter ?? 'A';
      const spelerPositieNl = lijn === 'NS' ? 'Zuid' : 'West';
      const spelerPositieEn = lijn === 'NS' ? 'south' : 'west';

      const startBord = (spelSetNummer - 1) * BORDEN_PER_RONDE + 1;
      for (let offset = 0; offset < BORDEN_PER_RONDE; offset++) {
        basisOpdrachten.push({
          boardNumber: startBord + offset,
          rondeNummer: ronde.rondeNummer,
          tafelNummer: tafel.tafelNummer,
          serieLetter,
          spelSetNummer,
          lijn,
          tegenstanderPaar,
          spelerPositieNl,
          spelerPositieEn,
        });
      }
    }
  }

  basisOpdrachten.sort((a, b) => a.boardNumber - b.boardNumber);

  if (totaalBorden <= BASIS_BORDEN_AANTAL) {
    return basisOpdrachten.slice(0, totaalBorden);
  }

  const uitgebreid: ClubRotatieBordAssignment[] = [];
  for (let i = 0; i < totaalBorden; i++) {
    const bron = basisOpdrachten[i % BASIS_BORDEN_AANTAL];
    uitgebreid.push({
      ...bron,
      boardNumber: i + 1,
    });
  }
  return uitgebreid;
}

/**
 * Geeft voor een gegeven paarnummer en spelnummer de actieve lijn (NS/EW) en spelerpositie terug.
 * Valt bij undefined paarNummer terug op de klassieke vaste NZ/Zuid-weergave.
 */
export function haalSpelerPositieVoorBord(
  paarNummer: number | undefined,
  boardNumber: number
): SpelerBordPositie {
  if (
    paarNummer === undefined ||
    !Number.isInteger(paarNummer) ||
    paarNummer < 1 ||
    paarNummer > AANTAL_PAREN_MULTIPLEX
  ) {
    return {
      lijn: 'NS',
      spelerPositieNl: 'Zuid',
      spelerPositieEn: 'south',
    };
  }

  const schema24 = bepaalClubRotatieSchema(paarNummer, BASIS_BORDEN_AANTAL);
  const genormaliseerdIdx = (((Math.max(1, Math.floor(boardNumber)) - 1) % BASIS_BORDEN_AANTAL) + BASIS_BORDEN_AANTAL) % BASIS_BORDEN_AANTAL;
  const match = schema24[genormaliseerdIdx];
  return {
    lijn: match.lijn,
    spelerPositieNl: match.spelerPositieNl,
    spelerPositieEn: match.spelerPositieEn,
    rondeNummer: match.rondeNummer,
    tafelNummer: match.tafelNummer,
    tegenstanderPaar: match.tegenstanderPaar,
  };
}

/**
 * Formatteert de actieve lijn- en zitplaatsbadge in NL, EN of FR.
 */
export function formatSpelerLijnTekst(
  lijn: SpelerLijn,
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  if (taal === 'en') {
    return lijn === 'EW' ? 'You play EW (West)' : 'You play NS (South)';
  }
  if (taal === 'fr') {
    return lijn === 'EW' ? 'Vous jouez EO (Ouest)' : 'Vous jouez NS (Sud)';
  }
  return lijn === 'EW' ? 'Jij speelt OW (West)' : 'Jij speelt NZ (Zuid)';
}

/**
 * Formatteert het toebedeelde paarnummer in NL, EN of FR.
 */
export function formatSpelerPaarTekst(
  paarNummer: number,
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  if (taal === 'en') {
    return `Pair ${paarNummer}`;
  }
  if (taal === 'fr') {
    return `Paire ${paarNummer}`;
  }
  return `Paar ${paarNummer}`;
}

/**
 * Bepaalt de visuele tafelposities (onder, links, boven, rechts) met de klok mee,
 * zodat de menselijke speler altijd onderaan het scherm zit.
 */
export function bepaalTafelPosities(
  mensPositie: WindrichtingNl = 'Zuid'
): {
  onder: WindrichtingNl;
  links: WindrichtingNl;
  boven: WindrichtingNl;
  rechts: WindrichtingNl;
} {
  switch (mensPositie) {
    case 'West':
      return { onder: 'West', links: 'Noord', boven: 'Oost', rechts: 'Zuid' };
    case 'Noord':
      return { onder: 'Noord', links: 'Oost', boven: 'Zuid', rechts: 'West' };
    case 'Oost':
      return { onder: 'Oost', links: 'Zuid', boven: 'West', rechts: 'Noord' };
    case 'Zuid':
    default:
      return { onder: 'Zuid', links: 'West', boven: 'Noord', rechts: 'Oost' };
  }
}
