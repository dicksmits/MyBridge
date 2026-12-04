import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { Kleur, Rang } from '../src/types/cards';
import { getCardAssetPath } from '../src/utils/cardAssets';
import type { KaartSetOptie, TaalOptie } from '../src/utils/playerPreferences';

const ALLE_SETS: KaartSetOptie[] = [
  'set1-2color',
  'set2-4color',
  'set3-2color',
  'set4-4color',
];
const ALLE_TALEN: TaalOptie[] = ['nl', 'en', 'fr', 'de'];
const ALLE_KLEUREN: Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];
const ALLE_RANGEN: Rang[] = [
  Rang.Twee,
  Rang.Drie,
  Rang.Vier,
  Rang.Vijf,
  Rang.Zes,
  Rang.Zeven,
  Rang.Acht,
  Rang.Negen,
  Rang.Tien,
  Rang.Boer,
  Rang.Vrouw,
  Rang.Heer,
  Rang.Aas,
];

describe('Sessie 256 — Uniforme Kaartbestandsnamen voor alle 4 Kaartsets', () => {
  it('genereert het uniforme {Kleur}_{Rang}.svg-pad voor set3-2color en set4-4color in NL, EN, FR en DE', () => {
    expect(
      getCardAssetPath({ kleur: Kleur.Schoppen, rang: Rang.Aas }, 'set3-2color', 'nl')
    ).toBe('./cards/set3-2color/nl/S_A.svg');
    expect(
      getCardAssetPath({ kleur: Kleur.Harten, rang: Rang.Heer }, 'set3-2color', 'nl')
    ).toBe('./cards/set3-2color/nl/H_H.svg');
    expect(
      getCardAssetPath({ kleur: Kleur.Ruiten, rang: Rang.Vrouw }, 'set4-4color', 'en')
    ).toBe('./cards/set4-4color/en/D_Q.svg');
    expect(
      getCardAssetPath({ kleur: Kleur.Klaveren, rang: Rang.Boer }, 'set4-4color', 'de')
    ).toBe('./cards/set4-4color/de/C_B.svg');
    expect(
      getCardAssetPath({ kleur: Kleur.Harten, rang: Rang.Heer }, 'set4-4color', 'fr')
    ).toBe('./cards/set4-4color/fr/H_R.svg');
  });

  it('verwijst voor elke combinatie van kaartset (4x), taal (4x) en kaart (52x) naar een bestaand, niet-leeg SVG-bestand in public/', () => {
    const ontbrekend: string[] = [];
    const leeg: string[] = [];

    for (const kaartSet of ALLE_SETS) {
      for (const taal of ALLE_TALEN) {
        for (const kleur of ALLE_KLEUREN) {
          for (const rang of ALLE_RANGEN) {
            const relPad = getCardAssetPath({ kleur, rang }, kaartSet, taal);
            const absPad = path.resolve(process.cwd(), 'public', relPad.replace(/^\.?\//, ''));
            if (!fs.existsSync(absPad)) {
              ontbrekend.push(relPad);
            } else if (fs.statSync(absPad).size === 0) {
              leeg.push(relPad);
            }
          }
        }
      }
    }

    expect(ontbrekend).toEqual([]);
    expect(leeg).toEqual([]);
  });
});
