#!/usr/bin/env node
/**
 * Universele NBB Zitting Importer (CLI)
 *
 * Zelfstandig hulpmiddel voor clubbridgers om één gespeelde clubzitting van
 * uitslagen.bridge.nl beleefd en geanonimiseerd om te zetten naar een lokaal
 * PBN 2.1-bestand voor analyse in MyBridge.
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { pathToFileURL } from 'node:url';

export const STANDAARD_DELAY_MS = 800;

const WIND_NL_NAAR_PBN = {
  Noord: 'N',
  Oost: 'E',
  Zuid: 'S',
  West: 'W',
  NZ: 'N',
  OW: 'E',
};

const PLAATJE_NL_NAAR_PBN = {
  A: 'A',
  H: 'K',
  V: 'Q',
  B: 'J',
  '10': 'T',
};

const MAAND_NL_MAP = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  maart: 3,
  mrt: 3,
  april: 4,
  apr: 4,
  mei: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  augustus: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

export function decodeHtmlEntities(str) {
  return String(str)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#x2F;/gi, '/')
    .replace(/&#x3F;/gi, '?')
    .replace(/&#x3D;/gi, '=')
    .replace(/&#x3A;/gi, ':')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

export function bouwNbbClubUrl(clubId) {
  const schoon = encodeURIComponent(String(clubId).trim());
  return `https://uitslagen.bridge.nl/ords/f?p=USS:2010::::RP:AI_AANROEP_VANUIT_CLUBSITES,P0_VER_ID_NBB:J,${schoon}`;
}

export function bouwNbbClubZoekUrl() {
  return 'https://uitslagen.bridge.nl/ords/f?p=USS:2000';
}

export function valideerDatumIso(datumStr) {
  const schoon = String(datumStr ?? '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(schoon);
  if (!match) {
    throw new Error(
      `Ongeldig datumformaat "${datumStr}". Gebruik JJJJ-MM-DD (bijvoorbeeld 2026-11-12).`
    );
  }
  const jaar = Number(match[1]);
  const maand = Number(match[2]);
  const dag = Number(match[3]);
  const controle = new Date(Date.UTC(jaar, maand - 1, dag));
  if (
    controle.getUTCFullYear() !== jaar ||
    controle.getUTCMonth() + 1 !== maand ||
    controle.getUTCDate() !== dag
  ) {
    throw new Error(`Ongeldige datum "${datumStr}". Controleer dag en maand.`);
  }
  return schoon;
}

export function normaliseerLijn(lijnStr) {
  const schoon = String(lijnStr ?? '').trim();
  if (!schoon) return '';
  const match = /^(?:lijn\s+)?([a-z0-9]+)(?:-?lijn)?$/i.exec(schoon);
  return (match ? match[1] : schoon).toUpperCase();
}

export function maakStandaardOutputBestand({ clubId, datum, lijn }) {
  const veiligClub = String(clubId || 'club')
    .trim()
    .replace(/[^a-z0-9_-]+/gi, '-');
  const veiligeDatum = datum ? valideerDatumIso(datum) : 'onbekend';
  const veiligeLijn = normaliseerLijn(lijn || 'A') || 'A';
  return `nbb-zitting-${veiligClub}-${veiligeDatum}-lijn-${veiligeLijn}.pbn`;
}

export function maakHelpTekst() {
  return [
    'Gebruik: node nbb-zitting-importer.mjs [opties]',
    '',
    'Haalt één clubzitting op van uitslagen.bridge.nl (spelverdelingen + frequentiestaten)',
    'en schrijft een lokaal, geanonimiseerd PBN 2.1-bestand weg voor analyse in MyBridge.',
    '',
    'Opties:',
    '  --club <naam-of-id>   Clubnummer (bijv. 22011) of zoekterm op clubnaam (bijv. "Utrecht")',
    '  --datum <JJJJ-MM-DD>  Datum van de zitting (bijv. 2026-11-12)',
    '  --lijn <lijn>         Lijnletter (bijv. A, B, C). Toont beschikbare lijnen als deze ontbreekt',
    '  --output <bestand>    Doelbestand (.pbn). Standaard: nbb-zitting-<club>-<datum>-lijn-<lijn>.pbn',
    '  --eigen <naam>        Optionele zoekterm om eigen paarnaam zichtbaar te houden in Note/spelers',
    '  --delay <ms>          Beleefde wachttijd in ms tussen verzoeken (standaard: 800)',
    '  --zichtbaar           Open zichtbaar browservenster tijdens ophalen (voor probleemoplossing)',
    '  --niet-interactief    Geen interactieve vragen stellen; faal met foutmelding bij ontbrekende invoer',
    '  --help, -h            Toon deze hulptekst',
    '',
    'Voorbeelden:',
    '  node nbb-zitting-importer.mjs --club 22011 --datum 2026-11-12 --lijn B',
    '  node nbb-zitting-importer.mjs --club "BC Utrecht" --datum 2026-11-12 --lijn A --output club.pbn',
    '  node nbb-zitting-importer.mjs   (interactieve keuzehulp)',
  ].join('\n');
}

export function parseCliArgs(argv) {
  const result = {
    club: '',
    datum: '',
    lijn: '',
    output: '',
    eigen: '',
    delayMs: STANDAARD_DELAY_MS,
    headless: true,
    nietInteractief: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const raw = argv[i];
    if (raw === '--help' || raw === '-h') {
      result.help = true;
      continue;
    }
    if (raw === '--zichtbaar') {
      result.headless = false;
      continue;
    }
    if (raw === '--niet-interactief') {
      result.nietInteractief = true;
      continue;
    }

    const eqIdx = raw.indexOf('=');
    const flag = eqIdx !== -1 ? raw.slice(0, eqIdx) : raw;
    let waarde = eqIdx !== -1 ? raw.slice(eqIdx + 1) : undefined;

    const neemWaarde = () => {
      if (waarde !== undefined) return waarde;
      const volgende = argv[i + 1];
      if (volgende === undefined || volgende.startsWith('-')) {
        throw new Error(`Ontbrekende waarde voor optie ${flag}. Gebruik --help voor uitleg.`);
      }
      i += 1;
      return volgende;
    };

    switch (flag) {
      case '--club':
        result.club = neemWaarde().trim();
        break;
      case '--datum':
        result.datum = valideerDatumIso(neemWaarde());
        break;
      case '--lijn':
        result.lijn = normaliseerLijn(neemWaarde());
        break;
      case '--output':
      case '--uit':
        result.output = neemWaarde().trim();
        break;
      case '--eigen':
        result.eigen = neemWaarde().trim();
        break;
      case '--delay': {
        const ms = Number(neemWaarde());
        if (!Number.isFinite(ms) || ms < 0) {
          throw new Error('Ongeldige waarde voor --delay: verwacht een getal >= 0 (ms).');
        }
        result.delayMs = Math.round(ms);
        break;
      }
      default:
        if (raw.startsWith('-')) {
          throw new Error(`Onbekende optie "${raw}". Gebruik --help voor alle beschikbare opties.`);
        }
        break;
    }
  }

  return result;
}

export function extraheerDatumIsoUitTekst(tekst) {
  const schoon = String(tekst ?? '').trim();
  const isoMatch = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(schoon);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const nlNumMatch = /\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/.exec(schoon);
  if (nlNumMatch) {
    const dag = nlNumMatch[1].padStart(2, '0');
    const maand = nlNumMatch[2].padStart(2, '0');
    const jaar = nlNumMatch[3];
    return `${jaar}-${maand}-${dag}`;
  }

  const maandTekstMatch = /\b(\d{1,2})\s+([a-z]+)\s+(\d{4})\b/i.exec(schoon);
  if (maandTekstMatch) {
    const maandNum = MAAND_NL_MAP[maandTekstMatch[2].toLowerCase()];
    if (maandNum) {
      const dag = maandTekstMatch[1].padStart(2, '0');
      const maand = String(maandNum).padStart(2, '0');
      const jaar = maandTekstMatch[3];
      return `${jaar}-${maand}-${dag}`;
    }
  }

  return null;
}

export function matchZittingOpDatum(zittingen, datumIso) {
  const doelIso = valideerDatumIso(datumIso);
  const [jaar, maand, dag] = doelIso.split('-');
  const dagNum = Number(dag);
  const maandNum = Number(maand);
  const nlVariant = `${dag}-${maand}-${jaar}`;
  const nlKortVariant = `${dagNum}-${maandNum}-${jaar}`;

  for (const z of zittingen) {
    if (z.datumIso && z.datumIso === doelIso) return z;
    const tekst = String(z.naam || '');
    const gevondenIso = extraheerDatumIsoUitTekst(tekst);
    if (gevondenIso === doelIso) return z;
    if (tekst.includes(doelIso) || tekst.includes(nlVariant) || tekst.includes(nlKortVariant)) {
      return z;
    }
  }
  return undefined;
}

export function extraheerBeschikbareLijnen(kopTeksten) {
  const gezien = new Set();
  const lijnen = [];
  for (const kop of kopTeksten) {
    const tekst = String(kop ?? '');
    const m = /\(?([a-z0-9]+)-lijn\)?/i.exec(tekst) || /\blijn\s+([a-z0-9]+)\b/i.exec(tekst);
    if (m) {
      const lijn = m[1].toUpperCase();
      if (!gezien.has(lijn)) {
        gezien.add(lijn);
        lijnen.push(lijn);
      }
    }
  }
  return lijnen;
}

export function parseContractEnSlagen(resultaatTekst) {
  const schoon = String(resultaatTekst ?? '').trim();
  if (/^pas/i.test(schoon)) return { contract: 'Pass', slagen: '-' };
  const m = schoon.match(/^([1-7](?:SA|NT|[SHDC])x{0,2})\s*(C|[+-]\d+)?$/i);
  if (!m) return { contract: schoon.replace(/\s+/g, ''), slagen: '-' };
  const niveau = Number(m[1][0]);
  const contract = m[1].replace(/SA/i, 'NT').toUpperCase();
  const deltaStr = (m[2] || 'C').toUpperCase();
  let slagen = 6 + niveau;
  if (deltaStr.startsWith('+')) slagen += Number(deltaStr.slice(1));
  if (deltaStr.startsWith('-')) slagen -= Number(deltaStr.slice(1));
  return { contract, slagen: String(slagen) };
}

export function parseUitkomst(uitkomstTekst) {
  if (!uitkomstTekst || uitkomstTekst === '-') return '-';
  const m = String(uitkomstTekst).match(/^([SHDC])\s*(10|[AHVB2-9])$/i);
  if (!m) return String(uitkomstTekst).replace(/\s+/g, '');
  const kleur = m[1].toUpperCase();
  const kaart = PLAATJE_NL_NAAR_PBN[m[2].toUpperCase()] || m[2].toUpperCase();
  return `${kleur}${kaart}`;
}

export function maakPseudonimiseerder(lijnCode, eigenTerm) {
  const paarMap = new Map();
  const schoonEigen = String(eigenTerm ?? '').trim().toLowerCase();
  let teller = 1;
  return function anonimiseer(paarNaam) {
    const schoon = String(paarNaam ?? '').trim();
    if (!paarMap.has(schoon)) {
      const id = `${lijnCode}${String(teller++).padStart(2, '0')}`;
      const isEigen = Boolean(schoonEigen) && schoon.toLowerCase().includes(schoonEigen);
      paarMap.set(schoon, { id, isEigen, naam: isEigen ? schoon : '-' });
    }
    return paarMap.get(schoon);
  };
}

export function verrijkPbnMetFrequenties({
  basisPbn,
  frequentiesPerSpel,
  zittingNaam,
  lijnLabel,
  clubId,
  datum,
}) {
  const pbnDatum = datum ? datum.replace(/-/g, '.') : new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const pbnHeader = [
    '% PBN 2.1',
    `% Gegenereerd door MyBridge nbb-zitting-importer (Club ${clubId} - ${zittingNaam} - ${lijnLabel})`,
    '',
  ].join('\n');

  const spelBlokken = String(basisPbn).split(/(?=\[Board\s+")/);
  const verrijkteBlokken = spelBlokken.map((blok) => {
    const m = blok.match(/\[Board\s+"(\d+)"\]/);
    if (!m) return blok;
    const spelNr = Number(m[1]);
    const rijen = frequentiesPerSpel.get(spelNr);

    let voorvoegsel = '';
    if (!/\[Event\s+"/i.test(blok)) {
      voorvoegsel += `[Event "${zittingNaam} (${lijnLabel})"]\n`;
    }
    if (!/\[Site\s+"/i.test(blok)) {
      voorvoegsel += `[Site "uitslagen.bridge.nl (Club ${clubId})"]\n`;
    }
    if (!/\[Date\s+"/i.test(blok)) {
      voorvoegsel += `[Date "${pbnDatum}"]\n`;
    }

    if (!rijen || rijen.length === 0) {
      return `${voorvoegsel}${blok.trim()}\n\n`;
    }

    let spelHeaderUitbreiding = '';
    const eigenRij = rijen.find((r) => r.eigenRichting);
    if (eigenRij && eigenRij.eigenNamen) {
      const [speler1, speler2] = eigenRij.eigenNamen.split('&').map((s) => s.trim());
      if (eigenRij.eigenRichting === 'NS') {
        spelHeaderUitbreiding += `[North "${speler1 || ''}"]\n[South "${speler2 || ''}"]\n`;
      } else {
        spelHeaderUitbreiding += `[East "${speler1 || ''}"]\n[West "${speler2 || ''}"]\n`;
      }
    }

    const tableHeader =
      '[ScoreTable "PairId_NS\\4L;PairId_EW\\4L;Contract\\5L;Declarer\\1R;Result\\2R;Lead\\3L;Score_NS\\6R;MP_NS\\5R;Pct_NS\\6R;Note\\28L"]';
    const tableRijen = rijen.map((r) => {
      const noteRaw = String(r.note ?? '-');
      const noteFormatted =
        noteRaw !== '-' && /\s/.test(noteRaw) ? `"${noteRaw.replace(/"/g, "'")}"` : noteRaw;
      return `${String(r.nzId).padEnd(4)} ${String(r.owId).padEnd(4)} ${String(r.contract).padEnd(5)} ${r.declarer} ${String(r.slagen).padStart(2)} ${String(r.lead).padEnd(3)} ${String(r.scoreNz).padStart(6)} ${String(r.mpNz).padStart(5)} ${String(r.pctNz).padStart(6)} ${noteFormatted}`;
    });

    return `${voorvoegsel}${blok.trim()}\n${spelHeaderUitbreiding}${tableHeader}\n${tableRijen.join('\n')}\n\n`;
  });

  return pbnHeader + verrijkteBlokken.join('');
}

async function leesFrequentiesUitDom(page, lijnCode, eigenTerm) {
  const ruweSpellen = await page.evaluate(() => {
    const celNaarTekst = (td) => {
      const clone = td.cloneNode(true);
      clone.querySelectorAll('img').forEach((img) => {
        const src = img.getAttribute('src') || '';
        let sym = '';
        if (src.includes('spade')) sym = 'S';
        else if (src.includes('heart')) sym = 'H';
        else if (src.includes('diamond')) sym = 'D';
        else if (src.includes('club')) sym = 'C';
        img.replaceWith(document.createTextNode(sym));
      });
      return (clone.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    };

    const tabel = document.querySelector('#report_REP_FREQ_DETAIL table.t-Report-report');
    if (!tabel) return null;

    const resultaat = {};
    let huidigSpel = null;
    let laatsteScoreNz = '0';

    for (const tr of tabel.querySelectorAll('tr')) {
      const breakTd = tr.querySelector('td.apex_report_break');
      if (breakTd) {
        const m = (breakTd.textContent || '').match(/Spel\s+(\d+)/i);
        if (m) {
          huidigSpel = Number(m[1]);
          resultaat[huidigSpel] = [];
          laatsteScoreNz = '0';
        }
        continue;
      }

      const cellen = Array.from(tr.querySelectorAll('td.t-Report-cell'));
      if (!huidigSpel || cellen.length < 11) continue;

      const scoreTekst = celNaarTekst(cellen[0]);
      if (scoreTekst) {
        laatsteScoreNz = scoreTekst.replace(/^\+/, '');
      }

      resultaat[huidigSpel].push({
        scoreNz: laatsteScoreNz,
        resultaat: celNaarTekst(cellen[2]),
        door: celNaarTekst(cellen[3]),
        uitkomst: celNaarTekst(cellen[4]),
        paarNz: celNaarTekst(cellen[5]),
        paarOw: celNaarTekst(cellen[6]),
        mpNz: celNaarTekst(cellen[7]).replace(',', '.'),
        pctNz: celNaarTekst(cellen[9]).replace(',', '.'),
      });
    }
    return resultaat;
  });

  if (!ruweSpellen) {
    throw new Error('Frequentietabel (#report_REP_FREQ_DETAIL) niet gevonden op de NBB-pagina.');
  }

  const perSpel = new Map();
  const getPaarInfo = maakPseudonimiseerder(lijnCode, eigenTerm);

  for (const [spelStr, rijen] of Object.entries(ruweSpellen)) {
    const spelNr = Number(spelStr);
    const verwerkt = rijen.map((r) => {
      const { contract, slagen } = parseContractEnSlagen(r.resultaat);
      const declarer = WIND_NL_NAAR_PBN[r.door] || 'N';
      const lead = parseUitkomst(r.uitkomst);
      const nzInfo = getPaarInfo(r.paarNz);
      const owInfo = getPaarInfo(r.paarOw);
      const note = nzInfo.isEigen ? nzInfo.naam : owInfo.isEigen ? owInfo.naam : '-';

      return {
        nzId: nzInfo.id,
        owId: owInfo.id,
        contract,
        declarer,
        slagen,
        lead,
        scoreNz: r.scoreNz,
        mpNz: r.mpNz,
        pctNz: r.pctNz,
        note,
        eigenRichting: nzInfo.isEigen ? 'NS' : owInfo.isEigen ? 'EW' : null,
        eigenNamen: nzInfo.isEigen ? nzInfo.naam : owInfo.isEigen ? owInfo.naam : null,
      };
    });
    if (verwerkt.length > 0) perSpel.set(spelNr, verwerkt);
  }

  return perSpel;
}

export async function maakPlaywrightNbbAdapter({
  headless = true,
  eigenZoekterm = '',
  delayMs = STANDAARD_DELAY_MS,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    throw new Error(
      'Playwright is niet geïnstalleerd. Voer eerst "npm install" en "npx playwright install chromium" uit in examples/nbb-zitting-importer/.'
    );
  }

  const browser = await playwright.chromium.launch({ headless });
  const page = await browser.newPage();

  const beleefdePauze = async () => {
    if (delayMs > 0) await sleep(delayMs);
  };

  return {
    async zoekClubs(zoekterm) {
      await page.goto(bouwNbbClubZoekUrl(), { waitUntil: 'domcontentloaded' });
      await beleefdePauze();
      const zoekVeld = page.locator('input[type="text"], input[type="search"]').first();
      if ((await zoekVeld.count()) > 0) {
        await zoekVeld.fill(zoekterm);
        await zoekVeld.press('Enter');
        await page.waitForLoadState('domcontentloaded');
        await beleefdePauze();
      }

      const gevonden = await page.evaluate((term) => {
        const normTerm = term.toLowerCase();
        const clubs = [];
        const gezien = new Set();
        for (const a of document.querySelectorAll('a[href*="P0_VER_ID_NBB"]')) {
          const href = a.getAttribute('href') || '';
          const idMatch = /P0_VER_ID_NBB[^:]*:[^,]*,(\d+)/i.exec(href) || /(\d{4,6})/.exec(href);
          const naam = (a.textContent || '').replace(/\s+/g, ' ').trim();
          if (idMatch && naam && naam.toLowerCase().includes(normTerm)) {
            const id = idMatch[1];
            if (!gezien.has(id)) {
              gezien.add(id);
              clubs.push({ id, naam });
            }
          }
        }
        return clubs;
      }, zoekterm);

      return gevonden;
    },

    async haalCompetitiesOp(clubId) {
      await page.goto(bouwNbbClubUrl(clubId), { waitUntil: 'domcontentloaded' });
      const links = page.locator('a[href*="f?p=300:9210"]');
      await links.first().waitFor({ state: 'visible', timeout: 10000 });
      return page.evaluate(() =>
        Array.from(document.querySelectorAll('a[href*="f?p=300:9210"]')).map((a) => ({
          naam: (a.textContent || '').replace(/\s+/g, ' ').trim(),
          href: a.href,
        }))
      );
    },

    async haalZittingenOp(competitieHref) {
      await page.goto(competitieHref, { waitUntil: 'domcontentloaded' });
      const links = page.locator('a[href*="f?p=300:9220"]');
      await links.first().waitFor({ state: 'visible', timeout: 10000 });
      return page.evaluate(() =>
        Array.from(document.querySelectorAll('a[href*="f?p=300:9220"]')).map((a) => ({
          naam: (a.textContent || '').replace(/\s+/g, ' ').trim(),
          href: a.href,
        }))
      );
    },

    async haalBeschikbareLijnenOp(zittingHref) {
      if (page.url() !== zittingHref) {
        await page.goto(zittingHref, { waitUntil: 'domcontentloaded' });
      }
      await page.locator('.myBreakHeader').first().waitFor({ state: 'visible', timeout: 10000 });
      const koppen = await page.locator('.myBreakHeader').allTextContents();
      return extraheerBeschikbareLijnen(koppen);
    },

    async haalZittingDataOp(zittingHref, lijn) {
      if (page.url() !== zittingHref) {
        await page.goto(zittingHref, { waitUntil: 'domcontentloaded' });
        await beleefdePauze();
      }
      const lijnKop = page
        .locator('.myBreakHeader')
        .filter({ hasText: new RegExp(`\\(${lijn}-lijn\\)|\\b${lijn}-lijn\\b`, 'i') })
        .first();
      await lijnKop.waitFor({ state: 'visible', timeout: 10000 });
      const lijnLabel = ((await lijnKop.textContent()) || `${lijn}-lijn`).trim();
      const lijnCell = lijnKop.locator('..');

      await lijnCell.locator('button:has-text("Spelverdelingen")').click();
      await page.waitForLoadState('domcontentloaded');
      const pbnInput = page.locator('#P3240_DATA');
      await pbnInput.waitFor({ state: 'attached', timeout: 8000 });
      const basisPbn = decodeHtmlEntities(await pbnInput.getAttribute('value'));

      await beleefdePauze();
      await page.goBack({ waitUntil: 'domcontentloaded' });
      await lijnKop.waitFor({ state: 'visible', timeout: 10000 });

      await lijnCell.locator('button:has-text("Frequentiestaten")').click();
      await page.waitForLoadState('domcontentloaded');
      await beleefdePauze();

      const alleFreqKnop = page.locator('button:has-text("Alle Frequentiestaten")').first();
      await alleFreqKnop.waitFor({ state: 'visible', timeout: 8000 });
      await alleFreqKnop.click();
      await page.waitForLoadState('domcontentloaded');
      await page
        .locator('#report_REP_FREQ_DETAIL table.t-Report-report')
        .waitFor({ state: 'attached', timeout: 8000 });

      const frequentiesPerSpel = await leesFrequentiesUitDom(page, lijn, eigenZoekterm);
      return { lijnLabel, basisPbn, frequentiesPerSpel };
    },

    async sluit() {
      await browser.close();
    },
  };
}

async function vraagInteractief(vraagFn, promptTekst, standaard = '') {
  const antwoord = await vraagFn(promptTekst);
  const schoon = String(antwoord ?? '').trim();
  return schoon || standaard;
}

export async function importeerNbbZitting(opties = {}, deps = {}) {
  const log = deps.log ?? console.log;
  const sleep =
    deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const schrijfBestand =
    deps.schrijfBestand ??
    ((pad, inhoud) => {
      fs.mkdirSync(path.dirname(path.resolve(pad)), { recursive: true });
      fs.writeFileSync(pad, inhoud, 'utf8');
    });

  const delayMs = opties.delayMs ?? STANDAARD_DELAY_MS;
  const beleefdePauze = async () => {
    if (delayMs > 0) await sleep(delayMs);
  };

  let eigenRl = null;
  const vraag =
    deps.vraag ??
    (opties.nietInteractief
      ? null
      : async (tekst) => {
          if (!eigenRl) {
            eigenRl = readline.createInterface({ input, output });
          }
          return eigenRl.question(tekst);
        });

  const adapter =
    deps.adapter ??
    (await maakPlaywrightNbbAdapter({
      headless: opties.headless ?? true,
      eigenZoekterm: opties.eigen ?? '',
      delayMs,
      sleep,
    }));

  try {
    // 1. Club bepalen (ID of naamzoekopdracht)
    let clubInvoer = String(opties.club ?? '').trim();
    if (!clubInvoer) {
      if (!vraag) {
        throw new Error('Geen club opgegeven. Geef --club <naam-of-id> mee.');
      }
      clubInvoer = await vraagInteractief(
        vraag,
        'Voer NBB-clubnummer of clubnaam in (bijv. 22011 of "Utrecht"): '
      );
      if (!clubInvoer) {
        throw new Error('Geen clubnummer of clubnaam ingevoerd.');
      }
    }

    let clubId = clubInvoer;
    if (!/^\d+$/.test(clubInvoer)) {
      log(`[1/6] Zoek NBB-club op naam "${clubInvoer}"...`);
      const hits = await adapter.zoekClubs(clubInvoer);
      if (!hits || hits.length === 0) {
        throw new Error(
          `Geen bridgeclub gevonden voor "${clubInvoer}". Probeer direct het NBB-clubnummer (bijv. --club 22011).`
        );
      }
      if (hits.length === 1) {
        clubId = hits[0].id;
        log(`      Club gevonden: ${hits[0].naam} (${clubId})`);
      } else if (!vraag) {
        const overzicht = hits.map((h) => `${h.naam} (${h.id})`).join(', ');
        throw new Error(
          `Meerdere clubs gevonden voor "${clubInvoer}": ${overzicht}. Kies het exacte clubnummer met --club.`
        );
      } else {
        log('      Meerdere clubs gevonden:');
        hits.slice(0, 10).forEach((h, idx) => log(`        ${idx + 1}. ${h.naam} (${h.id})`));
        const keuze = await vraagInteractief(vraag, 'Kies een nummer (standaard 1): ', '1');
        const idx = Math.max(0, Math.min(hits.length - 1, (Number(keuze) || 1) - 1));
        clubId = hits[idx].id;
      }
      await beleefdePauze();
    }

    // 2. Competities ophalen voor deze ene club
    log(`[2/6] Haal recente competities op voor club ${clubId}...`);
    const competities = await adapter.haalCompetitiesOp(clubId);
    if (!competities || competities.length === 0) {
      throw new Error(`Geen competities gevonden op uitslagen.bridge.nl voor club ${clubId}.`);
    }
    const gekozenCompetitie = competities[0];
    log(`      Gekozen competitie: ${gekozenCompetitie.naam}`);
    await beleefdePauze();

    // 3. Zittingen ophalen (maximaal 1 zitting downloaden)
    log('[3/6] Haal lijst van zittingen op...');
    const zittingen = await adapter.haalZittingenOp(gekozenCompetitie.href);
    if (!zittingen || zittingen.length === 0) {
      throw new Error(`Geen zittingen gevonden in competitie "${gekozenCompetitie.naam}".`);
    }
    await beleefdePauze();

    let gekozenZitting = null;
    let datumIso = opties.datum ? valideerDatumIso(opties.datum) : '';

    if (datumIso) {
      gekozenZitting = matchZittingOpDatum(zittingen, datumIso);
      if (!gekozenZitting) {
        const beschikbaar = zittingen
          .slice(0, 8)
          .map((z) => z.naam)
          .join(' | ');
        throw new Error(
          `Geen zitting gevonden op datum ${datumIso}. Recente zittingen: ${beschikbaar}`
        );
      }
    } else if (!vraag) {
      gekozenZitting = zittingen[0];
      datumIso =
        gekozenZitting.datumIso ||
        extraheerDatumIsoUitTekst(gekozenZitting.naam) ||
        new Date().toISOString().slice(0, 10);
    } else {
      log('      Beschikbare zittingen:');
      zittingen.slice(0, 10).forEach((z, idx) => log(`        ${idx + 1}. ${z.naam}`));
      const keuze = await vraagInteractief(
        vraag,
        'Kies het nummer van de gewenste zitting (standaard 1): ',
        '1'
      );
      const idx = Math.max(0, Math.min(zittingen.length - 1, (Number(keuze) || 1) - 1));
      gekozenZitting = zittingen[idx];
      datumIso =
        gekozenZitting.datumIso ||
        extraheerDatumIsoUitTekst(gekozenZitting.naam) ||
        new Date().toISOString().slice(0, 10);
    }

    log(`      Gekozen zitting: ${gekozenZitting.naam} (${datumIso})`);

    // 4. Beschikbare lijnen controleren
    log('[4/6] Controleer beschikbare lijnen in deze zitting...');
    const beschikbareLijnen = await adapter.haalBeschikbareLijnenOp(gekozenZitting.href);
    await beleefdePauze();

    let lijn = normaliseerLijn(opties.lijn);
    if (lijn && beschikbareLijnen.length > 0 && !beschikbareLijnen.includes(lijn)) {
      const lijnenTekst = beschikbareLijnen.join(', ');
      if (!vraag) {
        throw new Error(
          `Lijn "${lijn}" bestaat niet in deze zitting. Beschikbare lijnen: ${lijnenTekst}.`
        );
      }
      log(`      Lijn "${lijn}" niet gevonden. Beschikbare lijnen: ${lijnenTekst}`);
      lijn = '';
    }

    if (!lijn) {
      if (!vraag) {
        throw new Error(
          `Geen lijn opgegeven. Beschikbare lijnen: ${beschikbareLijnen.join(', ') || 'A'}.`
        );
      }
      const standaardLijn = beschikbareLijnen[0] || 'A';
      const antwoordLijn = await vraagInteractief(
        vraag,
        `Kies een lijn (${beschikbareLijnen.join(' / ')} - standaard ${standaardLijn}): `,
        standaardLijn
      );
      lijn = normaliseerLijn(antwoordLijn);
      if (beschikbareLijnen.length > 0 && !beschikbareLijnen.includes(lijn)) {
        throw new Error(
          `Ongeldige lijn "${lijn}". Beschikbare lijnen: ${beschikbareLijnen.join(', ')}.`
        );
      }
    }

    // 5. Spelverdelingen + frequentiestaten van deze ene zitting & lijn ophalen
    log(`[5/6] Haal spelverdelingen en frequentiestaten op voor lijn ${lijn}...`);
    const { lijnLabel, basisPbn, frequentiesPerSpel } = await adapter.haalZittingDataOp(
      gekozenZitting.href,
      lijn
    );

    const pbnInhoud = verrijkPbnMetFrequenties({
      basisPbn,
      frequentiesPerSpel,
      zittingNaam: gekozenZitting.naam,
      lijnLabel,
      clubId,
      datum: datumIso,
    });

    const outputPad =
      opties.output ||
      maakStandaardOutputBestand({
        clubId,
        datum: datumIso,
        lijn,
      });

    // 6. Opslaan als lokaal PBN-bestand
    log(`[6/6] Sla PBN 2.1-bestand op naar "${outputPad}"...`);
    schrijfBestand(outputPad, pbnInhoud);
    log(`Klaar! ${frequentiesPerSpel.size} spellen opgeslagen in ${outputPad}.`);

    return {
      clubId,
      datum: datumIso,
      lijn,
      zittingNaam: gekozenZitting.naam,
      outputPad,
      aantalSpellen: frequentiesPerSpel.size,
      pbnInhoud,
    };
  } finally {
    if (eigenRl) {
      eigenRl.close();
    }
    if (typeof adapter.sluit === 'function') {
      await adapter.sluit();
    }
  }
}

async function main() {
  try {
    const opties = parseCliArgs(process.argv.slice(2));
    if (opties.help) {
      console.log(maakHelpTekst());
      return;
    }
    await importeerNbbZitting(opties);
  } catch (err) {
    console.error(`Fout: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}

const isDirectAangeroepen =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectAangeroepen) {
  await main();
}
