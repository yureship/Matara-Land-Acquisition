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
    if (action === 'appendRecord') return jsonResponse(appendNonDestructive_(body.sheetName, body.rowObject));
    if (action === 'updateRecord') return jsonResponse(updateRowById_(body.sheetName, body.recordId, body.rowObject));
    if (action === 'deleteRecord') return jsonResponse(deleteRowById_(body.sheetName, body.recordId));
    if (action === 'uploadMedia') return jsonResponse(uploadMediaToFolder_(body));
    return jsonResponse({ error: 'Unknown POST action' }, 400);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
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
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet not found: ' + sheetName);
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
  const inputHash = sha256Hex_(password);
  if (saUser && identifier === saUser && inputHash === saHash) {
    return { ok: true, role: 'super_admin', full_name: 'Super Administrator' };
  }
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const users = ss.getSheetByName('Users').getDataRange().getValues();
  const headers = users[0];
  for (var i = 1; i < users.length; i++) {
    var row = {};
    headers.forEach(function(h, idx) { row[h] = users[i][idx]; });
    if (String(row.username).toLowerCase() === String(identifier).toLowerCase() && row.password_hash === inputHash && row.is_active) {
      return { ok: true, role: row.role, full_name: row.full_name, id: row.id };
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
    password_hash: sha256Hex_(payload.password),
    full_name: payload.full_name,
    role: payload.role,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  });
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
                {pickLang(lang, '3. Cloudflare Pages සම්බන්ධ කිරීම:', '3. Cloudflare Pages:', '3. Connect Cloudflare Pages:')}
              </span>{' '}
              {pickLang(
                lang,
                'Cloudflare Dashboard → Workers & Pages → Create → Connect to Git තෝරා Build Command: npm run build සහ Output directory: dist ලබා දෙන්න. Google Cloud Console අවශ්‍ය නොවේ!',
                'Cloudflare Dashboard → Workers & Pages → Connect to Git → Build: npm run build, Output: dist. Google Cloud தேவையில்லை!',
                'In Cloudflare Dashboard → Workers & Pages → Connect to Git, set Build command: npm run build and Output directory: dist. Zero Google Cloud OAuth verification needed!'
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
