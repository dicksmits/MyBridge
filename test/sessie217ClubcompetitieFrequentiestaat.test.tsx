import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  maakNieuwClubSeizoen,
  slaClubCompetitieStateOp,
  registreerClubSpelResultaat,
  maakDeterministischeRng,
  type LijnLetter,
} from '../src/engine/tournament/clubChampionship';
import { ClubCompetitieView } from '../src/ui/components/ClubCompetitieView';
import { Kleur, Rang, type Deal, type Kaart } from '../src/types/cards';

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

function berekenHcpVoorHand(cards: Kaart[]): number {
  let hcp = 0;
  for (const c of cards) {
    if (c.rang === Rang.Aas) hcp += 4;
    else if (c.rang === Rang.Heer) hcp += 3;
    else if (c.rang === Rang.Vrouw) hcp += 2;
    else if (c.rang === Rang.Boer) hcp += 1;
  }
  return hcp;
}

function berekenLijnHcp(deal: Deal, partij: 'NS' | 'EW'): number {
  if (partij === 'NS') {
    return berekenHcpVoorHand(deal.north) + berekenHcpVoorHand(deal.south);
  }
  return berekenHcpVoorHand(deal.east) + berekenHcpVoorHand(deal.west);
}

function berekenLijnKleurLengte(deal: Deal, partij: 'NS' | 'EW', kleur: Kleur): { totaal: number; maxHand: number } {
  const h1 = (partij === 'NS' ? deal.north : deal.east).filter((c) => c.kleur === kleur).length;
  const h2 = (partij === 'NS' ? deal.south : deal.west).filter((c) => c.kleur === kleur).length;
  return { totaal: h1 + h2, maxHand: Math.max(h1, h2) };
}

function parseKleurSymbool(symbool: string): Kleur | null {
  if (symbool === '♠' || symbool === 'S') return Kleur.Schoppen;
  if (symbool === '♥' || symbool === 'H') return Kleur.Harten;
  if (symbool === '♦' || symbool === 'D') return Kleur.Ruiten;
  if (symbool === '♣' || symbool === 'C') return Kleur.Klaveren;
  return null;
}

describe('Sessie 217 — Clubcompetitie Frequentiestaat: Bridge-realistische Contracten, Tafelnummers T1-T6 & Uniforme Contractkolom', () => {
  beforeEach(() => {
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  it('1. Veldgenerator kiest uitsluitend bridge-realistische contracten (minimaal 7+ troeven voor kleurcontracten, geen 3-3 fits, en 4SA/5SA alleen bij 29+ HCP)', () => {
    const rng = maakDeterministischeRng(21701);
    const seizoen = maakNieuwClubSeizoen(
      {
        aantalLijnen: 5,
        zittingenPerRonde: 3,
        spellenPerZitting: 24,
        promotieDegradatiePlekken: 3,
      },
      rng
    );

    const lijnen: LijnLetter[] = ['A', 'B', 'C', 'D', 'E'];
    let aantalGecontroleerdeTafels = 0;

    for (const bord of seizoen.huidigeZitting.borden) {
      for (const lijn of lijnen) {
        const tafels = bord.tafelResultatenPerLijn[lijn] ?? [];
        for (const tafel of tafels) {
          if (tafel.isSpelerTafel && tafel.scoreNs === null) continue;
          aantalGecontroleerdeTafels++;
          if (!tafel.contract || tafel.contract === 'Pas') continue;

          const match = tafel.contract.match(/^([1-7])(SA|NT|♠|♥|♦|♣|S|H|D|C)(X{0,2})$/);
          expect(match, `Contract "${tafel.contract}" moet een compact contracttoken zijn`).not.toBeNull();
          if (!match) continue;

          const level = Number(match[1]);
          const denom = match[2];
          const partij: 'NS' | 'EW' = tafel.declarer === 'N' || tafel.declarer === 'S' ? 'NS' : 'EW';
          const lijnHcp = berekenLijnHcp(bord.deal, partij);
          const troefSuit = parseKleurSymbool(denom);

          if (troefSuit) {
            const { totaal, maxHand } = berekenLijnKleurLengte(bord.deal, partij, troefSuit);
            // Eis 1a: minimaal 7 troeven in de spelende lijn (nooit een 6-kaart fit zoals 3-3 of korter)
            expect(
              totaal,
              `Spel ${bord.boardNumber} (${lijn} T${tafel.tafelNummer}): kleurcontract ${tafel.contract} door ${tafel.declarer} (${partij}) heeft slechts ${totaal} troeven (< 7)`
            ).toBeGreaterThanOrEqual(7);

            // Eis 1b: een 7-kaart fit (4-3 of 5-2) alleen voor deelscores op 1- of 2-niveau (tenzij 6+-kaart in één hand)
            if (totaal === 7 && maxHand < 6) {
              expect(
                level,
                `Spel ${bord.boardNumber} (${lijn} T${tafel.tafelNummer}): 7-kaart fit (${tafel.contract}) zonder 6-kaart kleur mag hoogstens op 2-niveau gespeeld worden`
              ).toBeLessThanOrEqual(2);
            }
          } else {
            // Sans Atout (SA / NT)
            // Eis 1c: 4SA en 5SA uitsluitend bij 29+ HCP
            if (level === 4 || level === 5) {
              expect(
                lijnHcp,
                `Spel ${bord.boardNumber} (${lijn} T${tafel.tafelNummer}): ${tafel.contract} door ${tafel.declarer} (${partij}) vereist 29+ HCP maar lijn heeft ${lijnHcp} HCP`
              ).toBeGreaterThanOrEqual(29);
            }
            // Eis 1d: 3SA vereist voldoende gezamenlijke kracht (minstens 23 HCP, of 20+ HCP met een lange 6+ kleur)
            if (level === 3) {
              const langsteKleur = Math.max(
                berekenLijnKleurLengte(bord.deal, partij, Kleur.Schoppen).maxHand,
                berekenLijnKleurLengte(bord.deal, partij, Kleur.Harten).maxHand,
                berekenLijnKleurLengte(bord.deal, partij, Kleur.Ruiten).maxHand,
                berekenLijnKleurLengte(bord.deal, partij, Kleur.Klaveren).maxHand
              );
              const toegestaan3Sa = lijnHcp >= 23 || (lijnHcp >= 20 && langsteKleur >= 6);
              expect(
                toegestaan3Sa,
                `Spel ${bord.boardNumber} (${lijn} T${tafel.tafelNummer}): 3SA door ${tafel.declarer} (${partij}) met slechts ${lijnHcp} HCP en maxHand=${langsteKleur}`
              ).toBe(true);
            }
          }
        }
      }
    }

    expect(aantalGecontroleerdeTafels).toBeGreaterThanOrEqual(600);
  });

  it('2. Frequentiestaat nummert de 6 tafels van elk spel uniek als T1 t/m T6', () => {
    const rng = maakDeterministischeRng(21702);
    const seizoen = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 24,
        promotieDegradatiePlekken: 3,
      },
      rng
    );

    for (const bord of seizoen.huidigeZitting.borden) {
      for (const lijn of ['A', 'B', 'C'] as LijnLetter[]) {
        const tafelNummers = bord.tafelResultatenPerLijn[lijn].map((t) => t.tafelNummer);
        expect(tafelNummers).toEqual([1, 2, 3, 4, 5, 6]);
      }
    }
  });

  it('3. Kolom Contract toont voor speler en fictieve tafels hetzelfde compacte formaat zonder "door Oost" (NL / EN / FR)', () => {
    const rng = maakDeterministischeRng(21703);
    let seizoen = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 12,
        promotieDegradatiePlekken: 3,
      },
      rng
    );

    // Simuleer dat GameTable veilingStatus.contractString ("3♥ door Oost") doorgeeft
    seizoen = registreerClubSpelResultaat(seizoen, {
      boardNumber: 1,
      contract: '3♥ door Oost',
      declarer: 'E',
      openingLead: '♠4',
      tricksMade: 9,
      scoreNs: -140,
    });
    slaClubCompetitieStateOp(seizoen);

    const bord1 = seizoen.huidigeZitting.borden[0];
    expect(bord1.spelerResultaat?.contract).toBe('3♥');
    const spelerTafel = bord1.tafelResultatenPerLijn.C.find((t) => t.isSpelerTafel);
    expect(spelerTafel?.contract).toBe('3♥');

    // Controleer weergave in ClubCompetitieView voor NL, EN en FR
    for (const taal of ['nl', 'en', 'fr'] as const) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <ClubCompetitieView initialBordIndex={0} />
        </I18nProvider>
      );

      // Unieke tafelnummers T1 t/m T6 moeten zichtbaar zijn
      expect(html).toContain('>T1<');
      expect(html).toContain('>T2<');
      expect(html).toContain('>T3<');
      expect(html).toContain('>T4<');
      expect(html).toContain('>T5<');
      expect(html).toContain('>T6<');

      // Geen dubbele leider-tekst ("door Oost", "by East", "par Est") in de contractkolom of resultaatregel
      expect(html).not.toContain('door Oost');
      expect(html).not.toContain('door Noord');
      expect(html).not.toContain('door Zuid');
      expect(html).not.toContain('door West');
    }
  });
});
