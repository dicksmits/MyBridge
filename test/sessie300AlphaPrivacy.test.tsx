import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { AlphaFeedbackModal } from '../src/ui/components/AlphaFeedbackModal';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { APP_VERSION } from '../src/config/version';

describe('Sessie 300 — Alpha-release voorbereiding: In-app Alpha & Privacy-toelichting (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. toont onder Over MyBridge & Credits een heldere Alpha & Privacy-sectie in NL, EN en FR', () => {
    const checks = [
      {
        taal: 'nl' as const,
        titel: 'Alpha &amp; Privacy',
        lokaalFragment: 'Spelgeschiedenis, voorkeuren, competities en eigen biedsystemen blijven uitsluitend lokaal op jouw apparaat',
        feedbackFragment: 'Alleen wanneer je zelf feedback verstuurt of kopieert, worden de PBN-deal, het spelverloop, het actieve biedsysteem, het versienummer en je eigen notitie',
        persoonsgegevensFragment: 'persoonsgegevens',
      },
      {
        taal: 'en' as const,
        titel: 'Alpha &amp; Privacy',
        lokaalFragment: 'Deal history, preferences, tournaments, and custom bidding systems remain stored exclusively locally on your device',
        feedbackFragment: 'Only when you explicitly send or copy feedback are the PBN deal, play record, active bidding system, version number, and your own note',
        persoonsgegevensFragment: 'personal data',
      },
      {
        taal: 'fr' as const,
        titel: 'Alpha &amp; Confidentialité',
        lokaalFragment: 'L&#x27;historique des donnes, vos préférences, vos compétitions et vos systèmes d&#x27;enchères restent stockés uniquement en local sur votre appareil',
        feedbackFragment: 'Uniquement lorsque vous choisissez d&#x27;envoyer ou de copier un retour, la donne PBN, le déroulement du jeu, le système d&#x27;enchères actif, le numéro de version et votre note',
        persoonsgegevensFragment: 'données personnelles',
      },
    ];

    for (const cfg of checks) {
      stelActieveTaalIn(cfg.taal);
      const html = renderToStaticMarkup(<App initieleTab="over" />);

      expect(html).toContain('data-testid="over-alpha-privacy-sectie"');
      expect(html).toContain(cfg.titel);
      expect(html).toContain(cfg.lokaalFragment);
      expect(html).toContain(cfg.feedbackFragment);
      expect(html).toContain(cfg.persoonsgegevensFragment);
    }
  });

  it('2. toont bij Alpha feedback een korte Alpha & Privacy-toelichting over expliciet versturen, lokale opslag en geen persoonsgegevens (NL / EN / FR)', () => {
    const checks = [
      {
        taal: 'nl' as const,
        titel: 'Alpha &amp; Privacy',
        fragment1: 'Alleen na jouw klik',
        fragment2: 'PBN-deal, het spelverloop, het actieve biedsysteem, het versienummer en je notitie',
        fragment3: 'blijven op je apparaat',
        fragment4: 'persoonsgegevens',
      },
      {
        taal: 'en' as const,
        titel: 'Alpha &amp; Privacy',
        fragment1: 'Only after your explicit action',
        fragment2: 'PBN deal, play record, active bidding system, version number, and your note',
        fragment3: 'remain local on your device',
        fragment4: 'personal data',
      },
      {
        taal: 'fr' as const,
        titel: 'Alpha &amp; Confidentialité',
        fragment1: 'Uniquement après votre action explicite',
        fragment2: 'la donne PBN, le déroulement du jeu, le système d&#x27;enchères actif, le numéro de version et votre note',
        fragment3: 'restent en local sur votre appareil',
        fragment4: 'données personnelles',
      },
    ];

    for (const cfg of checks) {
      stelActieveTaalIn(cfg.taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={cfg.taal}>
          <AlphaFeedbackModal
            isOpen={true}
            onClose={() => {}}
            contextOverride={{
              route: '#spelen',
              viewport: '1280×800',
              systeemNaam: 'Biedermeijer Groen',
              profiel: 'Speler',
              versie: APP_VERSION,
              taal: cfg.taal,
            }}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="alpha-feedback-privacy-notice"');
      expect(html).toContain(cfg.titel);
      expect(html).toContain(cfg.fragment1);
      expect(html).toContain(cfg.fragment2);
      expect(html).toContain(cfg.fragment3);
      expect(html).toContain(cfg.fragment4);
    }
  });
});
