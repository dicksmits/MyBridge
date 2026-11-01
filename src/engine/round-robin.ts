// Law 80A1 (Sponsoring Organization - Powers and Duties)
// Law 80D (Tournament Director - Duties)
// WBF General Tournament Regulations: Round Robin Movements (Berger Tables)

import type { WedstrijdKoppeling } from '../types/swiss';
import type { RondeSchema } from '../types/round-robin';

/**
 * Genereert een compleet Round Robin speelschema (alle rondes) voor een gegeven lijst van deelnemers-ID's.
 * Maakt gebruik van het klassieke Berger-tabellen algoritme (vaste spil-methode).
 * Handelt oneven aantallen deelnemers reglementair af via automatische rustronden (Byes).
 *
 * @param deelnemersIds Lijst van unieke deelnemer identifiers.
 * @returns Een diep bevroren array van RondeSchema's.
 * @throws {RangeError} Indien er minder dan 2 deelnemers zijn (Protocol B10).
 * @throws {Error} Indien deelnemer-IDs niet uniek zijn.
 */
export function genereerRoundRobinSchema(deelnemersIds: readonly string[]): readonly RondeSchema[] {
  if (deelnemersIds.length < 2) {
    throw new RangeError('Minimaal 2 deelnemers vereist voor een Round Robin schema.');
  }

  const uniekeDeelnemers = new Set(deelnemersIds);
  if (uniekeDeelnemers.size !== deelnemersIds.length) {
    throw new Error('Alle deelnemers-IDs moeten uniek zijn in een Round Robin schema.');
  }

  // Kopieer deelnemers zodat invoer nooit gemuteerd wordt (Protocol B10)
  const pool: Array<string | null> = [...deelnemersIds];

  // Bij oneven aantal deelnemers: voeg Dummy/Bye toe (represented by null)
  if (pool.length % 2 !== 0) {
    pool.push(null);
  }

  const totaalSpelers = pool.length; // Altijd even
  const aantalRondes = totaalSpelers - 1;
  const wedstrijdenPerRonde = totaalSpelers / 2;

  const rondes: RondeSchema[] = [];
  let huidigeRotatie = [...pool];

  for (let r = 0; r < aantalRondes; r++) {
    const koppelingen: WedstrijdKoppeling[] = [];

    for (let i = 0; i < wedstrijdenPerRonde; i++) {
      const speler1 = huidigeRotatie[i];
      const speler2 = huidigeRotatie[totaalSpelers - 1 - i];

      if (speler1 === null && speler2 === null) {
        continue;
      }

      if (speler1 === null && speler2 !== null) {
        // speler2 heeft een Bye
        koppelingen.push(
          Object.freeze({
            deelnemer1Id: speler2,
            deelnemer2Id: null,
          })
        );
      } else if (speler2 === null && speler1 !== null) {
        // speler1 heeft een Bye
        koppelingen.push(
          Object.freeze({
            deelnemer1Id: speler1,
            deelnemer2Id: null,
          })
        );
      } else if (speler1 !== null && speler2 !== null) {
        koppelingen.push(
          Object.freeze({
            deelnemer1Id: speler1,
            deelnemer2Id: speler2,
          })
        );
      }
    }

    rondes.push(
      Object.freeze({
        rondeNummer: r + 1,
        koppelingen: Object.freeze(koppelingen),
      })
    );

    // Vaste spil-rotatie: element 0 blijft vast, elementen 1 .. M-1 roteren met de klok mee
    // Het laatste element schuift naar index 1, en de overige schuiven één plek door
    const vastElement = huidigeRotatie[0];
    const roterendDeel = huidigeRotatie.slice(1);
    const laatste = roterendDeel[roterendDeel.length - 1];
    const rest = roterendDeel.slice(0, roterendDeel.length - 1);

    huidigeRotatie = [vastElement, laatste, ...rest];
  }

  return Object.freeze(rondes);
}
