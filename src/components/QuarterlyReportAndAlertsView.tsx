import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  UserCheck,
} from 'lucide-react';
import { pickLang, stageLabel } from '../i18n/labels';
import {
  ACQUISITION_STAGES,
  COMPENSATION_STATUS_OPTIONS,
  INTEREST_STATUS_OPTIONS,
  OWNERSHIP_TYPE_OPTIONS,
  PERSON_STATUS_OPTIONS,
  QUARTERLY_PODU_COLUMNS,
  deriveParcelWorkflowAlerts,
  extractWhtFromNotes,
  formatOptionByLang,
  isRecordSettledStatus,
  parseExtentToHectares,
  parseFlexibleDateMs,
  resolveMatrixPoduColumn,
  resolveParcelPoduStatus,
  resolveSubStatusDef,
  type LandAcquisitionDataset,
  type Language,
} from '../types/landAcquisition';
import {
  buildAllReportsCombinedWorkbook,
  buildQuarterlyMatrixWorkbook,
  buildSingleTableWorkbook,
  downloadBlob,
  downloadWordHtmlDoc,
} from '../utils/excelExport';

interface QuarterlyReportAndAlertsViewProps {
  mode: 'alerts' | 'reports';
  lang: Language;
  dataset: LandAcquisitionDataset;
  onCompleteAlert: (alertId: string) => void;
  canEdit: boolean;
  canPrint: boolean;
  officeNameSi?: string;
}

type ReportCardId =
  | 'r1_projects'
  | 'r2_parcels'
  | 'r3_persons'
  | 'r4_compensation'
  | 'r5_interest'
  | 'r6_payments'
  | 'r7_paid_unpaid'
  | 'r8_arrears'
  | 'r9_date_payments'
  | 'r10_gn_division';

type PrintScope = 'status_summary' | 'nic_dossier' | 'active_report' | 'quarterly_matrix' | 'all_reports';

interface GeneratedReportData {
  id: ReportCardId;
  title: string;
  sheetName: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

const REFERENCE_TODAY_MS = Date.now();

const QUARTER_META: Record<'Q1' | 'Q2' | 'Q3' | 'Q4', { num: string; cutoffSuffix: string }> = {
  Q1: { num: '01', cutoffSuffix: '-03-31' },
  Q2: { num: '02', cutoffSuffix: '-06-30' },
  Q3: { num: '03', cutoffSuffix: '-09-30' },
  Q4: { num: '04', cutoffSuffix: '-12-31' },
};

function escapeHtml(value: string | number | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function QuarterlyReportAndAlertsView({
  mode,
  lang,
  dataset,
  onCompleteAlert,
  canEdit,
  canPrint,
  officeNameSi,
}: QuarterlyReportAndAlertsViewProps) {
  const [alertFilter, setAlertFilter] = useState<'all' | 'overdue' | 'upcoming' | 'completed' | null>(null);
  const [reportSubView, setReportSubView] = useState<'hub' | 'quarterly'>('hub');
  const [printScope, setPrintScope] = useState<PrintScope>('active_report');

  // Quarterly matrix controls
  const [reportYear, setReportYear] = useState('2026');
  const [reportQuarter, setReportQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q3');
  const [divisionName, setDivisionName] = useState(officeNameSi || 'මාතර කඩවත්සතර');

  // 10 Reports shared filters
  const [filterProjectId, setFilterProjectId] = useState<string>('ALL');
  const [filterGn, setFilterGn] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [activeReportId, setActiveReportId] = useState<ReportCardId>('r1_projects');

  // NIC Dossier Search
  const [nicQuery, setNicQuery] = useState<string>('');
  const [selectedPersonId, setSelectedPersonId] = useState<string>('');

  const triggerScopedPrint = (scope: PrintScope) => {
    setPrintScope(scope);
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  // ============================================================================
  // Alerts Mode Calculations
  // ============================================================================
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

  const [selectedAlertPodu, setSelectedAlertPodu] = useState<string>('ALL');
  const [selectedAlertSubStatus, setSelectedAlertSubStatus] = useState<string>('ALL');

  const filteredAlerts = useMemo(() => {
    return enrichedAlerts.filter((a) => {
      if (activeAlertFilter === 'overdue' && !a.isOverdue) return false;
      if (activeAlertFilter === 'upcoming' && !(!a.is_completed && !a.isOverdue)) return false;
      if (activeAlertFilter === 'completed' && !a.is_completed) return false;
      if (selectedAlertPodu !== 'ALL' && String(a.poduStatus || 'වෙනත්') !== selectedAlertPodu) return false;
      if (selectedAlertSubStatus !== 'ALL') {
        const subKey = (a.subStatusText || stageLabel(lang, a.stage) || 'සාමාන්‍ය අදියර').trim();
        if (subKey !== selectedAlertSubStatus) return false;
      }
      return true;
    });
  }, [enrichedAlerts, activeAlertFilter, selectedAlertPodu, selectedAlertSubStatus, lang]);

  const sectionAlertGroups = useMemo(() => {
    const orderList: string[] = [...QUARTERLY_PODU_COLUMNS, '38(අ)', 'වෙනත්'];
    type EnrichedAlertItem = (typeof filteredAlerts)[number];
    interface SubSectionGroup {
      subKey: string;
      subLabel: string;
      periodLabel: string;
      statusNote: string;
      alerts: EnrichedAlertItem[];
      overdueCount: number;
      upcomingCount: number;
      completedCount: number;
    }
    const map = new Map<
      string,
      {
        poduKey: string;
        labelSi: string;
        alerts: EnrichedAlertItem[];
        subGroups: SubSectionGroup[];
        overdueCount: number;
        upcomingCount: number;
        completedCount: number;
      }
    >();

    const poduSectionLabel = (podu: string): string => {
      switch (podu) {
        case '2':
          return '2 වන වගන්තිය (පොදු 2)';
        case '4':
          return '4 වන වගන්තිය (පොදු 4)';
        case '38':
        case '38(අ)':
          return '38 / 38(අ) වගන්තිය (හදිසි පවරා ගැනීම)';
        case '5':
          return '5 වන වගන්තිය (පොදු 5)';
        case '6':
          return '6 වන වගන්තිය (පොදු 6 - මැනුම්)';
        case '7':
          return '7 වන වගන්තිය (පොදු 7)';
        case '9':
          return '9 වන වගන්තිය (පොදු 9 - හිමිකම් විමර්ශන)';
        case '10':
          return '10 වන වගන්තිය (පොදු 10)';
        case '10(1)b':
          return '10(1)(b) වගන්තිය';
        case '15':
          return '15 වන වගන්තිය';
        case '17':
          return '17 වන වගන්තිය (වන්දි තීරණය)';
        case '33':
          return '33 වන වගන්තිය';
        case '39':
          return '39 වන වගන්තිය';
        case '44':
          return '44 වන වගන්තිය';
        case '50':
          return '50 වන වගන්තිය';
        case 'වන්දි':
          return 'වන්දි ගෙවීම් අංශය';
        case 'පොලී':
          return 'පොලී ගෙවීම් අංශය';
        case 'රජයේ අයිතිය':
          return 'රජයේ අයිතිය / භාරදීම';
        default:
          return `වගන්තිය / පොදු ${podu}`;
      }
    };

    for (const alr of filteredAlerts) {
      const key = String(alr.poduStatus || 'වෙනත්').trim() || 'වෙනත්';
      if (!map.has(key)) {
        map.set(key, {
          poduKey: key,
          labelSi: poduSectionLabel(key),
          alerts: [],
          subGroups: [],
          overdueCount: 0,
          upcomingCount: 0,
          completedCount: 0,
        });
      }
      const grp = map.get(key)!;
      grp.alerts.push(alr);
      if (alr.is_completed) grp.completedCount += 1;
      else if (alr.isOverdue) grp.overdueCount += 1;
      else grp.upcomingCount += 1;

      const subLabel = (alr.subStatusText || stageLabel(lang, alr.stage) || 'සාමාන්‍ය උප වගන්තිය').trim();
      let subGrp = grp.subGroups.find((sg) => sg.subKey === subLabel);
      if (!subGrp) {
        subGrp = {
          subKey: subLabel,
          subLabel,
          periodLabel: alr.periodLabel,
          statusNote: alr.statusNote || '',
          alerts: [],
          overdueCount: 0,
          upcomingCount: 0,
          completedCount: 0,
        };
        grp.subGroups.push(subGrp);
      }
      subGrp.alerts.push(alr);
      if (alr.is_completed) subGrp.completedCount += 1;
      else if (alr.isOverdue) subGrp.overdueCount += 1;
      else subGrp.upcomingCount += 1;
    }

    for (const grp of map.values()) {
      grp.subGroups.sort((a, b) => b.overdueCount - a.overdueCount || a.subLabel.localeCompare(b.subLabel));
    }

    return Array.from(map.values()).sort((a, b) => {
      const ia = orderList.indexOf(a.poduKey);
      const ib = orderList.indexOf(b.poduKey);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.poduKey.localeCompare(b.poduKey);
    });
  }, [filteredAlerts, lang]);

  // Also compute totals across activeAlertFilter (without podu filter) for the top section summary pills
  const sectionCountSummary = useMemo(() => {
    const base = enrichedAlerts.filter((a) => {
      if (activeAlertFilter === 'overdue') return a.isOverdue;
      if (activeAlertFilter === 'upcoming') return !a.is_completed && !a.isOverdue;
      if (activeAlertFilter === 'completed') return a.is_completed;
      return true;
    });
    const counts = new Map<string, { poduKey: string; total: number; overdue: number }>();
    for (const a of base) {
      const key = String(a.poduStatus || 'වෙනත්').trim() || 'වෙනත්';
      const curr = counts.get(key) || { poduKey: key, total: 0, overdue: 0 };
      curr.total += 1;
      if (a.isOverdue) curr.overdue += 1;
      counts.set(key, curr);
    }
    const orderList: string[] = [...QUARTERLY_PODU_COLUMNS, '38(අ)', 'වෙනත්'];
    return Array.from(counts.values()).sort((a, b) => {
      const ia = orderList.indexOf(a.poduKey);
      const ib = orderList.indexOf(b.poduKey);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.poduKey.localeCompare(b.poduKey);
    });
  }, [enrichedAlerts, activeAlertFilter]);

  const subSectionCountSummary = useMemo(() => {
    const base = enrichedAlerts.filter((a) => {
      if (activeAlertFilter === 'overdue') return a.isOverdue;
      if (activeAlertFilter === 'upcoming') return !a.is_completed && !a.isOverdue;
      if (activeAlertFilter === 'completed') return a.is_completed;
      if (selectedAlertPodu !== 'ALL' && String(a.poduStatus || 'වෙනත්') !== selectedAlertPodu) return false;
      return true;
    });
    const map = new Map<string, { subKey: string; poduKey: string; total: number; overdue: number }>();
    for (const a of base) {
      const subKey = (a.subStatusText || stageLabel(lang, a.stage) || 'සාමාන්‍ය අදියර').trim();
      const curr = map.get(subKey) || { subKey, poduKey: String(a.poduStatus || 'වෙනත්'), total: 0, overdue: 0 };
      curr.total += 1;
      if (a.isOverdue) curr.overdue += 1;
      map.set(subKey, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.overdue - a.overdue || b.total - a.total || a.subKey.localeCompare(b.subKey));
  }, [enrichedAlerts, activeAlertFilter, selectedAlertPodu, lang]);

  // ============================================================================
  // Quarterly Matrix Report Calculations
  // ============================================================================
  const quarterCutoff = `${reportYear}${QUARTER_META[reportQuarter].cutoffSuffix}`;
  const matrixTitle = `${reportYear} වර්ෂයේ ${QUARTER_META[reportQuarter].num} වන කාර්තුවට අදාළ අත්පත් ප්‍රගතිය - ${divisionName}`;

  const matrixRows = useMemo(() => {
    return dataset.Land_projects.filter((proj) => !proj.start_date || proj.start_date <= quarterCutoff).map((proj, index) => {
      const projCodeNorm = (proj.project_code || '').trim().toLowerCase();
      const projParcels = dataset.land_parcel.filter(
        (pcl) =>
          (pcl.project_id === proj.id ||
            (Boolean(projCodeNorm) && (pcl.project_code || '').trim().toLowerCase() === projCodeNorm)) &&
          (!pcl.status_date || pcl.status_date <= quarterCutoff)
      );
      const parcelHa = projParcels.reduce((sum, pcl) => sum + parseExtentToHectares(pcl.land_extent), 0);
      const projHa = parseExtentToHectares(proj.total_land_extent || '');
      const kmlHa = projParcels.reduce((sum, pcl) => sum + ((dataset.parcel_gis_media[pcl.id]?.areaSqMeters || 0) / 10000), 0);
      const totalHectares = parcelHa > 0 ? parcelHa : projHa > 0 ? projHa : kmlHa;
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
  }, [dataset.Land_projects, dataset.land_parcel, dataset.custom_statuses, dataset.parcel_gis_media, quarterCutoff]);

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

  // ============================================================================
  // Project Status Summary Report
  // ============================================================================
  const projectStatusSummary = useMemo(() => {
    const groups = new Map<
      string,
      {
        status: string;
        projectCount: number;
        parcelCount: number;
        personCount: number;
        totalHectares: number;
        totalComp: number;
        totalInterest: number;
      }
    >();

    for (const proj of dataset.Land_projects) {
      const st = (proj.status || 'Unknown').trim() || 'Unknown';
      const entry = groups.get(st) || {
        status: st,
        projectCount: 0,
        parcelCount: 0,
        personCount: 0,
        totalHectares: 0,
        totalComp: 0,
        totalInterest: 0,
      };

      const projCodeNorm = (proj.project_code || '').trim().toLowerCase();
      const projParcels = dataset.land_parcel.filter(
        (pcl) =>
          pcl.project_id === proj.id ||
          (Boolean(projCodeNorm) && (pcl.project_code || '').trim().toLowerCase() === projCodeNorm)
      );
      const parcelIds = new Set<string>();
      projParcels.forEach((p) => {
        if (p.id) parcelIds.add(p.id.trim().toLowerCase());
        if (p.parcel_id) parcelIds.add(p.parcel_id.trim().toLowerCase());
        if (p.parcel_number) parcelIds.add(p.parcel_number.trim().toLowerCase());
      });
      const hasParcelMatch = (val?: string) => Boolean(val) && parcelIds.has(val!.trim().toLowerCase());
      const hasProjMatch = (val?: string) =>
        Boolean(projCodeNorm) && Boolean(val) && val!.trim().toLowerCase() === projCodeNorm;

      const projPersons = dataset.Land_person.filter(
        (per) => hasParcelMatch(per.parcel_id) || hasProjMatch(per.project_code)
      );
      const projComps = dataset.land_compensation.filter(
        (c) => hasParcelMatch(c.parcel_id) || hasProjMatch(c.project_code)
      );
      const projInterests = dataset.land_interest.filter(
        (i) => hasParcelMatch(i.parcel_id) || hasProjMatch(i.project_code)
      );

      const parcelHa = projParcels.reduce((s, p) => s + parseExtentToHectares(p.land_extent), 0);
      const projHa = parseExtentToHectares(proj.total_land_extent || '');
      const kmlHa = projParcels.reduce((s, p) => s + ((dataset.parcel_gis_media[p.id]?.areaSqMeters || 0) / 10000), 0);
      const projectHa = parcelHa > 0 ? parcelHa : projHa > 0 ? projHa : kmlHa;

      entry.projectCount += 1;
      entry.parcelCount += projParcels.length;
      entry.personCount += projPersons.length;
      entry.totalHectares += projectHa;
      entry.totalComp += projComps.reduce((s, c) => s + (c.compensation_amount || 0), 0);
      entry.totalInterest += projInterests.reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
      groups.set(st, entry);
    }

    const rows = Array.from(groups.values());
    const totals = rows.reduce(
      (acc, r) => ({
        projectCount: acc.projectCount + r.projectCount,
        parcelCount: acc.parcelCount + r.parcelCount,
        personCount: acc.personCount + r.personCount,
        totalHectares: acc.totalHectares + r.totalHectares,
        totalComp: acc.totalComp + r.totalComp,
        totalInterest: acc.totalInterest + r.totalInterest,
      }),
      { projectCount: 0, parcelCount: 0, personCount: 0, totalHectares: 0, totalComp: 0, totalInterest: 0 }
    );
    return { rows, totals };
  }, [dataset]);

  const handleDownloadStatusSummaryExcel = () => {
    const headers = [
      pickLang(lang, 'ව්‍යාපෘති තත්ත්වය', 'திட்ட நிலை', 'Project Status'),
      pickLang(lang, 'ව්‍යාපෘති ගණන', 'திட்டங்கள்', 'Projects'),
      pickLang(lang, 'බිම් කොටස් ගණන', 'காணித் துண்டுகள்', 'Parcels'),
      pickLang(lang, 'හිමිකම්කරුවන් ගණන', 'உரிமையாளர்கள்', 'Persons'),
      pickLang(lang, 'ඉඩම් ප්‍රමාණය (Ha)', 'காணி அளவு (Ha)', 'Land Extent (Ha)'),
      pickLang(lang, 'මුළු වන්දි (LKR)', 'மொத்த நட்டஈடு (LKR)', 'Total Compensation (LKR)'),
      pickLang(lang, 'මුළු පොලී (LKR)', 'மொத்த வட்டி (LKR)', 'Total Interest (LKR)'),
    ];
    const rows: Array<Array<string | number>> = projectStatusSummary.rows.map((r) => [
      r.status,
      r.projectCount,
      r.parcelCount,
      r.personCount,
      Number(r.totalHectares.toFixed(4)),
      r.totalComp,
      r.totalInterest,
    ]);
    rows.push([
      pickLang(lang, 'මුළු එකතුව', 'மொத்தம்', 'Grand Total'),
      projectStatusSummary.totals.projectCount,
      projectStatusSummary.totals.parcelCount,
      projectStatusSummary.totals.personCount,
      Number(projectStatusSummary.totals.totalHectares.toFixed(4)),
      projectStatusSummary.totals.totalComp,
      projectStatusSummary.totals.totalInterest,
    ]);
    const blob = buildSingleTableWorkbook('Project_Status_Summary', headers, rows);
    downloadBlob(blob, `Matara_Project_Status_Summary_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // ============================================================================
  // NIC Person Dossier Search
  // ============================================================================
  const matchedPersons = useMemo(() => {
    const q = nicQuery.trim().toLowerCase();
    if (!q) return dataset.Land_person.slice(0, 20);
    return dataset.Land_person.filter(
      (p) =>
        p.nic_number.toLowerCase().includes(q) ||
        p.person_name.toLowerCase().includes(q) ||
        (p.personal_id || '').toLowerCase().includes(q)
    );
  }, [dataset.Land_person, nicQuery]);

  const activePersonDossier = useMemo(() => {
    if (dataset.Land_person.length === 0) return null;
    const selected =
      dataset.Land_person.find((p) => p.id === selectedPersonId) ||
      (nicQuery.trim() ? matchedPersons[0] : null);
    if (!selected) return null;

    // Collect all person records matching this NIC (if NIC is non-empty, a landowner may appear on multiple lots)
    const cleanNic = selected.nic_number.trim().toLowerCase();
    const personRecords = cleanNic
      ? dataset.Land_person.filter((p) => p.nic_number.trim().toLowerCase() === cleanNic)
      : [selected];
    const personKeys = new Set<string>();
    personRecords.forEach((p) => {
      if (p.id) personKeys.add(p.id);
      if (p.personal_id) personKeys.add(p.personal_id);
      if (p.person_id) personKeys.add(p.person_id);
    });

    const parcelKeys = new Set(personRecords.map((p) => p.parcel_id).filter(Boolean));
    const parcels = dataset.land_parcel.filter(
      (pcl) => parcelKeys.has(pcl.id) || (pcl.parcel_id && parcelKeys.has(pcl.parcel_id))
    );
    const projects = dataset.Land_projects.filter((pr) =>
      parcels.some(
        (pcl) =>
          pcl.project_id === pr.id ||
          (Boolean(pcl.project_code) && (pcl.project_code || '').toLowerCase() === pr.project_code.toLowerCase())
      )
    );
    const compensations = dataset.land_compensation.filter(
      (c) => personKeys.has(c.person_id) || (c.personal_id && personKeys.has(c.personal_id)) || parcelKeys.has(c.parcel_id)
    );
    const interests = dataset.land_interest.filter(
      (i) => personKeys.has(i.person_id) || (i.personal_id && personKeys.has(i.personal_id)) || parcelKeys.has(i.parcel_id)
    );
    const payments = dataset.land_payments.filter(
      (pay) => personKeys.has(pay.person_id) || parcelKeys.has(pay.parcel_id)
    );

    const totalComp = compensations.reduce((s, c) => s + (c.compensation_amount || 0), 0);
    const totalInterestGross = interests.reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
    const totalWht = interests.reduce(
      (s, i) => s + (i.withholding_tax_amount ?? extractWhtFromNotes(i.notes).taxAmount),
      0
    );
    const totalInterestNet = Math.max(0, totalInterestGross - totalWht);
    const settledComps = compensations
      .filter((c) => isRecordSettledStatus(c.current_status) || Boolean(c.payment_date))
      .reduce((s, c) => s + (c.compensation_amount || 0), 0);
    const settledInterests = interests
      .filter((i) => isRecordSettledStatus(i.current_status) || Boolean(i.payment_date))
      .reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
    const explicitPayments = payments.reduce((s, p) => s + (p.amount || 0), 0);
    const totalPaid = Math.max(explicitPayments, settledComps + settledInterests);
    const totalDue = Math.max(0, totalComp + totalInterestGross - totalPaid);

    return {
      primary: selected,
      personRecords,
      projects,
      parcels,
      compensations,
      interests,
      payments,
      totalComp,
      totalInterestGross,
      totalWht,
      totalInterestNet,
      totalPaid,
      totalDue,
    };
  }, [dataset, selectedPersonId, nicQuery, matchedPersons]);

  const handleDownloadNicWordDoc = () => {
    if (!activePersonDossier) return;
    const d = activePersonDossier;
    const html = `
      <div class="header-box">
        <h1>මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය — ඉඩම් අත්පත් කර ගැනීමේ අංශය</h1>
        <p><strong>හිමිකරුගේ සම්පූර්ණ තොරතුරු වාර්තාව (Claimant Complete Dossier)</strong></p>
        <p>නිකුත් කළ දිනය: ${new Date().toISOString().slice(0, 10)}</p>
      </div>
      <h2>1. හිමිකරුගේ පෞද්ගලික තොරතුරු (Claimant Profile)</h2>
      <table>
        <tr><th>සම්පූර්ණ නම</th><td>${escapeHtml(d.primary.person_name)}</td><th>NIC අංකය</th><td>${escapeHtml(d.primary.nic_number)}</td></tr>
        <tr><th>Personal ID</th><td>${escapeHtml(d.primary.personal_id || d.primary.id)}</td><th>දුරකථන අංකය</th><td>${escapeHtml(d.primary.contact_number || '—')}</td></tr>
        <tr><th>ලිපිනය</th><td colspan="3">${escapeHtml(d.primary.address || '—')}</td></tr>
        <tr><th>හිමිකම් වර්ගය</th><td>${escapeHtml(formatOptionByLang(d.primary.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang))} (${escapeHtml(d.primary.ownership_share)})</td><th>වත්මන් තත්ත්වය හා දිනය</th><td>${escapeHtml(formatOptionByLang(d.primary.current_status, PERSON_STATUS_OPTIONS, lang))} ${d.primary.status_date ? `(${escapeHtml(d.primary.status_date)})` : ''}</td></tr>
      </table>

      <h2>2. අදාළ ව්‍යාපෘති සහ බිම් කොටස් (Projects & Parcels)</h2>
      <table>
        <tr><th>ව්‍යාපෘති කේතය / නම</th><th>බිම් කොටස (Lot)</th><th>GN වසම</th><th>ප්‍රමාණය</th><th>හතර මායිම්</th><th>ප්‍රතිපාදන / තැන්පත් / රිසිට්</th></tr>
        ${d.parcels
          .map((pcl) => {
            const pr = d.projects.find((x) => x.id === pcl.project_id || x.project_code === pcl.project_code);
            const bounds = [
              pcl.boundary_north ? `උ: ${pcl.boundary_north}` : '',
              pcl.boundary_east ? `නැ: ${pcl.boundary_east}` : '',
              pcl.boundary_south ? `ද: ${pcl.boundary_south}` : '',
              pcl.boundary_west ? `බ: ${pcl.boundary_west}` : '',
            ].filter(Boolean).join('<br/>') || '—';
            return `<tr>
              <td>${escapeHtml(pr?.project_code || pcl.project_code)}<br/>${escapeHtml(pr?.project_name || '')}</td>
              <td>${escapeHtml(pcl.parcel_id || pcl.parcel_number)} (${escapeHtml(pcl.lotNo)})</td>
              <td>${escapeHtml(pcl.GnDivision)}</td>
              <td>${escapeHtml(pcl.land_extent)}</td>
              <td>${bounds}</td>
              <td>ප්‍රතිපාදන: ${escapeHtml(pcl.provisions_received_date || '—')}<br/>තැන්පත්: ${escapeHtml(pcl.ds_deposited_date || '—')}<br/>රිසිට්: ${escapeHtml(pcl.receipt_number || '—')}</td>
            </tr>`;
          })
          .join('')}
      </table>

      <h2>3. තක්සේරු හා වන්දි විස්තර (Compensation Details)</h2>
      <table>
        <tr><th>බිම් කොටස</th><th>ඉඩම (LKR)</th><th>ගොඩනැගිලි/බෝග</th><th>මුළු වන්දිය (LKR)</th><th>වවුචරය / ගෙවූ දිනය</th><th>තත්ත්වය</th></tr>
        ${
          d.compensations.length === 0
            ? '<tr><td colspan="6">වන්දි වාර්තා නැත</td></tr>'
            : d.compensations
                .map(
                  (c) => `<tr>
                    <td>${escapeHtml(c.parcel_id)}</td>
                    <td class="num">${c.land_value.toLocaleString()}</td>
                    <td class="num">${(c.building_value + c.crop_value + c.other_approved).toLocaleString()}</td>
                    <td class="num"><strong>${c.compensation_amount.toLocaleString()}</strong></td>
                    <td>${escapeHtml(c.voucher_number || '—')} / ${escapeHtml(c.payment_date || '—')}</td>
                    <td>${escapeHtml(formatOptionByLang(c.current_status, COMPENSATION_STATUS_OPTIONS, lang))}</td>
                  </tr>`
                )
                .join('')
        }
      </table>

      <h2>4. ව්‍යවස්ථාපිත පොලී හා රඳවා ගැනීමේ බදු (Statutory Interest & WHT)</h2>
      <table>
        <tr><th>බිම් කොටස</th><th>මුළු පොලිය (LKR)</th><th>රඳවා ගැනීමේ බද්ද</th><th>ශුද්ධ පොලිය (LKR)</th><th>වවුචර් / චෙක්පත් අංකය</th><th>තත්ත්වය</th></tr>
        ${
          d.interests.length === 0
            ? '<tr><td colspan="6">පොලී වාර්තා නැත</td></tr>'
            : d.interests
                .map((intr) => {
                  const gross = intr.interest_amount || intr.compensation_amount || 0;
                  const wht = intr.withholding_tax_amount ?? extractWhtFromNotes(intr.notes).taxAmount;
                  const net = intr.net_interest_amount ?? Math.max(0, gross - wht);
                  return `<tr>
                    <td>${escapeHtml(intr.parcel_id)}</td>
                    <td class="num">${gross.toLocaleString()}</td>
                    <td class="num">${wht.toLocaleString()}</td>
                    <td class="num"><strong>${net.toLocaleString()}</strong></td>
                    <td>${escapeHtml(intr.voucher_number || '—')}</td>
                    <td>${escapeHtml(formatOptionByLang(intr.current_status, INTEREST_STATUS_OPTIONS, lang))}</td>
                  </tr>`;
                })
                .join('')
        }
      </table>

      <h2>5. මූල්‍ය සාරාංශය (Financial Summary)</h2>
      <table>
        <tr><th>මුළු වන්දිය</th><td class="num">LKR ${d.totalComp.toLocaleString()}</td><th>මුළු පොලිය (Gross)</th><td class="num">LKR ${d.totalInterestGross.toLocaleString()}</td></tr>
        <tr><th>රඳවා ගැනීමේ බද්ද (WHT)</th><td class="num">LKR ${d.totalWht.toLocaleString()}</td><th>ශුද්ධ පොලිය (Net)</th><td class="num">LKR ${d.totalInterestNet.toLocaleString()}</td></tr>
        <tr><th>ගෙවූ මුළු මුදල</th><td class="num">LKR ${d.totalPaid.toLocaleString()}</td><th>මුළු හිඟ මුදල</th><td class="num"><strong>LKR ${d.totalDue.toLocaleString()}</strong></td></tr>
      </table>
    `;
    const safeNic = (d.primary.nic_number || d.primary.person_name || 'Claimant').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadWordHtmlDoc(`Matara_Claimant_Dossier_${safeNic}.doc`, `Claimant Dossier - ${d.primary.nic_number}`, html);
  };

  // ============================================================================
  // 10-Report Cards Engine (Screenshot Layout + Shared Filters)
  // ============================================================================
  const filterGnOptions = useMemo(() => {
    const set = new Set<string>([
      ...(dataset.custom_gn_divisions || []),
      ...dataset.Land_projects.map((p) => p.gn_division).filter(Boolean),
      ...dataset.land_parcel.map((p) => p.GnDivision).filter(Boolean),
    ]);
    return Array.from(set).sort();
  }, [dataset]);

  const inDateRange = (dateStr?: string) => {
    if (!fromDate && !toDate) return true;
    const ms = parseFlexibleDateMs(dateStr);
    if (!Number.isFinite(ms)) return false;
    if (fromDate) {
      const fMs = parseFlexibleDateMs(fromDate);
      if (Number.isFinite(fMs) && ms < fMs) return false;
    }
    if (toDate) {
      const tMs = parseFlexibleDateMs(toDate);
      if (Number.isFinite(tMs) && ms > tMs + 86399999) return false;
    }
    return true;
  };

  const reportCardsMeta: Array<{ id: ReportCardId; num: number; si: string; ta: string; en: string }> = [
    { id: 'r1_projects', num: 1, si: 'ව්‍යාපෘති අනුව වාර්තාව', ta: 'திட்ட வாரியான அறிக்கை', en: 'Project-Wise Report' },
    { id: 'r2_parcels', num: 2, si: 'ඉඩම් කොටස් අනුව වාර්තාව', ta: 'காணித் துண்டு அறிக்கை', en: 'Parcel-Wise Report' },
    { id: 'r3_persons', num: 3, si: 'පුද්ගල අනුව වාර්තාව', ta: 'நபர் வாரியான அறிக்கை', en: 'Person-Wise Report' },
    { id: 'r4_compensation', num: 4, si: 'වන්දි වාර්තාව', ta: 'நட்டஈடு அறிக்கை', en: 'Compensation Report' },
    { id: 'r5_interest', num: 5, si: 'පොලී වාර්තාව', ta: 'வட்டி அறிக்கை', en: 'Interest Report' },
    { id: 'r6_payments', num: 6, si: 'ගෙවීම් වාර්තාව', ta: 'கொடுப்பனவு அறிக்கை', en: 'Payments Report' },
    { id: 'r7_paid_unpaid', num: 7, si: 'ගෙවූ / නොගෙවූ වාර්තාව', ta: 'செலுத்திய / செலுத்தாத அறிக்கை', en: 'Paid / Unpaid Report' },
    { id: 'r8_arrears', num: 8, si: 'හිඟ ගෙවීම් වාර්තාව', ta: 'நிலுவை அறிக்கை', en: 'Arrears / Balance Due Report' },
    { id: 'r9_date_payments', num: 9, si: 'දිනය අනුව ගෙවීම් වාර්තාව', ta: 'திகதி வாரியான கொடுப்பனவு', en: 'Date-Wise Payments Report' },
    { id: 'r10_gn_division', num: 10, si: 'ග්‍රා.නි. වසම අනුව වාර්තාව', ta: 'GN பிரிவு வாரியான அறிக்கை', en: 'GN Division Report' },
  ];

  const allGeneratedReports = useMemo<GeneratedReportData[]>(() => {
    const selectedProj =
      filterProjectId === 'ALL' ? null : dataset.Land_projects.find((p) => p.id === filterProjectId) || null;

    const matchProject = (projId?: string, projCode?: string) => {
      if (!selectedProj) return true;
      return (
        projId === selectedProj.id ||
        (Boolean(projCode) && projCode?.toLowerCase() === selectedProj.project_code.toLowerCase())
      );
    };

    const matchGn = (gn?: string) => filterGn === 'ALL' || (gn || '').trim() === filterGn;

    const parcelsFiltered = dataset.land_parcel.filter((pcl) => {
      const pr = dataset.Land_projects.find((x) => x.id === pcl.project_id || x.project_code === pcl.project_code);
      if (!matchProject(pcl.project_id || pr?.id, pcl.project_code || pr?.project_code)) return false;
      if (!matchGn(pcl.GnDivision || pr?.gn_division)) return false;
      return true;
    });
    const allowedParcelKeys = new Set<string>();
    parcelsFiltered.forEach((p) => {
      if (p.id) allowedParcelKeys.add(p.id);
      if (p.parcel_id) allowedParcelKeys.add(p.parcel_id);
      if (p.parcel_number) allowedParcelKeys.add(p.parcel_number);
    });

    const titleOf = (id: ReportCardId) => {
      const cardMeta = reportCardsMeta.find((c) => c.id === id) || reportCardsMeta[0];
      return `${cardMeta.num}. ${pickLang(lang, cardMeta.si, cardMeta.ta, cardMeta.en)}`;
    };

    // R1: Projects
    const r1: GeneratedReportData = {
      id: 'r1_projects',
      title: titleOf('r1_projects'),
      sheetName: 'R1_Projects',
      headers: ['කේතය', 'ව්‍යාපෘතිය', 'ගම / GN වසම', 'ප්‍රතිපාදන ආයතනය', 'තත්ත්වය', 'බිම් කොටස්', 'භූමි ප්‍රමාණය', 'මුළු වන්දි (LKR)', 'මුළු පොලී (LKR)'],
      rows: dataset.Land_projects.filter(
        (pr) => matchProject(pr.id, pr.project_code) && matchGn(pr.gn_division) && inDateRange(pr.start_date)
      ).map((pr) => {
        const prCodeNorm = (pr.project_code || '').trim().toLowerCase();
        const pcls = dataset.land_parcel.filter(
          (p) =>
            p.project_id === pr.id ||
            (Boolean(prCodeNorm) && (p.project_code || '').trim().toLowerCase() === prCodeNorm)
        );
        const pclRefs = new Set<string>();
        pcls.forEach((p) => {
          if (p.id) pclRefs.add(p.id.trim().toLowerCase());
          if (p.parcel_id) pclRefs.add(p.parcel_id.trim().toLowerCase());
          if (p.parcel_number) pclRefs.add(p.parcel_number.trim().toLowerCase());
        });
        const compSum = dataset.land_compensation
          .filter(
            (c) =>
              (c.parcel_id && pclRefs.has(c.parcel_id.trim().toLowerCase())) ||
              (Boolean(prCodeNorm) && (c.project_code || '').trim().toLowerCase() === prCodeNorm)
          )
          .reduce((s, c) => s + (c.compensation_amount || 0), 0);
        const intSum = dataset.land_interest
          .filter(
            (i) =>
              (i.parcel_id && pclRefs.has(i.parcel_id.trim().toLowerCase())) ||
              (Boolean(prCodeNorm) && (i.project_code || '').trim().toLowerCase() === prCodeNorm)
          )
          .reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);

        const parcelHa = pcls.reduce((s, p) => s + parseExtentToHectares(p.land_extent), 0);
        const projHa = parseExtentToHectares(pr.total_land_extent || '');
        const kmlHa = pcls.reduce((s, p) => s + ((dataset.parcel_gis_media[p.id]?.areaSqMeters || 0) / 10000), 0);
        const effectiveHa = parcelHa > 0 ? parcelHa : projHa > 0 ? projHa : kmlHa;
        const extentDisplay =
          effectiveHa > 0
            ? `${effectiveHa.toFixed(4)} ha`
            : pr.total_land_extent?.trim()
              ? pr.total_land_extent
              : '0.0000 ha';

        return [
          pr.project_code,
          pr.project_name,
          [pr.village_name, pr.gn_division].filter(Boolean).join(' · ') || '—',
          pr.funding_institution || pr.requesting_institution || '—',
          pr.record_room_no ? `${pr.status} [RR: ${pr.record_room_no}]` : pr.status,
          pcls.length,
          extentDisplay,
          compSum,
          intSum,
        ];
      }),
    };

    // R2: Parcels
    const r2: GeneratedReportData = {
      id: 'r2_parcels',
      title: titleOf('r2_parcels'),
      sheetName: 'R2_Parcels',
      headers: [
        'Parcel ID',
        'ව්‍යාපෘතිය',
        'Lot / ඉඩමේ නම',
        'GN වසම',
        'ප්‍රමාණය',
        'මූලික පිඹුර',
        'හතර මායිම්',
        'ප්‍රතිපාදන / තැන්පත් / රිසිට්',
        'තත්ත්වය හා හේතුව',
        'දිනය',
      ],
      rows: parcelsFiltered
        .filter((pcl) => inDateRange(pcl.status_date || pcl.created_at))
        .map((pcl) => {
          const bounds = [
            pcl.boundary_north ? `උ: ${pcl.boundary_north}` : '',
            pcl.boundary_east ? `නැ: ${pcl.boundary_east}` : '',
            pcl.boundary_south ? `ද: ${pcl.boundary_south}` : '',
            pcl.boundary_west ? `බ: ${pcl.boundary_west}` : '',
          ]
            .filter(Boolean)
            .join(' | ') || '—';
          const fundInfo = [
            pcl.provisions_received_date ? `ප්‍රති: ${pcl.provisions_received_date}` : '',
            pcl.ds_deposited_date ? `තැන්: ${pcl.ds_deposited_date}` : '',
            pcl.receipt_number ? `රිසිට්: ${pcl.receipt_number}` : '',
          ]
            .filter(Boolean)
            .join(' | ') || '—';
          const statusDisplay = [
            pcl.sub_status || pcl.current_status,
            pcl.status_pause_reason ? `හේතුව: ${pcl.status_pause_reason}` : '',
            pcl.has_court_case ? `නඩු: ${pcl.court_case_no || 'ඇත'}${pcl.court_case_closed ? ' (අවසන්)' : ''}` : '',
            pcl.state_land_handed_over ? `විෂයට භාරදී ඇත (${pcl.state_land_handover_date || ''})` : '',
          ]
            .filter(Boolean)
            .join(' | ');
          return [
            pcl.parcel_id || pcl.parcel_number,
            pcl.project_code || '—',
            pcl.land_name ? `${pcl.lotNo} (${pcl.land_name})` : pcl.lotNo,
            pcl.GnDivision,
            pcl.land_extent,
            pcl.preliminary_plan_no || '—',
            bounds,
            fundInfo,
            statusDisplay,
            pcl.status_date || '—',
          ];
        }),
    };

    // R3: Persons
    const r3: GeneratedReportData = {
      id: 'r3_persons',
      title: titleOf('r3_persons'),
      sheetName: 'R3_Persons',
      headers: ['Personal ID', 'නම', 'NIC', 'බිම් කොටස', 'හිමිකම් වර්ගය', 'කොටස', 'තත්ත්වය', 'තත්ත්ව දිනය', 'දුරකථන'],
      rows: dataset.Land_person.filter(
        (per) => allowedParcelKeys.has(per.parcel_id) && inDateRange(per.status_date || per.created_at)
      ).map((per) => [
        per.personal_id || per.id,
        per.person_name,
        per.nic_number,
        per.parcel_id,
        formatOptionByLang(per.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang),
        per.ownership_share,
        formatOptionByLang(per.current_status, PERSON_STATUS_OPTIONS, lang),
        per.status_date || '—',
        per.contact_number || '—',
      ]),
    };

    // R4: Compensation
    const r4: GeneratedReportData = {
      id: 'r4_compensation',
      title: titleOf('r4_compensation'),
      sheetName: 'R4_Compensation',
      headers: [
        'ව්‍යාපෘතිය',
        'බිම් කොටස',
        'හිමිකරු',
        'ඉඩම්',
        'ගොඩනැගිලි',
        'බෝග',
        'ව්‍යවස්ථාපිත / 2008 / වෙනත්',
        'මුළු වන්දිය',
        'තත්ත්වය',
        'වවුචරය',
        'ගෙවූ දිනය',
      ],
      rows: dataset.land_compensation
        .filter((c) => allowedParcelKeys.has(c.parcel_id) && inDateRange(c.payment_date || c.valuation_date || c.status_date))
        .map((c) => {
          const per = dataset.Land_person.find((x) => x.id === c.person_id || x.personal_id === c.personal_id);
          const extraComp =
            (c.other_approved || 0) +
            (c.statutory_compensation || 0) +
            (c.regulation_2008_allowance || 0) +
            (c.development_value || 0) +
            (c.rent_act_amount || 0) +
            (c.leasehold_right || 0) +
            (c.unclaimed_nominal_value || 0) +
            (c.complete_compensation || 0);
          return [
            c.project_code || '—',
            c.parcel_id,
            per?.person_name || c.personal_id || '—',
            c.land_value,
            c.building_value,
            c.crop_value,
            extraComp,
            c.compensation_amount,
            formatOptionByLang(c.current_status, COMPENSATION_STATUS_OPTIONS, lang),
            c.voucher_number || '—',
            c.payment_date || '—',
          ];
        }),
    };

    // R5: Interest
    const r5: GeneratedReportData = {
      id: 'r5_interest',
      title: titleOf('r5_interest'),
      sheetName: 'R5_Interest',
      headers: ['ව්‍යාපෘතිය', 'බිම් කොටස', 'හිමිකරු', 'මුළු පොලිය', 'බදු %', 'රඳවා ගැනීමේ බද්ද', 'ශුද්ධ පොලිය', 'වවුචර්/චෙක්පත්', 'තත්ත්වය', 'ගෙවූ දිනය'],
      rows: dataset.land_interest
        .filter((i) => allowedParcelKeys.has(i.parcel_id) && inDateRange(i.payment_date || i.valuation_date || i.status_date))
        .map((i) => {
          const per = dataset.Land_person.find((x) => x.id === i.person_id || x.personal_id === i.personal_id);
          const gross = i.interest_amount || i.compensation_amount || 0;
          const whtRate = i.withholding_tax_rate ?? extractWhtFromNotes(i.notes).rate;
          const whtAmt = i.withholding_tax_amount ?? extractWhtFromNotes(i.notes).taxAmount;
          const netAmt = i.net_interest_amount ?? Math.max(0, gross - whtAmt);
          return [
            i.project_code || '—',
            i.parcel_id,
            per?.person_name || i.personal_id || '—',
            gross,
            `${whtRate}%`,
            whtAmt,
            netAmt,
            i.voucher_number || '—',
            formatOptionByLang(i.current_status, INTEREST_STATUS_OPTIONS, lang),
            i.payment_date || '—',
          ];
        }),
    };

    // R6 & R9: Payments & Date-wise payments
    const paymentEntries: Array<{
      date: string;
      ref: string;
      parcelId: string;
      payee: string;
      type: string;
      amount: number;
      status: string;
    }> = [];

    dataset.land_payments
      .filter((p) => allowedParcelKeys.has(p.parcel_id) && inDateRange(p.payment_date))
      .forEach((p) => {
        const per = dataset.Land_person.find((x) => x.id === p.person_id || x.personal_id === p.person_id);
        paymentEntries.push({
          date: p.payment_date || p.created_at.slice(0, 10),
          ref: p.voucher_number || p.payment_reference,
          parcelId: p.parcel_id,
          payee: per?.person_name || p.person_id || '—',
          type: p.payment_type,
          amount: p.amount,
          status: p.status,
        });
      });

    dataset.land_compensation
      .filter(
        (c) =>
          allowedParcelKeys.has(c.parcel_id) &&
          (isRecordSettledStatus(c.current_status) || Boolean(c.payment_date)) &&
          inDateRange(c.payment_date || c.status_date)
      )
      .forEach((c) => {
        const per = dataset.Land_person.find((x) => x.id === c.person_id || x.personal_id === c.personal_id);
        paymentEntries.push({
          date: c.payment_date || c.status_date || '—',
          ref: c.voucher_number || c.id,
          parcelId: c.parcel_id,
          payee: per?.person_name || c.personal_id || '—',
          type: 'Compensation',
          amount: c.compensation_amount,
          status: formatOptionByLang(c.current_status, COMPENSATION_STATUS_OPTIONS, lang),
        });
      });

    dataset.land_interest
      .filter(
        (i) =>
          allowedParcelKeys.has(i.parcel_id) &&
          (isRecordSettledStatus(i.current_status) || Boolean(i.payment_date)) &&
          inDateRange(i.payment_date || i.status_date)
      )
      .forEach((i) => {
        const per = dataset.Land_person.find((x) => x.id === i.person_id || x.personal_id === i.personal_id);
        paymentEntries.push({
          date: i.payment_date || i.status_date || '—',
          ref: i.voucher_number || i.id,
          parcelId: i.parcel_id,
          payee: per?.person_name || i.personal_id || '—',
          type: 'Interest',
          amount: i.interest_amount || i.compensation_amount || 0,
          status: formatOptionByLang(i.current_status, INTEREST_STATUS_OPTIONS, lang),
        });
      });

    const sortedPaymentEntries = [...paymentEntries].sort((a, b) => a.date.localeCompare(b.date));

    const r6: GeneratedReportData = {
      id: 'r6_payments',
      title: titleOf('r6_payments'),
      sheetName: 'R6_Payments',
      headers: ['දිනය', 'වවුචර් / යොමු අංකය', 'බිම් කොටස', 'හිමිකරු', 'වර්ගය', 'මුදල (LKR)', 'තත්ත්වය'],
      rows: paymentEntries.map((e) => [e.date, e.ref, e.parcelId, e.payee, e.type, e.amount, e.status]),
    };

    // R7: Paid / Unpaid
    const r7: GeneratedReportData = {
      id: 'r7_paid_unpaid',
      title: titleOf('r7_paid_unpaid'),
      sheetName: 'R7_Paid_Unpaid',
      headers: ['බිම් කොටස', 'GN වසම', 'වන්දි (LKR)', 'පොලී (LKR)', 'මුළු අගය', 'ගෙවූ මුදල', 'හිඟ මුදල', 'ගෙවීම් තත්ත්වය'],
      rows: parcelsFiltered.map((pcl) => {
        const compTotal = dataset.land_compensation
          .filter((c) => c.parcel_id === pcl.id || c.parcel_id === pcl.parcel_id)
          .reduce((s, c) => s + (c.compensation_amount || 0), 0);
        const intTotal = dataset.land_interest
          .filter((i) => i.parcel_id === pcl.id || i.parcel_id === pcl.parcel_id)
          .reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
        const paidComp = dataset.land_compensation
          .filter(
            (c) =>
              (c.parcel_id === pcl.id || c.parcel_id === pcl.parcel_id) &&
              (isRecordSettledStatus(c.current_status) || Boolean(c.payment_date))
          )
          .reduce((s, c) => s + (c.compensation_amount || 0), 0);
        const paidInt = dataset.land_interest
          .filter(
            (i) =>
              (i.parcel_id === pcl.id || i.parcel_id === pcl.parcel_id) &&
              (isRecordSettledStatus(i.current_status) || Boolean(i.payment_date))
          )
          .reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
        const paidDirect = dataset.land_payments
          .filter((p) => p.parcel_id === pcl.id || p.parcel_id === pcl.parcel_id)
          .reduce((s, p) => s + (p.amount || 0), 0);
        const paid = Math.max(paidDirect, paidComp + paidInt);
        const total = compTotal + intTotal;
        const due = Math.max(0, total - paid);
        const stateLabel =
          total === 0
            ? pickLang(lang, 'තක්සේරු කර නැත', 'மதிப்பீடு இல்லை', 'Not Assessed')
            : due === 0
              ? pickLang(lang, 'ගෙවා අවසන් (Paid)', 'முழுவதும் செலுத்தப்பட்டது', 'Paid')
              : paid > 0
                ? pickLang(lang, 'අර්ධව ගෙවා ඇත', 'பகுதி செலுத்தப்பட்டது', 'Partially Paid')
                : pickLang(lang, 'නොගෙවූ (Unpaid)', 'செலுத்தப்படாதது', 'Unpaid');

        return [
          pcl.parcel_id || pcl.parcel_number,
          pcl.GnDivision,
          compTotal,
          intTotal,
          total,
          paid,
          due,
          stateLabel,
        ];
      }),
    };

    // R8: Arrears
    const r8: GeneratedReportData = {
      id: 'r8_arrears',
      title: titleOf('r8_arrears'),
      sheetName: 'R8_Arrears',
      headers: ['බිම් කොටස', 'ව්‍යාපෘතිය', 'GN වසම', 'හිමිකරු', 'මුළු මුදල (LKR)', 'ගෙවූ මුදල', 'හිඟ මුදල (LKR)'],
      rows: parcelsFiltered
        .map((pcl) => {
          const total =
            dataset.land_compensation
              .filter((c) => c.parcel_id === pcl.id || c.parcel_id === pcl.parcel_id)
              .reduce((s, c) => s + (c.compensation_amount || 0), 0) +
            dataset.land_interest
              .filter((i) => i.parcel_id === pcl.id || i.parcel_id === pcl.parcel_id)
              .reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
          const paidComp = dataset.land_compensation
            .filter(
              (c) =>
                (c.parcel_id === pcl.id || c.parcel_id === pcl.parcel_id) &&
                (isRecordSettledStatus(c.current_status) || Boolean(c.payment_date))
            )
            .reduce((s, c) => s + (c.compensation_amount || 0), 0);
          const paidInt = dataset.land_interest
            .filter(
              (i) =>
                (i.parcel_id === pcl.id || i.parcel_id === pcl.parcel_id) &&
                (isRecordSettledStatus(i.current_status) || Boolean(i.payment_date))
            )
            .reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
          const paidDirect = dataset.land_payments
            .filter((p) => p.parcel_id === pcl.id || p.parcel_id === pcl.parcel_id)
            .reduce((s, p) => s + (p.amount || 0), 0);
          const paid = Math.max(paidDirect, paidComp + paidInt);
          const due = Math.max(0, total - paid);
          const owners = dataset.Land_person.filter((per) => per.parcel_id === pcl.id || per.parcel_id === pcl.parcel_id)
            .map((o) => o.person_name)
            .join(', ');
          return { pcl, owners, total, paid, due };
        })
        .filter((x) => x.due > 0)
        .map((x) => [
          x.pcl.parcel_id || x.pcl.parcel_number,
          x.pcl.project_code || '—',
          x.pcl.GnDivision,
          x.owners || '—',
          x.total,
          x.paid,
          x.due,
        ]),
    };

    const r9: GeneratedReportData = {
      id: 'r9_date_payments',
      title: titleOf('r9_date_payments'),
      sheetName: 'R9_Date_Payments',
      headers: ['දිනය', 'වවුචර් / යොමු අංකය', 'බිම් කොටස', 'හිමිකරු', 'වර්ගය', 'මුදල (LKR)', 'තත්ත්වය'],
      rows: sortedPaymentEntries.map((e) => [e.date, e.ref, e.parcelId, e.payee, e.type, e.amount, e.status]),
    };

    // R10: GN Division
    const gnMap = new Map<
      string,
      { gn: string; projects: Set<string>; parcels: number; ha: number; comp: number; interest: number }
    >();
    for (const pcl of parcelsFiltered) {
      const gn = (pcl.GnDivision || 'Unassigned').trim() || 'Unassigned';
      const entry = gnMap.get(gn) || {
        gn,
        projects: new Set<string>(),
        parcels: 0,
        ha: 0,
        comp: 0,
        interest: 0,
      };
      if (pcl.project_id || pcl.project_code) entry.projects.add(pcl.project_id || pcl.project_code || '');
      entry.parcels += 1;
      entry.ha += parseExtentToHectares(pcl.land_extent);
      entry.comp += dataset.land_compensation
        .filter((c) => c.parcel_id === pcl.id || c.parcel_id === pcl.parcel_id)
        .reduce((s, c) => s + (c.compensation_amount || 0), 0);
      entry.interest += dataset.land_interest
        .filter((i) => i.parcel_id === pcl.id || i.parcel_id === pcl.parcel_id)
        .reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
      gnMap.set(gn, entry);
    }
    const r10: GeneratedReportData = {
      id: 'r10_gn_division',
      title: titleOf('r10_gn_division'),
      sheetName: 'R10_GN_Division',
      headers: ['GN වසම', 'ව්‍යාපෘති ගණන', 'බිම් කොටස් ගණන', 'භූමි ප්‍රමාණය (Ha)', 'මුළු වන්දි (LKR)', 'මුළු පොලී (LKR)'],
      rows: Array.from(gnMap.values()).map((g) => [
        g.gn,
        g.projects.size,
        g.parcels,
        Number(g.ha.toFixed(4)),
        g.comp,
        g.interest,
      ]),
    };

    return [r1, r2, r3, r4, r5, r6, r7, r8, r9, r10];
  }, [dataset, filterProjectId, filterGn, fromDate, toDate, lang]);

  const activeGeneratedReport = useMemo(
    () => allGeneratedReports.find((r) => r.id === activeReportId) || allGeneratedReports[0],
    [allGeneratedReports, activeReportId]
  );

  const handleDownloadActiveReportExcel = () => {
    const blob = buildSingleTableWorkbook(
      activeGeneratedReport.sheetName,
      activeGeneratedReport.headers,
      activeGeneratedReport.rows
    );
    downloadBlob(blob, `Matara_${activeGeneratedReport.sheetName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleDownloadAllReportsExcel = () => {
    const statusHeaders = [
      pickLang(lang, 'ව්‍යාපෘති තත්ත්වය', 'திட்ட நிலை', 'Project Status'),
      pickLang(lang, 'ව්‍යාපෘති ගණන', 'திட்டங்கள்', 'Projects'),
      pickLang(lang, 'බිම් කොටස් ගණන', 'காணித் துண்டுகள்', 'Parcels'),
      pickLang(lang, 'හිමිකම්කරුවන් ගණන', 'உரிமையாளர்கள்', 'Persons'),
      pickLang(lang, 'ඉඩම් ප්‍රමාණය (Ha)', 'காணி அளவு (Ha)', 'Land Extent (Ha)'),
      pickLang(lang, 'මුළු වන්දි (LKR)', 'மொத்த நட்டஈடு (LKR)', 'Total Compensation (LKR)'),
      pickLang(lang, 'මුළු පොලී (LKR)', 'மொத்த வட்டி (LKR)', 'Total Interest (LKR)'),
    ];
    const statusRows: Array<Array<string | number>> = projectStatusSummary.rows.map((r) => [
      r.status,
      r.projectCount,
      r.parcelCount,
      r.personCount,
      Number(r.totalHectares.toFixed(4)),
      r.totalComp,
      r.totalInterest,
    ]);
    statusRows.push([
      pickLang(lang, 'මුළු එකතුව', 'மொத்தம்', 'Grand Total'),
      projectStatusSummary.totals.projectCount,
      projectStatusSummary.totals.parcelCount,
      projectStatusSummary.totals.personCount,
      Number(projectStatusSummary.totals.totalHectares.toFixed(4)),
      projectStatusSummary.totals.totalComp,
      projectStatusSummary.totals.totalInterest,
    ]);

    const quarterlyHeaders = [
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
    const quarterlyRows: Array<Array<string | number>> = matrixRows.map((r) => [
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

    const blob = buildAllReportsCombinedWorkbook([
      { name: '0_Status_Summary', headers: statusHeaders, rows: statusRows },
      ...allGeneratedReports.map((rep) => ({
        name: rep.sheetName,
        headers: rep.headers,
        rows: rep.rows,
      })),
      { name: '11_Quarterly_Matrix', headers: quarterlyHeaders, rows: quarterlyRows },
    ]);
    downloadBlob(blob, `All_Reports_Combined_${new Date().toISOString().slice(0, 10)}.xlsx`);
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

        {/* Section Breakdown Summary Bar (showing alert count per statutory section & sub-section) */}
        <div className="royal-glass space-y-3 rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-violet-950 dark:text-amber-200">
              {pickLang(
                lang,
                'වගන්ති සහ උප වගන්ති අනුව ඇඟවීම් වර්ගීකරණය (Grouped by Statutory Section & උප වගන්ති)',
                'சட்டப் பிரிவு & துணைப்பிரிவு வாரியான எச்சரிக்கை எண்ணிக்கை',
                'Alerts Categorized by Statutory Section & Sub-Section (උප වගන්ති අනුව)'
              )}
            </p>
            {(selectedAlertPodu !== 'ALL' || selectedAlertSubStatus !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedAlertPodu('ALL');
                  setSelectedAlertSubStatus('ALL');
                }}
                className="text-xs font-bold text-amber-700 hover:underline dark:text-amber-300"
              >
                {pickLang(lang, 'සියලු වගන්ති/උප වගන්ති පෙන්වන්න', 'அனைத்து பிரிவுகளையும் காட்டு', 'Reset All Section Filters')}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedAlertPodu('ALL');
                setSelectedAlertSubStatus('ALL');
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                selectedAlertPodu === 'ALL'
                  ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                  : 'border-violet-200 bg-white/80 text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-200'
              }`}
            >
              {pickLang(lang, 'සියලු වගන්ති', 'அனைத்தும்', 'All Sections')} ({sectionCountSummary.reduce((s, x) => s + x.total, 0)})
            </button>
            {sectionCountSummary.map((sec) => (
              <button
                key={sec.poduKey}
                type="button"
                onClick={() => {
                  setSelectedAlertPodu(sec.poduKey === selectedAlertPodu ? 'ALL' : sec.poduKey);
                  setSelectedAlertSubStatus('ALL');
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                  selectedAlertPodu === sec.poduKey
                    ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                    : 'border-violet-200 bg-white/80 text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-200'
                }`}
              >
                <span>වගන්තිය {sec.poduKey}</span>
                <span className="rounded-md bg-violet-900/15 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/15">
                  {sec.total}
                </span>
                {sec.overdue > 0 && (
                  <span className="rounded-md bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] text-white">
                    {sec.overdue}!
                  </span>
                )}
              </button>
            ))}
          </div>

          {subSectionCountSummary.length > 0 && (
            <div className="border-t border-violet-200/60 pt-2.5 dark:border-violet-800/70">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-violet-800 dark:text-amber-300">
                  {pickLang(lang, 'උප වගන්තිය අනුව පෙරහන:', 'துணைப்பிரிவு:', 'Filter by උප වගන්තිය:')}
                </span>
                <select
                  value={selectedAlertSubStatus}
                  onChange={(e) => setSelectedAlertSubStatus(e.target.value)}
                  className="max-w-md rounded-xl border border-violet-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                >
                  <option value="ALL">
                    — {pickLang(lang, 'සියලු උප වගන්ති (වෙන වෙනම කාණ්ඩ කර පෙන්වයි)', 'All Sub-Sections Grouped', 'All Sub-Sections (Grouped)')} ({subSectionCountSummary.length}) —
                  </option>
                  {subSectionCountSummary.map((sub) => (
                    <option key={sub.subKey} value={sub.subKey}>
                      [වගන්තිය {sub.poduKey}] {sub.subKey} ({sub.total}{sub.overdue > 0 ? ` · ${sub.overdue} ප්‍රමාද` : ''})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Section-by-Section & Sub-Section (උප වගන්ති) Grouped Alert Cards */}
        {sectionAlertGroups.length === 0 ? (
          <div className="royal-glass rounded-2xl px-4 py-8 text-center text-xs text-violet-500">
            {pickLang(lang, 'තෝරාගත් පෙරහනට ගැළපෙන ඇඟවීම් නැත.', 'எச்சரிக்கைகள் எதுவும் இல்லை.', 'No workflow alerts match the selected filter.')}
          </div>
        ) : (
          sectionAlertGroups.map((group) => (
            <div key={group.poduKey} className="royal-glass overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 bg-gradient-to-r from-violet-100/80 to-amber-50/70 px-4 py-3 dark:border-violet-800 dark:from-violet-950/90 dark:to-amber-950/30">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-violet-700 px-2.5 py-1 font-mono text-xs font-extrabold text-white dark:bg-amber-500 dark:text-violet-950">
                    වගන්තිය {group.poduKey}
                  </span>
                  <h4 className="text-xs font-bold text-violet-950 dark:text-white">
                    {group.labelSi} · {group.subGroups.length} {pickLang(lang, 'උප වගන්ති', 'துணைப்பிரிவுகள்', 'Sub-sections')}
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="rounded-lg bg-white/80 px-2.5 py-1 text-violet-900 dark:bg-violet-900/60 dark:text-violet-100">
                    {pickLang(lang, 'මුළු ඇඟවීම්:', 'மொத்தம்:', 'Total Alerts:')} {group.alerts.length}
                  </span>
                  {group.overdueCount > 0 && (
                    <span className="rounded-lg bg-rose-100 px-2.5 py-1 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200">
                      {pickLang(lang, 'ප්‍රමාද:', 'தாமதம்:', 'Overdue:')} {group.overdueCount}
                    </span>
                  )}
                  {group.upcomingCount > 0 && (
                    <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                      {pickLang(lang, 'ඉදිරි:', 'வரவிருக்கும்:', 'Upcoming:')} {group.upcomingCount}
                    </span>
                  )}
                </div>
              </div>

              <div className="divide-y divide-violet-200/70 dark:divide-violet-800">
                {group.subGroups.map((subGrp) => (
                  <div key={subGrp.subKey}>
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/75 px-4 py-2 dark:bg-violet-900/40">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-amber-500/25 px-2 py-0.5 text-[11px] font-bold text-amber-950 dark:text-amber-200">
                          උප වගන්තිය
                        </span>
                        <span className="text-xs font-bold text-violet-950 dark:text-white">{subGrp.subLabel}</span>
                        <span className="rounded bg-violet-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-violet-800 dark:bg-violet-800 dark:text-amber-200">
                          {subGrp.periodLabel}
                        </span>
                        {subGrp.statusNote && (
                          <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                            ({subGrp.statusNote})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span className="rounded bg-white/80 px-2 py-0.5 text-violet-900 dark:bg-violet-950 dark:text-violet-200">
                          {subGrp.alerts.length} {pickLang(lang, 'කැබලි', 'காணிகள்', 'items')}
                        </span>
                        {subGrp.overdueCount > 0 && (
                          <span className="rounded bg-rose-600 px-2 py-0.5 text-white">
                            {subGrp.overdueCount} {pickLang(lang, 'ප්‍රමාද', 'தாமதம்', 'overdue')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-violet-200/70 bg-violet-100/40 text-violet-800 dark:border-violet-800 dark:bg-violet-950/50 dark:text-amber-200">
                            <th className="px-4 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස / ව්‍යාපෘතිය', 'காணி / திட்டம்', 'Parcel / Project')}</th>
                            <th className="px-4 py-2 font-semibold">{pickLang(lang, 'කාලසීමාව', 'கால அளவு', 'Period')}</th>
                            <th className="px-4 py-2 font-semibold">{pickLang(lang, 'තත්ත්ව දිනය', 'நிலைத் திகதி', 'Status Date')}</th>
                            <th className="px-4 py-2 font-semibold">{pickLang(lang, 'Alert දිනය (Due)', 'எச்சரிக்கை திகதி', 'Due Date (Alert)')}</th>
                            <th className="px-4 py-2 font-semibold">{pickLang(lang, 'කාලසීමා තත්ත්වය', 'நிலை', 'Timeline State')}</th>
                            <th className="px-4 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියාව', 'செயல்', 'Action')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                          {subGrp.alerts.map((alr) => (
                            <tr key={alr.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                              <td className="px-4 py-2.5">
                                <p className="font-mono font-bold text-violet-950 dark:text-white">
                                  {alr.parcel?.parcel_number || alr.parcel_id}
                                  {alr.parcel?.land_name ? ` · ${alr.parcel.land_name}` : ''}
                                </p>
                                <p className="max-w-[260px] truncate text-violet-700 dark:text-violet-300">{alr.project?.project_name}</p>
                                {alr.parcel?.status_pause_reason && (
                                  <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                    හේතුව: {alr.parcel.status_pause_reason}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-amber-800 dark:text-amber-300">
                                {alr.periodLabel} ({alr.allowed_days}d)
                              </td>
                              <td className="px-4 py-2.5 font-mono tabular-nums text-violet-700 dark:text-violet-300">{alr.entered_date}</td>
                              <td className="px-4 py-2.5 font-mono font-bold tabular-nums text-violet-950 dark:text-amber-200">
                                {alr.due_date}
                              </td>
                              <td className="px-4 py-2.5">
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
                              <td className="px-4 py-2.5 text-right">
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
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  // ============================================================================
  // Reports Mode View
  // ============================================================================
  return (
    <div className="space-y-6">
      {/* Sub-view Switcher + Combined All-Reports Export Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-violet-950 dark:text-white">
          {pickLang(lang, 'වාර්තා මධ්‍යස්ථානය (Reports)', 'அறிக்கைகள் (Reports)', 'Reports & Official Dossiers')}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadAllReportsExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {pickLang(lang, 'සියලු වාර්තා එකවර Excel (.xlsx)', 'அனைத்து அறிக்கை Excel', 'All Reports Excel')}
          </button>
          {canPrint && (
            <button
              type="button"
              onClick={() => triggerScopedPrint('all_reports')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-violet-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
            >
              <Printer className="h-3.5 w-3.5" />
              {pickLang(lang, 'සියලු වාර්තා එකවර PDF මුද්‍රණය', 'அனைத்து அறிக்கை PDF', 'Print All Reports PDF')}
            </button>
          )}
          <div className="flex items-center gap-1 rounded-xl border border-violet-200/70 bg-violet-100/60 p-1 dark:border-violet-800 dark:bg-violet-950/60">
            <button
              type="button"
              onClick={() => setReportSubView('hub')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                reportSubView === 'hub'
                  ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                  : 'text-violet-800 hover:bg-white/60 dark:text-violet-200'
              }`}
            >
              {pickLang(lang, 'වාර්තා 10, තත්ත්ව සාරාංශය සහ NIC', '10 அறிக்கைகள் & NIC', '10 Reports, Status Summary & NIC')}
            </button>
            <button
              type="button"
              onClick={() => setReportSubView('quarterly')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                reportSubView === 'quarterly'
                  ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                  : 'text-violet-800 hover:bg-white/60 dark:text-violet-200'
              }`}
            >
              {pickLang(lang, 'කාර්තු ප්‍රගති වගුව (Form බි-13)', 'காலாண்டு அறிக்கை', 'Quarterly Matrix (Form බි-13)')}
            </button>
          </div>
        </div>
      </div>

      {reportSubView === 'hub' && (
        <div className={`space-y-6 ${printScope === 'all_reports' ? 'no-print' : ''}`}>
          {/* Section A: Project Status Summary Report */}
          <section className={`royal-glass rounded-2xl p-5 ${printScope === 'status_summary' ? '' : 'no-print'}`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <div>
                <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                  {pickLang(
                    lang,
                    'ව්‍යාපෘති තත්ත්වය අනුව සාරාංශ වාර්තාව',
                    'திட்ட நிலை வாரியான சுருக்க அறிக்கை',
                    'Project Status Summary Report'
                  )}
                </h3>
                <p className="text-xs text-violet-700/80 dark:text-violet-300">
                  {pickLang(
                    lang,
                    'ව්‍යාපෘති තත්ත්වය අනුව ව්‍යාපෘති ගණන, බිම් කොටස් ගණන, පුද්ගල ගණන, මුළු වන්දි, මුළු පොලී සහ ඉඩම් ප්‍රමාණය',
                    'திட்ட நிலை அடிப்படையில் திட்டங்கள், காணிகள், நபர்கள், நட்டஈடு, வட்டி மற்றும் அளவு',
                    'Projects, parcels, claimants, total land extent, compensation, and interest grouped by project status'
                  )}
                </p>
              </div>
              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadStatusSummaryExcel}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white/80 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-950 dark:text-amber-200"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {pickLang(lang, 'Excel (.xlsx)', 'Excel (.xlsx)', 'Download Excel')}
                </button>
                {canPrint && (
                  <button
                    type="button"
                    onClick={() => triggerScopedPrint('status_summary')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {pickLang(lang, 'PDF මුද්‍රණය', 'PDF அச்சிடு', 'Print PDF')}
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto print-table-wrap">
              <table className="print-report-table w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-violet-200/70 bg-violet-100/50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-amber-200">
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'තත්ත්වය (Status)', 'நிலை', 'Status')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'ව්‍යාපෘති ගණන', 'திட்டங்கள்', 'Projects')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'බිම් කොටස් ගණන', 'காணிகள்', 'Parcels')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'හිමිකරුවන් ගණන', 'நபர்கள்', 'Persons')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'ඉඩම් ප්‍රමාණය (Ha)', 'அளவு (Ha)', 'Extent (Ha)')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'මුළු වන්දි (LKR)', 'மொத்த நட்டஈடு', 'Total Compensation')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'මුළු පොලී (LKR)', 'மொத்த வட்டி', 'Total Interest')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                  {projectStatusSummary.rows.map((r) => (
                    <tr key={r.status} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                      <td className="px-3 py-2.5 font-bold text-violet-950 dark:text-white">{r.status}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">{r.projectCount}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.parcelCount}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.personCount}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.totalHectares.toFixed(4)} ha</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        LKR {r.totalComp.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                        LKR {r.totalInterest.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-violet-100/80 font-bold text-violet-950 dark:bg-violet-950/90 dark:text-amber-200">
                    <td className="px-3 py-2.5">{pickLang(lang, 'මුළු එකතුව', 'மொத்தம்', 'Grand Total')}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{projectStatusSummary.totals.projectCount}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{projectStatusSummary.totals.parcelCount}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{projectStatusSummary.totals.personCount}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{projectStatusSummary.totals.totalHectares.toFixed(4)} ha</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">LKR {projectStatusSummary.totals.totalComp.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">LKR {projectStatusSummary.totals.totalInterest.toLocaleString()}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Section B: 10 Report Cards Hub + Shared Filters (Matches Reference Screenshot) */}
          <section className={`royal-glass rounded-2xl p-5 ${printScope === 'active_report' ? '' : 'no-print'}`}>
            <div className="no-print mb-5 rounded-2xl border border-violet-200/80 bg-white/75 p-4 dark:border-violet-700/60 dark:bg-violet-950/50">
              <h3 className="mb-3 text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(lang, 'වාර්තා පෙරහන් (Report Filters)', 'அறிக்கை வடிகட்டிகள்', 'Report Filters')}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-violet-800 dark:text-violet-200">
                    {pickLang(lang, 'ව්‍යාපෘතිය', 'திட்டம்', 'Project')}
                  </label>
                  <select
                    value={filterProjectId}
                    onChange={(e) => setFilterProjectId(e.target.value)}
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  >
                    <option value="ALL">{pickLang(lang, 'සියලු ව්‍යාපෘති (All Projects)', 'அனைத்து திட்டங்கள்', 'All Projects')}</option>
                    {dataset.Land_projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.project_code} · {p.project_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-violet-800 dark:text-violet-200">
                    {pickLang(lang, 'ග්‍රාම නිලධාරී වසම', 'கிராம சேவகர் பிரிவு', 'GN Division')}
                  </label>
                  <select
                    value={filterGn}
                    onChange={(e) => setFilterGn(e.target.value)}
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  >
                    <option value="ALL">{pickLang(lang, 'සියලු GN වසම් (All GN Divisions)', 'அனைத்து GN பிரிவுகள்', 'All GN Divisions')}</option>
                    {filterGnOptions.map((gn) => (
                      <option key={gn} value={gn}>
                        {gn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-violet-800 dark:text-violet-200">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-violet-800 dark:text-violet-200">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* 10 Report Cards Grid */}
            <div className="no-print mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {reportCardsMeta.map((card) => {
                const isSelected = activeReportId === card.id;
                return (
                  <div
                    key={card.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? 'border-amber-500 bg-violet-50/90 shadow-md dark:border-amber-400 dark:bg-violet-900/70'
                        : 'border-violet-200/80 bg-white/80 hover:border-violet-400 dark:border-violet-800 dark:bg-violet-950/50'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-violet-950 dark:text-white">
                        {card.num}. {pickLang(lang, card.si, card.ta, card.en)}
                      </p>
                      <p className="mt-1.5 text-[11px] text-violet-600 dark:text-violet-300">
                        {pickLang(
                          lang,
                          'තෝරාගත් පෙරහන් අනුව වාර්තාව සකසන්න.',
                          'தேர்ந்தெடுத்த வடிகட்டிகளின் அடிப்படையில் உருவாக்கவும்.',
                          'Generate a report using the selected filters.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveReportId(card.id)}
                      className={`mt-3 w-fit rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                        isSelected
                          ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white'
                          : 'bg-violet-900 text-white hover:bg-violet-800 dark:bg-amber-500 dark:text-violet-950'
                      }`}
                    >
                      {pickLang(lang, 'සකසන්න', 'உருவாக்கு', 'Generate')}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Active Generated Report Table Preview + Export & PDF Print */}
            <div className="rounded-2xl border border-violet-200/80 bg-white/90 p-4 dark:border-violet-700/60 dark:bg-violet-950/70">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-violet-800">
                <div>
                  <h4 className="text-sm font-bold text-violet-950 dark:text-white">{activeGeneratedReport.title}</h4>
                  <p className="text-[11px] text-violet-700 dark:text-violet-300">
                    {pickLang(lang, 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · වාර්තා පේළි:', 'வரிசைகள்:', 'Matara DS · Rows:')}{' '}
                    <span className="font-mono font-bold tabular-nums">{activeGeneratedReport.rows.length}</span>
                  </p>
                </div>
                <div className="no-print flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadActiveReportExcel}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-900 dark:text-amber-200"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    {pickLang(lang, 'Excel බාගන්න', 'Excel பதிவிறக்கு', 'Download Excel')}
                  </button>
                  {canPrint && (
                    <button
                      type="button"
                      onClick={() => triggerScopedPrint('active_report')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      {pickLang(lang, 'PDF මුද්‍රණය', 'PDF அச்சிடு', 'Print PDF')}
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto print-table-wrap">
                <table className="print-report-table w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-violet-200/70 bg-violet-100/60 text-violet-900 dark:border-violet-800 dark:bg-violet-900/60 dark:text-amber-200">
                      {activeGeneratedReport.headers.map((h) => (
                        <th key={h} className="px-2.5 py-2 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                    {activeGeneratedReport.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={activeGeneratedReport.headers.length}
                          className="px-3 py-8 text-center text-violet-500"
                        >
                          {pickLang(
                            lang,
                            'තෝරාගත් පෙරහන් වලට ගැළපෙන දත්ත නැත.',
                            'தரவு எதுவும் இல்லை.',
                            'No matching records for the selected filters.'
                          )}
                        </td>
                      </tr>
                    ) : (
                      activeGeneratedReport.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-violet-50/40 dark:hover:bg-violet-900/20">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`px-3 py-2 ${
                                typeof cell === 'number' ? 'font-mono font-semibold tabular-nums' : ''
                              }`}
                            >
                              {typeof cell === 'number' ? cell.toLocaleString() : cell}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Section C: NIC Person Complete Dossier Search + Word Download & PDF Print */}
          <section className={`royal-glass rounded-2xl p-5 ${printScope === 'nic_dossier' ? '' : 'no-print'}`}>
            <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-violet-950 dark:text-white">
                  <UserCheck className="h-4 w-4 text-amber-500" />
                  {pickLang(
                    lang,
                    'NIC මගින් හිමිකරුගේ සම්පූර්ණ තොරතුරු වාර්තාව (Word / PDF)',
                    'NIC மூலம் முழுமையான உரிமையாளர் அறிக்கை (Word / PDF)',
                    'NIC Person Complete Dossier Search (Word & PDF)'
                  )}
                </h3>
                <p className="text-xs text-violet-700/80 dark:text-violet-300">
                  {pickLang(
                    lang,
                    'ජාතික හැඳුනුම්පත් අංකය (NIC) හෝ නම ඇතුළත් කර එම පුද්ගලයාට අදාළ සියලුම ව්‍යාපෘති, බිම් කොටස්, වන්දි සහ පොලී තොරතුරු ලබාගන්න.',
                    'NIC எண் அல்லது பெயரைத் தேடி அனைத்து விவரங்களையும் Word / PDF ஆகப் பதிவிறக்கவும்.',
                    'Search by NIC or Claimant Name to view and export all linked projects, lots, compensation, interest, and payments.'
                  )}
                </p>
              </div>
            </div>

            <div className="no-print mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-violet-400" />
                <input
                  type="text"
                  value={nicQuery}
                  onChange={(e) => {
                    setNicQuery(e.target.value);
                    setSelectedPersonId('');
                  }}
                  placeholder={pickLang(
                    lang,
                    'NIC අංකය හෝ නම ඇතුළත් කරන්න (උදා: 630261830V)...',
                    'NIC எண் அல்லது பெயர்...',
                    'Enter NIC number or person name...'
                  )}
                  className="w-full rounded-xl border border-violet-200 bg-white/90 py-2 pl-9 pr-3 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
              <select
                value={activePersonDossier?.primary.id || ''}
                onChange={(e) => setSelectedPersonId(e.target.value)}
                className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="">
                  — {pickLang(lang, 'හිමිකරුවෙකු තෝරන්න', 'உரிமையாளரைத் தேர்ந்தெடுக்கவும்', 'Select Claimant')} ({matchedPersons.length}) —
                </option>
                {matchedPersons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nic_number || 'No NIC'} · {p.person_name} ({p.parcel_id})
                  </option>
                ))}
              </select>
            </div>

            {activePersonDossier ? (
              <div className="space-y-4 rounded-2xl border border-violet-200/80 bg-white/90 p-5 text-xs text-slate-900 dark:border-violet-700/60 dark:bg-violet-950/75 dark:text-white">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-violet-800">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-700 dark:text-amber-300">
                      {pickLang(lang, 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · පුද්ගල සම්පූර්ණ ලිපිගොනුව', 'நபர் முழு அறிக்கை', 'Matara DS · Claimant Complete Dossier')}
                    </p>
                    <h4 className="mt-0.5 text-base font-bold">{activePersonDossier.primary.person_name}</h4>
                    <p className="font-mono text-xs text-violet-700 dark:text-violet-300">
                      NIC: {activePersonDossier.primary.nic_number || '—'} · ID: {activePersonDossier.primary.personal_id || activePersonDossier.primary.id} · Tel: {activePersonDossier.primary.contact_number || '—'}
                    </p>
                  </div>
                  <div className="no-print flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadNicWordDoc}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-900 dark:text-amber-200"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {pickLang(lang, 'Word (.doc) බාගන්න', 'Word (.doc) பதிவிறக்கு', 'Download Word (.doc)')}
                    </button>
                    {canPrint && (
                      <button
                        type="button"
                        onClick={() => triggerScopedPrint('nic_dossier')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {pickLang(lang, 'PDF මුද්‍රණය', 'PDF அச்சிடு', 'Print PDF')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Personal & Summary Metrics */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-violet-200/70 bg-violet-50/70 p-3 dark:border-violet-800 dark:bg-violet-900/40">
                    <p className="text-[11px] text-violet-700 dark:text-violet-300">{pickLang(lang, 'හිමිකම් වර්ගය', 'உரிமை வகை', 'Ownership')}</p>
                    <p className="mt-0.5 font-bold">
                      {formatOptionByLang(activePersonDossier.primary.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang)} ({activePersonDossier.primary.ownership_share})
                    </p>
                    <p className="mt-1 text-[11px] text-violet-700 dark:text-amber-200">
                      {formatOptionByLang(activePersonDossier.primary.current_status, PERSON_STATUS_OPTIONS, lang)}
                      {activePersonDossier.primary.status_date ? ` · ${activePersonDossier.primary.status_date}` : ''}
                    </p>
                  </div>
                  <div className="rounded-xl border border-violet-200/70 bg-violet-50/70 p-3 dark:border-violet-800 dark:bg-violet-900/40">
                    <p className="text-[11px] text-violet-700 dark:text-violet-300">{pickLang(lang, 'මුළු වන්දිය', 'மொத்த நட்டஈடு', 'Total Compensation')}</p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      LKR {activePersonDossier.totalComp.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-xl border border-violet-200/70 bg-violet-50/70 p-3 dark:border-violet-800 dark:bg-violet-900/40">
                    <p className="text-[11px] text-violet-700 dark:text-violet-300">{pickLang(lang, 'මුළු පොලිය / ශුද්ධ', 'வட்டி / நிகர வட்டி', 'Interest / Net')}</p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-amber-700 dark:text-amber-300">
                      LKR {activePersonDossier.totalInterestGross.toLocaleString()}
                    </p>
                    {activePersonDossier.totalWht > 0 && (
                      <p className="text-[10px] text-rose-700 dark:text-rose-300">
                        WHT: {activePersonDossier.totalWht.toLocaleString()} · Net: {activePersonDossier.totalInterestNet.toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl border border-violet-200/70 bg-violet-50/70 p-3 dark:border-violet-800 dark:bg-violet-900/40">
                    <p className="text-[11px] text-violet-700 dark:text-violet-300">{pickLang(lang, 'ගෙවූ / හිඟ මුදල', 'செலுத்திய / நிலுவை', 'Paid / Balance Due')}</p>
                    <p className="mt-0.5 font-mono text-xs font-bold tabular-nums">
                      Paid: {activePersonDossier.totalPaid.toLocaleString()}
                    </p>
                    <p className="font-mono text-xs font-bold tabular-nums text-rose-700 dark:text-rose-400">
                      Due: {activePersonDossier.totalDue.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Linked Parcels */}
                <div>
                  <h5 className="mb-1.5 font-bold text-violet-900 dark:text-amber-200">
                    {pickLang(lang, 'අදාළ ව්‍යාපෘති සහ බිම් කොටස්', 'தொடர்புடைய திட்டங்கள் & காணிகள்', 'Linked Projects & Parcels')}
                  </h5>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-violet-200 dark:border-violet-800">
                          <th className="px-2 py-1.5 font-semibold">Project</th>
                          <th className="px-2 py-1.5 font-semibold">Parcel / Lot</th>
                          <th className="px-2 py-1.5 font-semibold">GN</th>
                          <th className="px-2 py-1.5 font-semibold">Extent</th>
                          <th className="px-2 py-1.5 font-semibold">Four Boundaries</th>
                          <th className="px-2 py-1.5 font-semibold">Provisions / DS Deposit / Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                        {activePersonDossier.parcels.map((pcl) => {
                          const pr = activePersonDossier.projects.find(
                            (x) => x.id === pcl.project_id || x.project_code === pcl.project_code
                          );
                          const boundsText = [
                            pcl.boundary_north ? `උ: ${pcl.boundary_north}` : '',
                            pcl.boundary_east ? `නැ: ${pcl.boundary_east}` : '',
                            pcl.boundary_south ? `ද: ${pcl.boundary_south}` : '',
                            pcl.boundary_west ? `බ: ${pcl.boundary_west}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ') || '—';
                          return (
                            <tr key={pcl.id}>
                              <td className="px-2 py-1.5">
                                <span className="font-mono font-bold">{pr?.project_code || pcl.project_code}</span> · {pr?.project_name || '—'}
                              </td>
                              <td className="px-2 py-1.5 font-mono">{pcl.parcel_id || pcl.parcel_number} ({pcl.lotNo})</td>
                              <td className="px-2 py-1.5">{pcl.GnDivision}</td>
                              <td className="px-2 py-1.5 font-mono">{pcl.land_extent}</td>
                              <td className="px-2 py-1.5 text-[11px]">{boundsText}</td>
                              <td className="px-2 py-1.5 font-mono text-[11px]">
                                Prov: {pcl.provisions_received_date || '—'} · DS: {pcl.ds_deposited_date || '—'} · Rcpt: {pcl.receipt_number || '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-violet-300 p-6 text-center text-xs text-violet-700 dark:border-violet-700 dark:text-violet-300">
                {pickLang(
                  lang,
                  'NIC අංකයක් ඇතුළත් කර හෝ ඉහත ලැයිස්තුවෙන් හිමිකරුවෙකු තෝරා සම්පූර්ණ වාර්තාව බලන්න.',
                  'முழு அறிக்கையைப் பார்க்க NIC எண்ணை உள்ளிடவும் அல்லது பட்டியலிலிருந்து தேர்ந்தெடுக்கவும்.',
                  'Enter an NIC number or select a claimant above to view and export their complete dossier.'
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {reportSubView === 'quarterly' && (
        <div className={`space-y-6 ${printScope === 'quarterly_matrix' ? '' : 'no-print'}`}>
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
                  onClick={() => triggerScopedPrint('quarterly_matrix')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {pickLang(lang, 'වාර්තාව මුද්‍රණය', 'அறிக்கை அச்சிடு', 'Print Report')}
                </button>
              )}
            </div>
          </div>

          {/* Printable Official Quarterly Matrix Report Sheet */}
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

            <div className="overflow-x-auto print-table-wrap">
              <table className="quarterly-matrix-table print-report-table w-full border-collapse text-[11px]">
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
                  {pickLang(
                    lang,
                    `ප්‍රාදේශීය ලේකම් / අත්පත් නිලධාරි – ${officeNameSi || 'මාතර'}`,
                    'பிரதேச செயலாளர் / சுவீகரிப்பு அலுவலர்',
                    'Divisional Secretary / Acquiring Officer'
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Combined All-Reports Print Layout (Visible Only When Printing 'all_reports') */}
      {printScope === 'all_reports' && (
        <div className="hidden print:block space-y-6">
          <div className="border-b-2 border-slate-800 pb-2 text-center">
            <h1 className="text-base font-extrabold text-slate-900">
              {officeNameSi || 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය'} — සම්පූර්ණ ඒකාබද්ධ වාර්තාව (All Reports Combined)
            </h1>
            <p className="text-[11px] text-slate-600">
              නිකුත් කළ දිනය: {new Date().toISOString().slice(0, 10)} · {matrixTitle}
            </p>
          </div>

          <section>
            <h3 className="mb-2 text-xs font-bold text-slate-900">
              0. {pickLang(lang, 'ව්‍යාපෘති තත්ත්වය අනුව සාරාංශ වාර්තාව', 'Status Summary', 'Project Status Summary')}
            </h3>
            <div className="print-table-wrap">
              <table className="print-report-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>{pickLang(lang, 'තත්ත්වය', 'Status', 'Status')}</th>
                    <th>{pickLang(lang, 'ව්‍යාපෘති', 'Projects', 'Projects')}</th>
                    <th>{pickLang(lang, 'බිම් කොටස්', 'Parcels', 'Parcels')}</th>
                    <th>{pickLang(lang, 'හිමිකරුවන්', 'Persons', 'Persons')}</th>
                    <th>{pickLang(lang, 'ඉඩම් (Ha)', 'Extent', 'Extent (Ha)')}</th>
                    <th>{pickLang(lang, 'මුළු වන්දි', 'Compensation', 'Total Comp (LKR)')}</th>
                    <th>{pickLang(lang, 'මුළු පොලී', 'Interest', 'Total Interest (LKR)')}</th>
                  </tr>
                </thead>
                <tbody>
                  {projectStatusSummary.rows.map((r) => (
                    <tr key={r.status}>
                      <td>{r.status}</td>
                      <td>{r.projectCount}</td>
                      <td>{r.parcelCount}</td>
                      <td>{r.personCount}</td>
                      <td>{r.totalHectares.toFixed(4)} ha</td>
                      <td>LKR {r.totalComp.toLocaleString()}</td>
                      <td>LKR {r.totalInterest.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td>{pickLang(lang, 'මුළු එකතුව', 'Total', 'Grand Total')}</td>
                    <td>{projectStatusSummary.totals.projectCount}</td>
                    <td>{projectStatusSummary.totals.parcelCount}</td>
                    <td>{projectStatusSummary.totals.personCount}</td>
                    <td>{projectStatusSummary.totals.totalHectares.toFixed(4)} ha</td>
                    <td>LKR {projectStatusSummary.totals.totalComp.toLocaleString()}</td>
                    <td>LKR {projectStatusSummary.totals.totalInterest.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {allGeneratedReports.map((rep) => (
            <section key={rep.id} className="print-page-break-before">
              <h3 className="mb-2 text-xs font-bold text-slate-900">
                {rep.title} ({rep.rows.length})
              </h3>
              <div className="print-table-wrap">
                <table className="print-report-table w-full text-left text-xs">
                  <thead>
                    <tr>
                      {rep.headers.map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rep.rows.length === 0 ? (
                      <tr>
                        <td colSpan={rep.headers.length} className="text-center">
                          දත්ත නැත
                        </td>
                      </tr>
                    ) : (
                      rep.rows.map((row, idx) => (
                        <tr key={idx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx}>{typeof cell === 'number' ? cell.toLocaleString() : cell}</td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ))}

          <section className="print-page-break-before">
            <h3 className="mb-2 text-xs font-bold text-slate-900">11. {matrixTitle}</h3>
            <div className="print-table-wrap">
              <table className="quarterly-matrix-table print-report-table w-full border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th>අනු අංකය</th>
                    <th>අත්පත් යෝජනාව</th>
                    <th>භූමි ප්‍රමාණය (Ha)</th>
                    <th>කැබලි</th>
                    {QUARTERLY_PODU_COLUMNS.map((col) => (
                      <th key={col}>{col}</th>
                    ))}
                    <th>වැඩ අවසන්</th>
                    <th>ආසන්න වර්ෂය</th>
                    <th>වෙනත්</th>
                    <th>එකතුව</th>
                  </tr>
                </thead>
                <tbody>
                  {matrixRows.map((row) => (
                    <tr key={row.project.id}>
                      <td>{row.serialNo}</td>
                      <td>
                        {row.project.acquisition_ref || row.project.project_code} - {row.project.project_name}
                      </td>
                      <td>{row.totalHectares > 0 ? row.totalHectares.toFixed(4) : '—'}</td>
                      <td>{row.parcelCount}</td>
                      {QUARTERLY_PODU_COLUMNS.map((col) => (
                        <td key={col}>{row.counts[col] || 0}</td>
                      ))}
                      <td>{row.completedCount}</td>
                      <td>{row.nearestIncompleteYear}</td>
                      <td>{row.otherCount}</td>
                      <td>{row.rowTotal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
