import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { parsePBN, voegNotitieToeAlsPbnCommentaar } from '../src/engine/pbn';
import {
  createHandHistoryRecordFromCompletedGame,
  exportHandHistoryRecordNaarPbnMetNotitie,
  bepaalAlphaFeedbackActieVoorRecord,
  type HandHistoryRecord,
} from '../src/utils/handHistory';
import { HandHistoryView } from '../src/ui/components/HandHistoryView';
import {
  AlphaFeedbackModal,
  ALPHA_FEEDBACK_EMAIL,
  bouwAlphaFeedbackMailtoUrl,
  verzamelAlphaFeedbackContext,
} from '../src/ui/components/AlphaFeedbackModal';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur as CardsKleur, Rang } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

function maakStandaardSpel(id = 's298-spel-1'): CompletedGame {
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  return {
    id,
    timestamp: Date.UTC(2026, 11, 3, 14, 0, 0),
    boardNumber: 7,
    contract: {
      bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
      level: 4,
      suit: 'hearts',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '4♥ door Zuid',
    leider: 'Zuid',
    tricksMade: 10,
    score: 420,
    vulnerability: 'None',
    isRondgepast: false,
    gever: 'Zuid',
    modus: 'Vrij spel',
    deal: {
      north: rangen.map((rang) => ({ kleur: CardsKleur.Schoppen, rang })),
      east: rangen.map((rang) => ({ kleur: CardsKleur.Harten, rang })),
      south: rangen.map((rang) => ({ kleur: CardsKleur.Ruiten, rang })),
      west: rangen.map((rang) => ({ kleur: CardsKleur.Klaveren, rang })),
    },
    biedverloop: [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen: [
      {
        slagNummer: 1,
        uitkomst: 'West',
        leadKleur: CardsKleur.Klaveren,
        troefKleur: CardsKleur.Harten,
        kaarten: [
          { speler: 'West', kaart: { kleur: CardsKleur.Klaveren, rang: Rang.Aas } },
          { speler: 'Noord', kaart: { kleur: CardsKleur.Schoppen, rang: Rang.Twee } },
          { speler: 'Oost', kaart: { kleur: CardsKleur.Harten, rang: Rang.Twee } },
          { speler: 'Zuid', kaart: { kleur: CardsKleur.Ruiten, rang: Rang.Twee } },
        ],
        winnaar: 'Oost',
      },
    ],
  };
}

describe('Sessie 298 — Spelgeschiedenis: keuzeknop Debug-Rapport / Alpha feedback met PBN-notitie', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('voegNotitieToeAlsPbnCommentaar voegt een veilige PBN-commentaarregel { ... } toe en ontsnapt accolades', () => {
    const basisRecord = createHandHistoryRecordFromCompletedGame(maakStandaardSpel());
    const ruwePbn = exportHandHistoryRecordNaarPbnMetNotitie(
      { ...basisRecord, notitie: undefined }
    );
    expect(ruwePbn).not.toContain('{');

    const metNotitie = voegNotitieToeAlsPbnCommentaar(
      ruwePbn,
      'Robot speelt {verkeerde} kaart\nop slag 2'
    );
    expect(metNotitie).toContain('{ Robot speelt (verkeerde) kaart op slag 2 }');

    const deals = parsePBN(metNotitie);
    expect(deals).toHaveLength(1);
    expect(deals[0].comment).toContain('Robot speelt (verkeerde) kaart op slag 2');
  });

  it('exportHandHistoryRecordNaarPbnMetNotitie neemt record.notitie op als geldig PBN-commentaar', () => {
    const record: HandHistoryRecord = {
      ...createHandHistoryRecordFromCompletedGame(maakStandaardSpel()),
      notitie: 'Vreemd volgbod van Oost in kwetsbare positie',
    };

    const pbn = exportHandHistoryRecordNaarPbnMetNotitie(record);
    expect(pbn).toContain('[Deal "');
    expect(pbn).toContain('{ Vreemd volgbod van Oost in kwetsbare positie }');

    const deals = parsePBN(pbn);
    expect(deals).toHaveLength(1);
    expect(deals[0].comment).toContain('Vreemd volgbod van Oost in kwetsbare positie');
  });

  it('bepaalAlphaFeedbackActieVoorRecord blokkeert verzending zonder notitie en slaagt met notitie + PBN', () => {
    const zonderNotitie: HandHistoryRecord = {
      ...createHandHistoryRecordFromCompletedGame(maakStandaardSpel('s298-leeg')),
      notitie: '   ',
    };

    const geblokkeerd = bepaalAlphaFeedbackActieVoorRecord(zonderNotitie);
    expect(geblokkeerd.toegestaan).toBe(false);
    if (!geblokkeerd.toegestaan) {
      expect(geblokkeerd.reden).toBe('notitie_vereist');
    }

    const metNotitie: HandHistoryRecord = {
      ...zonderNotitie,
      id: 's298-gevuld',
      notitie: 'Na ♣A kiest Zuid ten onrechte voor ruiten',
    };
    const toegestaan = bepaalAlphaFeedbackActieVoorRecord(metNotitie, { taal: 'nl' });
    expect(toegestaan.toegestaan).toBe(true);
    if (toegestaan.toegestaan) {
      expect(toegestaan.categorie).toBe('bidding_play');
      expect(toegestaan.notitie).toBe('Na ♣A kiest Zuid ten onrechte voor ruiten');
      expect(toegestaan.pbn).toContain('{ Na ♣A kiest Zuid ten onrechte voor ruiten }');
      expect(toegestaan.omschrijving).toContain('{ Na ♣A kiest Zuid ten onrechte voor ruiten }');

      const mailto = bouwAlphaFeedbackMailtoUrl({
        categorieLabel: nlVertalingen.alphaFeedback.categorieBiedmotor,
        omschrijving: toegestaan.omschrijving,
        context: verzamelAlphaFeedbackContext({ taal: 'nl' }),
        taal: 'nl',
      });
      expect(mailto.startsWith(`mailto:${ALPHA_FEEDBACK_EMAIL}?`)).toBe(true);
      expect(decodeURIComponent(mailto)).toContain(
        '{ Na ♣A kiest Zuid ten onrechte voor ruiten }'
      );
    }
  });

  it('HandHistoryView toont keuzeknop (Kopieer Debug-Rapport + Verstuur via Alpha feedback) zonder layout-shift', () => {
    const rec: HandHistoryRecord = {
      ...createHandHistoryRecordFromCompletedGame(maakStandaardSpel('s298-ui')),
      notitie: 'Controleer bieden',
      gemarkeerdVoorDebug: true,
    };

    const html = renderToStaticMarkup(
      <HandHistoryView
        recordsOverride={[rec]}
        initieelOpenKeuzeMenuId="s298-ui"
        onOpenInAnalysetafel={() => {}}
        onOpenInHandwerkplaats={() => {}}
      />
    );

    expect(html).toContain('data-testid="history-copy-debug-s298-ui"');
    expect(html).toContain('data-testid="history-debug-keuze-toggle-s298-ui"');
    expect(html).toContain('data-testid="history-debug-keuze-menu-s298-ui"');
    expect(html).toContain('data-testid="history-menu-copy-debug-s298-ui"');
    expect(html).toContain('data-testid="history-menu-alpha-feedback-s298-ui"');
    expect(html).toContain(nlVertalingen.spelgeschiedenis.kopieerDebugRapport);
    expect(html).toContain(nlVertalingen.spelgeschiedenis.verstuurViaAlphaFeedback);
  });

  it('HandHistoryView stuurt zonder notitie door naar de inline notitie-invoer en blokkeert directe Alpha feedback', () => {
    const recZonderNotitie: HandHistoryRecord = {
      ...createHandHistoryRecordFromCompletedGame(maakStandaardSpel('s298-geen-notitie')),
      notitie: undefined,
    };

    const html = renderToStaticMarkup(
      <HandHistoryView
        recordsOverride={[recZonderNotitie]}
        initieelNotitieVereistVoorAlphaId="s298-geen-notitie"
        onOpenInAnalysetafel={() => {}}
        onOpenInHandwerkplaats={() => {}}
      />
    );

    expect(html).toContain('data-testid="history-note-input-s298-geen-notitie"');
    expect(html).toContain('data-testid="history-note-alpha-required-s298-geen-notitie"');
    expect(html).toContain('data-testid="history-note-save-and-feedback-s298-geen-notitie"');
    expect(html).toContain(nlVertalingen.spelgeschiedenis.alphaFeedbackNotitieVereist);
    expect(html).not.toContain('data-testid="alpha-feedback-modal"');
  });

  it('HandHistoryView opent AlphaFeedbackModal vooringevuld met PBN + { notitie } voor een spel met notitie', () => {
    const recMetNotitie: HandHistoryRecord = {
      ...createHandHistoryRecordFromCompletedGame(maakStandaardSpel('s298-met-notitie')),
      notitie: 'Oost had 4♥ moeten dubbelen',
    };

    const html = renderToStaticMarkup(
      <HandHistoryView
        recordsOverride={[recMetNotitie]}
        initieelAlphaFeedbackRecordId="s298-met-notitie"
        onOpenInAnalysetafel={() => {}}
        onOpenInHandwerkplaats={() => {}}
      />
    );

    expect(html).toContain('data-testid="alpha-feedback-modal"');
    expect(html).toContain('{ Oost had 4♥ moeten dubbelen }');
    expect(html).toContain('[Deal &quot;');

    const modalHtml = renderToStaticMarkup(
      <AlphaFeedbackModal
        isOpen={true}
        onClose={() => {}}
        initieleCategorie="bidding_play"
        initieleOmschrijving={exportHandHistoryRecordNaarPbnMetNotitie(recMetNotitie)}
        contextOverride={{
          route: '#geschiedenis',
          viewport: '1280×800',
          systeemNaam: 'NBB Biedermeijer Groen',
          profiel: 'Speler',
          versie: 'Alpha 0.298',
          taal: 'nl',
        }}
      />
    );
    expect(modalHtml).toContain('value="bidding_play" selected=""');
    expect(modalHtml).toContain('{ Oost had 4♥ moeten dubbelen }');
  });

  it('alle nieuwe UI-teksten voor Debug-Rapport/Alpha-feedback keuzeknop zijn vertaald in NL, EN en FR (B16)', () => {
    const sleutels = [
      'debugKeuzeMenuLabel',
      'verstuurViaAlphaFeedback',
      'alphaFeedbackNotitieVereist',
      'opslaanEnVerstuurAlphaFeedback',
      'alphaFeedbackVoorbereid',
    ] as const;

    for (const k of sleutels) {
      expect(nlVertalingen.spelgeschiedenis[k].trim().length).toBeGreaterThan(0);
      expect(enVertalingen.spelgeschiedenis?.[k]?.trim().length ?? 0).toBeGreaterThan(0);
      expect(frVertalingen.spelgeschiedenis?.[k]?.trim().length ?? 0).toBeGreaterThan(0);
    }
  });
});
