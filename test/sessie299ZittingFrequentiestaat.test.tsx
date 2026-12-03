import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  maakNieuwClubSeizoen,
  registreerClubSpelResultaat,
  slaClubCompetitieStateOp,
  maakDeterministischeRng,
  bepaalLaatstGespeeldBordIndex,
  bepaalInitieelClubBordIndex,
  sorteerClubTafelsOpPctNz,
  type ClubTafelUitslag,
} from '../src/engine/tournament/clubChampionship';
import { ClubCompetitieView } from '../src/ui/components/ClubCompetitieView';

const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, value: string) => {
    storageMap.set(key, String(value));
  },
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  clear: () => {
    storageMap.clear();
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  configurable: true,
  writable: true,
});

function maakTafel(partial: Partial<ClubTafelUitslag> & { tafelNummer: number }): ClubTafelUitslag {
  return {
    rondeNummer: partial.tafelNummer,
    serieLetter: 'A',
    nsPaarId: `ns-${partial.tafelNummer}`,
    ewPaarId: `ew-${partial.tafelNummer}`,
    nsPaarNummer: partial.tafelNummer,
    ewPaarNummer: partial.tafelNummer + 6,
    nsPaarNaam: `Paar ${partial.tafelNummer}`,
    ewPaarNaam: `Paar ${partial.tafelNummer + 6}`,
    nsSysteemId: 'nbb-biedermeijer-groen',
    ewSysteemId: 'nbb-biedermeijer-groen',
    nsSysteemKaart: 'Groen',
    ewSysteemKaart: 'Groen',
    isSpelerTafel: false,
    contract: '3SA',
    declarer: 'S',
    openingLead: '♠4',
    tricksMade: 9,
    scoreNs: 400,
    matchpointsNs: 5,
    matchpointsEw: 5,
    matchpointPctNs: 50,
    matchpointPctEw: 50,
    ...partial,
  };
}

function haalPctNzRijenUitFrequentiestaatHtml(html: string): number[] {
  const tbodyMatch = html.match(
    /data-testid="club-frequentiestaat-6-tafels"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/
  );
  if (!tbodyMatch) return [];
  const rows = tbodyMatch[1].match(/<tr[\s\S]*?<\/tr>/g) ?? [];
  return rows.map((row) => {
    const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, '').trim()
    );
    // Kolom 8 (0-indexed) is % NZ (voorlaatste kolom vóór % OW)
    const pctRaw = (tds[8] ?? '').replace('%', '').replace(',', '.');
    return Number.parseFloat(pctRaw);
  });
}

describe('Sessie 299 — Competitie-zittingscherm: frequentiestaat direct tonen & sorteren op % NZ', () => {
  beforeEach(() => {
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  it('1. bepaalLaatstGespeeldBordIndex & bepaalInitieelClubBordIndex kiezen na een gespeeld spel direct het gespeelde bord', () => {
    const rng = maakDeterministischeRng(29901);
    let state = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 8,
        promotieDegradatiePlekken: 3,
      },
      rng
    );

    expect(bepaalLaatstGespeeldBordIndex(state)).toBeNull();
    expect(bepaalInitieelClubBordIndex(state)).toBe(0);

    state = registreerClubSpelResultaat(state, {
      boardNumber: 1,
      contract: '4♥',
      declarer: 'S',
      openingLead: '♣A',
      tricksMade: 10,
      scoreNs: 420,
      timestamp: 1000,
    });

    expect(bepaalLaatstGespeeldBordIndex(state)).toBe(0);
    expect(bepaalInitieelClubBordIndex(state)).toBe(0);

    state = registreerClubSpelResultaat(state, {
      boardNumber: 2,
      contract: '3SA',
      declarer: 'N',
      openingLead: '♦5',
      tricksMade: 10,
      scoreNs: 430,
      timestamp: 2000,
    });

    expect(bepaalLaatstGespeeldBordIndex(state)).toBe(1);
    expect(bepaalInitieelClubBordIndex(state)).toBe(1);
    expect(bepaalInitieelClubBordIndex(state, { laatstGespeeldBordNummer: 1 })).toBe(0);
  });

  it('2. sorteerClubTafelsOpPctNz sorteert rijen op % NZ van hoog naar laag met scoreNs & eigen tafel als tie-breaker zonder input te muteren', () => {
    const invoer: ClubTafelUitslag[] = [
      maakTafel({ tafelNummer: 1, scoreNs: -100, matchpointPctNs: 10, matchpointPctEw: 90 }),
      maakTafel({ tafelNummer: 2, scoreNs: 430, matchpointPctNs: 90, matchpointPctEw: 10 }),
      maakTafel({ tafelNummer: 3, scoreNs: 400, matchpointPctNs: 50, matchpointPctEw: 50 }),
      maakTafel({
        tafelNummer: 4,
        scoreNs: 400,
        matchpointPctNs: 50,
        matchpointPctEw: 50,
        isSpelerTafel: true,
      }),
      maakTafel({ tafelNummer: 5, scoreNs: 620, matchpointPctNs: 100, matchpointPctEw: 0 }),
      maakTafel({ tafelNummer: 6, scoreNs: 140, matchpointPctNs: 30, matchpointPctEw: 70 }),
    ];
    const snapshot = invoer.map((t) => t.tafelNummer);

    const gesorteerd = sorteerClubTafelsOpPctNz(invoer);

    expect(invoer.map((t) => t.tafelNummer)).toEqual(snapshot);
    expect(gesorteerd.map((t) => t.tafelNummer)).toEqual([5, 2, 4, 3, 6, 1]);
    expect(gesorteerd.map((t) => t.matchpointPctNs)).toEqual([100, 90, 50, 50, 30, 10]);
  });

  it('3. ClubCompetitieView toont na het afronden van Bord 1 direct de frequentiestaat zonder terugklikken én biedt Speel volgend bord (Bord 2)', () => {
    const rng = maakDeterministischeRng(29903);
    let state = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 8,
        promotieDegradatiePlekken: 3,
      },
      rng
    );

    state = registreerClubSpelResultaat(state, {
      boardNumber: 1,
      contract: '4♠',
      declarer: 'S',
      openingLead: '♥K',
      tricksMade: 11,
      scoreNs: 450,
      timestamp: 5000,
    });
    slaClubCompetitieStateOp(state);

    // Zonder initialBordIndex (zoals bij terugkeer naar het zittingscherm na afronden van Bord 1)
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ClubCompetitieView clubState={state} />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="club-frequentiestaat-6-tafels"');
    expect(html).not.toContain('data-testid="club-frequentiestaat-afgeschermd"');
    expect(html).toContain('C-lijn · Bord 1');
    expect(html).toContain('data-testid="club-speel-volgend-bord-btn"');
    expect(html).toContain('Bord 2');
  });

  it('4. ClubCompetitieView rendert de rijen van de frequentiestaat gesorteerd op % NZ van hoog naar laag met herkenbare eigen rij (NL / EN / FR)', () => {
    const rng = maakDeterministischeRng(29904);
    let state = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 8,
        promotieDegradatiePlekken: 3,
      },
      rng
    );

    state = registreerClubSpelResultaat(state, {
      boardNumber: 1,
      contract: '3SA',
      declarer: 'S',
      openingLead: '♠7',
      tricksMade: 9,
      scoreNs: 400,
      timestamp: 6000,
    });

    for (const taal of ['nl', 'en', 'fr'] as const) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <ClubCompetitieView clubState={state} />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="club-frequentiestaat-6-tafels"');
      const percentages = haalPctNzRijenUitFrequentiestaatHtml(html);
      expect(percentages).toHaveLength(6);

      // Strikt aflopend gesorteerd op % NZ (hoog -> laag)
      for (let i = 0; i < percentages.length - 1; i++) {
        expect(percentages[i]).toBeGreaterThanOrEqual(percentages[i + 1]);
      }

      // Eigen rij duidelijk gemarkeerd
      expect(html).toContain('bg-emerald-50/80');
      expect(html).toContain('data-testid="club-speel-volgend-bord-btn"');
    }
  });
});
