import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { leidProfielenAfUitBiedverloop } from '../src/engine/ai/handCounting';
import { getCardPlayRuleById } from '../src/engine/play/cardPlayRuleCatalog';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { DEFAULT_BIDDING_SYSTEM_ID } from '../src/data/bidding';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const maakDealVanPbn = (pbn: string): Deal => {
  const rankMap: Record<string, Rang> = {
    A: Rang.Aas,
    K: Rang.Heer,
    Q: Rang.Vrouw,
    J: Rang.Boer,
    T: Rang.Tien,
    '9': Rang.Negen,
    '8': Rang.Acht,
    '7': Rang.Zeven,
    '6': Rang.Zes,
    '5': Rang.Vijf,
    '4': Rang.Vier,
    '3': Rang.Drie,
    '2': Rang.Twee,
  };
  const suits: Kleur[] = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const seats: ('north' | 'east' | 'south' | 'west')[] = ['north', 'east', 'south', 'west'];
  const hands = pbn.replace(/^N:/, '').trim().split(/\s+/);
  const deal: Deal = { north: [], east: [], south: [], west: [] };
  hands.forEach((hStr, idx) => {
    const parts = hStr.split('.');
    parts.forEach((p, sIdx) => {
      for (const ch of p) {
        deal[seats[idx]].push(k(suits[sIdx], rankMap[ch]));
      }
    });
  });
  return deal;
};

describe('Sessie 357 — Verdedigingssterkte: Speelplan in de verdediging & troefpromotie (Rood 10 & Rood 09 deel 2)', () => {
  describe('A. Rood 10 deel 1 & 2 — Uitkomstkeuze op basis van speelplan', () => {
    it('1. Geen singleton-uitkomst met 4+ troeven (forcing-plan): kiest langste zijkleur i.p.v. singleton ♣3', async () => {
      // West zit tegen 4♠ met 4 troeven (♠B-8-6-2), 4-kaart ♦H-10-7-4, ♥9-6-4-2 en singleton ♣3.
      // Volgens Rood 10 deel 1: met 4+ troeven wil je de leider verkorten met je langste kleur,
      // niet je troeflengte opofferen via een singleton-uitkomst.
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 1,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'south' },
        ],
      });

      expect(res.trace.matchedRuleId).not.toBe('LEAD_SINGLETON');
      expect(res.kaart.kleur).not.toBe(Kleur.Klaveren);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('2. Partners kleur met H-V gaat boven singleton in tegenstanders kleur (s322 #35): Noord start ♠H, niet ♣2', async () => {
      // Auction: 1♣ (E) - p - 1♥ (W) - 1♠ (S) - 3♥ (E) - p - p - p
      // Noord heeft ♠H-V-9-3-2 ♥H-V ♦B-9-7-6-4 ♣2 -> start ♠H (top van H-V in partners kleur)!
      const noordHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '3♥',
        troef: Kleur.Harten,
        trickNumber: 1,
        huidigeSlag: [],
        legaleKaarten: noordHand,
        hand: noordHand,
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'east' },
          { type: BodType.Pas, speler: 'south' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'east' },
          { type: BodType.Pas, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Pas, speler: 'north' },
        ],
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('3. Troefstart (LEAD_TRUMP) wanneer je sterk tegen zit in een geboden bijkleur (Rood 10 deel 2)', async () => {
      // Zuid opende 1♠, Noord bood 2♥, Zuid 2♠, Noord 4♠.
      // West zit tegen in ♥ (♥H-V-9-4) zonder dichte 3-kaart nevenserie en met veilige troeven (♠7-4-2):
      // start troef (♠2) om introeven in de korte hand te beperken!
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 1,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'north' },
        ],
      });

      expect(res.kaart.kleur).toBe(Kleur.Schoppen);
      expect(res.trace.matchedRuleId).toBe('LEAD_TRUMP');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('4. SA-uitkomst: lange dichte eigen serie ♦H-V-B-9-8 boven gebroken 3-kaart ♠A-H-B (s325 #22)', async () => {
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Zeven),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '2SA',
        trickNumber: 1,
        huidigeSlag: [],
        legaleKaarten: oostHand,
        hand: oostHand,
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, isSansAtout: true, speler: 'north' },
        ],
      });

      expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('B. Rood 10 deel 3 & Rood 09 deel 2 — Troefpromotie, aftroevers & Lavinthal-vervolg', () => {
    it('5. Troefpromotie bij voorspelen in dubbelrenonce (s322 #26 T4): Zuid met ♠B-9-5 speelt ♥7 om eigen ♠B te promoveren', async () => {
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'south',
          winnaar: 'south',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Vier) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Drie) },
          ],
        },
        {
          uitkomer: 'south',
          winnaar: 'south',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Vijf) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Negen) },
          ],
        },
        {
          uitkomer: 'south',
          winnaar: 'south',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Acht) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Boer) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'south',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 4,
        huidigeSlag: [],
        legaleKaarten: zuidHand,
        hand: zuidHand,
        dummy: westDummy,
        gespeeldeSlagen,
      });

      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect(res.trace.matchedRuleId).toBe('DEF_TRUMP_PROMOTION');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('6. Troefpromotie (uppercut) in 3e hand op partners 3e ronde (s322 #1 T3): West troeft ♥V hoog in met ♠B', async () => {
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const zuidDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Zes) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Vier) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Zeven) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Vijf) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 3,
        huidigeSlag: [k(Kleur.Harten, Rang.Vrouw), k(Kleur.Harten, Rang.Boer)],
        huidigeSlagSpelers: [
          { speler: 'east', kaart: k(Kleur.Harten, Rang.Vrouw) },
          { speler: 'south', kaart: k(Kleur.Harten, Rang.Boer) },
        ],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: zuidDummy,
        gespeeldeSlagen,
      });

      expect(res.kaart).toEqual(k(Kleur.Schoppen, Rang.Boer));
      expect(res.trace.matchedRuleId).toBe('DEF_TRUMP_PROMOTION');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('7. Lavinthal-vervolg na aftroever uitlezen (s322 #23 T4 & s325 #15 T6)', async () => {
      // Case A (s322 #23 T4): West gaf Oost een klaverenaftroever met hoge ♣8 (Lavinthal voor ♠)
      // én bood 1♠. Oost moet nu ♠ retourneren i.p.v. ♦10!
      const oostHandA: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
      ];
      const noordDummyA: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Negen),
      ];
      const slagenA: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'west',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Ruiten,
          winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Zes) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vier) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Acht) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'west',
          voorgespeeldeKleur: Kleur.Klaveren,
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Tien) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Drie) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Twee) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Klaveren,
          winnendeKaart: k(Kleur.Harten, Rang.Vier),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Acht) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Zes) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vier) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vijf) },
          ],
        },
      ];
      const resA = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3♥',
        troef: Kleur.Harten,
        trickNumber: 4,
        huidigeSlag: [],
        legaleKaarten: oostHandA,
        hand: oostHandA,
        dummy: noordDummyA,
        gespeeldeSlagen: slagenA,
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'south' },
        ],
      });
      expect(resA.kaart.kleur).toBe(Kleur.Schoppen);

      // Case B (s325 #15 T6): Oost gaf West een klaverenaftroever met hoge ♣9 (Lavinthal voor ♥)
      // nadat Oost al ♥H-V incasseerde. West moet nu ♥A incasseren i.p.v. ♦10 in dummy's ♦H-V!
      const westHandB: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vier),
      ];
      const noordDummyB: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
      ];
      const slagenB: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'west',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Klaveren,
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Acht) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Boer) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Twee) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Zes) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Zeven) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Acht) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Ruiten,
          winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Acht) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Drie) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Twee) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'west',
          voorgespeeldeKleur: Kleur.Klaveren,
          winnendeKaart: k(Kleur.Schoppen, Rang.Twee),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Negen) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vijf) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Drie) },
          ],
        },
      ];
      const resB = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3♠',
        troef: Kleur.Schoppen,
        trickNumber: 6,
        huidigeSlag: [],
        legaleKaarten: westHandB,
        hand: westHandB,
        dummy: noordDummyB,
        gespeeldeSlagen: slagenB,
      });
      expect(resB.kaart).toEqual(k(Kleur.Harten, Rang.Aas));
    });

    it('8. Partner hoog-laag dubbelton herkennen voor aftroever (s322 #33 T6) & geen Aas onderspelen naar dummy-singleton (s325 #23 T3)', async () => {
      // Case A (s322 #33 T6): Oost speelde ♣9 (slag 4) en ♣3 (slag 5) op Wests ♣H-A (hoog-laag dubbelton!).
      // West speelt nu ♣8/♣2 voor Oosts aftroever!
      const westHand33: Kaart[] = [
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const zuidDummy33: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      const slagen33: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'east',
          winnaar: 'north',
          voorgespeeldeKleur: Kleur.Harten,
          winnendeKaart: k(Kleur.Harten, Rang.Heer),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Zeven) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vijf) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Heer) },
          ],
        },
        {
          uitkomer: 'north',
          winnaar: 'north',
          voorgespeeldeKleur: Kleur.Schoppen,
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Negen) },
          ],
        },
        {
          uitkomer: 'north',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Schoppen,
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Tien) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'west',
          voorgespeeldeKleur: Kleur.Klaveren,
          winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Negen) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Heer) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Zes) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'west',
          voorgespeeldeKleur: Kleur.Klaveren,
          winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Boer) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Drie) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vijf) },
          ],
        },
      ];
      const res33 = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 6,
        huidigeSlag: [],
        legaleKaarten: westHand33,
        hand: westHand33,
        dummy: zuidDummy33,
        gespeeldeSlagen: slagen33,
      });
      expect(res33.kaart.kleur).toBe(Kleur.Klaveren);

      // Case B (s325 #23 T3): Oost heeft ♦A-10-7-4-2 tegenover dummy's singleton ♦5 in 4♠.
      // Onderspeel ♦A nooit met ♦2 richting dummy's singleton!
      const oostHand23: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const noordDummy23: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const res23 = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 3,
        huidigeSlag: [],
        legaleKaarten: oostHand23,
        hand: oostHand23,
        dummy: noordDummy23,
        gespeeldeSlagen: [
          {
            uitkomer: 'west',
            winnaar: 'south',
            voorgespeeldeKleur: Kleur.Harten,
            winnendeKaart: k(Kleur.Harten, Rang.Aas),
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Harten, Rang.Tien) },
              { speler: 'north', kaart: k(Kleur.Harten, Rang.Vijf) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Zeven) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Aas) },
            ],
          },
          {
            uitkomer: 'south',
            winnaar: 'east',
            voorgespeeldeKleur: Kleur.Schoppen,
            winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
            kaarten: [
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Heer) },
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Twee) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Zes) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Aas) },
            ],
          },
        ],
      });
      expect(res23.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
    });
  });

  describe('C. Rood 09 deel 2 — SA-verdedigingsalertheid & veilige verdedigingsafwerp (db1 #7)', () => {
    it('9. SA-alertheid (Rood 09 deel 2): leider vermijdt dummy’s ogenschijnlijk beste 5-kaart ♦H-V-B-9-4 en speelt direct ♣ -> verdediger schakelt actief over naar zwakke ♥', async () => {
      // 3SA door Zuid. Slag 1: West start ♠5, Zuid wint ♠A (met ♠H-9 nog in dummy).
      // Slag 2: Zuid laat dummy's sterke 5-kaart ♦H-V-B-9-4 liggen en speelt direct ♣4 naar ♣V;
      // Oost wint met ♣H! Oost heeft ♥H-B-8-4 (geen dichte serie!) en ♠B-8-3 (partners kleur loopt in dummy's ♠H!).
      // Oost moet alert zijn (Rood 09 deel 2) en actief overschakelen naar dummy's zwakke ♥ i.p.v. passief ♠/♣ terug te spelen!
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zes),
      ];
      const noordDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const slagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'west',
          winnaar: 'south',
          voorgespeeldeKleur: Kleur.Schoppen,
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Tien) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
          ],
        },
        {
          uitkomer: 'south',
          winnaar: 'east',
          voorgespeeldeKleur: Kleur.Klaveren,
          winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
          kaarten: [
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vijf) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Heer) },
          ],
        },
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 3,
        huidigeSlag: [],
        legaleKaarten: oostHand,
        hand: oostHand,
        dummy: noordDummy,
        gespeeldeSlagen: slagen,
      });

      expect(res.kaart.kleur).toBe(Kleur.Harten);
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('10. Tenace-10 beschermen bij verdedigingsafwerp (db1 #7 / s325 #7 T5): West gooit geen ♣10 weg uit ♣A-V-10-8', async () => {
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Acht),
      ];
      const noordDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 5,
        huidigeSlag: [k(Kleur.Harten, Rang.Tien)],
        huidigeSlagSpelers: [{ speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) }],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: noordDummy,
      });

      expect(res.kaart).not.toEqual(k(Kleur.Klaveren, Rang.Tien));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });
  });

  describe('D. Volledige 4-bots verdedigingscontroles, catalogus (B16) & profielcache', () => {
    it('11. Volledige 4-bots controle: s322 #26 (4♠ O -> <=9), s322 #23 (3♥ Z -> <=8), s322 #33 (4♠ N -> <=9), s325 #7 (4♥ Z -> <=9) en s325 #22 (2SA N -> <=8)', async () => {
      const gevallen: Array<{
        naam: string;
        pbn: string;
        dealer: 'north' | 'east' | 'south' | 'west';
        vul: 'None' | 'NS' | 'EW' | 'All';
        maxLeiderSlagen: number;
      }> = [
        {
          naam: 's322 #26 (4♠ O — troefpromotie T4)',
          pbn: 'N:T2.T2.T972.T9842 KQ73.J93.K83.AJ3 J95.AKQ76.54.Q65 A864.854.AQJ6.K7',
          dealer: 'east',
          vul: 'All',
          maxLeiderSlagen: 9,
        },
        {
          naam: 's322 #23 (3♥ Z — Lavinthal na aftroever T4)',
          pbn: 'N:KT4.T753.J4.Q962 J762.64.AT7532.T 8.AKJ98.K8.KJ753 AQ953.Q2.Q96.A84',
          dealer: 'south',
          vul: 'All',
          maxLeiderSlagen: 8,
        },
        {
          naam: 's322 #33 (4♠ N — partner dubbelton-aftroever T6)',
          pbn: 'N:AQJ865.AK.J7.QJ6 KT2.QT87.Q864.93 743.J65.AK95.754 9.9432.T32.AKT82',
          dealer: 'north',
          vul: 'None',
          maxLeiderSlagen: 9,
        },
        {
          naam: 's325 #7 (4♥ Z / db1 #7 — bescherm ♣10 op T5)',
          pbn: 'N:A8643.J9.K643.53 QT9.A43.Q752.762 K5.KQT875.A.KJ94 J72.62.JT98.AQT8',
          dealer: 'south',
          vul: 'All',
          maxLeiderSlagen: 9,
        },
        {
          naam: 's325 #22 (2SA N — start ♦H uit dichte 5-kaart)',
          pbn: 'N:QT97.Q98.A42.A83 AKJ.2.KQJ98.KJT7 832.AKJT75.3.542 654.643.T765.Q96',
          dealer: 'east',
          vul: 'EW',
          maxLeiderSlagen: 8,
        },
      ];

      for (const g of gevallen) {
        const deal = maakDealVanPbn(g.pbn);
        const mk = (pos: 'north' | 'east' | 'south' | 'west') =>
          new RobotSpeler(`s357-${pos}`, pos, pos, {
            hand: [...deal[pos]],
            thinkingDelayMs: 0,
            slaBiedTraceOver: true,
            slaDdsTraceVerrijkingOver: true,
          });
        const tafel = new GameTable({
          spelers: {
            north: mk('north'),
            east: mk('east'),
            south: mk('south'),
            west: mk('west'),
          },
          dealer: g.dealer,
          vulnerability: g.vul,
          deal,
          systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
          systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
        });
        await tafel.speelVolledigSpel();
        const leiderSlagen =
          tafel.leider === 'north' || tafel.leider === 'south'
            ? tafel.slagenNs
            : tafel.slagenEw;
        expect(leiderSlagen, `${g.naam}: kreeg ${leiderSlagen} slagen`).toBeLessThanOrEqual(
          g.maxLeiderSlagen
        );
      }
    }, 30_000);

    it('12. Meertalige catalogus (NL/EN/FR) bevat DEF_TRUMP_PROMOTION & Rood 10/09-updates én leidProfielenAfUitBiedverloop cachet herhaalde aanroepen', () => {
      const nl = getCardPlayRuleById('DEF_TRUMP_PROMOTION', 'nl');
      const en = getCardPlayRuleById('DEF_TRUMP_PROMOTION', 'en');
      const fr = getCardPlayRuleById('DEF_TRUMP_PROMOTION', 'fr');
      expect(nl?.name).toMatch(/troefpromotie|uppercut/i);
      expect(en?.name).toMatch(/trump promotion|uppercut/i);
      expect(fr?.name).toMatch(/promotion d['’]atout|uppercut/i);

      const leadTrumpEn = getCardPlayRuleById('LEAD_TRUMP', 'en');
      const leadTrumpFr = getCardPlayRuleById('LEAD_TRUMP', 'fr');
      expect(leadTrumpEn?.description).toMatch(/Red 10|side suit/i);
      expect(leadTrumpFr?.description).toMatch(/Rouge 10|couleur latérale/i);

      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
      ];
      const p1 = leidProfielenAfUitBiedverloop(biedverloop);
      const p2 = leidProfielenAfUitBiedverloop(biedverloop);
      expect(p2).toBe(p1);
    });
  });
});
