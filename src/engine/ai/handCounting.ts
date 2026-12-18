/**
 * Handentelling & Veiling-prior voor de robot-afspeel AI (Laag 3).
 *
 * Analyseert het biedverloop conform WBF Law 17/18/40 om statistische priors
 * (verwachte kleurlengtes en honneurkracht/HCP) op te stellen voor tegenspelers.
 * Dit stuurt de kansberekening en kaartenkeuze tijdens het afspel.
 */

import { Kleur, Rang, Speler, type Kaart } from '../../types/cards';
import { BodType, type Bid } from '../../types/bidding';
import type { GespeeldeSlagInfo } from './playPipeline';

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
  gespeeldeSlagen?: readonly GespeeldeSlagInfo[];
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

const COMPLEET_SPEL: readonly Kaart[] = ALLE_KLEUREN.flatMap((kleur) =>
  ALLE_RANGEN.map((rang) => ({ kleur, rang }))
);

const biedProfielenCache = new WeakMap<
  readonly Bid[],
  { length: number; profielen: Record<Speler, BiedProfiel> }
>();

function kloonBiedProfielen(
  bron: Record<Speler, BiedProfiel>
): Record<Speler, BiedProfiel> {
  const kloon = (p: BiedProfiel): BiedProfiel => ({
    ...p,
    minKleurlengtes: { ...p.minKleurlengtes },
    maxKleurlengtes: { ...p.maxKleurlengtes },
    genoemdeKleuren: [...p.genoemdeKleuren],
  });
  return {
    north: kloon(bron.north),
    east: kloon(bron.east),
    south: kloon(bron.south),
    west: kloon(bron.west),
  };
}

/**
 * Leidt statistische minimum- en maximumgrenzen af voor kleurlengtes en HCP
 * voor elke speler op basis van het veilingverloop.
 */
export function leidProfielenAfUitBiedverloop(
  biedingen: readonly Bid[]
): Record<Speler, BiedProfiel> {
  const cached = biedProfielenCache.get(biedingen);
  if (cached && cached.length === biedingen.length) {
    return cached.profielen;
  }

  const profielen: Record<Speler, BiedProfiel> = {
    north: maakInitieelProfiel('north'),
    east: maakInitieelProfiel('east'),
    south: maakInitieelProfiel('south'),
    west: maakInitieelProfiel('west'),
  };

  let openingGevonden = false;
  let openingsBieder: Speler | undefined;
  let openingsNiveau = 0;
  let tussenbodGezien = false;
  let laatsteKleurBod: { speler: Speler; kleur: Kleur; niveau: number } | undefined;

  const isZelfdeZijde = (a: Speler, b: Speler): boolean =>
    (a === 'north' || a === 'south') === (b === 'north' || b === 'south');

  for (const bid of biedingen) {
    const speler = bid.speler;
    if (!speler) continue;

    const profiel = profielen[speler];

    if (bid.type === BodType.Pas) {
      if (!openingGevonden) {
        // Pas voorafgaand aan de opening belooft maximaal 11 HCP
        profiel.maxHcp = Math.min(profiel.maxHcp, 11);
      } else if (
        openingsBieder &&
        openingsNiveau === 1 &&
        !tussenbodGezien &&
        speler !== openingsBieder &&
        isZelfdeZijde(speler, openingsBieder) &&
        profiel.genoemdeKleuren.length === 0 &&
        profiel.minHcp === 0
      ) {
        // Pas op partners 1-opening zonder tussenbod: 0–5 HCP (Rood 09)
        profiel.maxHcp = Math.min(profiel.maxHcp, 5);
      }
      continue;
    }

    if (bid.type === BodType.Double) {
      if (
        openingGevonden &&
        laatsteKleurBod &&
        !isZelfdeZijde(speler, laatsteKleurBod.speler) &&
        laatsteKleurBod.niveau <= 3 &&
        profiel.genoemdeKleuren.length === 0
      ) {
        // Informatiedoublet (Rood 09): openingskracht (12+ HCP) en kortheid (<= 3) in de gedoubleerde kleur
        profiel.minHcp = Math.max(profiel.minHcp, 12);
        profiel.maxKleurlengtes[laatsteKleurBod.kleur] = Math.min(
          profiel.maxKleurlengtes[laatsteKleurBod.kleur],
          3
        );
        tussenbodGezien = true;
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
        openingsNiveau = niveau;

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
            profiel.maxHcp = Math.min(profiel.maxHcp, 22);
            profiel.isGebalanceerd = true;
          }
        } else if (kleur) {
          if (niveau === 2 && kleur === Kleur.Klaveren) {
            // Sterke 2♣ opening (NBB Standaard Hoog / Biedermeijer): kunstmatig 20+ HCP (géén zwakke twee!)
            profiel.minHcp = Math.max(profiel.minHcp, 20);
          } else {
            profiel.genoemdeKleuren.push(kleur);
            laatsteKleurBod = { speler, kleur, niveau };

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
              // Zwakke twee (2♦/2♥/2♠): 6-kaart, 5-10 HCP
              profiel.minHcp = Math.max(profiel.minHcp, 5);
              profiel.maxHcp = Math.min(profiel.maxHcp, 10);
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 6);
            } else if (niveau === 3) {
              // 3-niveau preempt: minstens 7-kaart, 5-10 HCP
              profiel.minHcp = Math.max(profiel.minHcp, 5);
              profiel.maxHcp = Math.min(profiel.maxHcp, 10);
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 7);
            } else if (niveau >= 4) {
              // 4-niveau preempt: minstens 8-kaart, 5-10 HCP
              profiel.minHcp = Math.max(profiel.minHcp, 5);
              profiel.maxHcp = Math.min(profiel.maxHcp, 10);
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 8);
            }
          }
        }
      } else {
        // Bod na de opening: tussenbod (overcall) of antwoord
        const isTegenstander = Boolean(openingsBieder && !isZelfdeZijde(speler, openingsBieder));
        if (isTegenstander) {
          tussenbodGezien = true;
        }

        if (isTegenstander && isSA && niveau === 1) {
          // 1SA volgbod: 15–18 HCP, gebalanceerd (Rood 09)
          profiel.minHcp = Math.max(profiel.minHcp, 15);
          profiel.maxHcp = Math.min(profiel.maxHcp, 18);
          profiel.isGebalanceerd = true;
          for (const k of ALLE_KLEUREN) {
            profiel.minKleurlengtes[k] = Math.max(profiel.minKleurlengtes[k], 2);
            profiel.maxKleurlengtes[k] = Math.min(profiel.maxKleurlengtes[k], 5);
          }
        } else if (
          isTegenstander &&
          isSA &&
          niveau === 2 &&
          laatsteKleurBod &&
          laatsteKleurBod.niveau === 1 &&
          !isZelfdeZijde(laatsteKleurBod.speler, speler)
        ) {
          // Unusual 2SA over 1-in-een-kleur opening (Rood 09): 5+5+ in de twee laagste ongeboden kleuren
          const laagsteTwee = [Kleur.Klaveren, Kleur.Ruiten, Kleur.Harten, Kleur.Schoppen]
            .filter((kl) => kl !== laatsteKleurBod!.kleur)
            .slice(0, 2);
          profiel.isGebalanceerd = false;
          for (const kl of laagsteTwee) {
            profiel.minKleurlengtes[kl] = Math.max(profiel.minKleurlengtes[kl], 5);
            if (!profiel.genoemdeKleuren.includes(kl)) {
              profiel.genoemdeKleuren.push(kl);
            }
          }
        } else if (isTegenstander && kleur) {
          // Tussenbod door tegenstander (of steun van diens partner, Michaels cuebid of Ghestem)
          const partnerVanSpeler: Speler =
            speler === 'north'
              ? 'south'
              : speler === 'south'
                ? 'north'
                : speler === 'east'
                  ? 'west'
                  : 'east';
          const isSteunOpPartnerKleur =
            profielen[partnerVanSpeler].genoemdeKleuren.includes(kleur);
          const bodMetaTekst = `${bid.uitleg ?? ''} ${bid.analyse?.herkomst ?? ''}`.toLowerCase();
          const isGhestemTag = /\bghestem\b/.test(bodMetaTekst);
          const isMichaelsCuebid =
            !isSteunOpPartnerKleur &&
            niveau === 2 &&
            laatsteKleurBod !== undefined &&
            laatsteKleurBod.niveau === 1 &&
            laatsteKleurBod.kleur === kleur &&
            !isZelfdeZijde(laatsteKleurBod.speler, speler);

          if (isGhestemTag && laatsteKleurBod && !isZelfdeZijde(laatsteKleurBod.speler, speler)) {
            // Ghestem tweekleurenspel (Rood 09): twee 5+ kleuren op basis van opening en Ghestem-bod
            profiel.isGebalanceerd = false;
            const ongebodenHoogNaarLaag = ALLE_KLEUREN.filter(
              (kl) => kl !== laatsteKleurBod!.kleur
            );
            const ghestemKleuren: Kleur[] =
              niveau === 3 && kleur === Kleur.Klaveren
                ? ongebodenHoogNaarLaag.slice(0, 2) // 3♣ Ghestem = twee hoogste ongeboden kleuren
                : ongebodenHoogNaarLaag.length >= 3
                  ? [ongebodenHoogNaarLaag[0], ongebodenHoogNaarLaag[2]]
                  : ongebodenHoogNaarLaag.slice(0, 2);
            for (const gKl of ghestemKleuren) {
              profiel.minKleurlengtes[gKl] = Math.max(profiel.minKleurlengtes[gKl], 5);
              if (!profiel.genoemdeKleuren.includes(gKl)) {
                profiel.genoemdeKleuren.push(gKl);
              }
            }
          } else if (isMichaelsCuebid) {
            // Michaels cuebid (Rood 09): over 1♣/1♦ -> 5+♠ & 5+♥; over 1♥ -> 5+♠ (+ lage kleur); over 1♠ -> 5+♥ (+ lage kleur)
            profiel.isGebalanceerd = false;
            if (kleur === Kleur.Klaveren || kleur === Kleur.Ruiten) {
              profiel.minKleurlengtes[Kleur.Schoppen] = Math.max(
                profiel.minKleurlengtes[Kleur.Schoppen],
                5
              );
              profiel.minKleurlengtes[Kleur.Harten] = Math.max(
                profiel.minKleurlengtes[Kleur.Harten],
                5
              );
              if (!profiel.genoemdeKleuren.includes(Kleur.Schoppen)) {
                profiel.genoemdeKleuren.push(Kleur.Schoppen);
              }
              if (!profiel.genoemdeKleuren.includes(Kleur.Harten)) {
                profiel.genoemdeKleuren.push(Kleur.Harten);
              }
            } else if (kleur === Kleur.Harten) {
              profiel.minKleurlengtes[Kleur.Schoppen] = Math.max(
                profiel.minKleurlengtes[Kleur.Schoppen],
                5
              );
              if (!profiel.genoemdeKleuren.includes(Kleur.Schoppen)) {
                profiel.genoemdeKleuren.push(Kleur.Schoppen);
              }
            } else if (kleur === Kleur.Schoppen) {
              profiel.minKleurlengtes[Kleur.Harten] = Math.max(
                profiel.minKleurlengtes[Kleur.Harten],
                5
              );
              if (!profiel.genoemdeKleuren.includes(Kleur.Harten)) {
                profiel.genoemdeKleuren.push(Kleur.Harten);
              }
            }
          } else {
            if (!profiel.genoemdeKleuren.includes(kleur)) {
              profiel.genoemdeKleuren.push(kleur);
            }
            laatsteKleurBod = { speler, kleur, niveau };

            if (isSteunOpPartnerKleur && niveau <= 3) {
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 3);
              profiel.minHcp = Math.max(profiel.minHcp, 6);
            } else if (niveau >= 4) {
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 8);
              profiel.minHcp = Math.max(profiel.minHcp, 5);
              profiel.maxHcp = Math.min(profiel.maxHcp, 10);
            } else if (niveau === 3) {
              // Preëmptief sprongtussenbod: minstens 7-kaart, 5-10 HCP
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 7);
              profiel.minHcp = Math.max(profiel.minHcp, 5);
              profiel.maxHcp = Math.min(profiel.maxHcp, 10);
            } else {
              // Standaard volgbod (niveau 1 of 2): minstens 5-kaart, 10+ HCP
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 5);
              profiel.minHcp = Math.max(profiel.minHcp, 10);
            }
          }
        } else if (kleur) {
          // Bod door medespeler of partner van openaar
          laatsteKleurBod = { speler, kleur, niveau };
          if (!profiel.genoemdeKleuren.includes(kleur)) {
            profiel.genoemdeKleuren.push(kleur);
          }
          if (niveau === 1) {
            profiel.minHcp = Math.max(profiel.minHcp, 6);
            if (kleur === Kleur.Schoppen || kleur === Kleur.Harten) {
              profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 4);
            }
          } else if (
            openingsBieder &&
            speler !== openingsBieder &&
            profielen[openingsBieder].genoemdeKleuren.includes(kleur) &&
            niveau <= 3
          ) {
            profiel.minKleurlengtes[kleur] = Math.max(profiel.minKleurlengtes[kleur], 3);
            profiel.minHcp = Math.max(profiel.minHcp, 6);
          }
        }
      }
    }
  }

  biedProfielenCache.set(biedingen, { length: biedingen.length, profielen });
  return profielen;
}

function kaartHcpWaarde(rang: Rang): number {
  switch (rang) {
    case Rang.Aas:
      return 4;
    case Rang.Heer:
      return 3;
    case Rang.Vrouw:
      return 2;
    case Rang.Boer:
      return 1;
    default:
      return 0;
  }
}

/**
 * Berekent de statistisch verwachte kleurlengtes en HCP voor de onbekende spelers
 * gegeven de kaarten die bekend zijn (bijv. eigen hand + dummy), het biedverloop
 * en optioneel de reeds gespeelde slagen (voor renonce- en HCP-aftrek).
 */
export function berekenWaarschijnlijkhedenOnbekendeKaarten(
  opties: HandtellingOpties,
  gespeeldeSlagenArg?: readonly GespeeldeSlagInfo[]
): HandtellingResultaat {
  const { bekendeKaarten, bekendeSpelers, biedverloop = [] } = opties;
  const effectieveSlagen = gespeeldeSlagenArg ?? opties.gespeeldeSlagen ?? [];

  const profielen = kloonBiedProfielen(leidProfielenAfUitBiedverloop(biedverloop));

  const gespeeldeKaartSleutels = new Set<string>();
  const verwerkteSpelerKaarten = new Set<string>();
  const renonces: Record<Speler, Record<Kleur, boolean>> = {
    north: { [Kleur.Schoppen]: false, [Kleur.Harten]: false, [Kleur.Ruiten]: false, [Kleur.Klaveren]: false },
    east: { [Kleur.Schoppen]: false, [Kleur.Harten]: false, [Kleur.Ruiten]: false, [Kleur.Klaveren]: false },
    south: { [Kleur.Schoppen]: false, [Kleur.Harten]: false, [Kleur.Ruiten]: false, [Kleur.Klaveren]: false },
    west: { [Kleur.Schoppen]: false, [Kleur.Harten]: false, [Kleur.Ruiten]: false, [Kleur.Klaveren]: false },
  };
  const gespeeldInKleurDoorSpeler: Record<Speler, Record<Kleur, number>> = {
    north: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    east: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    south: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    west: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
  };
  const getoondeHcp: Record<Speler, number> = {
    north: 0,
    east: 0,
    south: 0,
    west: 0,
  };

  for (const slag of effectieveSlagen) {
    if (slag.kaarten && slag.kaarten.length > 0) {
      for (const item of slag.kaarten) {
        const sleutel = `${item.kaart.kleur}:${item.kaart.rang}`;
        gespeeldeKaartSleutels.add(sleutel);

        if (slag.voorgespeeldeKleur && item.kaart.kleur !== slag.voorgespeeldeKleur) {
          renonces[item.speler][slag.voorgespeeldeKleur] = true;
          profielen[item.speler].maxKleurlengtes[slag.voorgespeeldeKleur] = 0;
        }

        const spelerKaartSleutel = `${item.speler}:${sleutel}`;
        if (!verwerkteSpelerKaarten.has(spelerKaartSleutel)) {
          verwerkteSpelerKaarten.add(spelerKaartSleutel);
          gespeeldInKleurDoorSpeler[item.speler][item.kaart.kleur] += 1;
          getoondeHcp[item.speler] += kaartHcpWaarde(item.kaart.rang);
        }
      }
    } else if (slag.winnendeKaart) {
      gespeeldeKaartSleutels.add(`${slag.winnendeKaart.kleur}:${slag.winnendeKaart.rang}`);
    }
  }

  // Filter kaarten die reeds bekend of al gespeeld zijn
  const bekendeSleutels = new Set<string>(
    bekendeKaarten.map((bk) => `${bk.kleur}:${bk.rang}`)
  );
  const onbekendeKaarten = COMPLEET_SPEL.filter((k) => {
    const sleutel = `${k.kleur}:${k.rang}`;
    return !gespeeldeKaartSleutels.has(sleutel) && !bekendeSleutels.has(sleutel);
  });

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

  // Verdeel de kaarten per kleur over de niet-renoncerende onbekende spelers
  for (const kleur of ALLE_KLEUREN) {
    const totaalInKleur = restInKleur[kleur];
    if (totaalInKleur === 0) continue;

    const mogelijkeSpelers = onbekendeSpelers.filter((sp) => !renonces[sp][kleur]);
    if (mogelijkeSpelers.length === 0) continue;

    if (mogelijkeSpelers.length === 1) {
      verwachteKleurLengtes[mogelijkeSpelers[0]][kleur] = totaalInKleur;
      continue;
    }

    const resterendMinVoorSpeler = (sp: Speler) =>
      Math.max(0, (profielen[sp].minKleurlengtes[kleur] || 0) - gespeeldInKleurDoorSpeler[sp][kleur]);

    // Voor meerdere niet-renoncerende onbekende spelers (bijv. East en West)
    const somMinimum = mogelijkeSpelers.reduce(
      (sum, sp) => sum + resterendMinVoorSpeler(sp),
      0
    );

    for (const speler of mogelijkeSpelers) {
      const minLengte = resterendMinVoorSpeler(speler);
      if (somMinimum > 0) {
        if (minLengte > 0) {
          const residu = Math.max(0, totaalInKleur - somMinimum);
          const aandeel = minLengte + residu * (minLengte / Math.max(1, somMinimum));
          verwachteKleurLengtes[speler][kleur] = Math.min(totaalInKleur, Number(aandeel.toFixed(1)));
        } else {
          const andereSpeler = mogelijkeSpelers.find((s) => s !== speler)!;
          const andereMin = resterendMinVoorSpeler(andereSpeler);
          const toebedeeldAanAnder = Math.min(
            totaalInKleur,
            Math.max(andereMin, andereMin + Math.max(0, totaalInKleur - andereMin) * 0.5)
          );
          verwachteKleurLengtes[speler][kleur] = Number(
            Math.max(0, totaalInKleur - toebedeeldAanAnder).toFixed(1)
          );
        }
      } else {
        verwachteKleurLengtes[speler][kleur] = Number(
          (totaalInKleur / mogelijkeSpelers.length).toFixed(1)
        );
      }
    }
  }

  // HCP schatting per onbekende speler (met aftrek van reeds getoonde honneurs
  // én exacte 40-HCP-behoudswet over alle nog onbekende kaarten — Rood 09 deel 1)
  const resterendOnbekendHcp = onbekendeKaarten.reduce(
    (sum, kaart) => sum + kaartHcpWaarde(kaart.rang),
    0
  );

  for (const speler of onbekendeSpelers) {
    const profiel = profielen[speler];
    const basisGeschat =
      profiel.minHcp === 0 && profiel.maxHcp <= 11
        ? Math.min(6, profiel.maxHcp)
        : Math.round((profiel.minHcp + Math.min(profiel.maxHcp, 20)) / 2);
    const getoond = getoondeHcp[speler] ?? 0;
    const min = Math.max(0, profiel.minHcp - getoond);
    const max = Math.max(min, Math.max(0, profiel.maxHcp - getoond));
    const geschat = Math.max(min, Math.min(max, Math.max(0, basisGeschat - getoond)));
    verwachteHcp[speler] = {
      min,
      max,
      geschat,
    };
  }

  if (onbekendeSpelers.length === 1) {
    const sp = onbekendeSpelers[0];
    if (verwachteHcp[sp].min <= resterendOnbekendHcp) {
      verwachteHcp[sp] = {
        min: resterendOnbekendHcp,
        max: resterendOnbekendHcp,
        geschat: resterendOnbekendHcp,
      };
    }
  } else if (onbekendeSpelers.length === 2) {
    const [sp1, sp2] = onbekendeSpelers;
    const h1 = verwachteHcp[sp1];
    const h2 = verwachteHcp[sp2];

    if (h1.min + h2.min <= resterendOnbekendHcp) {
      const clampedMax1 = Math.min(resterendOnbekendHcp, h1.max);
      const clampedMax2 = Math.min(resterendOnbekendHcp, h2.max);
      const max1 = Math.min(clampedMax1, Math.max(0, resterendOnbekendHcp - h2.min));
      const min1 = Math.min(max1, Math.max(h1.min, Math.max(0, resterendOnbekendHcp - clampedMax2)));
      const max2 = Math.min(clampedMax2, Math.max(0, resterendOnbekendHcp - min1));
      const min2 = Math.min(max2, Math.max(h2.min, Math.max(0, resterendOnbekendHcp - max1)));

      const geschat1 = Math.max(min1, Math.min(max1, h1.geschat));
      const geschat2 = Math.max(min2, Math.min(max2, resterendOnbekendHcp - geschat1));

      verwachteHcp[sp1] = { min: min1, max: max1, geschat: geschat1 };
      verwachteHcp[sp2] = { min: min2, max: max2, geschat: geschat2 };
    }
  }

  return {
    profielen,
    onbekendeKaarten,
    onbekendeSpelers,
    verwachteKleurLengtes,
    verwachteHcp,
  };
}
