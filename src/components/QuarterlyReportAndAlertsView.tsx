import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Download, Printer, SlidersHorizontal } from 'lucide-react';
import { pickLang, stageLabel, stageResponsible } from '../i18n/labels';
import {
  ACQUISITION_STAGES,
  type LandAcquisitionDataset,
  type Language,
} from '../types/landAcquisition';
import { buildSingleTableWorkbook, downloadBlob } from '../utils/excelExport';

interface QuarterlyReportAndAlertsViewProps {
  mode: 'alerts' | 'reports';
  lang: Language;
  dataset: LandAcquisitionDataset;
  onCompleteAlert: (alertId: string) => void;
  canEdit: boolean;
  canPrint: boolean;
}

const REFERENCE_TODAY_MS = Date.now();

export function QuarterlyReportAndAlertsView({
  mode,
  lang,
  dataset,
  onCompleteAlert,
  canEdit,
  canPrint,
}: QuarterlyReportAndAlertsViewProps) {
  const [alertFilter, setAlertFilter] = useState<'all' | 'overdue' | 'upcoming' | 'completed'>('overdue');
  const [reportYear, setReportYear] = useState('2026');
  const [reportQuarter, setReportQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q4');
  const [showCustomCols, setShowCustomCols] = useState(false);
  const [customColumns, setCustomColumns] = useState<string[]>([
    'Stage No & Legal Step',
    'Parcels in Stage',
    'Completed / Verified',
    'Overdue Alerts',
    'Awarded Compensation (LKR)',
    'Paid Compensation (LKR)',
  ]);
  const [newColName, setNewColName] = useState('');

  const enrichedAlerts = useMemo(() => {
    return dataset.status_workflow_alerts.map((alr) => {
      const dueMs = Date.parse(alr.due_date || alr.entered_date);
      const diffDays = Math.floor((REFERENCE_TODAY_MS - dueMs) / 86400000);
      const isOverdue = !alr.is_completed && diffDays > 0;
      const parcel = dataset.land_parcel.find((p) => p.id === alr.parcel_id);
      const project = dataset.Land_projects.find((pr) => pr.id === alr.project_id);
      const stage = ACQUISITION_STAGES.find((s) => s.code === alr.latest_status);
      const nextStage = ACQUISITION_STAGES.find((s) => s.code === alr.next_status);
      return {
        ...alr,
        diffDays,
        isOverdue,
        parcel,
        project,
        stage,
        nextStage,
      };
    });
  }, [dataset]);

  const filteredAlerts = useMemo(() => {
    return enrichedAlerts.filter((a) => {
      if (alertFilter === 'overdue') return a.isOverdue;
      if (alertFilter === 'upcoming') return !a.is_completed && !a.isOverdue;
      if (alertFilter === 'completed') return a.is_completed;
      return true;
    });
  }, [enrichedAlerts, alertFilter]);

  const quarterlyRows = useMemo(() => {
    return ACQUISITION_STAGES.map((stage) => {
      const stageParcels = dataset.land_parcel.filter((p) => p.current_status === stage.code);
      const stageParcelIds = new Set(stageParcels.map((p) => p.id));
      const overdueCount = enrichedAlerts.filter(
        (a) => a.latest_status === stage.code && a.isOverdue
      ).length;

      const comps = dataset.land_compensation.filter((c) => stageParcelIds.has(c.parcel_id));
      const awarded = comps.reduce((s, c) => s + c.compensation_amount, 0);
      const paid = comps
        .filter((c) => c.current_status === 'Paid')
        .reduce((s, c) => s + c.compensation_amount, 0);

      return {
        stage,
        parcelCount: stageParcels.length,
        overdueCount,
        awarded,
        paid,
      };
    });
  }, [dataset, enrichedAlerts]);

  const totals = useMemo(() => {
    const totalAwarded = dataset.land_compensation.reduce((s, c) => s + c.compensation_amount, 0);
    const totalPaid = dataset.land_compensation
      .filter((c) => c.current_status === 'Paid')
      .reduce((s, c) => s + c.compensation_amount, 0);
    const totalInterest = dataset.land_interest.reduce((s, i) => s + i.interest_amount, 0);
    const completedProjects = dataset.Land_projects.filter((p) => p.status === 'Completed').length;
    return {
      totalProjects: dataset.Land_projects.length,
      completedProjects,
      totalParcels: dataset.land_parcel.length,
      totalAwarded,
      totalPaid,
      totalInterest,
      overdueAlerts: enrichedAlerts.filter((a) => a.isOverdue).length,
    };
  }, [dataset, enrichedAlerts]);

  const handleExportQuarterlyExcel = () => {
    const headers = ['Step No', 'Legal Stage', 'Responsible Agency', 'Parcels', 'Overdue Alerts', 'Awarded LKR', 'Paid LKR'];
    const rows = quarterlyRows.map((r) => [
      r.stage.stepNo,
      stageLabel(lang, r.stage),
      stageResponsible(lang, r.stage),
      r.parcelCount,
      r.overdueCount,
      r.awarded,
      r.paid,
    ]);
    const blob = buildSingleTableWorkbook(`Matara_${reportYear}_${reportQuarter}`, headers, rows);
    downloadBlob(blob, `Matara_DS_Quarterly_Progress_${reportYear}_${reportQuarter}.xlsx`);
  };

  if (mode === 'alerts') {
    return (
      <div className="space-y-5">
        <div className="royal-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
          <div>
            <h3 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'එක් එක් අදියරේ නියමිත කාලසීමාවෙන් පසු කාලසීමා ඇඟවීම්',
                'சட்ட காலக்கெடு எச்சரிக்கைகள் (SLA)',
                'Time-Bound Statutory Workflow SLA Alerts'
              )}
            </h3>
            <p className="text-xs text-violet-700/80 dark:text-violet-300">
              {pickLang(
                lang,
                '4 වගන්තිය (දින 14+), 10 වගන්තිය (දින 14), තක්සේරු (දින 45), වන්දි ගෙවීම් (දින 30), 38 භාරදීම.',
                'பிரிவு 4 (14+ நாட்கள்), பிரிவு 10 (14 நாட்கள்), மதிப்பீடு (45 நாட்கள்), நட்டஈடு (30 நாட்கள்).',
                'Section 4 (14+ days), Section 10 (14-day Court Reference), Valuation (45 days), Compensation (30 days).'
              )}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-violet-200/70 bg-violet-100/60 p-1 dark:border-violet-800 dark:bg-violet-950/60">
            {(['overdue', 'upcoming', 'completed', 'all'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setAlertFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  alertFilter === tab
                    ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                    : 'text-violet-800 hover:bg-white/60 dark:text-violet-200 dark:hover:bg-violet-900/50'
                }`}
              >
                {tab === 'overdue'
                  ? pickLang(lang, 'ප්‍රමාද වූ', 'காலாவதியான', 'Overdue')
                  : tab === 'upcoming'
                    ? pickLang(lang, 'ඉදිරි', 'வரவிருக்கும்', 'Upcoming')
                    : tab === 'completed'
                      ? pickLang(lang, 'සම්පූර්ණ', 'முடிந்தது', 'Completed')
                      : pickLang(lang, 'සියල්ල', 'அனைத்தும்', 'All')}
              </button>
            ))}
          </div>
        </div>

        <div className="royal-glass overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-violet-200/70 bg-violet-100/50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-amber-200">
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'බිම් කොටස / ව්‍යාපෘතිය', 'காணி / திட்டம்', 'Parcel / Project')}</th>
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'වත්මන් අදියර', 'தற்போதைய நிலை', 'Current Stage')}</th>
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'ඊළඟ පියවර', 'அடுத்த நிலை', 'Next Action')}</th>
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'ඇතුළත් දිනය', 'உள்ளிட்ட திகதி', 'Entered Date')}</th>
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'අවසන් දිනය (SLA)', 'கெடு திகதி', 'Due Date (SLA)')}</th>
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'කාලසීමා තත්ත්වය', 'நிலை', 'Timeline State')}</th>
                  <th className="px-4 py-3 text-right font-semibold">{pickLang(lang, 'ක්‍රියාව', 'செயல்', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                {filteredAlerts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-violet-500">
                      {pickLang(lang, 'තෝරාගත් පෙරහනට ගැළපෙන ඇඟවීම් නැත.', 'எச்சரிக்கைகள் எதுவும் இல்லை.', 'No workflow alerts match the selected filter.')}
                    </td>
                  </tr>
                ) : (
                  filteredAlerts.map((alr) => (
                    <tr key={alr.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-violet-950 dark:text-white">{alr.parcel?.parcel_number || alr.parcel_id}</p>
                        <p className="max-w-[240px] truncate text-violet-700 dark:text-violet-300">{alr.project?.project_name}</p>
                      </td>
                      <td className="px-4 py-3 text-violet-900 dark:text-violet-100">{stageLabel(lang, alr.stage)}</td>
                      <td className="px-4 py-3 text-violet-700 dark:text-violet-300">{stageLabel(lang, alr.nextStage)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-violet-700 dark:text-violet-300">{alr.entered_date}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-violet-950 dark:text-amber-200">
                        {alr.due_date} ({alr.allowed_days}d)
                      </td>
                      <td className="px-4 py-3">
                        {alr.is_completed ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> {pickLang(lang, 'සම්පූර්ණයි', 'முடிந்தது', 'Completed')}
                          </span>
                        ) : alr.isOverdue ? (
                          <span className="inline-flex items-center gap-1 font-bold text-rose-700 tabular-nums dark:text-rose-400">
                            <AlertCircle className="h-3.5 w-3.5" /> +{alr.diffDays} {pickLang(lang, 'දින ප්‍රමාදයි', 'நாள் தாமதம்', 'days overdue')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                            <Clock className="h-3.5 w-3.5" /> {Math.abs(alr.diffDays)} {pickLang(lang, 'දින ඉතිරියි', 'நாள் மீதி', 'days left')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!alr.is_completed && canEdit && (
                          <button
                            type="button"
                            onClick={() => onCompleteAlert(alr.id)}
                            className="rounded-lg border border-violet-300 px-2.5 py-1 text-xs font-semibold text-violet-900 hover:bg-violet-100 dark:border-amber-400/30 dark:text-amber-200 dark:hover:bg-violet-900"
                          >
                            {pickLang(lang, 'නිම කළා සලකුණු කරන්න', 'முடிந்ததாகக் குறி', 'Mark Cleared')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="no-print royal-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="mr-2 text-xs font-semibold text-violet-800 dark:text-violet-200">
              {pickLang(lang, 'වර්ෂය', 'ஆண்டு', 'Year')}
            </label>
            <select
              value={reportYear}
              onChange={(e) => setReportYear(e.target.value)}
              className="rounded-xl border border-violet-200 bg-white/90 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            >
              <option value="2024">2024</option>
              <option value="2025">2025</option>
              <option value="2026">2026</option>
            </select>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-violet-200/70 bg-violet-100/60 p-1 dark:border-violet-800 dark:bg-violet-950/60">
            {(['Q1', 'Q2', 'Q3', 'Q4'] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setReportQuarter(q)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  reportQuarter === q
                    ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                    : 'text-violet-800 hover:bg-white/60 dark:text-violet-200'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowCustomCols((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {pickLang(lang, 'ආකෘතිය සකසන්න', 'அட்டவணை வடிவம்', 'Customize Format')}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportQuarterlyExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white/80 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-950 dark:text-amber-200"
          >
            <Download className="h-3.5 w-3.5" />
            {pickLang(lang, 'Excel (.xlsx) ලබාගන්න', 'Excel (.xlsx) பதிவிறக்கு', 'Export Excel (.xlsx)')}
          </button>
          {canPrint && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
            >
              <Printer className="h-3.5 w-3.5" />
              {pickLang(lang, 'වාර්තාව මුද්‍රණය', 'அறிக்கை அச்சிடு', 'Print Report')}
            </button>
          )}
        </div>
      </div>

      {showCustomCols && (
        <div className="no-print royal-glass rounded-2xl p-4 text-xs">
          <p className="mb-2 font-bold text-violet-950 dark:text-white">
            {pickLang(
              lang,
              'කාර්තු ප්‍රගති වාර්තා අමතර තීරු සකසන්න',
              'காலாண்டு அறிக்கை கூடுதல் நெடுவரிசைகள்',
              'Custom Quarterly Progress Format Columns'
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {customColumns.map((col, idx) => (
              <span
                key={col}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-violet-900 dark:border-violet-700 dark:bg-violet-900/50 dark:text-violet-100"
              >
                {col}
                {idx >= 6 && (
                  <button
                    type="button"
                    onClick={() => setCustomColumns((prev) => prev.filter((c) => c !== col))}
                    className="text-rose-600 hover:underline"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="mt-3 flex max-w-sm gap-2">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder={pickLang(lang, 'නව තීරුවක් (උදා: DS අත්සන / සටහන්)', 'புதிய நெடுவரிசை', 'Add custom column (e.g. DS Initials)')}
              className="flex-1 rounded-xl border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (newColName.trim()) {
                  setCustomColumns((prev) => [...prev, newColName.trim()]);
                  setNewColName('');
                }
              }}
              className="rounded-xl bg-violet-700 px-3 py-1.5 font-semibold text-white"
            >
              {pickLang(lang, 'එක් කරන්න', 'சேர்', 'Add')}
            </button>
          </div>
        </div>
      )}

      {/* Printable Official Report Sheet */}
      <div className="royal-glass rounded-2xl p-6">
        <div className="mb-6 border-b border-violet-200/70 pb-4 text-center dark:border-amber-400/20">
          <p className="text-xs font-semibold text-violet-700 dark:text-amber-300">
            {pickLang(
              lang,
              'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · ඉඩම් අත්පත් කර ගැනීමේ අංශය',
              'மாத்தறை பிரதேச செயலகம் · காணி சுவீகரிப்பு பிரிவு',
              'Divisional Secretariat – Matara · Land Acquisition Division'
            )}
          </p>
          <h2 className="mt-1 text-lg font-bold text-violet-950 dark:text-white">
            {pickLang(
              lang,
              `මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය – ${reportYear} (${reportQuarter}) කාර්තු ප්‍රගති වාර්තාව`,
              `மாத்தறை பிரதேச செயலகம் – ${reportYear} (${reportQuarter}) காலாண்டு முன்னேற்ற அறிக்கை`,
              `Matara Divisional Secretariat – Quarterly Progress Report (${reportYear} ${reportQuarter})`
            )}
          </h2>
          <p className="mt-1 text-xs text-violet-600 dark:text-violet-300">
            {pickLang(
              lang,
              `1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනත · සැකසූ දිනය ${new Date().toISOString().slice(0, 10)}`,
              `1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டம் · ${new Date().toISOString().slice(0, 10)}`,
              `Land Acquisition Act No. 9 of 1950 · Generated ${new Date().toISOString().slice(0, 10)}`
            )}
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-4 border-b border-violet-200/60 pb-5 sm:grid-cols-4 dark:border-violet-800">
          <div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {pickLang(lang, 'සම්පූර්ණ ව්‍යාපෘති', 'மொத்த திட்டங்கள்', 'Active & Completed Projects')}
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-violet-950 tabular-nums dark:text-white">
              {totals.completedProjects} / {totals.totalProjects}
            </p>
          </div>
          <div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {pickLang(lang, 'බිම් කොටස් ගණන', 'காணித் துண்டுகள்', 'Tracked Land Parcels')}
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-violet-950 tabular-nums dark:text-white">{totals.totalParcels}</p>
          </div>
          <div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {pickLang(lang, 'මුළු වන්දි තීරණ', 'மொத்த நட்டஈட்டுத் தீர்மானம்', 'Total Compensation Awarded')}
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums dark:text-amber-300">
              LKR {totals.totalAwarded.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {pickLang(lang, 'ගෙවූ වන්දි හා පොලී', 'வழங்கப்பட்ட நட்டஈடு & வட்டி', 'Compensation & Interest Paid')}
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              LKR {(totals.totalPaid + totals.totalInterest).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/80 bg-violet-100/60 text-violet-900 dark:border-violet-800 dark:bg-violet-950/70 dark:text-amber-200">
                <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'අංකය', 'எண்', 'No.')}</th>
                <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'නීතිමය අදියර', 'சட்ட நிலை', 'Acquisition Legal Stage')}</th>
                <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'වගකිවයුතු ආයතනය', 'பொறுப்பு நிறுவனம்', 'Responsible Agency')}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'කොටස්', 'துண்டுகள்', 'Parcels')}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'ප්‍රමාද', 'தாமதம்', 'Overdue')}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'තීරිත වන්දි (LKR)', 'தீர்மானம் (LKR)', 'Awarded (LKR)')}</th>
                <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'ගෙවූ (LKR)', 'செலுத்தியது (LKR)', 'Paid (LKR)')}</th>
                {customColumns.slice(6).map((c) => (
                  <th key={c} className="px-3 py-2.5 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {quarterlyRows.map((row) => (
                <tr key={row.stage.code} className="print-break-inside-avoid">
                  <td className="px-3 py-2 font-mono text-violet-600 dark:text-amber-300">{row.stage.stepNo}</td>
                  <td className="px-3 py-2 font-semibold text-violet-950 dark:text-white">{stageLabel(lang, row.stage)}</td>
                  <td className="px-3 py-2 text-violet-700 dark:text-violet-300">{stageResponsible(lang, row.stage)}</td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-violet-950 tabular-nums dark:text-white">
                    {row.parcelCount}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    <span className={row.overdueCount > 0 ? 'font-bold text-rose-700 dark:text-rose-400' : 'text-violet-400'}>
                      {row.overdueCount}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-violet-900 tabular-nums dark:text-violet-100">
                    {row.awarded > 0 ? row.awarded.toLocaleString() : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                    {row.paid > 0 ? row.paid.toLocaleString() : '—'}
                  </td>
                  {customColumns.slice(6).map((c) => (
                    <td key={c} className="px-3 py-2 text-violet-400">
                      —
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-8 pt-6 text-xs text-violet-700 dark:text-violet-300">
          <div>
            <p className="border-t border-violet-300 pt-2 dark:border-violet-700">
              {pickLang(lang, 'විෂය නිලධාරි (ඉඩම් අත්පත් අංශය)', 'விடய அலுவலர் (காணி சுவீகரிப்பு பிரிவு)', 'Subject Officer (Land Acquisition Division)')}
            </p>
          </div>
          <div>
            <p className="border-t border-violet-300 pt-2 dark:border-violet-700">
              {pickLang(lang, 'ප්‍රාදේශීය ලේකම් / අත්පත් නිලධාරි – මාතර', 'பிரதேச செயலாளர் / சுவீகரிப்பு அலுவலர் – மாத்தறை', 'Divisional Secretary / Acquiring Officer – Matara')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
