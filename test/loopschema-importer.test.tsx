import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  isLoopschemaBestand,
  parseLoopschema,
  parseLoopschemaJson,
  parseLoopschemaNbb,
  genereerPaarLoopbriefje,
  exporteerLoopschemaNaarJson,
  exporteerLoopschemaNaarNbbTekst,
} from '../src/utils/importers/loopschemaImporter';
import { PbnModal, routeerImportBestand } from '../src/ui/components/PbnModal';
import { TournamentView } from '../src/ui/TournamentView';

const GELDIG_JSON_LOOPSCHEMA = JSON.stringify(
  {
    naam: 'Clubavond A-Lijn Howell',
    lijn: 'A',
    type: 'howell',
    aantalParen: 6,
    aantalTafels: 3,
    aantalRonden: 3,
    aantalSpelgroepen: 3,
    spellenPerRonde: 4,
    ronden: [
      {
        rondeNummer: 1,
        tafels: [
          { tafelNummer: 1, nsPaar: 6, ewPaar: 1, spelSetNummer: 1, serieLetter: 'A', borden: [1, 2, 3, 4] },
          { tafelNummer: 2, nsPaar: 4, ewPaar: 3, spelSetNummer: 2, serieLetter: 'B', borden: [5, 6, 7, 8] },
          { tafelNummer: 3, nsPaar: 2, ewPaar: 5, spelSetNummer: 3, serieLetter: 'C', borden: [9, 10, 11, 12] },
        ],
      },
      {
        rondeNummer: 2,
        tafels: [
          { tafelNummer: 1, nsPaar: 6, ewPaar: 2, spelSetNummer: 2, serieLetter: 'B', borden: [5, 6, 7, 8] },
          { tafelNummer: 2, nsPaar: 5, ewPaar: 4, spelSetNummer: 3, serieLetter: 'C', borden: [9, 10, 11, 12] },
          { tafelNummer: 3, nsPaar: 3, ewPaar: 1, spelSetNummer: 1, serieLetter: 'A', borden: [1, 2, 3, 4] },
        ],
      },
      {
        rondeNummer: 3,
        tafels: [
          { tafelNummer: 1, nsPaar: 6, ewPaar: 3, spelSetNummer: 3, serieLetter: 'C', borden: [9, 10, 11, 12] },
          { tafelNummer: 2, nsPaar: 1, ewPaar: 5, spelSetNummer: 1, serieLetter: 'A', borden: [1, 2, 3, 4] },
          { tafelNummer: 3, nsPaar: 4, ewPaar: 2, spelSetNummer: 2, serieLetter: 'B', borden: [5, 6, 7, 8] },
        ],
      },
    ],
  },
  null,
  2
);

const NBB_COMPACT_LOOPSCHEMA = `# NBB-Rekenprogramma Loopschema Export
Naam: NBB '93 Multiplex 8 Paren
8 4 3 4 Multiplex 4
1-2 A  3-4 B  5-6 C  7-8 D
6-7 A  8-5 B  3-2 C  1-4 D
6-1 A  8-3 B  4-7 C  2-5 D
Qf: 98.5
Qo: 95.0
`;

const NBB_TABEL_LOOPSCHEMA = `NBB-Rekenprogramma Loopschema - B-Lijn
Spellen per ronde: 4

Ronde 1
Tafel 1: NZ 1 - OW 2 (Spellen 1-4)
Tafel 2: NZ 3 - OW 4 (Spellen 5-8)
Tafel 3: NZ 5 - OW 6 (Spellen 9-12)

Ronde 2
Tafel 1: NZ 1 - OW 4 (Spellen 5-8)
Tafel 2: NZ 3 - OW 6 (Spellen 9-12)
Tafel 3: NZ 5 - OW 2 (Spellen 1-4)
`;

describe('Sessie 132 — Loopschema-Importer (NBB-rekenprogramma formaat & JSON)', () => {
  describe('1. Herkenning en JSON-loopschema parser & validatie', () => {
    it('herkent JSON- en NBB-loopschema bestanden via isLoopschemaBestand en onderscheidt ze van PBN/LIN', () => {
      expect(isLoopschemaBestand(GELDIG_JSON_LOOPSCHEMA)).toBe(true);
      expect(isLoopschemaBestand(NBB_COMPACT_LOOPSCHEMA)).toBe(true);
      expect(isLoopschemaBestand(NBB_TABEL_LOOPSCHEMA)).toBe(true);

      expect(isLoopschemaBestand('[Board "1"]\n[Deal "N:AKQJ..."]')).toBe(false);
      expect(isLoopschemaBestand('vg|BBO,R1|md|3S...|mb|1N|')).toBe(false);
    });

    it('parset een geldig JSON-loopschema foutloos en ondersteunt JSON roundtrip export', () => {
      const schema = parseLoopschemaJson(GELDIG_JSON_LOOPSCHEMA);

      expect(schema.naam).toBe('Clubavond A-Lijn Howell');
      expect(schema.lijn).toBe('A');
      expect(schema.type).toBe('howell');
      expect(schema.aantalParen).toBe(6);
      expect(schema.aantalTafels).toBe(3);
      expect(schema.aantalRonden).toBe(3);
      expect(schema.spellenPerRonde).toBe(4);
      expect(schema.ronden).toHaveLength(3);
      expect(schema.ronden[0].tafels[0].nsPaar).toBe(6);
      expect(schema.ronden[0].tafels[0].ewPaar).toBe(1);
      expect(schema.ronden[0].tafels[0].borden).toEqual([1, 2, 3, 4]);

      const geexporteerd = exporteerLoopschemaNaarJson(schema);
      const heringelezen = parseLoopschemaJson(geexporteerd);
      expect(heringelezen.naam).toBe(schema.naam);
      expect(heringelezen.ronden).toHaveLength(3);
    });

    it('geeft begrijpelijke Nederlandse foutmeldingen bij ongeldige of inconsistente JSON-loopschema gegevens', () => {
      // Ontbrekende naam
      expect(() =>
        parseLoopschemaJson(
          JSON.stringify({
            aantalTafels: 2,
            aantalRonden: 1,
            spellenPerRonde: 4,
            ronden: [],
          })
        )
      ).toThrow(/naam/i);

      // Mismatch tussen aantalRonden en ronden.length
      expect(() =>
        parseLoopschemaJson(
          JSON.stringify({
            naam: 'Foutief Schema',
            aantalTafels: 2,
            aantalRonden: 4,
            spellenPerRonde: 4,
            ronden: [{ rondeNummer: 1, tafels: [{ tafelNummer: 1, nsPaar: 1, ewPaar: 2, spelSetNummer: 1 }] }],
          })
        )
      ).toThrow(/aantal ronden/i);

      // Zelfde paar komt twee keer voor in dezelfde ronde
      expect(() =>
        parseLoopschemaJson(
          JSON.stringify({
            naam: 'Dubbel Paar Schema',
            aantalTafels: 2,
            aantalRonden: 1,
            spellenPerRonde: 4,
            ronden: [
              {
                rondeNummer: 1,
                tafels: [
                  { tafelNummer: 1, nsPaar: 1, ewPaar: 2, spelSetNummer: 1 },
                  { tafelNummer: 2, nsPaar: 1, ewPaar: 3, spelSetNummer: 2 },
                ],
              },
            ],
          })
        )
      ).toThrow(/paar 1/i);
    });
  });

  describe('2. NBB-rekenprogramma loopschema parser & paar-loopbriefje', () => {
    it('parset zowel compacte NBB-schema bestanden (met Qf/Qo metadata) als uitgeschreven NBB-tabel exports', () => {
      const compactSchema = parseLoopschemaNbb(NBB_COMPACT_LOOPSCHEMA);
      expect(compactSchema.naam).toBe("NBB '93 Multiplex 8 Paren");
      expect(compactSchema.aantalParen).toBe(8);
      expect(compactSchema.aantalTafels).toBe(4);
      expect(compactSchema.aantalRonden).toBe(3);
      expect(compactSchema.aantalSpelgroepen).toBe(4);
      expect(compactSchema.spellenPerRonde).toBe(4);
      expect(compactSchema.metadata?.qf).toBe(98.5);
      expect(compactSchema.metadata?.qo).toBe(95.0);
      expect(compactSchema.ronden[0].tafels[0]).toMatchObject({
        tafelNummer: 1,
        nsPaar: 1,
        ewPaar: 2,
        spelSetNummer: 1,
        serieLetter: 'A',
        borden: [1, 2, 3, 4],
      });

      const nbbTekstExport = exporteerLoopschemaNaarNbbTekst(compactSchema);
      expect(isLoopschemaBestand(nbbTekstExport)).toBe(true);

      const tabelSchema = parseLoopschema(NBB_TABEL_LOOPSCHEMA);
      expect(tabelSchema.aantalTafels).toBe(3);
      expect(tabelSchema.aantalRonden).toBe(2);
      expect(tabelSchema.spellenPerRonde).toBe(4);
      expect(tabelSchema.ronden[1].tafels[2]).toMatchObject({
        tafelNummer: 3,
        nsPaar: 5,
        ewPaar: 2,
        borden: [1, 2, 3, 4],
      });
    });

    it('genereert voor een geselecteerd paarnummer het persoonlijke loopbriefje per ronde (tafel, richting, tegenstander en spellen)', () => {
      const schema = parseLoopschemaJson(GELDIG_JSON_LOOPSCHEMA);
      const briefjePaar1 = genereerPaarLoopbriefje(schema, 1);

      expect(briefjePaar1).toHaveLength(3);
      // Ronde 1: Tafel 1, OW tegen Paar 6, spellen 1-4
      expect(briefjePaar1[0]).toMatchObject({
        rondeNummer: 1,
        tafelNummer: 1,
        richting: 'OW',
        tegenstanderPaar: 6,
        borden: [1, 2, 3, 4],
      });
      // Ronde 2: Tafel 3, OW tegen Paar 3, spellen 1-4
      expect(briefjePaar1[1]).toMatchObject({
        rondeNummer: 2,
        tafelNummer: 3,
        richting: 'OW',
        tegenstanderPaar: 3,
        borden: [1, 2, 3, 4],
      });
      // Ronde 3: Tafel 2, NZ tegen Paar 5, spellen 1-4
      expect(briefjePaar1[2]).toMatchObject({
        rondeNummer: 3,
        tafelNummer: 2,
        richting: 'NZ',
        tegenstanderPaar: 5,
        borden: [1, 2, 3, 4],
      });
    });
  });

  describe('3. UI-koppeling in PbnModal en TournamentView', () => {
    it('herkent een loopschema in PbnModal en routeert het naar het Toernooischerm', () => {
      const onImporteerSpelState = vi.fn();
      const onImporteerLoopschema = vi.fn();

      const htmlModal = renderToStaticMarkup(
        <PbnModal
          isOpen={true}
          onClose={() => {}}
          initieleImportTekst={NBB_TABEL_LOOPSCHEMA}
          initieleBestandsnaam="club-blijn.txt"
          onImporteerSpelState={onImporteerSpelState}
          onImporteerLoopschema={onImporteerLoopschema}
        />
      );

      expect(htmlModal).toContain('data-testid="import-loopschema-info"');
      expect(htmlModal).toContain('data-testid="open-loopschema-toernooischerm-btn"');

      const route = routeerImportBestand(NBB_TABEL_LOOPSCHEMA, {
        bestandsnaam: 'club-blijn.txt',
        onImporteerSpelState,
        onImporteerLoopschema,
      });
      expect(route.actie).toBe('open-loopschema');
      expect(onImporteerLoopschema).toHaveBeenCalledTimes(1);
      expect(onImporteerLoopschema.mock.calls[0][0].aantalTafels).toBe(3);
    });

    it('toont een geïmporteerd loopschema én het persoonlijke paar-loopbriefje in TournamentView', () => {
      const schema = parseLoopschemaJson(GELDIG_JSON_LOOPSCHEMA);

      const htmlView = renderToStaticMarkup(
        <TournamentView
          initialSubTab="simulator"
          importedLoopschema={schema}
          initialSelectedPaar={1}
        />
      );

      expect(htmlView).toContain('Clubavond A-Lijn Howell');
      expect(htmlView).toContain('data-testid="loopschema-importer-paneel"');
      expect(htmlView).toContain('data-testid="paar-loopbriefje-sectie"');
      expect(htmlView).toContain('Loopbriefje voor Paar 1');
      expect(htmlView).toContain('tegen Paar 6');
      expect(htmlView).toContain('tegen Paar 3');
      expect(htmlView).toContain('tegen Paar 5');
    });
  });
});
