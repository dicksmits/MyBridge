import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { bepaalBiedingMetJSON, voegSysteemRegelsSamen } from '../src/engine/jsonBiddingEngine';
import { bepaalBieding } from '../src/engine/biddingEngine';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import {
  ConventionManagerView,
  detecteerSysteemConflicten,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
} from '../src/ui/components/ConventionManagerView';
import { SysteemkaartPdfView } from '../src/ui/components/convention/SysteemkaartPdfView';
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

function basisContext(
  biedverloop: BiedContext['biedverloop'] = [],
  speler: BiedContext['speler'] = 'south'
): BiedContext {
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

describe('Opdracht 175 — Voorbeeldsysteem "Modern Standard Precision" (Sterke 1♣) met 3-Talige Attributie (NL / EN / FR) naar C.C. Wei', () => {
  const precisionJsonPad = path.resolve(process.cwd(), 'examples/precision/precision.json');
  const precisionCreditsPad = path.resolve(process.cwd(), 'examples/precision/CREDITS.md');
  const precisionReadmePad = path.resolve(process.cwd(), 'examples/precision/README.md');

  let storage: InMemoryStorage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    storage = new InMemoryStorage();
    store = new UserBiddingSystemStore(storage);
  });

  afterEach(() => {
    storage.clear();
  });

  it('1. bevat examples/precision/{precision.json,CREDITS.md,README.md} met 3-talige attributie (NL / EN / FR) naar C.C. Wei (1969)', () => {
    expect(fs.existsSync(precisionJsonPad)).toBe(true);
    expect(fs.existsSync(precisionCreditsPad)).toBe(true);
    expect(fs.existsSync(precisionReadmePad)).toBe(true);

    const creditsInhoud = fs.readFileSync(precisionCreditsPad, 'utf8');
    expect(creditsInhoud).toContain('C.C. Wei');
    expect(creditsInhoud).toContain('1969');
    expect(creditsInhoud).toMatch(/Nederlands/i);
    expect(creditsInhoud).toMatch(/English/i);
    expect(creditsInhoud).toMatch(/Français/i);

    const readmeInhoud = fs.readFileSync(precisionReadmePad, 'utf8');
    expect(readmeInhoud).toContain('Modern Standard Precision');
    expect(readmeInhoud).toContain('1♣');
    expect(readmeInhoud).toContain('16+');
    expect(readmeInhoud).toContain('2♦');
    expect(readmeInhoud).toContain('C.C. Wei');
  });

  it('2. valideert examples/precision/precision.json met valideerBiedSysteemData, controleert 3-talige metadata/attributie en uitkomenEnSignaleren', () => {
    const rawJson = fs.readFileSync(precisionJsonPad, 'utf8');
    const parsed = JSON.parse(rawJson) as BiedSysteem;

    // 3-talige attributie in JSON (zowel top-level attributie als metadata.attributie)
    const attr = parsed.attributie ?? parsed.metadata?.attributie;
    expect(attr).toBeDefined();
    expect(attr?.nl).toContain('C.C. Wei');
    expect(attr?.nl).toContain('1969');
    expect(attr?.en).toContain('C.C. Wei');
    expect(attr?.en).toContain('1969');
    expect(attr?.fr).toContain('C.C. Wei');
    expect(attr?.fr).toContain('1969');

    // Rechtstreekse validatie via valideerBiedSysteemData
    const { samengevoegdeBasis } = voegSysteemRegelsSamen(parsed, ALLE_BASIS_REGELS);
    const directeValidatie = valideerBiedSysteemData({
      systeem: parsed,
      regels: samengevoegdeBasis,
      families: ALLE_BASIS_FAMILIES,
    });
    expect(directeValidatie.isGeldig).toBe(true);
    expect(directeValidatie.fouten).toEqual([]);

    // Import via UserBiddingSystemStore
    const geimporteerd = store.importeerSysteemUitJson(rawJson);
    expect(geimporteerd.id).toBe('modern-standard-precision');
    expect(geimporteerd.naam).toContain('Modern Standard Precision');
    expect(detecteerSysteemConflicten(geimporteerd)).toEqual([]);

    const { validatie, regels } = resolveBiedSysteemRegels(geimporteerd);
    expect(validatie.isGeldig).toBe(true);
    expect(validatie.fouten).toEqual([]);
    expect(regels.length).toBeGreaterThan(40);

    // Uitkomen & Signaleren volgens specificatie
    expect(geimporteerd.uitkomenEnSignaleren).toMatchObject({
      uitkomstKleurStijl: '1-3-5',
      uitkomstSAStijl: '4e-van-boven',
      ahTegenKleur: 'aas-van-ah',
      aanloopStijl: 'laag-aan',
      afwerpStijl: 'laag-aan',
      tellenStijl: 'laag-even',
      lavinthalBijAftroever: true,
      smithEcho: true,
    });
  });

  it('3. Biedverloop 1: 1♣ (18 HCP) → 1♦ (5 HCP negatief) → 1SA (17–19 HCP) / 1♠ (5-kaart ♠)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(precisionJsonPad, 'utf8'));

    // Openaar Noord met 18 HCP gebalanceerd (4-3-3-3): ♠ AH32 ♥ HV4 ♦ A85 ♣ V73 = 18 HCP
    const opener18Bal = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Drie], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
    ]);

    const open1c = bepaalBieding(opener18Bal, basisContext([], 'north'), profiel);
    expect(open1c.bod.type).toBe(BodType.Bod);
    expect(open1c.bod.niveau).toBe(1);
    expect(open1c.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(open1c.bod.alert).toBe(true);

    // Antwoorder Zuid met 5 HCP (0–7 HCP kunstmatig negatief → 1♦ alert)
    const antwoorder5Hcp = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
    ]);
    const ctxNa1c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw1d = bepaalBieding(antwoorder5Hcp, ctxNa1c, profiel);
    expect(antw1d.bod.type).toBe(BodType.Bod);
    expect(antw1d.bod.niveau).toBe(1);
    expect(antw1d.bod.kleur).toBe(BiedKleur.Ruiten);
    expect(antw1d.bod.alert).toBe(true);

    // Herbieding openaar na 1♣ - 1♦: met 18 HCP gebalanceerd → 1SA (17–19 HCP)
    const ctxNa1c1d = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const rebid1sa = bepaalBieding(opener18Bal, ctxNa1c1d, profiel);
    expect(rebid1sa.bod.type).toBe(BodType.Bod);
    expect(rebid1sa.bod.niveau).toBe(1);
    expect(rebid1sa.bod.kleur).toBe(BiedKleur.SansAtout);

    // Herbieding openaar na 1♣ - 1♦: met 18 HCP en 5-kaart ♠ → 1♠
    const opener18Met5S = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
    ]);
    const rebid1s = bepaalBieding(opener18Met5S, ctxNa1c1d, profiel);
    expect(rebid1s.bod.type).toBe(BodType.Bod);
    expect(rebid1s.bod.niveau).toBe(1);
    expect(rebid1s.bod.kleur).toBe(BiedKleur.Schoppen);
  });

  it('4. Biedverloop 2: 1♣ (17 HCP) → 1♥ (9 HCP, 5-kaart ♥, MF) → 4♥', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(precisionJsonPad, 'utf8'));

    // Openaar Noord met 17 HCP en 4-kaart ♥: ♠ A82 ♥ AH74 ♦ A93 ♣ V84 = 17 HCP
    const opener17Met4H = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier],
    ]);

    const open1c = bepaalBieding(opener17Met4H, basisContext([], 'north'), profiel);
    expect(open1c.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });

    // Antwoorder Zuid met 9 HCP en 5-kaart ♥ (8+ HCP, 5+ ♥ mancheforcing): ♠ H73 ♥ VB962 ♦ H84 ♣ 62 = 9 HCP
    const antwoorder9Met5H = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);

    const ctxNa1c = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw1h = bepaalBieding(antwoorder9Met5H, ctxNa1c, profiel);
    expect(antw1h.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Harten,
    });

    // Openaar Noord met 17 HCP en 4-kaart ♥ steun biedt 4♥
    const ctxNa1c1h = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      'north'
    );
    const rebid4h = bepaalBieding(opener17Met4H, ctxNa1c1h, profiel);
    expect(rebid4h.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Harten,
    });
  });

  it('5. Biedverloop 3: 1♦ (13 HCP met 4-4-2-3 / 2-kaart ♦) als catch-all opening, en 1SA (14–16 HCP gebalanceerd)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(precisionJsonPad, 'utf8'));

    // 13 HCP met 4♠-4♥-2♦-3♣ (geen 5-kaart hoog, geen 6-kaart ♣, buiten 14–16 1SA range) → 1♦ (2+ ♦ catch-all, alert)
    const hand13Met2D = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
    ]);

    const open1d = bepaalBieding(hand13Met2D, basisContext(), profiel);
    expect(open1d.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });

    // Ook via bepaalBiedingMetJSON
    const open1dJson = bepaalBiedingMetJSON(
      profiel,
      ALLE_BASIS_REGELS,
      ALLE_BASIS_FAMILIES,
      basisContext(),
      hand13Met2D
    );
    expect(['1R', '1D']).toContain(open1dJson.bod);

    // 15 HCP gebalanceerd (binnen 14–16 HCP) → opent 1SA (en niet 1♦)
    const hand15Bal = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
    ]);
    const open1sa = bepaalBieding(hand15Bal, basisContext(), profiel);
    expect(open1sa.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.SansAtout,
    });
  });

  it('6. Biedverloop 4: 1♠ (12 HCP, 5-kaart ♠ begrensd) → 4♠ (met 13 HCP en 4-kaart ♠ direct naar manche)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(precisionJsonPad, 'utf8'));

    // Openaar Noord met 12 HCP en 5-kaart ♠: ♠ AH962 ♥ H73 ♦ V84 ♣ 73 = 12 HCP
    const opener12Met5S = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
    ]);

    const open1s = bepaalBieding(opener12Met5S, basisContext([], 'north'), profiel);
    expect(open1s.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Schoppen,
    });

    // Antwoorder Zuid met 13 HCP en 4-kaart ♠: ♠ VB84 ♥ A82 ♦ A93 ♣ B64 = 12 HCP -> maak 13 HCP: ♣ V64
    const antwoorder13Met4S = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier],
    ]);

    const ctxNa1s = basisContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw4s = bepaalBieding(antwoorder13Met4S, ctxNa1s, profiel);
    expect(antw4s.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Schoppen,
    });
  });

  it('7. Biedverloop 5: 2♣ (12 HCP, 6-kaart ♣, 11–15 HCP) → 2♦ (kunstmatig relais)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(precisionJsonPad, 'utf8'));

    // Openaar Noord met 12 HCP en 6-kaart ♣: ♠ H82 ♥ V73 ♦ A4 ♣ AHB962 = 15 -> ♠ 842 ♥ H73 ♦ A4 ♣ AHB962 = 15 -> ♠ 842 ♥ V73 ♦ H4 ♣ AHB962 = 12 HCP
    const opener12Met6C = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes],
    ]);
    // 2 (♥V) + 3 (♦H) + 7 (♣AHB) = 12 HCP, maar we hebben 13 kaarten nodig (6 klaveren):
    const opener12Met6CExact = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]);

    const open2c = bepaalBieding(opener12Met6CExact, basisContext([], 'north'), profiel);
    expect(open2c.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
    });
    expect(opener12Met6C.length).toBe(13);

    // Antwoorder Zuid met 11 HCP en 4-kaart ♥ vraagt met 2♦ relais naar 4-kaart hoog / handtype
    const antwoorder11Relais = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf],
    ]);

    const ctxNa2c = basisContext(
      [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );
    const antw2dRelais = bepaalBieding(antwoorder11Relais, ctxNa2c, profiel);
    expect(antw2dRelais.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });
  });

  it('8. Biedverloop 6: 2♦ (13 HCP, 4-4-1-4 verdeling korte ruiten) → 2♥ (to play) en 2SA (relais)', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(precisionJsonPad, 'utf8'));

    // Openaar Noord met 13 HCP en 4♠-4♥-1♦-4♣ verdeling: ♠ AH72 ♥ HV83 ♦ 4 ♣ H962 = 13 HCP
    const opener4414 = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);

    const open2d = bepaalBieding(opener4414, basisContext([], 'north'), profiel);
    expect(open2d.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });

    const ctxNa2d = basisContext(
      [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      'south'
    );

    // Antwoorder Zuid met zwakke hand (7 HCP) en 4-kaart ♥ kiest 2♥ (om te spelen / to play)
    const antwoorderZwak4H = maakHand([
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier],
    ]);
    const antw2hToPlay = bepaalBieding(antwoorderZwak4H, ctxNa2d, profiel);
    expect(antw2hToPlay.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
    });

    // Antwoorder Zuid met sterke hand (14 HCP) vraagt met 2SA relais naar exacte verdeling en sterkte
    const antwoorderSterkRelais = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier],
    ]);
    const antw2saRelais = bepaalBieding(antwoorderSterkRelais, ctxNa2d, profiel);
    expect(antw2saRelais.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
    });
  });

  it('9. UI-integratie: voorbeeldsysteem-lader in Biedsysteem en 3-talige C.C. Wei attributie op korte & lange PDF-systeemkaart', () => {
    const profiel = store.importeerSysteemUitJson(fs.readFileSync(precisionJsonPad, 'utf8'));

    // Systeemkarakteristiek & PDF-data
    const kar = berekenSysteemKarakteristiek(profiel, 'nl');
    expect(kar.saBereik).toContain('14–16');

    const pdfDataNl = bouwSysteemkaartPdfData(profiel, { taal: 'nl' });
    expect(pdfDataNl.attributie).toBeDefined();
    expect(pdfDataNl.attributie?.nl).toContain('C.C. Wei');
    expect(pdfDataNl.attributie?.en).toContain('C.C. Wei');
    expect(pdfDataNl.attributie?.fr).toContain('C.C. Wei');

    // Korte en uitgebreide PDF-weergave tonen alle secties + 3-talige attributie naar C.C. Wei
    const pdfKortHtml = renderToStaticMarkup(
      createElement(SysteemkaartPdfView, { profiel, variant: 'kort' })
    );
    expect(pdfKortHtml).toContain('C.C. Wei');
    expect(pdfKortHtml).toContain('1969');
    expect(pdfKortHtml).toContain('14–16 HCP');

    const pdfUitgebreidHtml = renderToStaticMarkup(
      createElement(SysteemkaartPdfView, { profiel, variant: 'uitgebreid' })
    );
    expect(pdfUitgebreidHtml).toContain('C.C. Wei');
    expect(pdfUitgebreidHtml).toContain('1969');
    expect(pdfUitgebreidHtml).toContain('NL');
    expect(pdfUitgebreidHtml).toContain('EN');
    expect(pdfUitgebreidHtml).toContain('FR');

    // Overzicht (Tab 2: Voorbeeldsystemen) in ConventionManagerView bevat directe voorbeeldlader voor Modern Standard Precision
    const overzichtHtml = renderToStaticMarkup(
      createElement(ConventionManagerView, {
        initieleWeergave: 'overzicht',
        initieleOverzichtTab: 'voorbeeldsystemen',
      })
    );
    expect(overzichtHtml).toContain('data-testid="btn-laad-voorbeeld-precision"');
    expect(overzichtHtml).toContain('Modern Standard Precision');
  });
});
