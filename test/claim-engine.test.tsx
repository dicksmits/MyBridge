/**
 * Tests voor Sessie 88 — Claim-Logica & DDS-Adjudicatie aan de Kaartentafel (WBF Law 68-71)
 */

import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Deal } from '../src/types/cards';
import {
  evalueerClaim,
  detecteerRobotClaim,
  type ClaimVerzoek,
} from '../src/engine/bridge/claimEngine';

describe('Sessie 88 — Claim-Engine & DDS-Adjudicatie (WBF Law 68-71)', () => {
  // Test deal met 3 resterende slagen
  // Noord/Zuid bezitten Aas, Heer, Vrouw van Schoppen (onverslaanbaar top-tricks)
  const waterdichteDeal: Deal = {
    north: [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
    ],
    south: [
      { kleur: Kleur.Schoppen, rang: Rang.Boer },
      { kleur: Kleur.Schoppen, rang: Rang.Tien },
      { kleur: Kleur.Schoppen, rang: Rang.Negen },
    ],
    east: [
      { kleur: Kleur.Schoppen, rang: Rang.Acht },
      { kleur: Kleur.Schoppen, rang: Rang.Zeven },
      { kleur: Kleur.Schoppen, rang: Rang.Zes },
    ],
    west: [
      { kleur: Kleur.Schoppen, rang: Rang.Vijf },
      { kleur: Kleur.Schoppen, rang: Rang.Vier },
      { kleur: Kleur.Schoppen, rang: Rang.Drie },
    ],
  };

  describe('1) Law 68A & 70: Waterdichte claims worden goedgekeurd door de DDS-scheidsrechter', () => {
    it('a) keurt een claim van 3 slagen door Noord goed bij onverslaanbare tophonleurs', () => {
      const verzoek: ClaimVerzoek = {
        claimendeSpeler: 'north',
        geclaimdeSlagen: 3,
        reedsBehaaldeSlagen: { ns: 7, ew: 3 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: waterdichteDeal,
      };

      const resultaat = evalueerClaim(verzoek);

      expect(resultaat.isGoedgekeurd).toBe(true);
      expect(resultaat.geaccepteerdeSlagen).toBe(3);
      expect(resultaat.eindSlagenNs).toBe(10);
      expect(resultaat.eindSlagenEw).toBe(3);
      expect(resultaat.toelichting).toContain('Law 68A/70');
      expect(resultaat.toelichting).toContain('goedgekeurd');
    });

    it('b) keurt een concessie van 0 slagen goed conform Law 69 (Concession of Tricks)', () => {
      const verzoek: ClaimVerzoek = {
        claimendeSpeler: 'east',
        geclaimdeSlagen: 0,
        reedsBehaaldeSlagen: { ns: 7, ew: 3 },
        troef: Kleur.Schoppen,
        aanZet: 'east',
        resterendeHanden: waterdichteDeal,
      };

      const resultaat = evalueerClaim(verzoek);

      expect(resultaat.isGoedgekeurd).toBe(true);
      expect(resultaat.reden).toBe('concession_accepted');
      expect(resultaat.geaccepteerdeSlagen).toBe(0);
      expect(resultaat.eindSlagenNs).toBe(10);
      expect(resultaat.eindSlagenEw).toBe(3);
      expect(resultaat.toelichting).toContain('Law 69');
    });
  });

  describe('2) Law 70: Onzekere of onterechte claims worden afgewezen', () => {
    it('a) wijst een overdreven claim af wanneer DDS vaststelt dat de verdediging slagen kan incasseren', () => {
      // Oost/West bezitten Aas van Schoppen, Noord heeft slechts Heer/Vrouw
      const twijfelachtigeDeal: Deal = {
        north: [
          { kleur: Kleur.Schoppen, rang: Rang.Heer },
          { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
        ],
        south: [
          { kleur: Kleur.Schoppen, rang: Rang.Boer },
          { kleur: Kleur.Schoppen, rang: Rang.Tien },
        ],
        east: [
          { kleur: Kleur.Schoppen, rang: Rang.Aas },
          { kleur: Kleur.Schoppen, rang: Rang.Negen },
        ],
        west: [
          { kleur: Kleur.Schoppen, rang: Rang.Acht },
          { kleur: Kleur.Schoppen, rang: Rang.Zeven },
        ],
      };

      const verzoek: ClaimVerzoek = {
        claimendeSpeler: 'north',
        geclaimdeSlagen: 2, // Claimt alle 2 slagen, maar Oost heeft het Aas!
        reedsBehaaldeSlagen: { ns: 6, ew: 5 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: twijfelachtigeDeal,
      };

      const resultaat = evalueerClaim(verzoek);

      expect(resultaat.isGoedgekeurd).toBe(false);
      expect(resultaat.reden).toBe('insufficient_tricks');
      expect(resultaat.toelichting).toContain('Law 70');
      expect(resultaat.toelichting).toContain('afgewezen');
    });
  });

  describe('3) Robot Claims & Concessies', () => {
    it('a) detecteerRobotClaim genereert een automatische claim als de robot alle resterende slagen gegarandeerd wint', () => {
      const claim = detecteerRobotClaim({
        robotSpeler: 'north',
        reedsBehaaldeSlagen: { ns: 7, ew: 3 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: waterdichteDeal,
      });

      expect(claim).not.toBeNull();
      expect(claim?.claimendeSpeler).toBe('north');
      expect(claim?.geclaimdeSlagen).toBe(3);
    });

    it('b) detecteerRobotClaim geeft null als de resterende slagen onzeker zijn', () => {
      const twijfelachtigeDeal: Deal = {
        north: [
          { kleur: Kleur.Schoppen, rang: Rang.Heer },
          { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
        ],
        south: [
          { kleur: Kleur.Schoppen, rang: Rang.Boer },
          { kleur: Kleur.Schoppen, rang: Rang.Tien },
        ],
        east: [
          { kleur: Kleur.Schoppen, rang: Rang.Aas },
          { kleur: Kleur.Schoppen, rang: Rang.Negen },
        ],
        west: [
          { kleur: Kleur.Schoppen, rang: Rang.Acht },
          { kleur: Kleur.Schoppen, rang: Rang.Zeven },
        ],
      };

      const claim = detecteerRobotClaim({
        robotSpeler: 'north',
        reedsBehaaldeSlagen: { ns: 6, ew: 5 },
        troef: Kleur.Schoppen,
        aanZet: 'north',
        resterendeHanden: twijfelachtigeDeal,
      });

      expect(claim).toBeNull();
    });
  });

  describe('4) UI Integratie: ClaimModal & Claim-knop op PlayTable', () => {
    it('a) ClaimModal toont automatische controle en de knop Claim indienen', async () => {
      const { renderToStaticMarkup } = await import('react-dom/server');
      const { ClaimModal } = await import('../src/ui/components/ClaimModal');

      const html = renderToStaticMarkup(
        <ClaimModal
          isOpen={true}
          onClose={() => {}}
          resterendeSlagenAantal={4}
          onSubmitClaim={() => {}}
        />
      );

      expect(html).toContain('Automatische controle');
      expect(html).toContain('Slagen claimen');
      expect(html).toContain('Claim indienen');
      expect(html).toContain('data-testid="dien-claim-in-btn"');
    });

    it('b) PlayTable toont de Claim knop in de actiebalk tijdens afspel', async () => {
      const { renderToStaticMarkup } = await import('react-dom/server');
      const { PlayTable } = await import('../src/ui/components/PlayTable');

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[{ kleur: Kleur.Schoppen, rang: Rang.Aas }]}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          slagenStand={{ nz: 6, ow: 3 }}
          onClaimClick={() => {}}
        />
      );

      expect(html).toContain('data-testid="claim-btn"');
      expect(html).toContain('Claim');
    });
  });
});
