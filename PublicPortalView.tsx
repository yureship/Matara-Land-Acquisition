import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  ExternalLink,
  FileText,
  LogIn,
  MessageSquarePlus,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Users,
} from 'lucide-react';
import { pickLang, stageLabel } from '../i18n/labels';
import {
  CitizenSubmissionForm,
  categoryLabel,
  submissionStatusLabel,
} from './CitizenSubmissionsView';
import { StateEmblemWatermark } from './StateEmblemWatermark';
import {
  ACQUISITION_STAGES,
  COMPENSATION_STATUS_OPTIONS,
  INTEREST_STATUS_OPTIONS,
  OWNERSHIP_TYPE_OPTIONS,
  PERSON_STATUS_OPTIONS,
  formatOptionByLang,
  resolveOfficeSettings,
  resolveParcelPoduStatus,
  type CitizenSubmission,
  type LandAcquisitionDataset,
  type LandParcel,
  type LandProject,
  type Language,
  type ProjectGazetteFile,
  type ThemeMode,
} from '../types/landAcquisition';

interface PublicPortalViewProps {
  lang: Language;
  onChangeLang: (l: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  dataset: LandAcquisitionDataset;
  initialParcelFilter?: string;
  gasUrlInput?: string;
  onOpenSignIn: () => void;
  onBackToLogin: () => void;
  onPreviewGazette: (file: ProjectGazetteFile, project: LandProject) => void;
  onSubmitFeedback: (
    sub: Omit<CitizenSubmission, 'id' | 'status' | 'created_at' | 'updated_at'>
  ) => Promise<CitizenSubmission>;
  onLookupSubmissionStatus: (refId: string, nic: string) => Promise<CitizenSubmission[]>;
}

export function PublicPortalView({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  dataset,
  initialParcelFilter,
  gasUrlInput,
  onOpenSignIn,
  onBackToLogin,
  onPreviewGazette,
  onSubmitFeedback,
  onLookupSubmissionStatus,
}: PublicPortalViewProps) {
  const officeSettings = useMemo(() => resolveOfficeSettings(dataset), [dataset]);
  const [portalTab, setPortalTab] = useState<'search' | 'submissions'>('search');
  const [personQuery, setPersonQuery] = useState('');
  const [projectQuery, setProjectQuery] = useState('');
  const [planQuery, setPlanQuery] = useState(initialParcelFilter || '');
  const [expandedProjectIds, setExpandedProjectIds] = useState<Record<string, boolean>>({});
  const [noticeTarget, setNoticeTarget] = useState<{
    project: LandProject;
    parcel: LandParcel;
  } | null>(null);

  // Public status lookup for citizen submissions
  const [lookupRef, setLookupRef] = useState('');
  const [lookupNic, setLookupNic] = useState('');
  const [lookupResults, setLookupResults] = useState<CitizenSubmission[] | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);

  const handleCheckSubmissionStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupRef.trim() || !lookupNic.trim()) return;
    setLookupBusy(true);
    try {
      const res = await onLookupSubmissionStatus(lookupRef.trim(), lookupNic.trim());
      setLookupResults(res);
    } finally {
      setLookupBusy(false);
    }
  };

  const matchesParcelRef = (pcl: LandParcel, refId?: string) => {
    const cleanRef = (refId || '').trim().toLowerCase();
    if (!cleanRef) return false;
    return (
      cleanRef === (pcl.id || '').trim().toLowerCase() ||
      cleanRef === (pcl.parcel_id || '').trim().toLowerCase() ||
      cleanRef === (pcl.parcel_number || '').trim().toLowerCase()
    );
  };

  const resolveParcelOwners = (pcl: LandParcel) =>
    dataset.Land_person.filter((per) => matchesParcelRef(pcl, per.parcel_id));

  const resolveParcelComps = (pcl: LandParcel) =>
    dataset.land_compensation.filter((c) => matchesParcelRef(pcl, c.parcel_id));

  const resolveParcelInterests = (pcl: LandParcel) =>
    dataset.land_interest.filter((i) => matchesParcelRef(pcl, i.parcel_id));

  const hasParcelLevelQuery = Boolean(personQuery.trim() || planQuery.trim());

  const projectGroups = useMemo(() => {
    const pq = projectQuery.trim().toLowerCase();
    const perQ = personQuery.trim().toLowerCase();
    const plQ = planQuery.trim().toLowerCase();

    return dataset.Land_projects.map((proj) => {
      const prCodeNorm = (proj.project_code || '').trim().toLowerCase();
      const allProjParcels = dataset.land_parcel.filter(
        (pcl) =>
          pcl.project_id === proj.id ||
          (Boolean(prCodeNorm) && (pcl.project_code || '').trim().toLowerCase() === prCodeNorm)
      );

      if (pq) {
        const projMatches =
          (proj.project_name || '').toLowerCase().includes(pq) ||
          (proj.project_code || '').toLowerCase().includes(pq) ||
          (proj.gn_division || '').toLowerCase().includes(pq) ||
          (proj.gazette_number || '').toLowerCase().includes(pq);
        if (!projMatches) return null;
      }

      const matchedParcels = allProjParcels.filter((pcl) => {
        if (plQ) {
          const planMatch =
            (pcl.preliminary_plan_no || '').toLowerCase().includes(plQ) ||
            (pcl.surveyPlan || '').toLowerCase().includes(plQ) ||
            (pcl.parcel_number || '').toLowerCase().includes(plQ) ||
            (pcl.parcel_id || '').toLowerCase().includes(plQ) ||
            (pcl.id || '').toLowerCase().includes(plQ) ||
            (pcl.lotNo || '').toLowerCase().includes(plQ);
          if (!planMatch) return false;
        }

        if (perQ) {
          const owners = resolveParcelOwners(pcl);
          const ownerMatch = owners.some((o) => (o.person_name || '').toLowerCase().includes(perQ));
          if (!ownerMatch) return false;
        }

        return true;
      });

      if ((perQ || plQ) && matchedParcels.length === 0) {
        return null;
      }

      return {
        project: proj,
        allParcels: allProjParcels,
        matchedParcels: perQ || plQ ? matchedParcels : allProjParcels,
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [dataset, projectQuery, personQuery, planQuery]);

  const totalMatchedParcels = useMemo(
    () => projectGroups.reduce((sum, g) => sum + g.matchedParcels.length, 0),
    [projectGroups]
  );

  const handleResetFilters = () => {
    setPersonQuery('');
    setProjectQuery('');
    setPlanQuery('');
  };

  const findOwnerName = (personId?: string, personalId?: string) => {
    const cleanA = (personId || '').trim().toLowerCase();
    const cleanB = (personalId || '').trim().toLowerCase();
    const hit = dataset.Land_person.find(
      (p) =>
        (cleanA &&
          ((p.id || '').trim().toLowerCase() === cleanA ||
            (p.person_id || '').trim().toLowerCase() === cleanA ||
            (p.personal_id || '').trim().toLowerCase() === cleanA)) ||
        (cleanB &&
          ((p.id || '').trim().toLowerCase() === cleanB ||
            (p.person_id || '').trim().toLowerCase() === cleanB ||
            (p.personal_id || '').trim().toLowerCase() === cleanB))
    );
    return hit?.person_name || '';
  };

  return (
    <div className="royal-ambient-bg min-h-screen text-violet-950 dark:text-violet-50">
      <StateEmblemWatermark />
      {/* Top Bar */}
      <header className="no-print royal-glass sticky top-0 z-30 border-b border-violet-200/70 px-4 py-3 sm:px-8 dark:border-amber-400/20">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-md ring-1 ring-amber-400/50">
              <img
                src="/assets/aistudio/images_7190501d.png"
                alt="ශ්‍රී ලංකා රාජ්‍ය ලාංඡනය"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-violet-950 dark:text-amber-100">
                {pickLang(
                  lang,
                  `${officeSettings.office_name_si} · මහජන තොරතුරු ද්වාරය`,
                  `${officeSettings.office_name_ta} · பொது தகவல் தளம்`,
                  `${officeSettings.office_name_en} · Public Information Portal`
                )}
              </p>
              <p className="truncate text-[11px] text-violet-700/80 dark:text-violet-300">
                {pickLang(
                  lang,
                  'පිවිසීමකින් තොරව ව්‍යාපෘති, බිම් කොටස්, වන්දි/පොලී තත්ත්වය, ගැසට් හා දැන්වීම් බැලීම',
                  'உள்நுழையாமல் திட்டம், காணி, நட்டஈடு/வட்டி நிலை மற்றும் வர்த்தமானி பார்த்தல்',
                  'Public read-only view of project statuses, parcels, claimants, compensation/interest statuses, gazettes & notices'
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="flex items-center rounded-xl border border-violet-200/80 bg-white/75 p-0.5 dark:border-amber-400/25 dark:bg-violet-950/75">
              {(['si', 'ta', 'en'] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    lang === code
                      ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white'
                      : 'text-violet-800 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-violet-900'
                  }`}
                >
                  {code === 'si' ? 'සිං' : code === 'ta' ? 'தமி' : 'EN'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-violet-200/80 bg-white/75 text-violet-900 hover:bg-violet-100 dark:border-amber-400/25 dark:bg-violet-950/75 dark:text-amber-300 dark:hover:bg-violet-900"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onBackToLogin}
              className="hidden items-center gap-1 rounded-xl border border-violet-300/80 bg-white/75 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 sm:inline-flex whitespace-nowrap dark:border-violet-700 dark:bg-violet-900/50 dark:text-violet-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {pickLang(lang, 'පිවිසුම් පිටුව', 'உள்நுழைவுப் பக்கம்', 'Back')}
            </button>

            <button
              type="button"
              onClick={onOpenSignIn}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5" />
              {pickLang(lang, 'නිලධාරී පිවිසුම', 'உள்நுழைக', 'Sign In')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-8">
        {/* Public Portal Segmented Navigation */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPortalTab('search')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
              portalTab === 'search'
                ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                : 'border-violet-200 bg-white/80 text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            {pickLang(
              lang,
              'ව්‍යාපෘති, බිම් කොටස් හා දැන්වීම් සෙවුම',
              'திட்டம், காணி & அறிவிப்புத் தேடல்',
              'Projects, Parcels & Notices Search'
            )}
          </button>
          <button
            type="button"
            onClick={() => setPortalTab('submissions')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
              portalTab === 'submissions'
                ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                : 'border-violet-200 bg-white/80 text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200'
            }`}
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            {pickLang(
              lang,
              'අදහස්, යෝජනා, විරෝධතා, පැමිණිලි හා ඉල්ලීම්',
              'கருத்துகள், பரிந்துரைகள், ஆட்சேபனைகள், முறைப்பாடுகள் & கோரிக்கைகள்',
              'Submit Ideas, Suggestions, Objections, Complaints & Requests'
            )}
          </button>
        </div>

        {portalTab === 'submissions' ? (
          <div className="space-y-6">
            <section className="royal-glass rounded-2xl p-5">
              <div className="mb-4 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                <h1 className="text-base font-extrabold text-violet-950 dark:text-white">
                  {pickLang(
                    lang,
                    'මහජන අදහස්, යෝජනා, විරෝධතා, පැමිණිලි හා ඉල්ලීම් ඉදිරිපත් කිරීම',
                    'பொதுமக்கள் கருத்துகள், பரிந்துரைகள், ஆட்சேபனைகள், முறைப்பாடுகள் மற்றும் கோரிக்கைகள்',
                    'Public Ideas, Suggestions, Objections, Complaints & Requests Portal'
                  )}
                </h1>
                <p className="mt-0.5 text-xs text-violet-700/85 dark:text-violet-300">
                  {pickLang(
                    lang,
                    'ඔබගේ ඉදිරිපත් කිරීම් හා ලේඛන ඉඩම් අත්පත් නිලධාරියා මඟින් ප්‍රාදේශීය ලේකම් වෙත යොමු කර ගන්නා ක්‍රියාමාර්ග Email හෝ නිල ලිපි මඟින් දන්වනු ලැබේ.',
                    'உங்கள் சமர்ப்பிப்புகளும் ஆவணங்களும் காணி அலுவலர் ஊடாக பிரதேச செயலாளருக்கு அனுப்பப்பட்டு நடவடிக்கை எடுக்கப்படும்.',
                    'Your submission and documents are reviewed by the Land Acquisition Officer and forwarded to the Divisional Secretary for official action.'
                  )}
                </p>
              </div>
              <CitizenSubmissionForm
                lang={lang}
                source="public"
                projects={dataset.Land_projects}
                parcels={dataset.land_parcel}
                gasUrlInput={gasUrlInput}
                onSubmit={onSubmitFeedback}
              />
            </section>

            {/* Status Tracking by Ref ID & NIC */}
            <section className="royal-glass rounded-2xl p-5">
              <h2 className="text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(
                  lang,
                  'ඔබගේ ඉදිරිපත් කිරීමේ තත්ත්වය හා ප්‍රාදේශීය ලේකම් තීරණය පරීක්ෂා කරන්න',
                  'உங்கள் சமர்ப்பிப்பின் நிலை மற்றும் பிரதேச செயலாளரின் முடிவைப் பார்க்கவும்',
                  'Check Your Submission Progress & Divisional Secretary Action'
                )}
              </h2>
              <form onSubmit={handleCheckSubmissionStatus} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={lookupRef}
                  onChange={(e) => setLookupRef(e.target.value)}
                  placeholder={pickLang(lang, 'යොමු අංකය (උදා: SUB-...)', 'குறிப்பு எண் (SUB-...)', 'Reference ID (e.g., SUB-...)')}
                  className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <input
                  type="text"
                  required
                  value={lookupNic}
                  onChange={(e) => setLookupNic(e.target.value)}
                  placeholder={pickLang(lang, 'NIC අංකය', 'NIC எண்', 'Your NIC Number')}
                  className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={lookupBusy}
                  className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
                >
                  {lookupBusy
                    ? pickLang(lang, 'සොයමින්...', 'தேடுகிறது...', 'Searching...')
                    : pickLang(lang, 'තත්ත්වය බලන්න', 'நிலையைப் பார்', 'Check Status')}
                </button>
              </form>

              {lookupResults !== null && (
                <div className="mt-4 space-y-3">
                  {lookupResults.length === 0 ? (
                    <p className="text-xs text-violet-700 dark:text-violet-300">
                      {pickLang(
                        lang,
                        'ඇතුළත් කළ යොමු අංකයට හා NIC අංකයට ගැළපෙන වාර්තා හමු නොවීය.',
                        'பொருந்தும் பதிவுகள் எதுவும் இல்லை.',
                        'No matching submission found for that Reference ID and NIC.'
                      )}
                    </p>
                  ) : (
                    lookupResults.map((sub) => (
                      <div
                        key={sub.id}
                        className="rounded-xl border border-violet-200 bg-white/80 p-4 text-xs dark:border-violet-700 dark:bg-violet-950/60"
                      >
                        <p className="font-mono font-bold text-violet-800 dark:text-amber-300">
                          {sub.id} · {categoryLabel(lang, sub.category)} · {submissionStatusLabel(lang, sub.status)}
                        </p>
                        <p className="mt-1 font-bold text-violet-950 dark:text-white">{sub.subject}</p>
                        {sub.officer_action_note && (
                          <p className="mt-2 text-violet-900 dark:text-violet-200">
                            <span className="font-semibold">
                              {pickLang(lang, 'ඉඩම් අත්පත් නිලධාරි සටහන:', 'அலுவலர் குறிப்பு:', 'Officer Review:')}{' '}
                            </span>
                            {sub.officer_action_note}
                          </p>
                        )}
                        {sub.ds_decision_note && (
                          <p className="mt-1.5 text-emerald-900 dark:text-emerald-300">
                            <span className="font-semibold">
                              {pickLang(lang, 'ප්‍රාදේශීය ලේකම් තීරණය:', 'பிரதேச செயலாளர் முடிவு:', 'DS Decision:')}{' '}
                            </span>
                            {sub.ds_decision_note}
                          </p>
                        )}
                        {sub.ds_action_steps && (
                          <p className="mt-1 whitespace-pre-wrap text-violet-800 dark:text-violet-200">
                            {sub.ds_action_steps}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          </div>
        ) : (
        <>
        {/* Search Panel (Person Name partial, Project Name partial, Plan Number) */}
        <section className="royal-glass rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
            <div>
              <h1 className="text-base font-extrabold text-violet-950 dark:text-white">
                {pickLang(
                  lang,
                  'ඉඩම් අත්පත් කර ගැනීම් මහජන සෙවුම (පිවිසීමකින් තොරව)',
                  'பொது காணி சுவீகரிப்புத் தேடல்',
                  'Public Land Acquisition Search'
                )}
              </h1>
              <p className="mt-0.5 text-xs text-violet-700/85 dark:text-violet-300">
                {pickLang(
                  lang,
                  'පුද්ගලයාගේ නමේ කොටසක්, ව්‍යාපෘතියේ නමේ කොටසක් හෝ පිඹුරු අංකය ඇතුළත් කර සොයන්න.',
                  'நபரின் பெயர் பகுதி, திட்டத்தின் பெயர் பகுதி அல்லது வரைபட எண் மூலம் தேடவும்.',
                  'Search using a partial person name, partial project name/code, or survey/preliminary plan number.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-violet-800 tabular-nums dark:text-amber-300">
              <span>
                {projectGroups.length} {pickLang(lang, 'ව්‍යාපෘති', 'திட்டங்கள்', 'Projects')} · {totalMatchedParcels}{' '}
                {pickLang(lang, 'බිම් කොටස්', 'காணிகள்', 'Parcels')}
              </span>
              {(personQuery || projectQuery || planQuery) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 rounded-xl border border-violet-300 bg-white px-2.5 py-1 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900 dark:text-amber-200"
                >
                  <RotateCcw className="h-3 w-3" />
                  {pickLang(lang, 'හිස් කරන්න', 'மீட்டமை', 'Clear')}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'පුද්ගලයාගේ නම (කොටසක්)', 'நபரின் பெயர் (பகுதி)', 'Person Name (Partial)')}
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-violet-400" />
                <input
                  type="text"
                  value={personQuery}
                  onChange={(e) => setPersonQuery(e.target.value)}
                  placeholder={pickLang(lang, 'උදා: සිල්වා / ජයවර්ධන...', 'எ.கா: சில்வா...', 'e.g. Silva / Bandara...')}
                  className="w-full rounded-xl border border-violet-200 bg-white/90 py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'ව්‍යාපෘතියේ නම / කේතය (කොටසක්)', 'திட்டத்தின் பெயர் / குறியீடு', 'Project Name / Code (Partial)')}
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-violet-400" />
                <input
                  type="text"
                  value={projectQuery}
                  onChange={(e) => setProjectQuery(e.target.value)}
                  placeholder={pickLang(lang, 'උදා: සමරදෙනිය / මාර්ග...', 'எ.கா: சாலை / MTR...', 'e.g. Road / School / MTR...')}
                  className="w-full rounded-xl border border-violet-200 bg-white/90 py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'පිඹුරු අංකය / බිම් කොටස් අංකය', 'வரைபட எண் / காணி எண்', 'Plan Number / Parcel No')}
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-violet-400" />
                <input
                  type="text"
                  value={planQuery}
                  onChange={(e) => setPlanQuery(e.target.value)}
                  placeholder={pickLang(lang, 'උදා: PP/MTR/1841 හෝ L-1...', 'எ.கா: PP/MTR/1841...', 'e.g. PP Matara / PP/MTR/...')}
                  className="w-full rounded-xl border border-violet-200 bg-white/90 py-2 pl-8 pr-3 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Results */}
        {projectGroups.length === 0 ? (
          <div className="royal-glass rounded-2xl p-10 text-center text-sm text-violet-700 dark:text-violet-300">
            {pickLang(
              lang,
              'ඔබ ඇතුළත් කළ සෙවුම් විස්තර වලට ගැළපෙන ව්‍යාපෘති හෝ බිම් කොටස් හමු නොවීය.',
              'உங்கள் தேடலுக்குப் பொருந்தும் திட்டங்கள் அல்லது காணிகள் இல்லை.',
              'No projects or land parcels match your search criteria.'
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {projectGroups.map(({ project, allParcels, matchedParcels }) => {
              const showAllInCard = Boolean(expandedProjectIds[project.id]);
              const shownParcels = showAllInCard ? allParcels : matchedParcels;

              return (
                <article key={project.id} className="royal-glass rounded-2xl p-5">
                  {/* Project Header */}
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-violet-200/70 pb-4 dark:border-amber-400/20">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                          {project.project_code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-violet-700 dark:text-violet-300">
                          {project.gn_division || officeSettings.office_name_en}
                        </span>
                        {project.gazette_number && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-violet-800 dark:text-violet-200">
                              {pickLang(lang, 'ගැසට්', 'வர்த்தமானி', 'Gazette')}: {project.gazette_number}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="mt-1 text-base font-bold text-violet-950 dark:text-white">
                        {project.project_name}
                      </h2>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-violet-700 dark:text-violet-300">
                        <Building2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{project.requesting_institution || officeSettings.office_name_en}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {pickLang(lang, 'මුළු බිම් කොටස්', 'மொத்த காணிகள்', 'Total Parcels')}: {allParcels.length}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="rounded-xl border border-violet-200/80 bg-white/80 px-3 py-1.5 text-xs font-bold dark:border-violet-700 dark:bg-violet-950/70">
                        <span className="mr-1.5 text-violet-600 dark:text-violet-300">
                          {pickLang(lang, 'ව්‍යාපෘති තත්ත්වය:', 'திட்ட நிலை:', 'Project Status:')}
                        </span>
                        <span
                          className={
                            project.status === 'Completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : project.status === 'On Hold'
                                ? 'text-rose-700 dark:text-rose-400'
                                : project.status === 'Pending'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-violet-800 dark:text-amber-200'
                          }
                        >
                          {project.status}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Gazettes & Notices Row */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-violet-900 dark:text-amber-200">
                        {pickLang(lang, 'ගැසට් හා දැන්වීම්:', 'வர்த்தமானி & அறிவிப்புகள்:', 'Gazettes & Notices:')}
                      </span>
                      {project.gazette_number && (
                        <span className="font-mono text-violet-800 dark:text-violet-200">
                          {project.gazette_number}
                        </span>
                      )}
                      {(project.gazette_files || []).length === 0 && !project.gazette_number && (
                        <span className="text-violet-600/80 dark:text-violet-400">
                          {pickLang(lang, 'ගැසට් ගොනු තවම අමුණා නැත', 'வர்த்தமானி கோப்பு இல்லை', 'No gazette files attached')}
                        </span>
                      )}
                      {(project.gazette_files || []).map((gf) =>
                        gf.archivedToZipAt ? (
                          <button
                            key={gf.id}
                            type="button"
                            onClick={() => onPreviewGazette(gf, project)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {gf.name} ({pickLang(lang, 'ZIP Backup ලෙස බාගත කර ඇත', 'ZIP காப்பு', 'Archived in ZIP')})
                          </button>
                        ) : gf.url ? (
                          <a
                            key={gf.id}
                            href={gf.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {gf.name || pickLang(lang, 'ගැසට් බලන්න', 'வர்த்தமானி பார்', 'View Gazette')}
                          </a>
                        ) : (
                          <button
                            key={gf.id}
                            type="button"
                            onClick={() => onPreviewGazette(gf, project)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {gf.name || pickLang(lang, 'ගැසට් බලන්න', 'வர்த்தமானி பார்', 'View Gazette')}
                          </button>
                        )
                      )}
                    </div>

                    {hasParcelLevelQuery && allParcels.length > matchedParcels.length && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProjectIds((prev) => ({ ...prev, [project.id]: !showAllInCard }))
                        }
                        className="text-xs font-bold text-violet-700 hover:underline dark:text-amber-300"
                      >
                        {showAllInCard
                          ? pickLang(lang, 'ගැළපෙන කොටස් පමණක් පෙන්වන්න', 'பொருந்தியவை மட்டும்', 'Show matched only')
                          : pickLang(
                              lang,
                              `මෙම ව්‍යාපෘතියේ සියලු බිම් කොටස් (${allParcels.length}) බලන්න`,
                              `அனைத்துக் காணிகளையும் (${allParcels.length}) பார்`,
                              `Show all ${allParcels.length} parcels`
                            )}
                      </button>
                    )}
                  </div>

                  {/* Parcels Grid */}
                  {shownParcels.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-violet-200 p-4 text-center text-xs text-violet-600 dark:border-violet-800 dark:text-violet-300">
                      {pickLang(
                        lang,
                        'මෙම ව්‍යාපෘතියට බිම් කොටස් තවම ඇතුළත් කර නැත.',
                        'இந்தத் திட்டத்தில் காணிகள் இன்னும் சேர்க்கப்படவில்லை.',
                        'No parcels registered under this project yet.'
                      )}
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {shownParcels.map((pcl) => {
                        const owners = resolveParcelOwners(pcl);
                        const comps = resolveParcelComps(pcl);
                        const interests = resolveParcelInterests(pcl);
                        const stageDef = ACQUISITION_STAGES.find((s) => s.code === pcl.current_status);
                        const poduCode = resolveParcelPoduStatus(pcl, dataset.custom_statuses || []);

                        return (
                          <div
                            key={pcl.id}
                            className="rounded-xl border border-violet-200/80 bg-white/75 p-4 text-xs dark:border-violet-700/60 dark:bg-violet-950/60"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-violet-100 pb-3 dark:border-violet-800/70">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-sm font-bold text-violet-950 dark:text-amber-200">
                                    {pcl.parcel_id || pcl.parcel_number}
                                    {pcl.lotNo ? ` (${pcl.lotNo})` : ''}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono text-violet-700 dark:text-violet-300">
                                    {pickLang(lang, 'පිඹුරු අංකය', 'வரைபட எண்', 'Plan')}:{' '}
                                    {pcl.preliminary_plan_no || pcl.surveyPlan || '—'}
                                  </span>
                                  {pcl.land_extent && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-violet-700 dark:text-violet-300">{pcl.land_extent}</span>
                                    </>
                                  )}
                                </div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-violet-900 dark:text-amber-200">
                                    {pickLang(lang, 'බිම් කොටස් තත්ත්වය:', 'காணி நிலை:', 'Parcel Status:')}
                                  </span>
                                  <span className="font-bold text-violet-950 dark:text-white">
                                    [පොදු {poduCode}] {pcl.sub_status || stageLabel(lang, stageDef)}
                                  </span>
                                  {pcl.status_date && (
                                    <span className="font-mono text-[11px] text-violet-600 dark:text-violet-300">
                                      ({pcl.status_date})
                                    </span>
                                  )}
                                </div>
                                {(pcl.boundary_north || pcl.boundary_east || pcl.boundary_south || pcl.boundary_west) && (
                                  <p className="mt-1 text-[11px] text-violet-700/90 dark:text-violet-300/90">
                                    <span className="font-semibold">{pickLang(lang, 'හතර මායිම්:', 'நான்கு எல்லைகள்:', 'Boundaries:')}</span>{' '}
                                    {pcl.boundary_north ? `උ: ${pcl.boundary_north}` : ''}
                                    {pcl.boundary_east ? ` · නැ: ${pcl.boundary_east}` : ''}
                                    {pcl.boundary_south ? ` · ද: ${pcl.boundary_south}` : ''}
                                    {pcl.boundary_west ? ` · බ: ${pcl.boundary_west}` : ''}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => setNoticeTarget({ project, parcel: pcl })}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap dark:border-amber-400/30 dark:bg-amber-500/20 dark:text-amber-200"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                {pickLang(lang, 'දැන්වීම බලන්න', 'அறிவிப்பைப் பார்', 'View Notice')}
                              </button>
                            </div>

                            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
                              {/* Claimants count, names & person status (NO NIC/phone/address) */}
                              <div>
                                <p className="mb-1.5 flex items-center gap-1.5 font-bold text-violet-900 dark:text-violet-200">
                                  <Users className="h-3.5 w-3.5" />
                                  {pickLang(lang, 'පුද්ගලයන් ගණන හා නම්', 'நபர்களின் எண்ணிக்கை & பெயர்கள்', 'Persons Count & Names')} (
                                  <span className="font-mono tabular-nums">{owners.length}</span>)
                                </p>
                                {owners.length === 0 ? (
                                  <p className="text-violet-600/80 dark:text-violet-400">
                                    {pickLang(lang, 'පුද්ගල තොරතුරු ඇතුළත් කර නැත', 'உரிமையாளர் தகவல் இல்லை', 'No claimants listed yet')}
                                  </p>
                                ) : (
                                  <ul className="space-y-1.5">
                                    {owners.map((o) => (
                                      <li key={o.id} className="text-violet-900 dark:text-violet-100">
                                        <span className="font-semibold">{o.person_name}</span>
                                        <span className="text-violet-600 dark:text-violet-300">
                                          {' '}
                                          · {formatOptionByLang(o.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang)}
                                        </span>
                                        <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                                          {pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}:{' '}
                                          {formatOptionByLang(o.current_status, PERSON_STATUS_OPTIONS, lang)}
                                          {o.status_date ? ` (${o.status_date})` : ''}
                                        </p>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>

                              {/* Compensation Status Only (NO LKR money amounts) */}
                              <div>
                                <p className="mb-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                                  {pickLang(lang, 'වන්දි තත්ත්වය', 'நட்டஈட்டு நிலை', 'Compensation Status')}
                                </p>
                                {comps.length === 0 ? (
                                  <p className="text-violet-600/80 dark:text-violet-400">
                                    {pickLang(lang, 'වන්දි තත්ත්වය තවම ඇතුළත් කර නැත', 'நட்டஈடு நிலை இல்லை', 'No compensation status recorded')}
                                  </p>
                                ) : (
                                  <ul className="space-y-1.5">
                                    {comps.map((c) => {
                                      const ownerName = findOwnerName(c.person_id, c.personal_id);
                                      return (
                                        <li key={c.id} className="text-violet-900 dark:text-violet-100">
                                          {ownerName && <span className="font-semibold">{ownerName}: </span>}
                                          <span className="font-medium text-emerald-800 dark:text-emerald-300">
                                            {formatOptionByLang(c.current_status, COMPENSATION_STATUS_OPTIONS, lang)}
                                          </span>
                                          {c.status_date && (
                                            <span className="ml-1 font-mono text-[10px] text-violet-600 dark:text-violet-300">
                                              ({c.status_date})
                                            </span>
                                          )}
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                              </div>

                              {/* Interest Status Only (NO LKR money amounts) */}
                              <div>
                                <p className="mb-1.5 font-bold text-amber-800 dark:text-amber-300">
                                  {pickLang(lang, 'පොලී තත්ත්වය', 'வட்டி நிலை', 'Interest Status')}
                                </p>
                                {interests.length === 0 ? (
                                  <p className="text-violet-600/80 dark:text-violet-400">
                                    {pickLang(lang, 'පොලී තත්ත්වය තවම ඇතුළත් කර නැත', 'வட்டி நிலை இல்லை', 'No interest status recorded')}
                                  </p>
                                ) : (
                                  <ul className="space-y-1.5">
                                    {interests.map((intr) => {
                                      const ownerName = findOwnerName(intr.person_id, intr.personal_id);
                                      return (
                                        <li key={intr.id} className="text-violet-900 dark:text-violet-100">
                                          {ownerName && <span className="font-semibold">{ownerName}: </span>}
                                          <span className="font-medium text-amber-800 dark:text-amber-300">
                                            {formatOptionByLang(intr.current_status, INTEREST_STATUS_OPTIONS, lang)}
                                          </span>
                                          {intr.status_date && (
                                            <span className="ml-1 font-mono text-[10px] text-violet-600 dark:text-violet-300">
                                              ({intr.status_date})
                                            </span>
                                          )}
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
        </>
        )}
      </main>

      {/* Read-only Public Notice Modal (NO NIC, NO financial amounts) */}
      {noticeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-violet-950/65 p-4 backdrop-blur-sm"
          onClick={() => setNoticeTarget(null)}
        >
          <div
            className="royal-glass my-auto w-full max-w-2xl rounded-2xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(
                  lang,
                  'මහජන දැන්වීම් හා ගැසට් විස්තරය (කියවීමට පමණි)',
                  'பொது அறிவிப்பு & வர்த்தமானி விவரம்',
                  'Public Acquisition Notice Summary'
                )}
              </h3>
              <button
                type="button"
                onClick={() => setNoticeTarget(null)}
                className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
              >
                {pickLang(lang, 'වසන්න', 'மூடு', 'Close')}
              </button>
            </div>

            <div className="rounded-xl border border-violet-200 bg-white p-5 text-xs text-slate-900">
              <div className="border-b border-slate-300 pb-3 text-center">
                <p className="font-semibold text-slate-600">
                  {pickLang(
                    lang,
                    `${officeSettings.office_name_si} · ඉඩම් අත්පත් කර ගැනීමේ අංශය`,
                    `${officeSettings.office_name_ta} · காணி சுவீகரிப்பு பிரிவு`,
                    `${officeSettings.office_name_en} · Land Acquisition Division`
                  )}
                </p>
                <h4 className="mt-1 text-sm font-bold text-slate-900">
                  {stageLabel(
                    lang,
                    ACQUISITION_STAGES.find((s) => s.code === noticeTarget.parcel.current_status)
                  )}
                </h4>
                {noticeTarget.parcel.sub_status && (
                  <p className="mt-1 font-semibold text-violet-800">
                    [පොදු {resolveParcelPoduStatus(noticeTarget.parcel)}] {noticeTarget.parcel.sub_status}
                  </p>
                )}
                <p className="mt-1 font-mono text-slate-600">
                  Ref: {noticeTarget.parcel.acquisition_reference || noticeTarget.project.acquisition_ref || '—'} · Gazette:{' '}
                  {noticeTarget.parcel.gazette_reference_no || noticeTarget.project.gazette_number || '—'}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-slate-500">{pickLang(lang, 'ව්‍යාපෘතිය හා තත්ත්වය', 'திட்டம் & நிலை', 'Project & Status')}</p>
                  <p className="font-semibold">
                    {noticeTarget.project.project_name} ({noticeTarget.project.status})
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">{pickLang(lang, 'බිම් කොටස හා පිඹුර', 'காணி & வரைபடம்', 'Parcel & Plan')}</p>
                  <p className="font-mono font-semibold">
                    {noticeTarget.parcel.parcel_id || noticeTarget.parcel.parcel_number} ({noticeTarget.parcel.lotNo || '—'}) ·{' '}
                    {noticeTarget.parcel.preliminary_plan_no || noticeTarget.parcel.surveyPlan || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">{pickLang(lang, 'ග්‍රාම නිලධාරී වසම', 'GN பிரிவு', 'GN Division')}</p>
                  <p className="font-semibold">{noticeTarget.parcel.GnDivision || noticeTarget.project.gn_division || '—'}</p>
                </div>
                <div>
                  <p className="text-slate-500">{pickLang(lang, 'භූමි ප්‍රමාණය', 'நில அளவு', 'Extent')}</p>
                  <p className="font-mono font-semibold">{noticeTarget.parcel.land_extent || '—'}</p>
                </div>
              </div>

              {(noticeTarget.parcel.boundary_north ||
                noticeTarget.parcel.boundary_east ||
                noticeTarget.parcel.boundary_south ||
                noticeTarget.parcel.boundary_west) && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <p className="mb-1 text-[11px] font-semibold text-slate-700">
                    {pickLang(lang, 'හතර මායිම් (Four Boundaries)', 'நான்கு எல்லைகள்', 'Four Boundaries')}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-800">
                    <p><span className="font-semibold">උතුර:</span> {noticeTarget.parcel.boundary_north || '—'}</p>
                    <p><span className="font-semibold">නැගෙනහිර:</span> {noticeTarget.parcel.boundary_east || '—'}</p>
                    <p><span className="font-semibold">දකුණ:</span> {noticeTarget.parcel.boundary_south || '—'}</p>
                    <p><span className="font-semibold">බටහිර:</span> {noticeTarget.parcel.boundary_west || '—'}</p>
                  </div>
                </div>
              )}

              <div className="mt-4 border-t border-slate-200 pt-3">
                {(() => {
                  const owners = resolveParcelOwners(noticeTarget.parcel);
                  return (
                    <>
                      <p className="mb-1.5 font-semibold text-slate-700">
                        {pickLang(lang, 'හිමිකම්කරුවන්', 'உரிமையாளர்கள்', 'Claimants')} ({owners.length})
                      </p>
                      {owners.length === 0 ? (
                        <p className="text-slate-500">—</p>
                      ) : (
                        owners.map((o) => (
                          <p key={o.id} className="text-slate-800">
                            • {o.person_name} ({formatOptionByLang(o.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang)}) —{' '}
                            <span className="font-semibold">
                              {formatOptionByLang(o.current_status, PERSON_STATUS_OPTIONS, lang)}
                            </span>
                            {o.status_date ? ` [${o.status_date}]` : ''}
                          </p>
                        ))
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
