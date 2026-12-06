import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ConventionManagerView,
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
  maakOfBewerkCustomFamilieInProfiel,
  verwijderCustomFamilieUitProfiel,
  maakOfBewerkCustomRegelInProfiel,
  verwijderCustomRegelUitProfiel,
  werkSysteemMetadataBijInProfiel,
  verwijderEigenSysteemVeilig,
} from '../src/ui/components/ConventionManagerView';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import {
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import {
  bepaalBieding,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
  setActiefJsonSysteem,
  setActiefBiedSysteem,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => ({ kleur, rang }));
}

describe('Sessie 137: Biedsystemen UX Overzicht, 6-Hoofdstukken Systeemkaart, PDF & JSON Editor', () => {
  const localStorageMock = (() => {
    let opslag: Record<string, string> = {};
    return {
      getItem: (sleutel: string) => opslag[sleutel] ?? null,
      setItem: (sleutel: string, waarde: string) => {
        opslag[sleutel] = waarde;
      },
      removeItem: (sleutel: string) => {
        delete opslag[sleutel];
      },
      clear: () => {
        opslag = {};
      },
      key: (index: number) => Object.keys(opslag)[index] ?? null,
      get length() {
        return Object.keys(opslag).length;
      },
    } as Storage;
  })();

  let store: UserBiddingSystemStore;

  beforeEach(() => {
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    localStorageMock.clear();
    store = new UserBiddingSystemStore(localStorageMock);
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  afterEach(() => {
    localStorageMock.clear();
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  describe('1. Rustig Overzichtsscherm & Veilig Verwijderen', () => {
    it('rendert een rustig systeemoverzicht zonder uitgeklapte losse JSON-regels en verbergt de verwijderknop op standaardsystemen', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Mijn Clubsysteem');

      const html = renderToStaticMarkup(
        <ConventionManagerView initieleWeergave="overzicht" />
      );

      // Compacte NZ/OW-selectie + Importeer JSON
      expect(html).toContain('data-testid="select-systeem-nz"');
      expect(html).toContain('data-testid="select-systeem-ow"');
      expect(html).toContain('data-testid="btn-importeer-json"');

      // Overzichtskaarten per systeem, maar geen uitgeklapte JSON-regellijst
      expect(html).toContain('data-testid="systeem-overzicht-kaart-nbb-biedermeijer-groen"');
      expect(html).toContain(`data-testid="systeem-overzicht-kaart-${kloon.id}"`);
      expect(html).toContain('Mijn Clubsysteem');
      expect(html).not.toContain('data-testid="json-familie-stayman"');
      expect(html).not.toContain('data-testid="systeemkaart-fase-1"');

      // Verwijderknop alleen in het ⋮-menu bij eigen systeem, NIET op ingebouwd standaardsysteem
      const htmlMenuStandaard = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="overzicht"
          initieelOpenActiesMenuId="nbb-biedermeijer-groen"
        />
      );
      const htmlMenuKloon = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="overzicht"
          initieelOpenActiesMenuId={kloon.id}
        />
      );
      expect(htmlMenuStandaard).not.toContain('data-testid="btn-verwijder-systeem-nbb-biedermeijer-groen"');
      expect(html).not.toContain('data-testid="btn-verwijder-systeem-nbb-biedermeijer-blauw"');
      expect(html).not.toContain('data-testid="btn-verwijder-systeem-acol-standaard"');
      expect(htmlMenuKloon).toContain(`data-testid="btn-verwijder-systeem-${kloon.id}"`);
    });

    it('verwijdert een actief gekloond systeem en valt voor NZ en OW veilig terug op het standaardsysteem', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Tijdelijk Systeem');
      setActiefSysteemIdNZ(eigen.id);
      setActiefSysteemIdOW(eigen.id);

      expect(getActiefSysteemIdNZ()).toBe(eigen.id);
      expect(getActiefSysteemIdOW()).toBe(eigen.id);

      verwijderEigenSysteemVeilig(eigen.id, store);

      expect(store.haalSysteemOp(eigen.id)).toBeUndefined();
      expect(getActiefSysteemIdNZ()).toBe('nbb-standaard-hoog-clubspelers');
      expect(getActiefSysteemIdOW()).toBe('nbb-standaard-hoog-clubspelers');

      expect(() =>
        verwijderEigenSysteemVeilig('nbb-standaard-hoog-clubspelers', store)
      ).toThrow(/standaardsystemen/i);
    });

    it('berekent een beknopte hoofdkarakteristiek per systeem', () => {
      const groen = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
      const acol = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard')!;

      const karGroen = berekenSysteemKarakteristiek(groen, 'nl');
      const karAcol = berekenSysteemKarakteristiek(acol, 'nl');

      expect(karGroen.saBereik).toContain('15–17');
      expect(karAcol.saBereik).toContain('12–14');
      expect(karAcol.hogeKleuren).toContain('4');
      expect(karGroen.isStandaard).toBe(true);
    });
  });

  describe('2. Volwaardige Conventiefamilie- & Regel-Editor (JSON)', () => {
    it('maakt een eigen conventiefamilie + meertalige biedregel met kaartlengtes en vuurt die in de biedmotor', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Club Systeem met Flannery');

      // 1. Maak nieuwe conventiefamilie aan
      const metFamilie = maakOfBewerkCustomFamilieInProfiel(
        eigen,
        {
          id: 'flannery-2d',
          naam: {
            nl: 'Flannery 2♦',
            en: 'Flannery 2♦',
            fr: 'Flannery 2♦',
          },
          beschrijving: {
            nl: '11-15 HCP met 5♥ en 4♠',
            en: '11-15 HCP with 5♥ and 4♠',
            fr: '11-15 PH avec 5♥ et 4♠',
          },
          categorie: '2-niveau',
          standaardActief: true,
          opties: {
            puntengrens: {
              label: { nl: 'HCP-range', en: 'HCP range' },
              keuzes: ['11-15', '11-16'],
              standaard: '11-15',
            },
          },
        },
        store
      );

      expect(metFamilie.customFamilies?.some((f) => f.id === 'flannery-2d')).toBe(true);
      expect(metFamilie.actieveFamilies['flannery-2d']).toBe(true);

      // 2. Voeg een regel toe gekoppeld aan die eigen familie (met kleurlengtes en meertalige uitleg)
      const metRegel = maakOfBewerkCustomRegelInProfiel(
        metFamilie,
        {
          id: 'eigen-flannery-2d',
          familieId: 'flannery-2d',
          biedFase: 'opening',
          bod: '2D',
          prioriteit: 96,
          alert: true,
          biedverloopPatroon: '^(PAS(-PAS)*)?$',
          minHcp: 11,
          maxHcp: 15,
          kleurLengtes: {
            harten: { min: 5, max: 5 },
            schoppen: { min: 4, max: 4 },
          },
          naam: {
            nl: 'Flannery 2♦ opening',
            en: 'Flannery 2♦ opening',
            fr: 'Ouverture Flannery 2♦',
          },
          beschrijving: {
            nl: '11-15 HCP, 5-kaart ♥ en 4-kaart ♠',
            en: '11-15 HCP, 5♥ and 4♠',
            fr: '11-15 PH, 5♥ et 4♠',
          },
        },
        store
      );

      const { validatie, regels } = resolveBiedSysteemRegels(metRegel);
      expect(validatie.isGeldig).toBe(true);
      expect(regels.some((r) => r.id === 'eigen-flannery-2d')).toBe(true);

      // 3. Controleer dat de biedmotor deze eigen regel daadwerkelijk gebruikt
      const flanneryHand = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]); // 13 HCP, 4♠, 5♥

      const ctx: BiedContext = {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'north',
      };
      const res = bepaalBieding(flanneryHand, ctx, metRegel);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(res.bod.alert).toBe(true);
      expect(res.analyse.herkomst.regelId).toBe('eigen-flannery-2d');

      // 4. Bewerk bestaande custom regel (minHcp -> 12) en verwijder daarna schoon
      const bewerkt = maakOfBewerkCustomRegelInProfiel(
        metRegel,
        {
          id: 'eigen-flannery-2d',
          familieId: 'flannery-2d',
          biedFase: 'opening',
          bod: '2D',
          prioriteit: 96,
          alert: true,
          minHcp: 12,
          maxHcp: 15,
          naam: { nl: 'Flannery 2♦ (12-15)' },
        },
        store
      );
      expect(bewerkt.customRules?.filter((r) => r.id === 'eigen-flannery-2d')).toHaveLength(1);
      expect(bewerkt.customRules?.[0].condities.hcp?.min).toBe(12);

      const zonderRegel = verwijderCustomRegelUitProfiel(bewerkt, 'eigen-flannery-2d', store);
      expect(zonderRegel.customRules?.some((r) => r.id === 'eigen-flannery-2d')).toBe(false);

      const zonderFamilie = verwijderCustomFamilieUitProfiel(zonderRegel, 'flannery-2d', store);
      expect(zonderFamilie.customFamilies?.some((f) => f.id === 'flannery-2d')).toBe(false);
    });

    it('weigert ongeldige kleurlengtes (min > max) bij het aanmaken van een eigen regel', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Validatie Test');
      expect(() =>
        maakOfBewerkCustomRegelInProfiel(
          eigen,
          {
            id: 'foutieve-lengte-regel',
            familieId: 'opening-1-kleur',
            biedFase: 'opening',
            bod: '1H',
            prioriteit: 70,
            kleurLengtes: {
              harten: { min: 6, max: 4 },
            },
            naam: { nl: 'Ongeldige lengte' },
          },
          store
        )
      ).toThrow(/Ongeldig biedsysteem/i);
    });
  });

  describe('3. Detailscherm (6 Hoofdstukken + Editor) & A4 PDF Systeemkaart', () => {
    it('definieert exact 6 systeemkaart-hoofdstukken inclusief Uitkomen & Signaleren en bouwt meertalige PDF-data', () => {
      expect(SYSTEEMKAART_HOOFDSTUKKEN).toHaveLength(6);
      expect(SYSTEEMKAART_HOOFDSTUKKEN[5].id).toBe('uitkomen-signaleren');

      const groen = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
      const pdfNl = bouwSysteemkaartPdfData(groen, { taal: 'nl' });
      const pdfEn = bouwSysteemkaartPdfData(groen, { taal: 'en' });

      expect(pdfNl.hoofdstukken).toHaveLength(6);
      // Bevat kleursymbolen en gelokaliseerde 1SA / 1NT notatie
      const alleTekstenNl = JSON.stringify(pdfNl);
      const alleTekstenEn = JSON.stringify(pdfEn);
      expect(alleTekstenNl).toContain('1SA');
      expect(alleTekstenNl).toContain('♣');
      expect(alleTekstenEn).toContain('1NT');
      expect(pdfNl.uitkomenEnSignaleren.uitkomstTegenKleur.length).toBeGreaterThan(0);
    });

    it('rendert het detailscherm voor een standaardsysteem als overzichtelijke samenvatting met toegestane varianten en kloon-knop', () => {
      const html = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId="nbb-biedermeijer-groen"
          initieelDetailTab="editor"
        />
      );

      expect(html).toContain('data-testid="btn-terug-naar-overzicht"');
      expect(html).toContain('data-testid="vast-systeem-samenvatting"');
      expect(html).toContain('data-testid="vaste-systeem-varianten"');
      expect(html).toContain('data-testid="standaard-systeem-melding"');
      expect(html).toContain('data-testid="btn-kloon-om-aan-te-passen"');
      expect(html).not.toContain('data-testid="detail-tab-editor"');
      expect(html).not.toContain('data-testid="custom-familievorm"');
    });

    it('rendert het detailscherm voor een eigen systeem met bewerkbare systeemnaam, Uitkomen & Signaleren en JSON-editor met live preview', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Eigen Club Kaart');
      const bijgewerkt = werkSysteemMetadataBijInProfiel(
        eigen,
        {
          naam: 'Eigen Club Kaart v2',
          uitkomenEnSignaleren: {
            uitkomstTegenKleur: '4e van boven, 2e van kleintjes',
            uitkomstTegenSA: '4e van boven',
          },
        },
        store
      );

      const htmlEditor = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={bijgewerkt.id}
          initieelDetailTab="editor"
        />
      );
      expect(htmlEditor).toContain('Eigen Club Kaart v2');
      expect(htmlEditor).toContain('data-testid="input-systeem-naam"');
      expect(htmlEditor).toContain('data-testid="custom-familie-formulier"');
      expect(htmlEditor).toContain('data-testid="custom-regel-formulier"');
      expect(htmlEditor).toContain('data-testid="live-json-preview"');

      const htmlUitkomen = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={bijgewerkt.id}
          initieelDetailTab="uitkomen-signaleren"
        />
      );
      expect(htmlUitkomen).toContain('4e van boven, 2e van kleintjes');
      expect(htmlUitkomen).toContain('data-testid="uitkomen-signaleren-editor"');

      const htmlPdf = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="overzicht"
          geselecteerdJsonSysteemId={bijgewerkt.id}
          toonPrintWeergaveStandaard={true}
        />
      );
      expect(htmlPdf).toContain('data-testid="systeemkaart-print-weergave"');
      expect(htmlPdf).toContain('♠');
      expect(htmlPdf).toContain('♥');
      expect(htmlPdf).toContain('♦');
      expect(htmlPdf).toContain('♣');
    });
  });
});
