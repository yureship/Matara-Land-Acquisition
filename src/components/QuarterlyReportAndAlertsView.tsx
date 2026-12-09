import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Download, Printer } from 'lucide-react';
import { pickLang, stageLabel } from '../i18n/labels';
import {
  ACQUISITION_STAGES,
  QUARTERLY_PODU_COLUMNS,
  deriveParcelWorkflowAlerts,
  parseExtentToHectares,
  parseFlexibleDateMs,
  resolveMatrixPoduColumn,
  resolveParcelPoduStatus,
  resolveSubStatusDef,
  type LandAcquisitionDataset,
  type Language,
} from '../types/landAcquisition';
import { buildQuarterlyMatrixWorkbook, downloadBlob } from '../utils/excelExport';

interface QuarterlyReportAndAlertsViewProps {
  mode: 'alerts' | 'reports';
  lang: Language;
  dataset: LandAcquisitionDataset;
  onCompleteAlert: (alertId: string) => void;
  canEdit: boolean;
  canPrint: boolean;
}

const REFERENCE_TODAY_MS = Date.now();

const QUARTER_META: Record<'Q1' | 'Q2' | 'Q3' | 'Q4', { num: string; cutoffSuffix: string }> = {
  Q1: { num: '01', cutoffSuffix: '-03-31' },
  Q2: { num: '02', cutoffSuffix: '-06-30' },
  Q3: { num: '03', cutoffSuffix: '-09-30' },
  Q4: { num: '04', cutoffSuffix: '-12-31' },
};

export function QuarterlyReportAndAlertsView({
  mode,
  lang,
  dataset,
  onCompleteAlert,
  canEdit,
  canPrint,
}: QuarterlyReportAndAlertsViewProps) {
  const [alertFilter, setAlertFilter] = useState<'all' | 'overdue' | 'upcoming' | 'completed' | null>(null);
  const [reportYear, setReportYear] = useState('2026');
  const [reportQuarter, setReportQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q3');
  const [divisionName, setDivisionName] = useState('මාතර කඩවත්සතර');

  const allWorkflowAlerts = useMemo(() => deriveParcelWorkflowAlerts(dataset), [dataset]);

  const enrichedAlerts = useMemo(() => {
    return allWorkflowAlerts.map((alr) => {
      const dueMs = parseFlexibleDateMs(alr.due_date || alr.entered_date);
      const safeDueMs = Number.isFinite(dueMs) ? dueMs : REFERENCE_TODAY_MS;
      const diffDays = Math.floor((REFERENCE_TODAY_MS - safeDueMs) / 86400000);
      const isOverdue = !alr.is_completed && Number.isFinite(dueMs) && diffDays > 0;
      const parcel = dataset.land_parcel.find(
        (p) => p.id === alr.parcel_id || p.parcel_id === alr.parcel_id || p.parcel_number === alr.parcel_id
      );
      const project = dataset.Land_projects.find(
        (pr) => pr.id === alr.project_id || (parcel?.project_code && pr.project_code === parcel.project_code)
      );
      const stage = ACQUISITION_STAGES.find((s) => s.code === alr.latest_status);
      const nextStage = ACQUISITION_STAGES.find((s) => s.code === alr.next_status);
      const customStatuses = dataset.custom_statuses || [];
      const subDef = resolveSubStatusDef(alr.sub_status || parcel?.sub_status, alr.latest_status, customStatuses);
      const poduStatus = alr.podu_status || (parcel ? resolveParcelPoduStatus(parcel, customStatuses) : subDef?.poduStatus || '2');
      const subStatusText = alr.sub_status || parcel?.sub_status || subDef?.subStatusSi || '';
      const periodLabel = alr.period_label || parcel?.period_label || subDef?.periodLabelSi || `${alr.allowed_days}d`;
      const statusNote = alr.status_note || subDef?.optionalNote || '';

      return {
        ...alr,
        diffDays,
        isOverdue,
        parcel,
        project,
        stage,
        nextStage,
        poduStatus,
        subStatusText,
        periodLabel,
        statusNote,
      };
    });
  }, [allWorkflowAlerts, dataset]);

  const alertCounts = useMemo(() => {
    const overdue = enrichedAlerts.filter((a) => a.isOverdue).length;
    const upcoming = enrichedAlerts.filter((a) => !a.is_completed && !a.isOverdue).length;
    const completed = enrichedAlerts.filter((a) => a.is_completed).length;
    return { overdue, upcoming, completed, all: enrichedAlerts.length };
  }, [enrichedAlerts]);

  const activeAlertFilter: 'all' | 'overdue' | 'upcoming' | 'completed' =
    alertFilter ?? (alertCounts.overdue > 0 ? 'overdue' : 'all');

  const filteredAlerts = useMemo(() => {
    return enrichedAlerts.filter((a) => {
      if (activeAlertFilter === 'overdue') return a.isOverdue;
      if (activeAlertFilter === 'upcoming') return !a.is_completed && !a.isOverdue;
      if (activeAlertFilter === 'completed') return a.is_completed;
      return true;
    });
  }, [enrichedAlerts, activeAlertFilter]);

  const quarterCutoff = `${reportYear}${QUARTER_META[reportQuarter].cutoffSuffix}`;
  const matrixTitle = `${reportYear} වර්ෂයේ ${QUARTER_META[reportQuarter].num} වන කාර්තුවට අදාළ අත්පත් ප්‍රගතිය - ${divisionName}`;

  const matrixRows = useMemo(() => {
    return dataset.Land_projects.filter((proj) => !proj.start_date || proj.start_date <= quarterCutoff).map((proj, index) => {
      const projParcels = dataset.land_parcel.filter(
        (pcl) => pcl.project_id === proj.id && (!pcl.status_date || pcl.status_date <= quarterCutoff)
      );
      const totalHectares = projParcels.reduce((sum, pcl) => sum + parseExtentToHectares(pcl.land_extent), 0);
      const counts: Record<string, number> = {};
      for (const col of QUARTERLY_PODU_COLUMNS) {
        counts[col] = 0;
      }
      counts['වෙනත්'] = 0;

      const incompleteYears: number[] = [];

      const customStatuses = dataset.custom_statuses || [];
      for (const pcl of projParcels) {
        const podu = resolveParcelPoduStatus(pcl, customStatuses);
        const col = resolveMatrixPoduColumn(podu);
        counts[col] = (counts[col] || 0) + 1;

        if (podu !== 'රජයේ අයිතිය' && pcl.current_status !== '17_HANDOVER') {
          const yrStr = (pcl.status_date || proj.start_date || '').slice(0, 4);
          const yr = Number(yrStr);
          if (Number.isFinite(yr) && yr > 1950) {
            incompleteYears.push(yr);
          }
        }
      }

      const completedCount = counts['රජයේ අයිතිය'] || 0;
      const otherCount = counts['වෙනත්'] || 0;
      const rowTotal = projParcels.length;
      const nearestIncompleteYear =
        incompleteYears.length > 0
          ? String(Math.min(...incompleteYears))
          : completedCount < rowTotal && proj.start_date
            ? proj.start_date.slice(0, 4)
            : '—';

      return {
        serialNo: index + 1,
        project: proj,
        totalHectares,
        parcelCount: rowTotal,
        counts,
        completedCount,
        nearestIncompleteYear,
        otherCount,
        rowTotal,
      };
    });
  }, [dataset.Land_projects, dataset.land_parcel, dataset.custom_statuses, quarterCutoff]);

  const matrixFooterTotals = useMemo(() => {
    const colSums: Record<string, number> = {};
    for (const col of QUARTERLY_PODU_COLUMNS) {
      colSums[col] = 0;
    }
    let hectares = 0;
    let parcels = 0;
    let completed = 0;
    let other = 0;
    let grandTotal = 0;

    for (const r of matrixRows) {
      hectares += r.totalHectares;
      parcels += r.parcelCount;
      completed += r.completedCount;
      other += r.otherCount;
      grandTotal += r.rowTotal;
      for (const col of QUARTERLY_PODU_COLUMNS) {
        colSums[col] += r.counts[col] || 0;
      }
    }

    return { hectares, parcels, colSums, completed, other, grandTotal };
  }, [matrixRows]);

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
    const headers = [
      'අනු අංකය',
      'අත්පත් යෝජනාව',
      'භූමි ප්‍රමාණය (හෙක්ටයාර)',
      'කැබලි ගණන',
      ...QUARTERLY_PODU_COLUMNS,
      'වැඩ අවසන් කැබලි ගණන',
      'අවසන් නොකරන ලද ආසන්න වර්ෂය',
      'වෙනත්',
      'එකතුව',
    ];
    const rows: Array<Array<string | number>> = matrixRows.map((r) => [
      r.serialNo,
      `${r.project.acquisition_ref || r.project.project_code} - ${r.project.project_name}`,
      Number(r.totalHectares.toFixed(4)),
      r.parcelCount,
      ...QUARTERLY_PODU_COLUMNS.map((c) => r.counts[c] || 0),
      r.completedCount,
      r.nearestIncompleteYear,
      r.otherCount,
      r.rowTotal,
    ]);
    rows.push([
      '',
      'එකතුව',
      Number(matrixFooterTotals.hectares.toFixed(4)),
      matrixFooterTotals.parcels,
      ...QUARTERLY_PODU_COLUMNS.map((c) => matrixFooterTotals.colSums[c] || 0),
      matrixFooterTotals.completed,
      '',
      matrixFooterTotals.other,
      matrixFooterTotals.grandTotal,
    ]);
    const blob = buildQuarterlyMatrixWorkbook(matrixTitle, headers, rows);
    downloadBlob(blob, `Matara_Quarterly_Progress_${reportYear}_${reportQuarter}.xlsx`);
  };

  if (mode === 'alerts') {
    return (
      <div className="space-y-5">
        <div className="royal-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
          <div>
            <h3 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'බි-13 තත්ත්වය හා නියමිත කාලසීමාව අනුව කාලසීමා ඇඟවීම් (SLA Alerts)',
                'படிவம் பி-13 மற்றும் சட்ட காலக்கெடு எச்சரிக்கைகள் (SLA)',
                'Form බි - 13 Date-Based SLA Workflow Alerts'
              )}
            </h3>
            <p className="text-xs text-violet-700/80 dark:text-violet-300">
              {pickLang(
                lang,
                'සති 02 (දින 14), සති 03 (දින 21), හෝ මාස 01 (දින 30) කාලසීමාව අදාළ තත්ත්ව දිනය (Status Date) අනුව ස්වයංක්‍රීයව ගණනය කෙරේ.',
                '2 வாரம் (14 நாட்கள்), 3 வாரம் (21 நாட்கள்) அல்லது 1 மாதம் (30 நாட்கள்) நிலைத் திகதியிலிருந்து கணக்கிடப்படுகிறது.',
                'Computed directly from status date using Form බි-13 time periods (සති 02 / සති 03 / මාස 01).'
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
                  activeAlertFilter === tab
                    ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                    : 'text-violet-800 hover:bg-white/60 dark:text-violet-200 dark:hover:bg-violet-900/50'
                }`}
              >
                {tab === 'overdue'
                  ? `${pickLang(lang, 'ප්‍රමාද වූ', 'காலாவதியான', 'Overdue')} (${alertCounts.overdue})`
                  : tab === 'upcoming'
                    ? `${pickLang(lang, 'ඉදිරි', 'வரவிருக்கும்', 'Upcoming')} (${alertCounts.upcoming})`
                    : tab === 'completed'
                      ? `${pickLang(lang, 'සම්පූර්ණ', 'முடிந்தது', 'Completed')} (${alertCounts.completed})`
                      : `${pickLang(lang, 'සියල්ල', 'அனைத்தும்', 'All')} (${alertCounts.all})`}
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
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'පොදු / බි-13 උප තත්ත්වය', 'பொது / துணை நிலை', 'Podu & බි-13 Sub-Status')}</th>
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'කාලසීමාව', 'கால அளவு', 'Period')}</th>
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'තත්ත්ව දිනය', 'நிலைத் திகதி', 'Status Date')}</th>
                  <th className="px-4 py-3 font-semibold">{pickLang(lang, 'Alert දිනය (Due)', 'எச்சரிக்கை திகதி', 'Due Date (Alert)')}</th>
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
                        <p className="max-w-[210px] truncate text-violet-700 dark:text-violet-300">{alr.project?.project_name}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-violet-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-amber-500 dark:text-violet-950">
                            පොදු {alr.poduStatus}
                          </span>
                          {alr.statusNote && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-200">
                              {alr.statusNote}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 max-w-[260px] text-violet-900 dark:text-violet-100">
                          {alr.subStatusText || stageLabel(lang, alr.stage)}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-amber-800 dark:text-amber-300">
                        {alr.periodLabel} ({alr.allowed_days}d)
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-violet-700 dark:text-violet-300">{alr.entered_date}</td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums text-violet-950 dark:text-amber-200">
                        {alr.due_date}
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
              <option value="2027">2027</option>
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
                {q} ({QUARTER_META[q].num})
              </button>
            ))}
          </div>
          <div>
            <label className="mr-2 text-xs font-semibold text-violet-800 dark:text-violet-200">
              {pickLang(lang, 'කොට්ඨාසය', 'பிரிவு', 'Division')}
            </label>
            <input
              type="text"
              value={divisionName}
              onChange={(e) => setDivisionName(e.target.value)}
              className="w-44 rounded-xl border border-violet-200 bg-white/90 px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            />
          </div>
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

      {/* Printable Official Quarterly Matrix Report Sheet (Matches PDF 1 Format) */}
      <div className="royal-glass rounded-2xl p-5">
        <div className="mb-4 text-center">
          <h2 className="text-base font-bold text-violet-950 dark:text-white">{matrixTitle}</h2>
          <p className="mt-0.5 text-[11px] text-violet-700 dark:text-violet-300">
            {pickLang(
              lang,
              `කාර්තු අවසන් දිනය: ${quarterCutoff} · පොදු තත්ත්වය (Podu Status) අනුව එක් එක් ව්‍යාපෘතියේ කැබලි ප්‍රගතිය`,
              `காலாண்டு முடிவு: ${quarterCutoff} · பொது நிலை அடிப்படையிலான முன்னேற்றம்`,
              `Cutoff Date: ${quarterCutoff} · Per-project lot breakdown by Podu Status`
            )}
          </p>
        </div>

        <div className="no-print mb-5 grid grid-cols-2 gap-4 border-b border-violet-200/60 pb-4 sm:grid-cols-4 dark:border-violet-800">
          <div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {pickLang(lang, 'ව්‍යාපෘති ගණන', 'திட்டங்கள்', 'Projects')}
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-violet-950 tabular-nums dark:text-white">
              {matrixRows.length} ({totals.completedProjects} {pickLang(lang, 'අවසන්', 'முடிந்தது', 'Done')})
            </p>
          </div>
          <div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {pickLang(lang, 'මුළු කැබලි ගණන', 'மொத்தத் துண்டுகள்', 'Total Parcels')}
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-violet-950 tabular-nums dark:text-white">
              {matrixFooterTotals.parcels}
            </p>
          </div>
          <div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {pickLang(lang, 'මුළු භූමි ප්‍රමාණය (Ha)', 'மொத்த அளவு (Ha)', 'Total Area (Ha)')}
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-amber-700 tabular-nums dark:text-amber-300">
              {matrixFooterTotals.hectares.toFixed(4)} ha
            </p>
          </div>
          <div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {pickLang(lang, 'රජයේ අයිතිය / වැඩ අවසන්', 'முடிந்த துண்டுகள்', 'State Title / Completed')}
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {matrixFooterTotals.completed} / {matrixFooterTotals.parcels}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="quarterly-matrix-table w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-violet-100/70 text-violet-950 dark:bg-violet-950/90 dark:text-amber-200">
                <th className="border border-violet-300 px-1.5 py-2 text-center font-bold dark:border-violet-700">අනු අංකය</th>
                <th className="min-w-[170px] border border-violet-300 px-2 py-2 text-left font-bold dark:border-violet-700">අත්පත් යෝජනාව</th>
                <th className="border border-violet-300 px-1.5 py-2 text-center font-bold dark:border-violet-700">
                  භූමි ප්‍රමාණය<br />(හෙක්ටයාර)
                </th>
                <th className="border border-violet-300 px-1.5 py-2 text-center font-bold dark:border-violet-700">කැබලි ගණන</th>
                {QUARTERLY_PODU_COLUMNS.map((col) => (
                  <th
                    key={col}
                    className="min-w-[28px] border border-violet-300 px-1 py-2 text-center font-bold dark:border-violet-700"
                  >
                    {col}
                  </th>
                ))}
                <th className="border border-violet-300 px-1.5 py-2 text-center font-bold dark:border-violet-700">
                  වැඩ අවසන්<br />කැබලි ගණන
                </th>
                <th className="border border-violet-300 px-1.5 py-2 text-center font-bold dark:border-violet-700">
                  අවසන් නොකරන ලද<br />ආසන්න වර්ෂය
                </th>
                <th className="border border-violet-300 px-1.5 py-2 text-center font-bold dark:border-violet-700">වෙනත්</th>
                <th className="border border-violet-300 px-1.5 py-2 text-center font-bold dark:border-violet-700">එකතුව</th>
              </tr>
            </thead>
            <tbody>
              {matrixRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8 + QUARTERLY_PODU_COLUMNS.length}
                    className="border border-violet-200 px-4 py-8 text-center text-violet-500 dark:border-violet-800"
                  >
                    {pickLang(
                      lang,
                      'මෙම කාර්තුවට අදාළ ව්‍යාපෘති දත්ත නැත.',
                      'இந்தக் காலாண்டிற்குத் தரவு இல்லை.',
                      'No project records found up to this quarter cutoff.'
                    )}
                  </td>
                </tr>
              ) : (
                matrixRows.map((row) => (
                  <tr key={row.project.id} className="print-break-inside-avoid hover:bg-violet-50/40 dark:hover:bg-violet-900/20">
                    <td className="border border-violet-200 px-1.5 py-2 text-center font-mono font-semibold tabular-nums dark:border-violet-800">
                      {row.serialNo}
                    </td>
                    <td className="border border-violet-200 px-2 py-2 dark:border-violet-800">
                      <p className="font-mono text-[10px] font-bold text-violet-900 dark:text-amber-300">
                        {row.project.acquisition_ref || row.project.project_code}
                      </p>
                      <p className="font-semibold text-violet-950 dark:text-white">{row.project.project_name}</p>
                      <p className="text-[10px] text-violet-700 dark:text-violet-300">{row.project.gn_division}</p>
                    </td>
                    <td className="border border-violet-200 px-1.5 py-2 text-right font-mono tabular-nums dark:border-violet-800">
                      {row.totalHectares > 0 ? row.totalHectares.toFixed(4) : '—'}
                    </td>
                    <td className="border border-violet-200 px-1.5 py-2 text-center font-mono font-bold tabular-nums dark:border-violet-800">
                      {row.parcelCount}
                    </td>
                    {QUARTERLY_PODU_COLUMNS.map((col) => {
                      const val = row.counts[col] || 0;
                      return (
                        <td
                          key={col}
                          className={`border border-violet-200 px-1 py-2 text-center font-mono tabular-nums dark:border-violet-800 ${
                            val > 0 ? 'font-bold text-violet-950 dark:text-amber-200' : 'text-violet-300 dark:text-violet-700'
                          }`}
                        >
                          {val > 0 ? val : '—'}
                        </td>
                      );
                    })}
                    <td className="border border-violet-200 px-1.5 py-2 text-center font-mono font-bold text-emerald-700 tabular-nums dark:border-violet-800 dark:text-emerald-400">
                      {row.completedCount > 0 ? row.completedCount : '—'}
                    </td>
                    <td className="border border-violet-200 px-1.5 py-2 text-center font-mono tabular-nums dark:border-violet-800">
                      {row.nearestIncompleteYear}
                    </td>
                    <td className="border border-violet-200 px-1.5 py-2 text-center font-mono tabular-nums dark:border-violet-800">
                      {row.otherCount > 0 ? row.otherCount : '—'}
                    </td>
                    <td className="border border-violet-200 px-1.5 py-2 text-center font-mono font-bold tabular-nums dark:border-violet-800">
                      {row.rowTotal}
                    </td>
                  </tr>
                ))
              )}
              {matrixRows.length > 0 && (
                <tr className="bg-violet-100/80 font-bold text-violet-950 dark:bg-violet-950/90 dark:text-amber-200">
                  <td className="border border-violet-300 px-1.5 py-2 text-center dark:border-violet-700" colSpan={2}>
                    එකතුව
                  </td>
                  <td className="border border-violet-300 px-1.5 py-2 text-right font-mono tabular-nums dark:border-violet-700">
                    {matrixFooterTotals.hectares.toFixed(4)}
                  </td>
                  <td className="border border-violet-300 px-1.5 py-2 text-center font-mono tabular-nums dark:border-violet-700">
                    {matrixFooterTotals.parcels}
                  </td>
                  {QUARTERLY_PODU_COLUMNS.map((col) => (
                    <td key={col} className="border border-violet-300 px-1 py-2 text-center font-mono tabular-nums dark:border-violet-700">
                      {matrixFooterTotals.colSums[col] || 0}
                    </td>
                  ))}
                  <td className="border border-violet-300 px-1.5 py-2 text-center font-mono tabular-nums dark:border-violet-700">
                    {matrixFooterTotals.completed}
                  </td>
                  <td className="border border-violet-300 px-1.5 py-2 text-center dark:border-violet-700">—</td>
                  <td className="border border-violet-300 px-1.5 py-2 text-center font-mono tabular-nums dark:border-violet-700">
                    {matrixFooterTotals.other}
                  </td>
                  <td className="border border-violet-300 px-1.5 py-2 text-center font-mono tabular-nums dark:border-violet-700">
                    {matrixFooterTotals.grandTotal}
                  </td>
                </tr>
              )}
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

