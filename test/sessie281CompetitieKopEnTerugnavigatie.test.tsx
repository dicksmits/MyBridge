import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { ClubCompetitieView } from '../src/ui/components/ClubCompetitieView';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { TopTerugBalk } from '../src/App';
import {
  duwOpNavigatieStapel,
  formatTerugLabelVoorSnapshot,
  haalVorigeNavigatieSnapshotOp,
  maakNavigatieSnapshot,
  popVanNavigatieStapel,
  type NavigatieSnapshot,
} from '../src/utils/navigationHistory';

describe('Sessie 281 — Rustigere competitiekop & desktop-terugnavigatie (NL/EN/FR)', () => {
  afterEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('Stap 1 — Rustigere kop van Clubcompetitie (zero-pill metadata & compact Beheer-menu)', () => {
    it.each([
      {
        taal: 'nl' as const,
        beheerLabel: 'Beheer',
        exportLabel: 'Exporteer Stand (.json)',
        importLabel: 'Importeer Stand',
        nieuwSeizoenLabel: 'Nieuw Seizoen instellen',
      },
      {
        taal: 'en' as const,
        beheerLabel: 'Manage',
        exportLabel: 'Export Standings (.json)',
        importLabel: 'Import Standings',
        nieuwSeizoenLabel: 'Configure New Season',
      },
      {
        taal: 'fr' as const,
        beheerLabel: 'Gestion',
        exportLabel: 'Exporter le classement (.json)',
        importLabel: 'Importer le classement',
        nieuwSeizoenLabel: 'Configurer une nouvelle saison',
      },
    ])(
      'groepeert secundaire beheeracties in een rustig Beheer-menu ($taal) en verwijdert drukke pill-badges uit de kop',
      ({ taal, beheerLabel, exportLabel, importLabel, nieuwSeizoenLabel }) => {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <ClubCompetitieView initialBordIndex={0} />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="clubcompetitie-header"');
        expect(html).toContain('data-testid="club-actieve-lijn-badge"');
        expect(html).toContain('data-testid="club-beheer-menu"');
        expect(html).toContain('data-testid="club-beheer-menu-btn"');
        expect(html).toContain('data-testid="club-beheer-menu-paneel"');
        expect(html).toContain(beheerLabel);
        expect(html).toContain(exportLabel);
        expect(html).toContain(importLabel);
        expect(html).toContain(nieuwSeizoenLabel);
        expect(html).toContain('tabular-nums');

        // Geen drukke gekleurde pill-doosjes meer in de donkere kop
        expect(html).not.toContain('bg-indigo-950/80');
        expect(html).not.toContain('bg-amber-500/20');
      }
    );
  });

  describe('Stap 2 — Voorspelbare desktop-terugnavigatie (stack, coalescing & contextuele labels)', () => {
    const snapHub = maakNavigatieSnapshot({
      actieveTab: 'spelen',
      speelModus: 'hub',
      analyseSubTab: 'kaartentafel',
      toernooiSubTab: 'training',
      bordActief: null,
    });
    const snapHistorisch = maakNavigatieSnapshot({
      actieveTab: 'spelen',
      speelModus: 'toernooi',
      analyseSubTab: 'kaartentafel',
      toernooiSubTab: 'training',
      bordActief: null,
    });
    const snapClub = maakNavigatieSnapshot({
      actieveTab: 'spelen',
      speelModus: 'toernooi',
      analyseSubTab: 'kaartentafel',
      toernooiSubTab: 'clubcompetitie',
      bordActief: null,
    });
    const snapClubzitting = maakNavigatieSnapshot({
      actieveTab: 'spelen',
      speelModus: 'toernooi',
      analyseSubTab: 'kaartentafel',
      toernooiSubTab: 'clubavond',
      bordActief: null,
    });
    const snapTafelClub = maakNavigatieSnapshot({
      actieveTab: 'spelen',
      speelModus: 'tafel',
      analyseSubTab: 'kaartentafel',
      toernooiSubTab: 'clubcompetitie',
      bordActief: 'club',
    });
    const snapAnalyseTafel = maakNavigatieSnapshot({
      actieveTab: 'analyse',
      speelModus: 'tafel',
      analyseSubTab: 'kaartentafel',
      toernooiSubTab: 'clubcompetitie',
      bordActief: 'club',
    });
    const snapAnalyseGeschiedenis = maakNavigatieSnapshot({
      actieveTab: 'analyse',
      speelModus: 'tafel',
      analyseSubTab: 'geschiedenis',
      toernooiSubTab: 'clubcompetitie',
      bordActief: 'club',
    });

    it('volgt Clubcompetitie -> Speeltafel -> Analyse en navigeert stap voor stap terug zonder zijwaartse subtab-lussen', () => {
      let stapel: NavigatieSnapshot[] = [snapHub];
      // Open Toernooi (standaard training) en schakel naar Clubcompetitie -> vervangt top i.p.v. dubbele toernooistap
      stapel = duwOpNavigatieStapel(stapel, snapHistorisch);
      stapel = duwOpNavigatieStapel(stapel, snapClub);
      expect(stapel).toHaveLength(2);
      expect(haalVorigeNavigatieSnapshotOp(stapel)).toEqual(snapHub);

      // Start bord aan Speeltafel -> vorige is Clubcompetitie
      stapel = duwOpNavigatieStapel(stapel, snapTafelClub);
      expect(stapel).toHaveLength(3);
      expect(haalVorigeNavigatieSnapshotOp(stapel)).toEqual(snapClub);

      // Ga naar Analyse en wissel intern naar Geschiedenis -> vorige blijft Speeltafel
      stapel = duwOpNavigatieStapel(stapel, snapAnalyseTafel);
      stapel = duwOpNavigatieStapel(stapel, snapAnalyseGeschiedenis);
      expect(stapel).toHaveLength(4);
      expect(haalVorigeNavigatieSnapshotOp(stapel)).toEqual(snapTafelClub);

      // Terug 1: Analyse -> Speeltafel
      const stap1 = popVanNavigatieStapel(stapel);
      expect(stap1.wasFallback).toBe(false);
      expect(stap1.doel).toEqual(snapTafelClub);

      // Terug 2: Speeltafel -> Clubcompetitie
      const stap2 = popVanNavigatieStapel(stap1.volgendeStapel);
      expect(stap2.wasFallback).toBe(false);
      expect(stap2.doel).toEqual(snapClub);

      // Terug 3: Clubcompetitie -> Startscherm
      const stap3 = popVanNavigatieStapel(stap2.volgendeStapel);
      expect(stap3.wasFallback).toBe(false);
      expect(stap3.doel).toEqual(snapHub);

      // Terug 4 (lege geschiedenis): veilige fallback naar Startscherm
      const stap4 = popVanNavigatieStapel(stap3.volgendeStapel);
      expect(stap4.wasFallback).toBe(true);
      expect(stap4.doel.actieveTab).toBe('spelen');
      expect(stap4.doel.speelModus).toBe('hub');
    });

    it('formatteert duidelijke contextuele teruglabels in NL, EN en FR', () => {
      expect(formatTerugLabelVoorSnapshot(snapClub, 'nl')).toBe('Terug naar Clubcompetitie');
      expect(formatTerugLabelVoorSnapshot(snapClub, 'en')).toBe('Back to Club Championship');
      expect(formatTerugLabelVoorSnapshot(snapClub, 'fr')).toBe('Retour au Championnat de Club');

      expect(formatTerugLabelVoorSnapshot(snapClubzitting, 'nl')).toBe('Terug naar Clubzitting');
      expect(formatTerugLabelVoorSnapshot(snapClubzitting, 'en')).toBe('Back to Club Session');
      expect(formatTerugLabelVoorSnapshot(snapClubzitting, 'fr')).toBe('Retour à la séance club');

      expect(formatTerugLabelVoorSnapshot(snapTafelClub, 'nl')).toBe('Terug naar Speeltafel');
      expect(formatTerugLabelVoorSnapshot(snapTafelClub, 'en')).toBe('Back to Play Table');
      expect(formatTerugLabelVoorSnapshot(snapTafelClub, 'fr')).toBe('Retour à la table de jeu');

      expect(formatTerugLabelVoorSnapshot(null, 'nl')).toBe('Terug naar Startscherm');
      expect(formatTerugLabelVoorSnapshot(null, 'en')).toBe('Back to Home');
      expect(formatTerugLabelVoorSnapshot(null, 'fr')).toBe("Retour à l'accueil");
    });

    it('toont een duidelijke contextuele terugknop in AnalyseAndComposerView en TopTerugBalk', () => {
      stelActieveTaalIn('nl');
      const analyseHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseAndComposerView
            actieveSubTab="kaartentafel"
            onTerug={() => {}}
            terugLabel="Terug naar Clubcompetitie"
          />
        </I18nProvider>
      );
      expect(analyseHtml).toContain('data-testid="analyse-terug-btn"');
      expect(analyseHtml).toContain('Terug naar Clubcompetitie');

      const topTerugMetContext = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TopTerugBalk
            modus="toernooi"
            onTerug={() => {}}
            terugLabel="Terug naar Analyse"
          />
        </I18nProvider>
      );
      expect(topTerugMetContext).toContain('Terug naar Analyse');
      expect(topTerugMetContext).not.toContain('Terug naar Startscherm');
    });
  });
});
