#!/usr/bin/env node
// Gebruik:
//   node scripts/nbb-fetch-and-enrich.mjs --club 22011 --lijn B --eigen "Smits"

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
function getArg(naam, standaard = '') {
  const idx = args.indexOf(naam);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : standaard;
}

const clubNr = getArg('--club', '22011');
const lijn = getArg('--lijn', 'B').toUpperCase();
const eigenZoekterm = getArg('--eigen', '').trim().toLowerCase();
const zittingFilter = getArg('--zitting', '').trim().toLowerCase();
const explicietUitPad = getArg('--uit', '');
const headless = !args.includes('--zichtbaar');

const WIND_NL_NAAR_PBN = { Noord: 'N', Oost: 'E', Zuid: 'S', West: 'W', NZ: 'N', OW: 'E' };
const PLAATJE_NL_NAAR_PBN = { A: 'A', H: 'K', V: 'Q', B: 'J', '10': 'T' };

function decodeHtmlEntities(str) {
  return str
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

function parseContractEnSlagen(resultaatTekst) {
  const schoon = resultaatTekst.trim();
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

function parseUitkomst(uitkomstTekst) {
  if (!uitkomstTekst || uitkomstTekst === '-') return '-';
  const m = uitkomstTekst.match(/^([SHDC])\s*(10|[AHVB2-9])$/i);
  if (!m) return uitkomstTekst.replace(/\s+/g, '');
  const kleur = m[1].toUpperCase();
  const kaart = PLAATJE_NL_NAAR_PBN[m[2].toUpperCase()] || m[2].toUpperCase();
  return `${kleur}${kaart}`;
}

function maakPseudonimiseerder(lijnCode, eigenTerm) {
  const paarMap = new Map();
  let teller = 1;
  return function anonimiseer(paarNaam) {
    const schoon = paarNaam.trim();
    if (!paarMap.has(schoon)) {
      const id = `${lijnCode}${String(teller++).padStart(2, '0')}`;
      const isEigen = eigenTerm && schoon.toLowerCase().includes(eigenTerm);
      paarMap.set(schoon, { id, isEigen, naam: isEigen ? schoon : '-' });
    }
    return paarMap.get(schoon);
  };
}

async function leesFrequentiesUitDom(page, lijnCode, eigenTerm) {
  // Lees direct via browser-DOM alle spelblokken en rijen uit #report_REP_FREQ_DETAIL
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
    throw new Error('Tabel #report_REP_FREQ_DETAIL table.t-Report-report niet gevonden in DOM.');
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

async function run() {
  const startUrl = `https://uitslagen.bridge.nl/ords/f?p=USS:2010::::RP:AI_AANROEP_VANUIT_CLUBSITES,P0_VER_ID_NBB:J,${clubNr}`;
  console.log(`1. Open NBB uitslagen voor club ${clubNr}...`);

  const browser = await chromium.launch({ headless });
  const page = await browser.newPage();

  try {
    await page.goto(startUrl, { waitUntil: 'domcontentloaded' });

    const eersteRonde = page.locator('a[href*="f?p=300:9210"]').first();
    await eersteRonde.waitFor({ state: 'visible', timeout: 10000 });
    const rondeNaam = ((await eersteRonde.textContent()) || 'Ronde').replace(/\s+/g, ' ').trim();
    console.log(`2. Open competitie: ${rondeNaam}`);
    await eersteRonde.click();
    await page.waitForLoadState('domcontentloaded');

    const zittingLinks = page.locator('a[href*="f?p=300:9220"]');
    await zittingLinks.first().waitFor({ state: 'visible', timeout: 10000 });
    const doelZitting = zittingFilter
      ? zittingLinks.filter({ hasText: new RegExp(zittingFilter, 'i') }).first()
      : zittingLinks.first();
    const zittingNaam = ((await doelZitting.textContent()) || 'Zitting').replace(/\s+/g, ' ').trim();
    console.log(`3. Open zitting: ${zittingNaam}`);
    await doelZitting.click();
    await page.waitForLoadState('domcontentloaded');

    const lijnKop = page
      .locator('.myBreakHeader')
      .filter({ hasText: new RegExp(`\\(${lijn}-lijn\\)|\\b${lijn}-lijn\\b`, 'i') })
      .first();
    await lijnKop.waitFor({ state: 'visible', timeout: 10000 });
    const lijnLabel = ((await lijnKop.textContent()) || `${lijn}-lijn`).trim();
    const lijnCell = lijnKop.locator('..');

    console.log(`4. Open Spelverdelingen voor ${lijnLabel}...`);
    await lijnCell.locator('button:has-text("Spelverdelingen")').click();
    await page.waitForLoadState('domcontentloaded');

    const pbnInput = page.locator('#P3240_DATA');
    await pbnInput.waitFor({ state: 'attached', timeout: 8000 });
    const basisPbn = decodeHtmlEntities(await pbnInput.getAttribute('value'));
    console.log('   Basis-PBN met spelverdelingen uitgelezen.');

    await page.goBack({ waitUntil: 'domcontentloaded' });
    await lijnKop.waitFor({ state: 'visible', timeout: 10000 });
    console.log(`5. Open Frequentiestaten voor ${lijnLabel}...`);
    await lijnCell.locator('button:has-text("Frequentiestaten")').click();
    await page.waitForLoadState('domcontentloaded');

    const alleFreqKnop = page.locator('button:has-text("Alle Frequentiestaten")').first();
    await alleFreqKnop.waitFor({ state: 'visible', timeout: 8000 });
    await alleFreqKnop.click();
    await page.waitForLoadState('domcontentloaded');
    await page.locator('#report_REP_FREQ_DETAIL table.t-Report-report').waitFor({ state: 'attached', timeout: 8000 });

    const frequentiesPerSpel = await leesFrequentiesUitDom(page, lijn, eigenZoekterm);
    console.log(`   Frequentietabellen geparsed voor ${frequentiesPerSpel.size} spellen.`);

    const pbnHeader = `% PBN 2.1\n% Gegenereerd door MyBridge nbb-fetch-and-enrich (${zittingNaam} - ${lijnLabel})\n`;
    const spelBlokken = basisPbn.split(/(?=\[Board\s+")/);
    const verrijkteBlokken = spelBlokken.map((blok) => {
      const m = blok.match(/\[Board\s+"(\d+)"\]/);
      if (!m) return blok;
      const spelNr = Number(m[1]);
      const rijen = frequentiesPerSpel.get(spelNr);
      if (!rijen) return blok;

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
      const tableRijen = rijen.map(
        (r) =>
          `${r.nzId.padEnd(4)} ${r.owId.padEnd(4)} ${r.contract.padEnd(5)} ${r.declarer} ${r.slagen.padStart(2)} ${r.lead.padEnd(3)} ${r.scoreNz.padStart(6)} ${r.mpNz.padStart(5)} ${r.pctNz.padStart(6)} ${r.note}`
      );
      return `${blok.trim()}\n${spelHeaderUitbreiding}${tableHeader}\n${tableRijen.join('\n')}\n\n`;
    });

    const bestandsNaam =
      explicietUitPad ||
      `${zittingNaam.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')}_${lijn}-lijn.pbn`;
    fs.mkdirSync(path.dirname(path.resolve(bestandsNaam)), { recursive: true });
    fs.writeFileSync(bestandsNaam, pbnHeader + verrijkteBlokken.join(''), 'utf8');
    console.log(`\nKlaar! Verrijkte PBN opgeslagen als: ${bestandsNaam}`);
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('Fout tijdens ophalen/verrijken:', err.message);
  process.exit(1);
});
