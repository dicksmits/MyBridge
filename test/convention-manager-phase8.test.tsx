import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ConventionManagerView,
  SYSTEEMKAART_FASEN,
  detecteerSysteemConflicten,
  pasRegelParameterToeOpProfiel,
  voegCustomRegelToeAanProfiel,
  wisselFamilieInProfiel,
} from '../src/ui/components/ConventionManagerView';
import {
  UserBiddingSystemStore,
} from '../src/storage/userBiddingSystemStore';
import {
  ALLE_BASIS_FAMILIES,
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
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

describe('Sessie 130 — Fase 8: Systeemkaart-indeling, Visuele Editor & Conflictdetectie (ConventionManagerView)', () => {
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
  });

  describe('1. Systeemkiezer, Beheerbalk, 5-Fasen Systeemkaart & Tafelkoppeling', () => {
    it('deelt alle 20 JSON-families in exact 5 natuurlijke bridge-biedfasen in en rendert ze in ConventionManagerView', () => {
      expect(SYSTEEMKAART_FASEN).toHaveLength(5);

      const alleGekoppeldeIds = SYSTEEMKAART_FASEN.flatMap((f) => f.familieIds);
      for (const fam of ALLE_BASIS_FAMILIES) {
        expect(alleGekoppeldeIds).toContain(fam.id);
      }

      const html = renderToStaticMarkup(<ConventionManagerView />);
      expect(html).toContain('data-testid="systeemkaart-fase-1"');
      expect(html).toContain('data-testid="systeemkaart-fase-2"');
      expect(html).toContain('data-testid="systeemkaart-fase-3"');
      expect(html).toContain('data-testid="systeemkaart-fase-4"');
      expect(html).toContain('data-testid="systeemkaart-fase-5"');
      expect(html).toContain('Algemeen &amp; Openingstijl');
      expect(html).toContain('Bijbiedingen &amp; Herbiedingen');
      expect(html).toContain('Volgbiedingen &amp; Informatiedoublet');
      expect(html).toContain('Verdediging tegen 1SA');
      expect(html).toContain('Slembieden');

      // Beheerbalk & Tafelkoppeling aanwezig
      expect(html).toContain('data-testid="btn-klone-systeem"');
      expect(html).toContain('data-testid="btn-importeer-json"');
      expect(html).toContain('data-testid="btn-exporteer-json"');
      expect(html).toContain('data-testid="btn-herstel-standaard"');
      expect(html).toContain('data-testid="btn-verwijder-systeem"');
      expect(html).toContain('data-testid="btn-print-systeemkaart"');
      expect(html).toContain('data-testid="select-systeem-nz"');
      expect(html).toContain('data-testid="select-systeem-ow"');
    });

    it('verbergt technische regelId’s standaard en toont deze pas bij Geavanceerd / Regeldetails', () => {
      const htmlStandaard = renderToStaticMarkup(
        <ConventionManagerView toonRegelDetailsStandaard={false} />
      );
      expect(htmlStandaard).toContain('data-testid="toggle-geavanceerd-regeldetails"');
      expect(htmlStandaard).not.toContain('id: opening-1sa-15-17');
      expect(htmlStandaard).not.toContain('antw-1sa-3sa-manche');

      const htmlGeavanceerd = renderToStaticMarkup(
        <ConventionManagerView toonRegelDetailsStandaard={true} />
      );
      expect(htmlGeavanceerd).toContain('id: opening-1sa-15-17');
      expect(htmlGeavanceerd).toContain('antw-1sa-3sa-manche');
    });

    it('toont bij een ingebouwd standaardsysteem de alleen-lezen melding met kopieerknop en ondersteunt WBF/NBB-printweergave', () => {
      const html = renderToStaticMarkup(
        <ConventionManagerView
          geselecteerdJsonSysteemId="nbb-biedermeijer-groen"
          toonPrintWeergaveStandaard={true}
        />
      );
      expect(html).toContain('data-testid="standaard-systeem-melding"');
      expect(html).toContain('Standaardsysteem — maak een kopie om aanpassingen te maken');
      expect(html).toContain('data-testid="btn-direct-kopieren"');
      expect(html).toContain('data-testid="systeemkaart-print-weergave"');
    });
  });

  describe('2. Klonen en visueel bewerken van eigen systemen (ruleOverrides & customRules)', () => {
    it('kloont een standaardsysteem, past puntenranges en kaartlengtes aan via pasRegelParameterToeOpProfiel en gebruikt deze in bepaalBieding', () => {
      const gekloond = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Mijn Club 14-16 1SA');

      // Pas 1SA opening aan naar 14-16 HCP en eigen beschrijving via de editor-helper
      const bijgewerkt = pasRegelParameterToeOpProfiel(
        gekloond,
        'opening-1sa-15-17',
        {
          minHcp: 14,
          maxHcp: 16,
          beschrijving: '1SA opening met 14 t/m 16 HCP',
        },
        store
      );

      expect(bijgewerkt.ruleOverrides?.['opening-1sa-15-17']?.condities?.hcp).toEqual({
        min: 14,
        max: 16,
      });
      expect(bijgewerkt.ruleOverrides?.['opening-1sa-15-17']?.beschrijving).toBe(
        '1SA opening met 14 t/m 16 HCP'
      );

      // Render ConventionManagerView met dit eigen systeem geselecteerd
      const htmlEigen = renderToStaticMarkup(
        <ConventionManagerView
          geselecteerdJsonSysteemId={bijgewerkt.id}
          toonRegelDetailsStandaard={true}
        />
      );
      expect(htmlEigen).toContain('Mijn Club 14-16 1SA');
      expect(htmlEigen).not.toContain('data-testid="standaard-systeem-melding"');
      expect(htmlEigen).toContain('data-testid="custom-regel-formulier"');
      expect(htmlEigen).toContain('14–16 HCP');

      // Voeg een eigen nieuwe biedregel toe via voegCustomRegelToeAanProfiel
      const metCustomRegel = voegCustomRegelToeAanProfiel(
        bijgewerkt,
        {
          id: 'eigen-2d-mexican',
          naam: 'Mexican 2♦ (18-19 evenwichtig)',
          familieId: 'opening-1sa',
          biedFase: 'opening',
          bod: '2D',
          prioriteit: 94,
          minHcp: 18,
          maxHcp: 19,
          beschrijving: 'Kunstmatige 2♦ opening met 18-19 HCP evenwichtig',
          alert: true,
        },
        store
      );

      const { validatie, regels } = resolveBiedSysteemRegels(metCustomRegel);
      expect(validatie.isGeldig).toBe(true);
      expect(regels.some((r) => r.id === 'eigen-2d-mexican')).toBe(true);

      // Controleer dat ongeldige custom regel (minHcp > maxHcp) netjes geweigerd wordt
      expect(() =>
        voegCustomRegelToeAanProfiel(
          metCustomRegel,
          {
            id: 'foutieve-regel',
            naam: 'Fout',
            familieId: 'opening-1sa',
            biedFase: 'opening',
            bod: '2SA',
            prioriteit: 80,
            minHcp: 22,
            maxHcp: 15,
          },
          store
        )
      ).toThrow(/Ongeldig biedsysteem/i);
    });
  });

  describe('3. JSON Import/Export in de UI & Foutafhandeling', () => {
    it('exporteert en importeert een eigen systeem en toont een Nederlandse foutmelding in de UI bij ongeldige JSON', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Wedstrijd Paar Blauw+');
      const metDONT = wisselFamilieInProfiel(eigen, 'dont', true, store);

      const jsonExport = store.exporteerSysteemNaarJson(metDONT.id);
      store.verwijderGebruikersSysteem(metDONT.id);

      const hersteldViaImport = store.importeerSysteemUitJson(jsonExport);
      expect(hersteldViaImport.naam).toBe('Wedstrijd Paar Blauw+');
      expect(hersteldViaImport.actieveFamilies['dont']).toBe(true);

      // Foutmelding in UI bij ongeldig JSON-bestand
      const htmlMetFout = renderToStaticMarkup(
        <ConventionManagerView
          importFoutMelding="Ongeldig biedsysteem in JSON-bestand: Regel 'opening-1sa-15-17' heeft minHcp > maxHcp."
        />
      );
      expect(htmlMetFout).toContain('data-testid="import-foutmelding"');
      expect(htmlMetFout).toContain('Ongeldig biedsysteem in JSON-bestand');
    });
  });

  describe('4. Conflictdetectie & Aparte NZ/OW-systeemselectie', () => {
    it('detecteert conflicterende conventiefamilies (Multi-Landy + DONT en Zwakke Twee + Muiderberg) en toont waarschuwing in UI', () => {
      const blauw = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!;
      // Standaard Blauw heeft multi-landy=true en dont=false -> geen conflict op 1SA-verdediging
      expect(detecteerSysteemConflicten(blauw).some((c) => c.id === 'conflict-1sa-verdediging')).toBe(
        false
      );

      // Kloon Blauw en schakel DONT in: binnen exclusieveGroep 'verdediging-1sa' wordt Multi-Landy
      // automatisch uitgeschakeld, en binnen 'twee-openingen' wordt Zwakke Twee uitgeschakeld bij Muiderberg.
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Conflict Test Systeem');
      const metDont = wisselFamilieInProfiel(kloon, 'dont', true, store);
      expect(metDont.actieveFamilies['multi-landy']).toBe(false);
      const metMuiderberg = wisselFamilieInProfiel(metDont, 'muiderberg', true, store);
      expect(metMuiderberg.actieveFamilies['zwakke-twee']).toBe(false);

      // Bij een handmatig/geïmporteerd profiel met zowel Multi-Landy + DONT als Zwakke Twee + Muiderberg actief
      // detecteert detecteerSysteemConflicten beide conflicten.
      const metBeideConflicten = store.slaGebruikersSysteemOp({
        ...metMuiderberg,
        actieveFamilies: {
          ...metMuiderberg.actieveFamilies,
          'multi-landy': true,
          dont: true,
          'zwakke-twee': true,
          muiderberg: true,
        },
      });

      const conflicten = detecteerSysteemConflicten(metBeideConflicten);
      expect(conflicten.length).toBeGreaterThanOrEqual(2);
      expect(conflicten.some((c) => c.id === 'conflict-1sa-verdediging')).toBe(true);
      expect(conflicten.some((c) => c.id === 'conflict-2-openingen')).toBe(true);

      const htmlConflict = renderToStaticMarkup(
        <ConventionManagerView geselecteerdJsonSysteemId={metBeideConflicten.id} />
      );
      expect(htmlConflict).toContain('data-testid="systeem-conflict-waarschuwing"');
      expect(htmlConflict).toContain('Multi-Landy');
      expect(htmlConflict).toContain('DONT');
    });

    it('koppelt aparte NZ- en OW-systemen aan de speltafel en toont de geselecteerde paarprofielen in de UI', () => {
      const nzEigen = store.kloneBiedSysteem('acol-standaard', 'NZ Acol Zwakke SA');
      setActiefSysteemIdNZ(nzEigen.id);
      setActiefSysteemIdOW('nbb-biedermeijer-blauw');

      expect(getActiefSysteemIdNZ()).toBe(nzEigen.id);
      expect(getActiefSysteemIdOW()).toBe('nbb-biedermeijer-blauw');

      const html = renderToStaticMarkup(<ConventionManagerView />);
      expect(html).toContain('data-testid="select-systeem-nz"');
      expect(html).toContain('data-testid="select-systeem-ow"');
      expect(html).toContain('NZ Acol Zwakke SA');
      expect(html).toContain('NBB Biedermeijer Blauw');

      // Verifieer dat Noord (NZ -> 12-14 1SA) 1SA opent met 13 HCP en Oost (OW -> Blauw 15-17 1SA) 1♣ opent
      const hand13Evenwichtig = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);

      const ctxNoord: BiedContext = {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'north',
      };
      const ctxOost: BiedContext = {
        biedverloop: [{ type: BodType.Pas }],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'east',
      };

      const resNoord = bepaalBieding(hand13Evenwichtig, ctxNoord);
      expect(resNoord.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(resNoord.analyse.herkomst.systeemId).toBe(nzEigen.id);

      const resOost = bepaalBieding(hand13Evenwichtig, ctxOost);
      expect(resOost.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(resOost.analyse.herkomst.systeemId).toBe('nbb-biedermeijer-blauw');
    });
  });
});
