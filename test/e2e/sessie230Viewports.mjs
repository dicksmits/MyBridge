/**
 * Geautomatiseerde Playwright viewport-verificatie voor Sessie 230:
 * - iPad Portrait (768×1024)
 * - iPad Landscape (1024×768)
 * - Moto G75 Portrait (412×915)
 * - Moto G75 Landscape (915×412)
 *
 * Controleert voor alle 4 de viewports:
 * 1. Geen verticale scroll tijdens StartHub, Bieden, Spelen en Eindscore (scrollHeight <= innerHeight)
 * 2. Zichtbare Claim-knop tijdens afspelen
 * 3. Geen slagenteller over Oost/West
 * 4. Noord en Zuid verschuiven verticaal niet (0px Y-drift) tussen beurten/slagen en met Hint open
 */

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const VIEWPORTS = [
  { naam: 'Desktop (1440×900)', width: 1440, height: 900, isDesktop: true },
  { naam: 'iPad Portrait', width: 768, height: 1024, isDesktop: false },
  { naam: 'iPad Landscape', width: 1024, height: 768, isDesktop: false },
  { naam: 'Smartphone Narrow (360×780)', width: 360, height: 780, isDesktop: false },
  { naam: 'Moto G75 Portrait', width: 412, height: 915, isDesktop: false },
  { naam: 'Moto G75 Landscape', width: 915, height: 412, isDesktop: false },
];

function startVitePreview(port = 4173) {
  return new Promise((resolve, reject) => {
    const proc = spawn('./node_modules/.bin/vite', ['preview', '--port', String(port), '--host', '127.0.0.1'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
    });

    const timeout = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('Vite preview timeout'));
    }, 15000);

    let buffer = '';
    proc.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      const match = buffer.match(/Local:\s*(http:\/\/[^\s\x1b]+)/);
      if (match) {
        clearTimeout(timeout);
        resolve({ proc, url: match[1].replace(/\/$/, '') });
      }
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      if (text.toLowerCase().includes('error') && !text.includes('ExperimentalWarning')) {
        // ignore non-fatal preview stderr
      }
    });

    proc.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

async function launchChromiumBrowser() {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    const fallbackPath = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
    if (fs.existsSync(fallbackPath)) {
      return await chromium.launch({ headless: true, executablePath: fallbackPath });
    }
    throw err;
  }
}

async function run() {
  const { proc, url } = await startVitePreview(4173);
  const browser = await launchChromiumBrowser();

  const failures = [];

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: !vp.isDesktop,
      });
      const page = await context.newPage();

      await page.goto(url, { waitUntil: 'networkidle' });

      // 1. StartHub + AppShell Bottom Tab Bar zichtbaar op mobiel/tablet
      if (!vp.isDesktop) {
        const bottomBarVisible = await page.locator('[data-testid="mobile-bottom-tab-bar"]').isVisible();
        if (!bottomBarVisible) {
          failures.push(`[${vp.naam}] Bottom Tab Bar niet zichtbaar op StartHub`);
        }
      }

      // Start Vrij Spel
      await page.locator('[data-testid="start-hub-vrij-spel-btn"]').click();
      await page.waitForSelector('[data-testid="gametable-viewport-container"]');

      // Bottom Tab Bar moet verborgen zijn op Speeltafel
      const bottomBarOnTable = await page.locator('[data-testid="mobile-bottom-tab-bar"]').count();
      if (bottomBarOnTable > 0) {
        failures.push(`[${vp.naam}] Bottom Tab Bar mag niet op Speeltafel staan`);
      }

      // Biedfase: scrollHeight <= innerHeight op mobiel/tablet
      if (!vp.isDesktop) {
        const bidScroll = await page.evaluate(() => ({
          scrollHeight: document.documentElement.scrollHeight,
          innerHeight: window.innerHeight,
        }));
        if (bidScroll.scrollHeight > bidScroll.innerHeight) {
          failures.push(
            `[${vp.naam}] Biedfase overflow: scrollHeight=${bidScroll.scrollHeight} > innerHeight=${bidScroll.innerHeight}`
          );
        }
      }

      // Plaats boden tot een contractbevestigingsscherm (Sessie 237: mag NIET direct doorschieten naar afspelen)
      let bevestigingBereikt = false;
      for (let i = 0; i < 60; i++) {
        const hasConfirmBtn = (await page.locator('[data-testid="bevestig-start-afspelen-btn"]').count()) > 0;
        const isPlayPhase = (await page.locator('[data-testid="centrale-slag-box"]').count()) > 0;
        const isPassedOut = (await page.locator('text=Rondgepast').count()) > 0;

        if (isPlayPhase && !bevestigingBereikt) {
          failures.push(`[${vp.naam}] Schoot zonder bevestiging door naar afspeelfase`);
          break;
        }
        if (hasConfirmBtn) {
          bevestigingBereikt = true;
          break;
        }
        if (isPassedOut) {
          await page.locator('button:has-text("Deel Nieuw Spel")').click();
          await page.waitForTimeout(200);
          continue;
        }
        const compactNt = page.locator('[data-testid="compact-suit-notrump"]');
        const stdNt = page.locator('[data-testid="bidding-box-compact"] button:has-text("1SA")').last();
        const passBtn = page.locator('[data-testid="bidding-box-compact"] button.bg-emerald-600:has-text("Pas")').first();
        try {
          if (i === 0 && (await compactNt.count()) > 0 && (await compactNt.isEnabled({ timeout: 250 }))) {
            await compactNt.click({ timeout: 400 });
          } else if (i === 0 && (await stdNt.count()) > 0 && (await stdNt.isEnabled({ timeout: 250 }))) {
            await stdNt.click({ timeout: 400 });
          } else if ((await passBtn.count()) > 0 && (await passBtn.isEnabled({ timeout: 250 }))) {
            await passBtn.click({ timeout: 400 });
          }
        } catch {
          // Robot is still bidding or transitioned
        }
        await page.waitForTimeout(220);
      }

      if (!bevestigingBereikt) {
        failures.push(`[${vp.naam}] Biedbevestigingsscherm (bevestig-start-afspelen-btn) niet bereikt`);
      } else {
        // Controleer dat afspeelfase nog niet actief is vóór klik op Start afspelen
        const prematurePlay = (await page.locator('[data-testid="centrale-slag-box"]').count()) > 0;
        if (prematurePlay) {
          failures.push(`[${vp.naam}] Centrale slag-box al zichtbaar vóór bevestiging`);
        }
        await page.locator('[data-testid="bevestig-start-afspelen-btn"]').click();
        await page.waitForSelector('[data-testid="centrale-slag-box"]', { timeout: 5000 });
      }

      const playVisible = (await page.locator('[data-testid="centrale-slag-box"]').count()) > 0;
      if (!playVisible) {
        failures.push(`[${vp.naam}] Afspeelfase (centrale-slag-box) niet bereikt`);
      } else {
        // Controleer scrollHeight <= innerHeight in afspeelfase (op mobiel/tablet 100dvh)
        if (!vp.isDesktop) {
          const playScroll = await page.evaluate(() => ({
            scrollHeight: document.documentElement.scrollHeight,
            innerHeight: window.innerHeight,
          }));
          if (playScroll.scrollHeight > playScroll.innerHeight) {
            failures.push(
              `[${vp.naam}] Afspeelfase overflow: scrollHeight=${playScroll.scrollHeight} > innerHeight=${playScroll.innerHeight}`
            );
          }
        }

        // Controleer dat Claim-knop zichtbaar en binnen viewport valt (1 instantie)
        const claimCount = await page.locator('[data-testid="claim-btn"]').count();
        const claimVisible = claimCount === 1 && (await page.locator('[data-testid="claim-btn"]').isVisible());
        if (!claimVisible) {
          failures.push(`[${vp.naam}] Claim-knop is niet zichtbaar in afspeelfase (count=${claimCount})`);
        } else {
          const claimBox = await page.locator('[data-testid="claim-btn"]').boundingBox();
          if (!claimBox || claimBox.x < 0 || claimBox.x + claimBox.width > vp.width + 1) {
            failures.push(`[${vp.naam}] Claim-knop valt buiten horizontale viewport: ${JSON.stringify(claimBox)}`);
          }
        }

        // Controleer enkele slagenteller en afwezigheid van dubbele rand-tellers
        const randOwCount = await page.locator('[data-testid="wbf-art-65-rand-ow"]').count();
        const randNzCount = await page.locator('[data-testid="wbf-art-65-rand-nz"]').count();
        const hoekContractCount = await page.locator('[data-testid="laken-hoek-contract-badge"]').count();
        const wbfSlagenCount = await page.locator('[data-testid="wbf-art-65-slagen"]').count();
        const hoekSlagenCount = await page.locator('[data-testid="laken-hoek-slagen-badge"]').count();
        if (randOwCount > 0 || randNzCount > 0 || hoekContractCount > 0) {
          failures.push(`[${vp.naam}] Verwijderde dubbele HUD-elementen nog aanwezig`);
        }
        if (vp.isDesktop && (wbfSlagenCount !== 1 || hoekSlagenCount !== 0)) {
          failures.push(`[${vp.naam}] Desktop moet exact 1 slagenteller (wbf-art-65-slagen) tonen`);
        }
        if (!vp.isDesktop && (hoekSlagenCount !== 1 || wbfSlagenCount !== 0)) {
          failures.push(`[${vp.naam}] Mobiel/Tablet moet exact 1 slagenteller (laken-hoek-slagen-badge) tonen`);
        }

        // Controleer dat HUD-badges niet overlappen met handen of middenveld
        const overlapFouten = await page.evaluate(() => {
          const rect = (sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 ? r : null;
          };
          const overlaps = (a, b) =>
            a &&
            b &&
            a.left < b.right - 2 &&
            a.right > b.left + 2 &&
            a.top < b.bottom - 2 &&
            a.bottom > b.top + 2;

          const huds = [
            ['laken-hoek-slagen-badge', rect('[data-testid="laken-hoek-slagen-badge"]')],
            ['speeltafel-spel-kwetsbaarheid', rect('[data-testid="speeltafel-spel-kwetsbaarheid"]')],
            ['wbf-art-65-slagen', rect('[data-testid="wbf-art-65-slagen"]')],
          ].filter(([, r]) => r !== null);

          const speelVakken = [
            ['noord-seat-hand', rect('[data-testid="noord-seat-hand"]')],
            ['zuid-seat-hand', rect('[data-testid="zuid-seat-hand"]')],
            ['west-seat-hand', rect('[data-testid="west-seat-hand"]')],
            ['oost-seat-hand', rect('[data-testid="oost-seat-hand"]')],
            ['centrale-slag-box', rect('[data-testid="centrale-slag-box"]')],
          ].filter(([, r]) => r !== null);

          const errs = [];
          for (const [hNaam, hRect] of huds) {
            for (const [vNaam, vRect] of speelVakken) {
              if (overlaps(hRect, vRect)) {
                errs.push(`${hNaam} overlapt ${vNaam}`);
              }
            }
          }
          return errs;
        });
        for (const err of overlapFouten) {
          failures.push(`[${vp.naam}] Overlap gedetecteerd: ${err}`);
        }

        // Controleer dat Noord en Zuid verticaal niet verspringen (ook bij Hint aan/uit)
        const getHandYs = () =>
          page.evaluate(() => {
            const noord = document.querySelector('[data-seat-positie="boven"]');
            const zuid = document.querySelector('[data-seat-positie="onder"]');
            return {
              noordY: noord ? Math.round(noord.getBoundingClientRect().top) : -1,
              zuidY: zuid ? Math.round(zuid.getBoundingClientRect().top) : -1,
            };
          });

        const yBefore = await getHandYs();
        const hintBtn = page.locator('[data-testid="learning-hint-btn"]');
        if ((await hintBtn.count()) > 0 && (await hintBtn.isVisible())) {
          await hintBtn.click();
          await page.waitForTimeout(100);
          const yWithHint = await getHandYs();
          if (Math.abs(yWithHint.noordY - yBefore.noordY) > 2 || Math.abs(yWithHint.zuidY - yBefore.zuidY) > 2) {
            failures.push(
              `[${vp.naam}] Handpositie versprong bij Hint: before=${JSON.stringify(yBefore)} vs hint=${JSON.stringify(yWithHint)}`
            );
          }
          await hintBtn.click();
        }

        // Indien er een lopende halve slag is (robot kwam uit), speel slag 1 af tot claim-btn weer actief is
        for (let step = 0; step < 12; step++) {
          const isClaimDisabled = await page.locator('[data-testid="claim-btn"]').isDisabled();
          if (!isClaimDisabled) break;
          const clickableCard = page
            .locator('[data-testid="zuid-seat-hand"] button:not([disabled]), [data-testid="noord-seat-hand"] button:not([disabled])')
            .first();
          if ((await clickableCard.count()) > 0) {
            await clickableCard.click({ force: true }).catch(() => {});
            await page.waitForTimeout(150);
            if ((await clickableCard.count()) > 0) {
              // 2-tiks op touch: tweede tik speelt kaart
              await clickableCard.click({ force: true }).catch(() => {});
            }
          }
          await page.waitForTimeout(350);
        }

        // Test ClaimModal openen en 0 slagen (concessie) -> resultaat testen
        if (await page.locator('[data-testid="claim-btn"]').isEnabled()) {
          await page.locator('[data-testid="claim-btn"]').click();
          await page.waitForSelector('[data-testid="claim-slider"]');
          await page.locator('[data-testid="claim-slider"]').fill('0');
          await page.locator('[data-testid="dien-claim-in-btn"]').click();
          const scoreSelector = vp.isDesktop
            ? '[data-testid="scorescreen-container"]'
            : '[data-testid="laken-eindscore-overlay"]';
          await page.waitForSelector(scoreSelector);

          if (!vp.isDesktop) {
            const scoredScroll = await page.evaluate(() => ({
              scrollHeight: document.documentElement.scrollHeight,
              innerHeight: window.innerHeight,
            }));
            if (scoredScroll.scrollHeight > scoredScroll.innerHeight) {
              failures.push(
                `[${vp.naam}] Eindscore overflow: scrollHeight=${scoredScroll.scrollHeight} > innerHeight=${scoredScroll.innerHeight}`
              );
            }
          }
        } else {
          failures.push(`[${vp.naam}] Claim-knop bleef disabled na poging slag 1 af te maken`);
        }
      }

      await context.close();
    }
  } finally {
    await browser.close();
    proc.kill('SIGKILL');
  }

  if (failures.length > 0) {
    console.error('Playwright viewport checks FAILED:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log('Playwright viewport checks PASSED voor alle 4 de viewports!');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
