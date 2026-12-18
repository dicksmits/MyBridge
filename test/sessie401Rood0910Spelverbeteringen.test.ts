import { describe, it, expect, afterEach } from 'vitest';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { leidProfielenAfUitBiedverloop } from '../src/engine/ai/handCounting';
import { berekenUitgeteldeVerdeling } from '../src/engine/ai/tactischeVerdeling';
import {
  kiesTactischeTieBreakerVoorPimc,
  type TactischeHeuristiekOpties,
} from '../src/engine/ai/tactischeTieBreaker';
import type { PimcKandidaatScore } from '../src/engine/ai/ddsStrategy';
import {
  DEFAULT_ROOD_0910_HEURISTIEKEN,
  getActieveRood0910Heuristieken,
  setActieveRood0910Heuristieken,
  moetSingletonStartTegenMancheVermijden,
  kiesOndubbelzinnigeLavinthalIntroefKaart,
  berekenOpenPlekkenPrior,
  identificeerGevaarlijkeHand,
} from '../src/engine/ai/rood0910Heuristieken';
import {
  parseBenchmarkCliArgs,
  resolveBenchmarkRobotInstellingen,
  formatteerFullBenchmarkTerminalRapport,
  formatteerFullBenchmarkMarkdownRapport,
  type FullGameBenchmarkRapport,
} from '../src/engine/fullGameBenchmark';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const maakPimcKandidaat = (
  kaart: Kaart,
  verwachteSlagen: number,
  kansContract = 0.72
): PimcKandidaatScore => ({
  kaart,
  cardString: `${kaart.kleur}:${kaart.rang}`,
  verwachteSlagen,
  kansContract,
  equivalenteKaarten: [kaart],
  evaluatieStatus: 'exact',
});

describe('Sessie 401 — Biedermeijer Rood 09 & 10: uitkomst, naspel, tempo en open-plekken tie-breakers', () => {
  afterEach(() => {
    setActieveRood0910Heuristieken(DEFAULT_ROOD_0910_HEURISTIEKEN);
  });

  describe('1. Uitkomstplan tegen troef (Rood 10)', () => {
    it('vermijdt automatische singleton-start tegen een manche met troeflengte (3 troeven incl. honneur) en weinig partner-entreekans', async () => {
      // Zuid/Noord bieden ongehinderd naar 4♠. West heeft 3 troeven met honneur (♠V-8-4),
      // 11 HCP (partner paste en komt waarschijnlijk niet op tijd aan slag), een 5-kaart ♦ en singleton ♣3.
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      const ctxBasis: SpeelContext = {
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 1,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        biedverloop,
      };

      expect(
        moetSingletonStartTegenMancheVermijden({
          context: ctxBasis,
          hand: westHand,
          troef: Kleur.Schoppen,
          kandidaatKleuren: [Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren],
        })
      ).toBe(true);

      // Met Rood 09/10 AAN: geen singleton ♣3, maar langste kleur ♦
      const resAan = await evalueerSpeelKaartMetTrace({
        ...ctxBasis,
        tactischeOpties: { rood0910Heuristieken: true },
      });
      expect(resAan.trace.matchedRuleId).not.toBe('LEAD_SINGLETON');
      expect(resAan.kaart.kleur).toBe(Kleur.Ruiten);
      expect(verifyCardPlayTraceCatalogIntegrity(resAan.trace)).toBe(true);

      // Met Rood 09/10 UIT (A/B-vergelijking): klassieke singleton-start ♣3 blijft beschikbaar
      const resUit = await evalueerSpeelKaartMetTrace({
        ...ctxBasis,
        tactischeOpties: { rood0910Heuristieken: false },
      });
      expect(resUit.trace.matchedRuleId).toBe('LEAD_SINGLETON');
      expect(resUit.kaart).toEqual(k(Kleur.Klaveren, Rang.Drie));
    });

    it('geeft een lichte PIMC tie-breaker bonus aan een troefuitkomst bij tegenpositie in een door leider/tegenstander geboden bijkleur (zonder harde override)', () => {
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const ctx: SpeelContext = {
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
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'south' },
        ],
      };

      const verdeling = berekenUitgeteldeVerdeling(ctx);
      // Bij gelijke PIMC-scores (0.00 verschil): voorkeur voor veilige troefuitkomst ♠2
      const gelijkeKandidaten = [
        maakPimcKandidaat(k(Kleur.Klaveren, Rang.Twee), 3.20, 0.45),
        maakPimcKandidaat(k(Kleur.Schoppen, Rang.Twee), 3.20, 0.45),
      ];

      const resGelijk = kiesTactischeTieBreakerVoorPimc(gelijkeKandidaten, ctx, verdeling, {
        rood0910Heuristieken: true,
      });
      expect(resGelijk.gekozen.kaart).toEqual(k(Kleur.Schoppen, Rang.Twee));
      expect(resGelijk.heeftTieBreakGewijzigd).toBe(true);

      // Bij bewezen PIMC-voorsprong (> 0.03 slagen): GEEN override!
      const duidelijkeKandidaten = [
        maakPimcKandidaat(k(Kleur.Klaveren, Rang.Twee), 3.85, 0.70),
        maakPimcKandidaat(k(Kleur.Schoppen, Rang.Twee), 3.20, 0.45),
      ];
      const resDuidelijk = kiesTactischeTieBreakerVoorPimc(duidelijkeKandidaten, ctx, verdeling, {
        rood0910Heuristieken: true,
      });
      expect(resDuidelijk.gekozen.kaart).toEqual(k(Kleur.Klaveren, Rang.Twee));
      expect(resDuidelijk.heeftTieBreakGewijzigd).toBe(false);
    });
  });

  describe('2. Naspel & introevers — ondubbelzinnige Lavinthal-spotkaart (Rood 10)', () => {
    it('kiest bij naspel naar partners renonce een ondubbelzinnige Lavinthal-spotkaart (hoog = hogere kleur, laag = lagere kleur) i.p.v. een dubbelzinnig plaatje', () => {
      // Troef = ♥, ruffSuit = ♦. Overige nevenkleuren: ♠ (hoog) en ♣ (laag).
      // Verdediger heeft ♦H-9-5-2.
      const ruffKaarten = [
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
      ];

      // Entree in ♠ (hogere kleur) -> kies ♦9 (hoogste spotkaart <= 10), NIET het dubbelzinnige plaatje ♦H!
      const metSchoppenEntree = kiesOndubbelzinnigeLavinthalIntroefKaart(
        ruffKaarten,
        {
          [Kleur.Schoppen]: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Acht)],
          [Kleur.Harten]: [k(Kleur.Harten, Rang.Zes)],
          [Kleur.Ruiten]: ruffKaarten,
          [Kleur.Klaveren]: [k(Kleur.Klaveren, Rang.Zeven), k(Kleur.Klaveren, Rang.Drie)],
        },
        Kleur.Harten,
        Kleur.Ruiten
      );
      expect(metSchoppenEntree.kaart).toEqual(k(Kleur.Ruiten, Rang.Negen));
      expect(metSchoppenEntree.gevraagdeKleur).toBe(Kleur.Schoppen);
      expect(metSchoppenEntree.vermijdtPlaatje).toBe(true);

      // Entree in ♣ (lagere kleur) -> kies ♦2 (laagste spotkaart)
      const metKlaverenEntree = kiesOndubbelzinnigeLavinthalIntroefKaart(
        ruffKaarten,
        {
          [Kleur.Schoppen]: [k(Kleur.Schoppen, Rang.Acht), k(Kleur.Schoppen, Rang.Vier)],
          [Kleur.Harten]: [k(Kleur.Harten, Rang.Zes)],
          [Kleur.Ruiten]: ruffKaarten,
          [Kleur.Klaveren]: [k(Kleur.Klaveren, Rang.Aas), k(Kleur.Klaveren, Rang.Heer)],
        },
        Kleur.Harten,
        Kleur.Ruiten
      );
      expect(metKlaverenEntree.kaart).toEqual(k(Kleur.Ruiten, Rang.Twee));
      expect(metKlaverenEntree.gevraagdeKleur).toBe(Kleur.Klaveren);
    });

    it('gebruikt in de PIMC tie-breaker een ondubbelzinnige Lavinthal-spotkaart (♦9 boven ♦H) bij partners renonce zonder bewezen DDS-slagen te overrulen', () => {
      // Contract 4♥ door Zuid. In slag 1 bleek Oost (partner van West) renonce in ♦!
      const slag1: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Ruiten,
        uitkomer: 'west',
        winnaar: 'west',
        winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Aas) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vier) },
          { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Twee) }, // Oost is renonce in ♦!
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Zes) },
        ],
      };

      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const ctx: SpeelContext = {
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♥',
        troef: Kleur.Harten,
        trickNumber: 2,
        huidigeSlag: [],
        legaleKaarten: westHand,
        hand: westHand,
        gespeeldeSlagen: [slag1],
      };

      const verdeling = berekenUitgeteldeVerdeling(ctx);
      const kandidaten = [
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Heer), 4.0, 0.8),
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Negen), 4.0, 0.8),
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Twee), 4.0, 0.8),
      ];

      const res = kiesTactischeTieBreakerVoorPimc(kandidaten, ctx, verdeling, {
        rood0910Heuristieken: true,
      });
      // Met ♠A als entree vraagt ♦9 ondubbelzinnig om ♠ en vermijdt plaatje ♦H
      expect(res.gekozen.kaart).toEqual(k(Kleur.Ruiten, Rang.Negen));
      expect(res.heeftTieBreakGewijzigd).toBe(true);
    });
  });

  describe('3. Tegenspel-tempo & hold-up tegen 3SA (Rood 09)', () => {
    it('schakelt tegen 3SA alert over naar een sterke eigen aanvalskleur wanneer partners slag-1 uitkomst passief/dood blijkt tegen dummy', async () => {
      // Contract 3SA door Zuid. West (partner van Oost) kwam passief uit met ♣9 (top-of-nothing).
      // Dummy (Noord) legt ♣A-H-V-4 open met zwakke ♥6-4-2. Oost wint slag 2 met ♦A en zit aan slag
      // met een sterke aanvalskleur ♥H-V-B-9-3: wacht niet passief met ♣ maar schakelt direct over op ♥H!
      const slag1: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Klaveren,
        uitkomer: 'west',
        winnaar: 'north',
        winnendeKaart: k(Kleur.Klaveren, Rang.Vrouw),
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Negen) },
          { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
          { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vijf) },
          { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Twee) },
        ],
      };
      const slag2: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Ruiten,
        uitkomer: 'north',
        winnaar: 'east',
        winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
        kaarten: [
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Drie) },
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Zeven) },
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vier) },
        ],
      };

      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vier),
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
        dummy: dummyHand,
        gespeeldeSlagen: [slag1, slag2],
        tactischeOpties: { rood0910Heuristieken: true },
      });

      expect(res.kaart).toEqual(k(Kleur.Harten, Rang.Heer));
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('voorkomt onnodig ophouden tegen 3SA wanneer dummy zij-entrees heeft en verdediger een directe tempo-switch klaar heeft', () => {
      // Contract 3SA door Zuid. Leider valt dummy's 5-kaart ♦ aan met ♦V; dummy heeft ook ♠A-H als entree!
      // Oost heeft ♦A-5 en een sterke aanvalskleur ♥H-V-B-9-3 richting dummy's zwakke ♥6-4-2.
      // Op gelijke PIMC-scores wint de directe overname + tempo-switch (♦A) de tie-break boven zinloos ophouden (♦5).
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
      ];

      const ctx: SpeelContext = {
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Vrouw), k(Kleur.Ruiten, Rang.Drie), k(Kleur.Ruiten, Rang.Vier)],
        huidigeSlagSpelers: [
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Drie) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vier) },
        ],
        legaleKaarten: [k(Kleur.Ruiten, Rang.Aas), k(Kleur.Ruiten, Rang.Vijf)],
        hand: oostHand,
        dummy: dummyHand,
        gespeeldeSlagen: [],
      };

      const verdeling = berekenUitgeteldeVerdeling(ctx);
      const kandidaten = [
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Vijf), 4.0, 0.55),
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Aas), 4.0, 0.55),
      ];

      const res = kiesTactischeTieBreakerVoorPimc(kandidaten, ctx, verdeling, {
        rood0910Heuristieken: true,
      });
      expect(res.gekozen.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
    });
  });

  describe('4. Verdelings-/open-plekken-prior & gevaarlijke hand (Rood 09)', () => {
    it('herkent Unusual 2SA, Michaels cuebid en Ghestem in leidProfielenAfUitBiedverloop', () => {
      // Unusual 2SA over 1♠: 5+ ♦ en 5+ ♣, ongebalanceerd
      const unusualProfielen = leidProfielenAfUitBiedverloop([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'west' },
      ]);
      expect(unusualProfielen.west.minKleurlengtes[Kleur.Ruiten]).toBeGreaterThanOrEqual(5);
      expect(unusualProfielen.west.minKleurlengtes[Kleur.Klaveren]).toBeGreaterThanOrEqual(5);
      expect(unusualProfielen.west.isGebalanceerd).toBe(false);

      // Michaels cuebid 2♦ over 1♦: 5+ ♠ en 5+ ♥
      const michaelsProfielen = leidProfielenAfUitBiedverloop([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'west' },
      ]);
      expect(michaelsProfielen.west.minKleurlengtes[Kleur.Schoppen]).toBeGreaterThanOrEqual(5);
      expect(michaelsProfielen.west.minKleurlengtes[Kleur.Harten]).toBeGreaterThanOrEqual(5);

      // Ghestem 3♣ over 1♦ met herkomst/uitleg: twee hoogste ongeboden kleuren (♠ + ♥)
      const ghestemProfielen = leidProfielenAfUitBiedverloop([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        {
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Klaveren,
          speler: 'west',
          uitleg: 'Ghestem: 5+ schoppen en 5+ harten',
        },
      ]);
      expect(ghestemProfielen.west.minKleurlengtes[Kleur.Schoppen]).toBeGreaterThanOrEqual(5);
      expect(ghestemProfielen.west.minKleurlengtes[Kleur.Harten]).toBeGreaterThanOrEqual(5);
    });

    it('berekent open plekken na een preëmpt en kiest bij gelijke PIMC-scores voor de snit naar de hand met meer open plekken (zonder override bij bewezen slagverschil)', () => {
      // West opende/tussenbood preëmptief 3♥ (7+ ♥). Zuid speelt 4♠ en moet in ♦ beslissen
      // over de missende ♦V (snijden over Oost met ~11 open plekken vs. slaan met ♦H / snijden over West met ~6 open plekken).
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const ctx: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
        troef: Kleur.Schoppen,
        trickNumber: 5,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Twee), k(Kleur.Ruiten, Rang.Drie)],
        huidigeSlagSpelers: [
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Twee) },
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Drie) },
        ],
        legaleKaarten: [
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Boer),
          k(Kleur.Ruiten, Rang.Tien),
          k(Kleur.Ruiten, Rang.Vier),
        ],
        hand: zuidHand,
        dummy: dummyHand,
        biedverloop: [
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Pas, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'south' },
        ],
      };

      const verdeling = berekenUitgeteldeVerdeling(ctx);
      const openPlekken = berekenOpenPlekkenPrior(ctx, verdeling, Kleur.Ruiten);
      expect(openPlekken).toBeDefined();
      expect(openPlekken!.openPlekkenPerSpeler.east).toBeGreaterThan(
        openPlekken!.openPlekkenPerSpeler.west
      );

      // Gelijke PIMC-scores: ♦B (snit op Oost, die veel meer open plekken heeft) wint van ♦A (slaan)
      const optiesAan: TactischeHeuristiekOpties = { rood0910Heuristieken: true };
      const gelijkeKandidaten = [
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Aas), 10.0, 0.85),
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Boer), 10.0, 0.85),
      ];
      const resSnit = kiesTactischeTieBreakerVoorPimc(
        gelijkeKandidaten,
        ctx,
        verdeling,
        optiesAan
      );
      expect(resSnit.gekozen.kaart).toEqual(k(Kleur.Ruiten, Rang.Boer));
      expect(resSnit.heeftTieBreakGewijzigd).toBe(true);

      // Bewezen PIMC-voorsprong voor ♦A: GEEN override!
      const bewezenKandidaten = [
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Aas), 10.45, 0.96),
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Boer), 10.0, 0.85),
      ];
      const resBewezen = kiesTactischeTieBreakerVoorPimc(
        bewezenKandidaten,
        ctx,
        verdeling,
        optiesAan
      );
      expect(resBewezen.gekozen.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
      expect(resBewezen.heeftTieBreakGewijzigd).toBe(false);
    });

    it('identificeert de gevaarlijke hand in 3SA en vermijdt bij gelijke PIMC-scores een snit richting de gevaarlijke hand', () => {
      // Contract 3SA door Zuid. West bood preëmptief 2♠ (6+ ♠) en kwam uit met ♠H -> West is de gevaarlijke hand!
      // Zuid (in dummy Noord met ♦A-V-9-4 vs. Zuid ♦H-B-8-2) speelt een tweezijdige snit om ♦V/♦B:
      // een snit die kan verliezen aan West (gevaarlijke hand) wordt vermeden t.o.v. de veilige richting.
      const slag1: GespeeldeSlagInfo = {
        voorgespeeldeKleur: Kleur.Schoppen,
        uitkomer: 'west',
        winnaar: 'south',
        winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
        kaarten: [
          { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Heer) },
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
          { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Twee) },
          { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Aas) },
        ],
      };

      const zuidHand: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Heer),
      ];

      const ctx: SpeelContext = {
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 2,
        huidigeSlag: [k(Kleur.Ruiten, Rang.Vijf), k(Kleur.Ruiten, Rang.Zes)],
        huidigeSlagSpelers: [
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vijf) },
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Zes) },
        ],
        legaleKaarten: [k(Kleur.Ruiten, Rang.Aas), k(Kleur.Ruiten, Rang.Boer)],
        hand: zuidHand,
        dummy: dummyHand,
        gespeeldeSlagen: [slag1],
        biedverloop: [
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'west' },
          { type: BodType.Pas, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
        ],
      };

      const verdeling = berekenUitgeteldeVerdeling(ctx);
      expect(identificeerGevaarlijkeHand(ctx, verdeling)).toBe('west');

      // ♦B snijdt richting West (gevaarlijke hand, én minder open plekken in ♦ door 2♠-preëmpt) ->
      // maar let op: Oost heeft juist meer open plekken en zit VOOR Zuid!
      // Als we snijden met ♦B en ♦V zit bij West (achter Zuid), wint West de slag en loopt met ♠!
      // Hier verliest ♦B juist aan West (4e hand = west), dus ♦A vermijdt de gevaarlijke hand West!
      const ctxSnitNaarWest: SpeelContext = {
        ...ctx,
        // West is 4e hand: als Zuid ♦B speelt en West heeft ♦V, komt gevaarlijke hand West aan slag!
        huidigeSlag: [k(Kleur.Ruiten, Rang.Vijf), k(Kleur.Ruiten, Rang.Zes)],
        huidigeSlagSpelers: [
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vijf) },
          { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Zes) },
        ],
      };
      // Verwijder het open-plekken-conflict door gelijke verdeling (geen preëmpt) maar wel West's ♠-uitkomst op slag 1
      const ctxPuurGevaar: SpeelContext = {
        ...ctxSnitNaarWest,
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
          { type: BodType.Pas, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
        ],
      };
      const verdelingGevaar = berekenUitgeteldeVerdeling(ctxPuurGevaar);
      expect(identificeerGevaarlijkeHand(ctxPuurGevaar, verdelingGevaar)).toBe('west');

      const kandidaten = [
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Boer), 9.0, 0.78),
        maakPimcKandidaat(k(Kleur.Ruiten, Rang.Aas), 9.0, 0.78),
      ];
      const res = kiesTactischeTieBreakerVoorPimc(kandidaten, ctxPuurGevaar, verdelingGevaar, {
        rood0910Heuristieken: true,
      });
      // Met West als gevaarlijke 4e hand achter Zuid vermijdt Zuid de snit in West en kiest ♦A
      expect(res.gekozen.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
    });
  });

  describe('5. A/B-schakelaar en benchmark CLI-ondersteuning (--rood-heuristics)', () => {
    it('ondersteunt aan/uit schakelen via globale flag en CLI-argumenten zonder bestaande defaults te breken', () => {
      expect(getActieveRood0910Heuristieken()).toBe(true);
      setActieveRood0910Heuristieken(false);
      expect(getActieveRood0910Heuristieken()).toBe(false);
      setActieveRood0910Heuristieken(true);
      expect(getActieveRood0910Heuristieken()).toBe(true);

      const defaultArgs = parseBenchmarkCliArgs([]);
      expect(defaultArgs.roodHeuristics).toBe(true);

      const offArgs = parseBenchmarkCliArgs(['--rood-heuristics', 'off']);
      expect(offArgs.roodHeuristics).toBe(false);

      const noFlagArgs = parseBenchmarkCliArgs(['--no-rood-heuristics']);
      expect(noFlagArgs.roodHeuristics).toBe(false);

      const onArgs = parseBenchmarkCliArgs(['--rood-heuristics=on']);
      expect(onArgs.roodHeuristics).toBe(true);

      expect(() => parseBenchmarkCliArgs(['--rood-heuristics', 'misschien'])).toThrow(
        /rood-heuristics/i
      );

      const instOff = resolveBenchmarkRobotInstellingen({ rood0910Heuristieken: false });
      expect(instOff.rood0910Heuristieken).toBe(false);

      const dummyRapport: FullGameBenchmarkRapport = {
        versie: 1,
        gegenereerdOp: '2026-12-18T00:00:00.000Z',
        bronBestand: 'test.pbn',
        ddsBackendSamenvatting: 'TypeScript DDS-solver (fallback)',
        doorlooptijdMs: 120,
        totaalSpellen: 0,
        systeem: {
          systeemId: 'nbb-standaard-hoog',
          systeemNaam: 'NBB Standaard Hoog',
          isIngebouwd: true,
          actieveConventies: [],
          uitkomenSamenvatting: 'Standaard',
        },
        robotInstellingen: instOff,
        biedStatistieken: {
          totaalSpellen: 0,
          rondgepast: 0,
          gemisteManches: 0,
          gemisteSlems: 0,
          overbodenContracten: 0,
          gemisteHogeKleurFits: 0,
          gemiddeldBiedImpTovPar: 0,
          gemiddeldAbsBiedImpTovPar: 0,
          gemiddeldTotaalImpTovPar: 0,
          gemiddeldAbsTotaalImpTovPar: 0,
          referentieSpellen: 0,
          referentieExactMatch: 0,
        },
        kaartspelStatistieken: {
          gespeeldeSpellen: 0,
          gemiddeldSlagVerschilLeiderVsDds: 0,
          gemiddeldAbsSlagVerschil: 0,
          aantalTroefContracten: 0,
          gemiddeldSlagVerschilTroef: 0,
          aantalSaContracten: 0,
          gemiddeldSlagVerschilSa: 0,
          perCategorie: {
            deelscore: { aantal: 0, gemiddeldSlagVerschil: 0 },
            manche: { aantal: 0, gemiddeldSlagVerschil: 0 },
            slem: { aantal: 0, gemiddeldSlagVerschil: 0 },
          },
          totaalAfspelFouten: 0,
          totaalAfspelSlagVerlies: 0,
          totaalTegenspelFouten: 0,
          totaalTegenspelSlagVerlies: 0,
        },
        topUitschieters: [],
        resultaten: [],
      };

      const terminal = formatteerFullBenchmarkTerminalRapport(dummyRapport);
      const markdown = formatteerFullBenchmarkMarkdownRapport(dummyRapport);
      expect(terminal).toMatch(/Rood 09\/10.*uit/i);
      expect(markdown).toMatch(/Rood 09\/10.*uit/i);
    });
  });
});
