import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  MANIFEST_RELATIVE_URL,
  TOURNAMENTS_BASE_URL,
  resolveSampleLocaleText,
  validateSampleTournamentsManifest,
  loadSampleTournamentsManifest,
  loadSampleTournamentSet,
  resolveSampleTournamentEntries,
  type SampleFetchLike,
} from '../src/engine/competition/sampleTournamentsLoader';

const PUBLIC_TOURNAMENTS_DIR = path.resolve(process.cwd(), 'public/data/tournaments');

function maakDiskFetchVoorPublic(): SampleFetchLike {
  return async (url: string) => {
    const cleanUrl = url.replace(/^\.\//, '');
    if (!cleanUrl.startsWith('data/tournaments/')) {
      return {
        ok: false,
        status: 404,
        statusText: 'Not Found',
        text: async () => '',
        json: async () => ({}),
        arrayBuffer: async () => new ArrayBuffer(0),
      };
    }

    const relFile = cleanUrl.slice('data/tournaments/'.length);
    const resolved = path.resolve(PUBLIC_TOURNAMENTS_DIR, relFile);
    if (!resolved.startsWith(PUBLIC_TOURNAMENTS_DIR + path.sep) || !fs.existsSync(resolved)) {
      return {
        ok: false,
        status: 404,
        statusText: 'Not Found',
        text: async () => '',
        json: async () => ({}),
        arrayBuffer: async () => new ArrayBuffer(0),
      };
    }

    const buf = fs.readFileSync(resolved);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const txt = buf.toString('utf8');

    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () => txt,
      json: async () => JSON.parse(txt),
      arrayBuffer: async () => ab,
    };
  };
}

describe('Sessie 301 — Voorbeeldtoernooien & clubzittingen uit public/data/tournaments/', () => {
  it('1. leest het echte public/data/tournaments/manifest.json op schijf en controleert alle gekoppelde .pbn-, .rrs- en .lin-bestanden door de parser', async () => {
    const manifestPad = path.join(PUBLIC_TOURNAMENTS_DIR, 'manifest.json');
    expect(fs.existsSync(manifestPad)).toBe(true);

    const diskFetch = maakDiskFetchVoorPublic();
    const manifestRes = await loadSampleTournamentsManifest({ fetchFn: diskFetch });

    expect(manifestRes.isFallback).toBe(false);
    expect(manifestRes.manifest.version).toBe(1);
    expect(manifestRes.manifest.sets.length).toBeGreaterThanOrEqual(8);

    const ids = manifestRes.manifest.sets.map((s) => s.id);
    expect(ids).toContain('voorbeeld-paren-clubavond');
    expect(ids).toContain('voorbeeld-viertallen-imp');
    expect(ids).toContain('150108R_1531');
    expect(ids).toContain('150109R_1532');
    expect(ids).toContain('150108R_1531-RRS');
    expect(ids).toContain('150109R_1532-RRS');
    expect(ids).toContain('2026-seoul-international-swiss-r6');
    expect(ids).toContain('porprov-kalbar-xiv-2026-mix-pair-a');

    for (const entry of manifestRes.manifest.sets) {
      const filePath = path.resolve(PUBLIC_TOURNAMENTS_DIR, entry.file);
      expect(fs.existsSync(filePath)).toBe(true);

      const loaded = await loadSampleTournamentSet(entry, {
        language: 'nl',
        fetchFn: diskFetch,
      });

      expect(loaded.entry.id).toBe(entry.id);
      expect(loaded.tournament.boards.length).toBeGreaterThan(0);

      for (const board of loaded.tournament.boards) {
        expect(board.deal.north).toHaveLength(13);
        expect(board.deal.east).toHaveLength(13);
        expect(board.deal.south).toHaveLength(13);
        expect(board.deal.west).toHaveLength(13);
      }

      if (entry.file.endsWith('.rrs')) {
        expect(loaded.formaat).toBe('rrs');
        expect(loaded.tournament.sourceFormat).toBe('rrs');
        expect(loaded.tournament.boards[0].frequencies.length).toBeGreaterThan(0);
        expect(loaded.tournament.boards[0].commentNl).toBeTruthy();
        expect(loaded.tournament.boards[0].commentEn).toBeTruthy();
        expect(loaded.tournament.boards[0].commentFr).toBeTruthy();
      } else if (entry.file.endsWith('.lin')) {
        expect(loaded.formaat).toBe('lin');
        expect(loaded.tournament.sourceFormat).toBe('lin');
      } else {
        expect(loaded.formaat).toBe('pbn');
        expect(loaded.tournament.sourceFormat).toBe('pbn');
      }

      // Controleer Multiplicity-behoud en commentaar op de geconverteerde PBN-simultaanbestanden
      if (entry.id === '150108R_1531') {
        expect(loaded.tournament.boards).toHaveLength(40);
        const freq490 = loaded.tournament.boards[0].frequencies.find((f) => f.scoreNs === 490);
        expect(freq490?.freq).toBe(592);
        expect(loaded.tournament.boards[0].commentFr).toContain('arrêts majeurs');
      }
      if (entry.id === '150109R_1532') {
        expect(loaded.tournament.boards).toHaveLength(40);
        const freq400 = loaded.tournament.boards[0].frequencies.find((f) => f.scoreNs === 400);
        expect(freq400?.freq).toBe(216);
      }

      // Controleer bordaantallen van de BBO Vugraph LIN toernooien
      if (entry.id === '2026-seoul-international-swiss-r6') {
        expect(loaded.tournament.boards).toHaveLength(8);
      }
      if (entry.id === 'porprov-kalbar-xiv-2026-mix-pair-a') {
        expect(loaded.tournament.boards).toHaveLength(30);
      }
    }
  });

  it('2. gebruikt relatieve URLs (./data/tournaments/...) voor GitHub Pages subpath & Electron en lost meertalige velden (NL/EN/FR) op met fallback nl -> en', () => {
    expect(MANIFEST_RELATIVE_URL).toBe('./data/tournaments/manifest.json');
    expect(TOURNAMENTS_BASE_URL).toBe('./data/tournaments');

    expect(
      resolveSampleLocaleText(
        { nl: 'Nederlands', en: 'English', fr: 'Français' },
        'fr'
      )
    ).toBe('Français');

    expect(resolveSampleLocaleText({ nl: 'Alleen NL', en: 'Only EN' }, 'fr')).toBe('Alleen NL');
    expect(resolveSampleLocaleText({ en: 'Only EN' }, 'fr')).toBe('Only EN');
    expect(resolveSampleLocaleText('Vaste tekst', 'en')).toBe('Vaste tekst');

    const rawManifest = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_TOURNAMENTS_DIR, 'manifest.json'), 'utf8')
    );
    const validated = validateSampleTournamentsManifest(rawManifest);

    const enEntries = resolveSampleTournamentEntries(validated, 'en');
    expect(enEntries[0].title).toBe('Club Session — Matchpoints');
    expect(enEntries[0].type).toBe('club_session');

    const frEntries = resolveSampleTournamentEntries(validated, 'fr');
    expect(frEntries[1].title).toBe('Exemple Par Quatre (IMP)');
    expect(frEntries[1].type).toBe('tournament');
  });

  it('3. geeft een veilige fallback als manifest.json ontbreekt of ongeldig is, en geeft een duidelijke fout als een set-bestand ontbreekt', async () => {
    const missingFetch: SampleFetchLike = async () => ({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      text: async () => '',
      json: async () => ({}),
      arrayBuffer: async () => new ArrayBuffer(0),
    });

    const fallback404 = await loadSampleTournamentsManifest({ fetchFn: missingFetch });
    expect(fallback404.isFallback).toBe(true);
    expect(fallback404.manifest.sets).toEqual([]);

    const networkErrFetch: SampleFetchLike = async () => {
      throw new Error('Network offline');
    };
    const fallbackErr = await loadSampleTournamentsManifest({ fetchFn: networkErrFetch });
    expect(fallbackErr.isFallback).toBe(true);
    expect(fallbackErr.manifest.sets).toEqual([]);

    const badJsonFetch: SampleFetchLike = async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () => '{bad json',
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
      arrayBuffer: async () => new ArrayBuffer(0),
    });
    const fallbackBad = await loadSampleTournamentsManifest({ fetchFn: badJsonFetch });
    expect(fallbackBad.isFallback).toBe(true);
    expect(fallbackBad.manifest.sets).toEqual([]);

    await expect(
      loadSampleTournamentSet(
        {
          id: 'ontbrekend',
          type: 'tournament',
          title: 'Ontbrekend bestand',
          description: 'Test',
          file: 'bestaat-niet.pbn',
        },
        { language: 'nl', fetchFn: missingFetch }
      )
    ).rejects.toThrow(/bestaat-niet\.pbn|404|niet gevonden/i);

    await expect(
      loadSampleTournamentSet(
        {
          id: 'traversal',
          type: 'tournament',
          title: 'Unsafe',
          description: 'Test',
          file: '../secret.pbn',
        },
        { language: 'nl', fetchFn: missingFetch }
      )
    ).rejects.toThrow(/ongeldig|pad/i);
  });
});
