import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { TournamentView } from '../src/ui/TournamentView';
import { SampleTournamentsList } from '../src/ui/components/SampleTournamentsList';
import { validateSampleTournamentsManifest } from '../src/engine/competition/sampleTournamentsLoader';

const manifestRaw = JSON.parse(
  fs.readFileSync(
    path.resolve(process.cwd(), 'public/data/tournaments/manifest.json'),
    'utf8'
  )
);
const manifest = validateSampleTournamentsManifest(manifestRaw);

describe('Sessie 301 — Voorbeeldtoernooien & Clubzittingen UI (NL / EN / FR)', () => {
  it('toont de rustige keuzelijst met duidelijke typebadges (Clubzitting / Toernooi) en gelokaliseerde titels in NL, EN en FR', () => {
    const htmlNl = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentView sampleManifestSets={manifest.sets} />
      </I18nProvider>
    );

    expect(htmlNl).toContain('data-testid="sample-tournaments-list"');
    expect(htmlNl).toContain('Voorbeeldtoernooien &amp; Clubzittingen');
    expect(htmlNl).toContain('Clubzitting — matchpunten');
    expect(htmlNl).toContain('Voorbeeld Viertallen (IMP)');
    expect(htmlNl).toContain('Roy René Simultané 31 - 2015.01.08 - 2252 paren (RRS)');
    expect(htmlNl).toContain('Clubzitting');
    expect(htmlNl).toContain('Toernooi');
    expect(htmlNl).toContain('Openen &amp; starten');
    expect(htmlNl).toContain('data-testid="sample-tournament-start-voorbeeld-paren-clubavond"');
    expect(htmlNl).toContain('data-testid="sample-tournament-start-150108R_1531-RRS"');

    expect(htmlNl).not.toContain('data-testid="toernooi-voorbeelden-voettekst"');
    expect(htmlNl).not.toContain('data-testid="btn-laad-voorbeeldtoernooi"');
    expect(htmlNl).not.toContain('data-testid="btn-laad-voorbeeld-viertallen"');
    expect(htmlNl).not.toContain('data-testid="btn-download-voorbeeld-paren"');
    expect(htmlNl).not.toContain('data-testid="btn-download-voorbeeld-viertallen"');

    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TournamentView sampleManifestSets={manifest.sets} />
      </I18nProvider>
    );

    expect(htmlEn).toContain('Sample Tournaments &amp; Club Sessions');
    expect(htmlEn).toContain('Club Session — Matchpoints');
    expect(htmlEn).toContain('Sample Teams (IMP)');
    expect(htmlEn).toContain('Club Session');
    expect(htmlEn).toContain('Tournament');
    expect(htmlEn).toContain('Open &amp; start');

    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TournamentView sampleManifestSets={manifest.sets} />
      </I18nProvider>
    );

    expect(htmlFr).toContain('Tournois d’exemple &amp; Séances de Club');
    expect(htmlFr).toContain('Séance de club — Matchpoints');
    expect(htmlFr).toContain('Exemple Par Quatre (IMP)');
    expect(htmlFr).toContain('Séance Club');
    expect(htmlFr).toContain('Tournoi');
    expect(htmlFr).toContain('Ouvrir &amp; démarrer');
  });

  it('toont ook de keuzelijst in de lege staat van Clubzitting Naspelen en een rustige melding als de manifestlijst leeg is', () => {
    const htmlClubTab = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentView initialSubTab="clubavond" sampleManifestSets={manifest.sets} />
      </I18nProvider>
    );

    expect(htmlClubTab).toContain('data-testid="clubavond-lege-staat"');
    expect(htmlClubTab).toContain('data-testid="sample-tournaments-list"');
    expect(htmlClubTab).toContain('Clubzitting — matchpunten');
    expect(htmlClubTab).not.toContain('data-testid="btn-laad-voorbeeld-clubavond"');

    const htmlLeeg = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <SampleTournamentsList entries={[]} onSelectEntry={() => {}} />
      </I18nProvider>
    );

    expect(htmlLeeg).toContain('data-testid="sample-tournaments-empty"');
    expect(htmlLeeg).toContain('Geen gebundelde voorbeeldsets beschikbaar.');
  });
});
