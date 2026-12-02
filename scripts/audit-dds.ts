import fs from 'node:fs';
import path from 'node:path';
import {
  berekenExacteDdsMatrixAsync,
  berekenDDS,
  berekenDDSSync,
} from '../src/engine/double-dummy';
import {
  evalueerClaim,
  berekenGarandeerdeSlagen,
} from '../src/engine/bridge/claimEngine';
import {
  isWasmAvailable,
  loadDdsWasmModule,
  isDdsEnvironmentSupported,
  getDdsMatrixCacheSize,
  clearDdsMatrixCache,
} from '../src/engine/wasm/ddsLoader';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import type { Denominatie } from '../src/types/double-dummy';

type Kwetsbaarheid = 'geen' | 'nz' | 'ow' | 'beiden';

interface ParsedRegressionCase {
  id: string;
  bronBestand: string;
  categorie: 'afspel' | 'tegenspel' | 'overig';
  formaat: 'pbn' | 'json';
  beschrijving: string;
  troef: Denominatie;
  contractNiveau?: number;
  leider: Speler;
  aanZet: Speler;
  kwetsbaar: Kwetsbaarheid;
  begindeal: Deal;
  resterendeHanden: Deal;
  gespeeldeKaartenAantal: number;
  reedsBehaaldeSlagen: { ns: number; ew: number };
  verwachteClaimSlagen?: number;
  verbodenClaimSlagen?: number;
  notitieTekst?: string;
}

const VOLGENDE_SPELER: Record<Speler, Speler> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const SPELER_UIT_LETTER: Record<string, Speler> = {
  N: 'north',
  E: 'east',
  O: 'east',
  S: 'south',
  Z: 'south',
  W: 'west',
};

const RANG_UIT_TEKEN: Record<string, Rang> = {
  A: Rang.Aas,
  K: Rang.Heer,
  H: Rang.Heer,
  Q: Rang.Vrouw,
  V: Rang.Vrouw,
  J: Rang.Boer,
  B: Rang.Boer,
  T: Rang.Tien,
  '10': Rang.Tien,
  '9': Rang.Negen,
  '8': Rang.Acht,
  '7': Rang.Zeven,
  '6': Rang.Zes,
  '5': Rang.Vijf,
  '4': Rang.Vier,
  '3': Rang.Drie,
  '2': Rang.Twee,
};

function maakKaart(kleur: Kleur, rang: Rang): Kaart {
  return {
    kleur,
    rang,
    id: `${kleur}-${rang}`,
  };
}

function kloonDeal(deal: Deal): Deal {
  return {
    north: [...(deal.north ?? [])],
    east: [...(deal.east ?? [])],
    south: [...(deal.south ?? [])],
    west: [...(deal.west ?? [])],
  };
}

function parseKwetsbaar(raw?: string): Kwetsbaarheid {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'all' || v === 'both' || v === 'beiden') return 'beiden';
  if (v === 'ns' || v === 'n/s' || v === 'nz') return 'nz';
  if (v === 'ew' || v === 'e/w' || v === 'ow') return 'ow';
  return 'geen';
}

function parseContract(raw?: string): { troef: Denominatie; niveau?: number } {
  const cleaned = (raw ?? '').trim().toUpperCase();
  const match = cleaned.match(/^([1-7])(NT|SA|S|H|D|C)$/);
  if (!match) {
    return { troef: 'sans_atout' };
  }
  const niveau = Number(match[1]);
  const denomCode = match[2];
  let troef: Denominatie = 'sans_atout';
  if (denomCode === 'S') troef = Kleur.Schoppen;
  else if (denomCode === 'H') troef = Kleur.Harten;
  else if (denomCode === 'D') troef = Kleur.Ruiten;
  else if (denomCode === 'C') troef = Kleur.Klaveren;
  return { troef, niveau };
}

function parseHandString(handSpec: string): Kaart[] {
  const parts = handSpec.trim().split('.');
  const kleuren: Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];
  const kaarten: Kaart[] = [];

  for (let i = 0; i < 4; i++) {
    const kleur = kleuren[i];
    const rangsStr = (parts[i] ?? '').trim();
    let idx = 0;
    while (idx < rangsStr.length) {
      if (rangsStr.slice(idx, idx + 2) === '10') {
        kaarten.push(maakKaart(kleur, Rang.Tien));
        idx += 2;
        continue;
      }
      const ch = rangsStr[idx].toUpperCase();
      const rang = RANG_UIT_TEKEN[ch];
      if (rang) {
        kaarten.push(maakKaart(kleur, rang));
      }
      idx += 1;
    }
  }
  return kaarten;
}

function parsePbnDealTag(tagValue: string): Deal {
  const trimmed = tagValue.trim();
  const colonIdx = trimmed.indexOf(':');
  const startSpeler: Speler =
    colonIdx > 0
      ? SPELER_UIT_LETTER[trimmed.slice(0, colonIdx).trim().toUpperCase()] ?? 'north'
      : 'north';
  const handsPart = colonIdx >= 0 ? trimmed.slice(colonIdx + 1).trim() : trimmed;
  const rawHands = handsPart.split(/\s+/);

  const deal: Deal = { north: [], east: [], south: [], west: [] };
  let current: Speler = startSpeler;
  for (const h of rawHands) {
    if (!h) continue;
    deal[current] = parseHandString(h);
    current = VOLGENDE_SPELER[current];
  }
  return deal;
}

function parseKaartToken(token: string): { kleur: Kleur; rang: Rang } | null {
  const clean = token.trim().toUpperCase();
  if (clean.length < 2 || clean === '*' || clean === '-') return null;
  const suitChar = clean[0];
  const rankPart = clean.slice(1);
  let kleur: Kleur | null = null;
  if (suitChar === 'S') kleur = Kleur.Schoppen;
  else if (suitChar === 'H') kleur = Kleur.Harten;
  else if (suitChar === 'D') kleur = Kleur.Ruiten;
  else if (suitChar === 'C') kleur = Kleur.Klaveren;
  if (!kleur) return null;

  const rang = RANG_UIT_TEKEN[rankPart];
  if (!rang) return null;
  return { kleur, rang };
}

function verwijderKaartUitHand(hand: Kaart[], kleur: Kleur, rang: Rang): Kaart[] {
  const idx = hand.findIndex((k) => k.kleur === kleur && k.rang === rang);
  if (idx === -1) return hand;
  const copy = [...hand];
  copy.splice(idx, 1);
  return copy;
}

function pasGespeeldeKaartenToe(
  begindeal: Deal,
  playStartSpeler: Speler,
  playTokens: string[],
  troef: Denominatie,
  maxTokensToApply?: number
): {
  resterendeHanden: Deal;
  aanZet: Speler;
  gespeeldeKaartenAantal: number;
  slagenNs: number;
  slagenEw: number;
} {
  const handen = kloonDeal(begindeal);
  let huidigeSpeler = playStartSpeler;
  let gespeeld = 0;
  let slagenNs = 0;
  let slagenEw = 0;

  let besteKaart: { speler: Speler; kleur: Kleur; rangWaarde: number } | null = null;
  let kaartenInHuidigeSlag = 0;

  const rangScore: Record<Rang, number> = {
    [Rang.Aas]: 14,
    [Rang.Heer]: 13,
    [Rang.Vrouw]: 12,
    [Rang.Boer]: 11,
    [Rang.Tien]: 10,
    [Rang.Negen]: 9,
    [Rang.Acht]: 8,
    [Rang.Zeven]: 7,
    [Rang.Zes]: 6,
    [Rang.Vijf]: 5,
    [Rang.Vier]: 4,
    [Rang.Drie]: 3,
    [Rang.Twee]: 2,
  };

  for (const tok of playTokens) {
    if (typeof maxTokensToApply === 'number' && gespeeld >= maxTokensToApply) {
      break;
    }
    const parsed = parseKaartToken(tok);
    if (!parsed) continue;

    if (kaartenInHuidigeSlag === 0) {
      besteKaart = {
        speler: huidigeSpeler,
        kleur: parsed.kleur,
        rangWaarde: rangScore[parsed.rang],
      };
    } else if (besteKaart) {
      const besteIsTroef = troef !== 'sans_atout' && besteKaart.kleur === troef;
      const kandidaatIsTroef = troef !== 'sans_atout' && parsed.kleur === troef;
      const isBetereKaart =
        (kandidaatIsTroef && !besteIsTroef) ||
        (kandidaatIsTroef &&
          besteIsTroef &&
          rangScore[parsed.rang] > besteKaart.rangWaarde) ||
        (!besteIsTroef &&
          parsed.kleur === besteKaart.kleur &&
          rangScore[parsed.rang] > besteKaart.rangWaarde);
      if (isBetereKaart) {
        besteKaart = {
          speler: huidigeSpeler,
          kleur: parsed.kleur,
          rangWaarde: rangScore[parsed.rang],
        };
      }
    }

    handen[huidigeSpeler] = verwijderKaartUitHand(
      handen[huidigeSpeler],
      parsed.kleur,
      parsed.rang
    );
    gespeeld += 1;
    kaartenInHuidigeSlag += 1;

    if (kaartenInHuidigeSlag === 4 && besteKaart) {
      const winnaar = besteKaart.speler;
      if (winnaar === 'north' || winnaar === 'south') slagenNs += 1;
      else slagenEw += 1;
      huidigeSpeler = winnaar;
      kaartenInHuidigeSlag = 0;
      besteKaart = null;
    } else {
      huidigeSpeler = VOLGENDE_SPELER[huidigeSpeler];
    }
  }

  return {
    resterendeHanden: handen,
    aanZet: huidigeSpeler,
    gespeeldeKaartenAantal: gespeeld,
    slagenNs,
    slagenEw,
  };
}

function parsePbnFile(
  filePath: string,
  categorie: ParsedRegressionCase['categorie']
): ParsedRegressionCase | null {
  const content = fs.readFileSync(filePath, 'utf8');
  const tags: Record<string, string> = {};
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^\[([A-Za-z0-9_]+)\s+"(.*)"\]\s*$/);
    if (m) {
      tags[m[1]] = m[2];
    }
  }

  if (!tags.Deal) return null;

  const begindeal = parsePbnDealTag(tags.Deal);
  const { troef, niveau } = parseContract(tags.Contract);
  const leider: Speler =
    SPELER_UIT_LETTER[(tags.Declarer ?? 'N').trim().toUpperCase()] ?? 'north';
  const kwetsbaar = parseKwetsbaar(tags.Vulnerable);

  const playSectionMatch = content.match(/\[Play\s+"([NESWZO])"\]\s*([\s\S]*?)(?:\n\*|\n\{|$)/i);
  const playStartSpeler: Speler = playSectionMatch
    ? SPELER_UIT_LETTER[playSectionMatch[1].toUpperCase()] ?? leider
    : leider;
  const playTokens = playSectionMatch
    ? playSectionMatch[2]
        .split(/\s+/)
        .map((s) => s.trim())
        .filter((s) => s && s !== '*')
    : [];

  const noteMatch = content.match(/\{([\s\S]*?)\}\s*$/);
  const notitieTekst = noteMatch ? noteMatch[1].trim() : undefined;

  const verwachtMatch = notitieTekst?.match(/Verwacht:\s*Claim\s+(\d+)\s+slag(?:en)?/i);
  const verbodenMatch = notitieTekst?.match(/Verboden:\s*Claim(?:en)?\s+(\d+)\s+slag(?:en)?/i);

  const verwachteClaimSlagen = verwachtMatch ? Number(verwachtMatch[1]) : undefined;
  const verbodenClaimSlagen = verbodenMatch ? Number(verbodenMatch[1]) : undefined;

  let maxTokensToApply: number | undefined;
  const maxClaimSlagen = Math.max(verbodenClaimSlagen ?? 0, verwachteClaimSlagen ?? 0);
  if (playTokens.length >= 52 && maxClaimSlagen > 0 && maxClaimSlagen < 13) {
    const gespeeldeSlagenOpClaimMoment = 13 - maxClaimSlagen;
    maxTokensToApply = gespeeldeSlagenOpClaimMoment * 4;
  }

  const afterPlay = pasGespeeldeKaartenToe(
    begindeal,
    playStartSpeler,
    playTokens,
    troef,
    maxTokensToApply
  );
  const relPath = path.relative(process.cwd(), filePath);
  const baseName = path.basename(filePath, '.pbn');

  return {
    id: `${categorie}/${baseName}`,
    bronBestand: relPath,
    categorie,
    formaat: 'pbn',
    beschrijving:
      tags.Board
        ? `Bord ${tags.Board} (${tags.Contract ?? '?'}) — ${baseName}`
        : baseName,
    troef,
    contractNiveau: niveau,
    leider,
    aanZet: afterPlay.aanZet,
    kwetsbaar,
    begindeal,
    resterendeHanden: afterPlay.resterendeHanden,
    gespeeldeKaartenAantal: afterPlay.gespeeldeKaartenAantal,
    reedsBehaaldeSlagen: { ns: afterPlay.slagenNs, ew: afterPlay.slagenEw },
    verwachteClaimSlagen,
    verbodenClaimSlagen,
    notitieTekst,
  };
}

function parseJsonCaseFile(
  filePath: string,
  categorie: ParsedRegressionCase['categorie']
): ParsedRegressionCase | null {
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!raw || typeof raw !== 'object') return null;

    const dealSource = raw.resterendeHanden ?? raw.deal ?? raw.begindeal;
    if (!dealSource || typeof dealSource !== 'object') return null;

    const begindeal: Deal = {
      north: Array.isArray(dealSource.north) ? dealSource.north : [],
      east: Array.isArray(dealSource.east) ? dealSource.east : [],
      south: Array.isArray(dealSource.south) ? dealSource.south : [],
      west: Array.isArray(dealSource.west) ? dealSource.west : [],
    };

    const { troef, niveau } = parseContract(raw.contract ?? raw.troef);
    const leider: Speler =
      SPELER_UIT_LETTER[String(raw.leider ?? raw.declarer ?? 'N').toUpperCase()] ??
      (raw.leider as Speler) ??
      'north';
    const aanZet: Speler =
      SPELER_UIT_LETTER[String(raw.aanZet ?? leider).toUpperCase()] ??
      (raw.aanZet as Speler) ??
      leider;

    const relPath = path.relative(process.cwd(), filePath);
    const baseName = path.basename(filePath, '.json');

    return {
      id: `${categorie}/${baseName}`,
      bronBestand: relPath,
      categorie,
      formaat: 'json',
      beschrijving: raw.beschrijving ?? raw.titel ?? baseName,
      troef,
      contractNiveau: niveau,
      leider,
      aanZet,
      kwetsbaar: parseKwetsbaar(raw.kwetsbaar ?? raw.vulnerable),
      begindeal,
      resterendeHanden: kloonDeal(begindeal),
      gespeeldeKaartenAantal: Number(raw.gespeeldeKaartenAantal ?? 0),
      reedsBehaaldeSlagen: {
        ns: Number(raw.reedsBehaaldeSlagen?.ns ?? 0),
        ew: Number(raw.reedsBehaaldeSlagen?.ew ?? 0),
      },
      verwachteClaimSlagen:
        typeof raw.verwachteClaimSlagen === 'number' ? raw.verwachteClaimSlagen : undefined,
      verbodenClaimSlagen:
        typeof raw.verbodenClaimSlagen === 'number' ? raw.verbodenClaimSlagen : undefined,
      notitieTekst: typeof raw.notitie === 'string' ? raw.notitie : undefined,
    };
  } catch {
    return null;
  }
}

function laadRegressieCases(): ParsedRegressionCase[] {
  const dirs: Array<{ dir: string; categorie: ParsedRegressionCase['categorie'] }> = [
    { dir: path.resolve(process.cwd(), 'test/ai-regressie/afspel'), categorie: 'afspel' },
    { dir: path.resolve(process.cwd(), 'test/ai-regressie/tegenspel'), categorie: 'tegenspel' },
  ];

  const cases: ParsedRegressionCase[] = [];
  for (const { dir, categorie } of dirs) {
    if (!fs.existsSync(dir)) continue;
    const entries = fs.readdirSync(dir).sort();
    for (const entry of entries) {
      const fullPath = path.join(dir, entry);
      if (!fs.statSync(fullPath).isFile()) continue;
      if (entry.endsWith('.pbn')) {
        const parsed = parsePbnFile(fullPath, categorie);
        if (parsed) cases.push(parsed);
      } else if (entry.endsWith('.json')) {
        const parsed = parseJsonCaseFile(fullPath, categorie);
        if (parsed) cases.push(parsed);
      }
    }
  }
  return cases;
}

function measureMs<T>(fn: () => T): { result: T; durationMs: number } {
  const start = performance.now();
  const result = fn();
  return { result, durationMs: Number((performance.now() - start).toFixed(2)) };
}

async function measureAsyncMs<T>(fn: () => Promise<T>): Promise<{ result: T; durationMs: number }> {
  const start = performance.now();
  const result = await fn();
  return { result, durationMs: Number((performance.now() - start).toFixed(2)) };
}

async function main() {
  const cases = laadRegressieCases();
  const envSupportedDefault = isDdsEnvironmentSupported();
  const envSupportedIgnoreNode = isDdsEnvironmentSupported({ ignoreNodeCheck: true });
  const wasmAvailableDefault = await isWasmAvailable();
  const wasmAvailableIgnoreNode = await isWasmAvailable({ ignoreNodeCheck: true });
  const wasmModule = wasmAvailableIgnoreNode
    ? await loadDdsWasmModule({ ignoreNodeCheck: true })
    : null;
  const activeRuntime = wasmModule ? 'C++ (WASM)' : 'TypeScript (fallback/sync)';

  const claimReports = [];
  for (const c of cases) {
    const claimendePartij: 'NS' | 'EW' =
      c.aanZet === 'north' || c.aanZet === 'south' ? 'NS' : 'EW';

    const kandidaten: Array<{ label: string; slagen: number; verwachtGoedgekeurd?: boolean }> = [];
    if (typeof c.verbodenClaimSlagen === 'number') {
      kandidaten.push({
        label: 'verboden-claim',
        slagen: c.verbodenClaimSlagen,
        verwachtGoedgekeurd: false,
      });
    }
    if (typeof c.verwachteClaimSlagen === 'number') {
      kandidaten.push({
        label: 'verwachte-claim',
        slagen: c.verwachteClaimSlagen,
        verwachtGoedgekeurd: true,
      });
    }
    if (kandidaten.length === 0) {
      const restLen = Math.max(
        0,
        ...(['north', 'east', 'south', 'west'] as Speler[]).map(
          (s) => (c.resterendeHanden[s] ?? []).length
        )
      );
      kandidaten.push({
        label: 'resterende-slagen-probe',
        slagen: restLen,
      });
    }

    for (const probe of kandidaten) {
      const defaultRun = measureMs(() =>
        evalueerClaim({
          resterendeHanden: c.resterendeHanden,
          troef: c.troef,
          claimendeSpeler: c.aanZet,
          aanZet: c.aanZet,
          geclaimdeSlagen: probe.slagen,
          reedsBehaaldeSlagen: c.reedsBehaaldeSlagen,
          taal: 'nl',
        })
      );

      const relaxedRun = measureMs(() =>
        evalueerClaim({
          resterendeHanden: c.resterendeHanden,
          troef: c.troef,
          claimendeSpeler: c.aanZet,
          aanZet: c.aanZet,
          geclaimdeSlagen: probe.slagen,
          reedsBehaaldeSlagen: c.reedsBehaaldeSlagen,
          taal: 'nl',
          maxSteps: 500_000,
          maxDurationMs: 2_000,
        })
      );

      const guaranteedDefault = berekenGarandeerdeSlagen(
        c.resterendeHanden,
        c.troef,
        claimendePartij,
        c.aanZet
      );
      const guaranteedRelaxed = berekenGarandeerdeSlagen(
        c.resterendeHanden,
        c.troef,
        claimendePartij,
        c.aanZet,
        { maxSteps: 500_000, maxDurationMs: 2_000 }
      );

      const budgetMismatch =
        defaultRun.result.isGoedgekeurd !== relaxedRun.result.isGoedgekeurd ||
        defaultRun.result.ddsGarandeertSlagen !== relaxedRun.result.ddsGarandeertSlagen;

      const expectationMismatch =
        typeof probe.verwachtGoedgekeurd === 'boolean' &&
        defaultRun.result.isGoedgekeurd !== probe.verwachtGoedgekeurd;

      claimReports.push({
        id: c.id,
        bronBestand: c.bronBestand,
        gespeeldeKaartenAantal: c.gespeeldeKaartenAantal,
        probeLabel: probe.label,
        geclaimdeSlagen: probe.slagen,
        verwachtGoedgekeurd: probe.verwachtGoedgekeurd ?? null,
        default: {
          goedgekeurd: defaultRun.result.isGoedgekeurd,
          reden: defaultRun.result.reden,
          ddsGarandeertSlagen: defaultRun.result.ddsGarandeertSlagen,
          guaranteedHelper: guaranteedDefault,
          durationMs: defaultRun.durationMs,
        },
        relaxedBudget: {
          goedgekeurd: relaxedRun.result.isGoedgekeurd,
          reden: relaxedRun.result.reden,
          ddsGarandeertSlagen: relaxedRun.result.ddsGarandeertSlagen,
          guaranteedHelper: guaranteedRelaxed,
          durationMs: relaxedRun.durationMs,
        },
        budgetMismatch,
        expectationMismatch,
      });
    }
  }

  clearDdsMatrixCache();
  const matrixReports = [];
  for (const c of cases) {
    const handLengths = [
      (c.begindeal.north ?? []).length,
      (c.begindeal.east ?? []).length,
      (c.begindeal.south ?? []).length,
      (c.begindeal.west ?? []).length,
    ];
    const isFullDeal = handLengths.every((len) => len === 13);

    if (!isFullDeal) {
      matrixReports.push({
        id: c.id,
        bronBestand: c.bronBestand,
        categorie: c.categorie,
        troef: c.troef,
        handLengths,
        skippedReason: 'non-13-card-begin-deal',
      });
      continue;
    }

    const asyncMatrixCold = await measureAsyncMs(() =>
      berekenExacteDdsMatrixAsync(c.begindeal, {
        allowNodeWasm: Boolean(wasmModule),
      })
    );
    const asyncMatrixWarm = await measureAsyncMs(() =>
      berekenExacteDdsMatrixAsync(c.begindeal, {
        allowNodeWasm: Boolean(wasmModule),
      })
    );
    const syncMatrix = measureMs(() => berekenDDSSync(c.begindeal, c.troef));
    const asyncTroef = await measureAsyncMs(() => berekenDDS(c.begindeal, c.troef));

    const declarerTricksAsync = asyncMatrixCold.result.matrix.slagen[c.leider][c.troef];
    const declarerTricksSync = syncMatrix.result.volledigeMatrix.slagen[c.leider][c.troef];
    const ddsTricksForDeclarer = declarerTricksAsync;
    const nsTricksAsync =
      c.leider === 'north' || c.leider === 'south'
        ? declarerTricksAsync
        : 13 - declarerTricksAsync;
    const nsTricksSync =
      c.leider === 'north' || c.leider === 'south'
        ? declarerTricksSync
        : 13 - declarerTricksSync;

    matrixReports.push({
      id: c.id,
      bronBestand: c.bronBestand,
      categorie: c.categorie,
      troef: c.troef,
      contractNiveau: c.contractNiveau ?? null,
      leider: c.leider,
      aanZetNaPlay: c.aanZet,
      gespeeldeKaartenAantal: c.gespeeldeKaartenAantal,
      asyncBronCold: asyncMatrixCold.result.bron,
      asyncBronWarm: asyncMatrixWarm.result.bron,
      asyncColdDurationMs: asyncMatrixCold.durationMs,
      asyncWarmDurationMs: asyncMatrixWarm.durationMs,
      syncDurationMs: syncMatrix.durationMs,
      asyncTroefDurationMs: asyncTroef.durationMs,
      ddsTricksForDeclarer,
      nsTricksAsync,
      nsTricksSync,
      syncMatrixMismatch: declarerTricksAsync !== declarerTricksSync,
    });
  }

  const claimBudgetMismatches = claimReports.filter((r) => r.budgetMismatch).length;
  const claimExpectationMismatches = claimReports.filter((r) => r.expectationMismatch).length;

  const report = {
    timestamp: new Date().toISOString(),
    platform: {
      os: process.platform,
      arch: process.arch,
      nodeVersion: process.versions?.node ?? null,
      cwd: process.cwd(),
    },
    ddsRuntime: {
      activeRuntime,
      envSupportedDefault,
      envSupportedIgnoreNode,
      wasmAvailableDefault,
      wasmAvailableIgnoreNode,
      wasmLoaded: Boolean(wasmModule),
      cacheSize: getDdsMatrixCacheSize(),
    },
    samenvatting: {
      totaalBestanden: cases.length,
      claimChecks: claimReports.length,
      claimBudgetMismatches,
      claimExpectationMismatches,
      maxClaimDurationMs: Math.max(
        0,
        ...claimReports.map((r) => Math.max(r.default.durationMs, r.relaxedBudget.durationMs))
      ),
      maxAsyncColdMatrixMs: Math.max(0, ...matrixReports.map((m) => m.asyncColdDurationMs ?? 0)),
      maxAsyncWarmMatrixMs: Math.max(0, ...matrixReports.map((m) => m.asyncWarmDurationMs ?? 0)),
      maxSyncMatrixMs: Math.max(0, ...matrixReports.map((m) => m.syncDurationMs ?? 0)),
    },
    claims: claimReports,
    matrices: matrixReports,
  };

  const outDir = path.resolve(process.cwd(), 'tmp');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'dds-audit-latest.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');

  console.log('=== DDS AUDIT SAMENVATTING ===');
  console.log(
    `Runtime: ${report.ddsRuntime.activeRuntime} (WASM default: ${wasmAvailableDefault}, WASM ignoreNodeCheck: ${wasmAvailableIgnoreNode}, geladen: ${report.ddsRuntime.wasmLoaded})`
  );
  console.log(
    `Bestanden: ${report.samenvatting.totaalBestanden} | Claim-checks: ${report.samenvatting.claimChecks}`
  );
  console.log(
    `Claim-budgetverschillen: ${claimBudgetMismatches} | Claim-verwachtingsverschillen: ${claimExpectationMismatches}`
  );
  console.log(
    `Max claimduur: ${report.samenvatting.maxClaimDurationMs} ms | Async cold: ${report.samenvatting.maxAsyncColdMatrixMs} ms | Async warm: ${report.samenvatting.maxAsyncWarmMatrixMs} ms | Sync: ${report.samenvatting.maxSyncMatrixMs} ms`
  );
  console.log(`Rapport opgeslagen in: ${outPath}`);

  if (claimBudgetMismatches > 0 || claimExpectationMismatches > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[DDS Audit] Fout:', err);
  process.exitCode = 1;
});