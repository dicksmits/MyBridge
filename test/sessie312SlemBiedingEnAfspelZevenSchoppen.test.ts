import { describe, it, expect } from 'vitest';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import {
  bepaalBiedContext,
  bepaalBieding,
  getActiefJsonSysteem,
} from '../src/engine/biddingEngine';
import { resolveBiddingRuleAndFamilyInfo } from '../src/engine/bridge/biddingRuleCatalog';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { evalueerSpeelKaartSync, type GespeeldeSlagInfo } from '../src/engine/ai/playPipeline';
import {
  berekenSpeelplanTraceOverzicht,
  type PlanVanAanpak,
} from '../src/engine/ai/planVanAanpak';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';

type BiedingMetSpeler = Bieding & { speler: Speler };

const BOARD8_PBN =
  'N:J83.JT.KJ7.Q8754 A72.76.A984.K963 .Q98432.QT32.JT2 KQT9654.AK5.65.A';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const RANG_VOLGORDE: readonly Rang[] = [
  Rang.Twee,
  Rang.Drie,
  Rang.Vier,
  Rang.Vijf,
  Rang.Zes,
  Rang.Zeven,
  Rang.Acht,
  Rang.Negen,
  Rang.Tien,
  Rang.Boer,
  Rang.Vrouw,
  Rang.Heer,
  Rang.Aas,
];

function winnaarVanSlag(
  kaarten: ReadonlyArray<{ speler: Speler; kaart: Kaart }>,
  troef: Kleur
): { speler: Speler; kaart: Kaart } {
  let beste = kaarten[0];
  for (let i = 1; i < kaarten.length; i++) {
    const kand = kaarten[i];
    const besteTroef = beste.kaart.kleur === troef;
    const kandTroef = kand.kaart.kleur === troef;
    if (kandTroef && !besteTroef) {
      beste = kand;
    } else if (
      kand.kaart.kleur === beste.kaart.kleur &&
      RANG_VOLGORDE.indexOf(kand.kaart.rang) > RANG_VOLGORDE.indexOf(beste.kaart.rang)
    ) {
      beste = kand;
    }
  }
  return beste;
}

function simuleerVolledigeVeiling(
  deal: Deal,
  dealer: Speler,
  systeem: string | BiedSysteem
): {
  calls: BiedingMetSpeler[];
  regelIds: string[];
  contract: { niveau: number; kleur: BiedKleur; leider: Speler } | null;
} {
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  const startIdx = volgorde.indexOf(dealer);
  const calls: BiedingMetSpeler[] = [];
  const regelIds: string[] = [];
  let pasStreak = 0;
  let heeftBod = false;

  for (let stap = 0; stap < 48; stap++) {
    const sp = volgorde[(startIdx + stap) % 4];
    const ctx = bepaalBiedContext(calls, { speler: sp, dealer });
    const res = bepaalBieding(deal[sp], ctx, systeem);
    calls.push({ ...res.bod, speler: sp });
    regelIds.push(res.analyse.herkomst.regelId ?? '');
    if (res.bod.type === BodType.Pas) {
      pasStreak++;
      if ((heeftBod && pasStreak >= 3) || (!heeftBod && pasStreak >= 4)) break;
    } else {
      heeftBod = true;
      pasStreak = 0;
    }
  }

  let laatsteBod: { niveau: number; kleur: BiedKleur; speler: Speler } | null = null;
  for (const c of calls) {
    if (c.type === BodType.Bod && c.niveau !== undefined && c.kleur !== undefined) {
      laatsteBod = { niveau: c.niveau, kleur: c.kleur, speler: c.speler };
    }
  }
  if (!laatsteBod) return { calls, regelIds, contract: null };

  const isNs = laatsteBod.speler === 'north' || laatsteBod.speler === 'south';
  const eersteInKleur = calls.find(
    (c) =>
      c.type === BodType.Bod &&
      c.kleur === laatsteBod.kleur &&
      (c.speler === 'north' || c.speler === 'south') === isNs
  );

  return {
    calls,
    regelIds,
    contract: {
      niveau: laatsteBod.niveau,
      kleur: laatsteBod.kleur,
      leider: eersteInKleur?.speler ?? laatsteBod.speler,
    },
  };
}

function simuleerVolledigAfspelMetPlan(
  dealOrig: Deal,
  contractStr: '4S' | '7S',
  uitkomst: Kaart,
  opties?: { forceerNoordTroeftDerdeHarten?: boolean }
): {
  ewSlagen: number;
  slagen: GespeeldeSlagInfo[];
} {
  const niveau = contractStr === '7S' ? 7 : 4;
  const deal: Deal = {
    north: [...dealOrig.north],
    east: [...dealOrig.east],
    south: [...dealOrig.south],
    west: [...dealOrig.west],
  };
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  let uitkomer: Speler = 'north';
  const slagen: GespeeldeSlagInfo[] = [];
  let ewSlagen = 0;

  for (let t = 1; t <= 13; t++) {
    const slagSpelers: Array<{ speler: Speler; kaart: Kaart }> = [];
    for (let p = 0; p < 4; p++) {
      const sp = volgorde[(volgorde.indexOf(uitkomer) + p) % 4];
      const hand = deal[sp];
      const gevraagdeKleur = slagSpelers[0]?.kaart.kleur;
      const legale =
        gevraagdeKleur && hand.some((c) => c.kleur === gevraagdeKleur)
          ? hand.filter((c) => c.kleur === gevraagdeKleur)
          : hand;

      let gekozen: Kaart;
      if (t === 1 && p === 0) {
        const match = legale.find(
          (c) => c.kleur === uitkomst.kleur && c.rang === uitkomst.rang
        );
        if (!match) throw new Error('Uitkomstkaart niet gevonden in Noord');
        gekozen = match;
      } else if (
        opties?.forceerNoordTroeftDerdeHarten &&
        sp === 'north' &&
        p === 1 &&
        gevraagdeKleur === Kleur.Harten &&
        !hand.some((c) => c.kleur === Kleur.Harten) &&
        hand.some((c) => c.kleur === Kleur.Schoppen && c.rang === Rang.Acht)
      ) {
        // Test ook expliciet het referentiescenario uit de opdracht: Noord troeft ♥ met ♠8, Oost overtroeft met ♠A
        gekozen = k(Kleur.Schoppen, Rang.Acht);
      } else {
        let plan: PlanVanAanpak | undefined;
        if (sp === 'west' || sp === 'east') {
          const overzicht = berekenSpeelplanTraceOverzicht({
            contract: {
              niveau,
              kleur: Kleur.Schoppen,
              isSansAtout: false,
              leider: 'west',
              gedoubleerd: false,
            },
            leiderHand: deal.west,
            dummyHand: deal.east,
            dummyPositie: 'east',
            gespeeldeSlagen: slagen,
            gespeeldeKaarten: slagSpelers.map((x) => x.kaart),
          });
          plan = {
            contractNiveau: overzicht.contractNiveau,
            troef: overzicht.troef,
            isSansAtout: overzicht.isSansAtout,
            leider: overzicht.leider,
            benodigdeSlagen: overzicht.benodigdeSlagen,
            ddsVerwachteSlagen: overzicht.totalePotentieleSlagen,
            totaleDirecteSlagen: overzicht.vasteSlagen,
            totalePotentieleSlagen: overzicht.totalePotentieleSlagen,
            kleurPlannen: overzicht.kleurPlannen,
            primaireKleur: overzicht.primaireKleur,
            troefTrekkenNodig: overzicht.troefTrekkenNodig,
            strategieSamenvatting: overzicht.strategieSamenvatting,
            stapVoorStapDoelen: overzicht.stapVoorStapDoelen,
          };
        }

        const res = evalueerSpeelKaartSync({
          huidigeSlag: slagSpelers.map((x) => x.kaart),
          huidigeSlagSpelers: slagSpelers,
          legaleKaarten: legale,
          troef: Kleur.Schoppen,
          hand,
          positie: sp,
          dummy: deal.east,
          dummyPositie: 'east',
          leiderPositie: 'west',
          deal,
          gespeeldeSlagen: slagen,
          planVanAanpak: plan,
          contract: contractStr,
          trickNumber: t,
        });
        gekozen = res.kaart;
      }

      slagSpelers.push({ speler: sp, kaart: gekozen });
      deal[sp] = deal[sp].filter(
        (c) => !(c.kleur === gekozen.kleur && c.rang === gekozen.rang)
      );
    }

    const w = winnaarVanSlag(slagSpelers, Kleur.Schoppen);
    slagen.push({
      kaarten: slagSpelers,
      winnaar: w.speler,
      winnendeKaart: w.kaart,
      voorgespeeldeKleur: slagSpelers[0].kaart.kleur,
    });
    if (w.speler === 'west' || w.speler === 'east') {
      ewSlagen++;
    }
    uitkomer = w.speler;
  }

  return { ewSlagen, slagen };
}

describe('Sessie 312 (na alpha v0.302.0) — Slem-bieding (2♣ / 4♦ / 7♠) & Afspel naar 13 slagen (Board 8)', () => {
  const deal = parseDealFromPbn(BOARD8_PBN);

  it('1. Vraag a (Opening van West): West (18 HCP, 7-kaart ♠, 9 speelslagen, 4 LTC) opent sterk 2♣, met guardrail voor gewone 18 HCP 5/6-kaart handen', () => {
    const systemen = [
      'nbb-standaard-hoog-clubspelers',
      'standaard-vijfkaart-hoog',
      'nbb-biedermeijer-blauw',
      'nbb-biedermeijer-groen',
      'acol-standaard',
    ];

    for (const sysId of systemen) {
      const ctx = bepaalBiedContext([], { speler: 'west', dealer: 'west' });
      const opening = bepaalBieding(deal.west, ctx, sysId);
      expect(opening.bod, `${sysId}: West moet sterk 2♣ openen`).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });
      expect(opening.analyse.herkomst.regelId).toBe('opening-2c-sterk');
    }

    // Guardrail A: gewone 18 HCP 5-kaart ♠ blijft gewoon 1♠ openen
    const gewone18Met5Schoppen: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const ctxGuard = bepaalBiedContext([], { speler: 'west', dealer: 'west' });
    const guardOpening = bepaalBieding(
      gewone18Met5Schoppen,
      ctxGuard,
      'nbb-standaard-hoog-clubspelers'
    );
    expect(guardOpening.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Schoppen,
    });
  });

  it('2. Vraag b (Passiviteit van Oost & Slem-ladder naar 7♠): na 1♠ – 3♠ – 4♣ biedt Oost actief 4♦-controle en bereikt de slemveiling 7♠ (incl. 2♣-referentiepad en 6♥-afwijsguardrail)', () => {
    // A. Exacte PBN-situatie: na 1♠ – Pas – 3♠ – Pas – 4♣ – Pas geeft Oost controlebod 4♦ (NIET passief 4♠)
    const na4C: BiedingMetSpeler[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
    ];
    const ctxOost4C = bepaalBiedContext(na4C, { speler: 'east', dealer: 'west' });
    const bodOost = bepaalBieding(deal.east, ctxOost4C, 'nbb-standaard-hoog-clubspelers');
    expect(bodOost.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Ruiten,
    });
    expect(bodOost.analyse.herkomst.regelId).not.toMatch(/^forcing-vangnet-/);

    // B. Exact referentiepad uit opdracht: 2♣ – 2♦ – 2♠ – 3♠ – 4♣ – 4♦ – 4SA – 5♥ – 5SA – 6♦ – 6♥ – 7♠
    const refStappen: Array<{
      speler: Speler;
      verwacht: { niveau: number; kleur: BiedKleur };
    }> = [
      { speler: 'west', verwacht: { niveau: 2, kleur: BiedKleur.Schoppen } },
      { speler: 'east', verwacht: { niveau: 3, kleur: BiedKleur.Schoppen } },
      { speler: 'west', verwacht: { niveau: 4, kleur: BiedKleur.Klaveren } },
      { speler: 'east', verwacht: { niveau: 4, kleur: BiedKleur.Ruiten } },
      { speler: 'west', verwacht: { niveau: 4, kleur: BiedKleur.SansAtout } },
      { speler: 'east', verwacht: { niveau: 5, kleur: BiedKleur.Harten } },
      { speler: 'west', verwacht: { niveau: 5, kleur: BiedKleur.SansAtout } },
      { speler: 'east', verwacht: { niveau: 6, kleur: BiedKleur.Ruiten } },
      { speler: 'west', verwacht: { niveau: 6, kleur: BiedKleur.Harten } },
      { speler: 'east', verwacht: { niveau: 7, kleur: BiedKleur.Schoppen } },
    ];
    const callsRef: BiedingMetSpeler[] = [
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
    ];
    for (const stap of refStappen) {
      const ctx = bepaalBiedContext(callsRef, { speler: stap.speler, dealer: 'west' });
      const res = bepaalBieding(deal[stap.speler], ctx, 'nbb-standaard-hoog-clubspelers');
      expect(
        res.bod,
        `Referentiepad stap ${stap.speler} verwacht ${stap.verwacht.niveau}${stap.verwacht.kleur}`
      ).toMatchObject({
        type: BodType.Bod,
        niveau: stap.verwacht.niveau,
        kleur: stap.verwacht.kleur,
      });
      callsRef.push({ ...res.bod, speler: stap.speler });
      const tegenSpeler: Speler = stap.speler === 'west' ? 'north' : 'south';
      callsRef.push({ type: BodType.Pas, speler: tegenSpeler });
    }

    // C. Guardrail op 6♥-vraag: zonder ♥V én met 3-kaart ♥ (geen doubleton) wijst Oost af met 6♠
    const oostDrieKaartHartenZonderVrouw: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const callsVoor7S = callsRef.slice(0, callsRef.length - 2);
    const ctxGuard6H = bepaalBiedContext(callsVoor7S, { speler: 'east', dealer: 'west' });
    const afwijzing = bepaalBieding(
      oostDrieKaartHartenZonderVrouw,
      ctxGuard6H,
      'nbb-standaard-hoog-clubspelers'
    );
    expect(afwijzing.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 6,
      kleur: BiedKleur.Schoppen,
    });

    // D. Volledige veiling vanaf leeg bord in de RKCB-systemen bereikt groot slem 7♠ door West
    for (const sysId of [
      'nbb-standaard-hoog-clubspelers',
      'standaard-vijfkaart-hoog',
      'nbb-biedermeijer-blauw',
    ]) {
      const { contract } = simuleerVolledigeVeiling(deal, 'west', sysId);
      expect(contract, `${sysId}: eindcontract moet 7♠ door West zijn`).toEqual({
        niveau: 7,
        kleur: BiedKleur.Schoppen,
        leider: 'west',
      });
    }

    // E. Volledige B16 meertaligheid (NL / EN / FR) voor nieuwe slemregels
    const nieuweRegelIds = [
      'cuebid-vervolg-4d-na-4c',
      'rkcb-5sa-herenvraag-alle-keycards',
      'rkcb-6h-derde-ronde-vraag-schoppen',
      'rkcb-7s-accept-na-6h-vraag',
      'rkcb-6s-afwijzing-na-6h-vraag',
    ];
    const systeem = getActiefJsonSysteem();
    for (const id of nieuweRegelIds) {
      expect(resolveBiddingRuleAndFamilyInfo(id, systeem, 'nl'), `NL ${id}`).not.toBeNull();
      expect(resolveBiddingRuleAndFamilyInfo(id, systeem, 'en'), `EN ${id}`).not.toBeNull();
      expect(resolveBiddingRuleAndFamilyInfo(id, systeem, 'fr'), `FR ${id}`).not.toBeNull();
    }
  });

  it('3. Vraag c (Afspel-AI naar 13 slagen op Board 8): bewaart ♠A in dummy voor de ♥-introef en haalt 13 slagen in zowel 4♠ (♣4-uitkomst) als 7♠ (♥B-uitkomst)', () => {
    // Scenario 1: Exacte PBN-uitkomst ♣4 in 4♠ (met volledig PlanVanAanpak) -> 13 slagen
    const sim4S = simuleerVolledigAfspelMetPlan(deal, '4S', k(Kleur.Klaveren, Rang.Vier));
    expect(sim4S.ewSlagen).toBe(13);
    // Slag 2: West trekt één veiligheidsslags troef met ♠H en bewaart ♠A in de dummy (speelt ♠2 in Oost)
    expect(sim4S.slagen[1].kaarten?.[0].kaart).toMatchObject(k(Kleur.Schoppen, Rang.Heer));
    expect(sim4S.slagen[1].kaarten?.[2].kaart).toMatchObject(k(Kleur.Schoppen, Rang.Twee));

    // Scenario 2: Referentie-uitkomst ♥B in 7♠ waarbij Noord de derde ♥ troeft met ♠8 en Oost overtroeft met ♠A -> 13 slagen
    const sim7SMetOvertroef = simuleerVolledigAfspelMetPlan(
      deal,
      '7S',
      k(Kleur.Harten, Rang.Boer),
      { forceerNoordTroeftDerdeHarten: true }
    );
    expect(sim7SMetOvertroef.ewSlagen).toBe(13);
    // Controleer dat Oost de 3e harten daadwerkelijk met ♠A overtroeft wanneer Noord met ♠8 troeft
    const overtroefSlag = sim7SMetOvertroef.slagen.find(
      (s) =>
        s.voorgespeeldeKleur === Kleur.Harten &&
        (s.kaarten ?? []).some((x) => x.speler === 'north' && x.kaart.kleur === Kleur.Schoppen)
    );
    expect(overtroefSlag).toBeDefined();
    expect(
      (overtroefSlag?.kaarten ?? []).find((x) => x.speler === 'east')?.kaart
    ).toMatchObject(k(Kleur.Schoppen, Rang.Aas));

    // Scenario 3: Referentie-uitkomst ♥B in 7♠ met standaard tegenspel -> óók 13 slagen
    const sim7SStandaard = simuleerVolledigAfspelMetPlan(
      deal,
      '7S',
      k(Kleur.Harten, Rang.Boer)
    );
    expect(sim7SStandaard.ewSlagen).toBe(13);
  });
});
