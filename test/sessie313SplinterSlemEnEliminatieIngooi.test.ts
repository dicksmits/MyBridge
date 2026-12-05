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

const BOARD9_PBN =
  'N:JT2.2.K98732.T98 65.KJT965.A5.AQ7 Q974.7.QJT6.KJ62 AK83.AQ843.4.543';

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

function rangWaarde(r: Rang): number {
  return RANG_VOLGORDE.indexOf(r) + 2;
}

function bepaalSlagWinnaar(
  kaarten: Array<{ speler: Speler; kaart: Kaart }>,
  troef?: Kleur
): Speler {
  const voorgespeeld = kaarten[0]!.kaart.kleur;
  let beste = kaarten[0]!;
  for (let i = 1; i < kaarten.length; i++) {
    const kandidaat = kaarten[i]!;
    if (troef && kandidaat.kaart.kleur === troef && beste.kaart.kleur !== troef) {
      beste = kandidaat;
    } else if (
      kandidaat.kaart.kleur === beste.kaart.kleur &&
      rangWaarde(kandidaat.kaart.rang) > rangWaarde(beste.kaart.rang)
    ) {
      beste = kandidaat;
    } else if (
      !troef &&
      kandidaat.kaart.kleur === voorgespeeld &&
      beste.kaart.kleur !== voorgespeeld
    ) {
      beste = kandidaat;
    }
  }
  return beste.speler;
}

function formatBod(b: Bieding): string {
  if (b.type === BodType.Pas) return 'Pas';
  if (b.type === BodType.Double) return 'X';
  if (b.type === BodType.Redouble) return 'XX';
  const klMap: Record<BiedKleur, string> = {
    [BiedKleur.Klaveren]: '♣',
    [BiedKleur.Ruiten]: '♦',
    [BiedKleur.Harten]: '♥',
    [BiedKleur.Schoppen]: '♠',
    [BiedKleur.SansAtout]: 'SA',
  };
  return `${b.niveau}${b.kleur ? klMap[b.kleur] : ''}`;
}

function volgendeSpeler(s: Speler): Speler {
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  return volgorde[(volgorde.indexOf(s) + 1) % 4]!;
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
    const sp = volgorde[(startIdx + stap) % 4]!;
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

describe('Sessie 313 — Slem-bieding (4♦ Splinter → 6♥) & Afspel-AI (Eliminatie en Ingooi op Board 9)', () => {
  describe('Vraag 1: Bied-AI na 4♦-splinter van West', () => {
    it('accepteert met Oost (14 HP, 6-kaart ♥, ♦A5 zonder verspilde ♦-plaatjes en ♣AQ7) sleminteresse na 1♥ - 4♦ via 5♣ controlebod richting 6♥', () => {
      const deal = parseDealFromPbn(BOARD9_PBN);

      // Stap 1: Controleer dat Oost na Pas (N) - 1♥ (O) - Pas (Z) - 4♦ (W) - Pas (N) NIET afzwaait naar 4♥, maar 5♣ biedt
      const voorgeschiedenis: BiedingMetSpeler[] = [
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Ruiten, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      const ctxOost = bepaalBiedContext(voorgeschiedenis, {
        speler: 'east',
        dealer: 'north',
      });
      const resOost = bepaalBieding(
        deal.east,
        ctxOost,
        'nbb-standaard-hoog-clubspelers'
      );
      expect(formatBod(resOost.bod)).toBe('5♣');

      // Stap 2: Volledige veiling vanaf Noord deler bereikt 6♥ door Oost
      for (const sysId of ['nbb-standaard-hoog-clubspelers', 'standaard-vijfkaart-hoog']) {
        const res = simuleerVolledigeVeiling(deal, 'north', sysId);
        const bodStrings = res.calls.map(formatBod);
        expect(bodStrings).toContain('4♦');
        expect(bodStrings).not.toContain('4♥');
        expect(res.contract?.niveau).toBe(6);
        expect(res.contract?.kleur).toBe(BiedKleur.Harten);
        expect(res.contract?.leider).toBe('east');
      }
    });

    it('zwaait met Oost wél af naar 4♥ na 1♥ - 4♦ wanneer Oost 13-14 HP met verspilde ♦H/♦V achter de splinter heeft', () => {
      // Oost met ♠65 ♥KJT965 ♦KQ5 ♣A7 (13 HP, maar ♦KQ verspild tegenover singleton ♦)
      const oostMetVerspildeRuiten: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      const voorgeschiedenis: BiedingMetSpeler[] = [
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Ruiten, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];
      const ctxOost = bepaalBiedContext(voorgeschiedenis, {
        speler: 'east',
        dealer: 'north',
      });
      const resOost = bepaalBieding(
        oostMetVerspildeRuiten,
        ctxOost,
        'nbb-standaard-hoog-clubspelers'
      );
      expect(formatBod(resOost.bod)).toBe('4♥');
    });

    it('bevat volledige NL/EN/FR meertalige uitleg op de splinter-slemvervolgregels (B16)', () => {
      const systeem = getActiefJsonSysteem();
      for (const regelId of [
        'major-splinter-opener-5c-cue-na-1h-4d',
        'major-splinter-resp-6h-na-5c-cue',
        'major-splinter-resp-5h-afwijzing-na-5c-cue',
      ]) {
        for (const taal of ['nl', 'en', 'fr'] as const) {
          const info = resolveBiddingRuleAndFamilyInfo(regelId, systeem, taal);
          expect(info, `Regel ${regelId} in ${taal}`).not.toBeNull();
          expect(info?.ruleName.length ?? 0).toBeGreaterThan(5);
          expect(info?.description.length ?? 0).toBeGreaterThan(5);
        }
      }
    });
  });

  describe('Vraag 2: Afspel-AI in 6♥ op Board 9 (Eliminatie en Ingooi)', () => {
    it('elimineert eerst ♦ en ♠ vóórdat ♣ wordt aangespeeld, voert op de 4e ♠ een loser-on-loser ingooi uit en maakt 12 slagen (6♥)', () => {
      const basisDeal = parseDealFromPbn(BOARD9_PBN);
      const handen: Deal = {
        north: [...basisDeal.north],
        east: [...basisDeal.east],
        south: [...basisDeal.south],
        west: [...basisDeal.west],
      };

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [];
      let uitkomer: Speler = 'south';
      let owSlagen = 0;
      let nzSlagen = 0;

      let klaverenVroegtijdigGespeeldVoorEliminatie = false;
      let schoppenLoserOnLoserIngooiGezien = false;

      for (let slagNr = 1; slagNr <= 13; slagNr++) {
        const huidigeSlag: Array<{ speler: Speler; kaart: Kaart }> = [];
        let speler: Speler = uitkomer;

        for (let pos = 0; pos < 4; pos++) {
          const hand = handen[speler];
          const gevraagdeKleur = huidigeSlag[0]?.kaart.kleur;
          const legaleKaarten =
            gevraagdeKleur && hand.some((c) => c.kleur === gevraagdeKleur)
              ? hand.filter((c) => c.kleur === gevraagdeKleur)
              : hand;

          let gekozenKaart: Kaart;
          if (slagNr === 1 && pos === 0 && speler === 'south') {
            // Zuid komt uit met ♦V
            gekozenKaart = k(Kleur.Ruiten, Rang.Vrouw);
          } else {
            let plan: PlanVanAanpak | undefined;
            if (speler === 'east' || speler === 'west') {
              const overzicht = berekenSpeelplanTraceOverzicht({
                contract: {
                  niveau: 6,
                  kleur: Kleur.Harten,
                  isSansAtout: false,
                  leider: 'east',
                  gedoubleerd: false,
                },
                leiderHand: handen.east,
                dummyHand: handen.west,
                dummyPositie: 'west',
                gespeeldeSlagen,
                gespeeldeKaarten: huidigeSlag.map((x) => x.kaart),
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

            const evalRes = evalueerSpeelKaartSync({
              huidigeSlag: huidigeSlag.map((x) => x.kaart),
              huidigeSlagSpelers: huidigeSlag,
              legaleKaarten,
              troef: Kleur.Harten,
              hand,
              positie: speler,
              dummy: handen.west,
              dummyPositie: 'west',
              leiderPositie: 'east',
              deal: handen,
              gespeeldeSlagen,
              planVanAanpak: plan,
              contract: '6H',
              trickNumber: slagNr,
            });
            gekozenKaart = evalRes.kaart;
          }

          // Controleer dat Oost/West NIET zelf met ♣ voorspeelt zolang Oost nog ♦ of ♠ heeft of West nog ♠ heeft
          if (
            pos === 0 &&
            (speler === 'east' || speler === 'west') &&
            gekozenKaart.kleur === Kleur.Klaveren
          ) {
            const oostRuitenOfSchoppen = handen.east.filter(
              (c) => c.kleur === Kleur.Ruiten || c.kleur === Kleur.Schoppen
            ).length;
            const westRuitenOfSchoppen = handen.west.filter(
              (c) => c.kleur === Kleur.Ruiten || c.kleur === Kleur.Schoppen
            ).length;
            if (oostRuitenOfSchoppen > 0 || westRuitenOfSchoppen > 0) {
              klaverenVroegtijdigGespeeldVoorEliminatie = true;
            }
          }

          // Detecteer de 4e schoppen vanuit dummy West waarop Oost in 3e hand een verliezende klaveren afwerpt (loser-on-loser)
          if (
            speler === 'east' &&
            pos === 2 &&
            huidigeSlag[0]?.speler === 'west' &&
            huidigeSlag[0]?.kaart.kleur === Kleur.Schoppen &&
            gekozenKaart.kleur === Kleur.Klaveren
          ) {
            schoppenLoserOnLoserIngooiGezien = true;
          }

          huidigeSlag.push({ speler, kaart: gekozenKaart });
          handen[speler] = handen[speler].filter(
            (c) => !(c.kleur === gekozenKaart.kleur && c.rang === gekozenKaart.rang)
          );
          speler = volgendeSpeler(speler);
        }

        const winnaar = bepaalSlagWinnaar(huidigeSlag, Kleur.Harten);
        if (winnaar === 'east' || winnaar === 'west') {
          owSlagen++;
        } else {
          nzSlagen++;
        }

        gespeeldeSlagen.push({
          kaarten: huidigeSlag,
          winnaar,
          winnendeKaart: huidigeSlag.find((x) => x.speler === winnaar)!.kaart,
          voorgespeeldeKleur: huidigeSlag[0]!.kaart.kleur,
        });
        uitkomer = winnaar;
      }

      expect(klaverenVroegtijdigGespeeldVoorEliminatie).toBe(false);
      expect(schoppenLoserOnLoserIngooiGezien).toBe(true);
      expect(owSlagen).toBe(12);
      expect(nzSlagen).toBe(1);
    });

    it('maakt na de ♠V-ingooi 12 slagen zowel wanneer Zuid een ♣ in de vork terugspeelt als wanneer Zuid een ♦ in de dubbelrenonce terugspeelt (introever + afworp)', () => {
      for (const forceerZuidTerugspelNaIngooi of ['klaveren', 'ruiten'] as const) {
        const basisDeal = parseDealFromPbn(BOARD9_PBN);
        const handen: Deal = {
          north: [...basisDeal.north],
          east: [...basisDeal.east],
          south: [...basisDeal.south],
          west: [...basisDeal.west],
        };

        const gespeeldeSlagen: GespeeldeSlagInfo[] = [];
        let uitkomer: Speler = 'south';
        let owSlagen = 0;
        let ingooiSlagGewonnenDoorZuid = false;

        for (let slagNr = 1; slagNr <= 13; slagNr++) {
          const huidigeSlag: Array<{ speler: Speler; kaart: Kaart }> = [];
          let speler: Speler = uitkomer;

          for (let pos = 0; pos < 4; pos++) {
            const hand = handen[speler];
            const gevraagdeKleur = huidigeSlag[0]?.kaart.kleur;
            const legaleKaarten =
              gevraagdeKleur && hand.some((c) => c.kleur === gevraagdeKleur)
                ? hand.filter((c) => c.kleur === gevraagdeKleur)
                : hand;

            let gekozenKaart: Kaart;
            if (slagNr === 1 && pos === 0 && speler === 'south') {
              gekozenKaart = k(Kleur.Ruiten, Rang.Vrouw);
            } else if (
              ingooiSlagGewonnenDoorZuid &&
              pos === 0 &&
              speler === 'south'
            ) {
              ingooiSlagGewonnenDoorZuid = false;
              gekozenKaart =
                forceerZuidTerugspelNaIngooi === 'ruiten'
                  ? hand.find((c) => c.kleur === Kleur.Ruiten)!
                  : hand.find((c) => c.kleur === Kleur.Klaveren)!;
            } else {
              let plan: PlanVanAanpak | undefined;
              if (speler === 'east' || speler === 'west') {
                const overzicht = berekenSpeelplanTraceOverzicht({
                  contract: {
                    niveau: 6,
                    kleur: Kleur.Harten,
                    isSansAtout: false,
                    leider: 'east',
                    gedoubleerd: false,
                  },
                  leiderHand: handen.east,
                  dummyHand: handen.west,
                  dummyPositie: 'west',
                  gespeeldeSlagen,
                  gespeeldeKaarten: huidigeSlag.map((x) => x.kaart),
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

              const evalRes = evalueerSpeelKaartSync({
                huidigeSlag: huidigeSlag.map((x) => x.kaart),
                huidigeSlagSpelers: huidigeSlag,
                legaleKaarten,
                troef: Kleur.Harten,
                hand,
                positie: speler,
                dummy: handen.west,
                dummyPositie: 'west',
                leiderPositie: 'east',
                deal: handen,
                gespeeldeSlagen,
                planVanAanpak: plan,
                contract: '6H',
                trickNumber: slagNr,
              });
              gekozenKaart = evalRes.kaart;
            }

            huidigeSlag.push({ speler, kaart: gekozenKaart });
            handen[speler] = handen[speler].filter(
              (c) => !(c.kleur === gekozenKaart.kleur && c.rang === gekozenKaart.rang)
            );
            speler = volgendeSpeler(speler);
          }

          const winnaar = bepaalSlagWinnaar(huidigeSlag, Kleur.Harten);
          if (winnaar === 'east' || winnaar === 'west') {
            owSlagen++;
          } else if (
            winnaar === 'south' &&
            huidigeSlag[0]?.kaart.kleur === Kleur.Schoppen
          ) {
            ingooiSlagGewonnenDoorZuid = true;
          }

          gespeeldeSlagen.push({
            kaarten: huidigeSlag,
            winnaar,
            winnendeKaart: huidigeSlag.find((x) => x.speler === winnaar)!.kaart,
            voorgespeeldeKleur: huidigeSlag[0]!.kaart.kleur,
          });
          uitkomer = winnaar;
        }

        expect(owSlagen, `Scenario Zuid speelt ${forceerZuidTerugspelNaIngooi} na ingooi`).toBe(12);
      }
    });
  });
});
