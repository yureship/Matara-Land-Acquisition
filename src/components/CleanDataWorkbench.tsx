import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  Eraser,
  FileSpreadsheet,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import { isValidAppsScriptUrl } from '../services/googleWorkspace';
import {
  BI13_SUB_STATUSES,
  QUARTERLY_PODU_COLUMNS,
  computeSlaDueDate,
  createEmptyDataset,
  resolveSubStatusDef,
  type AcquisitionStageCode,
  type LandAcquisitionDataset,
  type LandParcel,
  type LandPerson,
  type LandProject,
  type Language,
  type PoduStatusCode,
  type StatusWorkflowAlert,
} from '../types/landAcquisition';
import { buildFullDatasetWorkbook, downloadBlob } from '../utils/excelExport';

interface CleanDataWorkbenchProps {
  lang: Language;
  dataset: LandAcquisitionDataset;
  canMutate: boolean;
  gasUrlInput: string;
  onResetEmptyDataset: () => void;
  onInitializeCleanSheet: (clearExisting: boolean) => Promise<void>;
  onCommitCleanedBatch: (payload: {
    projects: LandProject[];
    parcels: LandParcel[];
    persons: LandPerson[];
    alerts: StatusWorkflowAlert[];
    pushToGas: boolean;
  }) => Promise<void>;
}

interface CleanedDraftRow {
  rowKey: string;
  projectCode: string;
  projectName: string;
  parcelNumber: string;
  lotNo: string;
  landExtent: string;
  gnDivision: string;
  institution: string;
  gazetteNo: string;
  rawStatusText: string;
  subStatusId: string;
  subStatusText: string;
  poduStatus: PoduStatusCode;
  stageCode: AcquisitionStageCode;
  allowedDays: number;
  periodLabel: string;
  statusDate: string;
  dueDate: string;
  ownerName: string;
  nicNumber: string;
  warning?: string;
}

function splitRowLine(line: string, delimiter: '\t' | ','): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((c) => c.trim());
  }
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function normalizeDateString(raw: string): { iso: string; guessed: boolean } {
  const s = (raw || '').trim();
  const today = new Date().toISOString().slice(0, 10);
  if (!s) return { iso: today, guessed: true };

  // YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  const ymd = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (ymd) {
    const iso = `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
    if (Number.isFinite(Date.parse(iso))) return { iso, guessed: false };
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    const iso = `${year}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    if (Number.isFinite(Date.parse(iso))) return { iso, guessed: false };
  }

  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) {
    return { iso: new Date(parsed).toISOString().slice(0, 10), guessed: false };
  }
  return { iso: today, guessed: true };
}

function normalizeProjectCode(rawCode: string, fallbackIndex: number): string {
  const cleaned = rawCode.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return `MTR-LA-${String(fallbackIndex).padStart(3, '0')}`;
  }
  // Keep authentic reference formats like 4-3/11/2014/FH/05 or MTR/LND/L1/ACQUI/3952
  if (cleaned.includes('/') || cleaned.toUpperCase().startsWith('MTR')) {
    return cleaned.toUpperCase();
  }
  const digits = cleaned.match(/\d+/);
  if (digits) {
    return `MTR-LA-${digits[0].padStart(3, '0')}`;
  }
  return cleaned.toUpperCase();
}

function matchStatusFromMessyText(rawStatus: string) {
  const clean = (rawStatus || '').trim();
  const direct = resolveSubStatusDef(clean);
  if (direct) return direct;

  // Check exact Podu code match like "2", "4", "10(1)b", "38", "රජයේ අයිතිය", "වන්දි", "පොලී"
  const poduMatch = BI13_SUB_STATUSES.find(
    (s) => s.poduStatus.toLowerCase() === clean.toLowerCase()
  );
  if (poduMatch) return poduMatch;

  // Check if user wrote e.g. "Section 4" or "4 වගන්තිය" or "17"
  for (const col of QUARTERLY_PODU_COLUMNS) {
    if (clean === col || clean.includes(`වගන්තිය ${col}`) || clean.includes(`${col} වගන්තිය`) || clean.toLowerCase() === `sec ${col}` || clean.toLowerCase() === `section ${col}`) {
      const m = BI13_SUB_STATUSES.find((s) => s.poduStatus === col);
      if (m) return m;
    }
  }

  return BI13_SUB_STATUSES[0];
}

export function CleanDataWorkbench({
  lang,
  dataset,
  canMutate,
  gasUrlInput,
  onResetEmptyDataset,
  onInitializeCleanSheet,
  onCommitCleanedBatch,
}: CleanDataWorkbenchProps) {
  const [activeMode, setActiveMode] = useState<'fresh' | 'cleaner'>('cleaner');
  const [rawPaste, setRawPaste] = useState('');
  const [firstRowHeader, setFirstRowHeader] = useState(true);
  const [confirmClearWorkspace, setConfirmClearWorkspace] = useState(false);
  const [clearSheetRows, setClearSheetRows] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draftRows, setDraftRows] = useState<CleanedDraftRow[]>([]);

  const existingProjectMap = useMemo(() => {
    const map = new Map<string, LandProject>();
    for (const p of dataset.Land_projects) {
      map.set(p.project_code.trim().toLowerCase(), p);
    }
    return map;
  }, [dataset.Land_projects]);

  const handleParseMessyText = () => {
    const lines = rawPaste
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);
    if (lines.length === 0) {
      setDraftRows([]);
      setStatusMsg(pickLang(lang, 'කරුණාකර දත්ත පේළි paste කරන්න.', 'தரவை ஒட்டவும்.', 'Please paste spreadsheet rows first.'));
      return;
    }

    const sampleLine = lines[0];
    const delimiter: '\t' | ',' = sampleLine.includes('\t') ? '\t' : ',';
    const parsedMatrix = lines.map((l) => splitRowLine(l, delimiter));

    let headerMap: Record<string, number> | null = null;
    let startIdx = 0;

    if (firstRowHeader && parsedMatrix.length > 1) {
      const hdr = parsedMatrix[0].map((h) => h.toLowerCase());
      const findCol = (keywords: string[]) =>
        hdr.findIndex((cell) => keywords.some((kw) => cell.includes(kw)));
      headerMap = {
        projectCode: findCol(['project_code', 'code', 'ref', 'කේතය', 'අංකය', 'යොමු']),
        projectName: findCol(['project_name', 'project', 'ව්‍යාපෘති', 'නාමය', 'යෝජනාව']),
        parcelNumber: findCol(['parcel', 'lot', 'බිම්', 'කැබලි', 'කොටස්']),
        extent: findCol(['extent', 'area', 'ha', 'ප්‍රමාණය', 'භූමි']),
        gnDivision: findCol(['gn', 'gnd', 'division', 'village', 'වසම', 'ග්‍රාම']),
        institution: findCol(['institution', 'agency', 'ministry', 'ආයතනය']),
        gazette: findCol(['gazette', 'ගැසට්']),
        status: findCol(['sub_status', 'status', 'podu', 'stage', 'තත්ත්වය', 'පොදු', 'අදියර']),
        date: findCol(['date', 'දිනය']),
        owner: findCol(['owner', 'person', 'claimant', 'හිමිකරු', 'නම']),
        nic: findCol(['nic', 'හැඳුනුම්පත්']),
      };
      const recognized = Object.values(headerMap).filter((i) => i >= 0).length;
      if (recognized >= 2) {
        startIdx = 1;
      } else {
        headerMap = null;
      }
    }

    const existingParcelCounts = new Map<string, number>();
    for (const pcl of dataset.land_parcel) {
      existingParcelCounts.set(pcl.project_id, (existingParcelCounts.get(pcl.project_id) || 0) + 1);
    }

    const batchSeqPerCode = new Map<string, number>();
    const nextRows: CleanedDraftRow[] = [];
    let projectCounter = dataset.Land_projects.length + 1;

    for (let r = startIdx; r < parsedMatrix.length; r++) {
      const cols = parsedMatrix[r];
      if (cols.every((c) => !c)) continue;

      const getVal = (key: string, fallbackPos: number) => {
        if (headerMap && headerMap[key] >= 0) {
          return cols[headerMap[key]] || '';
        }
        return cols[fallbackPos] || '';
      };

      const rawCode = getVal('projectCode', 0);
      const rawName = getVal('projectName', 1) || rawCode || `Matara Project ${projectCounter}`;
      const rawParcel = getVal('parcelNumber', 2);
      const rawExtent = getVal('extent', 3);
      const rawGn = getVal('gnDivision', 4) || 'Matara';
      const rawInst = getVal('institution', 5) || 'Divisional Secretariat Matara';
      const rawStatus = getVal('status', 6);
      const rawDate = getVal('date', 7);
      const rawOwner = getVal('owner', 8);
      const rawNic = getVal('nic', 9);
      const rawGazette = headerMap && headerMap.gazette >= 0 ? cols[headerMap.gazette] || '' : '';

      const cleanCode = normalizeProjectCode(rawCode, projectCounter);
      const existingProj = existingProjectMap.get(cleanCode.toLowerCase());
      const baseCount = existingProj ? existingParcelCounts.get(existingProj.id) || 0 : 0;
      const batchIdx = (batchSeqPerCode.get(cleanCode) || 0) + 1;
      batchSeqPerCode.set(cleanCode, batchIdx);
      const seqNum = baseCount + batchIdx;
      if (!rawCode) projectCounter++;

      const lotMatch = rawParcel.match(/(?:L-|Lot\s*)(\d+)/i);
      const cleanLotNo = lotMatch ? `Lot ${lotMatch[1]}` : rawParcel || `Lot ${seqNum}`;
      const cleanParcelNo =
        rawParcel && rawParcel.includes('/') && rawParcel.includes(cleanCode)
          ? rawParcel.toUpperCase()
          : `${cleanCode}/L-${seqNum}`;

      const matchedStatus = matchStatusFromMessyText(rawStatus);
      const dateInfo = normalizeDateString(rawDate);
      const dueDate = computeSlaDueDate(dateInfo.iso, matchedStatus.allowedDays);

      const warnings: string[] = [];
      if (!rawParcel) warnings.push('Auto-assigned parcel no');
      if (dateInfo.guessed) warnings.push('Defaulted status date to today');

      nextRows.push({
        rowKey: `ROW-${Date.now()}-${r}`,
        projectCode: cleanCode,
        projectName: rawName,
        parcelNumber: cleanParcelNo,
        lotNo: cleanLotNo,
        landExtent: rawExtent || '0A-0R-10.0P',
        gnDivision: rawGn,
        institution: rawInst,
        gazetteNo: rawGazette,
        rawStatusText: rawStatus,
        subStatusId: matchedStatus.id,
        subStatusText: matchedStatus.subStatusSi,
        poduStatus: matchedStatus.poduStatus,
        stageCode: matchedStatus.stageCode,
        allowedDays: matchedStatus.allowedDays,
        periodLabel: matchedStatus.periodLabelSi,
        statusDate: dateInfo.iso,
        dueDate,
        ownerName: rawOwner,
        nicNumber: rawNic,
        warning: warnings.length > 0 ? warnings.join(' · ') : undefined,
      });
    }

    setDraftRows(nextRows);
    setStatusMsg(
      pickLang(
        lang,
        `පේළි ${nextRows.length} ක් නිවැරදිව හඳුනාගෙන Project Code හා Parcel Number සකසන ලදී.`,
        `${nextRows.length} வரிசைகள் சுத்திகரிக்கப்பட்டன.`,
        `Parsed and normalized ${nextRows.length} row(s) with clean project codes & parcel numbers.`
      )
    );
  };

  const buildCleanedPayload = () => {
    const projectByCode = new Map<string, LandProject>();
    for (const p of dataset.Land_projects) {
      projectByCode.set(p.project_code.toLowerCase(), p);
    }

    const newProjects: LandProject[] = [];
    const newParcels: LandParcel[] = [];
    const newPersons: LandPerson[] = [];
    const newAlerts: StatusWorkflowAlert[] = [];
    const nowIso = new Date().toISOString();

    draftRows.forEach((row, idx) => {
      const codeKey = row.projectCode.toLowerCase();
      let proj = projectByCode.get(codeKey);
      if (!proj) {
        proj = {
          id: `PRJ-CLN-${Date.now().toString().slice(-5)}-${idx + 1}`,
          project_name: row.projectName,
          project_type: 'B1 - Public Infrastructure',
          location: 'Matara',
          start_date: row.statusDate,
          status: row.poduStatus === 'රජයේ අයිතිය' ? 'Completed' : 'In Progress',
          created_at: nowIso,
          project_description: `Imported & normalized (${row.projectCode})`,
          divisional_secretariat: 'Matara',
          gn_division: row.gnDivision,
          gazette_number: row.gazetteNo,
          remarks: '',
          requesting_institution: row.institution,
          ministry_reference_number: '',
          applicant_institution_ref: '',
          acquisition_ref: row.projectCode,
          project_code: row.projectCode,
          data_entry_completed: true,
        };
        projectByCode.set(codeKey, proj);
        newProjects.push(proj);
      }

      const parcelId = `PCL-CLN-${Date.now().toString().slice(-5)}-${idx + 1}`;
      const parcel: LandParcel = {
        id: parcelId,
        parcel_number: row.parcelNumber,
        project_id: proj.id,
        lotNo: row.lotNo,
        block: 'Block A',
        surveyPlan: '',
        village: row.gnDivision,
        GnDivision: row.gnDivision,
        land_extent: row.landExtent,
        location: 'Matara',
        acquisition_reference: proj.acquisition_ref || row.projectCode,
        current_status: row.stageCode,
        status_date: row.statusDate,
        created_at: nowIso,
        gazette_reference_no: row.gazetteNo,
        preliminary_plan_no: '',
        sub_status: row.subStatusText,
        podu_status: row.poduStatus,
        allowed_days: row.allowedDays,
        period_label: row.periodLabel,
      };
      newParcels.push(parcel);

      let personId = '';
      if (row.ownerName.trim()) {
        personId = `PER-CLN-${Date.now().toString().slice(-5)}-${idx + 1}`;
        newPersons.push({
          id: personId,
          parcel_id: parcelId,
          person_name: row.ownerName.trim(),
          nic_number: row.nicNumber.trim(),
          address: row.gnDivision,
          contact_number: '',
          current_status: 'Title Inquiry Verified',
          status_date: row.statusDate,
          created_at: nowIso,
          ownership_type: 'Sole Owner',
          ownership_share: '100%',
        });
      }

      if (row.poduStatus !== 'රජයේ අයිතිය') {
        newAlerts.push({
          id: `ALR-CLN-${Date.now().toString().slice(-5)}-${idx + 1}`,
          workflow_code: `BI13-${row.poduStatus}`,
          project_id: proj.id,
          parcel_id: parcelId,
          person_id: personId,
          compensation_id: '',
          interest_id: '',
          latest_status: row.stageCode,
          next_status: row.stageCode,
          allowed_days: row.allowedDays,
          entered_date: row.statusDate,
          due_date: row.dueDate,
          is_completed: false,
          completed_by: '',
          completed_at: '',
          created_at: nowIso,
          updated_at: nowIso,
          sub_status: row.subStatusText,
          podu_status: row.poduStatus,
          period_label: row.periodLabel,
        });
      }
    });

    return { newProjects, newParcels, newPersons, newAlerts };
  };

  const handleCommit = async (pushToGas: boolean) => {
    if (!canMutate || draftRows.length === 0) return;
    setBusy(true);
    try {
      const { newProjects, newParcels, newPersons, newAlerts } = buildCleanedPayload();
      await onCommitCleanedBatch({
        projects: newProjects,
        parcels: newParcels,
        persons: newPersons,
        alerts: newAlerts,
        pushToGas,
      });
      setStatusMsg(
        pickLang(
          lang,
          `සාර්ථකයි! ව්‍යාපෘති ${newProjects.length} ක් සහ බිම් කොටස් ${newParcels.length} ක් පද්ධතියට එක් කරන ලදී.`,
          `வெற்றி! ${newProjects.length} திட்டங்கள் & ${newParcels.length} காணிகள் சேர்க்கப்பட்டன.`,
          `Committed ${newProjects.length} project(s) and ${newParcels.length} parcel(s) cleanly!`
        )
      );
      setDraftRows([]);
      setRawPaste('');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to commit cleaned rows.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadNormalizedExcel = () => {
    if (draftRows.length === 0) return;
    const { newProjects, newParcels, newPersons, newAlerts } = buildCleanedPayload();
    const empty = createEmptyDataset();
    empty.Land_projects = newProjects;
    empty.land_parcel = newParcels;
    empty.Land_person = newPersons;
    empty.status_workflow_alerts = newAlerts;
    const blob = buildFullDatasetWorkbook(empty);
    downloadBlob(blob, `Matara_Cleaned_Land_Data_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const gasReady = isValidAppsScriptUrl(gasUrlInput);

  return (
    <div className="no-print royal-glass rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-amber-500" />
          <div>
            <h3 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'අලුත් Google Sheet ආරම්භ කිරීම සහ අවිධිමත් දත්ත පිරිසිදු කිරීම (Copy-Paste Cleaner)',
                'புதிய Google Sheet & ஒழுங்கற்ற தரவு சுத்திகரிப்பான்',
                'Fresh Google Sheet Setup & Messy Data Copy-Paste Cleaner'
              )}
            </h3>
            <p className="text-xs text-violet-700/80 dark:text-violet-300">
              {pickLang(
                lang,
                'පැරණි Sheet එකෙන් කෙලින්ම Copy-Paste කර Project Code, Parcel Number හා බි-13 තත්ත්වයන් නිවැරදිව සකසන්න.',
                'பழைய Sheet இலிருந்து நகலெடுத்து ஒட்டி திட்டக் குறியீடு மற்றும் துண்டு எண்களைச் சரிசெய்யவும்.',
                'Paste messy spreadsheet rows to normalize project codes, parcel numbers, and Form බි-13 statuses, or start from an empty Sheet.'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-violet-200/70 bg-violet-100/60 p-1 dark:border-violet-800 dark:bg-violet-950/60">
          <button
            type="button"
            onClick={() => setActiveMode('cleaner')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              activeMode === 'cleaner'
                ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                : 'text-violet-800 hover:bg-white/60 dark:text-violet-200'
            }`}
          >
            {pickLang(lang, 'Copy-Paste දත්ත පිරිසිදු කරන්න', 'Copy-Paste சுத்திகரிப்பான்', 'Copy-Paste Cleaner')}
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('fresh')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              activeMode === 'fresh'
                ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                : 'text-violet-800 hover:bg-white/60 dark:text-violet-200'
            }`}
          >
            {pickLang(lang, 'අලුත් පිරිසිදු Sheet එකක්', 'புதிய வெற்று Sheet', 'Fresh Clean Sheet')}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50/90 px-3.5 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{statusMsg}</span>
        </div>
      )}

      {activeMode === 'fresh' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-violet-200/80 bg-white/60 p-4 dark:border-violet-700/60 dark:bg-violet-950/50">
            <h4 className="text-xs font-bold text-violet-950 dark:text-white">
              {pickLang(lang, '1. පද්ධතියේ ආදර්ශ දත්ත හිස් කරන්න', '1. மாதிரித் தரவுகளை அழிக்க', '1. Clear Sample Demo Records')}
            </h4>
            <p className="mt-1 text-[11px] text-violet-700 dark:text-violet-300">
              {pickLang(
                lang,
                'මුල සිට අලුතින් දත්ත ඇතුළත් කිරීම සඳහා දැනට ඇති ආදර්ශ ව්‍යාපෘති ඉවත් කර හිස් workspace එකක් ලබාගන්න.',
                'புதிதாகத் தொடங்க மாதிரித் தரவுகளை நீக்கி வெற்றுத் தளத்தைப் பெறவும்.',
                'Clear built-in sample records locally so you begin cleanly with 0 projects and 0 parcels.'
              )}
            </p>
            {!confirmClearWorkspace ? (
              <button
                type="button"
                disabled={!canMutate}
                onClick={() => setConfirmClearWorkspace(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-700/50 dark:bg-rose-950/50 dark:text-rose-200"
              >
                <Eraser className="h-3.5 w-3.5" />
                {pickLang(lang, 'ආදර්ශ දත්ත ඉවත් කරන්න', 'மாதிரித் தரவை நீக்கு', 'Start Empty Locally')}
              </button>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetEmptyDataset();
                    setConfirmClearWorkspace(false);
                    setStatusMsg(pickLang(lang, 'පද්ධතිය හිස් කරන ලදී. දැන් අලුත් දත්ත ඇතුළත් කළ හැක.', 'தளம் வெற்றாக்கப்பட்டது.', 'Workspace cleared cleanly to 0 records.'));
                  }}
                  className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white"
                >
                  {pickLang(lang, 'තහවුරු කර හිස් කරන්න', 'உறுதிப்படுத்து', 'Confirm Clear')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearWorkspace(false)}
                  className="rounded-lg border border-violet-300 px-2.5 py-1 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
                >
                  {pickLang(lang, 'එපා', 'ரத்து', 'Cancel')}
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-violet-200/80 bg-white/60 p-4 dark:border-violet-700/60 dark:bg-violet-950/50">
            <h4 className="text-xs font-bold text-violet-950 dark:text-white">
              {pickLang(lang, '2. අලුත් Google Sheet Tabs සකසන්න', '2. புதிய Google Sheet தாவல்கள்', '2. Initialize Clean 14 Google Sheet Tabs')}
            </h4>
            <p className="mt-1 text-[11px] text-violet-700 dark:text-violet-300">
              {pickLang(
                lang,
                'අලුතින් සෑදූ හිස් Google Sheet එකට නිවැරදි තීරු නාම (Headers) 14 ම ස්වයංක්‍රීයව එක් කරයි.',
                'புதிய வெற்று Google Sheet இல் 14 அட்டவணைத் தலைப்புகளையும் உருவாக்கும்.',
                'Writes clean schema headers across all 14 tabs (+ Access_Requests) in your connected Google Sheet.'
              )}
            </p>
            <label className="mt-2.5 flex items-center gap-2 text-[11px] text-violet-900 dark:text-violet-200">
              <input
                type="checkbox"
                checked={clearSheetRows}
                onChange={(e) => setClearSheetRows(e.target.checked)}
                className="rounded border-violet-300"
              />
              {pickLang(lang, 'පවතින අවිධිමත් පේළි මකා අලුතින්ම සකසන්න (Users රැකේ)', 'பழைய வரிசைகளை அழித்து புதிதாக்கு (Users பாதுகாக்கப்படும்)', 'Clear existing data rows first (keeps Users tab)')}
            </label>
            <button
              type="button"
              disabled={!canMutate || !gasReady || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onInitializeCleanSheet(clearSheetRows);
                  setStatusMsg(pickLang(lang, 'Google Sheet හි සියලුම Tabs නිවැරදිව සකසන ලදී.', 'Google Sheet தாவல்கள் தயாரிக்கப்பட்டன.', 'Google Sheet tabs & clean headers initialized!'));
                } catch (err) {
                  setStatusMsg(err instanceof Error ? err.message : 'Failed to initialize Google Sheet tabs');
                } finally {
                  setBusy(false);
                }
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              {gasReady
                ? pickLang(lang, 'Google Sheet Headers සකසන්න', 'Sheet தலைப்புகளை உருவாக்கு', 'Setup Clean Sheet Headers')
                : pickLang(lang, 'Apps Script URL පළමුව සම්බන්ධ කරන්න', 'முதலில் Apps Script இணைக்கவும்', 'Link Apps Script URL First')}
            </button>
          </div>

          <div className="rounded-xl border border-violet-200/80 bg-white/60 p-4 dark:border-violet-700/60 dark:bg-violet-950/50">
            <h4 className="text-xs font-bold text-violet-950 dark:text-white">
              {pickLang(lang, '3. හිස් Excel (.xlsx) ආකෘතිය බාගන්න', '3. வெற்று Excel (.xlsx) படிவம்', '3. Download Blank 14-Tab .xlsx Template')}
            </h4>
            <p className="mt-1 text-[11px] text-violet-700 dark:text-violet-300">
              {pickLang(
                lang,
                'ඔබට අවශ්‍ය නම් හිස් Excel ආකෘතිය බාගෙන Google Drive වෙත upload කර Google Sheet එකක් ලෙස භාවිතා කළ හැක.',
                'வெற்று Excel கோப்பைப் பதிவிறக்கி Google Drive இல் பதிவேற்றலாம்.',
                'Download an empty 14-sheet workbook with exact schema headers ready for Google Sheets.'
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                const blob = buildFullDatasetWorkbook(createEmptyDataset());
                downloadBlob(blob, `Matara_LA_Blank_Template_${new Date().toISOString().slice(0, 10)}.xlsx`);
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-950 dark:text-amber-200"
            >
              <Download className="h-3.5 w-3.5" />
              {pickLang(lang, 'හිස් .xlsx ආකෘතිය බාගන්න', 'வெற்று .xlsx பதிவிறக்கு', 'Download Blank .xlsx')}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-violet-200/80 bg-white/60 p-4 dark:border-violet-700/60 dark:bg-violet-950/50">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-950 dark:text-white">
                <ClipboardPaste className="h-4 w-4 text-amber-500" />
                {pickLang(
                  lang,
                  'Google Sheet හෝ Excel වෙතින් Copy කළ දත්ත මෙහි Paste කරන්න (TSV / CSV)',
                  'Google Sheet / Excel இலிருந்து நகலெடுத்த தரவை இங்கே ஒட்டவும்',
                  'Paste rows copied directly from Google Sheets or Excel (Tab or Comma separated)'
                )}
              </label>
              <label className="flex items-center gap-2 text-[11px] font-medium text-violet-800 dark:text-violet-200">
                <input
                  type="checkbox"
                  checked={firstRowHeader}
                  onChange={(e) => setFirstRowHeader(e.target.checked)}
                />
                {pickLang(lang, 'පළමු පේළියේ තීරු නාම (Headers) ඇත', 'முதல் வரி தலைப்புகள்', 'First row has column headers')}
              </label>
            </div>

            <p className="mb-2 text-[11px] text-violet-700/90 dark:text-violet-300">
              {pickLang(
                lang,
                'තීරු අනුපිළිවෙල (Header නැතිනම්): Project Code | Project Name | Parcel/Lot | Extent | GN Division | Institution | Status (බි-13 හෝ පොදු අංකය) | Status Date | Owner Name | NIC',
                'வரிசை (தலைப்பு இல்லையெனில்): Project Code | Project Name | Parcel/Lot | Extent | GN Division | Institution | Status | Date | Owner | NIC',
                'Positional order (if no matching headers): Project Code | Project Name | Parcel/Lot | Extent | GN Division | Institution | Status (බි-13 or Podu) | Status Date | Owner | NIC'
              )}
            </p>

            <textarea
              rows={5}
              value={rawPaste}
              onChange={(e) => setRawPaste(e.target.value)}
              placeholder={`4-3/11/2014/FH/05\tකැ.සි පාසල් මාර්ගය පුළුල් කිරීම\tLot 1\t0A-0R-14.5P\tNupe\tRDA\t4 දැන්වීම් කට්ටලය, ප්‍රදර්ශන වාර්තාව ඉඩම් අමාත්‍යාංශයට යැව්වා\t12/08/2026\tK.A. Sunil\t781234567V`}
              className="w-full rounded-xl border border-violet-200 bg-white/95 p-3 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/90 dark:text-white"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleParseMessyText}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {pickLang(lang, 'දත්ත පරීක්ෂා කර Code / Parcel සකසන්න', 'தரவைச் சுத்திகரி', 'Clean & Normalize Codes')}
              </button>

              {draftRows.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadNormalizedExcel}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-950 dark:text-amber-200"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    {pickLang(lang, 'පිරිසිදු .xlsx බාගන්න', 'சுத்தமான .xlsx', 'Download Clean .xlsx')}
                  </button>
                  <button
                    type="button"
                    disabled={!canMutate || busy}
                    onClick={() => void handleCommit(gasReady)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    {gasReady
                      ? pickLang(lang, 'පද්ධතියට + Google Sheet වෙත එක් කරන්න', 'கணினி + Google Sheet இல் சேர்', 'Commit to App & Google Sheet')
                      : pickLang(lang, 'පද්ධතියට එක් කරන්න', 'கணினியில் சேர்', 'Commit Clean Data to Workspace')}
                  </button>
                </div>
              )}
            </div>
          </div>

          {draftRows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-violet-200/80 bg-white/75 dark:border-violet-700/60 dark:bg-violet-950/60">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-violet-200/70 bg-violet-100/60 text-violet-900 dark:border-violet-800 dark:bg-violet-950/90 dark:text-amber-200">
                    <th className="px-3 py-2 font-semibold">Project Code</th>
                    <th className="px-3 py-2 font-semibold">Parcel Number</th>
                    <th className="px-3 py-2 font-semibold">Project / GN</th>
                    <th className="px-3 py-2 font-semibold">Podu / බි-13 Sub-Status</th>
                    <th className="px-3 py-2 font-semibold">Status Date</th>
                    <th className="px-3 py-2 font-semibold">SLA Due</th>
                    <th className="px-3 py-2 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                  {draftRows.map((row, idx) => (
                    <tr key={row.rowKey}>
                      <td className="px-3 py-2">
                        <input
                          value={row.projectCode}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftRows((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, projectCode: val } : item))
                            );
                          }}
                          className="w-36 rounded-lg border border-violet-200 bg-white px-2 py-1 font-mono text-[11px] font-bold text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-amber-200"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          value={row.parcelNumber}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftRows((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, parcelNumber: val } : item))
                            );
                          }}
                          className="w-40 rounded-lg border border-violet-200 bg-white px-2 py-1 font-mono text-[11px] font-semibold text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                        />
                        {row.warning && (
                          <p className="mt-0.5 flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-300">
                            <AlertCircle className="h-3 w-3" /> {row.warning}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <p className="max-w-[200px] truncate font-semibold text-violet-950 dark:text-white">{row.projectName}</p>
                        <p className="text-[11px] text-violet-700 dark:text-violet-300">
                          {row.gnDivision} · {row.landExtent}
                        </p>
                      </td>
                      <td className="px-3 py-2">
                        <div className="mb-1 flex items-center gap-2 text-[10px] font-bold">
                          <span className="rounded bg-violet-700 px-1.5 py-0.5 text-white">
                            පොදු {row.poduStatus}
                          </span>
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-900 dark:text-amber-200">
                            {row.periodLabel} ({row.allowedDays}d)
                          </span>
                        </div>
                        <select
                          value={row.subStatusId}
                          onChange={(e) => {
                            const nextDef = BI13_SUB_STATUSES.find((s) => s.id === e.target.value);
                            if (!nextDef) return;
                            setDraftRows((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      subStatusId: nextDef.id,
                                      subStatusText: nextDef.subStatusSi,
                                      poduStatus: nextDef.poduStatus,
                                      stageCode: nextDef.stageCode,
                                      allowedDays: nextDef.allowedDays,
                                      periodLabel: nextDef.periodLabelSi,
                                      dueDate: computeSlaDueDate(item.statusDate, nextDef.allowedDays),
                                    }
                                  : item
                              )
                            );
                          }}
                          className="w-56 rounded-lg border border-violet-200 bg-white px-2 py-1 text-[11px] text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                        >
                          {BI13_SUB_STATUSES.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              [{opt.poduStatus}] {opt.subStatusSi}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="date"
                          value={row.statusDate}
                          onChange={(e) => {
                            const nextDate = e.target.value;
                            setDraftRows((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      statusDate: nextDate,
                                      dueDate: computeSlaDueDate(nextDate, item.allowedDays),
                                    }
                                  : item
                              )
                            );
                          }}
                          className="rounded-lg border border-violet-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] font-bold text-rose-700 tabular-nums dark:text-amber-300">
                        {row.dueDate}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setDraftRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-lg p-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                          title="Remove row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
