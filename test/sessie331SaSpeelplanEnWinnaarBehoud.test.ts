import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart, type Speler } from '../src/types/cards';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { analyseerSASpeelplan } from '../src/engine/saSpeelplan';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { laadPbnBenchmarkSpellen } from '../src/engine/fullGameBenchmark';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 331 — SA-speelplan: snitrichting, entrees & winnaar-behoud', () => {
  describe('1. Snitvorken beschermen in DEC_UNBLOCK_ENTRIES & veilige entreekeuze', () => {
    it('slaat in 6SA vanuit ♠A-V-10 tegenover ♠B-5-4-3 nooit ♠A op (DEC_UNBLOCK_ENTRIES), maar steekt via een veilige nevenentree over om te snijden', async () => {
      // Bord #7 na slag 1 (♦10-2-5-V): West is aan slag in 6SA.
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Negen),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Zeven),
      ];

      const slag1: GespeeldeSlagInfo = {
        winnaar: 'west',
        winnendeKaart: k(Kleur.Ruiten, Rang.Vrouw),
        voorgespeeldeKleur: Kleur.Ruiten,
        uitkomer: 'north',
        kaarten: [
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Tien) },
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Twee) },
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
        ],
      };

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '6SA',
        trickNumber: 2,
        huidigeSlag: [],
        gespeeldeSlagen: [slag1],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostDummy,
      });

      // Mag NOOIT ♠A opslaan om te "deblokkeren" wanneer ♠H nog ontbreekt!
      expect(res.kaart).not.toEqual(k(Kleur.Schoppen, Rang.Aas));
      expect(res.trace.matchedRuleId).toBe('DEC_FINESSE');
      // Moet een veilige nevenentree naar dummy kiezen (♣9 naar ♣H/V of ♦3 naar ♦H) i.p.v. ♥9 onder ♥H-B-9 naar ♥A te verbranden
      expect([Kleur.Klaveren, Kleur.Ruiten]).toContain(res.kaart.kleur);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('slaat in 3e hand op dummy’s kleine schoppen (♠3) niet ♠A op vanuit ♠A-V-10 als ♠H nog uitstaat, maar snijdt met ♠V/♠10', async () => {
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Zeven),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
      ];

      // Oost (dummy) speelt ♠3 voor, Zuid volgt met ♠2, West is aan zet in 3e hand (zonder ddsOpties)
      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '6SA',
        trickNumber: 3,
        huidigeSlag: [
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Schoppen, Rang.Twee),
        ],
        legaleKaarten: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Vrouw),
          k(Kleur.Schoppen, Rang.Tien),
        ],
        hand: westHand,
        dummy: oostDummy,
      });

      expect(res.kaart.kleur).toBe(Kleur.Schoppen);
      expect(res.kaart.rang).not.toBe(Rang.Aas);
      expect([Rang.Vrouw, Rang.Tien]).toContain(res.kaart.rang);
      expect(res.trace.matchedRuleId).toBe('DEC_FINESSE');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('2. Winnaar-behoud bij afgooien in SA (evalueerAfwerpMetSignaal)', () => {
    it('bewaart vrije lengte-hartens (♥9-7-6) en gooit een waardeloze klaveren-verliezer (♣4) weg in dummy', async () => {
      // Patroon uit s325 #15: Dummy (Noord) heeft ♥9-7-6 (alle andere 10 harten zijn al gespeeld of 100% vrij!)
      // en waardeloze ♣10-9-8 (♣A, H, V zijn al gespeeld; hoogste overige is ♣B bij tegenpartij). West incasseert ♠A.
      // Noord moet ♣8 afgooien (laagste van de dode klaveren) en NOOIT ♥6!
      const dummyNoord: Kaart[] = [
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Acht),
      ];
      const leiderZuid: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zes),
      ];

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vijf) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Drie) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Acht) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Twee) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Boer) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Drie) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Twee) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 6,
        huidigeSlag: [k(Kleur.Schoppen, Rang.Aas)],
        legaleKaarten: dummyNoord,
        hand: dummyNoord,
        dummy: leiderZuid,
        gespeeldeSlagen,
      });

      expect(res.kaart.kleur).toBe(Kleur.Klaveren);
      expect(res.kaart).toEqual(k(Kleur.Klaveren, Rang.Acht));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('beschermt in het eindspel een vrije ruiten/brugkaart (♦3 naar dummy’s ♦H) boven een verliezende schoppen (♠5)', async () => {
      // West (leider) heeft ♦7-3 en ♠5 terwijl Oost (dummy) ♦H-2 heeft (♦A is al gespeeld, alle overige ♦ ook of ♦H is meester);
      // Zuid casht een vrije ♣10 -> West moet ♠5 afgooien i.p.v. ♦3!
      const westHand: Kaart[] = [
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vijf),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Schoppen, Rang.Vier),
      ];

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Ruiten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Tien) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Boer) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Ruiten, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Ruiten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Negen) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Acht) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
          ],
        },
        {
          winnaar: 'south',
          winnendeKaart: k(Kleur.Schoppen, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'south',
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Tien) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Ruiten, Rang.Zes),
          voorgespeeldeKleur: Kleur.Ruiten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Zes) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Twee) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Drie) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vier) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '6SA',
        trickNumber: 11,
        huidigeSlag: [k(Kleur.Klaveren, Rang.Tien)],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostDummy,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Vijf));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('3. SA-speelplan: vrije kleur doorzetten & zekere slag vóór verliezer', () => {
    it('zet vanuit een entree-loze dummy ♥V-9-7-6 direct door (♥V) wanneer hooguit één tegenpartij-harten resteert', async () => {
      // Patroon uit s325 #15 slag 4: Noord is aan slag met ♥V-9-7-6 (alleen ♥B nog uit bij Oost), ♦5-2, ♣8-7-4, ♠4;
      // Zuid heeft 0 harten over en ♦A-H-10-7-3, ♣H-6-5. Noord heeft geen nevenentree -> moet ♥V spelen!
      const dummyNoord: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const leiderZuid: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Zes),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          voorgespeeldeKleur: Kleur.Klaveren,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Drie) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vijf) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vijf) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Drie) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Acht) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Twee) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 4,
        huidigeSlag: [],
        legaleKaarten: dummyNoord,
        hand: dummyNoord,
        dummy: leiderZuid,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Harten, Rang.Vrouw));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('kiest in analyseerSASpeelplan & playPipeline de zekere vaste ♦-slag (♦H aan tafel) boven het voorspelen van een verliezer (♠10 in uitstaande ♠H)', async () => {
      // Eindspel slag 11 van bord #7: West heeft ♠10, ♦7-3; Oost heeft ♠B-5, ♦H-2.
      // Slag 1 was ♦10 (uitkomst Noord). ♦A en ♦V zijn al gespeeld; ♠H zit nog uit.
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Drie),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Ruiten, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Ruiten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Tien) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Vier) }, // willekeurige lage
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
          ],
        },
        {
          winnaar: 'west',
          winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Ruiten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Zes) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Boer) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Acht) },
          ],
        },
      ];

      const plan = analyseerSASpeelplan({
        leiderHand: westHand,
        dummyHand: oostDummy,
        contractNiveau: 6,
        uitkomstKleur: Kleur.Ruiten,
        gespeeldeSlagenAantal: 10,
        gespeeldeSlagen,
        leiderPositie: 'west',
        dummyPositie: 'east',
      });
      // ♦H is de enige zekere vaste slag (vaste === 1) terwijl ♠ niets zeker heeft -> werkkleur moet ♦ zijn!
      expect(plan.werkkleur).toBe(Kleur.Ruiten);

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '6SA',
        trickNumber: 11,
        huidigeSlag: [],
        gespeeldeSlagen,
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostDummy,
      });

      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('4. Volledige spel-integratie op regressiebord #7 (6SA door West)', () => {
    it('maakt minimaal 12 slagen in 6SA op bord #7 met 4 robots (geen ♠A-fout in slag 2 en behoud van eindspel-winnaars)', async () => {
      const pbn = `[Board "7"]
[Dealer "S"]
[Vulnerable "All"]
[Deal "N:876.QT5.T986.632 J543.A32.KJ2.KQ7 K92.8764.54.T854 AQT.KJ9.AQ73.AJ9"]`;
      const spellen = laadPbnBenchmarkSpellen(pbn);
      expect(spellen).toHaveLength(1);
      const spel = spellen[0];

      const spelers: Record<Speler, RobotSpeler> = {
        north: new RobotSpeler('bench-n', 'Bot Noord', 'north', {
          hand: [...spel.deal.north],
          thinkingDelayMs: 0,
        }),
        east: new RobotSpeler('bench-e', 'Bot Oost', 'east', {
          hand: [...spel.deal.east],
          thinkingDelayMs: 0,
        }),
        south: new RobotSpeler('bench-s', 'Bot Zuid', 'south', {
          hand: [...spel.deal.south],
          thinkingDelayMs: 0,
        }),
        west: new RobotSpeler('bench-w', 'Bot West', 'west', {
          hand: [...spel.deal.west],
          thinkingDelayMs: 0,
        }),
      };

      const tafel = new GameTable({
        spelers,
        dealer: spel.dealer,
        vulnerability: spel.vulnerability,
        deal: spel.deal,
        systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
        systeemIdOW: 'nbb-standaard-hoog-clubspelers',
      });

      const res = await tafel.speelVolledigSpel();
      expect(res.contract?.suit).toBe('notrump');
      expect(res.contract?.level).toBe(6);
      expect(res.contract?.declarer).toBe('west');
      expect(res.slagenEw).toBeGreaterThanOrEqual(12);
    });
  });
});
