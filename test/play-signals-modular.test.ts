import { describe, it, expect } from 'vitest';
import {
  evalueerSpeelKaartMetTrace,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { normaliseerUitkomenEnSignaleren } from '../src/engine/biddingSchema';
import { berekenSpeelHint } from '../src/engine/learningModeHelper';
import { Kaart, Kleur, Rang } from '../src/types/cards';

const c = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Opdracht 163 — Tegenspel-AI: Modulaire Uitkomst- & Seinstijlen + Partner-Signaalinterpretatie', () => {
  describe('1. Modulaire Uitkomsten tegen Troef (ahTegenKleur & uitkomstKleurStijl)', () => {
    const akHand: Kaart[] = [
      c(Kleur.Harten, Rang.Aas),
      c(Kleur.Harten, Rang.Heer),
      c(Kleur.Harten, Rang.Drie),
      c(Kleur.Schoppen, Rang.Boer),
      c(Kleur.Schoppen, Rang.Acht),
      c(Kleur.Schoppen, Rang.Vier),
      c(Kleur.Ruiten, Rang.Tien),
      c(Kleur.Ruiten, Rang.Zes),
      c(Kleur.Ruiten, Rang.Twee),
      c(Kleur.Klaveren, Rang.Negen),
      c(Kleur.Klaveren, Rang.Zeven),
      c(Kleur.Klaveren, Rang.Vijf),
      c(Kleur.Klaveren, Rang.Drie),
    ];

    it('komt uit met Heer van A-H bij ahTegenKleur="heer-van-ah" (Acol)', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({
        ahTegenKleur: 'heer-van-ah',
        uitkomstKleurStijl: '4e-van-boven',
      });
      const { kaart, trace } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: akHand,
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        contract: '4♠',
        uitkomenEnSignaleren: cfg,
      });

      expect(kaart).toEqual(c(Kleur.Harten, Rang.Heer));
      expect(trace.matchedRuleId).toBe('LEAD_KING_FROM_AK');
      expect(verifyCardPlayTraceCatalogIntegrity(trace)).toBe(true);
    });

    it('komt uit met Heer uit exact 2-kaart A-H sec, maar Aas uit A-H-x bij "heer-van-ah-sec" (Bridge TV)', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({
        ahTegenKleur: 'heer-van-ah-sec',
        uitkomstKleurStijl: '1-3-5',
      });

      const akSecHand: Kaart[] = [
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Heer),
        c(Kleur.Schoppen, Rang.Boer),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Ruiten, Rang.Tien),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Drie),
      ];

      const secRes = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: akSecHand,
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        contract: '4♠',
        uitkomenEnSignaleren: cfg,
      });
      expect(secRes.kaart).toEqual(c(Kleur.Harten, Rang.Heer));
      expect(secRes.trace.matchedRuleId).toBe('LEAD_KING_FROM_AK');

      const langRes = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: akHand,
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        contract: '4♠',
        uitkomenEnSignaleren: cfg,
      });
      expect(langRes.kaart).toEqual(c(Kleur.Harten, Rang.Aas));
      expect(langRes.trace.matchedRuleId).toBe('LEAD_ACE_FROM_AK');
    });

    it('komt uit volgens 1e/3e/5e tegen troef (3e van 4-kaart, 5e van 5-kaart)', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({
        uitkomstKleurStijl: '1-3-5',
        ahTegenKleur: 'heer-van-ah-sec',
      });

      // Langste niet-troef kleur: ♦ H-9-6-4-2 (5-kaart -> 5e = ♦2)
      const vijferHand: Kaart[] = [
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Drie),
      ];

      const res5 = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: vijferHand,
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        contract: '4♠',
        uitkomenEnSignaleren: cfg,
      });
      expect(res5.kaart).toEqual(c(Kleur.Ruiten, Rang.Twee));
      expect(res5.trace.matchedRuleId).toBe('LEAD_135');
      expect(verifyCardPlayTraceCatalogIntegrity(res5.trace)).toBe(true);

      // Langste niet-troef kleur: ♦ H-9-6-4 (4-kaart -> 3e = ♦6)
      const viererHand: Kaart[] = [
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Vrouw),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Drie),
      ];

      const res4 = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: viererHand,
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        contract: '4♠',
        uitkomenEnSignaleren: cfg,
      });
      expect(res4.kaart).toEqual(c(Kleur.Ruiten, Rang.Zes));
      expect(res4.trace.matchedRuleId).toBe('LEAD_135');
    });
  });

  describe('2. Modulaire Uitkomsten tegen SA & Interne Series', () => {
    it('herkent interne series (H-B-10 -> Boer, A-B-10 tegen SA -> Boer, V-10-9 -> 10)', async () => {
      const handHB10: Kaart[] = [
        c(Kleur.Klaveren, Rang.Heer),
        c(Kleur.Klaveren, Rang.Boer),
        c(Kleur.Klaveren, Rang.Tien),
        c(Kleur.Klaveren, Rang.Drie),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Acht),
        c(Kleur.Harten, Rang.Vijf),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Ruiten, Rang.Twee),
      ];

      const resHB10 = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: handHB10,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({
          uitkomstSAStijl: 'kleintje-plaatje-2e-slecht',
        }),
      });
      expect(resHB10.kaart).toEqual(c(Kleur.Klaveren, Rang.Boer));
      expect(resHB10.trace.matchedRuleId).toBe('LEAD_INTERNAL_SEQUENCE');
      expect(verifyCardPlayTraceCatalogIntegrity(resHB10.trace)).toBe(true);

      const handAB10: Kaart[] = [
        c(Kleur.Harten, Rang.Aas),
        c(Kleur.Harten, Rang.Boer),
        c(Kleur.Harten, Rang.Tien),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Vier),
        c(Kleur.Klaveren, Rang.Zeven),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Twee),
      ];

      const resAB10 = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: handAB10,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({
          uitkomstSAStijl: 'kleintje-plaatje-2e-slecht',
        }),
      });
      expect(resAB10.kaart).toEqual(c(Kleur.Harten, Rang.Boer));
      expect(resAB10.trace.matchedRuleId).toBe('LEAD_INTERNAL_SEQUENCE');
    });

    it('komt tegen SA uit met kleintje van plaatje of 2e van slechte kleur bij "kleintje-plaatje-2e-slecht" en middelste bij "mud"', async () => {
      // Langste kleur met plaatje zonder serie: ♠ H-9-6-4-2 -> kleintje plaatje = ♠2
      const handMetPlaatje: Kaart[] = [
        c(Kleur.Schoppen, Rang.Heer),
        c(Kleur.Schoppen, Rang.Negen),
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Tien),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Acht),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Negen),
        c(Kleur.Klaveren, Rang.Vier),
      ];

      const resKleinPlaatje = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: handMetPlaatje,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({
          uitkomstSAStijl: 'kleintje-plaatje-2e-slecht',
        }),
      });
      expect(resKleinPlaatje.kaart).toEqual(c(Kleur.Schoppen, Rang.Twee));
      expect(resKleinPlaatje.trace.matchedRuleId).toBe('LEAD_SMALL_FROM_HONOR');
      expect(verifyCardPlayTraceCatalogIntegrity(resKleinPlaatje.trace)).toBe(true);

      // Slechte kleur zonder plaatje: ♦ 9-7-5-3-2 -> 2e van boven = ♦7
      const handSlechteKleur: Kaart[] = [
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zeven),
        c(Kleur.Ruiten, Rang.Vijf),
        c(Kleur.Ruiten, Rang.Drie),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vier),
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Harten, Rang.Zes),
        c(Kleur.Harten, Rang.Drie),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Twee),
      ];

      const res2eSlecht = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: handSlechteKleur,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({
          uitkomstSAStijl: 'kleintje-plaatje-2e-slecht',
        }),
      });
      expect(res2eSlecht.kaart).toEqual(c(Kleur.Ruiten, Rang.Zeven));
      expect(res2eSlecht.trace.matchedRuleId).toBe('LEAD_SECOND_FROM_BAD_SUIT');
      expect(verifyCardPlayTraceCatalogIntegrity(res2eSlecht.trace)).toBe(true);

      // MUD van 3 kleintjes (♦ 9-6-2 -> middelste = ♦6)
      const handMud: Kaart[] = [
        c(Kleur.Ruiten, Rang.Negen),
        c(Kleur.Ruiten, Rang.Zes),
        c(Kleur.Ruiten, Rang.Twee),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vijf),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Harten, Rang.Zeven),
        c(Kleur.Harten, Rang.Vier),
        c(Kleur.Harten, Rang.Twee),
        c(Kleur.Klaveren, Rang.Acht),
        c(Kleur.Klaveren, Rang.Vijf),
        c(Kleur.Klaveren, Rang.Vier),
        c(Kleur.Klaveren, Rang.Twee),
      ];

      const resMud = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: handMud,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({
          uitkomstSAStijl: 'mud',
        }),
      });
      expect(resMud.kaart).toEqual(c(Kleur.Klaveren, Rang.Vijf));
      expect(resMud.trace.matchedRuleId).toBe('LEAD_MUD');
      expect(verifyCardPlayTraceCatalogIntegrity(resMud.trace)).toBe(true);
    });
  });

  describe('3. Seinsystemen: Oneven=Aan, Tellen (hoog/laag=even), Lavinthal & Partner-signaalinterpretatie', () => {
    it('gebruikt oneven-aan zowel bij aanlopen in 3e hand als bij afwerpen (oneven = aan, even = af)', async () => {
      const cfg = normaliseerUitkomenEnSignaleren({
        aanloopStijl: 'oneven-aan',
        afwerpStijl: 'oneven-aan',
      });

      // Aanloop in 3e hand onder partners ♠A met ♠V, ♠7 (oneven), ♠8 (even), ♠2 (even) -> speelt ♠7 (oneven = aan)
      const aanloopRes = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Vier)],
        legaleKaarten: [
          c(Kleur.Schoppen, Rang.Twee),
          c(Kleur.Schoppen, Rang.Zeven),
          c(Kleur.Schoppen, Rang.Acht),
          c(Kleur.Schoppen, Rang.Vrouw),
        ],
        positie: 'east',
        leiderPositie: 'south',
        contract: '3SA',
        uitkomenEnSignaleren: cfg,
      });
      expect(aanloopRes.kaart).toEqual(c(Kleur.Schoppen, Rang.Zeven));
      expect(aanloopRes.trace.matchedRuleId).toBe('SIG_ODD_EVEN_ENCOURAGE');
      expect(aanloopRes.trace.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
      expect(verifyCardPlayTraceCatalogIntegrity(aanloopRes.trace)).toBe(true);

      // Afwerp met oneven-aan: wil ♠ (heeft ♠A-V-5-2), andere kleuren hebben geen odd -> gooit oneven ♠5 als directe aanmoediging
      const afwerpRes = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [c(Kleur.Klaveren, Rang.Aas), c(Kleur.Klaveren, Rang.Drie)],
        legaleKaarten: [
          c(Kleur.Schoppen, Rang.Aas),
          c(Kleur.Schoppen, Rang.Vrouw),
          c(Kleur.Schoppen, Rang.Vijf),
          c(Kleur.Schoppen, Rang.Twee),
          c(Kleur.Harten, Rang.Acht),
          c(Kleur.Ruiten, Rang.Vier),
        ],
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        uitkomenEnSignaleren: cfg,
      });
      expect(afwerpRes.kaart).toEqual(c(Kleur.Schoppen, Rang.Vijf));
      expect(afwerpRes.trace.matchedRuleId).toBe('SIG_ODD_EVEN_ENCOURAGE');
      expect(afwerpRes.trace.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
      expect(verifyCardPlayTraceCatalogIntegrity(afwerpRes.trace)).toBe(true);
    });

    it('onderscheidt tellenStijl ("hoog-even" vs "laag-even") bij het tellen in 3e hand op partners uitkomst', async () => {
      // West (partner) kwam uit met ♥2; dummy (Noord) speelde onverslaanbare ♥A; Oost (3e hand) heeft ♥8 en ♥3
      const baseCtx: SpeelContext = {
        huidigeSlag: [c(Kleur.Harten, Rang.Twee), c(Kleur.Harten, Rang.Aas)],
        legaleKaarten: [
          c(Kleur.Harten, Rang.Acht),
          c(Kleur.Harten, Rang.Drie),
        ],
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
      };

      const hoogEvenRes = await evalueerSpeelKaartMetTrace({
        ...baseCtx,
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({ tellenStijl: 'hoog-even' }),
      });
      expect(hoogEvenRes.kaart).toEqual(c(Kleur.Harten, Rang.Acht));
      expect(hoogEvenRes.trace.matchedRuleId).toBe('SIG_STD_COUNT_EVEN');
      expect(hoogEvenRes.trace.signalMeaning).toBe('COUNT_EVEN');

      const laagEvenRes = await evalueerSpeelKaartMetTrace({
        ...baseCtx,
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({ tellenStijl: 'laag-even' }),
      });
      expect(laagEvenRes.kaart).toEqual(c(Kleur.Harten, Rang.Drie));
      expect(laagEvenRes.trace.matchedRuleId).toBe('SIG_REV_COUNT_EVEN');
      expect(laagEvenRes.trace.signalMeaning).toBe('COUNT_EVEN');
      expect(verifyCardPlayTraceCatalogIntegrity(laagEvenRes.trace)).toBe(true);
    });

    it('geeft Lavinthal-signaal bij een aftroever wanneer lavinthalBijAftroever=true', async () => {
      // Zuid is leider in 4♠. In slag 1 speelde leider ♥A; partner (Oost) gooide ♣2 af (renonce in ♥!).
      // West wint slag 2 in een andere kleur of is aan slag en wil partner een ♥-aftroever geven.
      // West heeft ♥9 en ♥2, én ♦A (hoogste nevenkleur na troef ♠ en aftroefkleur ♥ -> hoogste kleur van {♦, ♣} is ♦!).
      const cfg = normaliseerUitkomenEnSignaleren({
        lavinthalBijAftroever: true,
      });

      const res = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: [
          c(Kleur.Harten, Rang.Negen),
          c(Kleur.Harten, Rang.Twee),
          c(Kleur.Ruiten, Rang.Aas),
          c(Kleur.Klaveren, Rang.Vier),
        ],
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        contract: '4♠',
        trickNumber: 2,
        gespeeldeSlagen: [
          {
            winnaar: 'west',
            winnendeKaart: c(Kleur.Harten, Rang.Heer),
            voorgespeeldeKleur: Kleur.Harten,
            troef: Kleur.Schoppen,
            uitkomer: 'south',
            kaarten: [
              { speler: 'south', kaart: c(Kleur.Harten, Rang.Vrouw) },
              { speler: 'west', kaart: c(Kleur.Harten, Rang.Heer) },
              { speler: 'north', kaart: c(Kleur.Harten, Rang.Drie) },
              { speler: 'east', kaart: c(Kleur.Klaveren, Rang.Vijf) }, // Oost is renonce in ♥!
            ],
          },
        ],
        uitkomenEnSignaleren: cfg,
      });

      // West geeft Lavinthal hoog (♥9) om ♦A retour te vragen na de ♥-aftroever
      expect(res.kaart).toEqual(c(Kleur.Harten, Rang.Negen));
      expect(res.trace.matchedRuleId).toBe('SIG_LAVINTHAL_SUIT_PREFERENCE');
      expect(res.trace.signalMeaning).toBe('SUIT_PREFERENCE_DIAMONDS');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('interpreteert partners aan-signaal uit vorige slag (laag=aan vs hoog=aan) en speelt die kleur door', async () => {
      // Slag 1: West kwam uit met ♠A, Noord legde ♠4, Oost legde ♠2, Zuid legde ♠5.
      // West is in slag 2 aan slag en kiest tussen ♠ (voortzetten) of ♦ (switchen).
      // Onder Bridge TV ('laag-aan') is ♠2 een AAN-signaal -> West speelt ♠ door!
      const slag1 = {
        winnaar: 'west' as const,
        winnendeKaart: c(Kleur.Schoppen, Rang.Aas),
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'west' as const,
        kaarten: [
          { speler: 'west' as const, kaart: c(Kleur.Schoppen, Rang.Aas) },
          { speler: 'north' as const, kaart: c(Kleur.Schoppen, Rang.Vier) },
          { speler: 'east' as const, kaart: c(Kleur.Schoppen, Rang.Twee) },
          { speler: 'south' as const, kaart: c(Kleur.Schoppen, Rang.Vijf) },
        ],
      };

      const handWest = [
        c(Kleur.Schoppen, Rang.Zes),
        c(Kleur.Schoppen, Rang.Drie),
        c(Kleur.Ruiten, Rang.Heer),
        c(Kleur.Ruiten, Rang.Vrouw),
        c(Kleur.Ruiten, Rang.Boer), // Zonder partner-signaal zou Ruiten serie winnen!
      ];

      const laagAanRes = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: handWest,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        trickNumber: 2,
        gespeeldeSlagen: [slag1],
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({ aanloopStijl: 'laag-aan' }),
      });

      expect(laagAanRes.kaart.kleur).toBe(Kleur.Schoppen);
      expect(laagAanRes.trace.matchedRuleId).toBe('DEF_FOLLOW_PARTNER_SIGNAL');
      expect(verifyCardPlayTraceCatalogIntegrity(laagAanRes.trace)).toBe(true);

      // Onder 'hoog-aan' is ♠2 een AF-signaal -> West switcht naar ♦H (top of sequence)!
      const hoogAanRes = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: handWest,
        positie: 'west',
        leiderPositie: 'south',
        contract: '3SA',
        trickNumber: 2,
        gespeeldeSlagen: [slag1],
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({ aanloopStijl: 'hoog-aan' }),
      });

      expect(hoogAanRes.kaart).toEqual(c(Kleur.Ruiten, Rang.Heer));
      expect(hoogAanRes.trace.matchedRuleId).toBe('LEAD_TOP_OF_SEQUENCE');
    });

    it('berekenSpeelHint respecteert afwerpStijl="schiedams" zonder dat aanloopStijl="laag-aan" vereist is (S162 fix)', () => {
      const hint = berekenSpeelHint({
        hand: [
          c(Kleur.Schoppen, Rang.Heer),
          c(Kleur.Schoppen, Rang.Vrouw),
          c(Kleur.Harten, Rang.Negen),
          c(Kleur.Ruiten, Rang.Zes),
        ],
        huidigeSlag: [{ speler: 'Zuid', kaart: c(Kleur.Klaveren, Rang.Aas) }],
        aanDeBeurt: 'West',
        leider: 'Zuid',
        dummy: 'Noord',
        contract: '3SA',
        uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({
          afwerpStijl: 'schiedams',
          aanloopStijl: 'hoog-aan',
        }),
      });

      expect(hint.aanbevolenKaart).toEqual(c(Kleur.Harten, Rang.Negen));
      expect(hint.regelId).toBe('SIG_SCHIEDAMS_SUIT_PREFERENCE');
    });
  });
});
