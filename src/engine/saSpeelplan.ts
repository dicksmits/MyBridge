import { Kleur, Rang, Speler, type Kaart } from '../types/cards';
import type { GespeeldeSlagInfo } from './ai/playPipeline';

export interface SASpeelplanInput {
  leiderHand: readonly Kaart[];
  dummyHand: readonly Kaart[];
  contractNiveau: number; // e.g. 3 for 3SA (needs 9 tricks)
  uitkomstKleur?: Kleur;
  gespeeldeSlagenAantal?: number;
  gespeeldeKaarten?: readonly Kaart[];
  gespeeldeSlagen?: readonly GespeeldeSlagInfo[];
  leiderPositie?: Speler;
  dummyPositie?: Speler;
}

export interface SASpeelplanResultaat {
  benodigdeSlagen: number;
  vasteSlagen: number;
  tekort: number;
  werkkleur: Kleur;
  aanbevolenActie: string;
  moetOphouden: boolean;
  aanbevolenKaartVoorHoldUp?: Kaart;
  regelNaam: string;
  toelichting: string;
}

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const ALLE_RANGEN_AFLOPEND: readonly Rang[] = [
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

function partnerVan(speler: Speler): Speler {
  switch (speler) {
    case 'north':
      return 'south';
    case 'south':
      return 'north';
    case 'east':
      return 'west';
    case 'west':
      return 'east';
  }
}

export function verzamelGespeeldeKaartenUitInput(
  gespeeldeKaarten: readonly Kaart[] = [],
  gespeeldeSlagen: readonly GespeeldeSlagInfo[] = []
): Kaart[] {
  const uniek = new Map<string, Kaart>();
  for (const k of gespeeldeKaarten) {
    uniek.set(`${k.kleur}:${k.rang}`, k);
  }
  for (const slag of gespeeldeSlagen) {
    if (slag.kaarten && slag.kaarten.length > 0) {
      for (const item of slag.kaarten) {
        uniek.set(`${item.kaart.kleur}:${item.kaart.rang}`, item.kaart);
      }
    } else if (slag.winnendeKaart) {
      uniek.set(
        `${slag.winnendeKaart.kleur}:${slag.winnendeKaart.rang}`,
        slag.winnendeKaart
      );
    }
  }
  return Array.from(uniek.values());
}

/**
 * Telt het aantal zekere (vaste) slagen in één kleur door van bovenaf te tellen vanaf de
 * hoogste nog niet gespeelde rang, én door vrijgespeelde lengteslagen mee te nemen zodra
 * de tegenpartij geen kaarten meer in deze kleur kan bezitten.
 */
export function telVasteSlagenInKleur(
  kleur: Kleur,
  leiderKaarten: readonly Kaart[],
  dummyKaarten: readonly Kaart[],
  gespeeldeKaarten: readonly Kaart[] = [],
  gespeeldeSlagen: readonly GespeeldeSlagInfo[] = []
): number {
  const leiderInKleur = leiderKaarten.filter((k) => k.kleur === kleur);
  const dummyInKleur = dummyKaarten.filter((k) => k.kleur === kleur);
  const eigenLengte = leiderInKleur.length;
  const dummyLengte = dummyInKleur.length;
  const maxHandLengte = Math.max(eigenLengte, dummyLengte);

  if (maxHandLengte === 0) return 0;

  const gecombineerdRangen = new Set<Rang>();
  for (const k of leiderInKleur) gecombineerdRangen.add(k.rang);
  for (const k of dummyInKleur) gecombineerdRangen.add(k.rang);

  const alleGespeeld = verzamelGespeeldeKaartenUitInput(
    gespeeldeKaarten,
    gespeeldeSlagen
  );
  const gespeeldInKleurRangen = new Set<Rang>();
  for (const k of alleGespeeld) {
    if (k.kleur === kleur && !gecombineerdRangen.has(k.rang)) {
      gespeeldInKleurRangen.add(k.rang);
    }
  }

  // Als de tegenpartij geen enkele kaart in deze kleur meer over heeft, zijn alle kaarten
  // in de langste hand gegarandeerde lengtewinnaars.
  const tegenpartijOver = Math.max(
    0,
    13 - eigenLengte - dummyLengte - gespeeldInKleurRangen.size
  );
  if (tegenpartijOver === 0) {
    return maxHandLengte;
  }

  let vaste = 0;
  for (const rang of ALLE_RANGEN_AFLOPEND) {
    if (gespeeldInKleurRangen.has(rang)) {
      continue;
    }
    if (gecombineerdRangen.has(rang)) {
      vaste += 1;
      if (vaste >= maxHandLengte) {
        break;
      }
    } else {
      break;
    }
  }

  return Math.min(vaste, maxHandLengte);
}

/**
 * Analyseert een Sans-Atout contract speelplan (Vaste slagen, Werkkleur, Ophouden / Hold-up).
 * Gebaseerd op NBB Biedermeijer Groen Lesbrief 9.
 */
export function analyseerSASpeelplan(input: SASpeelplanInput): SASpeelplanResultaat {
  const {
    leiderHand,
    dummyHand,
    contractNiveau,
    uitkomstKleur,
    gespeeldeSlagenAantal,
    gespeeldeKaarten = [],
    gespeeldeSlagen = [],
    leiderPositie,
    dummyPositie,
  } = input;

  const effectiefGespeeldeSlagenAantal =
    gespeeldeSlagenAantal ?? gespeeldeSlagen.length;
  const benodigdeSlagen = contractNiveau + 6;
  const alleGespeeld = verzamelGespeeldeKaartenUitInput(
    gespeeldeKaarten,
    gespeeldeSlagen
  );

  const dummySeatVoorPlan =
    leiderPositie !== undefined
      ? dummyPositie ?? partnerVan(leiderPositie)
      : undefined;
  const doorVerdedigerAangevallen = new Set<Kleur>();
  if (uitkomstKleur !== undefined) {
    doorVerdedigerAangevallen.add(uitkomstKleur);
  }
  if (leiderPositie && dummySeatVoorPlan) {
    for (const slag of gespeeldeSlagen) {
      const uitkomer = slag.uitkomer ?? slag.kaarten?.[0]?.speler;
      if (uitkomer && uitkomer !== leiderPositie && uitkomer !== dummySeatVoorPlan) {
        doorVerdedigerAangevallen.add(slag.voorgespeeldeKleur);
      }
    }
  }

  let vasteSlagen = 0;
  const kleurPotentieel: Record<
    Kleur,
    {
      vaste: number;
      potentieel: number;
      extra: number;
      lengte: number;
      maxHandLengte: number;
      ontbrekendeTop: number;
    }
  > = {
    [Kleur.Schoppen]: { vaste: 0, potentieel: 0, extra: 0, lengte: 0, maxHandLengte: 0, ontbrekendeTop: 0 },
    [Kleur.Harten]: { vaste: 0, potentieel: 0, extra: 0, lengte: 0, maxHandLengte: 0, ontbrekendeTop: 0 },
    [Kleur.Ruiten]: { vaste: 0, potentieel: 0, extra: 0, lengte: 0, maxHandLengte: 0, ontbrekendeTop: 0 },
    [Kleur.Klaveren]: { vaste: 0, potentieel: 0, extra: 0, lengte: 0, maxHandLengte: 0, ontbrekendeTop: 0 },
  };

  const verzamelGespeeldInKleurRangen = (
    kleur: Kleur,
    gecombineerd: readonly Kaart[]
  ): Set<Rang> => {
    const inHanden = new Set<Rang>(gecombineerd.map((k) => k.rang));
    const gespeeldRangen = new Set<Rang>();
    for (const k of alleGespeeld) {
      if (k.kleur === kleur && !inHanden.has(k.rang)) {
        gespeeldRangen.add(k.rang);
      }
    }
    return gespeeldRangen;
  };

  const handHeeftBuitenEntree = (
    doelHand: readonly Kaart[],
    sluitUitKleur: Kleur
  ): boolean => {
    for (const andere of ALLE_KLEUREN) {
      if (andere === sluitUitKleur) continue;
      const doelInAndere = doelHand.filter((k) => k.kleur === andere);
      if (doelInAndere.length === 0) continue;
      const gecombineerdAndere = [
        ...leiderHand.filter((k) => k.kleur === andere),
        ...dummyHand.filter((k) => k.kleur === andere),
      ];
      const gespeeldAndere = verzamelGespeeldInKleurRangen(andere, gecombineerdAndere);
      const hoogsteOnbespeeld = ALLE_RANGEN_AFLOPEND.find((r) => !gespeeldAndere.has(r));
      if (hoogsteOnbespeeld && doelInAndere.some((k) => k.rang === hoogsteOnbespeeld)) {
        return true;
      }
    }
    return false;
  };

  for (const kleur of ALLE_KLEUREN) {
    const leiderInKleur = leiderHand.filter((k) => k.kleur === kleur);
    const dummyInKleur = dummyHand.filter((k) => k.kleur === kleur);
    const gecombineerd = [...leiderInKleur, ...dummyInKleur];
    const lengte = gecombineerd.length;
    const maxHandLengte = Math.max(leiderInKleur.length, dummyInKleur.length);
    kleurPotentieel[kleur].lengte = lengte;
    kleurPotentieel[kleur].maxHandLengte = maxHandLengte;

    const vaste = telVasteSlagenInKleur(
      kleur,
      leiderInKleur,
      dummyInKleur,
      alleGespeeld,
      gespeeldeSlagen
    );
    vasteSlagen += vaste;
    kleurPotentieel[kleur].vaste = vaste;

    const heeftAas = gecombineerd.some((k) => k.rang === Rang.Aas);
    const heeftHeer = gecombineerd.some((k) => k.rang === Rang.Heer);
    const heeftVrouw = gecombineerd.some((k) => k.rang === Rang.Vrouw);
    const heeftBoer = gecombineerd.some((k) => k.rang === Rang.Boer);
    const heeftTien = gecombineerd.some((k) => k.rang === Rang.Tien);
    const aasGespeeld = alleGespeeld.some(
      (k) => k.kleur === kleur && k.rang === Rang.Aas
    );
    const heerGespeeld = alleGespeeld.some(
      (k) => k.kleur === kleur && k.rang === Rang.Heer
    );
    const gespeeldInKleurRangen = verzamelGespeeldInKleurRangen(kleur, gecombineerd);
    const gespeeldInKleur = gespeeldInKleurRangen.size;
    const tegenpartijOver = Math.max(0, 13 - lengte - gespeeldInKleur);

    // Bereken hoeveel aaneengesloten hogere kaarten de tegenpartij nog boven onze volgende topkaart bezit
    const gecombineerdRangenVoorTop = new Set<Rang>(gecombineerd.map((k) => k.rang));
    const onbespeeldeRangenVoorTop = ALLE_RANGEN_AFLOPEND.filter(
      (r) => !gespeeldInKleurRangen.has(r)
    );
    let topIdx = 0;
    while (
      topIdx < onbespeeldeRangenVoorTop.length &&
      gecombineerdRangenVoorTop.has(onbespeeldeRangenVoorTop[topIdx])
    ) {
      topIdx += 1;
    }
    let ontbrekendeTopVoorKleur = 0;
    while (
      topIdx < onbespeeldeRangenVoorTop.length &&
      !gecombineerdRangenVoorTop.has(onbespeeldeRangenVoorTop[topIdx])
    ) {
      ontbrekendeTopVoorKleur += 1;
      topIdx += 1;
    }
    kleurPotentieel[kleur].ontbrekendeTop = ontbrekendeTopVoorKleur;

    let potentieel = vaste;
    if (heeftAas && heeftVrouw && !heeftHeer && !heerGespeeld) {
      potentieel += 1; // Snit op de Heer
    }
    if (!heeftAas && !aasGespeeld && heeftHeer && heeftVrouw && maxHandLengte >= 3) {
      potentieel += heeftBoer ? 2 : 1; // Ontwikkelbare H-V(-B) door Aas uit te slaan
    } else if (
      !heeftAas &&
      !aasGespeeld &&
      !heeftHeer &&
      !heerGespeeld &&
      heeftVrouw &&
      heeftBoer &&
      heeftTien &&
      maxHandLengte >= 3
    ) {
      potentieel += 1; // Ontwikkelbare V-B-10
    }
    if (lengte >= 5 && tegenpartijOver > 0 && (maxHandLengte >= 4 || lengte >= 7)) {
      potentieel += lengte - 4; // Echte lengte-ontwikkeling (geen vlakke 3-3 verdeling)
    }

    // Sessie 334: Herken bijna-vrije kleuren nadat hogere honneurs zijn gevallen
    // (bijv. ♣B-10-6 na ♣A en ♣H met alleen ♣V nog uit, of ♥V-B-10 na ♥A):
    // wanneer er precies één hogere kaart bij de tegenpartij resteert boven onze topkaarten
    // én de lange hand via een buiten-entree (vaste nevenslag) bereikbaar blijft, levert het
    // uitslaan van die ene kaart directe extra slagen op.
    if (maxHandLengte >= 2 && tegenpartijOver > 0 && gespeeldInKleur > 0) {
      const gecombineerdRangen = gecombineerdRangenVoorTop;
      const onbespeeldeRangen = onbespeeldeRangenVoorTop;
      let idx = 0;
      while (idx < onbespeeldeRangen.length && gecombineerdRangen.has(onbespeeldeRangen[idx])) {
        idx += 1;
      }
      let ontbrekendeTop = 0;
      while (idx < onbespeeldeRangen.length && !gecombineerdRangen.has(onbespeeldeRangen[idx])) {
        ontbrekendeTop += 1;
        idx += 1;
      }
      let directNaTop = 0;
      while (idx < onbespeeldeRangen.length && gecombineerdRangen.has(onbespeeldeRangen[idx])) {
        directNaTop += 1;
        idx += 1;
      }

      if (ontbrekendeTop === 1 && directNaTop >= 1) {
        const langeHandHeeftEntree =
          leiderInKleur.length > dummyInKleur.length
            ? handHeeftBuitenEntree(leiderHand, kleur)
            : dummyInKleur.length > leiderInKleur.length
              ? handHeeftBuitenEntree(dummyHand, kleur)
              : handHeeftBuitenEntree(leiderHand, kleur) ||
                handHeeftBuitenEntree(dummyHand, kleur);

        if (langeHandHeeftEntree) {
          const maxVrijNaVerliezer = Math.max(0, maxHandLengte - vaste - 1);
          const bijnaVrijeExtra =
            tegenpartijOver === 1
              ? maxVrijNaVerliezer
              : Math.min(maxVrijNaVerliezer, directNaTop);
          potentieel = Math.max(potentieel, vaste + bijnaVrijeExtra);
        }
      } else if (maxHandLengte >= 3 && tegenpartijOver > 0 && tegenpartijOver < maxHandLengte) {
        // Sessie 356: Zekere lengteslag(en) vrij te spelen wanneer onze lange hand langer is
        // dan het totaal aantal resterende tegenpartijkaarten (bijv. ♠10-7-6 tegenover 2 vijandelijke schoppen)
        // en de lange hand via een buiten-entree (of eigen stopper) nog bereikbaar blijft.
        const langeHandHeeftEntree =
          leiderInKleur.length > dummyInKleur.length
            ? handHeeftBuitenEntree(leiderHand, kleur)
            : dummyInKleur.length > leiderInKleur.length
              ? handHeeftBuitenEntree(dummyHand, kleur)
              : handHeeftBuitenEntree(leiderHand, kleur) ||
                handHeeftBuitenEntree(dummyHand, kleur);
        if (langeHandHeeftEntree) {
          const zekereLengteSlagen = maxHandLengte - tegenpartijOver;
          potentieel = Math.max(potentieel, vaste + zekereLengteSlagen);
        }
      }
    }

    const begrensdPotentieel = Math.min(potentieel, maxHandLengte);
    kleurPotentieel[kleur].potentieel = begrensdPotentieel;
    kleurPotentieel[kleur].extra = Math.max(0, begrensdPotentieel - vaste);
  }

  let reedsBehaaldeSlagen = 0;
  if (leiderPositie && gespeeldeSlagen.length > 0) {
    const dummySeat = dummyPositie ?? partnerVan(leiderPositie);
    reedsBehaaldeSlagen = gespeeldeSlagen.filter(
      (s) => s.winnaar === leiderPositie || s.winnaar === dummySeat
    ).length;
  }

  const tekort = Math.max(0, benodigdeSlagen - reedsBehaaldeSlagen - vasteSlagen);

  // Kies werkkleur: kleur met hoogste ontwikkelingswaarde (extra slagen boven vaste slagen + potentieel),
  // waarbij kleuren die door verdedigers zijn aangevallen zonder lange eigen lengte worden gemeden als er alternatieven zijn
  // of zolang ze zelf geen zekere vaste slagen opleveren bij gebrek aan ontwikkeling elders.
  // Sessie 341 (Rood 04 — Communicatie): geef onder druk van een aangevallen kleur een duidelijke
  // tempovoorkeur aan een 1-verliezer werkkleur (bijv. H-V-B-10 zonder A) boven een 2-verliezer kleur
  // (bijv. V-B-10-9-8 zonder A en H) die de tegenpartij twee entrees/kansen geeft.
  const heeftEldersOntwikkeling = ALLE_KLEUREN.some(
    (k) => kleurPotentieel[k].extra > 0 || kleurPotentieel[k].potentieel >= 2
  );
  const heeftEldersExtra = ALLE_KLEUREN.some((k) => kleurPotentieel[k].extra > 0);
  const heeftEenVerliezerExtra = ALLE_KLEUREN.some(
    (k) =>
      !doorVerdedigerAangevallen.has(k) &&
      kleurPotentieel[k].extra > 0 &&
      kleurPotentieel[k].ontbrekendeTop === 1
  );
  const onderAanvalsDruk = doorVerdedigerAangevallen.size > 0;
  let werkkleur: Kleur = Kleur.Schoppen;
  let besteScore = -Infinity;
  for (const kleur of ALLE_KLEUREN) {
    const info = kleurPotentieel[kleur];
    if (info.lengte === 0) continue;
    const isVerdedigerKleurZonderLengte =
      doorVerdedigerAangevallen.has(kleur) &&
      info.maxHandLengte <= 3 &&
      (info.vaste === 0 || heeftEldersOntwikkeling);
    const effectieveExtra = tekort > 0 ? Math.min(info.extra, tekort) : info.extra;
    const tempoBonus =
      onderAanvalsDruk && !doorVerdedigerAangevallen.has(kleur) && info.extra > 0
        ? info.ontbrekendeTop === 1
          ? info.extra >= tekort && tekort > 0
            ? 14
            : 8
          : info.ontbrekendeTop >= 2 && heeftEenVerliezerExtra
            ? -8
            : 0
        : 0;
    const geenExtraStraf = heeftEldersExtra && info.extra === 0 ? 25 : 0;
    const score =
      effectieveExtra * 10 +
      Math.max(0, info.extra - effectieveExtra) * 2 +
      info.potentieel * 3 +
      info.vaste * 4 +
      info.maxHandLengte +
      tempoBonus -
      geenExtraStraf -
      (isVerdedigerKleurZonderLengte ? 15 : 0);
    if (score > besteScore) {
      besteScore = score;
      werkkleur = kleur;
    }
  }

  // Ophouden (Hold-up) regel (NBB Groen 9 + Rood 04 Regel van Zeven & switch-check):
  // Houd alleen op binnen 7 - gecombineerdeLengte ronden en niet wanneer een andere zijkleur wijd open ligt.
  let moetOphouden = false;
  if (uitkomstKleur !== undefined && tekort > 0) {
    const leiderKaartenUitkomst = leiderHand.filter((k) => k.kleur === uitkomstKleur);
    const dummyKaartenUitkomst = dummyHand.filter((k) => k.kleur === uitkomstKleur);
    const gecombineerdUitkomst = [...leiderKaartenUitkomst, ...dummyKaartenUitkomst];
    const rondenInUitkomst =
      gespeeldeSlagen.length > 0
        ? gespeeldeSlagen.filter((s) => s.voorgespeeldeKleur === uitkomstKleur).length
        : effectiefGespeeldeSlagenAantal;
    const beginLengteUitkomst = gecombineerdUitkomst.length + rondenInUitkomst * 2;
    const doelOphoudRonden = Math.max(0, 7 - beginLengteUitkomst);

    const heeftAasInUitkomst = gecombineerdUitkomst.some((k) => k.rang === Rang.Aas);
    const aasAlGespeeld = alleGespeeld.some(
      (k) => k.kleur === uitkomstKleur && k.rang === Rang.Aas
    );
    const heeftMeesterHeerInUitkomst =
      aasAlGespeeld && gecombineerdUitkomst.some((k) => k.rang === Rang.Heer);

    const totaalKaartenBekend = leiderHand.length + dummyHand.length;
    const heeftWijdOpenZijKleur = ALLE_KLEUREN.some((kl) => {
      if (kl === uitkomstKleur || kl === werkkleur) return false;
      const combKl = [
        ...leiderHand.filter((c) => c.kleur === kl),
        ...dummyHand.filter((c) => c.kleur === kl),
      ];
      if (totaalKaartenBekend < 14 && combKl.length === 0) return false;
      const gespeeldKl = verzamelGespeeldInKleurRangen(kl, combKl).size;
      const tegenpartijKl = Math.max(0, 13 - combKl.length - gespeeldKl);
      if (tegenpartijKl < 7) return false;
      const heeftA = combKl.some((c) => c.rang === Rang.Aas);
      const heeftH = combKl.some((c) => c.rang === Rang.Heer);
      const heeftV = combKl.some((c) => c.rang === Rang.Vrouw);
      const heeftB = combKl.some((c) => c.rang === Rang.Boer);
      const heeft10 = combKl.some((c) => c.rang === Rang.Tien);
      if (tegenpartijKl >= 8) {
        return !heeftA && !heeftH && !(heeftV && (heeftB || heeft10));
      }
      return !heeftA && !heeftH && !heeftV && !heeftB;
    });

    if (
      (heeftAasInUitkomst || heeftMeesterHeerInUitkomst) &&
      rondenInUitkomst < doelOphoudRonden &&
      !heeftWijdOpenZijKleur
    ) {
      moetOphouden = true;
    }
  }

  const aanbevolenActie = tekort === 0
    ? `Incasseer direct beschikbare vaste slagen (${vasteSlagen}).`
    : `Ontwikkel werkkleur ${werkkleur} om tekort van ${tekort} slag(en) te overbruggen.`;

  let regelNaam = 'SA-speelplan (NBB Groen 9)';
  let toelichting = `${vasteSlagen} vaste slagen, ${tekort} tekort — werkkleur ${werkkleur} ontwikkelen`;

  if (moetOphouden && uitkomstKleur) {
    regelNaam = 'Ophouden (Hold-up)';
    toelichting = `Aas in ${uitkomstKleur} ophouden in slag 1 of 2 om verbinding met tegenstanders te verbreken`;
  } else if (tekort === 0) {
    regelNaam = 'Oogsten (Vaste slagen incasseren)';
    toelichting = `Voldoende vaste slagen (${vasteSlagen}) beschikbaar; incasseer direct`;
  }

  return {
    benodigdeSlagen,
    vasteSlagen,
    tekort,
    werkkleur,
    aanbevolenActie,
    moetOphouden,
    regelNaam,
    toelichting,
  };
}
