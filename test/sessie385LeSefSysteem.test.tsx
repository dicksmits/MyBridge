import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { valideerNbbBscHom2025 } from '../src/engine/bidding/nbbBscHomValidator';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { voegSysteemRegelsSamen } from '../src/engine/jsonBiddingEngine';
import type { BiedSysteemProfiel, MeertaligeBiedTekst } from '../src/engine/biddingSchema';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
  detecteerSysteemConflicten,
} from '../src/engine/systemCardHelpers';
import { bepaalActieveSystemenVoorFamilie } from '../src/engine/conventieBibliotheekHelpers';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { SysteemkaartPdfView } from '../src/ui/components/convention/SysteemkaartPdfView';
import { Header } from '../src/ui/Header';
import { StartHub } from '../src/ui/components/StartHub';
import { CreditsSection } from '../src/ui/components/SupportAndCredits';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { stelActieveTaalIn } from '../src/i18n';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Speler } from '../src/types/cards';
import {
  APP_BUILD_DATE,
  APP_SESSION,
  APP_VERSION,
  getFormattedVersion,
} from '../src/config/version';

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  if (kaarten.length !== 13) {
    throw new Error(`Hand moet exact 13 kaarten hebben, kreeg ${kaarten.length}`);
  }
  return kaarten.map(([kleur, rang]) => ({ kleur, rang }));
}

function getLeSefSysteem(): BiedSysteemProfiel {
  const gevonden = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'le-sef');
  if (!gevonden) {
    throw new Error('Ingebouwd systeem "le-sef" ontbreekt in INGEBOUWDE_JSON_SYSTEMEN');
  }
  return gevonden;
}

function assertMeertaligB16(veld: unknown, context: string): void {
  expect(veld, `Ontbrekende tekst bij ${context}`).toBeDefined();
  expect(typeof veld, `${context} moet een { nl, en, fr } object zijn`).toBe('object');
  const tekst = veld as MeertaligeBiedTekst;
  expect(tekst.nl?.trim().length, `Lege nl bij ${context}`).toBeGreaterThan(0);
  expect(tekst.en?.trim().length, `Lege en bij ${context}`).toBeGreaterThan(0);
  expect(tekst.fr?.trim().length, `Lege fr bij ${context}`).toBeGreaterThan(0);
  expect(tekst.en, `EN gebruikt SA i.p.v. NT bij ${context}`).not.toMatch(/\b[1-7]?SA\b/);
  expect(tekst.nl, `NL gebruikt NT i.p.v. SA bij ${context}`).not.toMatch(/\b[1-7]?NT\b/);
  expect(tekst.fr, `FR gebruikt NT i.p.v. SA bij ${context}`).not.toMatch(/\b[1-7]?NT\b/);
}

function bod(niveau: number, kleur: BiedKleur, speler?: Speler): Bieding {
  return {
    type: BodType.Bod,
    niveau,
    kleur,
    isSansAtout: kleur === BiedKleur.SansAtout,
    ...(speler ? { speler } : {}),
  };
}

function pas(speler?: Speler): Bieding {
  return {
    type: BodType.Pas,
    ...(speler ? { speler } : {}),
  };
}

function kiesBod(
  hand: Hand,
  biedverloop: Bieding[],
  speler: Speler,
  dealer: Speler,
  systeem: BiedSysteemProfiel
) {
  const context = bepaalBiedContext(biedverloop, { speler, dealer });
  return bepaalBieding(hand, context, systeem);
}

describe('Sessie 385 — Nieuw standaard biedsysteem: Le SEF (Système d’Enseignement Français)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    userPreferencesStore.stelActiefSysteemIn('nbb-standaard-hoog-clubspelers');
  });

  describe('1. Registratie, schema-validatie, NBB 2025 en FFB-uitkomsten', () => {
    it('registreert le-sef als ingebouwd internationaal/secundair systeem zonder fouten, waarschuwingen of conflicten', () => {
      const leSef = getLeSefSysteem();
      expect(leSef.ingebouwd).toBe(true);
      expect(leSef.isStandaard).toBe(true);
      expect(leSef.isReadOnly).toBe(true);
      expect(leSef.schemaVersie).toBe(1);
      expect(leSef.categorie).toBe('internationaal');
      expect(leSef.secundair).toBe(true);
      expect('customRegels' in leSef).toBe(false);

      assertMeertaligB16(leSef.naamI18n, 'le-sef naamI18n');
      assertMeertaligB16(leSef.beschrijving, 'le-sef beschrijving');
      expect(leSef.naamI18n?.fr).toContain('Le SEF');
      expect(leSef.naamI18n?.nl).toContain('Le SEF');
      expect(leSef.naamI18n?.en).toContain('Le SEF');

      const { samengevoegdeBasis } = voegSysteemRegelsSamen(leSef, ALLE_BASIS_REGELS);
      const validatie = valideerBiedSysteemData({
        systeem: leSef,
        regels: samengevoegdeBasis,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(validatie.isGeldig, validatie.fouten.join('; ')).toBe(true);
      expect(validatie.fouten).toEqual([]);
      expect(validatie.waarschuwingen).toEqual([]);

      const resolved = resolveBiedSysteemRegels(leSef);
      expect(resolved.validatie.isGeldig).toBe(true);
      expect(resolved.regels.length).toBeGreaterThan(50);
      expect(detecteerSysteemConflicten(leSef)).toEqual([]);

      const bscRapport = valideerNbbBscHom2025({
        systeem: leSef,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(bscRapport.isVrij).toBe(true);
      expect(bscRapport.eenKlaver2025.isNatuurlijk2025).toBe(true);

      for (const regel of leSef.customRules ?? []) {
        assertMeertaligB16(regel.naam, `le-sef customRule ${regel.id}.naam`);
        assertMeertaligB16(regel.beschrijving, `le-sef customRule ${regel.id}.beschrijving`);
      }
    });

    it('configureert FFB-uitkomsten en Pair-impair tegenspel-signalering', () => {
      const leSef = getLeSefSysteem();
      const signaal = bepaalStandaardUitkomenEnSignaleren(leSef);
      const uitkomsten = bepaalStandaardUitkomsten(leSef);

      expect(signaal.uitkomstKleurStijl).toBe('4e-van-boven');
      expect(signaal.uitkomstSAStijl).toBe('4e-van-boven');
      expect(signaal.aanloopStijl).toBe('hoog-aan');
      expect(signaal.tellenStijl).toBe('hoog-even');
      expect(uitkomsten.saUitkomst).toBe('vierde-van-boven');
      expect(uitkomsten.signaleren.aanAf).toBe('hoog-aan');
      expect(uitkomsten.signaleren.distributie).toBe('hoog-laag-even');
      expect(uitkomsten.combinatieRegels.length).toBeGreaterThanOrEqual(8);
    });
  });

  describe('2. Authentieke FFB Le SEF openingen (1♣/1♦/1♥/1♠/1SA/2♣/2♦/2♥/2♠/2SA)', () => {
    it('opent 1♦ met 4+ ♦ én exact 4♠-4♥-3♦-2♣, en opent 1♣ met 3+ ♣ zonder 5M of 4♦', () => {
      const leSef = getLeSefSysteem();

      // Exact 4♠-4♥-3♦-2♣, 14 HCP -> in Le SEF verplicht 1♦ (nooit 1♣ met doubleton)
      const hand4432 = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const res4432 = kiesBod(hand4432, [], 'north', 'north', leSef);
      expect(res4432.bod.type).toBe(BodType.Bod);
      expect(res4432.bod.niveau).toBe(1);
      expect(res4432.bod.kleur).toBe(BiedKleur.Ruiten);

      // 4♠-4♥-2♦-3♣, 13 HCP -> 1♣ (3+ ♣)
      const hand4423 = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const res4423 = kiesBod(hand4423, [], 'north', 'north', leSef);
      expect(res4423.bod.type).toBe(BodType.Bod);
      expect(res4423.bod.niveau).toBe(1);
      expect(res4423.bod.kleur).toBe(BiedKleur.Klaveren);

      // 3-3-3-4 (4♣-3♦-3♥-3♠), 13 HCP -> 1♣
      const hand3334 = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const res3334 = kiesBod(hand3334, [], 'north', 'north', leSef);
      expect(res3334.bod.niveau).toBe(1);
      expect(res3334.bod.kleur).toBe(BiedKleur.Klaveren);
    });

    it('opent 1SA (15–17 gebalanceerd) en 2SA uitsluitend 20–21 HCP (22–23 gaat via 2♣ Fort indéterminé)', () => {
      const leSef = getLeSefSysteem();

      // 20 HCP gebalanceerd -> 2SA
      const hand20Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const res20 = kiesBod(hand20Bal, [], 'north', 'north', leSef);
      expect(res20.bod.niveau).toBe(2);
      expect(res20.bod.kleur).toBe(BiedKleur.SansAtout);

      // 22 HCP gebalanceerd -> 2♣ Fort indéterminé (en NIET 2SA!)
      const hand22Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const res22 = kiesBod(hand22Bal, [], 'north', 'north', leSef);
      expect(res22.bod.niveau).toBe(2);
      expect(res22.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(res22.bod.alert).toBe(true);
    });

    it('opent 2♦ Forcing de Manche (24+ HCP / 9+ speelslagen) met 2♥-relais, en nooit zwakke 2♦', () => {
      const leSef = getLeSefSysteem();

      // Zwakke 6-kaart ♦ met 8 HCP -> PAS (geen zwakke 2♦ in Le SEF)
      const zwakkeZesRuiten = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Zes],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const resZwakRuiten = kiesBod(zwakkeZesRuiten, [], 'north', 'north', leSef);
      expect(resZwakRuiten.bod.type).toBe(BodType.Pas);

      // Zwakke 6-kaart ♥ met 8 HCP -> WEL zwakke 2♥
      const zwakkeZesHarten = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const resZwakHarten = kiesBod(zwakkeZesHarten, [], 'north', 'north', leSef);
      expect(resZwakHarten.bod.niveau).toBe(2);
      expect(resZwakHarten.bod.kleur).toBe(BiedKleur.Harten);

      // 24 HCP gebalanceerd -> 2♦ Forcing de Manche
      const hand24Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const res24 = kiesBod(hand24Bal, [], 'north', 'north', leSef);
      expect(res24.bod.niveau).toBe(2);
      expect(res24.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(res24.bod.alert).toBe(true);

      // Zwakke hand van partner (5 HCP, ook mét een Aas!) antwoordt 2♥ relais na 2♦,
      // en nooit een zwakke-twee 2SA/3♦/3♣ regel.
      const antwZwakMetAas = maakHand([
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const res2hRelais = kiesBod(
        antwZwakMetAas,
        [bod(2, BiedKleur.Ruiten, 'north'), pas('east')],
        'south',
        'north',
        leSef
      );
      expect(res2hRelais.bod.niveau).toBe(2);
      expect(res2hRelais.bod.kleur).toBe(BiedKleur.Harten);
      expect(res2hRelais.bod.alert).toBe(true);

      // Na 2♦ - 2♥ herbiedt openaar 2SA met 24+ gebalanceerd
      const resRebid2Sa = kiesBod(
        hand24Bal,
        [
          bod(2, BiedKleur.Ruiten, 'north'),
          pas('east'),
          bod(2, BiedKleur.Harten, 'south'),
          pas('west'),
        ],
        'north',
        'north',
        leSef
      );
      expect(resRebid2Sa.bod.niveau).toBe(2);
      expect(resRebid2Sa.bod.kleur).toBe(BiedKleur.SansAtout);
    });
  });

  describe('3. Antwoorden & FFB-conventies (2-over-1 11+, 1SA 6–10, 2SA 11–12, Roudi, 3e kleur forcing, RKCB 3041)', () => {
    it('eist 11+ HCP voor 2-over-1 en laat 10 HCP zonder fit via 1SA lopen; 11–12 HCP gebalanceerd biedt 2SA', () => {
      const leSef = getLeSefSysteem();

      // 10 HCP (4-2-3-4? -> 2♠-3♥-4♦-4♣ = 10 HCP, zonder 4-kaart ♠, na 1♠ opening -> 1SA, geen 2♣!)
      const hand10ZonderFit = maakHand([
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const res10 = kiesBod(
        hand10ZonderFit,
        [bod(1, BiedKleur.Schoppen, 'north'), pas('east')],
        'south',
        'north',
        leSef
      );
      expect(res10.bod.niveau).toBe(1);
      expect(res10.bod.kleur).toBe(BiedKleur.SansAtout);

      // Zelfde shape maar 11 HCP en ongebalanceerd (2-2-4-5) -> 2♣ (2-over-1, 11+ HCP)
      const hand11Ongebal5Klaver = maakHand([
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const res11 = kiesBod(
        hand11Ongebal5Klaver,
        [bod(1, BiedKleur.Schoppen, 'north'), pas('east')],
        'south',
        'north',
        leSef
      );
      expect(res11.bod.niveau).toBe(2);
      expect(res11.bod.kleur).toBe(BiedKleur.Klaveren);

      // 11–12 HCP gebalanceerd (3-3-3-4) zonder majorfit na 1♠ -> 2SA inviterend
      const hand11Bal = maakHand([
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const res11Bal = kiesBod(
        hand11Bal,
        [bod(1, BiedKleur.Schoppen, 'north'), pas('east')],
        'south',
        'north',
        leSef
      );
      expect(res11Bal.bod.niveau).toBe(2);
      expect(res11Bal.bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('speelt Roudi 2♣, 3e kleur forcing 2♦ en RKCB 3041', () => {
      const leSef = getLeSefSysteem();

      // Roudi na 1♣ - 1♥ - 1SA met 11 HCP en 5-kaart ♥
      const roudiHand = maakHand([
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const resRoudi = kiesBod(
        roudiHand,
        [
          bod(1, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(1, BiedKleur.Harten, 'south'),
          pas('west'),
          bod(1, BiedKleur.SansAtout, 'north'),
          pas('east'),
        ],
        'south',
        'north',
        leSef
      );
      expect(resRoudi.bod.niveau).toBe(2);
      expect(resRoudi.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(resRoudi.bod.alert).toBe(true);

      // 3e kleur forcing na 1♣ - 1♥ - 2♣ met 12 HCP
      const derdeKleurHand = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const res3eKleur = kiesBod(
        derdeKleurHand,
        [
          bod(1, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(1, BiedKleur.Harten, 'south'),
          pas('west'),
          bod(2, BiedKleur.Klaveren, 'north'),
          pas('east'),
        ],
        'south',
        'north',
        leSef
      );
      expect(res3eKleur.bod.niveau).toBe(2);
      expect(res3eKleur.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(res3eKleur.bod.alert).toBe(true);

      // RKCB 3041: 0/3 keycards -> 5♣, 1/4 keycards -> 5♦ na 1♥ - 3♥ - 4SA
      const hand0Keycards = maakHand([
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const resRkcb0 = kiesBod(
        hand0Keycards,
        [
          bod(1, BiedKleur.Harten, 'north'),
          pas('east'),
          bod(3, BiedKleur.Harten, 'south'),
          pas('west'),
          bod(4, BiedKleur.SansAtout, 'north'),
          pas('east'),
        ],
        'south',
        'north',
        leSef
      );
      expect(resRkcb0.bod.niveau).toBe(5);
      expect(resRkcb0.bod.kleur).toBe(BiedKleur.Klaveren);
    });
  });

  describe('4. Helpers, UI (NL/EN/FR), FFB-credits & Sessie 385 versie', () => {
    it('toont juiste systeemkarakteristiek, bibliotheekbadge, PDF-tekst en internationale sectie in NL/EN/FR', () => {
      const leSef = getLeSefSysteem();
      const karNl = berekenSysteemKarakteristiek(leSef, 'nl');
      expect(karNl.saBereik).toBe('15–17 HCP');
      expect(karNl.tweeOpeningen).toContain('SEF 2♣/2♦');
      expect(karNl.tweeOpeningen).toContain('2♥/2♠');
      expect(karNl.tweeOpeningen).not.toContain('2♦/2♥/2♠');
      expect(karNl.belangrijksteConventies).toContain('Roudi');
      expect(karNl.belangrijksteConventies).toContain('3e Kleur Forcing');
      expect(karNl.belangrijksteConventies).toContain('RKCB 3041');

      const pdfNl = bouwSysteemkaartPdfData(leSef, { taal: 'nl' });
      expect(pdfNl.eenOpeningenTekst).toContain('1♦');
      expect(pdfNl.eenOpeningenTekst).toContain('4-4-3-2');

      expect(bepaalActieveSystemenVoorFamilie('roudi').badges).toContain('Le SEF');
      expect(bepaalActieveSystemenVoorFamilie('sef-sterke-opening').badges).toContain('Le SEF');

      stelActieveTaalIn('nl');
      const nlHtml = renderToStaticMarkup(<ConventionManagerView initieleWeergave="overzicht" />);
      expect(nlHtml).toContain('systeem-overzicht-kaart-le-sef');
      expect(nlHtml).toContain('Le SEF (Frans Standaard Systeem)');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(<ConventionManagerView initieleWeergave="overzicht" />);
      expect(frHtml).toContain('Le SEF (Système d’Enseignement Français)');

      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(<ConventionManagerView initieleWeergave="overzicht" />);
      expect(enHtml).toContain('Le SEF (French Standard System)');

      const pdfHtml = renderToStaticMarkup(<SysteemkaartPdfView profiel={leSef} />);
      expect(pdfHtml).toContain('Le SEF (French Standard System)');

      userPreferencesStore.stelActiefSysteemIn('le-sef');
      const headerHtml = renderToStaticMarkup(
        <Header actieveTab="spelen" onTabWissel={() => {}} />
      );
      expect(headerHtml).toContain('Le SEF (French Standard System)');
      const hubHtml = renderToStaticMarkup(
        <StartHub onStartVrijSpel={() => {}} onOpenToernooien={() => {}} />
      );
      expect(hubHtml).toContain('Le SEF (French Standard System)');
    });

    it('vermeldt FFB / Le SEF drietalig in CreditsSection en zet APP_SESSION op 385', () => {
      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const creditsHtml = renderToStaticMarkup(<CreditsSection />);
        expect(creditsHtml).toContain('data-testid="credits-kaart-ffb"');
        expect(creditsHtml).toContain('Fédération Française de Bridge');
        expect(creditsHtml).toContain('Le SEF');
      }

      expect(APP_SESSION).toBeGreaterThanOrEqual(385);
      expect(APP_VERSION).toBe('Alpha 1.0.0');
      expect(APP_BUILD_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(getFormattedVersion('nl')).toBe(
        `Versie: ${APP_VERSION}-dev.${APP_SESSION} (${APP_BUILD_DATE})`
      );
    });
  });
});
