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
  GAZETTES_FOLDER_NAME: 'Project_Gazettes',
  SUBMISSIONS_FOLDER_NAME: 'Citizen_Submissions',
  VERIFICATIONS_FOLDER_NAME: 'Identity_Verifications',
  BACKUPS_FOLDER_NAME: 'Monthly_Backups',
  LOW_DRIVE_THRESHOLD_BYTES: 5 * 1024 * 1024 * 1024, // 5 GB
  ADMIN_ALERT_EMAIL: 'matara.ds.land@example.gov.lk'
};

const SCHEMA_HEADERS = {
  'land-projects': ['project_code','project_name','project_type','location','start_date','status','created_at','project_description','divisional_secretariat','gn_division','gazette_number','remarks','requesting_institution','ministry_reference_number','applicant_institution_ref','acquisition_ref'],
  land_parcel: ['parcel_id','parcel_number','project_code','lotNo','block','surveyPlan','village','Gn Division','land_extent','location','acquisition_reference','current_status','status_date','created_at','gazette_reference_no','preliminary_plan_no','boundary_north','boundary_east','boundary_south','boundary_west','podu_status','allowed_days','period_label'],
  land_person: ['project_code','project_name','parcel_id','personal_id','person_name','nic_number','address','contact_number','current_status','status_date','created_at','ownership_type','ownership_share'],
  land_compensation: ['project_code','project_name','parcel_id','personal_id','person_id','compensation_amount','current_status','status_date','voucher_number','payment_date','notes','created_at','valuation_date','land_value','building_value','crop_value','other_approved'],
  'land-interest': ['project_code','project_name','parcel_id','personal_id','person_id','compensation_amount','current_status','status_date','voucher_number','payment_date','notes','created_at','valuation_date','land_value','building_value','crop_value','other_approved'],
  land_payments: ['id','payment_reference','parcel_id','person_id','payment_type','payment_date','amount','payment_method','bank_reference','receipt_number','voucher_number','entered_by','status','notes','created_at'],
  Users: ['id','username','password_hash','full_name','role','nic_number','phone_number','is_active','ds_approved','approval_ref','linked_parcel_ids','created_at','updated_at'],
  notifications: ['id','notification_type','record_id','status_id','status_occurrence_id','is_dismissed','dismissed_by','dismissed_at','created_at','updated_at'],
  status_workflow_alerts: ['id','workflow_code','project_id','parcel_id','person_id','compensation_id','interest_id','latest_status','next_status','allowed_days','entered_date','due_date','is_completed','completed_by','completed_at','created_at','updated_at','sub_status','podu_status','period_label','status_note'],
  land_status_history: ['id','parcel_id','previous_status','new_status','status_date','action_note','created_at'],
  land_parcel_person_stages: ['id','parcel_id','person_id','current_status','status_date','created_at','updated_at'],
  land_interest_status_history: ['id','interest_id','status_id','status_date','created_at'],
  Parcels_persons_deadlines: ['id','parcel_id','person_id','deadline_description','deadline_date','is_acknowledged','acknowledged_by','acknowledged_at','created_at','updated_at'],
  audit_logs: ['id','user_id','username','action','module','record_id','project_code','landparcel_id','person_id','previous_value','new_value','created_at'],
  audit_log: ['id','user_id','username','action','module','record_id','project_code','landparcel_id','person_id','previous_value','new_value','created_at'],
  payment_verifications: ['id','nic_number','person_id','person_name','project_code','parcel_id','total_compensation','total_interest','total_paid','balance_due','verification_status','verification_note','verified_by','verified_at','record_stage','verification_method','physical_ref','digital_signature_hash','prepared_by','prepared_by_role','verified_by_role'],
  parcel_gis_media: ['id','parcel_id','json_payload','updated_at'],
  citizen_submissions: ['id','category','source','submitter_name','submitter_nic','submitter_phone','submitter_email','submitter_address','project_code','project_name','parcel_id','parcel_number','subject','description','attachments_json','status','officer_action_note','officer_name','officer_acted_at','forwarded_to_ds_at','ds_decision_note','ds_action_steps','ds_officer_name','ds_acted_at','email_sent_at','email_sent_to','letter_printed_at','created_at','updated_at'],
  issued_documents: ['id','doc_kind','notice_section_code','notice_section_label','project_id','project_code','project_name','parcel_id','parcel_number','preliminary_plan_no','person_id','person_name','person_nic','my_no','your_no','letter_date','recipient_name','recipient_address','subject','body_content','signatory_title','created_by','created_at','updated_at','signature_status','signature_target_role','forwarded_for_sign_by','forwarded_for_sign_at','signed_by','signed_role','signed_at','digital_signature_hash','digital_signature_note'],
  office_settings: ['id','is_configured','office_name_si','office_name_ta','office_name_en','brand_title_si','brand_title_ta','brand_title_en','district_name','ds_division_code','office_address','phone','fax','email','website','signatory_default_title','drive_root_folder_name','map_center_lat','map_center_lng','gn_divisions_json','letterhead_mode','letterhead_top_data_url','letterhead_footer_data_url','updated_at','updated_by'],
  Access_Requests: ['id','registration_type','nic_number','passport_number','full_name','parcel_number','contact_number','email','residential_address','request_note','otp_verified','otp_channel','otp_verified_at','nic_front_name','nic_front_url','nic_back_name','nic_back_url','passport_doc_name','passport_doc_url','embassy_doc_name','embassy_doc_url','deed_doc_name','deed_doc_url','survey_plan_doc_name','survey_plan_doc_url','verification_method','verification_ref','lawyer_name','verification_doc_name','verification_doc_url','identity_verified','verified_by','verified_at','verification_note','video_check_status','video_check_date','video_check_platform','video_check_note','video_verified_by','workflow_stage','initial_verified','initial_verified_by','initial_verified_role','initial_verified_at','initial_verification_report','land_officer_recommended','land_officer_name','land_officer_role','land_officer_at','land_officer_recommendation','ds_final_approved','ds_final_by','ds_final_role','ds_final_at','ds_final_note','activated_user_id','activated_by','activated_at','notification_sent_at','notification_channel','audit_log_json','status','reviewed_by','reviewed_at','created_at']
};

function normName_(s) {
  return String(s || '').trim().toLowerCase().replace(/[-\\s]+/g, '_');
}

function findSheetFlexible_(ss, requestedName) {
  var direct = ss.getSheetByName(requestedName);
  if (direct) return direct;
  var target = normName_(requestedName);
  var all = ss.getSheets();
  for (var i = 0; i < all.length; i++) {
    var cand = normName_(all[i].getName());
    if (cand === target) return all[i];
    if ((target === 'audit_logs' || target === 'audit_log') && (cand === 'audit_logs' || cand === 'audit_log')) {
      return all[i];
    }
  }
  return null;
}

function resolveObjVal_(obj, header) {
  if (!obj) return undefined;
  if (obj[header] !== undefined) return obj[header];
  var nh = normName_(header);
  var keys = Object.keys(obj);
  for (var i = 0; i < keys.length; i++) {
    if (normName_(keys[i]) === nh) return obj[keys[i]];
  }
  return undefined;
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'health';
  try {
    if (action === 'health') return jsonResponse({ ok: true, service: 'Matara DS Land Acquisition GAS API' });
    if (action === 'driveQuota') return jsonResponse(getDriveQuotaStatus_());
    if (action === 'listDriveFolders') return jsonResponse(listAppDriveFolders_());
    if (action === 'downloadDriveFile') return jsonResponse(downloadDriveFileBase64_(e && e.parameter && e.parameter.fileId));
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
    if (action === 'updateUserPhone') return jsonResponse(handleUpdateUserPhone_(body.userId, body.phone_number));
    if (action === 'updateUserPassword') return jsonResponse(handleUpdateUserPassword_(body.userId, body.new_password, body.requesterRole));
    if (action === 'submitAccessRequest') return jsonResponse(handleSubmitAccessRequest_(body));
    if (action === 'listAccessRequests') return jsonResponse(handleListAccessRequests_());
    if (action === 'verifyAccessRequest') return jsonResponse(handleVerifyAccessRequest_(body));
    if (action === 'workflowAccessRequest') return jsonResponse(handleWorkflowAccessRequest_(body));
    if (action === 'updateAccessRequest') return jsonResponse(handleUpdateAccessRequest_(body.requestId, body.status, body.reviewed_by));
    if (action === 'sendCitizenEmail') return jsonResponse(handleSendCitizenEmail_(body));
    if (action === 'appendRecord') return jsonResponse(appendNonDestructive_(body.sheetName, body.rowObject));
    if (action === 'updateRecord') return jsonResponse(updateRowById_(body.sheetName, body.recordId, body.rowObject, body.sheetRow));
    if (action === 'deleteRecord') return jsonResponse(deleteRowById_(body.sheetName, body.recordId, body.sheetRow));
    if (action === 'uploadMedia') return jsonResponse(uploadMediaToFolder_(body));
    if (action === 'listDriveFolders') return jsonResponse(listAppDriveFolders_());
    if (action === 'downloadDriveFile') return jsonResponse(downloadDriveFileBase64_(body.fileId));
    if (action === 'cleanupDownloadedFiles') return jsonResponse(cleanupDownloadedDriveFiles_(body.fileIds));
    return jsonResponse({ error: 'Unknown POST action' }, 400);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
}

function readAllSheetsNonDestructive_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const tabNames = [
    'land-projects', 'land_parcel', 'land_person', 'land_compensation',
    'land-interest', 'land_payments', 'notifications', 'status_workflow_alerts',
    'land_status_history', 'land_parcel_person_stages',
    'land_interest_status_history', 'Parcels_persons_deadlines', 'audit_logs', 'payment_verifications', 'parcel_gis_media', 'citizen_submissions', 'issued_documents', 'office_settings'
  ];
  const result = {};
  tabNames.forEach(function(name) {
    const sheet = findSheetFlexible_(ss, name);
    if (!sheet) { result[name] = []; return; }
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) { result[name] = []; return; }
    const headers = values[0];
    const rowsOut = [];
    for (var r = 1; r < values.length; r++) {
      const row = values[r];
      const hasData = row.some(function(cell) { return String(cell || '').trim() !== ''; });
      if (!hasData) continue;
      const obj = { __sheetRow: r + 1 };
      headers.forEach(function(h, idx) { obj[h] = row[idx]; });
      rowsOut.push(obj);
    }
    result[name] = rowsOut;
  });

  // Expose public Users metadata (excluding password_hash) so officer performance & audit attribution match accurately
  const usersSheet = findSheetFlexible_(ss, 'Users');
  if (usersSheet) {
    const uVals = usersSheet.getDataRange().getValues();
    if (uVals.length >= 2) {
      const uHeads = uVals[0];
      const uRows = [];
      for (var ur = 1; ur < uVals.length; ur++) {
        const uRow = uVals[ur];
        if (!uRow.some(function(c) { return String(c || '').trim() !== ''; })) continue;
        const uObj = {};
        uHeads.forEach(function(h, idx) {
          if (normName_(h) === 'password_hash') return;
          uObj[h] = uRow[idx];
        });
        uRows.push(uObj);
      }
      result['Users'] = uRows;
    }
  }
  return result;
}

function appendNonDestructive_(sheetName, rowObject) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  var sheet = findSheetFlexible_(ss, sheetName);
  if (!sheet) {
    const fallbackHeaders = SCHEMA_HEADERS[sheetName];
    if (!fallbackHeaders) throw new Error('Sheet not found: ' + sheetName);
    sheet = ss.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, fallbackHeaders.length).setValues([fallbackHeaders]);
    sheet.setFrozenRows(1);
  } else if (SCHEMA_HEADERS[sheetName]) {
    ensureSheetColumns_(sheet, SCHEMA_HEADERS[sheetName]);
  }
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const row = headers.map(function(h) {
    const v = resolveObjVal_(rowObject, h);
    return v !== undefined ? v : '';
  });
  sheet.appendRow(row);
  return { ok: true, appendedTo: sheet.getName(), rowNumber: sheet.getLastRow() };
}

function findMatchingRowIndex_(data, headers, recordId, rowObject, sheetRow) {
  if (sheetRow && sheetRow >= 2 && sheetRow <= data.length) {
    return sheetRow - 1;
  }
  const keyPriority = ['id', 'personal_id', 'person_id', 'parcel_id', 'project_code'];
  for (var k = 0; k < keyPriority.length; k++) {
    var keyName = keyPriority[k];
    var colIdx = -1;
    for (var h = 0; h < headers.length; h++) {
      if (normName_(headers[h]) === normName_(keyName)) { colIdx = h; break; }
    }
    if (colIdx === -1) continue;
    var targetVal = recordId || resolveObjVal_(rowObject, keyName);
    if (!targetVal) continue;
    for (var r = 1; r < data.length; r++) {
      if (String(data[r][colIdx]).trim() === String(targetVal).trim()) {
        return r;
      }
    }
  }
  return -1;
}

function ensureSheetColumns_(sheet, expectedHeaders) {
  if (!sheet || !expectedHeaders || expectedHeaders.length === 0) return;
  const lastCol = Math.max(1, sheet.getLastColumn());
  const currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const existingNorm = currentHeaders.map(function(h) { return normName_(h); });
  expectedHeaders.forEach(function(eh) {
    if (existingNorm.indexOf(normName_(eh)) === -1) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(eh);
      existingNorm.push(normName_(eh));
    }
  });
}

function updateRowById_(sheetName, recordId, rowObject, sheetRow) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = findSheetFlexible_(ss, sheetName);
  if (!sheet) return appendNonDestructive_(sheetName, rowObject);
  if (SCHEMA_HEADERS[sheetName]) {
    ensureSheetColumns_(sheet, SCHEMA_HEADERS[sheetName]);
  }
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const matchIdx = findMatchingRowIndex_(data, headers, recordId, rowObject, sheetRow);
  if (matchIdx === -1) {
    return appendNonDestructive_(sheetName, rowObject);
  }
  const nextRow = headers.map(function(h, c) {
    const v = resolveObjVal_(rowObject, h);
    return v !== undefined ? v : data[matchIdx][c];
  });
  sheet.getRange(matchIdx + 1, 1, 1, headers.length).setValues([nextRow]);
  return { ok: true, updatedId: recordId || (matchIdx + 1) };
}

function deleteRowById_(sheetName, recordId, sheetRow) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = findSheetFlexible_(ss, sheetName);
  if (!sheet) throw new Error('Sheet not found: ' + sheetName);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const matchIdx = findMatchingRowIndex_(data, headers, recordId, {}, sheetRow);
  if (matchIdx === -1) {
    return { ok: false, error: 'Record not found' };
  }
  sheet.deleteRow(matchIdx + 1);
  return { ok: true, deletedId: recordId || (matchIdx + 1) };
}

function ensureFolder_(name, parent) {
  const iter = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent ? parent.createFolder(name) : DriveApp.createFolder(name);
}

function getEffectiveRootFolderName_() {
  try {
    const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    const sheet = findSheetFlexible_(ss, 'office_settings');
    if (sheet) {
      const vals = sheet.getDataRange().getValues();
      if (vals.length >= 2) {
        const heads = vals[0];
        for (var c = 0; c < heads.length; c++) {
          if (normName_(heads[c]) === 'drive_root_folder_name') {
            var v = String(vals[1][c] || '').trim();
            if (v) return v;
          }
        }
      }
    }
  } catch (e) {}
  return CONFIG.ROOT_FOLDER_NAME;
}

function uploadMediaToFolder_(payload) {
  const root = ensureFolder_(getEffectiveRootFolderName_(), null);
  const subName =
    payload.category === 'survey_plan'
      ? CONFIG.PLANS_FOLDER_NAME
      : payload.category === 'project_gazette'
        ? CONFIG.GAZETTES_FOLDER_NAME
        : payload.category === 'citizen_submission'
          ? CONFIG.SUBMISSIONS_FOLDER_NAME
          : payload.category === 'identity_verification'
            ? CONFIG.VERIFICATIONS_FOLDER_NAME
            : CONFIG.PHOTOS_FOLDER_NAME;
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
  const gbDiv = 1024 * 1024 * 1024;
  return {
    limitBytes: limit,
    usedBytes: used,
    usageBytes: used,
    remainingBytes: remaining,
    usedGb: Number((used / gbDiv).toFixed(2)),
    totalGb: limit > 0 ? Number((limit / gbDiv).toFixed(2)) : 0,
    remainingGb: Number((remaining / gbDiv).toFixed(2)),
    isUnlimited: limit === 0,
    isLowSpaceWarning: limit > 0 && remaining <= CONFIG.LOW_DRIVE_THRESHOLD_BYTES
  };
}

function getAppSubfolderSpecs_() {
  return [
    { key: 'survey_plans', name: CONFIG.PLANS_FOLDER_NAME },
    { key: 'photos', name: CONFIG.PHOTOS_FOLDER_NAME },
    { key: 'gazettes', name: CONFIG.GAZETTES_FOLDER_NAME },
    { key: 'submissions', name: CONFIG.SUBMISSIONS_FOLDER_NAME },
    { key: 'verifications', name: CONFIG.VERIFICATIONS_FOLDER_NAME },
    { key: 'backups', name: CONFIG.BACKUPS_FOLDER_NAME }
  ];
}

function listFilesInFolder_(folder) {
  const files = [];
  let totalBytes = 0;
  const iter = folder.getFiles();
  while (iter.hasNext()) {
    const f = iter.next();
    const size = Number(f.getSize() || 0);
    totalBytes += size;
    files.push({
      id: f.getId(),
      name: f.getName(),
      mimeType: f.getMimeType(),
      size: size,
      updatedAt: f.getLastUpdated() ? f.getLastUpdated().toISOString() : '',
      url: f.getUrl()
    });
  }
  files.sort(function(a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
  return { files: files, totalBytes: totalBytes };
}

function listAppDriveFolders_() {
  const rootName = getEffectiveRootFolderName_();
  const root = ensureFolder_(rootName, null);
  const specs = getAppSubfolderSpecs_();
  const foldersOut = [];
  for (var i = 0; i < specs.length; i++) {
    var spec = specs[i];
    var sub = ensureFolder_(spec.name, root);
    var summary = listFilesInFolder_(sub);
    foldersOut.push({
      key: spec.key,
      name: spec.name,
      folderId: sub.getId(),
      url: sub.getUrl(),
      fileCount: summary.files.length,
      totalBytes: summary.totalBytes,
      files: summary.files
    });
  }
  const rootSummary = listFilesInFolder_(root);
  if (rootSummary.files.length > 0) {
    foldersOut.unshift({
      key: 'root_files',
      name: rootName + '_Root',
      folderId: root.getId(),
      url: root.getUrl(),
      fileCount: rootSummary.files.length,
      totalBytes: rootSummary.totalBytes,
      files: rootSummary.files
    });
  }
  return {
    ok: true,
    rootFolderId: root.getId(),
    rootFolderName: rootName,
    rootFolderUrl: root.getUrl(),
    quota: getDriveQuotaStatus_(),
    folders: foldersOut
  };
}

function isFileInsideAppRoot_(file, rootFolderId) {
  const queue = [];
  const pIter = file.getParents();
  while (pIter.hasNext()) queue.push({ folder: pIter.next(), depth: 0 });
  const visited = {};
  while (queue.length > 0) {
    const item = queue.shift();
    const fid = item.folder.getId();
    if (fid === rootFolderId) return true;
    if (visited[fid] || item.depth >= 3) continue;
    visited[fid] = true;
    const up = item.folder.getParents();
    while (up.hasNext()) queue.push({ folder: up.next(), depth: item.depth + 1 });
  }
  return false;
}

function downloadDriveFileBase64_(fileId) {
  const cleanId = String(fileId || '').trim();
  if (!cleanId) return { ok: false, error: 'Missing fileId' };
  const rootName = getEffectiveRootFolderName_();
  const root = ensureFolder_(rootName, null);
  const file = DriveApp.getFileById(cleanId);
  if (!isFileInsideAppRoot_(file, root.getId())) {
    return { ok: false, error: 'Access denied: file is outside ' + rootName };
  }
  const size = Number(file.getSize() || 0);
  if (size > 28 * 1024 * 1024) {
    return {
      ok: false,
      tooLarge: true,
      id: cleanId,
      name: file.getName(),
      size: size,
      url: file.getUrl(),
      error: 'File exceeds 28 MB direct transfer limit.'
    };
  }
  const mime = String(file.getMimeType() || '');
  var blob;
  var outName = file.getName();
  var outMime = mime || 'application/octet-stream';
  if (mime === 'application/vnd.google-apps.spreadsheet') {
    blob = file.getAs('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    if (outName.toLowerCase().indexOf('.xlsx') === -1) outName += '.xlsx';
    outMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  } else if (mime.indexOf('application/vnd.google-apps.') === 0) {
    blob = file.getAs('application/pdf');
    if (outName.toLowerCase().indexOf('.pdf') === -1) outName += '.pdf';
    outMime = 'application/pdf';
  } else {
    blob = file.getBlob();
  }
  return {
    ok: true,
    id: cleanId,
    name: outName,
    mimeType: outMime,
    size: blob.getBytes().length,
    base64Data: Utilities.base64Encode(blob.getBytes())
  };
}

function cleanupDownloadedDriveFiles_(fileIds) {
  if (!Array.isArray(fileIds) || fileIds.length === 0) {
    return { ok: false, error: 'No downloaded file IDs provided.' };
  }
  const rootName = getEffectiveRootFolderName_();
  const root = ensureFolder_(rootName, null);
  const rootId = root.getId();
  const token = ScriptApp.getOAuthToken();
  var deletedCount = 0;
  var trashedCount = 0;
  var freedBytes = 0;
  var errors = [];

  for (var i = 0; i < fileIds.length; i++) {
    var cleanId = String(fileIds[i] || '').trim();
    if (!cleanId) continue;
    try {
      var file = DriveApp.getFileById(cleanId);
      if (!isFileInsideAppRoot_(file, rootId)) {
        errors.push(cleanId + ': outside ' + rootName);
        continue;
      }
      var size = Number(file.getSize() || 0);
      var removedPermanently = false;
      try {
        var delRes = UrlFetchApp.fetch(
          'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(cleanId) + '?supportsAllDrives=true',
          {
            method: 'delete',
            headers: { Authorization: 'Bearer ' + token },
            muteHttpExceptions: true
          }
        );
        var code = delRes.getResponseCode();
        if (code === 200 || code === 204 || code === 404) {
          removedPermanently = true;
          deletedCount++;
          freedBytes += size;
        }
      } catch (restErr) {
        removedPermanently = false;
      }

      if (!removedPermanently) {
        file.setTrashed(true);
        if (typeof Drive !== 'undefined' && Drive.Files && typeof Drive.Files.remove === 'function') {
          try {
            Drive.Files.remove(cleanId);
            deletedCount++;
            freedBytes += size;
            removedPermanently = true;
          } catch (advErr) {
            trashedCount++;
          }
        } else {
          trashedCount++;
        }
      }
    } catch (err) {
      errors.push(cleanId + ': ' + String(err));
    }
  }

  Utilities.sleep(400);
  const listing = listAppDriveFolders_();
  return {
    ok: errors.length === 0 || deletedCount > 0 || trashedCount > 0,
    deletedCount: deletedCount,
    trashedCount: trashedCount,
    freedBytes: freedBytes,
    errors: errors,
    quota: listing.quota,
    listing: listing
  };
}

function handleRoleLogin_(identifier, password) {
  const props = PropertiesService.getScriptProperties();
  const saUser = props.getProperty('SUPER_ADMIN_USERNAME');
  const saHash = props.getProperty('SUPER_ADMIN_HASH');
  const saPhone = props.getProperty('SUPER_ADMIN_PHONE') || '';
  const inputHash = sha256Hex_(String(password || ''));
  if (saUser && String(identifier || '').trim().toLowerCase() === String(saUser).trim().toLowerCase() && inputHash === String(saHash || '').trim()) {
    return { ok: true, role: 'super_admin', full_name: 'Super Administrator', id: 'SUPER-ADMIN', phone_number: saPhone };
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
      if (row.role === 'landowner' && String(row.ds_approved).toLowerCase() === 'false') {
        return { ok: false, error: 'Landowner access awaits Divisional Secretary approval.' };
      }
      var phone = String(row.phone_number || '').trim();
      var linked = [];
      try { if (row.linked_parcel_ids) linked = JSON.parse(String(row.linked_parcel_ids)); } catch (e) {}
      return {
        ok: true,
        role: row.role,
        full_name: row.full_name,
        id: row.id,
        nic_number: row.nic_number || row.username,
        phone_number: phone,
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
    phone_number: payload.phone_number || '',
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
      phone_number: row.phone_number || '',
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

function handleUpdateUserPhone_(userId, phoneNumber) {
  return updateRowById_('Users', userId, { phone_number: String(phoneNumber || '').trim(), updated_at: new Date().toISOString() });
}

function handleUpdateUserPassword_(userId, newPassword, requesterRole) {
  var cleanPass = String(newPassword || '');
  if (cleanPass.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Users');
  if (!sheet) return { ok: false, error: 'Users sheet not initialized' };
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return { ok: false, error: 'User not found' };
  const headers = data[0];
  for (var i = 1; i < data.length; i++) {
    var row = {};
    headers.forEach(function(h, idx) { row[h] = data[i][idx]; });
    if (String(row.id) === String(userId)) {
      if (row.role === 'super_admin' && requesterRole !== 'super_admin') {
        return { ok: false, error: 'User not found' };
      }
      return updateRowById_('Users', userId, {
        password_hash: sha256Hex_(cleanPass),
        updated_at: new Date().toISOString()
      });
    }
  }
  return { ok: false, error: 'User not found' };
}

function readAccessRequestRowById_(requestId) {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Access_Requests');
  if (!sheet) return null;
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return null;
  const headers = data[0];
  for (var i = 1; i < data.length; i++) {
    var obj = {};
    headers.forEach(function(h, idx) { obj[h] = data[i][idx]; });
    if (String(obj.id).trim() === String(requestId).trim()) return obj;
  }
  return null;
}

function parseAuditJson_(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try { return JSON.parse(String(raw)); } catch (e) { return []; }
}

function handleSubmitAccessRequest_(payload) {
  const reqId = 'REQ-' + Date.now();
  const now = new Date().toISOString();
  const regType = payload.registration_type === 'foreign' ? 'foreign' : 'local';
  const audit = [{
    id: 'AUD-' + Date.now(),
    stage: 'submitted',
    action: regType === 'foreign' ? 'Foreign Landowner Application Submitted' : 'Local Landowner Application Submitted',
    actor_name: payload.full_name || '',
    actor_role: 'Applicant',
    timestamp: now,
    note: 'Parcel: ' + (payload.parcel_number || '')
  }];
  appendNonDestructive_('Access_Requests', {
    id: reqId,
    registration_type: regType,
    nic_number: payload.nic_number || '',
    passport_number: payload.passport_number || '',
    full_name: payload.full_name || '',
    parcel_number: payload.parcel_number || '',
    contact_number: payload.contact_number || '',
    email: payload.email || '',
    residential_address: payload.residential_address || '',
    request_note: payload.request_note || '',
    otp_verified: false,
    otp_channel: '',
    otp_verified_at: '',
    nic_front_name: payload.nic_front_name || '',
    nic_front_url: payload.nic_front_url || '',
    nic_back_name: payload.nic_back_name || '',
    nic_back_url: payload.nic_back_url || '',
    passport_doc_name: payload.passport_doc_name || '',
    passport_doc_url: payload.passport_doc_url || '',
    embassy_doc_name: payload.embassy_doc_name || '',
    embassy_doc_url: payload.embassy_doc_url || '',
    deed_doc_name: payload.deed_doc_name || '',
    deed_doc_url: payload.deed_doc_url || '',
    survey_plan_doc_name: payload.survey_plan_doc_name || '',
    survey_plan_doc_url: payload.survey_plan_doc_url || '',
    verification_method: payload.verification_method || '',
    verification_ref: payload.verification_ref || '',
    lawyer_name: payload.lawyer_name || '',
    verification_doc_name: payload.verification_doc_name || '',
    verification_doc_url: payload.verification_doc_url || '',
    identity_verified: false,
    verified_by: '',
    verified_at: '',
    verification_note: '',
    video_check_status: regType === 'foreign' ? 'pending' : (payload.video_check_date ? 'scheduled' : 'not_required'),
    video_check_date: payload.video_check_date || '',
    video_check_platform: payload.video_check_platform || '',
    video_check_note: '',
    video_verified_by: '',
    workflow_stage: 'submitted',
    initial_verified: false,
    land_officer_recommended: false,
    ds_final_approved: false,
    audit_log_json: JSON.stringify(audit),
    status: 'pending',
    reviewed_by: '',
    reviewed_at: '',
    created_at: now
  });
  return { ok: true, request: { id: reqId } };
}

function handleVerifyAccessRequest_(payload) {
  const existing = readAccessRequestRowById_(payload.requestId) || {};
  const now = new Date().toISOString();
  const audit = parseAuditJson_(existing.audit_log_json);
  audit.push({
    id: 'AUD-' + Date.now(),
    stage: 'identity_verified',
    action: 'Legal Proof Verified (' + (payload.verification_method || 'Legal Proof') + ')',
    actor_name: payload.verified_by || 'Officer',
    actor_role: 'Officer',
    timestamp: now,
    note: payload.verification_note || ''
  });
  return updateRowById_('Access_Requests', payload.requestId, {
    verification_method: payload.verification_method || '',
    verification_ref: payload.verification_ref || '',
    lawyer_name: payload.lawyer_name || '',
    verification_doc_name: payload.verification_doc_name || '',
    verification_doc_url: payload.verification_doc_url || '',
    verification_note: payload.verification_note || '',
    identity_verified: payload.identity_verified !== false,
    verified_by: payload.verified_by || '',
    verified_at: now,
    audit_log_json: JSON.stringify(audit)
  });
}

function handleWorkflowAccessRequest_(payload) {
  const existing = readAccessRequestRowById_(payload.requestId) || {};
  const now = new Date().toISOString();
  const audit = parseAuditJson_(existing.audit_log_json);
  const step = payload.step_action;
  const actorName = payload.actor_name || 'Officer';
  const actorRole = payload.actor_role || 'Officer';

  if (step === 'initial_verify') {
    audit.push({ id: 'AUD-' + Date.now(), stage: 'initial_verified', action: 'Stage 2: Initial Verification Completed', actor_name: actorName, actor_role: actorRole, timestamp: now, note: 'Video: ' + (payload.video_check_status || 'not_required') + ' · ' + (payload.initial_verification_report || '') });
    return updateRowById_('Access_Requests', payload.requestId, {
      video_check_status: payload.video_check_status || existing.video_check_status || 'not_required',
      video_check_date: payload.video_check_date || existing.video_check_date || '',
      video_check_platform: payload.video_check_platform || existing.video_check_platform || '',
      video_check_note: payload.video_check_note || existing.video_check_note || '',
      video_verified_by: payload.video_check_status === 'passed' ? actorName : existing.video_verified_by || '',
      initial_verified: true,
      identity_verified: true,
      verified_by: existing.verified_by || actorName,
      verified_at: existing.verified_at || now,
      initial_verified_by: actorName,
      initial_verified_role: actorRole,
      initial_verified_at: now,
      initial_verification_report: payload.initial_verification_report || '',
      workflow_stage: 'initial_verified',
      audit_log_json: JSON.stringify(audit)
    });
  }

  if (step === 'recommend') {
    audit.push({ id: 'AUD-' + Date.now(), stage: 'recommended', action: 'Stage 3: Land Officer Recommendation Submitted', actor_name: actorName, actor_role: actorRole, timestamp: now, note: payload.land_officer_recommendation || '' });
    return updateRowById_('Access_Requests', payload.requestId, {
      land_officer_recommended: true,
      land_officer_name: actorName,
      land_officer_role: actorRole,
      land_officer_at: now,
      land_officer_recommendation: payload.land_officer_recommendation || '',
      workflow_stage: 'recommended',
      audit_log_json: JSON.stringify(audit)
    });
  }

  if (step === 'ds_approve') {
    audit.push({ id: 'AUD-' + Date.now(), stage: 'ds_approved', action: 'Stage 4: Divisional Secretary Final Administrative Approval', actor_name: actorName, actor_role: actorRole, timestamp: now, note: payload.ds_final_note || '' });
    return updateRowById_('Access_Requests', payload.requestId, {
      ds_final_approved: true,
      ds_final_by: actorName,
      ds_final_role: actorRole,
      ds_final_at: now,
      ds_final_note: payload.ds_final_note || '',
      status: 'approved',
      reviewed_by: actorName,
      reviewed_at: now,
      workflow_stage: 'ds_approved',
      audit_log_json: JSON.stringify(audit)
    });
  }

  if (step === 'activate') {
    const userRes = handleCreateUser_({
      username: existing.nic_number || existing.passport_number || existing.email || payload.requestId,
      nic_number: existing.nic_number || existing.passport_number || '',
      phone_number: payload.phone_number || existing.contact_number || '',
      full_name: existing.full_name || '',
      role: 'landowner',
      password: payload.password || '',
      ds_approved: true,
      linked_parcel_ids: payload.linked_parcel_ids || []
    });
    if (existing.email && String(existing.email).indexOf('@') > 0) {
      MailApp.sendEmail({
        to: String(existing.email).trim(),
        subject: 'Matara DS Land Acquisition - User Account Activated',
        body: 'Dear ' + (existing.full_name || 'Landowner') + ',\\n\\nYour administrative Landowner portal account (' + (existing.nic_number || existing.passport_number) + ') has been approved and activated by the Matara Divisional Secretariat.\\n\\nImportant Legal Notice: Account registration is an administrative facility only and does NOT confirm legal ownership or lawful inheritance under the Land Acquisition Act No. 9 of 1950 (Sections 9 & 10).'
      });
    }
    audit.push({ id: 'AUD-' + Date.now(), stage: 'account_activated', action: 'Stage 5: Landowner Account Activated', actor_name: actorName, actor_role: actorRole, timestamp: now, note: 'Ref: ' + (payload.approval_ref || payload.requestId) });
    return updateRowById_('Access_Requests', payload.requestId, {
      workflow_stage: 'account_activated',
      activated_user_id: userRes.id || '',
      activated_by: actorName,
      activated_at: now,
      notification_sent_at: now,
      notification_channel: existing.email ? 'Email' : 'SMS / Office Dispatch',
      audit_log_json: JSON.stringify(audit)
    });
  }

  if (step === 'reject') {
    audit.push({ id: 'AUD-' + Date.now(), stage: 'rejected', action: 'Application Rejected', actor_name: actorName, actor_role: actorRole, timestamp: now, note: payload.note || '' });
    return updateRowById_('Access_Requests', payload.requestId, {
      status: 'rejected',
      workflow_stage: 'rejected',
      reviewed_by: actorName,
      reviewed_at: now,
      ds_final_note: payload.note || '',
      audit_log_json: JSON.stringify(audit)
    });
  }

  return { ok: false, error: 'Unknown workflow action' };
}

function handleListAccessRequests_() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Access_Requests');
  if (!sheet) return { ok: true, requests: [] };
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return { ok: true, requests: [] };
  const headers = data[0];
  const boolFields = ['identity_verified','otp_verified','initial_verified','land_officer_recommended','ds_final_approved'];
  const requests = data.slice(1).map(function(r) {
    var obj = {};
    headers.forEach(function(h, idx) {
      var val = r[idx];
      var nh = normName_(h);
      if (boolFields.indexOf(nh) !== -1) {
        obj[h] = val === true || String(val).toLowerCase() === 'true';
      } else if (nh === 'audit_log_json') {
        obj.audit_log = parseAuditJson_(val);
      } else {
        obj[h] = val;
      }
    });
    if (!obj.registration_type) obj.registration_type = 'local';
    if (!obj.workflow_stage) obj.workflow_stage = obj.status === 'approved' ? 'ds_approved' : (obj.status === 'rejected' ? 'rejected' : 'submitted');
    return obj;
  });
  return { ok: true, requests: requests };
}

function handleUpdateAccessRequest_(requestId, status, reviewedBy) {
  return updateRowById_('Access_Requests', requestId, { status: status, reviewed_by: reviewedBy || '', reviewed_at: new Date().toISOString() });
}

function handleSendCitizenEmail_(payload) {
  const to = String(payload.to || '').trim();
  if (!to) return { ok: false, error: 'Recipient email is required' };
  MailApp.sendEmail({
    to: to,
    subject: String(payload.subject || 'Matara DS Land Acquisition Response'),
    body: String(payload.textBody || ''),
    htmlBody: String(payload.htmlBody || payload.textBody || '')
  });
  if (payload.submissionId) {
    updateRowById_('citizen_submissions', payload.submissionId, {
      email_sent_at: new Date().toISOString(),
      email_sent_to: to
    });
  }
  return { ok: true, sentTo: to };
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
