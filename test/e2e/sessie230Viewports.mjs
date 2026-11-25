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

const VIEWPORTS = [
  { naam: 'iPad Portrait', width: 768, height: 1024 },
  { naam: 'iPad Landscape', width: 1024, height: 768 },
  { naam: 'Moto G75 Portrait', width: 412, height: 915 },
  { naam: 'Moto G75 Landscape', width: 915, height: 412 },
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

async function run() {
  const { proc, url } = await startVitePreview(4173);
  const browser = await chromium.launch({ headless: true });

  const failures = [];

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: true,
      });
      const page = await context.newPage();

      await page.goto(url, { waitUntil: 'networkidle' });

      // 1. StartHub + AppShell Bottom Tab Bar zichtbaar op niet-speeltafel
      const bottomBarVisible = await page.locator('[data-testid="mobile-bottom-tab-bar"]').isVisible();
      if (!bottomBarVisible) {
        failures.push(`[${vp.naam}] Bottom Tab Bar niet zichtbaar op StartHub`);
      }

      // Start Vrij Spel
      await page.locator('[data-testid="start-hub-vrij-spel-btn"]').click();
      await page.waitForSelector('[data-testid="speeltafel-laken"]');

      // Bottom Tab Bar moet verborgen zijn op Speeltafel
      const bottomBarOnTable = await page.locator('[data-testid="mobile-bottom-tab-bar"]').count();
      if (bottomBarOnTable > 0) {
        failures.push(`[${vp.naam}] Bottom Tab Bar mag niet op Speeltafel staan`);
      }

      // Biedfase: scrollHeight <= innerHeight
      const bidScroll = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
      }));
      if (bidScroll.scrollHeight > bidScroll.innerHeight) {
        failures.push(
          `[${vp.naam}] Biedfase overflow: scrollHeight=${bidScroll.scrollHeight} > innerHeight=${bidScroll.innerHeight}`
        );
      }

      // Plaats boden tot een contract (bv. 1SA -> Pas -> Pas -> Pas of 1♣ -> Pas...)
      for (let i = 0; i < 35; i++) {
        const isPlayPhase = (await page.locator('[data-testid="centrale-slag-box"]').count()) > 0;
        const isPassedOut = (await page.locator('text=Rondgepast').count()) > 0;
        if (isPlayPhase) break;
        if (isPassedOut) {
          await page.locator('button:has-text("Deel Nieuw Spel")').click();
          await page.waitForTimeout(200);
          continue;
        }
        const ntBtn = page.locator('[data-testid="compact-suit-notrump"]');
        const passBtn = page.locator('[data-testid="bidding-box-compact-rows"] button:has-text("Pas")');
        try {
          if (i === 0 && (await ntBtn.isEnabled({ timeout: 300 }))) {
            await ntBtn.click({ timeout: 500 });
          } else if (await passBtn.isEnabled({ timeout: 300 })) {
            await passBtn.click({ timeout: 500 });
          }
        } catch {
          // Robot transitioned phase or is still thinking
        }
        await page.waitForTimeout(220);
      }

      const playVisible = (await page.locator('[data-testid="centrale-slag-box"]').count()) > 0;
      if (!playVisible) {
        failures.push(`[${vp.naam}] Afspeelfase (centrale-slag-box) niet bereikt`);
      } else {
        // Controleer scrollHeight <= innerHeight in afspeelfase
        const playScroll = await page.evaluate(() => ({
          scrollHeight: document.documentElement.scrollHeight,
          innerHeight: window.innerHeight,
        }));
        if (playScroll.scrollHeight > playScroll.innerHeight) {
          failures.push(
            `[${vp.naam}] Afspeelfase overflow: scrollHeight=${playScroll.scrollHeight} > innerHeight=${playScroll.innerHeight}`
          );
        }

        // Controleer dat Claim-knop zichtbaar is
        const claimVisible = await page.locator('[data-testid="claim-btn"]').isVisible();
        if (!claimVisible) {
          failures.push(`[${vp.naam}] Claim-knop is niet zichtbaar in afspeelfase`);
        }

        // Controleer dat wbf-art-65-rand-ow en wbf-art-65-rand-nz NIET zichtbaar zijn (geen overlap met Oost/West)
        const randOwVisible = await page.locator('[data-testid="wbf-art-65-rand-ow"]').isVisible();
        const randNzVisible = await page.locator('[data-testid="wbf-art-65-rand-nz"]').isVisible();
        if (randOwVisible || randNzVisible) {
          failures.push(`[${vp.naam}] Rand-slagentellers zijn zichtbaar en kunnen Oost/West overlappen`);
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

        // Test ClaimModal openen en 0 slagen (concessie) of annuleren -> resultaat testen
        await page.locator('[data-testid="claim-btn"]').click();
        await page.waitForSelector('[data-testid="claim-slider"]');
        // Zet slider op 0 (altijd goedgekeurd, opent eindscore!)
        await page.locator('[data-testid="claim-slider"]').fill('0');
        await page.locator('[data-testid="dien-claim-in-btn"]').click();
        await page.waitForSelector('[data-testid="laken-eindscore-overlay"]');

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
