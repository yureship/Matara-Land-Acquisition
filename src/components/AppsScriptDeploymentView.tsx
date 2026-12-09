import React, { useState } from 'react';
import { Check, Cloud, Code2, Copy, Download, Github } from 'lucide-react';
import { pickLang } from '../i18n/labels';
import type { Language } from '../types/landAcquisition';

const GOOGLE_APPS_SCRIPT_CODE = `/**
 * Matara Divisional Secretariat - Land Acquisition & Compensation System
 * Serverless Google Apps Script (Code.gs) for Google Sheets + Google Drive + Cloudflare Pages / GitHub
 * Preserves existing 14-table schema without altering existing rows or column headers.
 */

const CONFIG = {
  SPREADSHEET_ID: 'PASTE_YOUR_GOOGLE_SHEET_ID_HERE',
  ROOT_FOLDER_NAME: 'Matara_LA_System',
  PLANS_FOLDER_NAME: 'Survey_Plans',
  PHOTOS_FOLDER_NAME: 'Parcel_Before_After_Photos',
  BACKUPS_FOLDER_NAME: 'Monthly_Backups',
  LOW_DRIVE_THRESHOLD_BYTES: 5 * 1024 * 1024 * 1024, // 5 GB
  ADMIN_ALERT_EMAIL: 'matara.ds.land@example.gov.lk'
};

const SCHEMA_HEADERS = {
  Land_projects: ['id','project_name','project_type','location','start_date','status','created_at','project_description','divisional_secretariat','gn_division','gazette_number','remarks','requesting_institution','ministry_reference_number','applicant_institution_ref','acquisition_ref','project_code'],
  land_parcel: ['id','parcel_number','project_id','lotNo','block','surveyPlan','village','GnDivision','land_extent','location','acquisition_reference','current_status','status_date','created_at','gazette_reference_no','preliminary_plan_no','sub_status','podu_status','allowed_days','period_label'],
  Land_person: ['id','parcel_id','person_name','nic_number','address','contact_number','current_status','status_date','created_at','ownership_type','ownership_share'],
  land_compensation: ['id','parcel_id','person_id','compensation_amount','current_status','status_date','voucher_number','payment_date','notes','created_at','valuation_date','land_value','building_value','crop_value','other_approved'],
  land_interest: ['id','parcel_id','person_id','interest_period_from','interest_period_to','interest_rate','interest_amount','current_status','status_date','voucher_number','payment_date','notes','created_at'],
  land_payments: ['id','payment_reference','parcel_id','person_id','payment_type','payment_date','amount','payment_method','bank_reference','receipt_number','voucher_number','entered_by','status','notes','created_at'],
  Users: ['id','username','password_hash','full_name','role','nic_number','is_active','ds_approved','approval_ref','linked_parcel_ids','created_at','updated_at'],
  notifications: ['id','notification_type','record_id','status_id','status_occurrence_id','is_dismissed','dismissed_by','dismissed_at','created_at','updated_at'],
  status_workflow_alerts: ['id','workflow_code','project_id','parcel_id','person_id','compensation_id','interest_id','latest_status','next_status','allowed_days','entered_date','due_date','is_completed','completed_by','completed_at','created_at','updated_at','sub_status','podu_status','period_label','status_note'],
  land_status_history: ['id','parcel_id','previous_status','new_status','status_date','action_note','created_at'],
  land_parcel_person_stages: ['id','parcel_id','person_id','current_status','status_date','created_at','updated_at'],
  land_interest_status_history: ['id','interest_id','status_id','status_date','created_at'],
  Parcels_persons_deadlines: ['id','parcel_id','person_id','deadline_description','deadline_date','is_acknowledged','acknowledged_by','acknowledged_at','created_at','updated_at'],
  audit_log: ['id','user_id','username','action','module','record_id','previous_value','new_value','created_at'],
  Access_Requests: ['id','nic_number','full_name','parcel_number','contact_number','request_note','status','reviewed_by','created_at']
};

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'health';
  try {
    if (action === 'health') return jsonResponse({ ok: true, service: 'Matara DS Land Acquisition GAS API' });
    if (action === 'driveQuota') return jsonResponse(getDriveQuotaStatus_());
    if (action === 'dataset') return jsonResponse(readAllSheetsNonDestructive_());
    return jsonResponse({ error: 'Unknown GET action' }, 400);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action;

    if (action === 'login') return jsonResponse(handleRoleLogin_(body.identifier, body.password));
    if (action === 'createUser') return jsonResponse(handleCreateUser_(body));
    if (action === 'listUsers') return jsonResponse(handleListUsers_(body.requesterRole));
    if (action === 'toggleUser') return jsonResponse(handleToggleUser_(body.userId, body.is_active));
    if (action === 'submitAccessRequest') return jsonResponse(handleSubmitAccessRequest_(body));
    if (action === 'listAccessRequests') return jsonResponse(handleListAccessRequests_());
    if (action === 'updateAccessRequest') return jsonResponse(handleUpdateAccessRequest_(body.requestId, body.status, body.reviewed_by));
    if (action === 'setupCleanHeaders') return jsonResponse(setupCleanHeaders_(Boolean(body.clearExisting)));
    if (action === 'batchAppend') return jsonResponse(batchAppendTables_(body.tables || {}));
    if (action === 'appendRecord') return jsonResponse(appendNonDestructive_(body.sheetName, body.rowObject));
    if (action === 'updateRecord') return jsonResponse(updateRowById_(body.sheetName, body.recordId, body.rowObject));
    if (action === 'deleteRecord') return jsonResponse(deleteRowById_(body.sheetName, body.recordId));
    if (action === 'uploadMedia') return jsonResponse(uploadMediaToFolder_(body));
    return jsonResponse({ error: 'Unknown POST action' }, 400);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
}

function setupCleanHeaders_(clearExisting) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const initialized = [];
  Object.keys(SCHEMA_HEADERS).forEach(function(tabName) {
    var sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      sheet = ss.insertSheet(tabName);
    }
    var headers = SCHEMA_HEADERS[tabName];
    if (clearExisting && tabName !== 'Users') {
      sheet.clearContents();
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    }
    initialized.push(tabName);
  });
  return { ok: true, initialized: initialized };
}

function batchAppendTables_(tables) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const summary = {};
  Object.keys(tables).forEach(function(tabName) {
    var records = tables[tabName];
    if (!Array.isArray(records) || records.length === 0) return;
    var sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      sheet = ss.insertSheet(tabName);
    }
    var headers = sheet.getLastRow() > 0
      ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      : (SCHEMA_HEADERS[tabName] || Object.keys(records[0]));
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    }
    var rows = records.map(function(obj) {
      return headers.map(function(h) { return obj[h] !== undefined ? obj[h] : ''; });
    });
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
    summary[tabName] = rows.length;
  });
  return { ok: true, appended: summary };
}

function readAllSheetsNonDestructive_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const tabNames = [
    'Land_projects', 'land_parcel', 'Land_person', 'land_compensation',
    'land_interest', 'land_payments', 'notifications', 'status_workflow_alerts',
    'land_status_history', 'land_parcel_person_stages',
    'land_interest_status_history', 'Parcels_persons_deadlines', 'audit_log'
  ];
  const result = {};
  tabNames.forEach(function(name) {
    const sheet = ss.getSheetByName(name);
    if (!sheet) { result[name] = []; return; }
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) { result[name] = []; return; }
    const headers = values[0];
    result[name] = values.slice(1).map(function(row) {
      const obj = {};
      headers.forEach(function(h, idx) { obj[h] = row[idx]; });
      return obj;
    });
  });
  return result;
}

function appendNonDestructive_(sheetName, rowObject) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    if (!SCHEMA_HEADERS[sheetName]) throw new Error('Sheet not found: ' + sheetName);
    sheet = ss.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, SCHEMA_HEADERS[sheetName].length).setValues([SCHEMA_HEADERS[sheetName]]);
    sheet.setFrozenRows(1);
  }
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const row = headers.map(function(h) { return rowObject[h] !== undefined ? rowObject[h] : ''; });
  sheet.appendRow(row);
  return { ok: true, appendedTo: sheetName };
}

function updateRowById_(sheetName, recordId, rowObject) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet not found: ' + sheetName);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idIdx = headers.indexOf('id');
  if (idIdx === -1) throw new Error('id column missing');
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][idIdx]) === String(recordId)) {
      const nextRow = headers.map(function(h, c) {
        return rowObject[h] !== undefined ? rowObject[h] : data[r][c];
      });
      sheet.getRange(r + 1, 1, 1, headers.length).setValues([nextRow]);
      return { ok: true, updatedId: recordId };
    }
  }
  return { ok: false, error: 'Record not found' };
}

function deleteRowById_(sheetName, recordId) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet not found: ' + sheetName);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idIdx = headers.indexOf('id');
  if (idIdx === -1) throw new Error('id column missing');
  for (var r = data.length - 1; r >= 1; r--) {
    if (String(data[r][idIdx]) === String(recordId)) {
      sheet.deleteRow(r + 1);
      return { ok: true, deletedId: recordId };
    }
  }
  return { ok: false, error: 'Record not found' };
}

function ensureFolder_(name, parent) {
  const iter = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent ? parent.createFolder(name) : DriveApp.createFolder(name);
}

function uploadMediaToFolder_(payload) {
  const root = ensureFolder_(CONFIG.ROOT_FOLDER_NAME, null);
  const subName = payload.category === 'survey_plan' ? CONFIG.PLANS_FOLDER_NAME : CONFIG.PHOTOS_FOLDER_NAME;
  const targetFolder = ensureFolder_(subName, root);
  const bytes = Utilities.base64Decode(payload.base64Data);
  const blob = Utilities.newBlob(bytes, payload.mimeType, payload.fileName);
  const file = targetFolder.createFile(blob);
  return { id: file.getId(), url: file.getUrl(), folder: subName };
}

function getDriveQuotaStatus_() {
  const limit = DriveApp.getStorageLimit();
  const used = DriveApp.getStorageUsed();
  const remaining = Math.max(0, limit - used);
  return {
    limitBytes: limit,
    usedBytes: used,
    remainingBytes: remaining,
    remainingGb: Number((remaining / (1024 * 1024 * 1024)).toFixed(2)),
    isLowSpaceWarning: limit > 0 && remaining <= CONFIG.LOW_DRIVE_THRESHOLD_BYTES
  };
}

function handleRoleLogin_(identifier, password) {
  const props = PropertiesService.getScriptProperties();
  const saUser = props.getProperty('SUPER_ADMIN_USERNAME');
  const saHash = props.getProperty('SUPER_ADMIN_HASH');
  const inputHash = sha256Hex_(String(password || ''));
  if (saUser && String(identifier || '').trim().toLowerCase() === String(saUser).trim().toLowerCase() && inputHash === String(saHash || '').trim()) {
    return { ok: true, role: 'super_admin', full_name: 'Super Administrator', id: 'SUPER-ADMIN' };
  }
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const usersSheet = ss.getSheetByName('Users');
  if (!usersSheet) return { ok: false, error: 'Users sheet not initialized' };
  const users = usersSheet.getDataRange().getValues();
  if (users.length < 2) return { ok: false, error: 'Invalid credentials' };
  const headers = users[0];
  const cleanId = String(identifier || '').trim().toLowerCase();
  for (var i = 1; i < users.length; i++) {
    var row = {};
    headers.forEach(function(h, idx) { row[h] = users[i][idx]; });
    var isActive = row.is_active === true || String(row.is_active).toLowerCase() === 'true' || row.is_active === '';
    var unameMatch = String(row.username || '').trim().toLowerCase() === cleanId || String(row.nic_number || '').trim().toLowerCase() === cleanId;
    if (unameMatch && String(row.password_hash || '').trim() === inputHash && isActive) {
      var linked = [];
      try { if (row.linked_parcel_ids) linked = JSON.parse(String(row.linked_parcel_ids)); } catch (e) {}
      return {
        ok: true,
        role: row.role,
        full_name: row.full_name,
        id: row.id,
        nic_number: row.nic_number || row.username,
        linked_parcel_ids: linked
      };
    }
  }
  return { ok: false, error: 'Invalid credentials' };
}

function handleCreateUser_(payload) {
  if (payload.creatorRole === 'system_admin' && payload.role === 'super_admin') {
    throw new Error('System Admin cannot create or view Super Admin');
  }
  return appendNonDestructive_('Users', {
    id: 'USR-' + Date.now(),
    username: payload.nic_number || payload.username,
    nic_number: payload.nic_number || payload.username,
    password_hash: sha256Hex_(String(payload.password || '')),
    full_name: payload.full_name,
    role: payload.role,
    is_active: true,
    ds_approved: payload.ds_approved !== false,
    approval_ref: payload.approval_ref || '',
    linked_parcel_ids: JSON.stringify(payload.linked_parcel_ids || []),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  });
}

function handleListUsers_(requesterRole) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Users');
  if (!sheet) return { ok: true, users: [] };
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return { ok: true, users: [] };
  const headers = data[0];
  const users = [];
  for (var i = 1; i < data.length; i++) {
    var row = {};
    headers.forEach(function(h, idx) { row[h] = data[i][idx]; });
    if (requesterRole !== 'super_admin' && row.role === 'super_admin') continue;
    users.push({
      id: row.id,
      username: row.username,
      nic_number: row.nic_number || row.username,
      full_name: row.full_name,
      role: row.role,
      is_active: String(row.is_active).toLowerCase() !== 'false',
      ds_approved: String(row.ds_approved).toLowerCase() !== 'false',
      created_at: row.created_at
    });
  }
  return { ok: true, users: users };
}

function handleToggleUser_(userId, isActive) {
  return updateRowById_('Users', userId, { is_active: Boolean(isActive), updated_at: new Date().toISOString() });
}

function handleSubmitAccessRequest_(payload) {
  const reqId = 'REQ-' + Date.now();
  appendNonDestructive_('Access_Requests', {
    id: reqId,
    nic_number: payload.nic_number || '',
    full_name: payload.full_name || '',
    parcel_number: payload.parcel_number || '',
    contact_number: payload.contact_number || '',
    request_note: payload.request_note || '',
    status: 'pending',
    reviewed_by: '',
    created_at: new Date().toISOString()
  });
  return { ok: true, request: { id: reqId } };
}

function handleListAccessRequests_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Access_Requests');
  if (!sheet) return { ok: true, requests: [] };
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return { ok: true, requests: [] };
  const headers = data[0];
  const requests = data.slice(1).map(function(r) {
    var obj = {};
    headers.forEach(function(h, idx) { obj[h] = r[idx]; });
    return obj;
  });
  return { ok: true, requests: requests };
}

function handleUpdateAccessRequest_(requestId, status, reviewedBy) {
  return updateRowById_('Access_Requests', requestId, { status: status, reviewed_by: reviewedBy || '' });
}

function sha256Hex_(text) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text);
  return raw.map(function(b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
`;

export function AppsScriptDeploymentView({ lang }: { lang: Language }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadGs = () => {
    const blob = new Blob([GOOGLE_APPS_SCRIPT_CODE], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="royal-glass rounded-2xl p-5 lg:col-span-5">
          <div className="mb-3 flex items-center gap-2 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
            <Cloud className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'GitHub + Cloudflare Pages + Google Apps Script (Google Cloud නොමැතිව)',
                'GitHub + Cloudflare Pages + Google Apps Script அமைப்பு',
                'GitHub + Cloudflare Pages + Google Apps Script Setup'
              )}
            </h3>
          </div>
          <ol className="list-decimal space-y-3 pl-4 text-xs leading-relaxed text-violet-900 dark:text-violet-200">
            <li>
              <span className="font-bold text-violet-950 dark:text-amber-300">
                {pickLang(lang, '1. Google Sheet & Code.gs:', '1. Google Sheet & Code.gs:', '1. Google Sheet & Code.gs:')}
              </span>{' '}
              {pickLang(
                lang,
                'ඔබගේ දැනට පවතින 14-වගු Google Sheet එකේ Extensions → Apps Script වෙත ගොස් Code.gs අලවා Spreadsheet ID යොදන්න. Deploy → New Deployment → Web App (Anyone) ලෙස ප්‍රකාශයට පත් කරන්න.',
                'உங்கள் Google Sheet இல் Extensions → Apps Script சென்று Code.gs ஐ ஒட்டி Web App (Anyone) ஆக Deploy செய்யவும்.',
                'Open your existing 14-tab Google Sheet → Extensions → Apps Script, paste Code.gs, set SPREADSHEET_ID, and Deploy as Web App (Execute as Me, Who has access: Anyone).'
              )}
            </li>
            <li>
              <span className="font-bold text-violet-950 dark:text-amber-300">
                {pickLang(lang, '2. GitHub Repository:', '2. GitHub Repository:', '2. GitHub Repository:')}
              </span>{' '}
              {pickLang(
                lang,
                'මෙම ව්‍යාපෘතිය GitHub වෙත Push කරන්න. .github/workflows/cloudflare-pages.yml සහ public/_redirects ගොනු දැනටමත් ඇතුළත් කර ඇත.',
                'இந்த திட்டத்தை GitHub இல் Push செய்யவும். Cloudflare Pages workflow ஏற்கனவே உள்ளது.',
                'Push this project to GitHub. Ready-to-use .github/workflows/cloudflare-pages.yml and public/_redirects SPA rules are already included.'
              )}
            </li>
            <li>
              <span className="font-bold text-violet-950 dark:text-amber-300">
                {pickLang(lang, '3. Cloudflare Pages & Zero-Click Login:', '3. Cloudflare Pages:', '3. Cloudflare Pages & Zero-Click Login:')}
              </span>{' '}
              {pickLang(
                lang,
                'Cloudflare Dashboard → Workers & Pages → Settings → Environment Variables හි VITE_GAS_WEBAPP_URL ලෙස ඔබේ Apps Script Web App URL එක සකසා Build: npm run build, Output: dist දෙන්න. එවිට කිසිදු පරිශීලකයෙකුට Login පිටුවේ URL ඇතුළත් කිරීමට අවශ්‍ය නොවේ!',
                'Cloudflare Settings → Environment Variables இல் VITE_GAS_WEBAPP_URL சேர்க்கவும். பயனர்கள் URL உள்ளிடத் தேவையில்லை!',
                'In Cloudflare Pages → Settings → Environment Variables, add VITE_GAS_WEBAPP_URL with your Web App URL and redeploy (npm run build → dist). Staff will then sign in directly with NIC + Password without ever pasting a URL!'
              )}
            </li>
            <li className="flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50/70 p-2.5 dark:border-violet-700 dark:bg-violet-950/60">
              <Github className="mt-0.5 h-4 w-4 shrink-0 text-violet-700 dark:text-amber-400" />
              <span>
                {pickLang(
                  lang,
                  'සැඟවුණු Super Admin සඳහා Apps Script Script Properties හි SUPER_ADMIN_USERNAME සහ SUPER_ADMIN_HASH (SHA-256) සකසන්න.',
                  'மறைக்கப்பட்ட Super Admin க்கு Script Properties இல் SUPER_ADMIN_USERNAME & SUPER_ADMIN_HASH அமைக்கவும்.',
                  'Set SUPER_ADMIN_USERNAME and SUPER_ADMIN_HASH in Apps Script Project Settings → Script Properties so Super Admin stays hidden from Users.'
                )}
              </span>
            </li>
          </ol>
        </div>

        <div className="royal-glass rounded-2xl p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-violet-700 dark:text-amber-400" />
              <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                Code.gs (Google Apps Script CRUD + Drive + Auth)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? pickLang(lang, 'පිටපත් විය', 'நகலெடுக்கப்பட்டது', 'Copied') : pickLang(lang, 'කේතය පිටපත් කරන්න', 'நகலெடு', 'Copy Code.gs')}
              </button>
              <button
                type="button"
                onClick={handleDownloadGs}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
              >
                <Download className="h-3.5 w-3.5" />
                {pickLang(lang, 'Code.gs බාගන්න', 'பதிவிறக்கு', 'Download Code.gs')}
              </button>
            </div>
          </div>

          <pre className="max-h-[430px] overflow-auto rounded-xl bg-violet-950 p-4 font-mono text-[11px] leading-relaxed text-violet-100">
            <code>{GOOGLE_APPS_SCRIPT_CODE}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
