import { genereerMitchellSchema } from './pair-movements';
import { genereerHowellSchema } from './howell-movements';
import { genereerMultiplexNbb93Schema } from './multiplex-nbb93-movements';
import { berekenParenEindstand } from './pair-scoring';
import type { SpelResultaat, PaarEindStand } from '../types/pair-scoring';
import type { ParenToernooiInput } from '../types/pair-tournament-orchestration';

/**
 * Verwerkt een compleet parentoernooi end-to-end:
 * 1. Genereert en valideert het bewegingsschema (Mitchell of Howell conform WBF Law 80).
 * 2. Vertaalt de ingevoerde ronde-uitslagen automatisch naar gestandaardiseerde SpelResultaat objecten.
 * 3. Berekent de Law 78A matchpoints, frequentiestaten en percentages via berekenParenEindstand.
 *
 * Referenties:
 * - Law 78A (Matchpoint Scoring)
 * - Law 80A1 (Arrangement of Tables)
 * - Law 80D (Movement of Boards and Contestants)
 *
 * @param input Toernooiconfiguratie en ingevoerde uitslagen per tafel en ronde
 * @returns Array met definitieve cumulatieve standen per paar, gesorteerd op ranglijst (diep bevroren)
 * @throws {RangeError} Indien het bewegingstype, rondenummer of tafelnummer ongeldig is, of bij dubbele invoer
 */
export function verwerkParenToernooi(
  input: ParenToernooiInput
): readonly PaarEindStand[] {
  if (!input || !input.uitslagenPerRonde || input.uitslagenPerRonde.length === 0) {
    throw new RangeError('Uitslagenlijst mag niet leeg zijn voor toernooiverwerking');
  }

  if (
    input.bewegingType !== 'mitchell' &&
    input.bewegingType !== 'howell' &&
    input.bewegingType !== 'multiplex-nbb-93'
  ) {
    throw new RangeError(
      `Onbekend bewegingstype '${String(input.bewegingType)}'. Verwacht 'mitchell', 'howell' of 'multiplex-nbb-93'.`
    );
  }

  // Genereer het bijbehorende bewegingsschema (bevat eigen validatie op aantalTafels conform Law 80)
  const schema =
    input.bewegingType === 'mitchell'
      ? genereerMitchellSchema(input.aantalTafels)
      : input.bewegingType === 'howell'
      ? genereerHowellSchema(input.aantalTafels)
      : genereerMultiplexNbb93Schema(input.aantalTafels * 2);

  const gezien = new Set<string>();
  const spelResultaten: SpelResultaat[] = [];

  for (const uitslag of input.uitslagenPerRonde) {
    if (
      !Number.isInteger(uitslag.rondeNummer) ||
      uitslag.rondeNummer < 1 ||
      uitslag.rondeNummer > schema.length
    ) {
      throw new RangeError(
        `Ongeldig rondenummer ${uitslag.rondeNummer}. Schema bevat ${schema.length} ronden.`
      );
    }

    const rondeSchema = schema[uitslag.rondeNummer - 1];
    const koppeling = rondeSchema.tafels.find(
      (t) => t.tafelNummer === uitslag.tafelNummer
    );

    if (!koppeling) {
      throw new RangeError(
        `Ongeldig tafelnummer ${uitslag.tafelNummer} in ronde ${uitslag.rondeNummer}.`
      );
    }

    if (
      koppeling.isDoorgeeftafel ||
      koppeling.nsPaar === undefined ||
      koppeling.ewPaar === undefined ||
      koppeling.spelSetNummer === undefined
    ) {
      throw new RangeError(
        `Kan geen uitslag invoeren voor een doorgeeftafel of ongeldige koppeling (tafel ${uitslag.tafelNummer} in ronde ${uitslag.rondeNummer}).`
      );
    }

    const sleutel = `${uitslag.rondeNummer}-${uitslag.tafelNummer}`;
    if (gezien.has(sleutel)) {
      throw new RangeError(
        `Dubbele uitslag ingevoerd voor ronde ${uitslag.rondeNummer}, tafel ${uitslag.tafelNummer}.`
      );
    }
    gezien.add(sleutel);

    if (!Number.isFinite(uitslag.scoreNs)) {
      throw new RangeError(`Ongeldige scoreNs ontvangen: ${uitslag.scoreNs}`);
    }

    // In een Mitchell-beweging zijn NZ-paren genummerd 1..N en OW-paren N+1..2N
    // In een Howell-beweging zijn alle paren reeds uniek genummerd 1..2N
    const owPaar =
      input.bewegingType === 'mitchell'
        ? input.aantalTafels + koppeling.ewPaar
        : koppeling.ewPaar;

    spelResultaten.push({
      spelNummer: koppeling.spelSetNummer,
      tafelNummer: uitslag.tafelNummer,
      nsPaar: koppeling.nsPaar,
      owPaar,
      scoreNs: uitslag.scoreNs,
    });
  }

  return berekenParenEindstand(spelResultaten);
}
