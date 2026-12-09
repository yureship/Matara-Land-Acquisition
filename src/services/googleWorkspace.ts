import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  LandAcquisitionDataset,
  LandCompensation,
  LandInterest,
  LandParcel,
  LandPayment,
  LandPerson,
  LandProject,
  ParcelGisMeta,
  StatusWorkflowAlert,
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

export async function ensureDriveFolderStructure(accessToken: string): Promise<DriveFolderBundle> {
  const rootFolderId = await findOrCreateFolder(accessToken, 'Matara_LA_System');
  const [surveyPlansFolderId, photosFolderId, backupsFolderId] = await Promise.all([
    findOrCreateFolder(accessToken, 'Survey_Plans', rootFolderId),
    findOrCreateFolder(accessToken, 'Parcel_Before_After_Photos', rootFolderId),
    findOrCreateFolder(accessToken, 'Monthly_Backups', rootFolderId),
  ]);
  return { rootFolderId, surveyPlansFolderId, photosFolderId, backupsFolderId };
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

function rowsToObjects(values: string[][] | undefined): Record<string, string>[] {
  if (!values || values.length < 2) return [];
  const headers = values[0].map((h) => String(h).trim());
  const out: Record<string, string>[] = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    if (!row || row.every((cell) => !String(cell || '').trim())) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (key) obj[key] = row[c] !== undefined ? String(row[c]) : '';
    }
    out.push(obj);
  }
  return out;
}

/**
 * Non-destructive read from an existing Google Spreadsheet matching the user's schema.
 * Never alters existing columns or existing row values.
 */
export async function loadDatasetFromGoogleSheet(
  accessToken: string,
  rawSpreadsheetIdOrUrl: string,
  fallbackBase: LandAcquisitionDataset,
  options?: { cleanReplace?: boolean }
): Promise<{ dataset: LandAcquisitionDataset; title: string; sheetTabs: string[] }> {
  const spreadsheetId = extractSpreadsheetId(rawSpreadsheetIdOrUrl);
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,sheets.properties.title`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!metaRes.ok) {
    const msg = await metaRes.text();
    throw new Error(`Could not open Google Sheet (${metaRes.status}): ${msg}`);
  }
  const meta = (await metaRes.json()) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const sheetTabs = (meta.sheets || []).map((s) => s.properties?.title || '').filter(Boolean);
  if (sheetTabs.length === 0) {
    throw new Error('No tabs found in this Google Spreadsheet.');
  }

  const rangesQuery = sheetTabs.map((t) => `ranges=${encodeURIComponent(`'${t}'!A1:Z2000`)}`).join('&');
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

  const byTabLower: Record<string, Record<string, string>[]> = {};
  sheetTabs.forEach((tabName, idx) => {
    const vr = valJson.valueRanges?.[idx];
    byTabLower[tabName.toLowerCase()] = rowsToObjects(vr?.values);
  });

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
        parcel_gis_media: {},
      }
    : fallbackBase;

  const next: LandAcquisitionDataset = {
    ...baseData,
    parcel_gis_media: { ...baseData.parcel_gis_media },
  };

  if (byTabLower['land_projects']?.length) {
    next.Land_projects = byTabLower['land_projects'].map((r, idx): LandProject => ({
      id: r.id || `PRJ-${idx + 1}`,
      project_name: r.project_name || 'Untitled Project',
      project_type: r.project_type || 'B1',
      location: r.location || 'Matara',
      start_date: r.start_date || '',
      status: (r.status as LandProject['status']) || 'In Progress',
      created_at: r.created_at || '',
      project_description: r.project_description || '',
      divisional_secretariat: r.divisional_secretariat || 'Matara',
      gn_division: r.gn_division || '',
      gazette_number: r.gazette_number || '',
      remarks: r.remarks || '',
      requesting_institution: r.requesting_institution || '',
      ministry_reference_number: r.ministry_reference_number || '',
      applicant_institution_ref: r.applicant_institution_ref || '',
      acquisition_ref: r.acquisition_ref || '',
      project_code: r.project_code || `MTR-${idx + 1}`,
      data_entry_completed: r.status === 'Completed' || Boolean(r.gazette_number && r.acquisition_ref),
    }));
  }

  if (byTabLower['land_parcel']?.length) {
    next.land_parcel = byTabLower['land_parcel'].map((r, idx): LandParcel => ({
      id: r.id || `PCL-${idx + 1}`,
      parcel_number: r.parcel_number || `LOT-${idx + 1}`,
      project_id: r.project_id || '',
      lotNo: r.lotNo || '',
      block: r.block || '',
      surveyPlan: r.surveyPlan || '',
      village: r.village || '',
      GnDivision: r.GnDivision || r.gn_division || '',
      land_extent: r.land_extent || '',
      location: r.location || '',
      acquisition_reference: r.acquisition_reference || '',
      current_status: (r.current_status as LandParcel['current_status']) || '03_SECTION_2',
      status_date: r.status_date || '',
      created_at: r.created_at || '',
      gazette_reference_no: r.gazette_reference_no || '',
      preliminary_plan_no: r.preliminary_plan_no || '',
      sub_status: r.sub_status || '',
      podu_status: r.podu_status || '',
      allowed_days: r.allowed_days ? Number(r.allowed_days) : undefined,
      period_label: r.period_label || '',
    }));
  }

  if (byTabLower['land_person']?.length) {
    next.Land_person = byTabLower['land_person'].map((r, idx): LandPerson => ({
      id: r.id || `PER-${idx + 1}`,
      parcel_id: r.parcel_id || '',
      person_name: r.person_name || '',
      nic_number: r.nic_number || '',
      address: r.address || '',
      contact_number: r.contact_number || '',
      current_status: r.current_status || '',
      status_date: r.status_date || '',
      created_at: r.created_at || '',
      ownership_type: (r.ownership_type as LandPerson['ownership_type']) || 'Sole Owner',
      ownership_share: r.ownership_share || '100%',
    }));
  }

  if (byTabLower['land_compensation']?.length) {
    next.land_compensation = byTabLower['land_compensation'].map((r, idx): LandCompensation => ({
      id: r.id || `CMP-${idx + 1}`,
      parcel_id: r.parcel_id || '',
      person_id: r.person_id || '',
      compensation_amount: Number(r.compensation_amount || 0),
      current_status: (r.current_status as LandCompensation['current_status']) || 'Pending Valuation',
      status_date: r.status_date || '',
      voucher_number: r.voucher_number || '',
      payment_date: r.payment_date || '',
      notes: r.notes || '',
      created_at: r.created_at || '',
      valuation_date: r.valuation_date || '',
      land_value: Number(r.land_value || 0),
      building_value: Number(r.building_value || 0),
      crop_value: Number(r.crop_value || 0),
      other_approved: Number(r.other_approved || 0),
    }));
  }

  if (byTabLower['land_interest']?.length) {
    next.land_interest = byTabLower['land_interest'].map((r, idx): LandInterest => ({
      id: r.id || `INT-${idx + 1}`,
      parcel_id: r.parcel_id || '',
      person_id: r.person_id || '',
      interest_period_from: r.interest_period_from || '',
      interest_period_to: r.interest_period_to || '',
      interest_rate: Number(r.interest_rate || 0),
      interest_amount: Number(r.interest_amount || 0),
      current_status: (r.current_status as LandInterest['current_status']) || 'Pending',
      status_date: r.status_date || '',
      voucher_number: r.voucher_number || '',
      payment_date: r.payment_date || '',
      notes: r.notes || '',
      created_at: r.created_at || '',
    }));
  }

  if (byTabLower['land_payments']?.length) {
    next.land_payments = byTabLower['land_payments'].map((r, idx): LandPayment => ({
      id: r.id || `PAY-${idx + 1}`,
      payment_reference: r.payment_reference || '',
      parcel_id: r.parcel_id || '',
      person_id: r.person_id || '',
      payment_type: (r.payment_type as LandPayment['payment_type']) || 'Compensation',
      payment_date: r.payment_date || '',
      amount: Number(r.amount || 0),
      payment_method: (r.payment_method as LandPayment['payment_method']) || 'Bank Transfer',
      bank_reference: r.bank_reference || '',
      receipt_number: r.receipt_number || '',
      voucher_number: r.voucher_number || '',
      entered_by: r.entered_by || '',
      status: (r.status as LandPayment['status']) || 'Completed',
      notes: r.notes || '',
      created_at: r.created_at || '',
    }));
  }

  if (byTabLower['status_workflow_alerts']?.length) {
    next.status_workflow_alerts = byTabLower['status_workflow_alerts'].map((r, idx): StatusWorkflowAlert => ({
      id: r.id || `ALR-${idx + 1}`,
      workflow_code: r.workflow_code || '',
      project_id: r.project_id || '',
      parcel_id: r.parcel_id || '',
      person_id: r.person_id || '',
      compensation_id: r.compensation_id || '',
      interest_id: r.interest_id || '',
      latest_status: (r.latest_status as StatusWorkflowAlert['latest_status']) || '03_SECTION_2',
      next_status: (r.next_status as StatusWorkflowAlert['next_status']) || '05_SECTION_4',
      allowed_days: Number(r.allowed_days || 14),
      entered_date: r.entered_date || '',
      due_date: r.due_date || '',
      is_completed: r.is_completed === 'TRUE' || r.is_completed === 'true',
      completed_by: r.completed_by || '',
      completed_at: r.completed_at || '',
      created_at: r.created_at || '',
      updated_at: r.updated_at || '',
      sub_status: r.sub_status || '',
      podu_status: r.podu_status || '',
      period_label: r.period_label || '',
      status_note: r.status_note || '',
    }));
  }

  if (byTabLower['parcel_gis_media']?.length) {
    for (const row of byTabLower['parcel_gis_media']) {
      if (!row.parcel_id) continue;
      try {
        const parsed = JSON.parse(row.json_payload || '{}') as ParcelGisMeta;
        if (parsed.parcel_id) {
          next.parcel_gis_media[row.parcel_id] = parsed;
        }
      } catch {
        // Ignore malformed optional extension row
      }
    }
  }

  return {
    dataset: next,
    title: meta.properties?.title || 'Connected Google Sheet',
    sheetTabs,
  };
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
  const [dataRes, quotaRes] = await Promise.all([
    fetch(`${cleanBase}?action=dataset`),
    fetch(`${cleanBase}?action=driveQuota`).catch(() => null),
  ]);
  if (!dataRes.ok) {
    throw new Error(`Apps Script returned status ${dataRes.status}. Ensure deployment access is set to "Anyone".`);
  }
  const raw = (await dataRes.json()) as Record<string, Record<string, unknown>[]>;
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
        parcel_gis_media: {},
      }
    : fallbackBase;

  const next: LandAcquisitionDataset = {
    ...baseData,
    parcel_gis_media: { ...baseData.parcel_gis_media },
  };

  if (Array.isArray(raw.Land_projects) && raw.Land_projects.length > 0) {
    next.Land_projects = raw.Land_projects.map((r, idx): LandProject => ({
      id: String(r.id || `PRJ-${idx + 1}`),
      project_name: String(r.project_name || 'Untitled Project'),
      project_type: String(r.project_type || 'B1'),
      location: String(r.location || 'Matara'),
      start_date: String(r.start_date || ''),
      status: (String(r.status || 'In Progress') as LandProject['status']),
      created_at: String(r.created_at || ''),
      project_description: String(r.project_description || ''),
      divisional_secretariat: String(r.divisional_secretariat || 'Matara'),
      gn_division: String(r.gn_division || ''),
      gazette_number: String(r.gazette_number || ''),
      remarks: String(r.remarks || ''),
      requesting_institution: String(r.requesting_institution || ''),
      ministry_reference_number: String(r.ministry_reference_number || ''),
      applicant_institution_ref: String(r.applicant_institution_ref || ''),
      acquisition_ref: String(r.acquisition_ref || ''),
      project_code: String(r.project_code || `MTR-${idx + 1}`),
      data_entry_completed:
        String(r.status || '') === 'Completed' || Boolean(r.gazette_number && r.acquisition_ref),
    }));
  }

  if (Array.isArray(raw.land_parcel) && raw.land_parcel.length > 0) {
    next.land_parcel = raw.land_parcel.map((r, idx): LandParcel => ({
      id: String(r.id || `PCL-${idx + 1}`),
      parcel_number: String(r.parcel_number || `LOT-${idx + 1}`),
      project_id: String(r.project_id || ''),
      lotNo: String(r.lotNo || ''),
      block: String(r.block || ''),
      surveyPlan: String(r.surveyPlan || ''),
      village: String(r.village || ''),
      GnDivision: String(r.GnDivision || r.gn_division || ''),
      land_extent: String(r.land_extent || ''),
      location: String(r.location || ''),
      acquisition_reference: String(r.acquisition_reference || ''),
      current_status: (String(r.current_status || '03_SECTION_2') as LandParcel['current_status']),
      status_date: String(r.status_date || ''),
      created_at: String(r.created_at || ''),
      gazette_reference_no: String(r.gazette_reference_no || ''),
      preliminary_plan_no: String(r.preliminary_plan_no || ''),
      sub_status: r.sub_status ? String(r.sub_status) : '',
      podu_status: r.podu_status ? String(r.podu_status) : '',
      allowed_days: r.allowed_days ? Number(r.allowed_days) : undefined,
      period_label: r.period_label ? String(r.period_label) : '',
    }));
  }

  if (Array.isArray(raw.Land_person) && raw.Land_person.length > 0) {
    next.Land_person = raw.Land_person.map((r, idx): LandPerson => ({
      id: String(r.id || `PER-${idx + 1}`),
      parcel_id: String(r.parcel_id || ''),
      person_name: String(r.person_name || ''),
      nic_number: String(r.nic_number || ''),
      address: String(r.address || ''),
      contact_number: String(r.contact_number || ''),
      current_status: String(r.current_status || ''),
      status_date: String(r.status_date || ''),
      created_at: String(r.created_at || ''),
      ownership_type: (String(r.ownership_type || 'Sole Owner') as LandPerson['ownership_type']),
      ownership_share: String(r.ownership_share || '100%'),
    }));
  }

  if (Array.isArray(raw.land_compensation) && raw.land_compensation.length > 0) {
    next.land_compensation = raw.land_compensation.map((r, idx): LandCompensation => ({
      id: String(r.id || `CMP-${idx + 1}`),
      parcel_id: String(r.parcel_id || ''),
      person_id: String(r.person_id || ''),
      compensation_amount: Number(r.compensation_amount || 0),
      current_status: (String(r.current_status || 'Pending Valuation') as LandCompensation['current_status']),
      status_date: String(r.status_date || ''),
      voucher_number: String(r.voucher_number || ''),
      payment_date: String(r.payment_date || ''),
      notes: String(r.notes || ''),
      created_at: String(r.created_at || ''),
      valuation_date: String(r.valuation_date || ''),
      land_value: Number(r.land_value || 0),
      building_value: Number(r.building_value || 0),
      crop_value: Number(r.crop_value || 0),
      other_approved: Number(r.other_approved || 0),
    }));
  }

  if (Array.isArray(raw.land_interest) && raw.land_interest.length > 0) {
    next.land_interest = raw.land_interest.map((r, idx): LandInterest => ({
      id: String(r.id || `INT-${idx + 1}`),
      parcel_id: String(r.parcel_id || ''),
      person_id: String(r.person_id || ''),
      interest_period_from: String(r.interest_period_from || ''),
      interest_period_to: String(r.interest_period_to || ''),
      interest_rate: Number(r.interest_rate || 0),
      interest_amount: Number(r.interest_amount || 0),
      current_status: (String(r.current_status || 'Pending') as LandInterest['current_status']),
      status_date: String(r.status_date || ''),
      voucher_number: String(r.voucher_number || ''),
      payment_date: String(r.payment_date || ''),
      notes: String(r.notes || ''),
      created_at: String(r.created_at || ''),
    }));
  }

  if (Array.isArray(raw.land_payments) && raw.land_payments.length > 0) {
    next.land_payments = raw.land_payments.map((r, idx): LandPayment => ({
      id: String(r.id || `PAY-${idx + 1}`),
      payment_reference: String(r.payment_reference || ''),
      parcel_id: String(r.parcel_id || ''),
      person_id: String(r.person_id || ''),
      payment_type: (String(r.payment_type || 'Compensation') as LandPayment['payment_type']),
      payment_date: String(r.payment_date || ''),
      amount: Number(r.amount || 0),
      payment_method: (String(r.payment_method || 'Bank Transfer') as LandPayment['payment_method']),
      bank_reference: String(r.bank_reference || ''),
      receipt_number: String(r.receipt_number || ''),
      voucher_number: String(r.voucher_number || ''),
      entered_by: String(r.entered_by || ''),
      status: (String(r.status || 'Completed') as LandPayment['status']),
      notes: String(r.notes || ''),
      created_at: String(r.created_at || ''),
    }));
  }

  if (Array.isArray(raw.status_workflow_alerts) && raw.status_workflow_alerts.length > 0) {
    next.status_workflow_alerts = raw.status_workflow_alerts.map((r, idx): StatusWorkflowAlert => ({
      id: String(r.id || `ALR-${idx + 1}`),
      workflow_code: String(r.workflow_code || ''),
      project_id: String(r.project_id || ''),
      parcel_id: String(r.parcel_id || ''),
      person_id: String(r.person_id || ''),
      compensation_id: String(r.compensation_id || ''),
      interest_id: String(r.interest_id || ''),
      latest_status: (String(r.latest_status || '03_SECTION_2') as StatusWorkflowAlert['latest_status']),
      next_status: (String(r.next_status || '05_SECTION_4') as StatusWorkflowAlert['next_status']),
      allowed_days: Number(r.allowed_days || 14),
      entered_date: String(r.entered_date || ''),
      due_date: String(r.due_date || ''),
      is_completed: r.is_completed === true || String(r.is_completed).toLowerCase() === 'true',
      completed_by: String(r.completed_by || ''),
      completed_at: String(r.completed_at || ''),
      created_at: String(r.created_at || ''),
      updated_at: String(r.updated_at || ''),
      sub_status: r.sub_status ? String(r.sub_status) : '',
      podu_status: r.podu_status ? String(r.podu_status) : '',
      period_label: r.period_label ? String(r.period_label) : '',
      status_note: r.status_note ? String(r.status_note) : '',
    }));
  }

  let quota: DriveQuotaInfo | null = null;
  if (quotaRes && quotaRes.ok) {
    const q = (await quotaRes.json()) as Partial<DriveQuotaInfo>;
    if (typeof q.remainingGb === 'number') {
      const gbDiv = 1024 * 1024 * 1024;
      quota = {
        limitBytes: Number(q.limitBytes || 0),
        usageBytes: Number(q.usageBytes || 0),
        remainingBytes: Number(q.remainingBytes || 0),
        remainingGb: q.remainingGb,
        usedGb: Number(((q.usageBytes || 0) / gbDiv).toFixed(2)),
        totalGb: Number(((q.limitBytes || 0) / gbDiv).toFixed(2)),
        isUnlimited: Number(q.limitBytes || 0) === 0,
        isLowSpaceWarning: Boolean(q.isLowSpaceWarning),
      };
    }
  }

  return { dataset: next, quota };
}

export async function mutateRecordViaAppsScript(
  gasUrl: string,
  action: 'appendRecord' | 'updateRecord' | 'deleteRecord',
  sheetName: string,
  rowObject: Record<string, unknown>,
  recordId?: string
): Promise<void> {
  if (!isValidAppsScriptUrl(gasUrl)) return;
  await fetch(gasUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action,
      sheetName,
      recordId,
      rowObject,
    }),
  });
}

export async function uploadMediaViaAppsScript(
  gasUrl: string,
  category: 'survey_plan' | 'before_photo' | 'after_photo',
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

export async function initializeCleanSheetViaAppsScript(
  gasUrl: string,
  clearExisting = false
): Promise<{ ok: boolean; initialized?: string[]; error?: string }> {
  if (!isValidAppsScriptUrl(gasUrl)) {
    throw new Error('Invalid Apps Script Web App URL.');
  }
  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'setupCleanHeaders',
      clearExisting,
    }),
  });
  if (!res.ok) {
    throw new Error(`Apps Script returned status ${res.status}`);
  }
  return (await res.json()) as { ok: boolean; initialized?: string[]; error?: string };
}

export async function batchAppendViaAppsScript(
  gasUrl: string,
  tables: Record<string, unknown[]>
): Promise<{ ok: boolean; appended?: Record<string, number>; error?: string }> {
  if (!isValidAppsScriptUrl(gasUrl)) {
    throw new Error('Invalid Apps Script Web App URL.');
  }
  const res = await fetch(gasUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'batchAppend',
      tables,
    }),
  });
  if (!res.ok) {
    throw new Error(`Apps Script returned status ${res.status}`);
  }
  return (await res.json()) as { ok: boolean; appended?: Record<string, number>; error?: string };
}


