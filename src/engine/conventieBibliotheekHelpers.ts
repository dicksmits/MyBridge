/**
 * Sessie 204: Pure helpers voor het 3e tabblad "Conventies" in het Biedsystemen-overzicht.
 * Bundelt conventiefamilies, categorisatie, actieve-systeemherkenning en leesbare
 * Nederlandse/meertalige weergave van biedsequenties en condities (zonder ruwe regex-ruis).
 */

import {
  resolveBiedTekst,
  type BereikConditie,
  type BiedConditie,
  type BiedFamilie,
  type BiedFase,
  type BiedRegel,
  type BiedSysteemProfiel,
} from './biddingSchema';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../data/bidding';
import { VOORBEELD_BIEDSYSTEMEN } from '../data/examplesRegistry';
import { isFamilieActiefVoorSysteem } from './jsonBiddingEngine';
import { SYSTEEMKAART_HOOFDSTUKKEN, type SysteemkaartHoofdstukId } from './systemCardHelpers';
import { haalActieveTaalOp, type OndersteundeTaal } from '../i18n';
import { formatBod } from '../i18n/bridgeFormat';

export type ConventieCategorieId =
  | '1-niveau'
  | '2-niveau'
  | 'sa-systeem'
  | 'tussenbieden'
  | 'slem';

export interface ConventieCategorieInfo {
  id: ConventieCategorieId;
  label: string;
}

export const CONVENTIE_CATEGORIEEN: Record<OndersteundeTaal, readonly ConventieCategorieInfo[]> = {
  nl: [
    { id: '1-niveau', label: '1-niveau' },
    { id: '2-niveau', label: '2-niveau & Preëmptief' },
    { id: 'sa-systeem', label: 'SA-systeem' },
    { id: 'tussenbieden', label: 'Tussenbieden & Doubletten' },
    { id: 'slem', label: 'Slem bieden' },
  ],
  en: [
    { id: '1-niveau', label: '1-level' },
    { id: '2-niveau', label: '2-level & Preemptive' },
    { id: 'sa-systeem', label: 'NT System' },
    { id: 'tussenbieden', label: 'Competitive & Doubles' },
    { id: 'slem', label: 'Slam Bidding' },
  ],
  fr: [
    { id: '1-niveau', label: 'Palier de 1' },
    { id: '2-niveau', label: 'Palier de 2 & Barrages' },
    { id: 'sa-systeem', label: 'Système SA' },
    { id: 'tussenbieden', label: 'Interventions & Contres' },
    { id: 'slem', label: 'Chelem' },
  ],
};

export interface ConventieBibliotheekRegel {
  id: string;
  bodLabel: string;
  naam: string;
  uitleg: string;
  faseLabel: string;
  situatie: string;
  voorwaarden: string;
  alert: boolean;
  forcingLabel?: string;
  variantLabel?: string;
  prioriteit: number;
}

export interface ConventieBibliotheekOptie {
  sleutel: string;
  label: string;
  keuzes: string[];
  standaard: string;
}

export interface ConventieBibliotheekItem {
  familie: BiedFamilie;
  naam: string;
  beschrijving: string;
  categorie: ConventieCategorieId;
  categorieLabel: string;
  actieveSysteemBadges: string[];
  actieveSysteemVolledig: string[];
  opties: ConventieBibliotheekOptie[];
  regels: ConventieBibliotheekRegel[];
  ruweJson: string;
}

const HOOFDSTUK_NAAR_CATEGORIE: Partial<Record<SysteemkaartHoofdstukId, ConventieCategorieId>> = {
  '1-niveau-antwoorden': '1-niveau',
  '2-niveau-preemptief': '2-niveau',
  'sa-systeem': 'sa-systeem',
  'speciale-conventies-tussenbieden': 'tussenbieden',
  'slem-bieden': 'slem',
};

const FASE_VOLGORDE: Record<BiedFase, number> = {
  opening: 0,
  antwoord: 1,
  herbieding: 2,
  volgbod: 3,
  competitief: 4,
  slem: 5,
};

function vertaalFase(fase: BiedFase, taal: OndersteundeTaal): string {
  const map: Record<OndersteundeTaal, Record<BiedFase, string>> = {
    nl: {
      opening: 'Opening',
      antwoord: 'Antwoord',
      herbieding: 'Herbieding',
      volgbod: 'Volgbod',
      competitief: 'Competitief',
      slem: 'Slem',
    },
    en: {
      opening: 'Opening',
      antwoord: 'Response',
      herbieding: 'Rebid',
      volgbod: 'Overcall',
      competitief: 'Competitive',
      slem: 'Slam',
    },
    fr: {
      opening: 'Ouverture',
      antwoord: 'Réponse',
      herbieding: 'Redemande',
      volgbod: 'Intervention',
      competitief: 'Compétitif',
      slem: 'Chelem',
    },
  };
  return map[taal][fase];
}

function vertaalForcing(
  status: BiedRegel['forcingStatus'],
  taal: OndersteundeTaal
): string | undefined {
  if (!status || status === 'non-forcing') return undefined;
  const map: Record<OndersteundeTaal, Record<string, string>> = {
    nl: {
      inviterend: 'Inviterend',
      'forcing-1-ronde': 'Forcing 1 ronde',
      'manche-forcing': 'Mancheforcing',
    },
    en: {
      inviterend: 'Invitational',
      'forcing-1-ronde': 'Forcing 1 round',
      'manche-forcing': 'Game forcing',
    },
    fr: {
      inviterend: 'Propositionnel',
      'forcing-1-ronde': 'Forcing 1 tour',
      'manche-forcing': 'Forcing de manche',
    },
  };
  return map[taal][status];
}

function bepaalCategorieVoorFamilie(familie: BiedFamilie): ConventieCategorieId {
  for (const h of SYSTEEMKAART_HOOFDSTUKKEN) {
    if (h.familieIds.includes(familie.id)) {
      const cat = HOOFDSTUK_NAAR_CATEGORIE[h.id];
      if (cat) return cat;
    }
  }
  switch (familie.categorie) {
    case 'responses':
    case 'rebids':
      return '1-niveau';
    case 'slam':
      return 'slem';
    case 'overcalls':
    case 'competitive':
      return 'tussenbieden';
    default:
      return 'sa-systeem';
  }
}

function normaliseerBiedTokens(ruw: string, taal: OndersteundeTaal): string {
  const pasLabel = taal === 'en' ? 'Pass' : taal === 'fr' ? 'Passe' : 'Pas';
  const saLabel = taal === 'en' ? 'NT' : 'SA';
  return ruw
    .replace(/\bPAS\b/g, pasLabel)
    .replace(/\bPASS\b/g, pasLabel)
    .replace(/\b([1-7])SA\b/g, `$1${saLabel}`)
    .replace(/\b([1-7])NT\b/g, `$1${saLabel}`)
    .replace(/\b([1-7])C\b/g, '$1♣')
    .replace(/\b([1-7])[DR]\b/g, '$1♦')
    .replace(/\b([1-7])H\b/g, '$1♥')
    .replace(/\b([1-7])S\b/g, '$1♠')
    .replace(/\bDBL\b/g, 'X')
    .replace(/\bRDBL\b/g, 'XX');
}

export function formatteerBiedverloopPatroon(
  patroon: string,
  taal: OndersteundeTaal = haalActieveTaalOp()
): string {
  let s = patroon.trim();
  if (!s) return '';

  // Verwijder ankers en optionele voor-/na-passen
  s = s.replace(/^\^/, '').replace(/\$$/, '');
  s = s.replace(/^\(PAS-\)\*/g, '');
  s = s.replace(/^\(PAS-\)\?/g, '');
  s = s.replace(/\(-PAS\)\?$/g, '');
  s = s.replace(/\(-PAS\)\*$/g, '');
  s = s.replace(/^\(PAS-\)?/g, '');
  s = s.replace(/\(\?:PAS-\)\*/g, '');

  // Vervang optionele tussen-passen `(PAS-)?` door een nette punt-scheider
  s = s.replace(/-\(PAS-\)\?/g, ' – ');
  s = s.replace(/\(PAS-\)\?/g, '');

  // Vervang dubbele notaties zoals `(1R|1D)` -> `1D` of `(2R|2D)` -> `2D`
  s = s.replace(/\(([1-7])R\|([1-7])D\)/g, '$1D');
  s = s.replace(/\(([1-7])D\|([1-7])R\)/g, '$1D');

  // Vereenvoudig wildcard/karakterklassen en groepen
  s = s.replace(/\.\*-/g, '… – ');
  s = s.replace(/\.\*/g, '…');
  s = s.replace(/\[([^\]]+)\]/g, '($1)');
  s = s.replace(/\(([^()]+)\)/g, (_full, inhoud: string) => {
    const delen = inhoud
      .split('|')
      .map((d) => normaliseerBiedTokens(d.trim(), taal))
      .filter(Boolean);
    const uniek = Array.from(new Set(delen));
    return uniek.join(' / ');
  });

  s = normaliseerBiedTokens(s, taal);
  s = s.replace(/\s*-\s*/g, ' – ').replace(/\s*–\s*–\s*/g, ' – ').trim();
  s = s.replace(/^–\s*/, '').replace(/\s*–$/, '');

  if (!s) {
    return taal === 'en' ? 'Opening' : taal === 'fr' ? 'Ouverture' : 'Opening';
  }
  const prefix = taal === 'en' ? 'After ' : taal === 'fr' ? 'Après ' : 'Na ';
  return `${prefix}${s}`;
}

function formatBereikTekst(
  bereik: BereikConditie | undefined,
  eenheid: string
): string | undefined {
  if (!bereik) return undefined;
  const { min, max } = bereik;
  if (min !== undefined && max !== undefined) {
    if (min === max) return `${min} ${eenheid}`;
    if (max >= 37 && (eenheid === 'HCP' || eenheid === 'PH')) return `${min}+ ${eenheid}`;
    return `${min}–${max} ${eenheid}`;
  }
  if (min !== undefined) return `${min}+ ${eenheid}`;
  if (max !== undefined) return `≤${max} ${eenheid}`;
  return undefined;
}

const KLEUR_SYMBOLEN: Record<string, string> = {
  schoppen: '♠',
  harten: '♥',
  ruiten: '♦',
  klaveren: '♣',
};

function verzamelConditieDelen(
  cond: BiedConditie,
  taal: OndersteundeTaal,
  diepte = 0
): string[] {
  const hcpEenheid = taal === 'fr' ? 'PH' : 'HCP';
  const delen: string[] = [];

  const hcp = formatBereikTekst(cond.hcp, hcpEenheid);
  if (hcp) delen.push(hcp);

  const tp = formatBereikTekst(cond.totaalPunten, 'TP');
  if (tp) delen.push(tp);

  const zar = formatBereikTekst(cond.zarPunten, 'Zar');
  if (zar) delen.push(zar);

  const keycards = formatBereikTekst(cond.keycards, 'keycards');
  if (keycards) delen.push(keycards);

  const azen = formatBereikTekst(
    cond.aantalAzen,
    taal === 'en' ? 'aces' : taal === 'fr' ? 'as' : 'azen'
  );
  if (azen) delen.push(azen);

  const heren = formatBereikTekst(
    cond.aantalHeren,
    taal === 'en' ? 'kings' : taal === 'fr' ? 'rois' : 'heren'
  );
  if (heren) delen.push(heren);

  if (cond.heeftTroefHeer === true) {
    delen.push(taal === 'en' ? 'trump K' : taal === 'fr' ? 'R d’atout' : 'troef-H');
  } else if (cond.heeftTroefHeer === false) {
    delen.push(taal === 'en' ? 'no trump K' : taal === 'fr' ? 'sans R d’atout' : 'zonder troef-H');
  }

  if (cond.heeftTroefVrouw === true) {
    delen.push(taal === 'en' ? 'trump Q' : taal === 'fr' ? 'D d’atout' : 'troef-V');
  } else if (cond.heeftTroefVrouw === false) {
    delen.push(taal === 'en' ? 'no trump Q' : taal === 'fr' ? 'sans D d’atout' : 'zonder troef-V');
  }

  if (cond.kleurLengte) {
    for (const [kleur, bereik] of Object.entries(cond.kleurLengte)) {
      if (!bereik) continue;
      const sym = KLEUR_SYMBOLEN[kleur] ?? kleur;
      if (bereik.min !== undefined && bereik.max !== undefined) {
        delen.push(
          bereik.min === bereik.max
            ? `${bereik.min} ${sym}`
            : `${bereik.min}–${bereik.max} ${sym}`
        );
      } else if (bereik.min !== undefined) {
        delen.push(`${bereik.min}+ ${sym}`);
      } else if (bereik.max !== undefined) {
        delen.push(`≤${bereik.max} ${sym}`);
      }
    }
  }

  if (cond.verdeling && cond.verdeling.length > 0) {
    delen.push(cond.verdeling.join(' / '));
  }

  if (cond.speelslagen) {
    const slagen = formatBereikTekst(
      cond.speelslagen,
      taal === 'en' ? 'tricks' : taal === 'fr' ? 'levées' : 'slagen'
    );
    if (slagen) delen.push(slagen);
  }

  if (cond.stopperInKleur && Object.values(cond.stopperInKleur).some(Boolean)) {
    delen.push(taal === 'en' ? 'stopper' : taal === 'fr' ? 'arrêt' : 'dekking');
  }

  if (diepte < 1) {
    if (cond.allOf && cond.allOf.length > 0) {
      for (const sub of cond.allOf) {
        delen.push(...verzamelConditieDelen(sub, taal, diepte + 1));
      }
    }
    if (cond.anyOf && cond.anyOf.length > 0 && delen.length < 3) {
      const ofDelen = cond.anyOf
        .map((sub) => verzamelConditieDelen(sub, taal, diepte + 1).join(', '))
        .filter(Boolean);
      const uniek = Array.from(new Set(ofDelen));
      if (uniek.length > 0 && uniek.length <= 3) {
        const ofWoord = taal === 'en' ? ' or ' : taal === 'fr' ? ' ou ' : ' of ';
        delen.push(uniek.join(ofWoord));
      }
    }
  }

  return Array.from(new Set(delen));
}

function haalBiedverloopUitCondities(cond: BiedConditie): string | undefined {
  if (cond.biedverloopPatroon) return cond.biedverloopPatroon;
  if (cond.allOf) {
    for (const sub of cond.allOf) {
      const gevonden = haalBiedverloopUitCondities(sub);
      if (gevonden) return gevonden;
    }
  }
  if (cond.anyOf && cond.anyOf.length > 0) {
    const subPatronen = cond.anyOf
      .map((sub) => haalBiedverloopUitCondities(sub))
      .filter((p): p is string => Boolean(p));
    if (subPatronen.length > 0) return subPatronen[0];
  }
  return undefined;
}

export function formatteerConditiesLeesbaar(
  condities: BiedConditie,
  taal: OndersteundeTaal = haalActieveTaalOp()
): string {
  const delen = verzamelConditieDelen(condities, taal);
  if (condities.positie && condities.positie.length > 0) {
    delen.push(`${condities.positie.join('/')} hand`);
  }
  if (condities.kwetsbaarheid && condities.kwetsbaarheid.length > 0) {
    delen.push(`kwetsbaar: ${condities.kwetsbaarheid.join('/')}`);
  }
  return delen.join(' · ') || '—';
}

export function formatteerBiedRegelVoorBibliotheek(
  regel: BiedRegel,
  taal: OndersteundeTaal = haalActieveTaalOp()
): ConventieBibliotheekRegel {
  const patroon = haalBiedverloopUitCondities(regel.condities);
  const situatie = patroon
    ? formatteerBiedverloopPatroon(patroon, taal)
    : vertaalFase(regel.biedFase, taal);

  const naam = resolveBiedTekst(regel.naam, taal);
  const uitleg =
    resolveBiedTekst(regel.uitleg ?? regel.beschrijving, taal) || naam;

  const variantEntries = regel.condities.familieOptie
    ? Object.entries(regel.condities.familieOptie).map(([, v]) => v)
    : [];

  return {
    id: regel.id,
    bodLabel: formatBod(regel.bod, taal),
    naam,
    uitleg,
    faseLabel: vertaalFase(regel.biedFase, taal),
    situatie,
    voorwaarden: formatteerConditiesLeesbaar(regel.condities, taal),
    alert: Boolean(regel.alert),
    forcingLabel: vertaalForcing(regel.forcingStatus, taal),
    ...(variantEntries.length > 0 ? { variantLabel: variantEntries.join(' / ') } : {}),
    prioriteit: regel.prioriteit,
  };
}

export function bepaalActieveSystemenVoorFamilie(familieId: string): {
  badges: string[];
  volledig: string[];
} {
  const alle = ALLE_BASIS_FAMILIES;
  const isActiefIn = (profiel: BiedSysteemProfiel | undefined): boolean =>
    profiel ? isFamilieActiefVoorSysteem(profiel, familieId, alle) : false;

  const groen = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen');
  const blauw = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw');
  const vijfKaart = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'standaard-vijfkaart-hoog');
  const club = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-standaard-hoog-clubspelers');
  const acol = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard');
  const leSef = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'le-sef');
  const bridgeTv = VOORBEELD_BIEDSYSTEMEN.find((v) => v.id === 'bridge-tv-v1-12')?.data;
  const precision = VOORBEELD_BIEDSYSTEMEN.find(
    (v) => v.id === 'modern-standard-precision'
  )?.data;

  const inGroen = isActiefIn(groen);
  const inBlauw = isActiefIn(blauw);
  const inVijfKaart = isActiefIn(vijfKaart);
  const inClub = isActiefIn(club);
  const inAcol = isActiefIn(acol);
  const inLeSef = isActiefIn(leSef);
  const inBridgeTv = isActiefIn(bridgeTv);
  const inPrecision = isActiefIn(precision);

  const badges: string[] = [];
  if (inGroen && inBlauw) {
    badges.push('NBB Standaard');
  } else if (inGroen) {
    badges.push('NBB Groen');
  } else if (inBlauw) {
    badges.push('NBB Blauw');
  } else if (inVijfKaart || inClub) {
    badges.push('5-kaart Hoog');
  }

  if (inBridgeTv) {
    badges.push('Bridge TV');
  }
  if (badges.length < 2 && inAcol) {
    badges.push('Acol');
  }
  if (badges.length < 2 && inLeSef) {
    badges.push('Le SEF');
  }
  if (badges.length < 2 && inPrecision) {
    badges.push('Precision');
  }

  const volledig: string[] = [];
  for (const s of INGEBOUWDE_JSON_SYSTEMEN) {
    if (isActiefIn(s)) volledig.push(s.naam);
  }
  for (const v of VOORBEELD_BIEDSYSTEMEN) {
    if (isActiefIn(v.data)) volledig.push(v.naam);
  }

  return { badges, volledig };
}

export function haalConventieBibliotheekItems(
  taal: OndersteundeTaal = haalActieveTaalOp()
): ConventieBibliotheekItem[] {
  const catLabels = new Map(
    CONVENTIE_CATEGORIEEN[taal].map((c) => [c.id, c.label] as const)
  );

  // Orden families netjes per systeemkaart-hoofdstuk zodat verwante conventies bij elkaar staan
  const geordend: BiedFamilie[] = [];
  const gezien = new Set<string>();
  for (const h of SYSTEEMKAART_HOOFDSTUKKEN) {
    for (const fid of h.familieIds) {
      const fam = ALLE_BASIS_FAMILIES.find((f) => f.id === fid);
      if (fam && !gezien.has(fam.id)) {
        geordend.push(fam);
        gezien.add(fam.id);
      }
    }
  }
  for (const fam of ALLE_BASIS_FAMILIES) {
    if (!gezien.has(fam.id)) {
      geordend.push(fam);
      gezien.add(fam.id);
    }
  }

  return geordend.map((familie) => {
    const categorie = bepaalCategorieVoorFamilie(familie);
    const categorieLabel = catLabels.get(categorie) ?? categorie;
    const naam = resolveBiedTekst(familie.naam, taal);
    const beschrijving = resolveBiedTekst(familie.beschrijving, taal);
    const { badges, volledig } = bepaalActieveSystemenVoorFamilie(familie.id);

    const opties: ConventieBibliotheekOptie[] = familie.opties
      ? Object.entries(familie.opties).map(([sleutel, opt]) => ({
          sleutel,
          label: resolveBiedTekst(opt.label, taal),
          keuzes: opt.keuzes,
          standaard: opt.standaard,
        }))
      : [];

    const ruweRegels = ALLE_BASIS_REGELS.filter((r) => r.familieId === familie.id).sort(
      (a, b) => {
        const faseDiff = FASE_VOLGORDE[a.biedFase] - FASE_VOLGORDE[b.biedFase];
        if (faseDiff !== 0) return faseDiff;
        return b.prioriteit - a.prioriteit;
      }
    );

    const regels = ruweRegels.map((r) => formatteerBiedRegelVoorBibliotheek(r, taal));
    const ruweJson = JSON.stringify({ familie, regels: ruweRegels }, null, 2);

    return {
      familie,
      naam,
      beschrijving,
      categorie,
      categorieLabel,
      actieveSysteemBadges: badges,
      actieveSysteemVolledig: volledig,
      opties,
      regels,
      ruweJson,
    };
  });
}

export function filterConventieBibliotheekItems(
  items: readonly ConventieBibliotheekItem[],
  zoekterm: string,
  categorie: ConventieCategorieId | 'alle'
): ConventieBibliotheekItem[] {
  const q = zoekterm.trim().toLowerCase();
  return items.filter((item) => {
    if (categorie !== 'alle' && item.categorie !== categorie) return false;
    if (!q) return true;
    if (item.naam.toLowerCase().includes(q)) return true;
    if (item.beschrijving.toLowerCase().includes(q)) return true;
    if (item.familie.id.toLowerCase().includes(q)) return true;
    return item.regels.some(
      (r) =>
        r.bodLabel.toLowerCase().includes(q) ||
        r.naam.toLowerCase().includes(q) ||
        r.uitleg.toLowerCase().includes(q)
    );
  });
}
