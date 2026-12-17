import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import { bepaalBieding } from '../src/engine/biddingEngine';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { detecteerSysteemConflicten } from '../src/ui/components/ConventionManagerView';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  haalFamiliesVoorHoofdstuk,
} from '../src/engine/systemCardHelpers';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

class InMemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  if (kaarten.length !== 13) {
    throw new Error(`Verwacht 13 kaarten, kreeg ${kaarten.length}`);
  }
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(biedverloop: BiedContext['biedverloop'] = [], speler: BiedContext['speler'] = 'south'): BiedContext {
  const laatsteNietPas = [...biedverloop].reverse().find((b) => b.type !== BodType.Pas);
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: laatsteNietPas?.type === BodType.Double,
    isRegedoubleerd: laatsteNietPas?.type === BodType.Redouble,
    kwetsbaarheid: { wij: false, zij: false },
    speler,
  };
}

describe('Opdracht 152, 153, 154 & 155 — Extern Biedsysteem: Bridge TV (v1.12)', () => {
  const bridgeTvPad = path.resolve(__dirname, '../examples/bridge-tv/bridge-tv.json');
  const bridgeTvReadmePad = path.resolve(__dirname, '../examples/bridge-tv/README.md');
  let storage: InMemoryStorage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    storage = new InMemoryStorage();
    store = new UserBiddingSystemStore(storage);
  });

  afterEach(() => {
    storage.clear();
  });

  it('valideert en laadt examples/bridge-tv/bridge-tv.json foutloos via importeerSysteemUitJson zonder systeemconflicten', () => {
    expect(fs.existsSync(bridgeTvPad)).toBe(true);
    expect(fs.existsSync(bridgeTvReadmePad)).toBe(true);
    const jsonInhoud = fs.readFileSync(bridgeTvPad, 'utf8');

    const geimporteerd = store.importeerSysteemUitJson(jsonInhoud);
    expect(geimporteerd.id).toBe('bridge-tv-v1-12');
    expect(geimporteerd.naam).toBe('Bridge TV Systeem (v1.12)');
    expect(geimporteerd.ingebouwd).toBe(false);
    expect(geimporteerd.isReadOnly).toBe(false);

    expect(geimporteerd.uitkomenEnSignaleren).toEqual({
      uitkomstTegenKleur: '1e / 3e / 5e (AH sec = Heer; van series hoogste)',
      uitkomstTegenSA: 'Kleintje plaatje, 2e van slechte kleuren, hoogste van (interne) series',
      aanloopSignaal: 'Laag = aan, Hoog = af',
      afwerpSignaal: 'Laag = aan, Hoog = af (Lavinthal bij aftroever)',
      tellenSignaal: 'Laag = even, Hoog = oneven (Lavinthal bij aftroever)',
      uitkomstKleurStijl: '1-3-5',
      ahTegenKleur: 'heer-van-ah-sec',
      uitkomstSAStijl: 'kleintje-plaatje-2e-slecht',
      aanloopStijl: 'laag-aan',
      afwerpStijl: 'laag-aan',
      tellenStijl: 'laag-even',
      lavinthalBijAftroever: true,
      smithEcho: false,
    });

    expect(geimporteerd.actieveFamilies['opening-1sa-15-17']).toBe(true);
    expect(geimporteerd.familieKeuzes?.['opening-1sa-15-17']?.vijfKaartHoog).toBe('ja');
    expect(geimporteerd.actieveFamilies['niemeijer-2sa']).toBe(true);
    expect(geimporteerd.actieveFamilies['xy-sa']).toBe(true);
    expect(geimporteerd.actieveFamilies['rkcb']).toBe(true);
    expect(geimporteerd.familieKeuzes?.['rkcb']?.variant).toBe('1430');
    expect(geimporteerd.actieveFamilies['negatief-doublet']).toBe(true);
    expect(geimporteerd.familieKeuzes?.['negatief-doublet']?.totEnMetNiveau).toBe('4H');
    expect(geimporteerd.actieveFamilies['btv-opening-1-amersfoort']).toBe(true);
    expect(geimporteerd.actieveFamilies['transfer-walsh-1c']).toBe(true);
    expect(geimporteerd.actieveFamilies['twee-over-een-gf']).toBe(true);
    expect(geimporteerd.actieveFamilies['inverted-minors']).toBe(true);
    expect(geimporteerd.actieveFamilies['lebensohl']).toBe(true);
    expect(geimporteerd.actieveFamilies['minor-transfers-2s-3c']).toBe(true);
    expect(geimporteerd.actieveFamilies['zwakke-twee']).toBe(true);
    expect(geimporteerd.actieveFamilies['preempts-normaal']).toBe(true);
    expect(geimporteerd.actieveFamilies['gambling-3sa']).toBe(true);
    expect(geimporteerd.actieveFamilies['btv-slem']).toBe(true);
    expect(geimporteerd.actieveFamilies['btv-verdediging-competitief']).toBe(true);
    expect(geimporteerd.actieveFamilies['michaels-unusual-2sa']).toBe(true);
    expect(geimporteerd.actieveFamilies['landy']).toBe(true);
    expect(geimporteerd.actieveFamilies['multi-landy']).toBe(false);
    expect(geimporteerd.actieveFamilies['gerber']).toBe(false);

    const h2 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '2-niveau-preemptief')!;
    const h3 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'sa-systeem')!;
    const h4 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'speciale-conventies-tussenbieden')!;
    const h5 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'slem-bieden')!;
    expect(haalFamiliesVoorHoofdstuk(geimporteerd, h2).some((f) => f.id === 'gambling-3sa')).toBe(true);
    expect(haalFamiliesVoorHoofdstuk(geimporteerd, h3).some((f) => f.id === 'minor-transfers-2s-3c')).toBe(true);
    expect(haalFamiliesVoorHoofdstuk(geimporteerd, h3).some((f) => f.id === 'niemeijer-2sa')).toBe(true);
    expect(haalFamiliesVoorHoofdstuk(geimporteerd, h4).some((f) => f.id === 'btv-verdediging-competitief')).toBe(true);
    expect(haalFamiliesVoorHoofdstuk(geimporteerd, h5).some((f) => f.id === 'btv-slem')).toBe(true);

    const { validatie, regels } = resolveBiedSysteemRegels(geimporteerd);
    expect(validatie.isGeldig).toBe(true);
    expect(validatie.fouten).toEqual([]);
    expect(regels.length).toBeGreaterThan(50);
    expect(detecteerSysteemConflicten(geimporteerd)).toEqual([]);
  });

  it('opent 1♣ op exact 4♠-4♥-3♦-2♣ (12–14 HCP) maar past met 11 HCP 4-4-3-2 (Regel van 20), en opent 1♠ met 11 HCP 5♠-4♥', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    // ♠ AHxx ♥ HVxx ♦ Vxx ♣ xx = 12 HCP, 4♠-4♥-3♦-2♣ -> 1♣
    const hand4432Met12 = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Twee],
    ]);
    const res12 = bepaalBieding(hand4432Met12, basisContext(), profiel);
    expect(res12.bod.type).toBe(BodType.Bod);
    expect(res12.bod.niveau).toBe(1);
    expect(res12.bod.kleur).toBe(BiedKleur.Klaveren);

    // 11 HCP 4-4-3-2 -> 11 + 4 + 4 = 19 < 20 -> PAS
    const hand4432Met11 = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Twee],
    ]);
    const res11Bal = bepaalBieding(hand4432Met11, basisContext(), profiel);
    expect(res11Bal.bod.type).toBe(BodType.Pas);

    // 11 HCP 5♠-4♥-2♦-2♣ -> 11 + 5 + 4 = 20 -> 1♠
    const hand54Met11 = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Twee],
    ]);
    const res11Regel20 = bepaalBieding(hand54Met11, basisContext(), profiel);
    expect(res11Regel20.bod.type).toBe(BodType.Bod);
    expect(res11Regel20.bod.niveau).toBe(1);
    expect(res11Regel20.bod.kleur).toBe(BiedKleur.Schoppen);

    // 3♠-4♥-4♦-2♣ (12 HCP, niet exact 4♠-4♥-3♦-2♣) -> opent 1♦, niet 1♣ op 2-kaart
    const hand3442 = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Twee],
    ]);
    const res1d = bepaalBieding(hand3442, basisContext(), profiel);
    expect(res1d.bod.type).toBe(BodType.Bod);
    expect(res1d.bod.niveau).toBe(1);
    expect(res1d.bod.kleur).toBe(BiedKleur.Ruiten);
  });

  it('voert Amersfoort transfers en opener-herbiedingen na 1♣ uit (1♦=4+♥, 1♥=4+♠, 1♠=geen 4M, en 1♥/2♥/2SA herbiedingen)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));
    const contextNa1c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );

    // Antwoord 1♦ (alert, 4+ ♥)
    const handMet4H = maakHand([
      [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Zes],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const antw1d = bepaalBieding(handMet4H, contextNa1c, profiel);
    expect(antw1d.bod.niveau).toBe(1);
    expect(antw1d.bod.kleur).toBe(BiedKleur.Ruiten);
    expect(antw1d.bod.alert).toBe(true);

    // Antwoord 1♥ (alert, 4+ ♠)
    const handMet4S = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Zes],
      [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const antw1h = bepaalBieding(handMet4S, contextNa1c, profiel);
    expect(antw1h.bod.niveau).toBe(1);
    expect(antw1h.bod.kleur).toBe(BiedKleur.Harten);
    expect(antw1h.bod.alert).toBe(true);

    // Antwoord 1♠ (alert, geen 4M, met 4+ ♦)
    const handGeen4MMet4D = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Zes],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const antw1s = bepaalBieding(handGeen4MMet4D, contextNa1c, profiel);
    expect(antw1s.bod.niveau).toBe(1);
    expect(antw1s.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(antw1s.bod.alert).toBe(true);

    // Herbieding na 1♣ - 1♦: 1♥ (3-kaart steun, 12-17 HCP)
    const contextNa1c1d = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener3H = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebid1h = bepaalBieding(opener3H, contextNa1c1d, profiel);
    expect(rebid1h.bod.niveau).toBe(1);
    expect(rebid1h.bod.kleur).toBe(BiedKleur.Harten);

    // Herbieding na 1♣ - 1♦: 2♥ (4-kaart steun, 12-14 evenwichtig)
    const opener4HBal = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebid2h = bepaalBieding(opener4HBal, contextNa1c1d, profiel);
    expect(rebid2h.bod.niveau).toBe(2);
    expect(rebid2h.bod.kleur).toBe(BiedKleur.Harten);

    // Herbieding na 1♣ - 1♦: 2SA (18-19 evenwichtig, ook met 3-kaart ♥)
    const opener18Bal3H = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebid2sa = bepaalBieding(opener18Bal3H, contextNa1c1d, profiel);
    expect(rebid2sa.bod.niveau).toBe(2);
    expect(rebid2sa.bod.kleur).toBe(BiedKleur.SansAtout);
  });

  it('voert Bridge TV Inverted Minors uit (1♣–2♣ forcing, 1♣–2♣–2SA 12–14 bal, 1♣–2♣–3SA 18–19 bal, 14+ splinter)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    // 1♣ – 2♣ (10+ HCP, 5+ ♣, geen 4-kaart hoog)
    const contextNa1c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const invMinorHand = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const antw2c = bepaalBieding(invMinorHand, contextNa1c, profiel);
    expect(antw2c.bod.niveau).toBe(2);
    expect(antw2c.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(antw2c.bod.alert).toBe(true);

    // 1♣ – 2♣ – 2SA (12–14 evenwichtig, zelfs met ♥/♠ stoppers)
    const contextNa1c2c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener14Bal = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebid2sa = bepaalBieding(opener14Bal, contextNa1c2c, profiel);
    expect(rebid2sa.bod.niveau).toBe(2);
    expect(rebid2sa.bod.kleur).toBe(BiedKleur.SansAtout);

    // 1♣ – 2♣ – 3SA (18–19 evenwichtig)
    const opener18Bal = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebid3sa = bepaalBieding(opener18Bal, contextNa1c2c, profiel);
    expect(rebid3sa.bod.niveau).toBe(3);
    expect(rebid3sa.bod.kleur).toBe(BiedKleur.SansAtout);

    // 1♣ – 2♣ – 3♠ (14+ HCP, singleton/renonce ♠ splinter)
    const openerSplinterS = maakHand([
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebidSplinter = bepaalBieding(openerSplinterS, contextNa1c2c, profiel);
    expect(rebidSplinter.bod.niveau).toBe(3);
    expect(rebidSplinter.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(rebidSplinter.bod.alert).toBe(true);

    // Extra sanity check op directe JSON engine call
    const resDirect = bepaalBiedingMetJSON(profiel, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, contextNa1c2c, opener14Bal);
    expect(resDirect.bod).toBe('2SA');
  });

  it('ondersteunt Amersfoort 3♥/splinters na 1♣–1♦ en 1♠/2♠/2SA na 1♣–1♥', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));
    const contextNa1c1d = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );

    // 1♣ – 1♦ – 3♥ (13–14 HCP met 4♥ + singleton/renonce)
    const opener13Sing4H = maakHand([
      [Kleur.Schoppen, Rang.Zeven],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]);
    const rebid3h = bepaalBieding(opener13Sing4H, contextNa1c1d, profiel);
    expect(rebid3h.bod.niveau).toBe(3);
    expect(rebid3h.bod.kleur).toBe(BiedKleur.Harten);

    // 1♣ – 1♦ – 3♠ splinter (17+ HCP, 4♥, singleton/renonce ♠)
    const opener18SplinterS = maakHand([
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]);
    const rebid3sSplinter = bepaalBieding(opener18SplinterS, contextNa1c1d, profiel);
    expect(rebid3sSplinter.bod.niveau).toBe(3);
    expect(rebid3sSplinter.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(rebid3sSplinter.bod.alert).toBe(true);

    // 1♣ – 1♥ (4+ ♠) – 1♠ (3-kaart ♠, 12–17 HCP)
    const contextNa1c1h = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener3S = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebid1s = bepaalBieding(opener3S, contextNa1c1h, profiel);
    expect(rebid1s.bod.niveau).toBe(1);
    expect(rebid1s.bod.kleur).toBe(BiedKleur.Schoppen);
  });

  it('ondersteunt 1♦ antwoorden (2♣ MF, 2♦ Inverted) en 1♦–2♦ vervolgen (2SA, 3♦ kortheid, 3♣ splinter)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));
    const contextNa1d = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );

    // 1♦ – 2♣ (MF, 12+ HCP, 4+ ♣, geen 4M)
    const hand2cMf = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const antw2c = bepaalBieding(hand2cMf, contextNa1d, profiel);
    expect(antw2c.bod.niveau).toBe(2);
    expect(antw2c.bod.kleur).toBe(BiedKleur.Klaveren);

    // 1♦ – 2♦ (Inverted Minor, 10+ HCP, 4+ ♦, geen 4M)
    const handInv2d = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const antw2d = bepaalBieding(handInv2d, contextNa1d, profiel);
    expect(antw2d.bod.niveau).toBe(2);
    expect(antw2d.bod.kleur).toBe(BiedKleur.Ruiten);
    expect(antw2d.bod.alert).toBe(true);

    const contextNa1d2d = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );

    // 1♦ – 2♦ – 3♦ (12–13 HCP, ♦-fit + singleton/renonce)
    const opener12FitShort = maakHand([
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]);
    const rebid3dKort = bepaalBieding(opener12FitShort, contextNa1d2d, profiel);
    expect(rebid3dKort.bod.niveau).toBe(3);
    expect(rebid3dKort.bod.kleur).toBe(BiedKleur.Ruiten);

    // 1♦ – 2♦ – 3♣ splinter (14+ HCP, singleton/renonce ♣)
    const opener15SplinterC = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Zes],
    ]);
    const rebid3cSplinter = bepaalBieding(opener15SplinterC, contextNa1d2d, profiel);
    expect(rebid3cSplinter.bod.niveau).toBe(3);
    expect(rebid3cSplinter.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(rebid3cSplinter.bod.alert).toBe(true);
  });

  it('ondersteunt 1♥ – 1SA semi-forcing (pas met 12–14 5332, doorbieden onevenwichtig + 2SA invite) en 1♥ – 2SA fit-invite + 1♠ – 3SA splinter', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    // 1♥ – 1SA (10–11 HCP zonder 4♠, zonder 3♥)
    const ctxNa1h = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw10Bal = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const res1sa = bepaalBieding(antw10Bal, ctxNa1h, profiel);
    expect(res1sa.bod.niveau).toBe(1);
    expect(res1sa.bod.kleur).toBe(BiedKleur.SansAtout);

    // 1♥ – 1SA – PAS (openaar 12–14 HCP, 5332)
    const ctxNa1h1sa = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener13Bal5332 = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebidPas = bepaalBieding(opener13Bal5332, ctxNa1h1sa, profiel);
    expect(rebidPas.bod.type).toBe(BodType.Pas);

    // 1♥ – 1SA – 2♦ (onevenwichtig met 5♥ + 4♦, 12–16 HCP)
    const opener5H4D = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const rebid2d = bepaalBieding(opener5H4D, ctxNa1h1sa, profiel);
    expect(rebid2d.bod.niveau).toBe(2);
    expect(rebid2d.bod.kleur).toBe(BiedKleur.Ruiten);

    // 1♥ – 1SA – 2♦ – 2SA (antwoorder 10–11 HCP invite)
    const ctxNa1h1sa2d = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw2saNa2d = bepaalBieding(antw10Bal, ctxNa1h1sa2d, profiel);
    expect(antw2saNa2d.bod.niveau).toBe(2);
    expect(antw2saNa2d.bod.kleur).toBe(BiedKleur.SansAtout);

    // 1♥ – 2SA (fit-invite met 8–9 HCP en 4-kaart ♥, en 10–11 HCP met 3-kaart ♥)
    const antwFit8Met4H = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const res2sa4H = bepaalBieding(antwFit8Met4H, ctxNa1h, profiel);
    expect(res2sa4H.bod.niveau).toBe(2);
    expect(res2sa4H.bod.kleur).toBe(BiedKleur.SansAtout);
    expect(res2sa4H.bod.alert).toBe(true);

    const antwFit11Met3H = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const res2sa3H = bepaalBieding(antwFit11Met3H, ctxNa1h, profiel);
    expect(res2sa3H.bod.niveau).toBe(2);
    expect(res2sa3H.bod.kleur).toBe(BiedKleur.SansAtout);
    expect(res2sa3H.bod.alert).toBe(true);

    // 1♥ – 2SA – 3♥ (minimum 12–13 HCP) & 1♥ – 2SA – 4♥ (maximum 16+ HCP)
    const ctxNa1h2sa = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    expect(bepaalBieding(opener13Bal5332, ctxNa1h2sa, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Harten,
    });
    const opener16Max = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(opener16Max, ctxNa1h2sa, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Harten,
    });

    // 1♠ – 3SA (splinter ♥, 10+ HCP, 4+ ♠, singleton ♥)
    const ctxNa1s = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const splinterHNa1s = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);
    const res3saSplinter = bepaalBieding(splinterHNa1s, ctxNa1s, profiel);
    expect(res3saSplinter.bod.niveau).toBe(3);
    expect(res3saSplinter.bod.kleur).toBe(BiedKleur.SansAtout);
    expect(res3saSplinter.bod.alert).toBe(true);
  });

  it('ondersteunt Two-Way Checkback (1♦–1♠–1SA–2♣–2♦–2♥ en 1♦–1♠–1SA–2♦–2♠) en 2SA Checkback (1♣–1♦–2SA–3♣)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    // 1♦ – 1♠ – 1SA – 2♣ (10–11 HCP met 5♠ + 4♥)
    const ctxNa1d1s1sa = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw10Met5S4H = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Zes],
    ]);
    const twc2c = bepaalBieding(antw10Met5S4H, ctxNa1d1s1sa, profiel);
    expect(twc2c.bod.niveau).toBe(2);
    expect(twc2c.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(twc2c.bod.alert).toBe(true);

    // 1♦ – 1♠ – 1SA – 2♣ – 2♦ (verplicht relais) – 2♥ (10–11 HCP, 5♠ + 4♥)
    const ctxNaTwc2c2d = basisContext(
      [
        ...ctxNa1d1s1sa.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const twc2h = bepaalBieding(antw10Met5S4H, ctxNaTwc2c2d, profiel);
    expect(twc2h.bod.niveau).toBe(2);
    expect(twc2h.bod.kleur).toBe(BiedKleur.Harten);

    // 1♦ – 1♠ – 1SA – 2♦ (MF 12+ HCP)
    const antw13MF = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Zes],
    ]);
    const twc2dGf = bepaalBieding(antw13MF, ctxNa1d1s1sa, profiel);
    expect(twc2dGf.bod.niveau).toBe(2);
    expect(twc2dGf.bod.kleur).toBe(BiedKleur.Ruiten);
    expect(twc2dGf.bod.alert).toBe(true);

    // 1♦ – 1♠ – 1SA – 2♦ – 2♠ (opener 3-kaart ♠, kan 4♥ hebben!)
    const ctxNaTwc2dGf = basisContext(
      [
        ...ctxNa1d1s1sa.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener3S4H = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const twcOpener2s = bepaalBieding(opener3S4H, ctxNaTwc2dGf, profiel);
    expect(twcOpener2s.bod.niveau).toBe(2);
    expect(twcOpener2s.bod.kleur).toBe(BiedKleur.Schoppen);

    // Checkback Stayman na 2SA: 1♣ – 1♦ – 2SA – 3♣ (alert) – 3♥ (3-kaart ♥)
    const ctxNa1c1d2sa = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw7Met5H = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Drie],
    ]);
    const cb3c = bepaalBieding(antw7Met5H, ctxNa1c1d2sa, profiel);
    expect(cb3c.bod.niveau).toBe(3);
    expect(cb3c.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(cb3c.bod.alert).toBe(true);

    const ctxNa1c1d2sa3c = basisContext(
      [
        ...ctxNa1c1d2sa.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener18Met3H = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const cbOpener3h = bepaalBieding(opener18Met3H, ctxNa1c1d2sa3c, profiel);
    expect(cbOpener3h.bod.niveau).toBe(3);
    expect(cbOpener3h.bod.kleur).toBe(BiedKleur.Harten);
  });

  it('ondersteunt Lebensohl na reverse (1♦–1♠–2♥–2SA–3♣–3♦) en 2/1 mancheforcing herbiedingen (1♥–2♣–2SA/2♦/2♠)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    // 1♦ – 1♠ – 2♥ – 2SA (zwakke hand 5–7 HCP, < 6♠)
    const ctxNa1d1s2h = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const zwakMet2D = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
    ]);
    const leb2sa = bepaalBieding(zwakMet2D, ctxNa1d1s2h, profiel);
    expect(leb2sa.bod.niveau).toBe(2);
    expect(leb2sa.bod.kleur).toBe(BiedKleur.SansAtout);
    expect(leb2sa.bod.alert).toBe(true);

    // 1♦ – 1♠ – 2♥ – 2SA – 3♣ (verplichte 3♣ van openaar 15–17 HCP)
    const ctxNa1d1s2h2sa = basisContext(
      [
        ...ctxNa1d1s2h.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener16Reverse = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes],
    ]);
    const leb3c = bepaalBieding(opener16Reverse, ctxNa1d1s2h2sa, profiel);
    expect(leb3c.bod.niveau).toBe(3);
    expect(leb3c.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(leb3c.bod.alert).toBe(true);

    // 1♦ – 1♠ – 2♥ – 2SA – 3♣ – 3♦ (2+ ♦ voorkeur)
    const ctxNa1d1s2h2sa3c = basisContext(
      [
        ...ctxNa1d1s2h2sa.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const leb3d = bepaalBieding(zwakMet2D, ctxNa1d1s2h2sa3c, profiel);
    expect(leb3d.bod.niveau).toBe(3);
    expect(leb3d.bod.kleur).toBe(BiedKleur.Ruiten);

    // 2/1 mancheforcing: 1♥ – 2♣ (vanaf 2-kaart ♣ met ♥-fit) & 1♥ – 2♣ – 2SA (12–14 bal)
    const ctxNa1h = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw13Met5DEn3H = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const res2dMf = bepaalBieding(antw13Met5DEn3H, ctxNa1h, profiel);
    expect(res2dMf.bod.niveau).toBe(2);
    expect(res2dMf.bod.kleur).toBe(BiedKleur.Ruiten);

    // 2/1 mancheforcing: 1♥ – 2♣ (vanaf 2-kaart ♣ met ♥-fit) & 1♥ – 2♣ – 2SA (12–14 bal)
    const antw13Bal3H2C = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const res2cFit = bepaalBieding(antw13Bal3H2C, ctxNa1h, profiel);
    expect(res2cFit.bod.niveau).toBe(2);
    expect(res2cFit.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(res2cFit.bod.alert).toBe(true);

    const ctxNa1h2c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener13Bal5332 = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(opener13Bal5332, ctxNa1h2c, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.SansAtout,
    });

    // 1♥ – 2♣ – 2♦ (11+ HCP, 4+ ♦) en 1♥ – 2♣ – 2♠ (15+ HCP, 4+ ♠)
    const opener12Met5H4D = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(opener12Met5H4D, ctxNa1h2c, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Ruiten,
    });

    const opener16Met5H4S = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(opener16Met5H4S, ctxNa1h2c, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Schoppen,
    });

    // 3e-kleur forcing: 1♣ – 1♥ – 2♣ – 2♦ (alert, 12+ HCP zonder ♥/♣ stop/steun)
    const ctxNa1c1h2c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw13ZonderStopD = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const res3eKleur2d = bepaalBieding(antw13ZonderStopD, ctxNa1c1h2c, profiel);
    expect(res3eKleur2d.bod.niveau).toBe(2);
    expect(res3eKleur2d.bod.kleur).toBe(BiedKleur.Ruiten);
    expect(res3eKleur2d.bod.alert).toBe(true);

    // 4e-kleur forcing vervolg: 1♦ – 1♠ – 2♥ – 3♣ – 3♠ (prioriteit 1: 3-krt steun) vs 3SA (prioriteit 2: stopper)
    const ctxNa1d1s2h3c = basisContext(
      [
        ...ctxNa1d1s2h.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener16Met3S = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(opener16Met3S, ctxNa1d1s2h3c, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Schoppen,
    });
    const opener16MetStopC = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(opener16MetStopC, ctxNa1d1s2h3c, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.SansAtout,
    });
  });

  it('ondersteunt 1SA-complex (Stayman-vervolgen, Smolen, 16–17 super-accept, agressieve minor-transfer, kortheidsbod en XX na doublet)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    const ctxNa1sa = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const ctxNa1sa2c2d = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );

    // Zwak (0–7 HCP) met 4-4 hoog: 1SA – 2♣ – 2♦ – 2♥ (alert)
    const zwak44Hoog = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(zwak44Hoog, ctxNa1sa, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });
    expect(bepaalBieding(zwak44Hoog, ctxNa1sa2c2d, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
    });

    // Inviterend (8–9 HCP) 5♠ + 4♥: eerst 2♣ Stayman, na 2♦ -> 2♠ (alert)
    const inv5S4H = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(inv5S4H, ctxNa1sa, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Klaveren,
    });
    expect(bepaalBieding(inv5S4H, ctxNa1sa2c2d, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: true,
    });

    // Inviterend (8–9 HCP) 5♥ + 4♠: eerst Jacoby 2♦ -> 2♥ -> 2♠
    const inv5H4S = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(inv5H4S, ctxNa1sa, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });
    const ctxNa1sa2d2h = basisContext(
      [
        ...ctxNa1sa.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    expect(bepaalBieding(inv5H4S, ctxNa1sa2d2h, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Schoppen,
    });

    // Smolen (10+ HCP): 5♠+4♥ -> 2♣ -> 2♦ -> 3♥ (alert); 5♥+4♠ -> 2♣ -> 2♦ -> 3♠ (alert)
    const smolen5S4H = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(smolen5S4H, ctxNa1sa, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Klaveren,
    });
    expect(bepaalBieding(smolen5S4H, ctxNa1sa2c2d, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Harten,
      alert: true,
    });

    const smolen5H4S = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(smolen5H4S, ctxNa1sa, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Klaveren,
    });
    expect(bepaalBieding(smolen5H4S, ctxNa1sa2c2d, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Schoppen,
      alert: true,
    });

    // Jacoby Super-accept al bij 16 HCP met 4-kaart steun
    const opener16Met4H = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Twee],
    ]);
    const ctxNa1sa2d = basisContext(
      [
        ...ctxNa1sa.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    expect(bepaalBieding(opener16Met4H, ctxNa1sa2d, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Harten,
    });

    // Agressieve minor-transfer super-accept: 1SA – 2♠ – 2SA met ♣Vx doubleton
    const antw6Klaveren = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Vier],
    ]);
    expect(bepaalBieding(antw6Klaveren, ctxNa1sa, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: true,
    });
    const ctxNa1sa2s = basisContext(
      [
        ...ctxNa1sa.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener16MetVxKlaveren = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(opener16MetVxKlaveren, ctxNa1sa2s, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.SansAtout,
    });

    // Kortheidsbod na 1SA – 3♣ – 3♦ – 3♥ (singleton ♥ + 6+ ♦, 10+ HCP)
    const antw6DMetKortH = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zes],
      [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(antw6DMetKortH, ctxNa1sa, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });
    const ctxNa1sa3c3d = basisContext(
      [
        ...ctxNa1sa.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    expect(bepaalBieding(antw6DMetKortH, ctxNa1sa3c3d, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Harten,
      alert: true,
    });

    // 1SA – 3♦ (7–8 HCP met goede 6-kaart ♦, inviterend)
    const antw7Goede6D = maakHand([
      [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vier],
    ]);
    expect(bepaalBieding(antw7Goede6D, ctxNa1sa, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Ruiten,
    });

    // Tegenpartij doubleert 1SA: 1SA – (X) – XX (8+ straf én 0–7 vlucht naar 2♣/2♦)
    const ctxNa1saX = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Double, speler: 'east' },
      ],
      'south'
    );
    const antw9Geen5M = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(antw9Geen5M, ctxNa1saX, profiel).bod).toMatchObject({
      type: BodType.Redouble,
      alert: true,
    });
    const zwak5D = maakHand([
      [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(zwak5D, ctxNa1saX, profiel).bod).toMatchObject({
      type: BodType.Redouble,
      alert: true,
    });
    const ctxNa1saXXX = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Double, speler: 'east' },
        { type: BodType.Redouble, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    expect(bepaalBieding(opener16Met4H, ctxNa1saXXX, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Klaveren,
    });
    const ctxNa1saXXX2c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Double, speler: 'east' },
        { type: BodType.Redouble, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    expect(bepaalBieding(zwak5D, ctxNa1saXXX2c, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Ruiten,
    });
  });

  it('ondersteunt 2SA-complex (3♠ beide lage kleuren, 4♣/4♦ transfers naar ♥/♠ en 4♥/4♠ sleminvite naar ♣/♦)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    const ctxNa2sa = basisContext(
      [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );

    // 2SA – 3♠ (alert, beide lage kleuren 5-5)
    const antw55Laag = maakHand([
      [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Acht],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(antw55Laag, ctxNa2sa, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Schoppen,
      alert: true,
    });

    // 2SA – 4♥ (alert, 6+ ♣ sleminvite) -> 4♠ (positief slem) of 4SA (afwijzend, nooit 5♣)
    const antw6KlaverenSlem = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(antw6KlaverenSlem, ctxNa2sa, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Harten,
      alert: true,
    });

    const ctxNa2sa4h = basisContext(
      [
        ...ctxNa2sa.biedverloop,
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener22MetKlaverFit = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(opener22MetKlaverFit, ctxNa2sa4h, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Schoppen,
    });

    const opener20MinZonderFit = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(opener20MinZonderFit, ctxNa2sa4h, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.SansAtout,
    });

    // 2SA – 4♣ (alert, 6+ ♥ sleminvite) -> 4♦ (twijfel/accept)
    const antw6HartenSlem = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(antw6HartenSlem, ctxNa2sa, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    // 2SA – 4♠ (alert, 6+ ♦ sleminvite) -> 5♣ (positief) of 4SA (negatief)
    const antw6RuitenSlem = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(antw6RuitenSlem, ctxNa2sa, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Schoppen,
      alert: true,
    });
    const ctxNa2sa4s = basisContext(
      [
        ...ctxNa2sa.biedverloop,
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    expect(bepaalBieding(opener22MetKlaverFit, ctxNa2sa4s, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.SansAtout,
    });
  });

  it('ondersteunt Zwakke 2 met 2SA-kortheidsvraag, 3/4-preëmpts en Gambling 3SA', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    // Zwakke 2 NV tegen Wel in 1e hand: 5-kaart ♥ is toegestaan, in 2e hand niet
    const hand5HZw2 = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const ctxNvTegenWel1e: BiedContext = {
      biedverloop: [],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
      kwetsbaarheid: { wij: false, zij: true },
      speler: 'north',
    };
    expect(bepaalBieding(hand5HZw2, ctxNvTegenWel1e, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Harten,
    });

    const ctxNvTegenWel2e: BiedContext = {
      biedverloop: [{ type: BodType.Pas, speler: 'north' }],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
      kwetsbaarheid: { wij: false, zij: true },
      speler: 'east',
    };
    expect(bepaalBieding(hand5HZw2, ctxNvTegenWel2e, profiel).bod.type).toBe(BodType.Pas);

    // 2♥ – 2SA (alert) – 3♣ (alert: maximum 8–10 HCP + korte ♣)
    const ctxNa2h = basisContext(
      [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw16Voor2sa = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zes],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(antw16Voor2sa, ctxNa2h, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
    });

    const ctxNa2h2sa = basisContext(
      [
        ...ctxNa2h.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener9MaxKortC = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(opener9MaxKortC, ctxNa2h2sa, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    // Gambling 3SA (alert): dichte 7-kaart ♣ zonder zij-Aas of zij-Heer
    const gamblingClubs = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(gamblingClubs, basisContext(), profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.SansAtout,
      alert: true,
    });

    // Gambling 3SA – 4♣ (pass-or-correct) -> PAS met 7+ ♣, 4♦ met 7+ ♦
    const ctxNaG3sa4c = basisContext(
      [
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    expect(bepaalBieding(gamblingClubs, ctxNaG3sa4c, profiel).bod.type).toBe(BodType.Pas);

    const gamblingDiamonds = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(gamblingDiamonds, ctxNaG3sa4c, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Ruiten,
    });

    // Gambling 3SA – 4♦ (kortheidsvraag) -> 4♥ (kort ♥), 4SA (7222)
    const ctxNaG3sa4d = basisContext(
      [
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const gamblingKortH = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Zes],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(gamblingKortH, ctxNaG3sa4d, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Harten,
    });
    expect(bepaalBieding(gamblingClubs, ctxNaG3sa4d, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.SansAtout,
    });

    // Gambling 3SA – 4♦ – 5♣ (kortheid in de andere lage kleur)
    const gamblingKortAndereMinor = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zes],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(gamblingKortAndereMinor, ctxNaG3sa4d, profiel).bod).toMatchObject({
      niveau: 5,
      kleur: BiedKleur.Klaveren,
    });

    // 3♣ NV met 6♣ en 4-kaart hoog (♠T963 ♥82 ♦4 ♣AKQ763, 9 HCP): NV -> 3♣, Wel -> PAS (< 20 R20 en geen 7♣)
    const hand6C4S = maakHand([
      [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(hand6C4S, ctxNvTegenWel1e, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Klaveren,
    });
    const ctxWelTegenNv1e: BiedContext = {
      biedverloop: [],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
      kwetsbaarheid: { wij: true, zij: false },
      speler: 'north',
    };
    expect(bepaalBieding(hand6C4S, ctxWelTegenNv1e, profiel).bod.type).toBe(BodType.Pas);

    // Nieuwe kleur na Zwakke 2 (2♥ – 3♦) = niet forcing; na 3-opening (3♥ – 3♠) = forcing
    const hand5D13 = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
    ]);
    const resNa2h3d = bepaalBiedingMetJSON(profiel, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2h, hand5D13);
    expect(resNa2h3d.bod).toBe('3D');
    expect(resNa2h3d.gekozenRegel?.forcingStatus).toBe('non-forcing');

    const ctxNa3h = basisContext(
      [
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const hand5S16 = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Drie],
    ]);
    const resNa3h3s = bepaalBiedingMetJSON(profiel, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3h, hand5S16);
    expect(resNa3h3s.bod).toBe('3S');
    expect(resNa3h3s.gekozenRegel?.forcingStatus).toBe('forcing-1-ronde');
  });

  it('speelt Deel 4 Slem & Controlebiedingen: 3♠ controlebod na hartenfit, kwantitatief vs RKCB 4SA en specifieke Herenvraag 5SA', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    // 1♦ – 2♣ – 2♥ – 3♥ – 3♠ (alert, controlebod in ♠ met A/H/kortheid)
    const ctxNaHartenFit3h = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const openerMetSControle = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(openerMetSControle, ctxNaHartenFit3h, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Schoppen,
      alert: true,
    });

    // Zonder ♠-controle (♠xx) biedt opener 4♣ (controle in ♣, ontkent ♠-controle)
    const openerZonderSWelC = maakHand([
      [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(openerZonderSWelC, ctxNaHartenFit3h, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    // Kwantitatief 4SA na 3SA (12–13 HCP zonder fit) vs. fit eerst leggen via 4♣ na 1♥–1♠–3♣
    const ctxNa1c1h1sa3sa = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const hand13VoorKwant = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);
    const kwantNa3sa = bepaalBieding(hand13VoorKwant, ctxNa1c1h1sa3sa, profiel).bod;
    expect(kwantNa3sa).toMatchObject({ niveau: 4, kleur: BiedKleur.SansAtout });
    expect(kwantNa3sa.alert).toBeFalsy();

    // 1♥ – 1♠ – 3♣: met sprong 4SA (12–13 HCP zonder ♣-fit) is kwantitatief; met ♣-fit en slemkracht biedt men eerst 4♣
    const ctxNa1h1s3c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw12BalKwant = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);
    const kwantSprong4sa = bepaalBieding(antw12BalKwant, ctxNa1h1s3c, profiel).bod;
    expect(kwantSprong4sa).toMatchObject({ niveau: 4, kleur: BiedKleur.SansAtout });
    expect(kwantSprong4sa.alert).toBeFalsy();

    const antwMetKlaverFit = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf],
    ]);
    expect(bepaalBieding(antwMetKlaverFit, ctxNa1h1s3c, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.Klaveren,
    });

    // RKCB 1430 (4SA na cuebid 3♠) + Queen Ask (5♣ -> 5♦) + specifieke Herenvraag (5SA -> 6♣/6♦)
    const ctxNa3sControle = basisContext(
      [
        ...ctxNaHartenFit3h.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antwSterkRkcb = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(antwSterkRkcb, ctxNa3sControle, profiel).bod).toMatchObject({
      niveau: 4,
      kleur: BiedKleur.SansAtout,
      alert: true,
    });

    // 4SA – 5♣ (1 of 4 keycards) -> 5♦ (Queen Ask) -> 6♣ (wel ♥V + ♣H, zonder ♠H)
    const ctxNaRkcb4sa = basisContext(
      [
        ...ctxNa3sControle.biedverloop,
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const opener1Keycard = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(opener1Keycard, ctxNaRkcb4sa, profiel).bod).toMatchObject({
      niveau: 5,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    const ctxNa5c = basisContext(
      [
        ...ctxNaRkcb4sa.biedverloop,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antwZonderHV = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(antwZonderHV, ctxNa5c, profiel).bod).toMatchObject({
      niveau: 5,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });

    const ctxNa5dQueenAsk = basisContext(
      [
        ...ctxNa5c.biedverloop,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    expect(bepaalBieding(opener1Keycard, ctxNa5dQueenAsk, profiel).bod).toMatchObject({
      niveau: 6,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    // 5SA specifieke Herenvraag na 4SA – 5♠ -> 6♦ toont ♦H (zonder ♣H)
    const ctxNa5s5sa = basisContext(
      [
        ...ctxNaRkcb4sa.biedverloop,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const openerMetDKGeenCK = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(openerMetDKGeenCK, ctxNa5s5sa, profiel).bod).toMatchObject({
      niveau: 6,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });
  });

  it('speelt Deel 4 Tussenbieden & Verdedigen: XX voor straf, cuebid fit-invite, doublet zonder biedruimte, 2-niveau volgbod & Michaels (1♦)–3♦', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    // 1♠ – (X) – XX (10+ HCP, geen fit)
    const ctxNa1sX = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Double, speler: 'east' },
      ],
      'south'
    );
    const antw11GeenS = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]);
    expect(bepaalBieding(antw11GeenS, ctxNa1sX, profiel).bod.type).toBe(BodType.Redouble);

    // 1♥ – (2♣) – 3♣ (cuebid 10+ HCP, 3+ ♥ fit) & (1♣) – 1♥ – (PAS) – 2♣
    const ctxNa1h2c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'east' },
      ],
      'south'
    );
    const antw11Met3H = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(antw11Met3H, ctxNa1h2c, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    const ctxNa1c1hPas = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    expect(bepaalBieding(antw11Met3H, ctxNa1c1hPas, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    // 1SA – (3♥) – X (negatief doublet t/m 4♥)
    const ctxNa1sa3h = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'east' },
      ],
      'south'
    );
    const antw9Met4S = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(antw9Met4S, ctxNa1sa3h, profiel).bod).toMatchObject({
      type: BodType.Double,
      alert: true,
    });

    // Inviteren met fit zonder vrije biedruimte: 1♠ – (PAS) – 2♠ – (3♥) – X (invite voor 4♠) vs 3♠ (om te spelen)
    const ctxNa1s2s3h = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'west' },
      ],
      'north'
    );
    const openerInviteMetFit = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zes],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(openerInviteMetFit, ctxNa1s2s3h, profiel).bod).toMatchObject({
      type: BodType.Double,
      alert: true,
    });

    // Met vrije biedruimte: 1♠ – (PAS) – 2♠ – (3♦) – 3♥ (invite voor 4♠)
    const ctxNa1s2s3d = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten, speler: 'west' },
      ],
      'north'
    );
    expect(bepaalBieding(openerInviteMetFit, ctxNa1s2s3d, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Harten,
      alert: true,
    });

    // 2-niveau volgbod vereist 6-kaart of 14+ HCP (5-kaart ♥ met 12 HCP en 3♠-5♥-3♦-2♣ na 1♠ past; met 14 HCP of 6♥ biedt men 2♥)
    const ctxNaTegen1s = basisContext(
      [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' }],
      'north'
    );
    const volger12Met5H = maakHand([
      [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht],
    ]);
    expect(bepaalBieding(volger12Met5H, ctxNaTegen1s, profiel).bod.type).toBe(BodType.Pas);

    const volger14Met5H = maakHand([
      [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht],
    ]);
    expect(bepaalBieding(volger14Met5H, ctxNaTegen1s, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Harten,
    });

    const volger11Met6H = maakHand([
      [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(volger11Met6H, ctxNaTegen1s, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Harten,
    });

    // Michaels Bridge TV: (1♦) – 3♦ = 5-5 in ♣ + ♠ (alert)
    const ctxNaTegen1d = basisContext(
      [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'west' }],
      'north'
    );
    const hand5C5S = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(hand5C5S, ctxNaTegen1d, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });

    // 2SA volgbod over Zwakke 2 + Niemeijer 3♣: (2♠) – 2SA – (PAS) – 3♣
    const ctxNaTegen2s2sa = basisContext(
      [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antwNiemeijerNa2sa = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(antwNiemeijerNa2sa, ctxNaTegen2s2sa, profiel).bod).toMatchObject({
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });
  });

  it('speelt Deel 4 Landy na 1SA (X = eigen 1SA, 2♣ = 5-4 hoog, 2♦/2♥/2♠ = echt) en Lebensohl na (2♠) – X', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(bridgeTvPad, 'utf8'));

    const ctxNaTegen1sa = basisContext(
      [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'west' }],
      'north'
    );

    // (1SA) – X (alert): eigen 1SA-hand (15+ HCP), gevolgd door system-on 2♦ transfer
    const eigen1SaHand = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes],
    ]);
    expect(bepaalBieding(eigen1SaHand, ctxNaTegen1sa, profiel).bod).toMatchObject({
      type: BodType.Double,
      alert: true,
    });

    const ctxNa1saX = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antwMet5H = maakHand([
      [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(antwMet5H, ctxNa1saX, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });

    // (1SA) – 2♣ (alert): 5–4 hoog
    const hand5S4H = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(hand5S4H, ctxNaTegen1sa, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    // (1SA) – 2♦: echt éénkleurenspel (geen Multi!)
    const hand6D1Suiter = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
    ]);
    const bod2dLandy = bepaalBieding(hand6D1Suiter, ctxNaTegen1sa, profiel).bod;
    expect(bod2dLandy).toMatchObject({ niveau: 2, kleur: BiedKleur.Ruiten });
    expect(bod2dLandy.alert).toBeFalsy();

    // Lebensohl na Zwakke 2: (2♠) – X – (PAS) – 2SA (0–7 HCP) vs 3♥ (8–11 HCP echte ♥)
    const ctxNa2sXPas = basisContext(
      [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antwZwak5H = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]);
    expect(bepaalBieding(antwZwak5H, ctxNa2sXPas, profiel).bod).toMatchObject({
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
    });

    const antwConstructief9H = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]);
    const bod3hConstructief = bepaalBieding(antwConstructief9H, ctxNa2sXPas, profiel).bod;
    expect(bod3hConstructief).toMatchObject({ niveau: 3, kleur: BiedKleur.Harten });
    expect(bod3hConstructief.alert).toBeFalsy();
  });
});
