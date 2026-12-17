import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  buildPolygonFromCentroid,
  createBlankOfficeSettings,
  createDefaultMataraOfficeSettings,
  deriveParcelWorkflowAlerts,
  extractTotalExtentFromRemarks,
  extractWhtFromNotes,
  mergeTotalExtentIntoRemarks,
  mergeWhtIntoNotes,
  normalizeStageFromSheetStatus,
  parseLatLngFromLocation,
  resolveOfficeSettings,
  resolveParcelPoduStatus,
  resolveSubStatusDef,
  type AuditLogEntry,
  type CitizenSubmission,
  type CitizenSubmissionAttachment,
  type CitizenSubmissionCategory,
  type CitizenSubmissionStatus,
  type IssuedDocumentRecord,
  type LandAcquisitionDataset,
  type LandCompensation,
  type LandInterest,
  type LandParcel,
  type LandPayment,
  type LandPerson,
  type LandProject,
  type OfficeLetterheadMode,
  type OfficeSettings,
  type ParcelGisMeta,
  type PaymentVerificationRecord,
  type ProjectGazetteFile,
  type SheetUser,
  type StatusWorkflowAlert,
} from '../types/landAcquisition';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
];

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}

// Strict in-memory token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initGoogleWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleWorkspace(): Promise<{ user: User; accessToken: string }> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google access token was not granted. Please allow Sheets & Drive permissions.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedWorkspaceToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleWorkspace(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : trimmed;
}

export interface DriveQuotaInfo {
  limitBytes: number;
  usageBytes: number;
  remainingBytes: number;
  remainingGb: number;
  usedGb: number;
  totalGb: number;
  isUnlimited: boolean;
  isLowSpaceWarning: boolean; // True when remaining <= 5 GB
}

const FIVE_GB_BYTES = 5 * 1024 * 1024 * 1024;

export async function fetchDriveQuota(accessToken: string): Promise<DriveQuotaInfo> {
  const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=storageQuota', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Unable to inspect Google Drive quota (${res.status}): ${errText}`);
  }
  const json = (await res.json()) as {
    storageQuota?: { limit?: string; usage?: string };
  };
  const limitBytes = Number(json.storageQuota?.limit || 0);
  const usageBytes = Number(json.storageQuota?.usage || 0);
  const isUnlimited = limitBytes === 0;
  const remainingBytes = isUnlimited ? Number.MAX_SAFE_INTEGER : Math.max(0, limitBytes - usageBytes);
  const gbDiv = 1024 * 1024 * 1024;
  return {
    limitBytes,
    usageBytes,
    remainingBytes,
    remainingGb: isUnlimited ? 999 : Number((remainingBytes / gbDiv).toFixed(2)),
    usedGb: Number((usageBytes / gbDiv).toFixed(2)),
    totalGb: isUnlimited ? 0 : Number((limitBytes / gbDiv).toFixed(2)),
    isUnlimited,
    isLowSpaceWarning: !isUnlimited && remainingBytes <= FIVE_GB_BYTES,
  };
}

export interface DriveFolderBundle {
  rootFolderId: string;
  surveyPlansFolderId: string;
  photosFolderId: string;
  backupsFolderId: string;
  gazettesFolderId: string;
}

async function findOrCreateFolder(accessToken: string, name: string, parentId?: string): Promise<string> {
  const qParts = [
    `name='${name.replace(/'/g, "\\'")}'`,
    `mimeType='application/vnd.google-apps.folder'`,
    `trashed=false`,
  ];
  if (parentId) {
    qParts.push(`'${parentId}' in parents`);
  }
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qParts.join(' and '))}&fields=files(id,name)`;
  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (searchRes.ok) {
    const searchJson = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
    if (searchJson.files && searchJson.files.length > 0) {
      return searchJson.files[0].id;
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Failed to create Google Drive folder "${name}" (${createRes.status})`);
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function ensureDriveFolderStructure(
  accessToken: string,
  rootFolderName = 'Matara_LA_System'
): Promise<DriveFolderBundle> {
  const cleanRootName = rootFolderName.trim() || 'Matara_LA_System';
  const rootFolderId = await findOrCreateFolder(accessToken, cleanRootName);
  const [surveyPlansFolderId, photosFolderId, backupsFolderId, gazettesFolderId] = await Promise.all([
    findOrCreateFolder(accessToken, 'Survey_Plans', rootFolderId),
    findOrCreateFolder(accessToken, 'Parcel_Before_After_Photos', rootFolderId),
    findOrCreateFolder(accessToken, 'Monthly_Backups', rootFolderId),
    findOrCreateFolder(accessToken, 'Project_Gazettes', rootFolderId),
  ]);
  return { rootFolderId, surveyPlansFolderId, photosFolderId, backupsFolderId, gazettesFolderId };
}

export async function uploadFileToDriveFolder(
  accessToken: string,
  folderId: string,
  fileName: string,
  mimeType: string,
  blob: Blob
): Promise<{ id: string; name: string; webViewLink: string }> {
  const metadata = {
    name: fileName,
    parents: [folderId],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, fileName);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Google Drive upload failed (${res.status}): ${msg}`);
  }
  const data = (await res.json()) as { id: string; name: string; webViewLink?: string };
  return {
    id: data.id,
    name: data.name,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
  };
}

function normalizeTabKey(name: string): string {
  return name.trim().toLowerCase().replace(/[-\s]+/g, '_');
}

function normalizeHeaderKey(name: string): string {
  return name.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function normalizeRefKey(val: unknown): string {
  return String(val ?? '')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/^[/\\-]+|[/\\-]+$/g, '');
}

function extractLotToken(val: unknown): string {
  const norm = normalizeRefKey(val);
  if (!norm) return '';
  const tail = norm.includes('/') ? norm.split('/').pop() || norm : norm;
  const cleaned = tail.replace(/^lot[-_]?/, '').replace(/^l[-_]?/, '');
  return cleaned || tail;
}

type SheetRowObject = Record<string, string | number | undefined> & { __sheetRow?: number };

function rowsToObjects(values: string[][] | undefined): SheetRowObject[] {
  if (!values || values.length < 2) return [];
  const rawHeaders = values[0].map((h) => String(h).replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ').trim());
  const out: SheetRowObject[] = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    if (!row || row.every((cell) => !String(cell || '').replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim())) continue;
    const obj: SheetRowObject = { __sheetRow: r + 1 };
    for (let c = 0; c < rawHeaders.length; c++) {
      const key = rawHeaders[c];
      if (!key) continue;
      const val = row[c] !== undefined ? String(row[c]) : '';
      obj[key] = val;
      const norm = normalizeHeaderKey(key);
      if (norm && obj[norm] === undefined) {
        obj[norm] = val;
      }
    }
    out.push(obj);
  }
  return out;
}

function getTabRows(
  byTabNormalized: Record<string, SheetRowObject[]>,
  candidates: string[]
): SheetRowObject[] {
  for (const cand of candidates) {
    const norm = normalizeTabKey(cand);
    if (byTabNormalized[norm] && byTabNormalized[norm].length > 0) {
      return byTabNormalized[norm];
    }
  }
  return [];
}

function getStr(r: Record<string, unknown>, keys: string[], fallback = ''): string {
  for (const k of keys) {
    const direct = r[k];
    if (direct !== undefined && direct !== null) {
      const cleaned = String(direct).replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ').trim();
      if (cleaned !== '') return cleaned;
    }
    const norm = normalizeHeaderKey(k);
    const normVal = r[norm];
    if (normVal !== undefined && normVal !== null) {
      const cleaned = String(normVal).replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ').trim();
      if (cleaned !== '') return cleaned;
    }
  }
  return fallback;
}

function getNum(r: Record<string, unknown>, keys: string[], fallback = 0): number {
  const s = getStr(r, keys, '');
  if (!s) return fallback;
  const cleaned = s.replace(/,/g, '').replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function mapNormalizedDataset(
  byTabNormalized: Record<string, SheetRowObject[]>,
  fallbackBase: LandAcquisitionDataset,
  options?: { cleanReplace?: boolean }
): LandAcquisitionDataset {
  const baseData: LandAcquisitionDataset = options?.cleanReplace
    ? {
        Land_projects: [],
        land_parcel: [],
        Land_person: [],
        land_compensation: [],
        land_interest: [],
        land_payments: [],
        Users: fallbackBase.Users,
        notifications: [],
        status_workflow_alerts: [],
        land_status_history: [],
        land_parcel_person_stages: [],
        land_interest_status_history: [],
        Parcels_persons_deadlines: [],
        audit_log: [],
        payment_verifications: fallbackBase.payment_verifications || [],
        parcel_gis_media: {},
        citizen_submissions: fallbackBase.citizen_submissions || [],
        issued_documents: fallbackBase.issued_documents || [],
        custom_gn_divisions: fallbackBase.custom_gn_divisions || [],
        custom_statuses: fallbackBase.custom_statuses || [],
        office_settings: fallbackBase.office_settings || createDefaultMataraOfficeSettings(),
      }
    : fallbackBase;

  const next: LandAcquisitionDataset = {
    ...baseData,
    parcel_gis_media: { ...baseData.parcel_gis_media },
    citizen_submissions: [...(baseData.citizen_submissions || [])],
    issued_documents: [...(baseData.issued_documents || [])],
    custom_gn_divisions: [...(baseData.custom_gn_divisions || [])],
    custom_statuses: [...(baseData.custom_statuses || [])],
    office_settings: baseData.office_settings
      ? { ...baseData.office_settings }
      : createDefaultMataraOfficeSettings(),
  };

  const prevProjectsByCode = new Map<string, LandProject>();
  for (const prevP of fallbackBase.Land_projects) {
    prevProjectsByCode.set(prevP.project_code.trim().toLowerCase(), prevP);
    prevProjectsByCode.set(prevP.id.trim().toLowerCase(), prevP);
  }
  const prevParcelsById = new Map<string, LandParcel>();
  for (const prevPcl of fallbackBase.land_parcel) {
    prevParcelsById.set(prevPcl.id.trim().toLowerCase(), prevPcl);
    if (prevPcl.parcel_id) prevParcelsById.set(prevPcl.parcel_id.trim().toLowerCase(), prevPcl);
  }

  const projectRows = getTabRows(byTabNormalized, ['land-projects', 'land_projects', 'Land_projects', 'land_project']);
  if (projectRows.length) {
    const seenProjectIds = new Set<string>();
    next.Land_projects = projectRows.map((r, idx): LandProject => {
      const code = getStr(r, ['project_code', 'projectcode', 'prj_code', 'id'], `MTR-${idx + 1}`);
      let pid = getStr(r, ['id', 'project_id', 'project_code', 'projectcode'], code);
      if (seenProjectIds.has(pid.toLowerCase())) {
        pid = `${pid}#r${typeof r.__sheetRow === 'number' ? r.__sheetRow : idx + 2}`;
      }
      seenProjectIds.add(pid.toLowerCase());
      const prevProj = prevProjectsByCode.get(code.toLowerCase()) || prevProjectsByCode.get(pid.toLowerCase());
      const rawRemarks = getStr(r, ['remarks']);
      const parsedRemarks = extractTotalExtentFromRemarks(rawRemarks);
      const explicitExtent = getStr(r, ['total_land_extent', 'land_extent', 'extent', 'total_extent', 'area']);
      const sheetGazettes: ProjectGazetteFile[] = parsedRemarks.gazetteDriveUrls.map((g, gIdx) => {
        const localMatch = (prevProj?.gazette_files || []).find(
          (lf) => (g.url && g.url !== 'LOCAL_FILE' && lf.url === g.url) || lf.name === g.name
        );
        return {
          id: localMatch?.id || `GAZ-SH-${idx}-${gIdx}`,
          name: g.name,
          url: g.url === 'LOCAL_FILE' ? (localMatch?.url || '') : g.url,
          previewDataUrl: localMatch?.previewDataUrl,
          gazette_type: g.gazette_type || localMatch?.gazette_type,
          gazette_no: g.gazette_no || localMatch?.gazette_no,
          gazette_date: g.gazette_date || localMatch?.gazette_date,
          is_amended: g.is_amended ?? localMatch?.is_amended,
          amendment_note: g.amendment_note || localMatch?.amendment_note,
          amended_at: g.amended_at || localMatch?.amended_at,
          amended_by: g.amended_by || localMatch?.amended_by,
          archivedToZipAt: g.archivedToZipAt,
          archiveZipName: g.archiveZipName,
          uploadedAt: localMatch?.uploadedAt || getStr(r, ['created_at']) || new Date().toISOString().slice(0, 10),
          uploadedBy: g.archivedToZipAt ? 'ZIP Backup' : (localMatch?.uploadedBy || 'Google Drive'),
        };
      });
      const mergedGazettes = [...sheetGazettes];
      for (const localGf of prevProj?.gazette_files || []) {
        if (!mergedGazettes.some((g) => (g.url && g.url === localGf.url) || g.name === localGf.name)) {
          mergedGazettes.push(localGf);
        }
      }
      const rawRecordRoomFlag = getStr(r, ['is_archived_to_record_room']).toLowerCase();
      const recordRoomNo = getStr(r, ['record_room_no']) || prevProj?.record_room_no || '';
      const recordRoomDate = getStr(r, ['record_room_archived_date']) || prevProj?.record_room_archived_date || '';
      return {
        id: pid,
        project_code: code,
        project_name: getStr(r, ['project_name'], 'Untitled Project'),
        project_type: getStr(r, ['project_type'], 'B1'),
        location: getStr(r, ['location'], 'Matara'),
        village_name: getStr(r, ['village_name']) || prevProj?.village_name || '',
        start_date: getStr(r, ['start_date']),
        status: (getStr(r, ['status'], 'In Progress') as LandProject['status']),
        created_at: getStr(r, ['created_at']),
        project_description: getStr(r, ['project_description']),
        divisional_secretariat: getStr(r, ['divisional_secretariat'], 'Matara'),
        gn_division: getStr(r, ['gn_division', 'Gn Division']),
        gazette_number: getStr(r, ['gazette_number']),
        remarks: parsedRemarks.cleanRemarks,
        total_land_extent: explicitExtent || parsedRemarks.totalExtent || prevProj?.total_land_extent || '',
        gazette_files: mergedGazettes,
        assigned_officer: getStr(r, ['assigned_officer']) || prevProj?.assigned_officer || '',
        requesting_institution: getStr(r, ['requesting_institution']),
        funding_institution: getStr(r, ['funding_institution']) || prevProj?.funding_institution || '',
        ministry_reference_number: getStr(r, ['ministry_reference_number']),
        applicant_institution_ref: getStr(r, ['applicant_institution_ref']),
        acquisition_ref: getStr(r, ['acquisition_ref']),
        is_archived_to_record_room:
          rawRecordRoomFlag === 'true' || rawRecordRoomFlag === '1' || Boolean(recordRoomNo) || Boolean(prevProj?.is_archived_to_record_room),
        record_room_no: recordRoomNo,
        record_room_archived_date: recordRoomDate,
        sheet_row: typeof r.__sheetRow === 'number' ? r.__sheetRow : idx + 2,
        data_entry_completed:
          getStr(r, ['status']) === 'Completed' ||
          Boolean(getStr(r, ['gazette_number']) && getStr(r, ['acquisition_ref'])),
      };
    });
  }

  const projectByCode = new Map<string, LandProject>();
  const sortedProjectsForPrefix = [...next.Land_projects].sort(
    (a, b) => normalizeRefKey(b.project_code).length - normalizeRefKey(a.project_code).length
  );
  for (const pr of next.Land_projects) {
    const codeKey = normalizeRefKey(pr.project_code);
    const idKey = normalizeRefKey(pr.id);
    if (codeKey) projectByCode.set(codeKey, pr);
    if (idKey) projectByCode.set(idKey, pr);
  }

  const findProjectForRow = (pCode: string, pidRef: string, parcelCandidates: string[] = []): LandProject | undefined => {
    const cNorm = normalizeRefKey(pCode);
    const iNorm = normalizeRefKey(pidRef);
    if (cNorm && projectByCode.has(cNorm)) return projectByCode.get(cNorm);
    if (iNorm && projectByCode.has(iNorm)) return projectByCode.get(iNorm);
    for (const cand of parcelCandidates) {
      const candNorm = normalizeRefKey(cand);
      if (!candNorm) continue;
      for (const pr of sortedProjectsForPrefix) {
        const prCodeNorm = normalizeRefKey(pr.project_code);
        if (prCodeNorm && (candNorm === prCodeNorm || candNorm.startsWith(`${prCodeNorm}/`) || candNorm.startsWith(`${prCodeNorm}-`))) {
          return pr;
        }
      }
    }
    const cCompact = cNorm.replace(/[/-_]+/g, '');
    if (cCompact) {
      for (const pr of sortedProjectsForPrefix) {
        if (normalizeRefKey(pr.project_code).replace(/[/-_]+/g, '') === cCompact) {
          return pr;
        }
      }
    }
    return undefined;
  };

  const parcelRows = getTabRows(byTabNormalized, ['land_parcel', 'land-parcel', 'land_parcels', 'land-parcels']);
  if (parcelRows.length) {
    const seenParcelIds = new Set<string>();
    next.land_parcel = parcelRows.map((r, idx): LandParcel => {
      const sheetRowNum = typeof r.__sheetRow === 'number' ? r.__sheetRow : idx + 2;
      const pCode = getStr(r, ['project_code', 'projectcode', 'prj_code', 'project_no', 'project']);
      const pidRef = getStr(r, ['project_id', 'projectid']);
      const rawParcelIdCol = getStr(r, ['parcel_id', 'parcelid', 'landparcel_id', 'land_parcel_id']);
      const rawParcelNumCol = getStr(r, ['parcel_number', 'parcel_no', 'parcelno', 'parcel']);
      const rawLotNoCol = getStr(r, ['lotNo', 'lot_no', 'lotno', 'lot_number', 'lot']);
      const acqRef = getStr(r, ['acquisition_reference']);

      const matchedProject = findProjectForRow(pCode, pidRef, [rawParcelIdCol, rawParcelNumCol, acqRef]);
      const parcelId = rawParcelIdCol || getStr(r, ['id']) || rawParcelNumCol || (matchedProject ? `${matchedProject.project_code}/L-${sheetRowNum}` : `PCL-${sheetRowNum}`);
      const prevParcel = prevParcelsById.get(parcelId.toLowerCase());

      let uniqueId = getStr(r, ['id', 'parcel_id', 'parcelid'], parcelId);
      if (seenParcelIds.has(normalizeRefKey(uniqueId))) {
        uniqueId = `${uniqueId}#r${sheetRowNum}`;
      }
      seenParcelIds.add(normalizeRefKey(uniqueId));

      const rawStatus = getStr(r, ['current_status'], '03_SECTION_2');
      const rawSubStatus = getStr(r, ['sub_status']);
      const normalizedStage = normalizeStageFromSheetStatus(rawSubStatus || rawStatus);
      const subDef = resolveSubStatusDef(
        rawSubStatus || rawStatus,
        normalizedStage,
        next.custom_statuses || []
      );
      const explicitPodu = getStr(r, ['podu_status']);

      const parseDocAtt = (rawJson: string, fallback?: LandParcel['state_registration_form']) => {
        if (!rawJson) return fallback;
        try {
          const parsed = JSON.parse(rawJson);
          if (parsed && typeof parsed === 'object' && parsed.name) {
            return {
              ...parsed,
              previewDataUrl: parsed.previewDataUrl || (fallback && fallback.name === parsed.name ? fallback.previewDataUrl : ''),
            };
          }
        } catch {
          // ignore malformed json
        }
        return fallback;
      };
      const rawHasCourt = getStr(r, ['has_court_case']).toLowerCase();
      const rawCourtClosed = getStr(r, ['court_case_closed']).toLowerCase();
      const rawHandover = getStr(r, ['state_land_handed_over']).toLowerCase();
      const courtNo = getStr(r, ['court_case_no']) || prevParcel?.court_case_no || '';
      const filingMethodRaw = getStr(r, ['court_case_filing_method']) || prevParcel?.court_case_filing_method || '';
      const filingMethod =
        filingMethodRaw === 'sec_33' || filingMethodRaw === 'sec_10_1_b_ag' || filingMethodRaw === 'other'
          ? filingMethodRaw
          : '';

      return {
        id: uniqueId,
        parcel_id: parcelId,
        parcel_number: rawParcelNumCol || rawParcelIdCol || parcelId,
        project_id: matchedProject?.id || pidRef || pCode,
        project_code: pCode || matchedProject?.project_code || '',
        lotNo: rawLotNoCol,
        land_name: getStr(r, ['land_name']) || prevParcel?.land_name || '',
        block: getStr(r, ['block']),
        surveyPlan: getStr(r, ['surveyPlan', 'survey_plan']),
        village: getStr(r, ['village']),
        GnDivision: getStr(r, ['Gn Division', 'GnDivision', 'gn_division']),
        land_extent: getStr(r, ['land_extent', 'land-extent', 'extent', 'area']),
        location: getStr(r, ['location']),
        acquisition_reference: acqRef,
        current_status: normalizedStage,
        status_date: getStr(r, ['status_date', 'status-date']),
        status_pause_reason: getStr(r, ['status_pause_reason']) || prevParcel?.status_pause_reason || '',
        has_court_case: rawHasCourt === 'true' || rawHasCourt === '1' || Boolean(courtNo) || Boolean(prevParcel?.has_court_case),
        court_case_no: courtNo,
        court_case_filing_method: filingMethod,
        court_case_filing_other: getStr(r, ['court_case_filing_other']) || prevParcel?.court_case_filing_other || '',
        court_case_status: getStr(r, ['court_case_status']) || prevParcel?.court_case_status || '',
        court_case_closed: rawCourtClosed ? (rawCourtClosed === 'true' || rawCourtClosed === '1') : Boolean(prevParcel?.court_case_closed),
        court_case_closed_date: getStr(r, ['court_case_closed_date']) || prevParcel?.court_case_closed_date || '',
        court_case_reopened_date: getStr(r, ['court_case_reopened_date']) || prevParcel?.court_case_reopened_date || '',
        state_registration_form: parseDocAtt(getStr(r, ['state_registration_form_json']), prevParcel?.state_registration_form),
        sec44_institution_letter: parseDocAtt(getStr(r, ['sec44_institution_letter_json']), prevParcel?.sec44_institution_letter),
        state_land_handed_over: rawHandover === 'true' || rawHandover === '1' || Boolean(prevParcel?.state_land_handed_over),
        state_land_handover_subject: getStr(r, ['state_land_handover_subject']) || prevParcel?.state_land_handover_subject || '',
        state_land_handover_date: getStr(r, ['state_land_handover_date']) || prevParcel?.state_land_handover_date || '',
        created_at: getStr(r, ['created_at']),
        gazette_reference_no: getStr(r, ['gazette_reference_no']),
        preliminary_plan_no: getStr(r, ['preliminary_plan_no']),
        provisions_received_date:
          getStr(r, ['provisions_received_date']) || prevParcel?.provisions_received_date || '',
        ds_deposited_date:
          getStr(r, ['ds_deposited_date']) || prevParcel?.ds_deposited_date || '',
        receipt_number:
          getStr(r, ['receipt_number']) || prevParcel?.receipt_number || '',
        boundary_north:
          getStr(r, ['boundary_north', 'north_boundary', 'north', 'උතුර']) || prevParcel?.boundary_north || '',
        boundary_east:
          getStr(r, ['boundary_east', 'east_boundary', 'east', 'නැගෙනහිර']) || prevParcel?.boundary_east || '',
        boundary_south:
          getStr(r, ['boundary_south', 'south_boundary', 'south', 'දකුණ']) || prevParcel?.boundary_south || '',
        boundary_west:
          getStr(r, ['boundary_west', 'west_boundary', 'west', 'බටහිර']) || prevParcel?.boundary_west || '',
        sub_status: rawSubStatus || (rawStatus !== normalizedStage ? rawStatus : subDef?.subStatusSi || ''),
        podu_status:
          explicitPodu ||
          resolveParcelPoduStatus(
            {
              podu_status: explicitPodu,
              sub_status: rawSubStatus || rawStatus,
              current_status: normalizedStage,
            },
            next.custom_statuses || []
          ),
        allowed_days: getNum(r, ['allowed_days'], subDef?.allowedDays || 14),
        period_label: getStr(r, ['period_label'], subDef?.periodLabelSi || 'සති 02'),
        sheet_raw_status: rawStatus,
        sheet_row: sheetRowNum,
      };
    });
  }

  const parcelLookup = new Map<string, LandParcel>();
  const parcelLookupByProject = new Map<string, LandParcel>();
  for (const pcl of next.land_parcel) {
    const pProjNorm = normalizeRefKey(pcl.project_code || pcl.project_id);
    const tailParts: string[] = [];
    for (const ref of [pcl.parcel_id, pcl.parcel_number]) {
      if (ref && ref.includes('/')) {
        const seg = ref.split('/').pop()?.trim();
        if (seg) tailParts.push(seg);
      }
    }
    for (const rawKey of [pcl.id, pcl.parcel_id, pcl.parcel_number]) {
      const k = normalizeRefKey(rawKey);
      if (!k) continue;
      if (!parcelLookup.has(k)) parcelLookup.set(k, pcl);
      if (pProjNorm && !parcelLookupByProject.has(`${pProjNorm}::${k}`)) {
        parcelLookupByProject.set(`${pProjNorm}::${k}`, pcl);
      }
    }
    if (pProjNorm) {
      for (const scopedKey of [pcl.lotNo, ...tailParts]) {
        const sk = normalizeRefKey(scopedKey);
        if (sk && !parcelLookupByProject.has(`${pProjNorm}::${sk}`)) {
          parcelLookupByProject.set(`${pProjNorm}::${sk}`, pcl);
        }
      }
      for (const tokSrc of [pcl.lotNo, pcl.parcel_id, pcl.parcel_number, ...tailParts]) {
        const tok = extractLotToken(tokSrc);
        if (tok && !parcelLookupByProject.has(`${pProjNorm}::lot::${tok}`)) {
          parcelLookupByProject.set(`${pProjNorm}::lot::${tok}`, pcl);
        }
      }
    }
  }

  const resolveParcelForChildRow = (rawProjRef: string, rawParcelRef: string, rawLotRef = ''): LandParcel | undefined => {
    const projNorm = normalizeRefKey(rawProjRef) || normalizeRefKey(findProjectForRow(rawProjRef, '', [rawParcelRef])?.project_code);
    const candKeys = [rawParcelRef, rawLotRef].map(normalizeRefKey).filter(Boolean);
    if (projNorm) {
      for (const ck of candKeys) {
        const scoped = parcelLookupByProject.get(`${projNorm}::${ck}`);
        if (scoped) return scoped;
      }
      for (const rawCand of [rawParcelRef, rawLotRef]) {
        const tok = extractLotToken(rawCand);
        if (tok) {
          const byTok = parcelLookupByProject.get(`${projNorm}::lot::${tok}`);
          if (byTok) return byTok;
        }
      }
    }
    for (const ck of candKeys) {
      const globalMatch = parcelLookup.get(ck);
      if (globalMatch) return globalMatch;
    }
    return undefined;
  };

  const personRows = getTabRows(byTabNormalized, ['land_person', 'Land_person', 'land-person', 'land_persons', 'land-persons']);
  if (personRows.length) {
    const seenPersonIds = new Set<string>();
    next.Land_person = personRows.map((r, idx): LandPerson => {
      const sheetRowNum = typeof r.__sheetRow === 'number' ? r.__sheetRow : idx + 2;
      const personalId = getStr(
        r,
        ['personal_id', 'personalid', 'person_id', 'personid', 'id', 'claimant_id', 'owner_id'],
        `PER-${sheetRowNum}`
      );
      let uniquePerId = getStr(r, ['id', 'personal_id', 'personalid', 'person_id', 'personid'], personalId);
      if (seenPersonIds.has(normalizeRefKey(uniquePerId))) {
        uniquePerId = `${uniquePerId}#r${sheetRowNum}`;
      }
      seenPersonIds.add(normalizeRefKey(uniquePerId));

      const rawProjCode = getStr(r, ['project_code', 'projectcode', 'prj_code', 'project_id']);
      const rawParcelRef = getStr(r, [
        'parcel_id',
        'parcelid',
        'landparcel_id',
        'land_parcel_id',
        'parcel_number',
        'parcel_no',
        'parcelno',
        'parcel',
      ]);
      const rawLotRef = getStr(r, ['lotNo', 'lot_no', 'lotno', 'lot_number', 'lot']);
      const matchedParcel = resolveParcelForChildRow(rawProjCode, rawParcelRef, rawLotRef);

      return {
        id: uniquePerId,
        personal_id: personalId,
        person_id: getStr(r, ['person_id', 'personid', 'personal_id', 'personalid'], personalId),
        project_code: rawProjCode || matchedParcel?.project_code || '',
        project_name: getStr(r, ['project_name']),
        parcel_id: matchedParcel?.id || rawParcelRef || rawLotRef,
        person_name: getStr(r, ['person_name', 'personname', 'name', 'claimant_name', 'owner_name', 'full_name']),
        nic_number: getStr(r, ['nic_number', 'nic', 'nic_no', 'national_id']),
        address: getStr(r, ['address', 'person_address', 'residential_address']),
        contact_number: getStr(r, ['contact_number', 'phone', 'phone_number', 'mobile', 'telephone']),
        current_status: getStr(r, ['current_status']),
        status_date: getStr(r, ['status_date', 'status-date']),
        created_at: getStr(r, ['created_at']),
        ownership_type: getStr(r, ['ownership_type'], 'Sole Owner'),
        ownership_share: getStr(r, ['ownership_share'], '100%'),
        sheet_row: sheetRowNum,
      };
    });
  }

  const personLookup = new Map<string, LandPerson>();
  for (const per of next.Land_person) {
    const idNorm = normalizeRefKey(per.id);
    const perIdNorm = normalizeRefKey(per.personal_id);
    const pIdNorm = normalizeRefKey(per.person_id);
    if (idNorm) personLookup.set(idNorm, per);
    if (perIdNorm) personLookup.set(perIdNorm, per);
    if (pIdNorm) personLookup.set(pIdNorm, per);
  }

  const compRows = getTabRows(byTabNormalized, ['land_compensation', 'land-compensation']);
  if (compRows.length) {
    next.land_compensation = compRows.map((r, idx): LandCompensation => {
      const sheetRowNum = typeof r.__sheetRow === 'number' ? r.__sheetRow : idx + 2;
      const rawProjCode = getStr(r, ['project_code', 'projectcode', 'project_id']);
      const rawParcelRef = getStr(r, ['parcel_id', 'parcelid', 'parcel_number', 'parcel_no']);
      const matchedParcel = resolveParcelForChildRow(rawProjCode, rawParcelRef);
      const rawPersonRef = getStr(r, ['person_id', 'personal_id', 'personid', 'personalid']);
      const matchedPerson = rawPersonRef ? personLookup.get(normalizeRefKey(rawPersonRef)) : undefined;
      return {
        id: getStr(r, ['id'], `CMP-${sheetRowNum}`),
        project_code: rawProjCode || matchedParcel?.project_code || '',
        project_name: getStr(r, ['project_name']),
        parcel_id: matchedParcel?.id || rawParcelRef,
        personal_id: getStr(r, ['personal_id', 'person_id']),
        person_id: matchedPerson?.id || rawPersonRef,
        compensation_amount: getNum(r, ['compensation_amount'], 0),
        current_status: getStr(r, ['current_status'], 'අදාළ ආයතනයෙන් වන්දි මුදල සපයා ගත්තා'),
        status_date: getStr(r, ['status_date', 'status-date']),
        voucher_number: getStr(r, ['voucher_number']),
        payment_date: getStr(r, ['payment_date']),
        notes: getStr(r, ['notes']),
        created_at: getStr(r, ['created_at']),
        valuation_date: getStr(r, ['valuation_date']),
        land_value: getNum(r, ['land_value'], 0),
        building_value: getNum(r, ['building_value'], 0),
        crop_value: getNum(r, ['crop_value'], 0),
        other_approved: getNum(r, ['other_approved'], 0),
        statutory_compensation: getNum(r, ['statutory_compensation'], 0),
        regulation_2008_allowance: getNum(r, ['regulation_2008_allowance'], 0),
        development_value: getNum(r, ['development_value'], 0),
        rent_act_amount: getNum(r, ['rent_act_amount'], 0),
        leasehold_right: getNum(r, ['leasehold_right'], 0),
        unclaimed_nominal_value: getNum(r, ['unclaimed_nominal_value'], 0),
        complete_compensation: getNum(r, ['complete_compensation'], 0),
        sheet_row: sheetRowNum,
      };
    });
  }

  const interestRows = getTabRows(byTabNormalized, ['land-interest', 'land_interest']);
  if (interestRows.length) {
    next.land_interest = interestRows.map((r, idx): LandInterest => {
      const sheetRowNum = typeof r.__sheetRow === 'number' ? r.__sheetRow : idx + 2;
      const rawProjCode = getStr(r, ['project_code', 'projectcode', 'project_id']);
      const rawParcelRef = getStr(r, ['parcel_id', 'parcelid', 'parcel_number', 'parcel_no']);
      const matchedParcel = resolveParcelForChildRow(rawProjCode, rawParcelRef);
      const rawPersonRef = getStr(r, ['person_id', 'personal_id', 'personid', 'personalid']);
      const matchedPerson = rawPersonRef ? personLookup.get(normalizeRefKey(rawPersonRef)) : undefined;
      const compAmt = getNum(r, ['compensation_amount'], 0);
      const intrAmt = getNum(r, ['interest_amount'], compAmt);
      const rawNotes = getStr(r, ['notes']);
      const parsedWht = extractWhtFromNotes(rawNotes);
      const whtRate = getNum(r, ['withholding_tax_rate'], parsedWht.rate);
      const whtAmount = getNum(
        r,
        ['withholding_tax_amount'],
        parsedWht.taxAmount || Math.round(intrAmt * (whtRate / 100))
      );
      const netInterest = getNum(
        r,
        ['net_interest_amount'],
        parsedWht.netAmount !== null ? parsedWht.netAmount : Math.max(0, intrAmt - whtAmount)
      );
      return {
        id: getStr(r, ['id'], `INT-${sheetRowNum}`),
        project_code: rawProjCode || matchedParcel?.project_code || '',
        project_name: getStr(r, ['project_name']),
        parcel_id: matchedParcel?.id || rawParcelRef,
        personal_id: getStr(r, ['personal_id', 'person_id']),
        person_id: matchedPerson?.id || rawPersonRef,
        compensation_amount: compAmt,
        interest_period_from: getStr(r, ['interest_period_from', 'valuation_date']),
        interest_period_to: getStr(r, ['interest_period_to', 'status_date']),
        interest_rate: getNum(r, ['interest_rate'], 7),
        interest_amount: intrAmt,
        withholding_tax_rate: whtRate,
        withholding_tax_amount: whtAmount,
        net_interest_amount: netInterest,
        current_status: getStr(r, ['current_status'], 'පොලී ගණනය කළා'),
        status_date: getStr(r, ['status_date', 'status-date']),
        voucher_number: getStr(r, ['voucher_number']),
        payment_date: getStr(r, ['payment_date']),
        notes: rawNotes,
        created_at: getStr(r, ['created_at']),
        valuation_date: getStr(r, ['valuation_date']),
        land_value: getNum(r, ['land_value'], 0),
        building_value: getNum(r, ['building_value'], 0),
        crop_value: getNum(r, ['crop_value'], 0),
        other_approved: getNum(r, ['other_approved'], 0),
        sheet_row: sheetRowNum,
      };
    });
  }

  const paymentRows = getTabRows(byTabNormalized, ['land_payments', 'land-payments']);
  if (paymentRows.length) {
    next.land_payments = paymentRows.map((r, idx): LandPayment => ({
      id: getStr(r, ['id'], `PAY-${idx + 1}`),
      payment_reference: getStr(r, ['payment_reference']),
      parcel_id: getStr(r, ['parcel_id']),
      person_id: getStr(r, ['person_id', 'personal_id']),
      payment_type: (getStr(r, ['payment_type'], 'Compensation') as LandPayment['payment_type']),
      payment_date: getStr(r, ['payment_date']),
      amount: getNum(r, ['amount'], 0),
      payment_method: (getStr(r, ['payment_method'], 'Bank Transfer') as LandPayment['payment_method']),
      bank_reference: getStr(r, ['bank_reference']),
      receipt_number: getStr(r, ['receipt_number']),
      voucher_number: getStr(r, ['voucher_number']),
      entered_by: getStr(r, ['entered_by']),
      status: (getStr(r, ['status'], 'Completed') as LandPayment['status']),
      notes: getStr(r, ['notes']),
      created_at: getStr(r, ['created_at']),
    }));
  }

  const alertRows = getTabRows(byTabNormalized, ['status_workflow_alerts']);
  if (alertRows.length) {
    next.status_workflow_alerts = alertRows.map((r, idx): StatusWorkflowAlert => ({
      id: getStr(r, ['id'], `ALR-${idx + 1}`),
      workflow_code: getStr(r, ['workflow_code']),
      project_id: getStr(r, ['project_id']),
      parcel_id: getStr(r, ['parcel_id']),
      person_id: getStr(r, ['person_id']),
      compensation_id: getStr(r, ['compensation_id']),
      interest_id: getStr(r, ['interest_id']),
      latest_status: (getStr(r, ['latest_status'], '03_SECTION_2') as StatusWorkflowAlert['latest_status']),
      next_status: (getStr(r, ['next_status'], '05_SECTION_4') as StatusWorkflowAlert['next_status']),
      allowed_days: getNum(r, ['allowed_days'], 14),
      entered_date: getStr(r, ['entered_date']),
      due_date: getStr(r, ['due_date']),
      is_completed: getStr(r, ['is_completed']).toLowerCase() === 'true',
      completed_by: getStr(r, ['completed_by']),
      completed_at: getStr(r, ['completed_at']),
      created_at: getStr(r, ['created_at']),
      updated_at: getStr(r, ['updated_at']),
      sub_status: getStr(r, ['sub_status']),
      podu_status: getStr(r, ['podu_status']),
      period_label: getStr(r, ['period_label']),
      status_note: getStr(r, ['status_note']),
    }));
  }

  const userRows = getTabRows(byTabNormalized, ['Users', 'users']);
  if (userRows.length) {
    const parsedUsers: SheetUser[] = userRows.map((r, idx): SheetUser => ({
      id: getStr(r, ['id', 'user_id', 'nic_number', 'username'], `USR-${idx + 1}`),
      username: getStr(r, ['username', 'nic_number', 'id']),
      password_hash: '',
      full_name: getStr(r, ['full_name', 'name', 'username']),
      role: (getStr(r, ['role'], 'subject_officer') as SheetUser['role']),
      nic_number: getStr(r, ['nic_number']),
      is_active: getStr(r, ['is_active'], 'true').toLowerCase() !== 'false',
      ds_approved: getStr(r, ['ds_approved'], 'true').toLowerCase() !== 'false',
      approval_ref: getStr(r, ['approval_ref']),
      linked_parcel_ids: getStr(r, ['linked_parcel_ids'])
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      created_at: getStr(r, ['created_at']),
      updated_at: getStr(r, ['updated_at']),
    }));
    const mergedUsers = [...parsedUsers];
    for (const prevU of fallbackBase.Users || []) {
      if (
        !mergedUsers.some(
          (u) =>
            (u.id && u.id === prevU.id) ||
            (u.username && u.username.toLowerCase() === (prevU.username || '').toLowerCase())
        )
      ) {
        mergedUsers.push(prevU);
      }
    }
    next.Users = mergedUsers;
  }

  const auditRows = getTabRows(byTabNormalized, ['audit_logs', 'audit_log', 'audit-logs', 'audit-log']);
  if (auditRows.length) {
    const sheetAudits: AuditLogEntry[] = auditRows.map((r, idx): AuditLogEntry => {
      const uid = getStr(r, ['user_id', 'nic_number', 'officer_id']);
      const matchedUser = uid
        ? next.Users.find(
            (u) =>
              u.id.toLowerCase() === uid.toLowerCase() ||
              u.username.toLowerCase() === uid.toLowerCase() ||
              (u.nic_number || '').toLowerCase() === uid.toLowerCase()
          )
        : undefined;
      const uname = getStr(r, ['username', 'user_name', 'officer_name']) || matchedUser?.full_name || uid || 'Officer';
      const pCode = getStr(r, ['project_code', 'project_id']);
      const pclId = getStr(r, ['parcel_id', 'landparcel_id', 'land_parcel_id']);
      const perId = getStr(r, ['person_id', 'personal_id']);
      const recId = getStr(r, ['record_id']) || perId || pclId || pCode || `AUD-ROW-${idx + 1}`;
      return {
        id: getStr(r, ['id'], `AUD-SH-${idx + 1}`),
        user_id: uid || uname,
        username: uname,
        action: getStr(r, ['action'], 'UPDATE'),
        module: getStr(r, ['module', 'table', 'tab'], 'general'),
        record_id: recId,
        project_code: pCode || undefined,
        parcel_id: pclId || undefined,
        person_id: perId || undefined,
        previous_value: getStr(r, ['previous_value', 'old_value']),
        new_value: getStr(r, ['new_value', 'summary', 'details']),
        created_at: getStr(r, ['created_at', 'timestamp', 'date']) || new Date().toISOString(),
      };
    });
    // Preserve any unsaved local entries from today not already in sheetAudits
    const seenIds = new Set(sheetAudits.map((a) => a.id));
    const combined = [...sheetAudits];
    for (const localA of fallbackBase.audit_log || []) {
      if (!seenIds.has(localA.id)) {
        combined.push(localA);
      }
    }
    combined.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    next.audit_log = combined;
  } else {
    next.audit_log = [...(fallbackBase.audit_log || [])];
  }

  const verificationRows = getTabRows(byTabNormalized, ['payment_verifications', 'payment-verifications']);
  if (verificationRows.length) {
    const sheetVerifications: PaymentVerificationRecord[] = verificationRows.map((r, idx) => ({
      id: getStr(r, ['id'], `VER-SH-${idx + 1}`),
      nic_number: getStr(r, ['nic_number']),
      person_id: getStr(r, ['person_id', 'personal_id']),
      person_name: getStr(r, ['person_name']),
      project_code: getStr(r, ['project_code']),
      parcel_id: getStr(r, ['parcel_id']),
      total_compensation: getNum(r, ['total_compensation'], 0),
      total_interest: getNum(r, ['total_interest'], 0),
      total_paid: getNum(r, ['total_paid'], 0),
      balance_due: getNum(r, ['balance_due'], 0),
      verification_status: (getStr(r, ['verification_status'], 'Verified') as PaymentVerificationRecord['verification_status']),
      verification_note: getStr(r, ['verification_note', 'notes']),
      verified_by: getStr(r, ['verified_by']),
      verified_at: getStr(r, ['verified_at', 'created_at']),
      record_stage: getStr(r, ['record_stage']) === 'officer_note' ? 'officer_note' : getStr(r, ['record_stage']) === 'ds_verified' ? 'ds_verified' : undefined,
      verification_method: ((): PaymentVerificationRecord['verification_method'] => {
        const m = getStr(r, ['verification_method']);
        return m === 'digital' || m === 'physical' ? m : '';
      })(),
      physical_ref: getStr(r, ['physical_ref']),
      digital_signature_hash: getStr(r, ['digital_signature_hash']),
      prepared_by: getStr(r, ['prepared_by']),
      prepared_by_role: getStr(r, ['prepared_by_role']),
      verified_by_role: getStr(r, ['verified_by_role']),
    }));
    const seenV = new Set(sheetVerifications.map((v) => v.id));
    const mergedV = [...sheetVerifications];
    for (const lv of fallbackBase.payment_verifications || []) {
      if (!seenV.has(lv.id)) mergedV.push(lv);
    }
    next.payment_verifications = mergedV;
  }

  const gisRows = getTabRows(byTabNormalized, ['parcel_gis_media']);
  if (gisRows.length) {
    for (const row of gisRows) {
      const pid = getStr(row, ['parcel_id', 'id']);
      if (!pid) continue;
      try {
        const parsed = JSON.parse(getStr(row, ['json_payload'], '{}')) as ParcelGisMeta;
        const matchedParcel =
          parcelLookup.get(pid.trim().toLowerCase()) ||
          parcelLookup.get(pid.trim().replace(/\s+/g, '').toLowerCase());
        const targetKey = matchedParcel?.id || parsed.parcel_id || pid;
        if (parsed && (parsed.centroid || parsed.polygon?.length || parsed.media?.length)) {
          next.parcel_gis_media[targetKey] = {
            ...parsed,
            parcel_id: targetKey,
            media: Array.isArray(parsed.media) ? parsed.media : [],
            polygon: Array.isArray(parsed.polygon) ? parsed.polygon : [],
          };
        }
      } catch {
        // Ignore malformed optional extension row
      }
    }
  }

  const subRows = getTabRows(byTabNormalized, ['citizen_submissions', 'citizen-submissions']);
  if (subRows.length) {
    const parsedSubs: CitizenSubmission[] = subRows.map((r, idx): CitizenSubmission => {
      let attachments: CitizenSubmissionAttachment[] = [];
      try {
        const rawAtt = getStr(r, ['attachments_json', 'attachments'], '[]');
        const arr = JSON.parse(rawAtt);
        if (Array.isArray(arr)) attachments = arr as CitizenSubmissionAttachment[];
      } catch {
        attachments = [];
      }
      const rawCat = getStr(r, ['category'], 'request') as CitizenSubmissionCategory;
      const validCat: CitizenSubmissionCategory = ['idea', 'suggestion', 'objection', 'complaint', 'request'].includes(rawCat)
        ? rawCat
        : 'request';
      const rawSt = getStr(r, ['status'], 'submitted') as CitizenSubmissionStatus;
      const validSt: CitizenSubmissionStatus = [
        'submitted',
        'officer_reviewed',
        'forwarded_to_ds',
        'ds_action_taken',
        'closed',
      ].includes(rawSt)
        ? rawSt
        : 'submitted';
      return {
        id: getStr(r, ['id'], `SUB-SH-${idx + 1}`),
        category: validCat,
        source: getStr(r, ['source'], 'public') === 'landowner' ? 'landowner' : 'public',
        submitter_name: getStr(r, ['submitter_name']),
        submitter_nic: getStr(r, ['submitter_nic']),
        submitter_phone: getStr(r, ['submitter_phone']),
        submitter_email: getStr(r, ['submitter_email']),
        submitter_address: getStr(r, ['submitter_address']),
        project_code: getStr(r, ['project_code']),
        project_name: getStr(r, ['project_name']),
        parcel_id: getStr(r, ['parcel_id']),
        parcel_number: getStr(r, ['parcel_number']),
        subject: getStr(r, ['subject']),
        description: getStr(r, ['description']),
        attachments,
        status: validSt,
        officer_action_note: getStr(r, ['officer_action_note']),
        officer_name: getStr(r, ['officer_name']),
        officer_acted_at: getStr(r, ['officer_acted_at']),
        forwarded_to_ds_at: getStr(r, ['forwarded_to_ds_at']),
        ds_decision_note: getStr(r, ['ds_decision_note']),
        ds_action_steps: getStr(r, ['ds_action_steps']),
        ds_officer_name: getStr(r, ['ds_officer_name']),
        ds_acted_at: getStr(r, ['ds_acted_at']),
        email_sent_at: getStr(r, ['email_sent_at']),
        email_sent_to: getStr(r, ['email_sent_to']),
        letter_printed_at: getStr(r, ['letter_printed_at']),
        created_at: getStr(r, ['created_at']) || new Date().toISOString(),
        updated_at: getStr(r, ['updated_at']) || new Date().toISOString(),
        sheet_row: typeof r.__sheetRow === 'number' ? r.__sheetRow : idx + 2,
      };
    });
    const seenSub = new Set(parsedSubs.map((s) => s.id));
    const mergedSubs = [...parsedSubs];
    for (const ls of fallbackBase.citizen_submissions || []) {
      if (!seenSub.has(ls.id)) mergedSubs.push(ls);
    }
    mergedSubs.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    next.citizen_submissions = mergedSubs;
  }

  const docRows = getTabRows(byTabNormalized, ['issued_documents', 'issued-documents']);
  if (docRows.length) {
    const parsedDocs: IssuedDocumentRecord[] = docRows.map((r, idx): IssuedDocumentRecord => ({
      id: getStr(r, ['id'], `DOC-SH-${idx + 1}`),
      doc_kind: getStr(r, ['doc_kind'], 'letter') === 'notice' ? 'notice' : 'letter',
      notice_section_code: getStr(r, ['notice_section_code']),
      notice_section_label: getStr(r, ['notice_section_label']),
      project_id: getStr(r, ['project_id']),
      project_code: getStr(r, ['project_code']),
      project_name: getStr(r, ['project_name']),
      parcel_id: getStr(r, ['parcel_id']),
      parcel_number: getStr(r, ['parcel_number']),
      preliminary_plan_no: getStr(r, ['preliminary_plan_no']),
      person_id: getStr(r, ['person_id']),
      person_name: getStr(r, ['person_name']),
      person_nic: getStr(r, ['person_nic']),
      my_no: getStr(r, ['my_no']),
      your_no: getStr(r, ['your_no']),
      letter_date: getStr(r, ['letter_date']),
      recipient_name: getStr(r, ['recipient_name']),
      recipient_address: getStr(r, ['recipient_address']),
      subject: getStr(r, ['subject']),
      body_content: getStr(r, ['body_content']),
      signatory_title: getStr(r, ['signatory_title']),
      copies_note: getStr(r, ['copies_note']),
      created_by: getStr(r, ['created_by']),
      created_at: getStr(r, ['created_at']) || new Date().toISOString(),
      updated_at: getStr(r, ['updated_at']) || new Date().toISOString(),
      signature_status: ((): IssuedDocumentRecord['signature_status'] => {
        const st = getStr(r, ['signature_status']);
        if (st === 'pending_ds_sign' || st === 'digitally_signed') return st;
        return 'none';
      })(),
      signature_target_role: ((): IssuedDocumentRecord['signature_target_role'] => {
        const tr = getStr(r, ['signature_target_role']);
        if (tr === 'divisional_secretary' || tr === 'assistant_divisional_secretary' || tr === 'either_ds_ads') return tr;
        return '';
      })(),
      forwarded_for_sign_by: getStr(r, ['forwarded_for_sign_by']),
      forwarded_for_sign_at: getStr(r, ['forwarded_for_sign_at']),
      signed_by: getStr(r, ['signed_by']),
      signed_role: getStr(r, ['signed_role']),
      signed_at: getStr(r, ['signed_at']),
      digital_signature_hash: getStr(r, ['digital_signature_hash']),
      digital_signature_note: getStr(r, ['digital_signature_note']),
      revision_status: ((): IssuedDocumentRecord['revision_status'] => {
        const rs = getStr(r, ['revision_status']);
        if (rs === 'cancelled' || rs === 'amended' || rs === 'active') return rs;
        return 'active';
      })(),
      revision_no: getNum(r, ['revision_no'], 1),
      supersedes_doc_id: getStr(r, ['supersedes_doc_id']),
      superseded_by_doc_id: getStr(r, ['superseded_by_doc_id']),
      cancellation_reason: getStr(r, ['cancellation_reason']),
      cancelled_at: getStr(r, ['cancelled_at']),
      cancelled_by: getStr(r, ['cancelled_by']),
      sheet_row: typeof r.__sheetRow === 'number' ? r.__sheetRow : idx + 2,
    }));
    const seenDoc = new Set(parsedDocs.map((d) => d.id));
    const mergedDocs = [...parsedDocs];
    for (const ld of fallbackBase.issued_documents || []) {
      if (!seenDoc.has(ld.id)) mergedDocs.push(ld);
    }
    mergedDocs.sort((a, b) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')));
    next.issued_documents = mergedDocs;
  }

  const officeSettingsRows = getTabRows(byTabNormalized, ['office_settings', 'office-settings']);
  if (officeSettingsRows.length > 0) {
    const r = officeSettingsRows[0];
    let parsedGns: string[] = [];
    try {
      const rawGn = getStr(r, ['gn_divisions_json', 'gn_divisions'], '[]');
      const arr = JSON.parse(rawGn);
      if (Array.isArray(arr)) {
        parsedGns = arr.map((x) => String(x || '').trim()).filter(Boolean);
      }
    } catch {
      parsedGns = [];
    }
    const rawMode = getStr(r, ['letterhead_mode'], 'custom_text_emblem');
    const letterheadMode: OfficeLetterheadMode =
      rawMode === 'default_matara' || rawMode === 'custom_image' || rawMode === 'custom_text_emblem'
        ? rawMode
        : 'custom_text_emblem';
    const rawConfigured = getStr(r, ['is_configured'], 'true').toLowerCase();
    const fallbackDef = createDefaultMataraOfficeSettings();
    next.office_settings = {
      id: getStr(r, ['id'], 'default'),
      is_configured: rawConfigured !== 'false' && rawConfigured !== '0',
      office_name_si: getStr(r, ['office_name_si'], fallbackDef.office_name_si),
      office_name_ta: getStr(r, ['office_name_ta'], fallbackDef.office_name_ta),
      office_name_en: getStr(r, ['office_name_en'], fallbackDef.office_name_en),
      brand_title_si: getStr(r, ['brand_title_si']),
      brand_title_ta: getStr(r, ['brand_title_ta']),
      brand_title_en: getStr(r, ['brand_title_en']),
      district_name: getStr(r, ['district_name']),
      ds_division_code: getStr(r, ['ds_division_code'], 'DS'),
      office_address: getStr(r, ['office_address']),
      phone: getStr(r, ['phone']),
      fax: getStr(r, ['fax']),
      email: getStr(r, ['email']),
      website: getStr(r, ['website']),
      signatory_default_title: getStr(r, ['signatory_default_title']),
      drive_root_folder_name: getStr(r, ['drive_root_folder_name'], 'DS_LA_System'),
      map_center_lat: getNum(r, ['map_center_lat'], fallbackDef.map_center_lat),
      map_center_lng: getNum(r, ['map_center_lng'], fallbackDef.map_center_lng),
      gn_divisions: parsedGns,
      letterhead_mode: letterheadMode,
      letterhead_top_data_url: getStr(r, ['letterhead_top_data_url']),
      letterhead_footer_data_url: getStr(r, ['letterhead_footer_data_url']),
      updated_at: getStr(r, ['updated_at']),
      updated_by: getStr(r, ['updated_by']),
      sheet_row: typeof r.__sheetRow === 'number' ? r.__sheetRow : 2,
    };
  } else if (options?.cleanReplace && projectRows.length === 0 && parcelRows.length === 0) {
    // Brand-new empty Google Sheet detected: trigger First-Time Office Setup Wizard for System Admin
    next.office_settings = createBlankOfficeSettings();
  }

  const effectiveOffice = resolveOfficeSettings(next);

  // Ensure GIS coordinates resolve from real KML, GPS `location` column, or fallback office center grid
  next.land_parcel.forEach((pcl, idx) => {
    const existing = next.parcel_gis_media[pcl.id];
    const gpsCoords = parseLatLngFromLocation(pcl.location);

    if (existing?.boundaries) {
      if (!pcl.boundary_north && existing.boundaries.north) pcl.boundary_north = existing.boundaries.north;
      if (!pcl.boundary_east && existing.boundaries.east) pcl.boundary_east = existing.boundaries.east;
      if (!pcl.boundary_south && existing.boundaries.south) pcl.boundary_south = existing.boundaries.south;
      if (!pcl.boundary_west && existing.boundaries.west) pcl.boundary_west = existing.boundaries.west;
    }

    if (gpsCoords && (!existing?.kmlSourceName || existing.kmlSourceName === 'GPS (location)')) {
      next.parcel_gis_media[pcl.id] = {
        parcel_id: pcl.id,
        centroid: gpsCoords,
        polygon: buildPolygonFromCentroid(gpsCoords),
        areaSqMeters: existing?.areaSqMeters,
        kmlSourceName: 'GPS (location)',
        boundaries: existing?.boundaries,
        media: existing?.media || [],
      };
    } else if (!existing) {
      const offset = (idx % 8) * 0.0007;
      const baseLat = effectiveOffice.map_center_lat;
      const baseLng = effectiveOffice.map_center_lng;
      next.parcel_gis_media[pcl.id] = {
        parcel_id: pcl.id,
        centroid: { lat: baseLat + offset, lng: baseLng + offset },
        polygon: [
          { lat: baseLat - 0.0004 + offset, lng: baseLng - 0.0004 + offset },
          { lat: baseLat - 0.0004 + offset, lng: baseLng + 0.0004 + offset },
          { lat: baseLat + 0.0004 + offset, lng: baseLng + 0.0004 + offset },
          { lat: baseLat + 0.0004 + offset, lng: baseLng - 0.0004 + offset },
        ],
        media: [],
      };
    }
  });

  // Automatically generate Form බි-13 timeline alerts from active parcels when no separate alerts tab exists
  next.status_workflow_alerts = deriveParcelWorkflowAlerts(next);

  // Collect custom GN divisions & custom statuses seen in sheet + office settings
  const gnSet = new Set([
    ...(next.custom_gn_divisions || []),
    ...(next.office_settings?.gn_divisions || []),
  ]);
  for (const pr of next.Land_projects) {
    if (pr.gn_division?.trim()) gnSet.add(pr.gn_division.trim());
  }
  for (const pcl of next.land_parcel) {
    if (pcl.GnDivision?.trim()) gnSet.add(pcl.GnDivision.trim());
  }
  next.custom_gn_divisions = Array.from(gnSet).sort();

  return next;
}

/**
 * Non-destructive read from an existing Google Spreadsheet matching the user's exact tabs & headers.
 * Never alters existing IDs, columns, or existing row values.
 */
export async function loadDatasetFromGoogleSheet(
  accessToken: string,
  rawSpreadsheetIdOrUrl: string,
  fallbackBase: LandAcquisitionDataset,
  options?: { cleanReplace?: boolean }
): Promise<{ dataset: LandAcquisitionDataset; title: string; sheetTabs: string[] }> {
  const spreadsheetId = extractSpreadsheetId(rawSpreadsheetIdOrUrl);
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,sheets.properties(sheetId,title)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!metaRes.ok) {
    const msg = await metaRes.text();
    throw new Error(`Could not open Google Sheet (${metaRes.status}): ${msg}`);
  }
  const meta = (await metaRes.json()) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const sheetTabs = (meta.sheets || []).map((s) => s.properties?.title || '').filter(Boolean);
  if (sheetTabs.length === 0) {
    throw new Error('No tabs found in this Google Spreadsheet.');
  }

  const rangesQuery = sheetTabs.map((t) => `ranges=${encodeURIComponent(`'${t}'!A1:ZZ50000`)}`).join('&');
  const valRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${rangesQuery}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!valRes.ok) {
    throw new Error(`Failed reading sheet values (${valRes.status})`);
  }
  const valJson = (await valRes.json()) as {
    valueRanges?: Array<{ range?: string; values?: string[][] }>;
  };

  const byTabNormalized: Record<string, SheetRowObject[]> = {};
  sheetTabs.forEach((tabName, idx) => {
    const vr = valJson.valueRanges?.[idx];
    byTabNormalized[normalizeTabKey(tabName)] = rowsToObjects(vr?.values);
  });

  const next = mapNormalizedDataset(byTabNormalized, fallbackBase, options);

  return {
    dataset: next,
    title: meta.properties?.title || 'Connected Google Sheet',
    sheetTabs,
  };
}

function colLetter(indexZeroBased: number): string {
  let col = '';
  let n = indexZeroBased + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

/**
 * Direct Google Sheets OAuth CRUD: Appends, Updates, or Deletes a row in the user's connected sheet
 * while preserving all existing header names (e.g. `land-projects`, `land-interest`, `Gn Division`).
 */
export async function mutateRecordInGoogleSheet(
  accessToken: string,
  rawSpreadsheetIdOrUrl: string,
  action: 'appendRecord' | 'updateRecord' | 'deleteRecord',
  tabCandidates: string[],
  rowObject: Record<string, unknown>,
  matchCriteria?: { sheetRow?: number; matchFields?: Array<{ key: string; value: string }> }
): Promise<{ ok: boolean; tabName?: string; updatedRow?: number }> {
  const spreadsheetId = extractSpreadsheetId(rawSpreadsheetIdOrUrl);
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties(sheetId,title)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!metaRes.ok) {
    throw new Error(`Failed reading spreadsheet metadata (${metaRes.status})`);
  }
  const meta = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  const sheets = meta.sheets || [];
  const normalizedTargets = tabCandidates.map(normalizeTabKey);
  const targetSheet = sheets.find((s) =>
    normalizedTargets.includes(normalizeTabKey(s.properties?.title || ''))
  );
  let tabName = targetSheet?.properties?.title || '';
  let sheetId = targetSheet?.properties?.sheetId ?? 0;

  if (!tabName) {
    if (
      normalizedTargets.includes('parcel_gis_media') &&
      (action === 'appendRecord' || action === 'updateRecord')
    ) {
      const addRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [{ addSheet: { properties: { title: 'parcel_gis_media' } } }],
          }),
        }
      );
      if (!addRes.ok) {
        throw new Error(`Failed creating "parcel_gis_media" tab (${addRes.status}): ${await addRes.text()}`);
      }
      const addJson = (await addRes.json()) as {
        replies?: Array<{ addSheet?: { properties?: { sheetId?: number; title?: string } } }>;
      };
      tabName = addJson.replies?.[0]?.addSheet?.properties?.title || 'parcel_gis_media';
      sheetId = addJson.replies?.[0]?.addSheet?.properties?.sheetId ?? 0;

      const headerRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A1:D1`)}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [['id', 'parcel_id', 'json_payload', 'updated_at']] }),
        }
      );
      if (!headerRes.ok) {
        throw new Error(`Failed writing headers for "${tabName}" (${headerRes.status})`);
      }
    } else if (
      normalizedTargets.includes('citizen_submissions') &&
      (action === 'appendRecord' || action === 'updateRecord')
    ) {
      const addRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [{ addSheet: { properties: { title: 'citizen_submissions' } } }],
          }),
        }
      );
      if (!addRes.ok) {
        throw new Error(`Failed creating "citizen_submissions" tab (${addRes.status}): ${await addRes.text()}`);
      }
      const addJson = (await addRes.json()) as {
        replies?: Array<{ addSheet?: { properties?: { sheetId?: number; title?: string } } }>;
      };
      tabName = addJson.replies?.[0]?.addSheet?.properties?.title || 'citizen_submissions';
      sheetId = addJson.replies?.[0]?.addSheet?.properties?.sheetId ?? 0;

      const subHeaders = [
        'id','category','source','submitter_name','submitter_nic','submitter_phone','submitter_email','submitter_address',
        'project_code','project_name','parcel_id','parcel_number','subject','description','attachments_json','status',
        'officer_action_note','officer_name','officer_acted_at','forwarded_to_ds_at','ds_decision_note','ds_action_steps',
        'ds_officer_name','ds_acted_at','email_sent_at','email_sent_to','letter_printed_at','created_at','updated_at'
      ];
      const endCol = colLetter(subHeaders.length - 1);
      const headerRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A1:${endCol}1`)}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [subHeaders] }),
        }
      );
      if (!headerRes.ok) {
        throw new Error(`Failed writing headers for "${tabName}" (${headerRes.status})`);
      }
    } else if (
      normalizedTargets.includes('issued_documents') &&
      (action === 'appendRecord' || action === 'updateRecord')
    ) {
      const addRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [{ addSheet: { properties: { title: 'issued_documents' } } }],
          }),
        }
      );
      if (!addRes.ok) {
        throw new Error(`Failed creating "issued_documents" tab (${addRes.status}): ${await addRes.text()}`);
      }
      const addJson = (await addRes.json()) as {
        replies?: Array<{ addSheet?: { properties?: { sheetId?: number; title?: string } } }>;
      };
      tabName = addJson.replies?.[0]?.addSheet?.properties?.title || 'issued_documents';
      sheetId = addJson.replies?.[0]?.addSheet?.properties?.sheetId ?? 0;

      const docHeaders = [
        'id','doc_kind','notice_section_code','notice_section_label','project_id','project_code','project_name',
        'parcel_id','parcel_number','preliminary_plan_no','person_id','person_name','person_nic','my_no','your_no',
        'letter_date','recipient_name','recipient_address','subject','body_content','signatory_title','copies_note','created_by',
        'created_at','updated_at','signature_status','signature_target_role','forwarded_for_sign_by',
        'forwarded_for_sign_at','signed_by','signed_role','signed_at','digital_signature_hash','digital_signature_note',
        'revision_status','revision_no','supersedes_doc_id','superseded_by_doc_id','cancellation_reason','cancelled_at','cancelled_by'
      ];
      const endCol = colLetter(docHeaders.length - 1);
      const headerRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A1:${endCol}1`)}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [docHeaders] }),
        }
      );
      if (!headerRes.ok) {
        throw new Error(`Failed writing headers for "${tabName}" (${headerRes.status})`);
      }
    } else {
      throw new Error(`Tab "${tabCandidates[0]}" was not found in the Google Sheet.`);
    }
  }

  const valRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A1:ZZ50000`)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!valRes.ok) {
    throw new Error(`Failed reading "${tabName}" values (${valRes.status})`);
  }
  const valJson = (await valRes.json()) as { values?: string[][] };
  const rows = valJson.values || [];
  const headers = rows[0] ? rows[0].map((h) => String(h).trim()) : [];
  if (headers.length === 0) {
    throw new Error(`Header row missing in "${tabName}".`);
  }

  const normalizedPayload: Record<string, unknown> = { ...rowObject };
  for (const [k, v] of Object.entries(rowObject)) {
    const nk = normalizeHeaderKey(k);
    if (normalizedPayload[nk] === undefined) normalizedPayload[nk] = v;
  }

  const buildRowValues = (existingRow: string[] = []): Array<string | number | boolean> =>
    headers.map((header, idx) => {
      if (normalizedPayload[header] !== undefined) {
        return normalizedPayload[header] as string | number | boolean;
      }
      const nh = normalizeHeaderKey(header);
      if (normalizedPayload[nh] !== undefined) {
        return normalizedPayload[nh] as string | number | boolean;
      }
      return existingRow[idx] !== undefined ? existingRow[idx] : '';
    });

  if (action === 'appendRecord') {
    const rowValues = buildRowValues();
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A1`)}:append?valueInputOption=USER_ENTERED`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [rowValues] }),
      }
    );
    if (!res.ok) {
      throw new Error(`Failed appending row to ${tabName} (${res.status}): ${await res.text()}`);
    }
    return { ok: true, tabName, updatedRow: rows.length + 1 };
  }

  // Locate target row (1-indexed sheet row)
  let foundRow1Based = -1;
  if (matchCriteria?.sheetRow && matchCriteria.sheetRow >= 2 && matchCriteria.sheetRow <= rows.length) {
    foundRow1Based = matchCriteria.sheetRow;
  }
  if (foundRow1Based === -1 && matchCriteria?.matchFields?.length) {
    for (let r = 1; r < rows.length; r++) {
      const rowArr = rows[r];
      const matchesAll = matchCriteria.matchFields.every((mf) => {
        const colIdx = headers.findIndex(
          (h) => normalizeHeaderKey(h) === normalizeHeaderKey(mf.key)
        );
        if (colIdx === -1) return false;
        return String(rowArr[colIdx] || '').trim() === String(mf.value || '').trim();
      });
      if (matchesAll) {
        foundRow1Based = r + 1;
        break;
      }
    }
  }

  if (foundRow1Based === -1) {
    if (action === 'updateRecord') {
      // Fallback: append if record wasn't in the sheet yet
      return mutateRecordInGoogleSheet(accessToken, rawSpreadsheetIdOrUrl, 'appendRecord', tabCandidates, rowObject);
    }
    return { ok: false, tabName };
  }

  if (action === 'updateRecord') {
    const existingRow = rows[foundRow1Based - 1] || [];
    const nextRow = buildRowValues(existingRow);
    const endCol = colLetter(headers.length - 1);
    const range = encodeURIComponent(`'${tabName}'!A${foundRow1Based}:${endCol}${foundRow1Based}`);
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [nextRow] }),
      }
    );
    if (!res.ok) {
      throw new Error(`Failed updating row ${foundRow1Based} in ${tabName} (${res.status}): ${await res.text()}`);
    }
    return { ok: true, tabName, updatedRow: foundRow1Based };
  }

  // Delete row cleanly
  const delRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: foundRow1Based - 1,
                endIndex: foundRow1Based,
              },
            },
          },
        ],
      }),
    }
  );
  if (!delRes.ok) {
    throw new Error(`Failed deleting row ${foundRow1Based} in ${tabName} (${delRes.status}): ${await delRes.text()}`);
  }
  return { ok: true, tabName, updatedRow: foundRow1Based };
}

export async function appendRowToGoogleSheet(
  accessToken: string,
  rawSpreadsheetIdOrUrl: string,
  tabName: string,
  rowValues: Array<string | number | boolean>
): Promise<void> {
  const spreadsheetId = extractSpreadsheetId(rawSpreadsheetIdOrUrl);
  const range = encodeURIComponent(`'${tabName}'!A1`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [rowValues] }),
    }
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Failed appending row to ${tabName} (${res.status}): ${txt}`);
  }
}

export function serializeProjectForSheet(proj: LandProject): Record<string, unknown> {
  return {
    id: proj.id,
    project_code: proj.project_code,
    project_name: proj.project_name,
    project_type: proj.project_type,
    location: proj.location,
    village_name: proj.village_name || '',
    start_date: proj.start_date,
    status: proj.status,
    created_at: proj.created_at,
    project_description: proj.project_description,
    divisional_secretariat: proj.divisional_secretariat,
    gn_division: proj.gn_division,
    gazette_number: proj.gazette_number,
    remarks: mergeTotalExtentIntoRemarks(proj.remarks, proj.total_land_extent || '', proj.gazette_files),
    total_land_extent: proj.total_land_extent || '',
    assigned_officer: proj.assigned_officer || '',
    requesting_institution: proj.requesting_institution,
    funding_institution: proj.funding_institution || '',
    ministry_reference_number: proj.ministry_reference_number,
    applicant_institution_ref: proj.applicant_institution_ref,
    acquisition_ref: proj.acquisition_ref,
    is_archived_to_record_room: proj.is_archived_to_record_room ? 'true' : 'false',
    record_room_no: proj.record_room_no || '',
    record_room_archived_date: proj.record_room_archived_date || '',
  };
}

function compactAttachmentForSheet(att?: LandParcel['state_registration_form']): string {
  if (!att) return '';
  const compact = {
    ...att,
    previewDataUrl: att.previewDataUrl && att.previewDataUrl.length > 500 ? '' : att.previewDataUrl,
  };
  return JSON.stringify(compact);
}

export function serializeParcelForSheet(pcl: LandParcel, project?: LandProject): Record<string, unknown> {
  return {
    id: pcl.id,
    parcel_id: pcl.parcel_id || pcl.id,
    parcel_number: pcl.parcel_number,
    project_id: pcl.project_id,
    project_code: pcl.project_code || project?.project_code || '',
    lotNo: pcl.lotNo,
    land_name: pcl.land_name || '',
    block: pcl.block,
    surveyPlan: pcl.surveyPlan,
    village: pcl.village,
    GnDivision: pcl.GnDivision,
    'Gn Division': pcl.GnDivision,
    land_extent: pcl.land_extent,
    location: pcl.location,
    acquisition_reference: pcl.acquisition_reference,
    current_status: pcl.sub_status || pcl.current_status,
    status_date: pcl.status_date,
    status_pause_reason: pcl.status_pause_reason || '',
    has_court_case: pcl.has_court_case ? 'true' : 'false',
    court_case_no: pcl.court_case_no || '',
    court_case_filing_method: pcl.court_case_filing_method || '',
    court_case_filing_other: pcl.court_case_filing_other || '',
    court_case_status: pcl.court_case_status || '',
    court_case_closed: pcl.court_case_closed ? 'true' : 'false',
    court_case_closed_date: pcl.court_case_closed_date || '',
    court_case_reopened_date: pcl.court_case_reopened_date || '',
    state_registration_form_json: compactAttachmentForSheet(pcl.state_registration_form),
    sec44_institution_letter_json: compactAttachmentForSheet(pcl.sec44_institution_letter),
    state_land_handed_over: pcl.state_land_handed_over ? 'true' : 'false',
    state_land_handover_subject: pcl.state_land_handover_subject || '',
    state_land_handover_date: pcl.state_land_handover_date || '',
    created_at: pcl.created_at,
    gazette_reference_no: pcl.gazette_reference_no,
    preliminary_plan_no: pcl.preliminary_plan_no,
    provisions_received_date: pcl.provisions_received_date || '',
    ds_deposited_date: pcl.ds_deposited_date || '',
    receipt_number: pcl.receipt_number || '',
    boundary_north: pcl.boundary_north || '',
    boundary_east: pcl.boundary_east || '',
    boundary_south: pcl.boundary_south || '',
    boundary_west: pcl.boundary_west || '',
    sub_status: pcl.sub_status || '',
    podu_status: pcl.podu_status || '',
    allowed_days: pcl.allowed_days || 14,
    period_label: pcl.period_label || '',
  };
}

export function serializePersonForSheet(
  per: LandPerson,
  parcel?: LandParcel,
  project?: LandProject
): Record<string, unknown> {
  return {
    id: per.id,
    project_code: per.project_code || parcel?.project_code || project?.project_code || '',
    project_name: per.project_name || project?.project_name || '',
    parcel_id: parcel?.parcel_id || per.parcel_id,
    personal_id: per.personal_id || per.id,
    person_id: per.person_id || per.personal_id || per.id,
    person_name: per.person_name,
    nic_number: per.nic_number,
    address: per.address,
    contact_number: per.contact_number,
    current_status: per.current_status,
    status_date: per.status_date,
    'status-date': per.status_date,
    created_at: per.created_at,
    ownership_type: per.ownership_type,
    ownership_share: per.ownership_share,
  };
}

export function serializeCompensationForSheet(
  cmp: LandCompensation,
  parcel?: LandParcel,
  project?: LandProject,
  person?: LandPerson
): Record<string, unknown> {
  return {
    id: cmp.id,
    project_code: cmp.project_code || parcel?.project_code || project?.project_code || '',
    project_name: cmp.project_name || project?.project_name || '',
    parcel_id: parcel?.parcel_id || cmp.parcel_id,
    personal_id: cmp.personal_id || person?.personal_id || cmp.person_id,
    person_id: person?.person_id || cmp.person_id,
    compensation_amount: cmp.compensation_amount,
    current_status: cmp.current_status,
    status_date: cmp.status_date,
    voucher_number: cmp.voucher_number,
    payment_date: cmp.payment_date,
    notes: cmp.notes,
    created_at: cmp.created_at,
    valuation_date: cmp.valuation_date,
    land_value: cmp.land_value,
    building_value: cmp.building_value,
    crop_value: cmp.crop_value,
    other_approved: cmp.other_approved,
    statutory_compensation: cmp.statutory_compensation || 0,
    regulation_2008_allowance: cmp.regulation_2008_allowance || 0,
    development_value: cmp.development_value || 0,
    rent_act_amount: cmp.rent_act_amount || 0,
    leasehold_right: cmp.leasehold_right || 0,
    unclaimed_nominal_value: cmp.unclaimed_nominal_value || 0,
    complete_compensation: cmp.complete_compensation || 0,
  };
}

export function serializeInterestForSheet(
  intr: LandInterest,
  parcel?: LandParcel,
  project?: LandProject,
  person?: LandPerson
): Record<string, unknown> {
  const gross = intr.interest_amount ?? intr.compensation_amount ?? 0;
  const whtRate = intr.withholding_tax_rate ?? 0;
  const whtTax = intr.withholding_tax_amount ?? Math.round(gross * (whtRate / 100));
  const netInt = intr.net_interest_amount ?? Math.max(0, gross - whtTax);
  return {
    id: intr.id,
    project_code: intr.project_code || parcel?.project_code || project?.project_code || '',
    project_name: intr.project_name || project?.project_name || '',
    parcel_id: parcel?.parcel_id || intr.parcel_id,
    personal_id: intr.personal_id || person?.personal_id || intr.person_id,
    person_id: person?.person_id || intr.person_id,
    compensation_amount: intr.compensation_amount ?? gross,
    interest_period_from: intr.interest_period_from,
    interest_period_to: intr.interest_period_to,
    interest_rate: intr.interest_rate,
    interest_amount: gross,
    withholding_tax_rate: whtRate,
    withholding_tax_amount: whtTax,
    net_interest_amount: netInt,
    current_status: intr.current_status,
    status_date: intr.status_date,
    voucher_number: intr.voucher_number,
    payment_date: intr.payment_date,
    notes: mergeWhtIntoNotes(intr.notes, whtRate, whtTax, netInt),
    created_at: intr.created_at,
    valuation_date: intr.valuation_date || intr.interest_period_from,
    land_value: intr.land_value ?? 0,
    building_value: intr.building_value ?? 0,
    crop_value: intr.crop_value ?? 0,
    other_approved: intr.other_approved ?? 0,
  };
}

export function serializeAuditLogForSheet(entry: AuditLogEntry): Record<string, unknown> {
  return {
    id: entry.id,
    user_id: entry.user_id,
    username: entry.username,
    action: entry.action,
    module: entry.module,
    record_id: entry.record_id,
    project_code: entry.project_code || '',
    parcel_id: entry.parcel_id || '',
    landparcel_id: entry.parcel_id || '',
    person_id: entry.person_id || '',
    previous_value: entry.previous_value,
    new_value: entry.new_value,
    created_at: entry.created_at,
  };
}

export function serializePaymentVerificationForSheet(v: PaymentVerificationRecord): Record<string, unknown> {
  return {
    id: v.id,
    nic_number: v.nic_number,
    person_id: v.person_id,
    person_name: v.person_name,
    project_code: v.project_code || '',
    parcel_id: v.parcel_id || '',
    total_compensation: v.total_compensation,
    total_interest: v.total_interest,
    total_paid: v.total_paid,
    balance_due: v.balance_due,
    verification_status: v.verification_status,
    verification_note: v.verification_note,
    verified_by: v.verified_by,
    verified_at: v.verified_at,
    record_stage: v.record_stage || '',
    verification_method: v.verification_method || '',
    physical_ref: v.physical_ref || '',
    digital_signature_hash: v.digital_signature_hash || '',
    prepared_by: v.prepared_by || '',
    prepared_by_role: v.prepared_by_role || '',
    verified_by_role: v.verified_by_role || '',
  };
}

export function serializeParcelGisForSheet(
  meta: ParcelGisMeta,
  parcel?: LandParcel
): Record<string, unknown> {
  const canonicalId = parcel?.parcel_id || parcel?.id || meta.parcel_id;
  const roundedCentroid = {
    lat: Number(meta.centroid.lat.toFixed(6)),
    lng: Number(meta.centroid.lng.toFixed(6)),
  };
  const rawPoly = meta.polygon || [];
  const step = rawPoly.length > 350 ? Math.ceil(rawPoly.length / 350) : 1;
  const compactPolygon = rawPoly
    .filter((_, idx) => idx % step === 0)
    .map((pt) => ({
      lat: Number(pt.lat.toFixed(6)),
      lng: Number(pt.lng.toFixed(6)),
    }));
  // Keep small compressed thumbnails (<= 11KB each) while keeping total json_payload safely under Google Sheets' 50,000-char cell limit
  const MAX_SINGLE_THUMB_LEN = 11500;
  const MAX_PAYLOAD_CHARS = 44000;
  let compactMedia = (meta.media || []).map((m) => ({
    ...m,
    previewDataUrl:
      m.previewDataUrl && m.previewDataUrl.length <= MAX_SINGLE_THUMB_LEN
        ? m.previewDataUrl
        : '',
  }));

  const boundaries = meta.boundaries || (parcel && (parcel.boundary_north || parcel.boundary_east || parcel.boundary_south || parcel.boundary_west)
    ? {
        north: parcel.boundary_north || '',
        east: parcel.boundary_east || '',
        south: parcel.boundary_south || '',
        west: parcel.boundary_west || '',
      }
    : undefined);

  const buildPayloadStr = (mediaArr: typeof compactMedia) => {
    const compactMeta: ParcelGisMeta = {
      parcel_id: canonicalId,
      centroid: roundedCentroid,
      polygon: compactPolygon,
      areaSqMeters: meta.areaSqMeters,
      kmlSourceName: meta.kmlSourceName,
      ...(boundaries ? { boundaries } : {}),
      media: mediaArr,
    };
    return JSON.stringify(compactMeta);
  };

  let payloadStr = buildPayloadStr(compactMedia);
  if (payloadStr.length > MAX_PAYLOAD_CHARS) {
    // Trim oldest thumbnails first until json_payload fits comfortably inside a Google Sheets cell
    for (let i = compactMedia.length - 1; i >= 0 && payloadStr.length > MAX_PAYLOAD_CHARS; i--) {
      if (compactMedia[i].previewDataUrl) {
        compactMedia = compactMedia.map((item, idx) =>
          idx === i ? { ...item, previewDataUrl: '' } : item
        );
        payloadStr = buildPayloadStr(compactMedia);
      }
    }
  }

  return {
    id: canonicalId,
    parcel_id: canonicalId,
    json_payload: payloadStr,
    updated_at: new Date().toISOString(),
  };
}

export function serializeCitizenSubmissionForSheet(sub: CitizenSubmission): Record<string, unknown> {
  const compactAttachments = (sub.attachments || []).map((a) => ({
    ...a,
    previewDataUrl: a.previewDataUrl && a.previewDataUrl.length > 500 ? '' : a.previewDataUrl,
  }));
  return {
    id: sub.id,
    category: sub.category,
    source: sub.source,
    submitter_name: sub.submitter_name,
    submitter_nic: sub.submitter_nic,
    submitter_phone: sub.submitter_phone,
    submitter_email: sub.submitter_email,
    submitter_address: sub.submitter_address || '',
    project_code: sub.project_code || '',
    project_name: sub.project_name || '',
    parcel_id: sub.parcel_id || '',
    parcel_number: sub.parcel_number || '',
    subject: sub.subject,
    description: sub.description,
    attachments_json: JSON.stringify(compactAttachments),
    status: sub.status,
    officer_action_note: sub.officer_action_note || '',
    officer_name: sub.officer_name || '',
    officer_acted_at: sub.officer_acted_at || '',
    forwarded_to_ds_at: sub.forwarded_to_ds_at || '',
    ds_decision_note: sub.ds_decision_note || '',
    ds_action_steps: sub.ds_action_steps || '',
    ds_officer_name: sub.ds_officer_name || '',
    ds_acted_at: sub.ds_acted_at || '',
    email_sent_at: sub.email_sent_at || '',
    email_sent_to: sub.email_sent_to || '',
    letter_printed_at: sub.letter_printed_at || '',
    created_at: sub.created_at,
    updated_at: sub.updated_at,
  };
}

export function serializeIssuedDocumentForSheet(doc: IssuedDocumentRecord): Record<string, unknown> {
  return {
    id: doc.id,
    doc_kind: doc.doc_kind,
    notice_section_code: doc.notice_section_code || '',
    notice_section_label: doc.notice_section_label || '',
    project_id: doc.project_id,
    project_code: doc.project_code,
    project_name: doc.project_name,
    parcel_id: doc.parcel_id,
    parcel_number: doc.parcel_number,
    preliminary_plan_no: doc.preliminary_plan_no,
    person_id: doc.person_id || '',
    person_name: doc.person_name || '',
    person_nic: doc.person_nic || '',
    my_no: doc.my_no,
    your_no: doc.your_no || '',
    letter_date: doc.letter_date,
    recipient_name: doc.recipient_name,
    recipient_address: doc.recipient_address,
    subject: doc.subject,
    body_content: doc.body_content,
    signatory_title: doc.signatory_title || '',
    copies_note: doc.copies_note || '',
    created_by: doc.created_by,
    created_at: doc.created_at,
    updated_at: doc.updated_at,
    signature_status: doc.signature_status || 'none',
    signature_target_role: doc.signature_target_role || '',
    forwarded_for_sign_by: doc.forwarded_for_sign_by || '',
    forwarded_for_sign_at: doc.forwarded_for_sign_at || '',
    signed_by: doc.signed_by || '',
    signed_role: doc.signed_role || '',
    signed_at: doc.signed_at || '',
    digital_signature_hash: doc.digital_signature_hash || '',
    digital_signature_note: doc.digital_signature_note || '',
    revision_status: doc.revision_status || 'active',
    revision_no: doc.revision_no || 1,
    supersedes_doc_id: doc.supersedes_doc_id || '',
    superseded_by_doc_id: doc.superseded_by_doc_id || '',
    cancellation_reason: doc.cancellation_reason || '',
    cancelled_at: doc.cancelled_at || '',
    cancelled_by: doc.cancelled_by || '',
  };
}

export function serializeOfficeSettingsForSheet(settings: OfficeSettings): Record<string, unknown> {
  return {
    id: settings.id || 'default',
    is_configured: settings.is_configured ? 'true' : 'false',
    office_name_si: settings.office_name_si || '',
    office_name_ta: settings.office_name_ta || '',
    office_name_en: settings.office_name_en || '',
    brand_title_si: settings.brand_title_si || '',
    brand_title_ta: settings.brand_title_ta || '',
    brand_title_en: settings.brand_title_en || '',
    district_name: settings.district_name || '',
    ds_division_code: settings.ds_division_code || '',
    office_address: settings.office_address || '',
    phone: settings.phone || '',
    fax: settings.fax || '',
    email: settings.email || '',
    website: settings.website || '',
    signatory_default_title: settings.signatory_default_title || '',
    drive_root_folder_name: settings.drive_root_folder_name || 'DS_LA_System',
    map_center_lat: settings.map_center_lat || 7.8731,
    map_center_lng: settings.map_center_lng || 80.7718,
    gn_divisions_json: JSON.stringify(settings.gn_divisions || []),
    letterhead_mode: settings.letterhead_mode || 'custom_text_emblem',
    letterhead_top_data_url:
      settings.letterhead_top_data_url && settings.letterhead_top_data_url.length <= 45000
        ? settings.letterhead_top_data_url
        : '',
    letterhead_footer_data_url:
      settings.letterhead_footer_data_url && settings.letterhead_footer_data_url.length <= 45000
        ? settings.letterhead_footer_data_url
        : '',
    updated_at: settings.updated_at || new Date().toISOString(),
    updated_by: settings.updated_by || '',
  };
}

export function isValidAppsScriptUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    return u.protocol === 'https:' && u.hostname === 'script.google.com' && u.pathname.startsWith('/macros/s/');
  } catch {
    return false;
  }
}

export async function loadDatasetFromAppsScript(
  gasUrl: string,
  fallbackBase: LandAcquisitionDataset,
  options?: { cleanReplace?: boolean }
): Promise<{ dataset: LandAcquisitionDataset; quota: DriveQuotaInfo | null }> {
  if (!isValidAppsScriptUrl(gasUrl)) {
    throw new Error('Invalid Apps Script Web App URL. It must start with https://script.google.com/macros/s/...');
  }
  const cleanBase = gasUrl.trim();
  const cacheBust = `&_t=${Date.now()}`;
  const [dataRes, quotaRes] = await Promise.all([
    fetch(`${cleanBase}${cleanBase.includes('?') ? '&' : '?'}action=dataset${cacheBust}`),
    fetch(`${cleanBase}${cleanBase.includes('?') ? '&' : '?'}action=driveQuota${cacheBust}`).catch(() => null),
  ]);
  if (!dataRes.ok) {
    throw new Error(`Apps Script returned status ${dataRes.status}. Ensure deployment access is set to "Anyone".`);
  }
  const raw = (await dataRes.json()) as Record<string, Record<string, unknown>[]> & { error?: string };
  if (raw && typeof raw.error === 'string' && raw.error.trim()) {
    throw new Error(`Google Apps Script Error: ${raw.error}`);
  }

  const byTabNormalized: Record<string, SheetRowObject[]> = {};
  for (const [tabKey, list] of Object.entries(raw)) {
    if (!Array.isArray(list)) continue;
    const normTab = normalizeTabKey(tabKey);
    byTabNormalized[normTab] = list.map((item, idx) => {
      const obj: SheetRowObject = {
        __sheetRow: typeof item.__sheetRow === 'number' ? item.__sheetRow : idx + 2,
      };
      for (const [col, val] of Object.entries(item)) {
        if (col === '__sheetRow') continue;
        const s = val !== undefined && val !== null ? String(val) : '';
        obj[col] = s;
        const nh = normalizeHeaderKey(col);
        if (nh && obj[nh] === undefined) obj[nh] = s;
      }
      return obj;
    });
  }

  const next = mapNormalizedDataset(byTabNormalized, fallbackBase, options);

  let quota: DriveQuotaInfo | null = null;
  if (quotaRes && quotaRes.ok) {
    const q = (await quotaRes.json()) as Record<string, unknown>;
    quota = normalizeDriveQuotaPayload(q);
  }

  return { dataset: next, quota };
}

export interface DriveAppFileEntry {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  updatedAt?: string;
  url?: string;
}

export interface DriveAppFolderSummary {
  key: string;
  name: string;
  folderId: string;
  url?: string;
  fileCount: number;
  totalBytes: number;
  files: DriveAppFileEntry[];
}

export interface DriveAppDirectoryListing {
  rootFolderId: string;
  rootFolderName: string;
  rootFolderUrl?: string;
  quota: DriveQuotaInfo | null;
  folders: DriveAppFolderSummary[];
}

function normalizeDriveQuotaPayload(raw: Record<string, unknown> | null | undefined): DriveQuotaInfo | null {
  if (!raw || typeof raw.remainingGb !== 'number') return null;
  const gbDiv = 1024 * 1024 * 1024;
  const limitBytes = Number(raw.limitBytes || 0);
  const usageBytes = Number(raw.usageBytes ?? raw.usedBytes ?? 0);
  const remainingBytes = Number(raw.remainingBytes || 0);
  const isUnlimited = limitBytes === 0;
  return {
    limitBytes,
    usageBytes,
    remainingBytes,
    remainingGb: raw.remainingGb,
    usedGb:
      typeof raw.usedGb === 'number'
        ? raw.usedGb
        : Number((usageBytes / gbDiv).toFixed(2)),
    totalGb:
      typeof raw.totalGb === 'number'
        ? raw.totalGb
        : isUnlimited
          ? 0
          : Number((limitBytes / gbDiv).toFixed(2)),
    isUnlimited,
    isLowSpaceWarning: Boolean(raw.isLowSpaceWarning),
  };
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function fetchDriveFoldersViaAppsScript(
  gasUrl: string
): Promise<DriveAppDirectoryListing> {
  if (!isValidAppsScriptUrl(gasUrl)) {
    throw new Error('Invalid Apps Script Web App URL.');
  }
  const cleanBase = gasUrl.trim();
  const res = await fetch(`${cleanBase}?action=listDriveFolders`);
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (errText.includes('Unknown GET action')) {
      throw new Error(
        'Apps Script (Code.gs) must be redeployed with the latest folder-download endpoints (Deployments tab -> New version).'
      );
    }
    throw new Error(`Unable to list Drive folders via Apps Script (${res.status}).`);
  }
  const json = (await res.json()) as {
    ok?: boolean;
    error?: string;
    rootFolderId?: string;
    rootFolderName?: string;
    rootFolderUrl?: string;
    quota?: Record<string, unknown>;
    folders?: DriveAppFolderSummary[];
  };
  if (json.error) {
    throw new Error(json.error);
  }
  return {
    rootFolderId: json.rootFolderId || '',
    rootFolderName: json.rootFolderName || 'Matara_LA_System',
    rootFolderUrl: json.rootFolderUrl,
    quota: normalizeDriveQuotaPayload(json.quota),
    folders: Array.isArray(json.folders) ? json.folders : [],
  };
}

export async function downloadDriveFileViaAppsScript(
  gasUrl: string,
  fileId: string
): Promise<{ name: string; mimeType: string; bytes: Uint8Array }> {
  if (!isValidAppsScriptUrl(gasUrl)) {
    throw new Error('Invalid Apps Script Web App URL.');
  }
  const cleanBase = gasUrl.trim();
  const res = await fetch(`${cleanBase}?action=downloadDriveFile&fileId=${encodeURIComponent(fileId)}`);
  if (!res.ok) {
    throw new Error(`Unable to download file via Apps Script (${res.status}).`);
  }
  const json = (await res.json()) as {
    ok?: boolean;
    error?: string;
    tooLarge?: boolean;
    name?: string;
    mimeType?: string;
    base64Data?: string;
  };
  if (!json.ok || !json.base64Data) {
    throw new Error(json.error || 'Unable to read file bytes from Google Drive.');
  }
  return {
    name: json.name || `${fileId}.bin`,
    mimeType: json.mimeType || 'application/octet-stream',
    bytes: base64ToUint8Array(json.base64Data),
  };
}

export async function fetchDriveFoldersViaOAuth(
  accessToken: string,
  folders: DriveFolderBundle
): Promise<DriveAppDirectoryListing> {
  const specs: Array<{ key: string; name: string; folderId: string }> = [
    { key: 'survey_plans', name: 'Survey_Plans', folderId: folders.surveyPlansFolderId },
    { key: 'photos', name: 'Parcel_Before_After_Photos', folderId: folders.photosFolderId },
    { key: 'gazettes', name: 'Project_Gazettes', folderId: folders.gazettesFolderId },
    { key: 'backups', name: 'Monthly_Backups', folderId: folders.backupsFolderId },
  ];

  const folderSummaries = await Promise.all(
    specs.map(async (spec): Promise<DriveAppFolderSummary> => {
      const q = `'${spec.folderId}' in parents and trashed=false`;
      const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&pageSize=200`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        return {
          key: spec.key,
          name: spec.name,
          folderId: spec.folderId,
          fileCount: 0,
          totalBytes: 0,
          files: [],
        };
      }
      const data = (await res.json()) as {
        files?: Array<{
          id: string;
          name: string;
          mimeType?: string;
          size?: string;
          modifiedTime?: string;
          webViewLink?: string;
        }>;
      };
      const files: DriveAppFileEntry[] = (data.files || []).map((f) => ({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType || 'application/octet-stream',
        size: Number(f.size || 0),
        updatedAt: f.modifiedTime,
        url: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
      }));
      const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
      return {
        key: spec.key,
        name: spec.name,
        folderId: spec.folderId,
        url: `https://drive.google.com/drive/folders/${spec.folderId}`,
        fileCount: files.length,
        totalBytes,
        files,
      };
    })
  );

  return {
    rootFolderId: folders.rootFolderId,
    rootFolderName: 'Matara_LA_System',
    rootFolderUrl: `https://drive.google.com/drive/folders/${folders.rootFolderId}`,
    quota: null,
    folders: folderSummaries,
  };
}

export async function downloadDriveFileViaOAuth(
  accessToken: string,
  fileId: string,
  fallbackName: string,
  fallbackMime: string
): Promise<{ name: string; mimeType: string; bytes: Uint8Array }> {
  const isGoogleNative = fallbackMime.startsWith('application/vnd.google-apps.');
  const endpoint = isGoogleNative
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(
        fallbackMime === 'application/vnd.google-apps.spreadsheet'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'application/pdf'
      )}`
    : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Unable to download "${fallbackName}" from Google Drive (${res.status}).`);
  }
  const buf = await res.arrayBuffer();
  return {
    name: fallbackName,
    mimeType: fallbackMime || 'application/octet-stream',
    bytes: new Uint8Array(buf),
  };
}

export interface DriveCleanupResult {
  ok: boolean;
  deletedCount: number;
  trashedCount: number;
  freedBytes: number;
  errors: string[];
  quota: DriveQuotaInfo | null;
  listing: DriveAppDirectoryListing | null;
}

export async function cleanupDriveFilesViaAppsScript(
  gasUrl: string,
  fileIds: string[]
): Promise<DriveCleanupResult> {
  if (!isValidAppsScriptUrl(gasUrl)) {
    throw new Error('Invalid Apps Script Web App URL.');
  }
  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'cleanupDownloadedFiles',
      fileIds,
    }),
  });
  if (!res.ok) {
    throw new Error(`Apps Script cleanup failed (${res.status}).`);
  }
  const json = (await res.json()) as {
    ok?: boolean;
    error?: string;
    deletedCount?: number;
    trashedCount?: number;
    freedBytes?: number;
    errors?: string[];
    quota?: Record<string, unknown>;
    listing?: {
      rootFolderId?: string;
      rootFolderName?: string;
      rootFolderUrl?: string;
      quota?: Record<string, unknown>;
      folders?: DriveAppFolderSummary[];
    };
  };
  if (!json.ok && json.error) {
    if (String(json.error).includes('Unknown POST action')) {
      throw new Error(
        'Apps Script (Code.gs) must be redeployed with the latest cleanup endpoint (Deployments tab -> New version).'
      );
    }
    throw new Error(json.error);
  }
  const quota = normalizeDriveQuotaPayload(json.quota || json.listing?.quota);
  const listing: DriveAppDirectoryListing | null = json.listing
    ? {
        rootFolderId: json.listing.rootFolderId || '',
        rootFolderName: json.listing.rootFolderName || 'Matara_LA_System',
        rootFolderUrl: json.listing.rootFolderUrl,
        quota,
        folders: Array.isArray(json.listing.folders) ? json.listing.folders : [],
      }
    : null;
  return {
    ok: Boolean(json.ok),
    deletedCount: Number(json.deletedCount || 0),
    trashedCount: Number(json.trashedCount || 0),
    freedBytes: Number(json.freedBytes || 0),
    errors: Array.isArray(json.errors) ? json.errors : [],
    quota,
    listing,
  };
}

export async function cleanupDriveFilesViaOAuth(
  accessToken: string,
  files: Array<{ id: string; size: number }>,
  folders: DriveFolderBundle
): Promise<DriveCleanupResult> {
  let deletedCount = 0;
  let freedBytes = 0;
  const errors: string[] = [];

  for (const f of files) {
    try {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok || res.status === 204 || res.status === 404) {
        deletedCount++;
        freedBytes += f.size || 0;
      } else {
        errors.push(`${f.id}: status ${res.status}`);
      }
    } catch (err) {
      errors.push(`${f.id}: ${err instanceof Error ? err.message : 'delete failed'}`);
    }
  }

  const [quota, listing] = await Promise.all([
    fetchDriveQuota(accessToken).catch(() => null),
    fetchDriveFoldersViaOAuth(accessToken, folders).catch(() => null),
  ]);

  return {
    ok: deletedCount > 0 || errors.length === 0,
    deletedCount,
    trashedCount: 0,
    freedBytes,
    errors,
    quota,
    listing,
  };
}

export async function mutateRecordViaAppsScript(
  gasUrl: string,
  action: 'appendRecord' | 'updateRecord' | 'deleteRecord',
  sheetName: string,
  rowObject: Record<string, unknown>,
  recordId?: string,
  sheetRow?: number
): Promise<void> {
  if (!isValidAppsScriptUrl(gasUrl)) return;
  await fetch(gasUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action,
      sheetName,
      recordId,
      sheetRow,
      rowObject,
    }),
  });
}

export async function uploadMediaViaAppsScript(
  gasUrl: string,
  category:
    | 'survey_plan'
    | 'before_photo'
    | 'after_photo'
    | 'project_gazette'
    | 'citizen_submission'
    | 'identity_verification',
  fileName: string,
  mimeType: string,
  file: File
): Promise<{ id: string; url: string; folder: string }> {
  if (!isValidAppsScriptUrl(gasUrl)) {
    throw new Error('Invalid Apps Script Web App URL.');
  }
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Failed to encode file'));
    reader.readAsDataURL(file);
  });

  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'uploadMedia',
      category,
      fileName,
      mimeType,
      base64Data,
    }),
  });
  if (!res.ok) {
    throw new Error(`Apps Script upload failed (${res.status})`);
  }
  return (await res.json()) as { id: string; url: string; folder: string };
}

export async function sendSubmissionEmailViaAppsScript(
  gasUrl: string,
  payload: {
    to: string;
    subject: string;
    textBody: string;
    htmlBody: string;
    submissionId: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  if (!isValidAppsScriptUrl(gasUrl)) {
    return { ok: false, error: 'Apps Script Web App URL not configured.' };
  }
  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'sendCitizenEmail',
      to: payload.to,
      subject: payload.subject,
      textBody: payload.textBody,
      htmlBody: payload.htmlBody,
      submissionId: payload.submissionId,
    }),
  });
  if (!res.ok) {
    return { ok: false, error: `Email dispatch failed (${res.status})` };
  }
  return (await res.json()) as { ok: boolean; error?: string };
}
