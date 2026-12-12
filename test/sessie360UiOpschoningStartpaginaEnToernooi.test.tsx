import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { StartHub } from '../src/ui/components/StartHub';
import { TournamentView } from '../src/ui/TournamentView';
import { validateSampleTournamentsManifest } from '../src/engine/competition/sampleTournamentsLoader';
import { VOORBEELD_TOERNOOIEN } from '../src/data/examplesRegistry';

describe('Sessie 360 — UI-opschoning: Startpagina, import & "Clubzitting — matchpunten"', () => {
  describe('1. Startpagina: Importeer spel/spellen & Spellen maken & bewerken zonder dubbele Biedanalyse', () => {
    it('toont op Kaart 1 "Importeer spel / spellen" en op Kaart 3 "Spellen maken & bewerken" en geen dubbele Biedanalyse-knop', () => {
      stelActieveTaalIn('nl');
      const onImport = vi.fn();
      const onWorkshop = vi.fn();

      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <StartHub
            onStartVrijSpel={() => {}}
            onImporteerSpel={onImport}
            onOpenToernooien={() => {}}
            onOpenGeschiedenis={() => {}}
            onOpenHandwerkplaats={onWorkshop}
            aantalGeschiedenisSpellen={12}
            heeftLopendSpel={true}
          />
        </I18nProvider>
      );

      // Kaart 1 bevat zowel Start Vrij Spel als Importeer spel / spellen
      expect(htmlNl).toContain('data-testid="start-hub-vrij-spel-btn"');
      expect(htmlNl).toContain('data-testid="start-hub-importeer-btn"');
      expect(htmlNl).toContain('Importeer spel / spellen');

      // Kaart 3 bevat Hervat Spel, Geschiedenis en Spellen maken & bewerken
      expect(htmlNl).toContain('data-testid="start-hub-hervat-spel-btn"');
      expect(htmlNl).toContain('data-testid="start-hub-geschiedenis-btn"');
      expect(htmlNl).toContain('data-testid="start-hub-handwerkplaats-btn"');
      expect(htmlNl).toContain('Spellen maken &amp; bewerken');

      // Geen dubbele Biedanalyse-knop op de startpagina
      expect(htmlNl).not.toContain('Biedanalyse');
      expect(htmlNl).not.toContain('data-testid="start-hub-verder-btn"');
    });

    it('ondersteunt meertalige labels voor de nieuwe startpagina-acties (EN en FR)', () => {
      stelActieveTaalIn('en');
      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <StartHub
            onStartVrijSpel={() => {}}
            onImporteerSpel={() => {}}
            onOpenToernooien={() => {}}
            onOpenGeschiedenis={() => {}}
            onOpenHandwerkplaats={() => {}}
            aantalGeschiedenisSpellen={5}
            heeftLopendSpel={true}
          />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Import deal / deals');
      expect(htmlEn).toContain('Create &amp; edit deals');
      expect(htmlEn).not.toContain('Bidding Analysis');

      stelActieveTaalIn('fr');
      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <StartHub
            onStartVrijSpel={() => {}}
            onImporteerSpel={() => {}}
            onOpenToernooien={() => {}}
            onOpenGeschiedenis={() => {}}
            onOpenHandwerkplaats={() => {}}
            aantalGeschiedenisSpellen={5}
            heeftLopendSpel={true}
          />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Importer donne / donnes');
      expect(htmlFr).toContain('Créer &amp; modifier des donnes');
      expect(htmlFr).not.toContain('Analyse enchères');
    });
  });

  describe('2. Toernooi-naamgeving: "Clubzitting — matchpunten" in manifest, PBN en UI', () => {
    it('bevat "Clubzitting — matchpunten" in manifest.json en geen oude benamingen', () => {
      const manifestPath = path.resolve(process.cwd(), 'public/data/tournaments/manifest.json');
      const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const manifest = validateSampleTournamentsManifest(raw);

      const clubSet = manifest.sets.find((s) => s.id === 'voorbeeld-paren-clubavond');
      expect(clubSet).toBeDefined();
      const titleObj = clubSet!.title as { nl?: string; en?: string; fr?: string };
      expect(titleObj.nl).toBe('Clubzitting — matchpunten');
      expect(titleObj.en).toBe('Club Session — Matchpoints');
      expect(titleObj.fr).toBe('Séance de club — Matchpoints');

      const descObj = clubSet!.description as { nl?: string; en?: string; fr?: string };
      expect(descObj.nl).toBe('Voorbeeldzitting op matchpunten met frequentiestaten.');

      // De ruwe manifest-tekst mag de oude termen niet meer bevatten
      const rawText = fs.readFileSync(manifestPath, 'utf8');
      expect(rawText).not.toContain('Voorbeeld Paren Clubavond');
      expect(rawText).not.toContain('Paren Clubavond');
      expect(rawText).not.toContain('Voorbeeldzitting paren (clubavond)');
    });

    it('bevat [Event "Clubzitting — matchpunten"] in zowel public als examples PBN', () => {
      const pubPbn = fs.readFileSync(
        path.resolve(process.cwd(), 'public/data/tournaments/voorbeeld-paren-clubavond.pbn'),
        'utf8'
      );
      expect(pubPbn).toContain('[Event "Clubzitting — matchpunten"]');
      expect(pubPbn).not.toContain('Clubavond Paren');

      const exPbn = fs.readFileSync(
        path.resolve(process.cwd(), 'examples/tournaments/voorbeeld-paren-clubavond.pbn'),
        'utf8'
      );
      expect(exPbn).toContain('[Event "Clubzitting — matchpunten"]');
      expect(exPbn).not.toContain('Clubavond Paren');
    });

    it('toont in TournamentView de nieuwe benaming in NL, EN en FR', () => {
      const manifestPath = path.resolve(process.cwd(), 'public/data/tournaments/manifest.json');
      const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const manifest = validateSampleTournamentsManifest(raw);

      stelActieveTaalIn('nl');
      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView sampleManifestSets={manifest.sets} />
        </I18nProvider>
      );
      expect(htmlNl).toContain('Clubzitting — matchpunten');
      expect(htmlNl).not.toContain('Voorbeeld Paren Clubavond');

      stelActieveTaalIn('en');
      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <TournamentView sampleManifestSets={manifest.sets} />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Club Session — Matchpoints');
      expect(htmlEn).not.toContain('Sample Pairs Club Evening');

      stelActieveTaalIn('fr');
      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <TournamentView sampleManifestSets={manifest.sets} />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Séance de club — Matchpoints');
      expect(htmlFr).not.toContain('Exemple Paire Soirée de Club');
    });

    it('werkt VOORBEELD_TOERNOOIEN in examplesRegistry bij naar "Clubzitting — matchpunten"', () => {
      const paren = VOORBEELD_TOERNOOIEN.find((t) => t.id === 'voorbeeld-paren-clubavond');
      expect(paren).toBeDefined();
      expect(paren!.naam).toBe('Clubzitting — matchpunten');
      expect(paren!.beschrijving).toBe('Voorbeeldzitting op matchpunten met frequentiestaten.');
    });
  });
});
