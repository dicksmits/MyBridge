/**
 * Handentelling & Veiling-prior voor de robot-afspeel AI (Laag 3).
 *
 * Analyseert het biedverloop conform WBF Law 17/18/40 om statistische priors
 * (verwachte kleurlengtes en honneurkracht/HCP) op te stellen voor tegenspelers.
 * Dit stuurt de kansberekening en kaartenkeuze tijdens het afspel.
 */

import { Kleur, Rang, Speler, type Kaart } from '../../types/cards';
import { BodType, type Bid } from '../../types/bidding';

export interface BiedProfiel {
  speler: Speler;
  minHcp: number;
  maxHcp: number;
  minKleurlengtes: Record<Kleur, number>;
  maxKleurlengtes: Record<Kleur, number>;
  isGebalanceerd?: boolean;
  genoemdeKleuren: Kleur[];
}

export interface HandtellingOpties {
  bekendeKaarten: readonly Kaart[];
  bekendeSpelers: readonly Speler[];
  biedverloop?: readonly Bid[];
}

export interface HandtellingResultaat {
  profielen: Record<Speler, BiedProfiel>;
  onbekendeKaarten: readonly Kaart[];
  onbekendeSpelers: readonly Speler[];
  verwachteKleurLengtes: Record<Speler, Record<Kleur, number>>;
  verwachteHcp: Record<Speler, { min: number; max: number; geschat: number }>;
}

const ALLE_SPELERS: readonly Speler[] = ['north', 'east', 'south', 'west'];
const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];
const ALLE_RANGEN: readonly Rang[] = [
  Rang.Aas,
  Rang.Heer,
  Rang.Vrouw,
  Rang.Boer,
  Rang.Tien,
  Rang.Negen,
  Rang.Acht,
  Rang.Zeven,
  Rang.Zes,
  Rang.Vijf,
  Rang.Vier,
  Rang.Drie,
  Rang.Twee,
];

function maakInitieelProfiel(speler: Speler): BiedProfiel {
  return {
    speler,
    minHcp: 0,
    maxHcp: 37,
    minKleurlengtes: {
      [Kleur.Schoppen]: 0,
      [Kleur.Harten]: 0,
      [Kleur.Ruiten]: 0,
      [Kleur.Klaveren]: 0,
    },
    maxKleurlengtes: {
      [Kleur.Schoppen]: 13,
      [Kleur.Harten]: 13,
      [Kleur.Ruiten]: 13,
      [Kleur.Klaveren]: 13,
    },
    genoemdeKleuren: [],
  };
}

function toKaartKleur(k: unknown): Kleur | undefined {
  if (k === Kleur.Schoppen || k === 'schoppen' || k === 'spades') return Kleur.Schoppen;
  if (k === Kleur.Harten || k === 'harten' || k === 'hearts') return Kleur.Harten;
  if (k === Kleur.Ruiten || k === 'ruiten' || k === 'diamonds') return Kleur.Ruiten;
  if (k === Kleur.Klaveren || k === 'klaveren' || k === 'clubs') return Kleur.Klaveren;
  return undefined;
}

/**
 * Leidt statistische minimum- en maximumgrenzen af voor kleurlengtes en HCP
 * voor elke speler op basis van het veilingverloop.
 */
export function leidProfielenAfUitBiedverloop(
  biedingen: readonly Bid[]
): Record<Speler, BiedProfiel> {
  const profielen: Record<Speler, BiedProfiel> = {
    north: maakInitieelProfiel('north'),
    east: maakInitieelProfiel('east'),
    south: maakInitieelProfiel('south'),
    west: maakInitieelProfiel('west'),
  };

  let openingGevonden = false;
  let openingsBieder: Speler | undefined;

  for (const bid of biedingen) {
    const speler = bid.speler;
    if (!speler) continue;

    const profiel = profielen[speler];

    if (bid.type === BodType.Pas) {
      if (!openingGevonden) {
        // Pas voorafgaand aan de opening belooft maximaal 11 HCP
        profiel.maxHcp = Math.min(profiel.maxHcp, 11);
      }
      continue;
    }

    if (bid.type === BodType.Bod) {
      const niveau = bid.niveau ?? 1;
      const isSA =
        bid.isSansAtout ||
        bid.kleur === undefined ||
        (bid.kleur as unknown as string) === 'sans_atout' ||
        (bid.kleur as unknown as string) === 'notrump';
      const kleur = toKaartKleur(bid.kleur);

      if (!openingGevonden) {
        // Dit is het openingsbod
        openingGevonden = true;
        openingsBieder = speler;

        if (isSA) {
          if (niveau === 1) {
            profiel.minHcp = Math.max(profiel.minHcp, 15);
            profiel.maxHcp = Math.min(profiel.maxHcp, 17);
            profiel.isGebalanceerd = true;
            for (const k of ALLE_KLEUREN) {
              profiel.minKleurlengtes[k] = Math.max(profiel.minKleurlengtes[k], 2);
              profiel.maxKleurlengtes[k] = Math.min(profiel.maxKleurlengtes[k], 5);
            }
          } else if (niveau === 2) {
            profiel.minHcp = Math.max(profiel.minHcp, 20);
            profiel.maxHcp = Math.min(profiel.maxHcp, 21);
            profiel.isGebalanceerd = true;
          }
        } else if (kleur) {
          profiel.genoemdeKleuren.push(kleur);

          if (niveau === 1) {
            // 1-in-een-kleur opening: minstens 12 HCP
            profiel.minHcp = Math.max(profiel.minHcp, 12);
            if (kleur === Kleur.Schoppen || kleur === Kleur.Harten) {
              // 5-kaart hoog opening (Biedermeijer / SAYC)
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 5);
            } else {
              // Minor opening
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 3);
            }
          } else if (niveau === 2) {
            // Zwakke twee (preempt): 6-kaart, 5-10 HCP
            profiel.minHcp = Math.max(profiel.minHcp, 5);
            profiel.maxHcp = Math.min(profiel.maxHcp, 10);
            profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 6);
          } else if (niveau >= 3) {
            // 3-niveau preempt: minstens 7-kaart, 5-10 HCP
            profiel.minHcp = Math.max(profiel.minHcp, 5);
            profiel.maxHcp = Math.min(profiel.maxHcp, 10);
            profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 7);
          }
        }
      } else {
        // Bod na de opening: tussenbod (overcall) of antwoord
        const isTegenstander =
          openingsBieder &&
          ((openingsBieder === 'north' || openingsBieder === 'south') !==
            (speler === 'north' || speler === 'south'));

        if (isTegenstander && kleur) {
          // Tussenbod door tegenstander
          profiel.genoemdeKleuren.push(kleur);
          if (niveau >= 3) {
            // Preëmptief sprongtussenbod: minstens 7-kaart, 5-10 HCP
            profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 7);
            profiel.minHcp = Math.max(profiel.minHcp, 5);
            profiel.maxHcp = Math.min(profiel.maxHcp, 10);
          } else {
            // Standaard volgbod (niveau 1 of 2): minstens 5-kaart, 10-16 HCP
            profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 5);
            if (niveau === 1) {
              profiel.minHcp = Math.max(profiel.minHcp, 10);
            } else if (niveau === 2) {
              profiel.minHcp = Math.max(profiel.minHcp, 10);
            }
          }
        } else if (kleur) {
          // Bod door medespeler of partner
          if (niveau === 1) {
            profiel.minHcp = Math.max(profiel.minHcp, 6);
            if (kleur === Kleur.Schoppen || kleur === Kleur.Harten) {
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 4);
            }
          }
        }
      }
    }
  }

  return profielen;
}

/**
 * Berekent de statistisch verwachte kleurlengtes en HCP voor de onbekende spelers
 * gegeven de kaarten die bekend zijn (bijv. eigen hand + dummy) en het biedverloop.
 */
export function berekenWaarschijnlijkhedenOnbekendeKaarten(
  opties: HandtellingOpties
): HandtellingResultaat {
  const { bekendeKaarten, bekendeSpelers, biedverloop = [] } = opties;

  const profielen = leidProfielenAfUitBiedverloop(biedverloop);

  // Bouw een compleet spel van 52 kaarten
  const compleetSpel: Kaart[] = [];
  for (const kleur of ALLE_KLEUREN) {
    for (const rang of ALLE_RANGEN) {
      compleetSpel.push({ kleur, rang });
    }
  }

  // Filter kaarten die reeds bekend zijn
  const onbekendeKaarten = compleetSpel.filter(
    (k) =>
      !bekendeKaarten.some(
        (bk) => bk.kleur === k.kleur && bk.rang === k.rang
      )
  );

  const onbekendeSpelers = ALLE_SPELERS.filter(
    (s) => !bekendeSpelers.includes(s)
  );

  // Tel onbekende kaarten per kleur
  const restInKleur: Record<Kleur, number> = {
    [Kleur.Schoppen]: 0,
    [Kleur.Harten]: 0,
    [Kleur.Ruiten]: 0,
    [Kleur.Klaveren]: 0,
  };
  for (const k of onbekendeKaarten) {
    restInKleur[k.kleur]++;
  }

  const verwachteKleurLengtes: Record<Speler, Record<Kleur, number>> = {
    north: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    east: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    south: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    west: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
  };

  const verwachteHcp: Record<Speler, { min: number; max: number; geschat: number }> = {
    north: { min: profielen.north.minHcp, max: profielen.north.maxHcp, geschat: 10 },
    east: { min: profielen.east.minHcp, max: profielen.east.maxHcp, geschat: 10 },
    south: { min: profielen.south.minHcp, max: profielen.south.maxHcp, geschat: 10 },
    west: { min: profielen.west.minHcp, max: profielen.west.maxHcp, geschat: 10 },
  };

  if (onbekendeSpelers.length === 0) {
    return {
      profielen,
      onbekendeKaarten,
      onbekendeSpelers,
      verwachteKleurLengtes,
      verwachteHcp,
    };
  }

  // Verdeel de kaarten per kleur over de onbekende spelers op basis van de minimumlengtes
  for (const kleur of ALLE_KLEUREN) {
    const totaalInKleur = restInKleur[kleur];
    if (totaalInKleur === 0) continue;

    if (onbekendeSpelers.length === 1) {
      verwachteKleurLengtes[onbekendeSpelers[0]][kleur] = totaalInKleur;
      continue;
    }

    // Voor 2 onbekende tegenspelers (bijv. East en West)
    const somMinimum = onbekendeSpelers.reduce(
      (sum, sp) => sum + (profielen[sp].minKleurlengtes[kleur] || 0),
      0
    );

    for (const speler of onbekendeSpelers) {
      const minLengte = profielen[speler].minKleurlengtes[kleur] || 0;
      if (somMinimum > 0) {
        // Indien een speler een minimum heeft beloofd (bijv. 5-kaart schoppen)
        if (minLengte > 0) {
          const residu = Math.max(0, totaalInKleur - somMinimum);
          const aandeel = minLengte + residu * (minLengte / Math.max(1, somMinimum));
          verwachteKleurLengtes[speler][kleur] = Math.min(totaalInKleur, Number(aandeel.toFixed(1)));
        } else {
          // De andere speler krijgt het restant
          const andereSpeler = onbekendeSpelers.find((s) => s !== speler)!;
          const andereMin = profielen[andereSpeler].minKleurlengtes[kleur] || 0;
          const toebedeeldAanAnder = Math.min(
            totaalInKleur,
            Math.max(andereMin, andereMin + Math.max(0, totaalInKleur - andereMin) * 0.5)
          );
          verwachteKleurLengtes[speler][kleur] = Number(
            Math.max(0, totaalInKleur - toebedeeldAanAnder).toFixed(1)
          );
        }
      } else {
        // Geen biedinformatie in deze kleur: gelijkmatige a-priori kansverdeling
        verwachteKleurLengtes[speler][kleur] = Number(
          (totaalInKleur / onbekendeSpelers.length).toFixed(1)
        );
      }
    }
  }

  // HCP schatting per onbekende speler
  for (const speler of onbekendeSpelers) {
    const profiel = profielen[speler];
    let geschat = Math.round((profiel.minHcp + Math.min(profiel.maxHcp, 20)) / 2);
    if (profiel.minHcp === 0 && profiel.maxHcp <= 11) {
      geschat = 6;
    }
    verwachteHcp[speler] = {
      min: profiel.minHcp,
      max: profiel.maxHcp,
      geschat,
    };
  }

  return {
    profielen,
    onbekendeKaarten,
    onbekendeSpelers,
    verwachteKleurLengtes,
    verwachteHcp,
  };
}
