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
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
    speler,
  };
}

describe('Opdracht 152 — Extern Biedsysteem: Bridge TV (v1.12) Deel 1 (1♣ Amersfoort & Inverted Minors)', () => {
  const bridgeTvPad = path.resolve(__dirname, '../examples/bridge-tv.json');
  let storage: InMemoryStorage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    storage = new InMemoryStorage();
    store = new UserBiddingSystemStore(storage);
  });

  afterEach(() => {
    storage.clear();
  });

  it('valideert en laadt examples/bridge-tv.json foutloos via importeerSysteemUitJson zonder systeemconflicten', () => {
    expect(fs.existsSync(bridgeTvPad)).toBe(true);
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
    expect(geimporteerd.actieveFamilies['btv-inverted-minors']).toBe(true);

    const { validatie, regels } = resolveBiedSysteemRegels(geimporteerd);
    expect(validatie.isGeldig).toBe(true);
    expect(validatie.fouten).toEqual([]);
    expect(regels.length).toBeGreaterThan(20);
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
});
