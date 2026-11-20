import { describe, it, expect } from 'vitest';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import { Bid, BodType } from '../src/types/bidding';
import {
  leidProfielenAfUitBiedverloop,
  berekenWaarschijnlijkhedenOnbekendeKaarten,
} from '../src/engine/ai/handCounting';
import {
  genereerPlanVanAanpak,
  type PlanVanAanpak,
} from '../src/engine/ai/planVanAanpak';
import { RobotSpeler } from '../src/engine/players/robotPlayer';

describe('Sessie 66 — AI-Afspel: Handentelling (Veiling-prior) & Plan van Aanpak (DDS Dummy-analyse)', () => {
  // Testkaarten
  const sA: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Aas };
  const sK: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Heer };
  const sQ: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Vrouw };
  const sJ: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Boer };
  const s10: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Tien };
  const s2: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Twee };
  const s3: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Drie };
  const s4: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Vier };

  const hA: Kaart = { kleur: Kleur.Harten, rang: Rang.Aas };
  const hK: Kaart = { kleur: Kleur.Harten, rang: Rang.Heer };
  const hQ: Kaart = { kleur: Kleur.Harten, rang: Rang.Vrouw };
  const h2: Kaart = { kleur: Kleur.Harten, rang: Rang.Twee };
  const h3: Kaart = { kleur: Kleur.Harten, rang: Rang.Drie };

  const dA: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Aas };
  const dK: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Heer };
  const d2: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Twee };

  const cA: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Aas };
  const cK: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Heer };
  const c2: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Twee };

  describe('1. Handentelling & Veiling-prior (handCounting.ts)', () => {
    it('leidt correcte min/max lengtes en HCP-grenzen af uit het biedverloop', () => {
      const biedverloop: Bid[] = [
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen, speler: 'east' }, // Oost opent 1♠
        { type: BodType.Bod, niveau: 2, kleur: Kleur.Harten, speler: 'south' }, // Zuid volgbiedt 2♥
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      const profielen = leidProfielenAfUitBiedverloop(biedverloop);

      // Noord heeft gepast in eerste hand: max 11 HCP
      expect(profielen.north.maxHcp).toBeLessThanOrEqual(11);

      // Oost opende 1♠: minstens 5 schoppen, minstens 12 HCP
      expect(profielen.east.minKleurlengtes[Kleur.Schoppen]).toBeGreaterThanOrEqual(5);
      expect(profielen.east.minHcp).toBeGreaterThanOrEqual(12);

      // Zuid bood 2♥ volgbod: minstens 5 harten, minstens 10 HCP
      expect(profielen.south.minKleurlengtes[Kleur.Harten]).toBeGreaterThanOrEqual(5);
      expect(profielen.south.minHcp).toBeGreaterThanOrEqual(10);
    });

    it('leidt 1SA en preempt profielen correct af', () => {
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' }, // 1SA: 15-17 HCP, gebalanceerd
        { type: BodType.Bod, niveau: 3, kleur: Kleur.Klaveren, speler: 'east' }, // 3♣ preempt: 7-kaart, 5-10 HCP
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
      ];

      const profielen = leidProfielenAfUitBiedverloop(biedverloop);

      expect(profielen.north.minHcp).toBe(15);
      expect(profielen.north.maxHcp).toBe(17);
      expect(profielen.north.isGebalanceerd).toBe(true);

      expect(profielen.east.minKleurlengtes[Kleur.Klaveren]).toBeGreaterThanOrEqual(7);
      expect(profielen.east.maxHcp).toBeLessThanOrEqual(10);
    });

    it('kent een bieder statistisch meer kaarten in zijn geopende kleur toe bij verdeling onbekende kaarten', () => {
      // Zuid (leider) en Noord (dummy) zien samen 6 schoppen:
      // Zuid heeft 4 schoppen [sA, sK, s2, s3], Noord heeft 2 schoppen [s4, s10].
      // Er blijven 7 schoppen over verdeeld over Oost en West.
      const bekendeKaartenZuid = [sA, sK, s2, s3, hA, h2, dA, d2, cA, c2, h3, sJ, dK];
      const bekendeKaartenNoord = [s4, s10, hK, hQ, dK, cK, sQ, h2, d2, c2, s2, s3, sJ]; // Dummy hand

      // Scenario A: Oost opende 1♠, West paste
      const biedverloopA: Bid[] = [
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen, speler: 'east' },
        { type: BodType.Bod, niveau: 4, kleur: Kleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      const kansen = berekenWaarschijnlijkhedenOnbekendeKaarten({
        bekendeKaarten: [...bekendeKaartenZuid, ...bekendeKaartenNoord],
        bekendeSpelers: ['south', 'north'],
        biedverloop: biedverloopA,
      });

      // Oost moet statistisch meer schoppen verwachten dan West
      const oostSchoppen = kansen.verwachteKleurLengtes.east[Kleur.Schoppen];
      const westSchoppen = kansen.verwachteKleurLengtes.west[Kleur.Schoppen];

      expect(oostSchoppen).toBeGreaterThan(westSchoppen);
      expect(oostSchoppen).toBeGreaterThanOrEqual(4.5); // Minstens 5 beloofd in veiling
    });
  });

  describe('2. Het Plan van Aanpak / Dummy-analyse (planVanAanpak.ts)', () => {
    it('genereert een gedetailleerd plan van aanpak bij de start van het spel voor de leider', async () => {
      // Contract: 4♠ door Zuid (10 benodigde slagen).
      // Zuid (Leider): ♠AKQJ, ♥A2, ♦A2, ♣AKQ2 (13 kaarten)
      // Noord (Dummy): ♠10432, ♥KQ3, ♦K3, ♣432 (13 kaarten)
      const leiderHand: Kaart[] = [
        sA, sK, sQ, sJ,
        hA, h2,
        dA, d2,
        cA, cK, c2, { kleur: Kleur.Klaveren, rang: Rang.Vrouw }, { kleur: Kleur.Klaveren, rang: Rang.Boer },
      ];
      const dummyHand: Kaart[] = [
        s10, s4, s3, s2,
        hK, hQ, h3,
        dK, { kleur: Kleur.Ruiten, rang: Rang.Drie },
        { kleur: Kleur.Klaveren, rang: Rang.Vier }, { kleur: Kleur.Klaveren, rang: Rang.Drie }, { kleur: Kleur.Klaveren, rang: Rang.Vijf }, { kleur: Kleur.Klaveren, rang: Rang.Zes },
      ];

      const plan: PlanVanAanpak = await genereerPlanVanAanpak({
        contract: {
          niveau: 4,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
        },
        leiderHand,
        dummyHand,
        dummyPositie: 'north',
      });

      // 1. Slagdoelstelling
      expect(plan.benodigdeSlagen).toBe(10);
      expect(plan.ddsVerwachteSlagen).toBeGreaterThanOrEqual(10);

      // 2. Directe slagen telling
      // Schoppen: AKQJ + 10 (8 troeven, minstens 4 directe honneurslagen)
      expect(plan.kleurPlannen[Kleur.Schoppen].directeSlagen).toBeGreaterThanOrEqual(4);
      // Harten: AKQ (3 directe slagen)
      expect(plan.kleurPlannen[Kleur.Harten].directeSlagen).toBeGreaterThanOrEqual(3);
      // Ruiten: AK (2 directe slagen)
      expect(plan.kleurPlannen[Kleur.Ruiten].directeSlagen).toBeGreaterThanOrEqual(2);
      // Klaveren: AKQ (3 directe slagen)
      expect(plan.kleurPlannen[Kleur.Klaveren].directeSlagen).toBeGreaterThanOrEqual(3);

      // 3. Totale directe slagen >= 12
      expect(plan.totaleDirecteSlagen).toBeGreaterThanOrEqual(12);

      // 4. Troef trekken en strategie
      expect(plan.troefTrekkenNodig).toBe(true);
      expect(plan.strategieSamenvatting).toContain('♠');
    });

    it('identificeert snit- en ontwikkelingskansen in een SA contract', async () => {
      // Contract: 3SA door Zuid (9 slagen nodig).
      // Zuid: ♠AQ2, ♥K2, ♦A32, ♣A432
      // Dummy (Noord): ♠432, ♥A3, ♦KQ4, ♣K32
      const leiderHand: Kaart[] = [
        sA, sQ, s2,
        hK, h2,
        dA, d2, { kleur: Kleur.Ruiten, rang: Rang.Drie },
        cA, c2, { kleur: Kleur.Klaveren, rang: Rang.Drie }, { kleur: Kleur.Klaveren, rang: Rang.Vier },
        { kleur: Kleur.Schoppen, rang: Rang.Drie }
      ];
      const dummyHand: Kaart[] = [
        s4, { kleur: Kleur.Schoppen, rang: Rang.Vijf }, { kleur: Kleur.Schoppen, rang: Rang.Zes },
        hA, h3,
        dK, { kleur: Kleur.Ruiten, rang: Rang.Vrouw }, { kleur: Kleur.Ruiten, rang: Rang.Vier },
        cK, { kleur: Kleur.Klaveren, rang: Rang.Vijf }, { kleur: Kleur.Klaveren, rang: Rang.Zes },
        { kleur: Kleur.Harten, rang: Rang.Vier }, { kleur: Kleur.Harten, rang: Rang.Vijf }
      ];

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 3,
          isSansAtout: true,
          leider: 'south',
        },
        leiderHand,
        dummyHand,
        dummyPositie: 'north',
      });

      expect(plan.benodigdeSlagen).toBe(9);
      expect(plan.troefTrekkenNodig).toBe(false); // In Sans Atout is er geen troef

      // Schoppen bevat een snitkans (AQ over K)
      const schoppenPlan = plan.kleurPlannen[Kleur.Schoppen];
      expect(schoppenPlan.snitMogelijkheden.length).toBeGreaterThan(0);
      expect(schoppenPlan.snitMogelijkheden[0]).toContain('snit');

      // Samenvatting bevat SA
      expect(plan.strategieSamenvatting).toContain('SA');
    });

    it('laat de robotspeler als leider een plan van aanpak genereren en stuurt troef trekken', async () => {
      // Leider (Zuid): ♠AKQ, ♥A2, ♦A2, ♣A4321 (13 kaarten)
      // Contract: 4♠ door Zuid
      // Dummy (Noord): ♠1043, ♥KQ3, ♦K3, ♣5432
      const robot = new RobotSpeler('bot-zuid', 'Robot Zuid', 'south', {
        hand: [
          sA, sK, sQ,
          hA, h2,
          dA, d2,
          cA, { kleur: Kleur.Klaveren, rang: Rang.Vier }, { kleur: Kleur.Klaveren, rang: Rang.Drie }, { kleur: Kleur.Klaveren, rang: Rang.Twee }, { kleur: Kleur.Klaveren, rang: Rang.Vijf }, { kleur: Kleur.Klaveren, rang: Rang.Zes }
        ],
        troef: Kleur.Schoppen,
      });

      const dummyKaarten = [
        s10, s4, s3,
        hK, hQ, h3,
        dK, { kleur: Kleur.Ruiten, rang: Rang.Drie },
        { kleur: Kleur.Klaveren, rang: Rang.Zeven }, { kleur: Kleur.Klaveren, rang: Rang.Acht }, { kleur: Kleur.Klaveren, rang: Rang.Negen }, { kleur: Kleur.Klaveren, rang: Rang.Tien }, { kleur: Kleur.Klaveren, rang: Rang.Boer }
      ];

      // Slag 1: robot is aan slag (1e hand). Legale kaarten = gehele hand.
      const gekozenKaart = await robot.kiesSpeelKaart([], robot.hand!, {
        dummy: dummyKaarten,
        dummyPositie: 'north',
        leiderPositie: 'south',
        troef: Kleur.Schoppen,
      });

      // Robot heeft plan gegenereerd
      const plan = robot.getPlanVanAanpak();
      expect(plan).toBeDefined();
      expect(plan?.troefTrekkenNodig).toBe(true);
      expect(plan?.primaireKleur).toBe(Kleur.Schoppen);

      // Als de leider aan slag is en troef moet trekken, kiest de robot voor de troefkleur
      expect(gekozenKaart.kleur).toBe(Kleur.Schoppen);
    });

    it('actualiseert RobotSpeler het PlanVanAanpak dynamisch tijdens het afspel op basis van gespeeldeSlagen (Opdracht 194)', async () => {
      const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });
      const initieleLeiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
      ];
      const initieleDummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
      ];

      const robot = new RobotSpeler('bot-zuid-dyn', 'Robot Zuid', 'south', {
        hand: initieleLeiderHand,
        troef: Kleur.Schoppen,
      });

      // Slag 1: Robot maakt initieel plan -> troefTrekkenNodig === true
      await robot.kiesSpeelKaart([], initieleLeiderHand, {
        dummy: initieleDummyHand,
        dummyPositie: 'north',
        leiderPositie: 'south',
        troef: Kleur.Schoppen,
        contract: '4♠',
        gespeeldeSlagen: [],
      });
      const planSlag1 = robot.getPlanVanAanpak();
      expect(planSlag1?.troefTrekkenNodig).toBe(true);

      // Slag 1 & 2 (alle 4 vijandelijke troeven gevallen) + Slag 3 (♣A gevallen zodat ♣H-V vrij zijn)
      const gespeeldeSlagen = [
        {
          winnaar: 'south' as const,
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          troef: Kleur.Schoppen,
          uitkomer: 'south' as const,
          kaarten: [
            { speler: 'south' as const, kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'west' as const, kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'north' as const, kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east' as const, kaart: k(Kleur.Schoppen, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'south' as const,
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          troef: Kleur.Schoppen,
          uitkomer: 'south' as const,
          kaarten: [
            { speler: 'south' as const, kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'west' as const, kaart: k(Kleur.Schoppen, Rang.Negen) },
            { speler: 'north' as const, kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'east' as const, kaart: k(Kleur.Schoppen, Rang.Zes) },
          ],
        },
        {
          winnaar: 'west' as const,
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          troef: Kleur.Schoppen,
          uitkomer: 'south' as const,
          kaarten: [
            { speler: 'south' as const, kaart: k(Kleur.Klaveren, Rang.Vier) },
            { speler: 'west' as const, kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'north' as const, kaart: k(Kleur.Klaveren, Rang.Twee) },
            { speler: 'east' as const, kaart: k(Kleur.Klaveren, Rang.Drie) },
          ],
        },
      ];

      const resterendeLeiderHand = initieleLeiderHand.filter(
        (c) =>
          !(c.kleur === Kleur.Schoppen && (c.rang === Rang.Aas || c.rang === Rang.Heer)) &&
          !(c.kleur === Kleur.Klaveren && c.rang === Rang.Vier)
      );
      const resterendeDummyHand = initieleDummyHand.filter(
        (c) =>
          !(c.kleur === Kleur.Schoppen && (c.rang === Rang.Twee || c.rang === Rang.Drie)) &&
          !(c.kleur === Kleur.Klaveren && c.rang === Rang.Twee)
      );

      await robot.kiesSpeelKaart([], resterendeLeiderHand, {
        hand: resterendeLeiderHand,
        dummy: resterendeDummyHand,
        dummyPositie: 'north',
        leiderPositie: 'south',
        troef: Kleur.Schoppen,
        contract: '4♠',
        gespeeldeSlagen,
      });

      const planSlag4 = robot.getPlanVanAanpak();
      expect(planSlag4).toBeDefined();
      expect(planSlag4).not.toBe(planSlag1);
      expect(planSlag4?.troefTrekkenNodig).toBe(false);
      // ♣H-V is na ♣A vrijgespeeld als 2 directe slagen!
      expect(planSlag4?.kleurPlannen[Kleur.Klaveren].directeSlagen).toBe(2);
    });
  });
});

