import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  FAMILIE_1SA_ANTWOORDEN,
  FAMILIE_DONT,
  FAMILIE_TWEEKLEUREN,
  STANDAARD_BIEDERMEIJER_ROOD,
  STANDAARD_SAYC,
  STANDAARD_ACOL,
  vindMatchendeJsonRegel,
} from '../src/engine/biddingEngine';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { bouwSysteemkaartPdfData } from '../src/engine/systemCardHelpers';
import { APP_SESSION, APP_VERSION } from '../src/config/version';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur as CardsKleur, Rang, type Hand } from '../src/types/cards';
import { ALLE_BASIS_FAMILIES } from '../src/data/bidding';

describe('Sessie 253 (Alpha 0.253) — Volledige 3-taligheid (NL / EN / FR) voor Systeemkaart, Alerts & Biedconventies', () => {

  // ---------------------------------------------------------------------------
  // A. Ingebouwde conventies & alert-uitleg in biddingEngine.ts
  // ---------------------------------------------------------------------------
  describe('A. Ingebouwde conventies & alert-uitleg in biddingEngine.ts', () => {
    it('heeft meertalige naam, beschrijving en uitleg in FAMILIE_1SA_ANTWOORDEN', () => {
      expect(typeof FAMILIE_1SA_ANTWOORDEN.naam).toBe('object');
      expect((FAMILIE_1SA_ANTWOORDEN.naam as any).nl).toContain('1SA');
      expect((FAMILIE_1SA_ANTWOORDEN.naam as any).en).toContain('1NT');
      expect((FAMILIE_1SA_ANTWOORDEN.naam as any).fr).toContain('1SA');

      const stayman = FAMILIE_1SA_ANTWOORDEN.regels.find((r) => r.id === 'stayman-2c');
      expect(stayman).toBeDefined();
      expect(typeof stayman!.uitleg).toBe('object');
      expect((stayman!.uitleg as any).nl).toContain('4-kaart hoog');
      expect((stayman!.uitleg as any).en).toContain('4-card major');
      expect((stayman!.uitleg as any).fr).toContain('majeure 4ème');

      const jacobyH = FAMILIE_1SA_ANTWOORDEN.regels.find((r) => r.id === 'jacoby-2d-harten');
      expect(jacobyH).toBeDefined();
      expect(typeof jacobyH!.uitleg).toBe('object');
      expect((jacobyH!.uitleg as any).nl).toContain('Harten');
      expect((jacobyH!.uitleg as any).en).toContain('Hearts');
      expect((jacobyH!.uitleg as any).fr).toContain('Cœurs');
    });

    it('heeft meertalige naam, beschrijving en uitleg in FAMILIE_DONT', () => {
      expect(typeof FAMILIE_DONT.naam).toBe('object');
      expect((FAMILIE_DONT.naam as any).en).toContain('1NT');
      expect((FAMILIE_DONT.naam as any).fr).toContain('1SA');

      const dbl = FAMILIE_DONT.regels.find((r) => r.id === 'dont-doublet');
      expect(dbl).toBeDefined();
      expect(typeof dbl!.uitleg).toBe('object');
      expect((dbl!.uitleg as any).en).toContain('single-suited');
      expect((dbl!.uitleg as any).fr).toContain('monocolore');

      const d2c = FAMILIE_DONT.regels.find((r) => r.id === 'dont-2c');
      expect(d2c).toBeDefined();
      expect(typeof d2c!.uitleg).toBe('object');
      expect((d2c!.uitleg as any).nl).toContain('Klaveren');
      expect((d2c!.uitleg as any).en).toContain('Clubs');
      expect((d2c!.uitleg as any).fr).toContain('Trèfles');
    });

    it('heeft meertalige metadata in de standaard systeembundels', () => {
      expect(typeof FAMILIE_TWEEKLEUREN.naam).toBe('object');
      expect(typeof STANDAARD_BIEDERMEIJER_ROOD.naam).toBe('object');
      expect((STANDAARD_BIEDERMEIJER_ROOD.beschrijving as any).en).toContain('1NT');
      expect(typeof STANDAARD_SAYC.naam).toBe('object');
      expect(typeof STANDAARD_ACOL.naam).toBe('object');
      expect((STANDAARD_ACOL.beschrijving as any).en).toContain('1NT');
    });

    it('geeft gelokaliseerde alert-uitleg via vindMatchendeJsonRegel voor NL, EN en FR', () => {
      const mockHand: Hand = [
        { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
        { kleur: CardsKleur.Schoppen, rang: Rang.Heer },
        { kleur: CardsKleur.Schoppen, rang: Rang.Vier },
        { kleur: CardsKleur.Schoppen, rang: Rang.Drie },
        { kleur: CardsKleur.Harten, rang: Rang.Vrouw },
        { kleur: CardsKleur.Harten, rang: Rang.Boer },
        { kleur: CardsKleur.Harten, rang: Rang.Vier },
        { kleur: CardsKleur.Harten, rang: Rang.Drie },
        { kleur: CardsKleur.Ruiten, rang: Rang.Tien },
        { kleur: CardsKleur.Ruiten, rang: Rang.Negen },
        { kleur: CardsKleur.Ruiten, rang: Rang.Acht },
        { kleur: CardsKleur.Klaveren, rang: Rang.Zeven },
        { kleur: CardsKleur.Klaveren, rang: Rang.Zes },
      ];
      const context: BiedContext = {
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
      };
      const staymanBod = { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true };

      const matchNl = vindMatchendeJsonRegel(staymanBod, mockHand, context, 'standaard-vijfkaart-hoog', 'nl');
      const matchEn = vindMatchendeJsonRegel(staymanBod, mockHand, context, 'standaard-vijfkaart-hoog', 'en');
      const matchFr = vindMatchendeJsonRegel(staymanBod, mockHand, context, 'standaard-vijfkaart-hoog', 'fr');

      expect(matchNl).toBeDefined();
      expect(matchEn).toBeDefined();
      expect(matchFr).toBeDefined();

      expect(matchNl!.uitleg ?? matchNl!.beschrijving).toMatch(/4-kaart hoog|vraagt/i);
      expect(matchEn!.uitleg ?? matchEn!.beschrijving).toMatch(/4-card major|asks/i);
      expect(matchFr!.uitleg ?? matchFr!.beschrijving).toMatch(/majeure 4ème|demande/i);
    });
  });

  // ---------------------------------------------------------------------------
  // B. Systeem-JSON's meertalig { nl, en, fr }
  // ---------------------------------------------------------------------------
  describe('B. Systeem-JSONs meertalig { nl, en, fr }', () => {
    it('heeft meertalige naam en beschrijving in de 4 NBB- en Acol-systeem JSONs', () => {
      const bestanden = [
        'bidding-systems/nbb-standaard-hoog-clubspelers.json',
        'bidding-systems/standaard-vijfkaart-hoog.json',
        'src/data/bidding/systems/acol-standaard.json',
        'src/data/bidding/systems/nbb-biedermeijer-blauw.json',
        'src/data/bidding/systems/nbb-biedermeijer-groen.json',
      ];

      for (const relPad of bestanden) {
        const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPad), 'utf8'));
        expect(typeof raw.naam, `${relPad} root.naam`).toBe('string');
        expect(raw.naam.trim().length, `${relPad} root.naam niet leeg`).toBeGreaterThan(0);

        expect(typeof raw.naamI18n, `${relPad} root.naamI18n`).toBe('object');
        expect(raw.naamI18n.nl, `${relPad} root.naamI18n.nl`).toBeTruthy();
        expect(raw.naamI18n.en, `${relPad} root.naamI18n.en`).toBeTruthy();
        expect(raw.naamI18n.fr, `${relPad} root.naamI18n.fr`).toBeTruthy();

        expect(typeof raw.beschrijving, `${relPad} root.beschrijving`).toBe('object');
        expect(raw.beschrijving.nl, `${relPad} root.beschrijving.nl`).toBeTruthy();
        expect(raw.beschrijving.en, `${relPad} root.beschrijving.en`).toBeTruthy();
        expect(raw.beschrijving.fr, `${relPad} root.beschrijving.fr`).toBeTruthy();
      }
    });

    it('heeft meertalige naamI18n en beschrijving in examples/precision/precision.json', () => {
      const raw = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'examples/precision/precision.json'), 'utf8')
      );
      expect(typeof raw.naam).toBe('string');
      expect(raw.naam.trim().length).toBeGreaterThan(0);
      expect(typeof raw.naamI18n).toBe('object');
      expect(raw.naamI18n.nl).toBeTruthy();
      expect(raw.naamI18n.en).toBeTruthy();
      expect(raw.naamI18n.fr).toBeTruthy();
    });

    it('heeft 100% meertalige naamI18n, beschrijving en customRules in examples/bridge-tv/bridge-tv.json', () => {
      const raw: BiedSysteem = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'examples/bridge-tv/bridge-tv.json'), 'utf8')
      );

      // Root
      expect(typeof raw.naam).toBe('string');
      expect(raw.naam.trim().length).toBeGreaterThan(0);
      expect(typeof raw.naamI18n).toBe('object');
      expect(raw.naamI18n?.nl).toBeTruthy();
      expect(raw.naamI18n?.en).toBeTruthy();
      expect(raw.naamI18n?.fr).toBeTruthy();

      expect(typeof raw.beschrijving).toBe('object');
      expect((raw.beschrijving as any).nl).toBeTruthy();
      expect((raw.beschrijving as any).en).toBeTruthy();
      expect((raw.beschrijving as any).fr).toBeTruthy();

      // Custom families (3 stuks)
      expect(raw.customFamilies?.length).toBe(3);
      for (const f of raw.customFamilies ?? []) {
        expect(typeof f.naam, `customFamily ${f.id} naam`).toBe('object');
        expect((f.naam as any).nl).toBeTruthy();
        expect((f.naam as any).en).toBeTruthy();
        expect((f.naam as any).fr).toBeTruthy();

        expect(typeof f.beschrijving, `customFamily ${f.id} beschrijving`).toBe('object');
        expect((f.beschrijving as any).nl).toBeTruthy();
        expect((f.beschrijving as any).en).toBeTruthy();
        expect((f.beschrijving as any).fr).toBeTruthy();
      }

      // Custom rules: geen enkele platte string in naam of beschrijving
      const platteRegels = (raw.customRules ?? []).filter(
        (r) => typeof r.naam === 'string' || typeof r.beschrijving === 'string'
      );
      expect(platteRegels.length, `customRules met platte string: ${platteRegels.map((r) => r.id).join(', ')}`).toBe(0);

      // Biedvalidator valideert bridge-tv zonder fouten
      const validatie = valideerBiedSysteemData({ systeem: raw, families: ALLE_BASIS_FAMILIES });
      expect(validatie.isGeldig).toBe(true);
      expect(validatie.fouten).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------------
  // C. Systeemkaart PDF Data meertaligheid
  // ---------------------------------------------------------------------------
  describe('C. Systeemkaart PDF Data meertaligheid', () => {
    it('genereert gelokaliseerde systeemkaart-data in EN en FR zonder Nederlandse lekken', () => {
      const bridgeTv: BiedSysteem = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'examples/bridge-tv/bridge-tv.json'), 'utf8')
      );

      const pdfEn = bouwSysteemkaartPdfData(bridgeTv, { taal: 'en' });
      const pdfFr = bouwSysteemkaartPdfData(bridgeTv, { taal: 'fr' });

      expect(pdfEn.systeemNaam).toContain('Bridge TV');
      expect(pdfFr.systeemNaam).toContain('Bridge TV');

      // Hoofdstuk 1 moet in EN / FR vertaald zijn
      const h1En = pdfEn.hoofdstukken.find((h) => h.id === '1-niveau-antwoorden');
      const h1Fr = pdfFr.hoofdstukken.find((h) => h.id === '1-niveau-antwoorden');
      expect(h1En).toBeDefined();
      expect(h1Fr).toBeDefined();

      expect(h1En!.titel).not.toContain('1-Niveau');
      expect(h1Fr!.titel).not.toContain('1-Niveau');
    });
  });

  // ---------------------------------------------------------------------------
  // D. Versiebeheer Alpha 0.253 (Grondregel B17)
  // ---------------------------------------------------------------------------
  describe('D. Versiebeheer Alpha 0.253 (Grondregel B17)', () => {
    it('is geüpdatet naar minimaal Sessie 253 en Alpha 0.253', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(253);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
