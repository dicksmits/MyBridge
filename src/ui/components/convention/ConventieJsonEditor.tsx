import { useState, type ReactElement, type FormEvent } from 'react';
import { Copy, Download, Plus, Trash2, Edit3, Check } from 'lucide-react';
import { useTranslation } from '../../../i18n';
import { formatBod } from '../../../i18n/bridgeFormat';
import {
  resolveBiedTekst,
  type BiedFamilie,
  type BiedRegel,
  type BiedSysteemProfiel,
} from '../../../engine/biddingSchema';
import {
  haalAlleSysteemFamiliesOp,
  isStandaardBiedSysteem,
  maakOfBewerkCustomFamilieInProfiel,
  maakOfBewerkCustomRegelInProfiel,
  verwijderCustomFamilieUitProfiel,
  verwijderCustomRegelUitProfiel,
} from '../../../engine/systemCardHelpers';
import { userBiddingSystemStore } from '../../../storage/userBiddingSystemStore';

export interface ConventieJsonEditorProps {
  profiel: BiedSysteemProfiel;
  onProfielBijgewerkt: (nieuwProfiel: BiedSysteemProfiel, melding?: string) => void;
  onFout: (melding: string) => void;
  onKloonVerzoek: () => void;
}

interface PatroonVoorinstelling {
  sleutel: string;
  bod?: string;
  patroon: string;
}

const PATROON_VOORINSTELLINGEN: readonly PatroonVoorinstelling[] = [
  { sleutel: 'systeemkaart.patroonOpeningEigen', patroon: '^(PAS(-PAS)*)?$' },
  { sleutel: 'systeemkaart.patroonNaPartner', bod: '1NT', patroon: '^1SA-PAS$' },
  { sleutel: 'systeemkaart.patroonNaPartner', bod: '1H', patroon: '^1H-PAS$' },
  { sleutel: 'systeemkaart.patroonNaPartner', bod: '1S', patroon: '^1S-PAS$' },
  { sleutel: 'systeemkaart.patroonNaTegenstander', bod: '1NT', patroon: '^1SA$' },
];

export function ConventieJsonEditor({
  profiel,
  onProfielBijgewerkt,
  onFout,
  onKloonVerzoek,
}: ConventieJsonEditorProps): ReactElement {
  const { t, taal } = useTranslation();
  const isStandaard = isStandaardBiedSysteem(profiel);
  const alleFamilies = haalAlleSysteemFamiliesOp(profiel);
  const customFamilies = profiel.customFamilies ?? [];
  const customRegels = [...(profiel.customRules ?? []), ...(profiel.customRegels ?? [])];

  // Familie-formulier state
  const [famId, setFamId] = useState<string>('');
  const [famNaamNl, setFamNaamNl] = useState<string>('');
  const [famNaamEn, setFamNaamEn] = useState<string>('');
  const [famNaamFr, setFamNaamFr] = useState<string>('');
  const [famBeschrijvingNl, setFamBeschrijvingNl] = useState<string>('');
  const [famCategorie, setFamCategorie] = useState<string>('conventies');
  const [famOptiesTekst, setFamOptiesTekst] = useState<string>('');

  // Regel-formulier state
  const [regelId, setRegelId] = useState<string>('');
  const [regelFamilieId, setRegelFamilieId] = useState<string>(
    customFamilies[0]?.id ?? alleFamilies[0]?.id ?? 'opening-1sa-15-17'
  );
  const [regelFase, setRegelFase] = useState<BiedRegel['biedFase']>('opening');
  const [regelPatroon, setRegelPatroon] = useState<string>('^(PAS(-PAS)*)?$');
  const [regelBod, setRegelBod] = useState<string>('2D');
  const [regelAlert, setRegelAlert] = useState<boolean>(true);
  const [regelPrioriteit, setRegelPrioriteit] = useState<string>('90');
  const [regelMinHcp, setRegelMinHcp] = useState<string>('11');
  const [regelMaxHcp, setRegelMaxHcp] = useState<string>('15');
  const [schoppenMin, setSchoppenMin] = useState<string>('');
  const [schoppenMax, setSchoppenMax] = useState<string>('');
  const [hartenMin, setHartenMin] = useState<string>('');
  const [hartenMax, setHartenMax] = useState<string>('');
  const [ruitenMin, setRuitenMin] = useState<string>('');
  const [ruitenMax, setRuitenMax] = useState<string>('');
  const [klaverenMin, setKlaverenMin] = useState<string>('');
  const [klaverenMax, setKlaverenMax] = useState<string>('');
  const [regelNaamNl, setRegelNaamNl] = useState<string>('');
  const [regelNaamEn, setRegelNaamEn] = useState<string>('');
  const [regelNaamFr, setRegelNaamFr] = useState<string>('');
  const [regelUitlegNl, setRegelUitlegNl] = useState<string>('');
  const [regelUitlegEn, setRegelUitlegEn] = useState<string>('');
  const [regelUitlegFr, setRegelUitlegFr] = useState<string>('');

  const [previewModus, setPreviewModus] = useState<'regel' | 'systeem'>('regel');
  const [gekopieerd, setGekopieerd] = useState<boolean>(false);

  if (isStandaard) {
    return (
      <div
        data-testid="standaard-systeem-melding"
        className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
      >
        <div className="space-y-1">
          <strong className="text-sm font-semibold text-slate-900 dark:text-white block">
            {t('biedsysteem.alleenLezenEditorTitel')}
          </strong>
          <p className="text-slate-600 dark:text-slate-300">{t('biedsysteem.alleenLezenEditorMelding')}</p>
        </div>
        <button
          type="button"
          data-testid="btn-direct-kopieren"
          onClick={onKloonVerzoek}
          className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Copy className="w-3.5 h-3.5" />
          {t('biedsysteem.kloonVoorEditorKnop')}
        </button>
      </div>
    );
  }

  const parseNumOpt = (val: string): number | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isNaN(n) ? undefined : n;
  };

  const bouwKleurBereik = (minStr: string, maxStr: string) => {
    const min = parseNumOpt(minStr);
    const max = parseNumOpt(maxStr);
    if (min === undefined && max === undefined) return undefined;
    return {
      ...(min !== undefined ? { min } : {}),
      ...(max !== undefined ? { max } : {}),
    };
  };

  const bouwRegelConceptObject = (): BiedRegel => {
    const kleurLengte: Record<string, { min?: number; max?: number }> = {};
    const s = bouwKleurBereik(schoppenMin, schoppenMax);
    const h = bouwKleurBereik(hartenMin, hartenMax);
    const d = bouwKleurBereik(ruitenMin, ruitenMax);
    const c = bouwKleurBereik(klaverenMin, klaverenMax);
    if (s) kleurLengte.schoppen = s;
    if (h) kleurLengte.harten = h;
    if (d) kleurLengte.ruiten = d;
    if (c) kleurLengte.klaveren = c;

    const minHcp = parseNumOpt(regelMinHcp);
    const maxHcp = parseNumOpt(regelMaxHcp);

    return {
      id: regelId.trim() || 'eigen-nieuwe-regel',
      naam:
        regelNaamEn.trim() || regelNaamFr.trim()
          ? {
              nl: regelNaamNl.trim() || `${t('systeemkaartExtra.standaardNieuweRegelNaam')} (${regelBod})`,
              ...(regelNaamEn.trim() ? { en: regelNaamEn.trim() } : {}),
              ...(regelNaamFr.trim() ? { fr: regelNaamFr.trim() } : {}),
            }
          : regelNaamNl.trim() || `${t('systeemkaartExtra.standaardNieuweRegelNaam')} (${regelBod})`,
      beschrijving:
        regelUitlegEn.trim() || regelUitlegFr.trim()
          ? {
              nl: regelUitlegNl.trim() || regelNaamNl.trim() || regelBod,
              ...(regelUitlegEn.trim() ? { en: regelUitlegEn.trim() } : {}),
              ...(regelUitlegFr.trim() ? { fr: regelUitlegFr.trim() } : {}),
            }
          : regelUitlegNl.trim() || regelNaamNl.trim() || regelBod,
      familieId: regelFamilieId,
      biedFase: regelFase,
      prioriteit: Number(regelPrioriteit) || 85,
      condities: {
        ...(minHcp !== undefined || maxHcp !== undefined
          ? {
              hcp: {
                ...(minHcp !== undefined ? { min: minHcp } : {}),
                ...(maxHcp !== undefined ? { max: maxHcp } : {}),
              },
            }
          : {}),
        ...(Object.keys(kleurLengte).length > 0 ? { kleurLengte } : {}),
        ...(regelPatroon.trim() ? { biedverloopPatroon: regelPatroon.trim() } : {}),
      },
      bod: regelBod.trim().toUpperCase(),
      ...(regelAlert ? { alert: true } : {}),
      standaardActief: true,
    };
  };

  const handleOpslaanFamilie = (e: FormEvent) => {
    e.preventDefault();
    try {
      const slug =
        famId.trim() ||
        famNaamNl
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') ||
        `familie-${Date.now()}`;

      const keuzes = famOptiesTekst
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const bijgewerkt = maakOfBewerkCustomFamilieInProfiel(profiel, {
        id: slug,
        naam:
          famNaamEn.trim() || famNaamFr.trim()
            ? {
                nl: famNaamNl.trim(),
                ...(famNaamEn.trim() ? { en: famNaamEn.trim() } : {}),
                ...(famNaamFr.trim() ? { fr: famNaamFr.trim() } : {}),
              }
            : famNaamNl.trim(),
        ...(famBeschrijvingNl.trim() ? { beschrijving: famBeschrijvingNl.trim() } : {}),
        categorie: famCategorie,
        standaardActief: true,
        ...(keuzes.length > 0
          ? {
              opties: {
                variant: {
                  label: { nl: 'Variant', en: 'Variant', fr: 'Variante' },
                  keuzes,
                  standaard: keuzes[0],
                },
              },
            }
          : {}),
      });

      setRegelFamilieId(slug);
      setFamId('');
      setFamNaamNl('');
      setFamNaamEn('');
      setFamNaamFr('');
      setFamBeschrijvingNl('');
      setFamOptiesTekst('');
      onProfielBijgewerkt(bijgewerkt, t('biedsysteem.meldingen.familieOpgeslagen', { id: slug }));
    } catch (err) {
      onFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const handleLaadFamilieVoorBewerken = (fam: BiedFamilie) => {
    setFamId(fam.id);
    if (typeof fam.naam === 'object') {
      setFamNaamNl(fam.naam.nl);
      setFamNaamEn(fam.naam.en ?? '');
      setFamNaamFr(fam.naam.fr ?? '');
    } else {
      setFamNaamNl(fam.naam);
      setFamNaamEn('');
      setFamNaamFr('');
    }
    setFamBeschrijvingNl(resolveBiedTekst(fam.beschrijving, 'nl'));
    setFamCategorie(fam.categorie ?? 'conventies');
    const eersteOptie = fam.opties ? Object.values(fam.opties)[0] : undefined;
    setFamOptiesTekst(eersteOptie ? eersteOptie.keuzes.join(', ') : '');
  };

  const handleVerwijderFamilie = (id: string) => {
    try {
      const bijgewerkt = verwijderCustomFamilieUitProfiel(profiel, id);
      onProfielBijgewerkt(bijgewerkt, t('biedsysteem.meldingen.familieVerwijderd', { id }));
    } catch (err) {
      onFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const handleOpslaanRegel = (e: FormEvent) => {
    e.preventDefault();
    try {
      const concept = bouwRegelConceptObject();
      const bijgewerkt = maakOfBewerkCustomRegelInProfiel(profiel, {
        id: concept.id === 'eigen-nieuwe-regel' ? `regel-${Date.now()}` : concept.id,
        familieId: concept.familieId,
        biedFase: concept.biedFase,
        bod: concept.bod,
        prioriteit: concept.prioriteit,
        alert: concept.alert,
        naam: concept.naam,
        beschrijving: concept.beschrijving,
        biedverloopPatroon: concept.condities.biedverloopPatroon,
        minHcp: concept.condities.hcp?.min,
        maxHcp: concept.condities.hcp?.max,
        kleurLengtes: {
          schoppen: bouwKleurBereik(schoppenMin, schoppenMax),
          harten: bouwKleurBereik(hartenMin, hartenMax),
          ruiten: bouwKleurBereik(ruitenMin, ruitenMax),
          klaveren: bouwKleurBereik(klaverenMin, klaverenMax),
        },
      });
      setRegelId('');
      setRegelNaamNl('');
      setRegelNaamEn('');
      setRegelNaamFr('');
      setRegelUitlegNl('');
      setRegelUitlegEn('');
      setRegelUitlegFr('');
      onProfielBijgewerkt(
        bijgewerkt,
        t('biedsysteem.meldingen.biedregelOpgeslagen', { naam: bijgewerkt.naam })
      );
    } catch (err) {
      onFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const handleLaadRegelVoorBewerken = (r: BiedRegel) => {
    setRegelId(r.id);
    setRegelFamilieId(r.familieId);
    setRegelFase(r.biedFase);
    setRegelPatroon(r.condities.biedverloopPatroon ?? '');
    setRegelBod(r.bod);
    setRegelAlert(Boolean(r.alert));
    setRegelPrioriteit(String(r.prioriteit));
    setRegelMinHcp(r.condities.hcp?.min !== undefined ? String(r.condities.hcp.min) : '');
    setRegelMaxHcp(r.condities.hcp?.max !== undefined ? String(r.condities.hcp.max) : '');
    setSchoppenMin(
      r.condities.kleurLengte?.schoppen?.min !== undefined
        ? String(r.condities.kleurLengte.schoppen.min)
        : ''
    );
    setSchoppenMax(
      r.condities.kleurLengte?.schoppen?.max !== undefined
        ? String(r.condities.kleurLengte.schoppen.max)
        : ''
    );
    setHartenMin(
      r.condities.kleurLengte?.harten?.min !== undefined
        ? String(r.condities.kleurLengte.harten.min)
        : ''
    );
    setHartenMax(
      r.condities.kleurLengte?.harten?.max !== undefined
        ? String(r.condities.kleurLengte.harten.max)
        : ''
    );
    setRuitenMin(
      r.condities.kleurLengte?.ruiten?.min !== undefined
        ? String(r.condities.kleurLengte.ruiten.min)
        : ''
    );
    setRuitenMax(
      r.condities.kleurLengte?.ruiten?.max !== undefined
        ? String(r.condities.kleurLengte.ruiten.max)
        : ''
    );
    setKlaverenMin(
      r.condities.kleurLengte?.klaveren?.min !== undefined
        ? String(r.condities.kleurLengte.klaveren.min)
        : ''
    );
    setKlaverenMax(
      r.condities.kleurLengte?.klaveren?.max !== undefined
        ? String(r.condities.kleurLengte.klaveren.max)
        : ''
    );

    if (typeof r.naam === 'object') {
      setRegelNaamNl(r.naam.nl);
      setRegelNaamEn(r.naam.en ?? '');
      setRegelNaamFr(r.naam.fr ?? '');
    } else {
      setRegelNaamNl(r.naam);
      setRegelNaamEn('');
      setRegelNaamFr('');
    }
    if (r.beschrijving && typeof r.beschrijving === 'object') {
      setRegelUitlegNl(r.beschrijving.nl);
      setRegelUitlegEn(r.beschrijving.en ?? '');
      setRegelUitlegFr(r.beschrijving.fr ?? '');
    } else {
      setRegelUitlegNl(typeof r.beschrijving === 'string' ? r.beschrijving : '');
      setRegelUitlegEn('');
      setRegelUitlegFr('');
    }
  };

  const handleVerwijderRegel = (id: string) => {
    try {
      const bijgewerkt = verwijderCustomRegelUitProfiel(profiel, id);
      onProfielBijgewerkt(bijgewerkt, t('biedsysteem.meldingen.biedregelVerwijderd', { id }));
    } catch (err) {
      onFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const liveJsonTekst =
    previewModus === 'regel'
      ? JSON.stringify(bouwRegelConceptObject(), null, 2)
      : userBiddingSystemStore.exporteerSysteemNaarJson(profiel.id);

  const handleKopieerJson = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(liveJsonTekst);
      }
      setGekopieerd(true);
      setTimeout(() => setGekopieerd(false), 1800);
    } catch {
      onFout(t('foutmeldingen.onbekendeFout'));
    }
  };

  const handleDownloadSysteem = () => {
    try {
      const jsonStr = userBiddingSystemStore.exporteerSysteemNaarJson(profiel.id);
      if (
        typeof window !== 'undefined' &&
        typeof Blob !== 'undefined' &&
        typeof URL.createObjectURL === 'function'
      ) {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${profiel.id}.json`;
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      onFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Conventiefamilies beheren */}
      <form
        data-testid="custom-familie-formulier"
        onSubmit={handleOpslaanFamilie}
        className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {t('systeemkaart.familiesBeherenTitel')}
          </h4>
          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
            {t('systeemkaart.aantalEigenFamilies', { aantal: customFamilies.length })}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.familieNaamNlLabel')} *</span>
            <input
              type="text"
              required
              data-testid="input-familie-naam-nl"
              value={famNaamNl}
              onChange={(e) => setFamNaamNl(e.target.value)}
              placeholder={t('systeemkaart.familieNaamPlaceholder')}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.familieIdLabel')}</span>
            <input
              type="text"
              data-testid="input-familie-id"
              value={famId}
              onChange={(e) => setFamId(e.target.value)}
              placeholder={t('systeemkaart.automatischUitNaamPlaceholder')}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.familieCategorieLabel')}</span>
            <select
              value={famCategorie}
              onChange={(e) => setFamCategorie(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            >
              <option value="1-niveau">{t('systeemkaart.hoofdstuk1Titel')}</option>
              <option value="2-niveau">{t('systeemkaart.hoofdstuk2Titel')}</option>
              <option value="sa-systeem">{t('systeemkaart.hoofdstuk3Titel')}</option>
              <option value="conventies">{t('systeemkaart.hoofdstuk4Titel')}</option>
              <option value="slem">{t('systeemkaart.hoofdstuk5Titel')}</option>
              <option value="uitkomen">{t('systeemkaart.hoofdstuk6Titel')}</option>
            </select>
          </label>

          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.familieNaamEnLabel')}</span>
            <input
              type="text"
              value={famNaamEn}
              onChange={(e) => setFamNaamEn(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.familieNaamFrLabel')}</span>
            <input
              type="text"
              value={famNaamFr}
              onChange={(e) => setFamNaamFr(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.familieOptiesLabel')}</span>
            <input
              type="text"
              value={famOptiesTekst}
              onChange={(e) => setFamOptiesTekst(e.target.value)}
              placeholder="11-15, 11-16"
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.familieBeschrijvingLabel')}</span>
            <input
              type="text"
              value={famBeschrijvingNl}
              onChange={(e) => setFamBeschrijvingNl(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              data-testid="btn-voeg-custom-familie-toe"
              className="w-full px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('systeemkaart.nieuweFamilieKnop')}
            </button>
          </div>
        </div>

        {customFamilies.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            {customFamilies.map((fam) => (
              <div
                key={fam.id}
                className="flex items-center justify-between gap-2 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {resolveBiedTekst(fam.naam, taal)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 font-mono ml-2">({fam.id})</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLaadFamilieVoorBewerken(fam)}
                    className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-transparent cursor-pointer flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" />
                    {t('systeemkaart.regelBewerkenKnop')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerwijderFamilie(fam.id)}
                    className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/70 text-red-600 dark:text-red-300 border border-slate-200 dark:border-transparent cursor-pointer flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    {t('systeemkaart.regelVerwijderenKnop')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* 2. Conventieregels (BiedRegel) beheren */}
      <form
        data-testid="custom-regel-formulier"
        onSubmit={handleOpslaanRegel}
        className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {t('systeemkaart.regelsBeherenTitel')}
          </h4>
          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
            {t('systeemkaart.aantalEigenRegels', { aantal: customRegels.length })}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <label className="block sm:col-span-2">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.conventieFamilieLabel')}</span>
            <select
              data-testid="select-custom-familie"
              value={regelFamilieId}
              onChange={(e) => setRegelFamilieId(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            >
              {alleFamilies.map((f) => (
                <option key={f.id} value={f.id}>
                  {resolveBiedTekst(f.naam, taal)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.biedfaseLabel')}</span>
            <select
              value={regelFase}
              onChange={(e) => setRegelFase(e.target.value as BiedRegel['biedFase'])}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            >
              <option value="opening">{t('systeemkaart.faseOpening')}</option>
              <option value="antwoord">{t('systeemkaart.faseAntwoord')}</option>
              <option value="herbieding">{t('systeemkaart.faseHerbieding')}</option>
              <option value="volgbod">{t('systeemkaart.faseVolgbod')}</option>
              <option value="competitief">{t('systeemkaart.faseCompetitief')}</option>
              <option value="slem">{t('systeemkaart.faseSlem')}</option>
            </select>
          </label>

          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.bodLabel')} *</span>
            <input
              type="text"
              required
              data-testid="input-custom-bod"
              value={regelBod}
              onChange={(e) => setRegelBod(e.target.value)}
              placeholder={t('systeemkaart.bodPlaceholder')}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">
              {t('systeemkaart.biedverloopPatroonLabel')}
            </span>
            <input
              type="text"
              data-testid="input-custom-patroon"
              value={regelPatroon}
              onChange={(e) => setRegelPatroon(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
            />
            <div className="flex flex-wrap gap-1 mt-1.5">
              {PATROON_VOORINSTELLINGEN.map((p) => (
                <button
                  key={p.patroon}
                  type="button"
                  onClick={() => setRegelPatroon(p.patroon)}
                  className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-[10px] text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {p.bod ? t(p.sleutel, { bod: formatBod(p.bod, taal) }) : t(p.sleutel)}
                </button>
              ))}
            </div>
          </label>

          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.prioriteitLabel')}</span>
            <input
              type="number"
              value={regelPrioriteit}
              onChange={(e) => setRegelPrioriteit(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white tabular-nums"
            />
          </label>

          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.regelIdLabel')}</span>
            <input
              type="text"
              value={regelId}
              onChange={(e) => setRegelId(e.target.value)}
              placeholder={t('systeemkaart.automatischPlaceholder')}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
            />
          </label>

          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.minHcpLabel')}</span>
            <input
              type="number"
              value={regelMinHcp}
              onChange={(e) => setRegelMinHcp(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white tabular-nums"
            />
          </label>

          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.maxHcpLabel')}</span>
            <input
              type="number"
              value={regelMaxHcp}
              onChange={(e) => setRegelMaxHcp(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white tabular-nums"
            />
          </label>

          <div className="sm:col-span-2 flex items-center pt-4">
            <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                data-testid="checkbox-custom-alert"
                checked={regelAlert}
                onChange={(e) => setRegelAlert(e.target.checked)}
              />
              <span>{t('systeemkaart.alertLabel')}</span>
            </label>
          </div>
        </div>

        {/* Kleurlengtes per kleur (♠ ♥ ♦ ♣) */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <span className="text-slate-700 dark:text-slate-300 font-semibold block">
            {t('systeemkaart.kleurLengteLabel')}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
            <div className="bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg p-2 space-y-1">
              <span className="font-semibold text-slate-900 dark:text-white">♠ {t('systeemkaart.kleurSchoppen')}</span>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  placeholder={t('algemeen.minPlaceholder')}
                  value={schoppenMin}
                  onChange={(e) => setSchoppenMin(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  placeholder={t('algemeen.maxPlaceholder')}
                  value={schoppenMax}
                  onChange={(e) => setSchoppenMax(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg p-2 space-y-1">
              <span className="font-semibold text-red-600 dark:text-red-400">♥ {t('systeemkaart.kleurHarten')}</span>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  placeholder={t('algemeen.minPlaceholder')}
                  value={hartenMin}
                  onChange={(e) => setHartenMin(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  placeholder={t('algemeen.maxPlaceholder')}
                  value={hartenMax}
                  onChange={(e) => setHartenMax(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg p-2 space-y-1">
              <span className="font-semibold text-red-600 dark:text-red-400">♦ {t('systeemkaart.kleurRuiten')}</span>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  placeholder={t('algemeen.minPlaceholder')}
                  value={ruitenMin}
                  onChange={(e) => setRuitenMin(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  placeholder={t('algemeen.maxPlaceholder')}
                  value={ruitenMax}
                  onChange={(e) => setRuitenMax(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg p-2 space-y-1">
              <span className="font-semibold text-slate-900 dark:text-white">♣ {t('systeemkaart.kleurKlaveren')}</span>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  placeholder={t('algemeen.minPlaceholder')}
                  value={klaverenMin}
                  onChange={(e) => setKlaverenMin(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  placeholder={t('algemeen.maxPlaceholder')}
                  value={klaverenMax}
                  onChange={(e) => setKlaverenMax(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Meertalige teksten */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.regelNaamNlLabel')} *</span>
            <input
              type="text"
              required
              data-testid="input-custom-naam"
              value={regelNaamNl}
              onChange={(e) => setRegelNaamNl(e.target.value)}
              placeholder={t('systeemkaart.familieNaamPlaceholder')}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.regelNaamEnLabel')}</span>
            <input
              type="text"
              value={regelNaamEn}
              onChange={(e) => setRegelNaamEn(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.regelNaamFrLabel')}</span>
            <input
              type="text"
              value={regelNaamFr}
              onChange={(e) => setRegelNaamFr(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.regelBeschrijvingNlLabel')}</span>
            <input
              type="text"
              value={regelUitlegNl}
              onChange={(e) => setRegelUitlegNl(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.regelBeschrijvingEnLabel')}</span>
            <input
              type="text"
              value={regelUitlegEn}
              onChange={(e) => setRegelUitlegEn(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-slate-700 dark:text-slate-300 block mb-1">{t('systeemkaart.regelBeschrijvingFrLabel')}</span>
            <input
              type="text"
              value={regelUitlegFr}
              onChange={(e) => setRegelUitlegFr(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            data-testid="btn-voeg-custom-regel-toe"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer whitespace-nowrap"
          >
            {t('systeemkaart.regelOpslaanKnop')}
          </button>
        </div>

        {customRegels.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            {customRegels.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 mr-2">
                    {formatBod(r.bod, taal)}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {resolveBiedTekst(r.naam, taal)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 ml-2">
                    · {r.familieId} · prio {r.prioriteit}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLaadRegelVoorBewerken(r)}
                    className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-transparent cursor-pointer flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" />
                    {t('systeemkaart.regelBewerkenKnop')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerwijderRegel(r.id)}
                    className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/70 text-red-600 dark:text-red-300 border border-slate-200 dark:border-transparent cursor-pointer flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    {t('systeemkaart.regelVerwijderenKnop')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* 3. Live JSON-voorvertoning & Direct Export */}
      <div
        data-testid="live-json-preview"
        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t('systeemkaart.liveJsonTitel')}</h4>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setPreviewModus('regel')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  previewModus === 'regel'
                    ? 'bg-[#1E5631] dark:bg-emerald-700 text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('systeemkaart.regelJsonKnop')}
              </button>
              <button
                type="button"
                onClick={() => setPreviewModus('systeem')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  previewModus === 'systeem'
                    ? 'bg-[#1E5631] dark:bg-emerald-700 text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('systeemkaart.systeemJsonKnop')}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="btn-kopieer-live-json"
              onClick={() => void handleKopieerJson()}
              className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-transparent rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {gekopieerd ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {t('systeemkaart.kopieerJsonKnop')}
            </button>
            <button
              type="button"
              data-testid="btn-download-systeem-json"
              onClick={handleDownloadSysteem}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {t('systeemkaart.downloadSysteemKnop')}
            </button>
          </div>
        </div>

        <pre className="max-h-72 overflow-auto p-3 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-[11px] font-mono text-slate-800 dark:text-emerald-200 leading-relaxed">
          {liveJsonTekst}
        </pre>
      </div>
    </div>
  );
}
