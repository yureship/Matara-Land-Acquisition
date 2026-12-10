import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  RefreshCw,
  Sheet,
  Upload,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import type {
  DriveMediaItem,
  LandParcel,
  Language,
  ParcelGisMeta,
} from '../types/landAcquisition';
import {
  ensureDriveFolderStructure,
  fetchDriveQuota,
  uploadFileToDriveFolder,
  uploadMediaViaAppsScript,
  type DriveFolderBundle,
  type DriveQuotaInfo,
} from '../services/googleWorkspace';

interface DriveMediaAndStorageViewProps {
  lang: Language;
  parcels: LandParcel[];
  gisMap: Record<string, ParcelGisMeta>;
  selectedParcelId: string | null;
  onSelectParcel: (parcelId: string) => void;
  onAddMedia: (parcelId: string, item: DriveMediaItem) => void;
  workspaceToken: string | null;
  workspaceEmail: string | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  spreadsheetInput: string;
  onSpreadsheetInputChange: (val: string) => void;
  onSyncFromGoogleSheet: () => Promise<void>;
  gasUrlInput: string;
  onGasUrlInputChange: (val: string) => void;
  onSyncFromAppsScript: () => Promise<void>;
  sheetSyncStatus: string | null;
  driveQuota: DriveQuotaInfo | null;
  onUpdateDriveQuota: (q: DriveQuotaInfo) => void;
  driveFolders: DriveFolderBundle | null;
  onUpdateDriveFolders: (f: DriveFolderBundle) => void;
  canEdit: boolean;
}

export function DriveMediaAndStorageView({
  lang,
  parcels,
  gisMap,
  selectedParcelId,
  onSelectParcel,
  onAddMedia,
  workspaceToken,
  workspaceEmail,
  onGoogleSignIn,
  onGoogleSignOut,
  spreadsheetInput,
  onSpreadsheetInputChange,
  onSyncFromGoogleSheet,
  gasUrlInput,
  onGasUrlInputChange,
  onSyncFromAppsScript,
  sheetSyncStatus,
  driveQuota,
  onUpdateDriveQuota,
  driveFolders,
  onUpdateDriveFolders,
  canEdit,
}: DriveMediaAndStorageViewProps) {
  const [uploadCategory, setUploadCategory] = useState<'survey_plan' | 'before_photo' | 'after_photo'>('before_photo');
  const [uploadNotes, setUploadNotes] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [confirmUploadModal, setConfirmUploadModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const selectedParcel = useMemo(
    () => parcels.find((p) => p.id === selectedParcelId) || parcels[0] || null,
    [parcels, selectedParcelId]
  );

  const mediaList = selectedParcel ? gisMap[selectedParcel.id]?.media || [] : [];
  const beforePhotos = mediaList.filter((m) => m.category === 'before_photo');
  const afterPhotos = mediaList.filter((m) => m.category === 'after_photo');
  const surveyPlans = mediaList.filter((m) => m.category === 'survey_plan');

  const handleRefreshQuotaAndFolders = async () => {
    if (!workspaceToken) return;
    setBusy(true);
    setUploadErr(null);
    try {
      const [quota, folders] = await Promise.all([
        fetchDriveQuota(workspaceToken),
        ensureDriveFolderStructure(workspaceToken),
      ]);
      onUpdateDriveQuota(quota);
      onUpdateDriveFolders(folders);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Unable to check Google Drive');
    } finally {
      setBusy(false);
    }
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setUploadErr(null);
    setUploadSuccess(null);
    if (workspaceToken || gasUrlInput.trim()) {
      setConfirmUploadModal(true);
    } else {
      void commitUpload(file, false);
    }
  };

  const commitUpload = async (file: File, toGoogleDrive: boolean) => {
    if (!selectedParcel) return;
    setBusy(true);
    setUploadErr(null);
    try {
      const targetFolderName =
        uploadCategory === 'survey_plan' ? 'Survey_Plans' : 'Parcel_Before_After_Photos';

      let driveFileId: string | undefined;
      let webViewLink: string | undefined;

      if (toGoogleDrive && workspaceToken) {
        let folders = driveFolders;
        if (!folders) {
          folders = await ensureDriveFolderStructure(workspaceToken);
          onUpdateDriveFolders(folders);
        }
        const folderId =
          uploadCategory === 'survey_plan' ? folders.surveyPlansFolderId : folders.photosFolderId;
        const stampedName = `${selectedParcel.parcel_number.replace(/\//g, '_')}_${uploadCategory}_${file.name}`;
        const uploaded = await uploadFileToDriveFolder(
          workspaceToken,
          folderId,
          stampedName,
          file.type || 'application/octet-stream',
          file
        );
        driveFileId = uploaded.id;
        webViewLink = uploaded.webViewLink;
        const freshQuota = await fetchDriveQuota(workspaceToken);
        onUpdateDriveQuota(freshQuota);
      } else if (toGoogleDrive && gasUrlInput.trim()) {
        const stampedName = `${selectedParcel.parcel_number.replace(/\//g, '_')}_${uploadCategory}_${file.name}`;
        const uploaded = await uploadMediaViaAppsScript(
          gasUrlInput.trim(),
          uploadCategory,
          stampedName,
          file.type || 'application/octet-stream',
          file
        );
        driveFileId = uploaded.id;
        webViewLink = uploaded.url;
      }

      let previewDataUrl: string | undefined;
      if (file.type.startsWith('image/')) {
        previewDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
      }

      onAddMedia(selectedParcel.id, {
        id: `MED-${Date.now()}`,
        name: file.name,
        category: uploadCategory,
        folderName: targetFolderName,
        driveFileId,
        webViewLink,
        previewDataUrl,
        uploadedAt: new Date().toISOString().slice(0, 10),
        uploadedBy: workspaceEmail || 'Matara DS Subject Officer',
        notes: uploadNotes,
      });

      setUploadSuccess(
        toGoogleDrive
          ? `Uploaded "${file.name}" to Matara_LA_System/${targetFolderName}.`
          : `Attached "${file.name}" to parcel gallery (${targetFolderName}).`
      );
      setUploadNotes('');
      setPendingFile(null);
      setConfirmUploadModal(false);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="royal-glass rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
            <div className="flex items-center gap-2">
              <Sheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(
                  lang,
                  'Google Sheets සහ Google Apps Script සම්බන්ධතාව',
                  'Google Sheets மற்றும் Apps Script இணைப்பு',
                  'Google Sheets Database & Apps Script Sync'
                )}
              </h3>
            </div>

            {workspaceToken ? (
              <div className="flex items-center gap-3 text-xs">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">{workspaceEmail}</span>
                <button
                  type="button"
                  onClick={() => void onGoogleSignOut()}
                  className="rounded-lg border border-violet-300 px-2.5 py-1 text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                >
                  {pickLang(lang, 'විසන්ධි කරන්න', 'துண்டி', 'Disconnect')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void onGoogleSignIn()}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-violet-50"
              >
                <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{pickLang(lang, 'Google ගිණුම සම්බන්ධ කරන්න', 'Google இணைக்கவும்', 'Sign in with Google')}</span>
              </button>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-violet-900 dark:text-amber-300">
                {pickLang(
                  lang,
                  'නිර්දේශිත ක්‍රමය (Cloudflare + GitHub): Google Apps Script Web App URL',
                  'பரிந்துரைக்கப்பட்ட முறை: Google Apps Script Web App URL',
                  'Recommended Serverless Link (Cloudflare + GitHub): Google Apps Script Web App URL'
                )}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={gasUrlInput}
                  onChange={(e) => onGasUrlInputChange(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="flex-1 rounded-xl border border-violet-200 bg-white/90 px-3 py-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <button
                  type="button"
                  disabled={!gasUrlInput.trim()}
                  onClick={() => void onSyncFromAppsScript()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-40"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {pickLang(lang, 'GAS හරහා දත්ත ලබාගන්න', 'GAS மூலம் இணை', 'Sync via Apps Script')}
                </button>
              </div>
            </div>

            <div className="border-t border-violet-200/60 pt-3 dark:border-violet-800">
              <p className="mb-1.5 text-xs text-violet-700/80 dark:text-violet-300">
                {pickLang(
                  lang,
                  'විකල්ප: Google Sheet ID / URL (Google OAuth සමඟ)',
                  'மாற்று: Google Sheet ID / URL',
                  'Optional Direct Google Sheet URL / ID (with Google OAuth)'
                )}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={spreadsheetInput}
                  onChange={(e) => onSpreadsheetInputChange(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="flex-1 rounded-xl border border-violet-200 bg-white/90 px-3 py-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <button
                  type="button"
                  disabled={!workspaceToken || !spreadsheetInput.trim()}
                  onClick={() => void onSyncFromGoogleSheet()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-300 px-4 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-50 disabled:opacity-40 dark:border-violet-700 dark:text-violet-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {pickLang(lang, 'Sheet දත්ත ලබාගන්න', 'Sheet தரவு பெறு', 'Read Sheet Data')}
                </button>
              </div>
            </div>

            {sheetSyncStatus && <p className="text-xs font-semibold text-violet-800 dark:text-amber-300">{sheetSyncStatus}</p>}
          </div>
        </div>

        {/* Google Drive 5GB Remaining Monitor */}
        <div className="royal-glass rounded-2xl p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-violet-700 dark:text-amber-400" />
              <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(lang, 'Google Drive ධාරිතාව (5GB අනතුරු ඇඟවීම)', 'Google Drive சேமிப்பு (5GB எச்சரிக்கை)', 'Google Drive Storage & 5GB Warning')}
              </h3>
            </div>
            {workspaceToken && (
              <button
                type="button"
                onClick={() => void handleRefreshQuotaAndFolders()}
                disabled={busy}
                className="text-xs font-semibold text-violet-700 hover:underline dark:text-amber-300"
              >
                {pickLang(lang, 'පරීක්ෂා කරන්න', 'சரிபார்', 'Check Quota')}
              </button>
            )}
          </div>

          {driveQuota ? (
            <div className="space-y-3 text-xs">
              {driveQuota.isLowSpaceWarning && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-rose-900 dark:border-rose-700/50 dark:bg-rose-950/60 dark:text-rose-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <div>
                    <p className="font-bold">
                      {pickLang(
                        lang,
                        'අවවාදයයි: Google Drive ඉතිරි අවකාශය 5GB ට වඩා අඩුයි!',
                        'எச்சரிக்கை: Google Drive இடம் 5 GB க்கும் குறைவு!',
                        'Warning: Less than 5 GB remaining in Google Drive!'
                      )}
                    </p>
                    <p className="mt-0.5 tabular-nums">
                      Remaining: {driveQuota.remainingGb} GB / {driveQuota.totalGb} GB
                    </p>
                  </div>
                </div>
              )}

              <div className="flex justify-between text-violet-800 tabular-nums dark:text-violet-200">
                <span>Used: {driveQuota.usedGb} GB</span>
                <span>{driveQuota.isUnlimited ? 'Unlimited Storage' : `Remaining: ${driveQuota.remainingGb} GB`}</span>
              </div>
              {!driveQuota.isUnlimited && driveQuota.totalGb > 0 && (
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-violet-100 dark:bg-violet-950">
                  <div
                    className={`h-full transition-all ${driveQuota.isLowSpaceWarning ? 'bg-rose-600' : 'bg-gradient-to-r from-violet-600 to-amber-500'}`}
                    style={{ width: `${Math.min(100, Math.round((driveQuota.usedGb / driveQuota.totalGb) * 100))}%` }}
                  />
                </div>
              )}

              {driveFolders && (
                <div className="space-y-1 border-t border-violet-200/70 pt-2 text-[11px] text-violet-800 dark:border-violet-800 dark:text-violet-200">
                  <p className="flex items-center gap-1.5 font-medium">
                    <FolderOpen className="h-3.5 w-3.5 text-amber-600" /> Matara_LA_System / Survey_Plans
                  </p>
                  <p className="flex items-center gap-1.5 font-medium">
                    <FolderOpen className="h-3.5 w-3.5 text-amber-600" /> Matara_LA_System / Parcel_Before_After_Photos
                  </p>
                  <p className="flex items-center gap-1.5 font-medium">
                    <FolderOpen className="h-3.5 w-3.5 text-amber-600" /> Matara_LA_System / Project_Gazettes
                  </p>
                  <p className="flex items-center gap-1.5 font-medium">
                    <FolderOpen className="h-3.5 w-3.5 text-amber-600" /> Matara_LA_System / Monthly_Backups
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-violet-700/80 dark:text-violet-300">
              {pickLang(
                lang,
                'Apps Script හෝ Google සම්බන්ධ කළ පසු Drive ෆෝල්ඩර (Survey_Plans, Parcel_Before_After_Photos, Monthly_Backups) සහ 5GB අනතුරු ඇඟවීම ස්වයංක්‍රීයව ක්‍රියාත්මක වේ.',
                'Apps Script அல்லது Google இணைத்த பின் 5GB எச்சரிக்கை தானாக இயங்கும்.',
                'Sync via Apps Script or Google Sign-In to automatically monitor the 5 GB storage alert and separate Drive folders.'
              )}
            </p>
          )}
        </div>
      </div>

      {/* Upload Plans & Before/After Photos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="royal-glass rounded-2xl p-5 lg:col-span-4">
          <div className="mb-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
            <h4 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(lang, 'පිඹුරු හා පෙර/පසු ඡායාරූප උඩුගත කිරීම', 'வரைபடம் & புகைப்படம் பதிவேற்றம்', 'Upload Plans & Before/After Images')}
            </h4>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'අදාළ බිම් කොටස', 'காணித் துண்டு', 'Target Parcel')}
              </label>
              <select
                value={selectedParcel?.id || ''}
                onChange={(e) => onSelectParcel(e.target.value)}
                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                {parcels.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.parcel_number} · {p.GnDivision}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'Drive ෆෝල්ඩරය සහ වර්ගය', 'கோப்புறை & வகை', 'Drive Folder & Category')}
              </label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as 'survey_plan' | 'before_photo' | 'after_photo')}
                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="survey_plan">Survey Plan (Advance Tracing / PP / Final) → Survey_Plans</option>
                <option value="before_photo">Before Acquisition Photo (පෙර තත්ත්වය) → Parcel_Before_After_Photos</option>
                <option value="after_photo">After Acquisition Photo (පසු තත්ත්වය) → Parcel_Before_After_Photos</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'සටහන / පිඹුරු යොමුව', 'குறிப்பு', 'Field Note / Plan Reference')}
              </label>
              <input
                type="text"
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                placeholder="PP Matara 1842"
                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
            </div>

            <label
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                canEdit
                  ? 'border-violet-300 bg-violet-50/60 hover:border-amber-500 dark:border-violet-700 dark:bg-violet-950/60'
                  : 'cursor-not-allowed border-violet-200 bg-violet-100/40 opacity-60 dark:border-violet-800 dark:bg-violet-950/30'
              }`}
            >
              <Upload className="mb-2 h-5 w-5 text-violet-700 dark:text-amber-400" />
              <span className="font-semibold text-violet-950 dark:text-white">
                {busy
                  ? pickLang(lang, 'උඩුගත වෙමින්...', 'பதிவேற்றுகிறது...', 'Uploading...')
                  : pickLang(lang, 'ගොනුව තෝරන්න (PDF / JPG / PNG)', 'கோப்பைத் தேர்ந்தெடு (PDF / JPG / PNG)', 'Choose Plan PDF or Image File')}
              </span>
              {!canEdit && (
                <span className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                  {pickLang(lang, 'උඩුගත කළ හැක්කේ Subject Officer ට පමණි', 'Subject Officer மட்டுமே பதிவேற்ற முடியும்', 'Subject Officer access required')}
                </span>
              )}
              <input
                type="file"
                accept=".pdf,image/*"
                disabled={!canEdit || busy}
                onChange={handleFilePicked}
                className="hidden"
              />
            </label>

            {uploadErr && <p className="rounded-xl bg-rose-50 p-2.5 text-rose-700 dark:bg-rose-950/60 dark:text-rose-200">{uploadErr}</p>}
            {uploadSuccess && (
              <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-2.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{uploadSuccess}</span>
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="royal-glass rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-2 dark:border-amber-400/20">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-violet-700 dark:text-amber-400" />
                <h4 className="text-sm font-bold text-violet-950 dark:text-white">
                  {pickLang(lang, 'අත්පත් කර ගැනීමට පෙර සහ පසු ඡායාරූප', 'முன் & பின் புகைப்பட ஒப்பீடு', 'Before & After Acquisition Visual Comparison')}
                </h4>
              </div>
              <span className="font-mono text-xs text-violet-700 dark:text-amber-300">{selectedParcel?.parcel_number}</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-violet-200/70 bg-violet-50/60 p-3 dark:border-violet-800 dark:bg-violet-950/50">
                <p className="mb-2 text-xs font-bold text-violet-950 dark:text-white">
                  {pickLang(lang, `පෙර තත්ත්වය · ${beforePhotos.length}`, `முன்னர் நிலை · ${beforePhotos.length}`, `Before Acquisition · ${beforePhotos.length}`)}
                </p>
                {beforePhotos.length === 0 ? (
                  <p className="py-8 text-center text-xs text-violet-500">
                    {pickLang(lang, 'තවම පෙර ඡායාරූප නැත.', 'முன்னர் புகைப்படங்கள் இல்லை.', 'No before-acquisition photos uploaded yet.')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {beforePhotos.map((item) => (
                      <div key={item.id} className="overflow-hidden rounded-xl border border-violet-200 bg-white dark:border-violet-700 dark:bg-violet-900/40">
                        {item.previewDataUrl && (
                          <img src={item.previewDataUrl} alt={item.name} referrerPolicy="no-referrer" className="h-40 w-full object-cover" />
                        )}
                        <div className="flex items-center justify-between p-2 text-[11px]">
                          <span className="truncate font-semibold text-violet-950 dark:text-white">{item.name}</span>
                          {item.webViewLink && (
                            <a href={item.webViewLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-violet-700 hover:underline dark:text-amber-300">
                              Drive <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-violet-200/70 bg-violet-50/60 p-3 dark:border-violet-800 dark:bg-violet-950/50">
                <p className="mb-2 text-xs font-bold text-violet-950 dark:text-white">
                  {pickLang(lang, `පසු තත්ත්වය · ${afterPhotos.length}`, `பின்னர் நிலை · ${afterPhotos.length}`, `After Acquisition · ${afterPhotos.length}`)}
                </p>
                {afterPhotos.length === 0 ? (
                  <p className="py-8 text-center text-xs text-violet-500">
                    {pickLang(lang, 'තවම පසු ඡායාරූප නැත.', 'பின்னர் புகைப்படங்கள் இல்லை.', 'No after-acquisition photos uploaded yet.')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {afterPhotos.map((item) => (
                      <div key={item.id} className="overflow-hidden rounded-xl border border-violet-200 bg-white dark:border-violet-700 dark:bg-violet-900/40">
                        {item.previewDataUrl && (
                          <img src={item.previewDataUrl} alt={item.name} referrerPolicy="no-referrer" className="h-40 w-full object-cover" />
                        )}
                        <div className="flex items-center justify-between p-2 text-[11px]">
                          <span className="truncate font-semibold text-violet-950 dark:text-white">{item.name}</span>
                          {item.webViewLink && (
                            <a href={item.webViewLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-violet-700 hover:underline dark:text-amber-300">
                              Drive <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="royal-glass rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 border-b border-violet-200/70 pb-2 dark:border-amber-400/20">
              <FileText className="h-4 w-4 text-violet-700 dark:text-amber-400" />
              <h4 className="text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(lang, 'මැනුම් පිඹුරු ගොනු (Survey_Plans)', 'அளவைப் படங்கள் (Survey_Plans)', 'Uploaded Survey Plans (Drive: Survey_Plans)')}
              </h4>
            </div>
            {surveyPlans.length === 0 ? (
              <p className="text-xs text-violet-700 dark:text-violet-300">
                Plan Ref: {selectedParcel?.surveyPlan} · PP No: {selectedParcel?.preliminary_plan_no}.
              </p>
            ) : (
              <div className="divide-y divide-violet-100 text-xs dark:divide-violet-800/60">
                {surveyPlans.map((sp) => (
                  <div key={sp.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-semibold text-violet-950 dark:text-white">{sp.name}</p>
                      <p className="text-violet-700 dark:text-violet-300">
                        {sp.uploadedAt} · {sp.notes || 'Survey Plan'}
                      </p>
                    </div>
                    {sp.webViewLink && (
                      <a href={sp.webViewLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline dark:text-amber-300">
                        View <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {confirmUploadModal && pendingFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-violet-950/60 p-4 backdrop-blur-sm">
          <div className="royal-glass w-full max-w-md rounded-2xl p-5 shadow-2xl">
            <h4 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(lang, 'Google Drive වෙත උඩුගත කිරීම තහවුරු කරන්න', 'Google Drive பதிவேற்றத்தை உறுதிப்படுத்து', 'Confirm Google Drive Upload')}
            </h4>
            <p className="mt-2 text-xs text-violet-800 dark:text-violet-200">
              {pendingFile.name} → Matara_LA_System/{uploadCategory === 'survey_plan' ? 'Survey_Plans' : 'Parcel_Before_After_Photos'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmUploadModal(false);
                  setPendingFile(null);
                }}
                className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
              >
                {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void commitUpload(pendingFile, true)}
                className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                {busy ? '...' : pickLang(lang, 'තහවුරු කරන්න', 'உறுதிப்படுத்து', 'Confirm Upload')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
