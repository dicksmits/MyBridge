import { describe, expect, it } from 'vitest';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  berekenUitgeteldeVerdeling,
  type UitgeteldeVerdeling,
} from '../src/engine/ai/tactischeVerdeling';
import {
  kiesTactischeTieBreakerVoorPimc,
  evalueerKostelozeFalseCardBijGelijkeKaarten,
  STANDAARD_TACTISCHE_OPTIES,
} from '../src/engine/ai/tactischeTieBreaker';
import {
  evalueerMetPimc,
  type PimcKandidaatScore,
} from '../src/engine/ai/ddsStrategy';
import {
  evalueerSpeelKaartSync,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import {
  getCardPlayRuleById,
  getCardPlayRuleCatalog,
} from '../src/engine/play/cardPlayRuleCatalog';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 371 — Tactische Leerteksten: Kaart Bijspelen, Uittellen & False Cards', () => {
  describe('1. Uittellen van verdeling (tactischeVerdeling.ts)', () => {
    it('sluit de 13-kaarts verdeling via renonces en gespeelde ronden tot exacte grenzen in de 4e kleur', () => {
      // Zuid (leider) en Noord (dummy) zijn bekend; Oost en West hebben elk 6 kaarten over.
      // West heeft al renonce getoond in ♥ en ♦, en er zijn nog precies 4 ♠ en 5 ♣ onbekend (totaal 12 kaarten: 4♠, 2♥, 1♦, 5♣).
      // Omdat West 0♥ en 0♦ heeft en 6 kaarten overhoudt, moet West minstens 1♠ en minstens 2♣ hebben;
      // als Oost bovendien renonce toont in ♠, liggen Wests ♠ (=4) en ♣ (=2) én Oosts ♠ (=0), ♥ (=2), ♦ (=1), ♣ (=3) 100% exact vast!
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
      ];
      const noordHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
      ];

      // 7 eerder gespeelde slagen (28 kaarten) met bewezen renonces:
      // West renonce in ♥ en ♦; Oost renonce in ♠.
      const context: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: zuidHand,
        dummy: noordHand,
        legaleKaarten: zuidHand,
        huidigeSlag: [],
        troef: Kleur.Schoppen,
        contract: '4S',
        trickNumber: 8,
        gespeeldeSlagen: [
          // Slag 1 (♥): West bekent niet (renonce ♥)
          {
            winnaar: 'south',
            winnendeKaart: k(Kleur.Harten, Rang.Tien),
            voorgespeeldeKleur: Kleur.Harten,
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Twee) },
              { speler: 'north', kaart: k(Kleur.Harten, Rang.Twee) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Drie) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) },
            ],
          },
          // Slag 2 (♦): West bekent niet (renonce ♦)
          {
            winnaar: 'south',
            winnendeKaart: k(Kleur.Ruiten, Rang.Tien),
            voorgespeeldeKleur: Kleur.Ruiten,
            kaarten: [
              { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Tien) },
              { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Drie) },
              { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Twee) },
              { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Drie) },
            ],
          },
          // Slag 3 (♠): Oost bekent niet (renonce ♠)
          {
            winnaar: 'south',
            winnendeKaart: k(Kleur.Schoppen, Rang.Tien),
            voorgespeeldeKleur: Kleur.Schoppen,
            kaarten: [
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Tien) },
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Twee) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Vier) },
            ],
          },
          // Overige 4 slagen om precies 28 gespeelde kaarten te krijgen:
          // Onbekende kaarten over: ♠(4: B,9,8,7), ♥(2: B,9), ♦(1: V), ♣(5: 10,9,8,7,6) => totaal 12 kaarten
          {
            winnaar: 'south',
            winnendeKaart: k(Kleur.Schoppen, Rang.Zes),
            voorgespeeldeKleur: Kleur.Schoppen,
            kaarten: [
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Zes) },
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Vijf) },
            ],
          },
          {
            winnaar: 'north',
            winnendeKaart: k(Kleur.Harten, Rang.Acht),
            voorgespeeldeKleur: Kleur.Harten,
            kaarten: [
              { speler: 'north', kaart: k(Kleur.Harten, Rang.Acht) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Zeven) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Zes) },
              { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vier) },
            ],
          },
          {
            winnaar: 'north',
            winnendeKaart: k(Kleur.Ruiten, Rang.Boer),
            voorgespeeldeKleur: Kleur.Ruiten,
            kaarten: [
              { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Boer) },
              { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Negen) },
              { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Acht) },
              { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Zeven) },
            ],
          },
          {
            winnaar: 'east',
            winnendeKaart: k(Kleur.Ruiten, Rang.Zes),
            voorgespeeldeKleur: Kleur.Ruiten,
            kaarten: [
              { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Zes) },
              { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
              { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vijf) },
              { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vier) },
            ],
          },
        ],
      };

      const verdeling = berekenUitgeteldeVerdeling(context);

      // West: 0♥, 0♦, alle 4 onbekende ♠ => exact 4♠ en dus exact 6 - 4 = 2♣!
      expect(verdeling.bounds.west[Kleur.Harten]).toEqual({ min: 0, max: 0 });
      expect(verdeling.bounds.west[Kleur.Ruiten]).toEqual({ min: 0, max: 0 });
      expect(verdeling.bounds.west[Kleur.Schoppen]).toEqual({ min: 4, max: 4 });
      expect(verdeling.bounds.west[Kleur.Klaveren]).toEqual({ min: 2, max: 2 });

      // Oost: 0♠, alle 2♥, alle 1♦ => exact 6 - 3 = 3♣!
      expect(verdeling.bounds.east[Kleur.Schoppen]).toEqual({ min: 0, max: 0 });
      expect(verdeling.bounds.east[Kleur.Harten]).toEqual({ min: 2, max: 2 });
      expect(verdeling.bounds.east[Kleur.Ruiten]).toEqual({ min: 1, max: 1 });
      expect(verdeling.bounds.east[Kleur.Klaveren]).toEqual({ min: 3, max: 3 });

      // 4♠ door Zuid: verdediging heeft 1 slag (slag 7) behaald, heeft 4 slagen nodig voor down => nog 3 nodig
      expect(verdeling.downDoelVerdediging).toBe(3);
    });

    it('past de Regel van 11 toe op een 4e-van-boven SA-openingsuitkomst', () => {
      // 3SA door Zuid. West komt uit met ♠6 (4e van boven in SA).
      // Regel van 11: 11 - 6 = 5 hogere schoppen in Noord + Oost + Zuid samen.
      // Noord (dummy) heeft ♠V, ♠9 (2 hoger dan 6), Zuid heeft ♠A, ♠10 (2 hoger dan 6) => Oost heeft hooguit 1 kaart hoger dan ♠6!
      const noordDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const context: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: zuidHand,
        dummy: noordDummy,
        legaleKaarten: zuidHand.filter((c) => c.kleur === Kleur.Schoppen),
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Zes),
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Schoppen, Rang.Vijf),
        ],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zes) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vijf) },
        ],
        contract: '3NT',
        trickNumber: 1,
        gespeeldeSlagen: [],
      };

      const verdeling = berekenUitgeteldeVerdeling(context);
      expect(verdeling.uitkomstDeductie).toBeDefined();
      expect(verdeling.uitkomstDeductie?.uitkomer).toBe('west');
      expect(verdeling.uitkomstDeductie?.kleur).toBe(Kleur.Schoppen);
      expect(verdeling.uitkomstDeductie?.regelVanElfHogereBijPartnerVanUitkomer).toBe(1);
      expect(verdeling.uitkomstDeductie?.minOrigineleLengteUitkomer).toBeGreaterThanOrEqual(4);
    });

    it('valt veilig en foutloos terug bij tegenstrijdige bied- en renonce-informatie', () => {
      const biedverloop: Bid[] = [
        { type: BodType.Bod, speler: 'west', niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Bod, speler: 'north', niveau: 3, isSansAtout: true },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const hand = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Ruiten, Rang.Aas),
      ];
      const context: SpeelContext = {
        positie: 'north',
        leiderPositie: 'north',
        dummyPositie: 'south',
        hand,
        dummy: [
          k(Kleur.Harten, Rang.Heer),
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Ruiten, Rang.Heer),
        ],
        legaleKaarten: hand,
        huidigeSlag: [],
        biedverloop,
        contract: '3NT',
        trickNumber: 11,
        gespeeldeSlagen: [
          {
            winnaar: 'north',
            winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
            voorgespeeldeKleur: Kleur.Harten,
            kaarten: [
              { speler: 'north', kaart: k(Kleur.Harten, Rang.Vrouw) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Twee) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Drie) },
              { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Twee) }, // West renonce in ♥ ondanks 3♥-bod
            ],
          },
        ],
      };

      expect(() => berekenUitgeteldeVerdeling(context)).not.toThrow();
      const verdeling = berekenUitgeteldeVerdeling(context);
      expect(verdeling.bounds.west[Kleur.Harten]).toEqual({ min: 0, max: 0 });
    });
  });

  describe('2. Kaart bijspelen tie-breakers (honneurs redden, entrees & down-scenario)', () => {
    it('redt een kwetsbare honneur (♥H-x) door een vuiltje uit een dode kleur af te werpen bij gelijke PIMC-slagen', () => {
      const oostHand: Kaart[] = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const dummyNoord: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zes),
      ];
      const context: SpeelContext = {
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: oostHand,
        dummy: dummyNoord,
        legaleKaarten: oostHand,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Twee)],
        huidigeSlagSpelers: [
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Twee) },
        ],
        contract: '3NT',
        trickNumber: 10,
        gespeeldeSlagen: [],
      };

      const kandidaten: PimcKandidaatScore[] = [
        {
          kaart: k(Kleur.Harten, Rang.Vier),
          cardString: '♥4',
          verwachteSlagen: 2.0,
          kansContract: 0.5,
          equivalenteKaarten: [k(Kleur.Harten, Rang.Vier)],
          evaluatieStatus: 'exact',
        },
        {
          kaart: k(Kleur.Klaveren, Rang.Drie),
          cardString: '♣3',
          verwachteSlagen: 2.0,
          kansContract: 0.5,
          equivalenteKaarten: [k(Kleur.Klaveren, Rang.Drie)],
          evaluatieStatus: 'exact',
        },
      ];

      const verdeling = berekenUitgeteldeVerdeling(context);
      const res = kiesTactischeTieBreakerVoorPimc(
        kandidaten,
        context,
        verdeling,
        STANDAARD_TACTISCHE_OPTIES
      );

      expect(res.gekozen.kaart).toEqual(k(Kleur.Klaveren, Rang.Drie));
      expect(res.toegepasteRegelId).toBe('TAC_BIJSPEL_HONNEUR_REDDEN');
    });

    it('kiest bij gelijke PIMC-slagen en downDoel === 1 voor het veiligstellen van de down-slag met een meesterkaart', () => {
      // 4♠ door Zuid (doel 10 -> verdediging heeft 4 slagen nodig; heeft al 3 slagen -> downDoel = 1)
      const westHand: Kaart[] = [
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyNoord: Kaart[] = [
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
      ];
      const dummySlag = (winnaar: 'east' | 'west' | 'south', n: number) => ({
        winnaar,
        winnendeKaart: k(Kleur.Harten, (Rang.Aas as Rang)),
        voorgespeeldeKleur: Kleur.Harten,
        kaarten: [
          { speler: 'west' as const, kaart: k(Kleur.Harten, [Rang.Twee, Rang.Drie, Rang.Vier, Rang.Vijf, Rang.Zes, Rang.Zeven, Rang.Acht, Rang.Negen, Rang.Tien, Rang.Boer][n]) },
        ],
      });

      const context: SpeelContext = {
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: westHand,
        dummy: dummyNoord,
        legaleKaarten: westHand,
        huidigeSlag: [],
        troef: Kleur.Schoppen,
        contract: '4S',
        trickNumber: 11,
        gespeeldeSlagen: [
          dummySlag('west', 0),
          dummySlag('east', 1),
          dummySlag('west', 2),
          dummySlag('south', 3),
          dummySlag('south', 4),
          dummySlag('south', 5),
          dummySlag('south', 6),
          dummySlag('south', 7),
          dummySlag('south', 8),
          dummySlag('south', 9),
        ],
      };

      const kandidaten: PimcKandidaatScore[] = [
        {
          kaart: k(Kleur.Klaveren, Rang.Twee),
          cardString: '♣2',
          verwachteSlagen: 1.0,
          kansContract: 1.0,
          equivalenteKaarten: [k(Kleur.Klaveren, Rang.Twee)],
          evaluatieStatus: 'exact',
        },
        {
          kaart: k(Kleur.Ruiten, Rang.Aas),
          cardString: '♦A',
          verwachteSlagen: 1.0,
          kansContract: 1.0,
          equivalenteKaarten: [k(Kleur.Ruiten, Rang.Aas)],
          evaluatieStatus: 'exact',
        },
      ];

      const verdeling = berekenUitgeteldeVerdeling(context);
      expect(verdeling.downDoelVerdediging).toBe(1);
      const res = kiesTactischeTieBreakerVoorPimc(
        kandidaten,
        context,
        verdeling,
        STANDAARD_TACTISCHE_OPTIES
      );
      expect(res.gekozen.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
      expect(res.toegepasteRegelId).toBe('TAC_BIJSPEL_DOWN_SCENARIO');
    });

    it('overrulet NOOIT een bewezen DDS/PIMC-slagwinst buiten de marge (maxSlagMarge)', () => {
      const oostHand: Kaart[] = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const context: SpeelContext = {
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: oostHand,
        dummy: [
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Harten, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Zeven),
        ],
        legaleKaarten: oostHand,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Twee)],
        contract: '3NT',
        trickNumber: 11,
        gespeeldeSlagen: [],
      };

      // ♥4 heeft 0.10 slag méér dan ♣3 -> buiten maxSlagMarge (0.04) -> PIMC blijft 100% leidend!
      const kandidaten: PimcKandidaatScore[] = [
        {
          kaart: k(Kleur.Harten, Rang.Vier),
          cardString: '♥4',
          verwachteSlagen: 2.1,
          kansContract: 0.55,
          equivalenteKaarten: [k(Kleur.Harten, Rang.Vier)],
          evaluatieStatus: 'exact',
        },
        {
          kaart: k(Kleur.Klaveren, Rang.Drie),
          cardString: '♣3',
          verwachteSlagen: 2.0,
          kansContract: 0.55,
          equivalenteKaarten: [k(Kleur.Klaveren, Rang.Drie)],
          evaluatieStatus: 'exact',
        },
      ];

      const verdeling: UitgeteldeVerdeling = berekenUitgeteldeVerdeling(context);
      const res = kiesTactischeTieBreakerVoorPimc(
        kandidaten,
        context,
        verdeling,
        STANDAARD_TACTISCHE_OPTIES
      );
      expect(res.gekozen.kaart).toEqual(k(Kleur.Harten, Rang.Vier));
      expect(res.heeftTieBreakGewijzigd).toBe(false);
    });
  });

  describe('3. False cards & strikte vangrails (F1–F3)', () => {
    it('F1: leider wint in 4e hand met hoogste van gelijke honneurs (♠H uit ♠H-V) als kosteloze false card', () => {
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Aas),
      ];
      const dummyNoord: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const basisContext: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: zuidHand,
        dummy: dummyNoord,
        legaleKaarten: zuidHand.filter((c) => c.kleur === Kleur.Schoppen),
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Schoppen, Rang.Twee),
          k(Kleur.Schoppen, Rang.Boer),
        ],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Boer) },
        ],
        contract: '3NT',
        trickNumber: 2,
        gespeeldeSlagen: [],
      };

      // Met false cards aan -> ♠H (verbergt ♠V voor West)
      const fcAan = evalueerKostelozeFalseCardBijGelijkeKaarten(
        k(Kleur.Schoppen, Rang.Vrouw),
        basisContext.legaleKaarten,
        basisContext,
        'DECLARER',
        { actief: true, falseCards: true }
      );
      expect(fcAan?.kaart).toEqual(k(Kleur.Schoppen, Rang.Heer));
      expect(fcAan?.regelId).toBe('TAC_FALSE_CARD');

      // Ook in de volledige synchrone pipeline kiest leider ♠H, en met falseCards: false weer ♠V
      const syncAan = evalueerSpeelKaartSync({
        ...basisContext,
        tactischeOpties: { actief: true, falseCards: true },
      });
      expect(syncAan.kaart).toEqual(k(Kleur.Schoppen, Rang.Heer));

      const syncUit = evalueerSpeelKaartSync({
        ...basisContext,
        tactischeOpties: { actief: false },
      });
      expect(syncUit.kaart).toEqual(k(Kleur.Schoppen, Rang.Vrouw));
    });

    it('F1 regressie (Bord #15): false card met ♣A uit ♣A-H-2 behoudt dubbele positionele stop (♣H-2 tegenover ♣B-7)', () => {
      // Na Slag 1 (♣5-♣6-♣10-♣A) moet Zuid in Slag 2 nog steeds Oost als gevaarlijke hand herkennen
      // (Blauw 07) en dus via een kleine harten richting dummy snijden tegen Oost i.p.v. ♥B tegen West.
      const zuidNaSlag1: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const noordNaSlag1: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Zeven),
      ];

      const res = evalueerSpeelKaartSync({
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: zuidNaSlag1,
        dummy: noordNaSlag1,
        legaleKaarten: zuidNaSlag1,
        huidigeSlag: [],
        huidigeSlagSpelers: [],
        contract: '3NT',
        trickNumber: 2,
        gespeeldeSlagen: [
          {
            winnaar: 'south',
            winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
            voorgespeeldeKleur: Kleur.Klaveren,
            uitkomer: 'west',
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vijf) },
              { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Zes) },
              { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Tien) },
              { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Aas) },
            ],
          },
        ],
      });

      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect(res.kaart.rang).not.toBe(Rang.Boer);
    });

    it('Vangrail: verdediger speelt NOOIT een false card wanneer partner nog een signaal nodig heeft (slag 1–4 onder partner)', () => {
      const oostHand: Kaart[] = [
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const context: SpeelContext = {
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: oostHand,
        dummy: [
          k(Kleur.Harten, Rang.Zeven),
          k(Kleur.Harten, Rang.Zes),
          k(Kleur.Klaveren, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vijf),
        ],
        legaleKaarten: oostHand.filter((c) => c.kleur === Kleur.Harten),
        huidigeSlag: [
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Harten, Rang.Twee),
        ],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: k(Kleur.Harten, Rang.Aas) },
          { speler: 'north', kaart: k(Kleur.Harten, Rang.Twee) },
        ],
        signalSystem: 'STANDARD_HIGH_LOW',
        contract: '4S',
        troef: Kleur.Schoppen,
        trickNumber: 1,
        gespeeldeSlagen: [],
      };

      const fc = evalueerKostelozeFalseCardBijGelijkeKaarten(
        k(Kleur.Harten, Rang.Boer),
        context.legaleKaarten,
        context,
        'DEFENDER_RHO',
        { actief: true, falseCards: true }
      );
      expect(fc).toBeUndefined();
    });

    it('PIMC integreert tactische tie-breaking schakelbaar via tactischeOpties zonder crash', () => {
      const deal4: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        hand: [
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Schoppen, Rang.Vrouw),
          k(Kleur.Harten, Rang.Aas),
        ],
        dummy: [
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Harten, Rang.Heer),
          k(Kleur.Klaveren, Rang.Aas),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Schoppen, Rang.Vrouw),
        ],
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Schoppen, Rang.Twee),
          k(Kleur.Schoppen, Rang.Boer),
        ],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Boer) },
        ],
        contract: '3NT',
        trickNumber: 11,
        gespeeldeSlagen: [],
      };

      const metTactiek = evalueerMetPimc(deal4, {
        aantalWerelden: 6,
        seed: 371,
        tactischeOpties: { actief: true, falseCards: true },
      });
      const zonderTactiek = evalueerMetPimc(deal4, {
        aantalWerelden: 6,
        seed: 371,
        tactischeOpties: { actief: false },
      });

      expect(metTactiek.aanbevolenKaart).toEqual(k(Kleur.Schoppen, Rang.Heer));
      expect(metTactiek.tactischeRegelId).toBe('TAC_FALSE_CARD');
      expect(zonderTactiek.aanbevolenKaart).toBeDefined();
      expect(zonderTactiek.tactischeRegelId).toBeUndefined();
    });
  });

  describe('4. Drietalige registratie in CARD_PLAY_RULE_CATALOG (NL / EN / FR — B16)', () => {
    const nieuweRegels = [
      'TAC_BIJSPEL_HONNEUR_REDDEN',
      'TAC_BIJSPEL_TEMPO_ENTREE',
      'TAC_BIJSPEL_DOWN_SCENARIO',
      'TAC_UITTELLEN_VERDELING',
      'TAC_FALSE_CARD',
    ] as const;

    it('registreert alle 5 tactische regels met volledige en onderscheidende vertalingen in NL, EN en FR', () => {
      for (const id of nieuweRegels) {
        const nl = getCardPlayRuleById(id, 'nl');
        const en = getCardPlayRuleById(id, 'en');
        const fr = getCardPlayRuleById(id, 'fr');

        expect(nl, `${id} ontbreekt in NL`).toBeDefined();
        expect(en, `${id} ontbreekt in EN`).toBeDefined();
        expect(fr, `${id} ontbreekt in FR`).toBeDefined();

        expect(nl!.status).toBe('implemented');
        expect(nl!.implementedSession).toBe(371);
        expect(en!.name).not.toBe(nl!.name);
        expect(fr!.name).not.toBe(nl!.name);
        expect(en!.description).not.toBe(nl!.description);
        expect(fr!.description).not.toBe(nl!.description);
      }

      // Cataloguslengte blijft consistent over alle 3 talen
      expect(getCardPlayRuleCatalog('en').length).toBe(getCardPlayRuleCatalog('nl').length);
      expect(getCardPlayRuleCatalog('fr').length).toBe(getCardPlayRuleCatalog('nl').length);
    });
  });
});
