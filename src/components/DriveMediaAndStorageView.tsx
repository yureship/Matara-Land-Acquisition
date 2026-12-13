import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderArchive,
  FolderOpen,
  HardDrive,
  Lock,
  RefreshCw,
  Search,
  Sheet,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import type {
  DriveMediaItem,
  LandParcel,
  LandPerson,
  LandProject,
  Language,
  ParcelGisMeta,
} from '../types/landAcquisition';
import {
  cleanupDriveFilesViaAppsScript,
  cleanupDriveFilesViaOAuth,
  downloadDriveFileViaAppsScript,
  downloadDriveFileViaOAuth,
  ensureDriveFolderStructure,
  fetchDriveFoldersViaAppsScript,
  fetchDriveFoldersViaOAuth,
  fetchDriveQuota,
  isValidAppsScriptUrl,
  uploadFileToDriveFolder,
  uploadMediaViaAppsScript,
  type DriveAppDirectoryListing,
  type DriveAppFileEntry,
  type DriveAppFolderSummary,
  type DriveFolderBundle,
  type DriveQuotaInfo,
} from '../services/googleWorkspace';
import { buildZipBlob, downloadBlob } from '../utils/excelExport';
import { compressBlobToTinyThumbnail, compressBytesToTinyThumbnail } from '../utils/imageThumb';

interface DriveMediaAndStorageViewProps {
  lang: Language;
  projects: LandProject[];
  parcels: LandParcel[];
  persons: LandPerson[];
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
  onArchiveDriveMedia?: (
    items: Array<{ driveFileId: string; thumbnailDataUrl?: string }>,
    zipFileName: string,
    removedFromDrive: boolean
  ) => void;
  canEdit: boolean;
  isSuperAdmin?: boolean;
  rootFolderName?: string;
}

function extractDriveFileId(item: DriveMediaItem): string {
  if (item.driveFileId?.trim()) return item.driveFileId.trim();
  const url = item.webViewLink || '';
  const pathMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (pathMatch?.[1]) return pathMatch[1];
  const qMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return qMatch?.[1] || '';
}

function isImageMediaItem(item: DriveMediaItem): boolean {
  if (item.previewDataUrl?.startsWith('data:image/')) return true;
  return /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(item.name || '');
}

function resolveImageThumbnailSrc(item: DriveMediaItem): string {
  if (item.previewDataUrl) return item.previewDataUrl;
  const driveId = extractDriveFileId(item);
  if (driveId && isImageMediaItem(item)) {
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(driveId)}&sz=w1600`;
  }
  return '';
}

function resolveDriveEmbedSrc(item: DriveMediaItem): string {
  const driveId = extractDriveFileId(item);
  return driveId ? `https://drive.google.com/file/d/${encodeURIComponent(driveId)}/preview` : '';
}

function formatBytesShort(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function sanitizeZipPathPart(name: string): string {
  return String(name || 'file').replace(/[\\:*?"<>|]/g, '_');
}

export function DriveMediaAndStorageView({
  lang,
  projects,
  parcels,
  persons,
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
  onArchiveDriveMedia,
  canEdit,
  isSuperAdmin = false,
  rootFolderName = 'Matara_LA_System',
}: DriveMediaAndStorageViewProps) {
  const [uploadCategory, setUploadCategory] = useState<'survey_plan' | 'before_photo' | 'after_photo'>('before_photo');
  const [uploadNotes, setUploadNotes] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [confirmUploadModal, setConfirmUploadModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [mediaSearch, setMediaSearch] = useState('');
  const [planScope, setPlanScope] = useState<'selected' | 'all'>('selected');
  const [previewItem, setPreviewItem] = useState<{ item: DriveMediaItem; subtitle: string } | null>(null);
  const [driveListing, setDriveListing] = useState<DriveAppDirectoryListing | null>(null);
  const [driveFoldersLoading, setDriveFoldersLoading] = useState(false);
  const [driveFolderErr, setDriveFolderErr] = useState<string | null>(null);
  const [driveCleanupSuccess, setDriveCleanupSuccess] = useState<string | null>(null);
  const [driveDownloadProgress, setDriveDownloadProgress] = useState<string | null>(null);
  const [expandedFolderKey, setExpandedFolderKey] = useState<string | null>(null);
  const [pendingDownloadCleanup, setPendingDownloadCleanup] = useState<
    | { kind: 'zip'; folders: DriveAppFolderSummary[]; zipName: string; fileCount: number; totalBytes: number }
    | { kind: 'single'; file: DriveAppFileEntry; folderKey?: string }
    | null
  >(null);
  const [removeFromDriveAfterDownload, setRemoveFromDriveAfterDownload] = useState(true);
  const [cleanupScopeMode, setCleanupScopeMode] = useState<'completed_only' | 'all_downloaded'>('completed_only');

  const parcelContextById = useMemo(() => {
    const map = new Map<
      string,
      {
        parcel: LandParcel;
        project?: LandProject;
        owners: LandPerson[];
        media: DriveMediaItem[];
        searchBlob: string;
      }
    >();

    for (const pcl of parcels) {
      const project = projects.find(
        (pr) =>
          pr.id === pcl.project_id ||
          (Boolean(pr.project_code) &&
            (pcl.project_code || '').trim().toLowerCase() === pr.project_code.trim().toLowerCase())
      );
      const pclKeys = new Set(
        [pcl.id, pcl.parcel_id, pcl.parcel_number]
          .map((k) => (k || '').trim().toLowerCase())
          .filter(Boolean)
      );
      const owners = persons.filter((per) => pclKeys.has((per.parcel_id || '').trim().toLowerCase()));
      const media = gisMap[pcl.id]?.media || [];
      const searchBlob = [
        pcl.id,
        pcl.parcel_id,
        pcl.parcel_number,
        pcl.lotNo,
        pcl.preliminary_plan_no,
        pcl.surveyPlan,
        pcl.GnDivision,
        pcl.project_code,
        project?.project_code,
        project?.project_name,
        ...owners.flatMap((o) => [o.person_name, o.nic_number, o.personal_id, o.person_id]),
        ...media.flatMap((m) => [m.name, m.notes]),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      map.set(pcl.id, { parcel: pcl, project, owners, media, searchBlob });
    }
    return map;
  }, [parcels, projects, persons, gisMap]);

  const filteredParcels = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    if (!q) return parcels;
    const tokens = q.split(/\s+/).filter(Boolean);
    return parcels.filter((pcl) => {
      const ctx = parcelContextById.get(pcl.id);
      if (!ctx) return false;
      return tokens.every((tk) => ctx.searchBlob.includes(tk));
    });
  }, [parcels, mediaSearch, parcelContextById]);

  const selectedParcel = useMemo(
    () =>
      filteredParcels.find((p) => p.id === selectedParcelId) ||
      filteredParcels[0] ||
      parcels.find((p) => p.id === selectedParcelId) ||
      parcels[0] ||
      null,
    [filteredParcels, parcels, selectedParcelId]
  );

  const mediaList = selectedParcel ? gisMap[selectedParcel.id]?.media || [] : [];
  const beforePhotos = mediaList.filter((m) => m.category === 'before_photo');
  const afterPhotos = mediaList.filter((m) => m.category === 'after_photo');
  const surveyPlans = mediaList.filter((m) => m.category === 'survey_plan');

  const allUploadedSurveyPlans = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    const items: Array<{
      item: DriveMediaItem;
      parcel: LandParcel;
      project?: LandProject;
      owners: LandPerson[];
    }> = [];

    for (const pcl of parcels) {
      const ctx = parcelContextById.get(pcl.id);
      if (!ctx) continue;
      const plans = ctx.media.filter((m) => m.category === 'survey_plan');
      for (const sp of plans) {
        if (tokens.length > 0) {
          const itemBlob = `${ctx.searchBlob} ${sp.name} ${sp.notes || ''}`.toLowerCase();
          if (!tokens.every((tk) => itemBlob.includes(tk))) continue;
        }
        items.push({
          item: sp,
          parcel: pcl,
          project: ctx.project,
          owners: ctx.owners,
        });
      }
    }
    return items;
  }, [parcels, parcelContextById, mediaSearch]);

  const hasGasConnection = isValidAppsScriptUrl(gasUrlInput);
  const canDownloadAndFreeDrive = Boolean(driveQuota?.isLowSpaceWarning);

  const driveFileClassification = useMemo(() => {
    const projectById = new Map<string, LandProject>();
    const projectByCode = new Map<string, LandProject>();
    const gazetteByFileId = new Map<string, LandProject>();
    for (const pr of projects) {
      projectById.set(pr.id, pr);
      if (pr.project_code) projectByCode.set(pr.project_code.trim().toLowerCase(), pr);
      for (const gf of pr.gazette_files || []) {
        const fid =
          gf.driveFileId ||
          gf.url?.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1] ||
          gf.url?.match(/[?&]id=([a-zA-Z0-9_-]+)/)?.[1];
        if (fid) gazetteByFileId.set(fid, pr);
      }
    }

    const mediaProjectByFileId = new Map<string, LandProject>();
    for (const pcl of parcels) {
      const pr =
        projectById.get(pcl.project_id) ||
        (pcl.project_code ? projectByCode.get(pcl.project_code.trim().toLowerCase()) : undefined);
      if (!pr) continue;
      for (const m of gisMap[pcl.id]?.media || []) {
        const fid = extractDriveFileId(m);
        if (fid) mediaProjectByFileId.set(fid, pr);
      }
    }

    const classifyFile = (file: DriveAppFileEntry, folderKey?: string): 'completed' | 'active' | 'backup' => {
      if (folderKey === 'backups') return 'completed';
      const byMedia = mediaProjectByFileId.get(file.id);
      if (byMedia) return byMedia.status === 'Completed' ? 'completed' : 'active';
      const byGazette = gazetteByFileId.get(file.id);
      if (byGazette) return byGazette.status === 'Completed' ? 'completed' : 'active';

      const lowerName = (file.name || '').toLowerCase();
      for (const pr of projects) {
        const code = (pr.project_code || '').trim().toLowerCase();
        if (code && (lowerName.startsWith(`${code}_`) || lowerName.startsWith(`${code}-`))) {
          return pr.status === 'Completed' ? 'completed' : 'active';
        }
      }
      for (const pcl of parcels) {
        const pNum = (pcl.parcel_number || '').replace(/\//g, '_').trim().toLowerCase();
        if (pNum && lowerName.startsWith(`${pNum}_`)) {
          const pr =
            projectById.get(pcl.project_id) ||
            (pcl.project_code ? projectByCode.get(pcl.project_code.trim().toLowerCase()) : undefined);
          if (pr) return pr.status === 'Completed' ? 'completed' : 'active';
        }
      }
      return 'active';
    };

    return { classifyFile };
  }, [projects, parcels, gisMap]);

  const handleRefreshQuotaAndFolders = async (silent = false) => {
    const canUseGas = isValidAppsScriptUrl(gasUrlInput);
    if (!canUseGas && !workspaceToken) return;
    setDriveFoldersLoading(true);
    if (!silent) setDriveFolderErr(null);
    try {
      if (canUseGas) {
        const listing = await fetchDriveFoldersViaAppsScript(gasUrlInput);
        setDriveListing(listing);
        if (listing.quota) onUpdateDriveQuota(listing.quota);
        setDriveFolderErr(null);
      } else if (workspaceToken) {
        const [quota, folders] = await Promise.all([
          fetchDriveQuota(workspaceToken),
          ensureDriveFolderStructure(workspaceToken),
        ]);
        onUpdateDriveQuota(quota);
        onUpdateDriveFolders(folders);
        const listing = await fetchDriveFoldersViaOAuth(workspaceToken, folders);
        setDriveListing(listing);
        setDriveFolderErr(null);
      }
    } catch (err) {
      if (!silent || err instanceof Error) {
        setDriveFolderErr(err instanceof Error ? err.message : 'Unable to inspect Google Drive folders');
      }
    } finally {
      setDriveFoldersLoading(false);
    }
  };

  useEffect(() => {
    if (hasGasConnection || workspaceToken) {
      void handleRefreshQuotaAndFolders(true);
    }
  }, [gasUrlInput, workspaceToken]);

  const fetchSingleDriveFileBytes = async (
    file: DriveAppFileEntry
  ): Promise<{ name: string; mimeType: string; bytes: Uint8Array }> => {
    if (isValidAppsScriptUrl(gasUrlInput)) {
      return downloadDriveFileViaAppsScript(gasUrlInput, file.id);
    }
    if (workspaceToken) {
      return downloadDriveFileViaOAuth(workspaceToken, file.id, file.name, file.mimeType);
    }
    throw new Error(
      pickLang(
        lang,
        'Google Drive ගොනු බාගත කිරීමට Apps Script සම්බන්ධතාව අවශ්‍ය වේ.',
        'Google Drive கோப்புகளைப் பதிவிறக்க Apps Script இணைப்பு தேவை.',
        'Apps Script Web App connection is required to download Drive folders.'
      )
    );
  };

  const runAutoDriveSpaceCleanup = async (
    downloadedFiles: Array<{ id: string; size: number; thumbnailDataUrl?: string }>,
    zipFileName: string,
    shouldRemoveFromDrive: boolean,
    scopeMode: 'completed_only' | 'all_downloaded',
    folderKeyMap?: Map<string, string>
  ) => {
    if (downloadedFiles.length === 0) return;

    // First preserve extracted tiny thumbnails even if files are kept on Drive
    const filesToDelete = shouldRemoveFromDrive
      ? downloadedFiles.filter((f) => {
          if (scopeMode === 'all_downloaded') return true;
          const folderKey = folderKeyMap?.get(f.id);
          return driveFileClassification.classifyFile(
            { id: f.id, name: '', mimeType: '', size: f.size },
            folderKey
          ) === 'completed';
        })
      : [];

    if (!shouldRemoveFromDrive || filesToDelete.length === 0) {
      onArchiveDriveMedia?.(
        downloadedFiles.map((f) => ({ driveFileId: f.id, thumbnailDataUrl: f.thumbnailDataUrl })),
        zipFileName,
        false
      );
      setDriveCleanupSuccess(
        !shouldRemoveFromDrive
          ? pickLang(
              lang,
              `ගොනු ${downloadedFiles.length}ක් සාර්ථකව බාගත කරන ලදී. Google Drive හි කිසිදු ගොනුවක් ඉවත් නොකරන ලදී.`,
              `${downloadedFiles.length} கோப்புகள் பதிவிறக்கப்பட்டன. Google Drive இலிருந்து எதுவும் நீக்கப்படவில்லை.`,
              `Downloaded ${downloadedFiles.length} file(s). No files were removed from Google Drive.`
            )
          : pickLang(
              lang,
              `ZIP ගොනුව බාගත විය! සම්පූර්ණ වූ (Completed) ව්‍යාපෘති වල ගොනු නොමැති බැවින් දැනට වැඩ කෙරෙන ව්‍යාපෘති වල ඡායාරූප/පිඹුරු/ගැසට් Drive තුළ ආරක්ෂිතව තබා ඇත.`,
              `ZIP பதிவிறக்கப்பட்டது! நிறைவடைந்த திட்ட கோப்புகள் இல்லாததால் செயலில் உள்ள கோப்புகள் Drive இல் பாதுகாப்பாக வைக்கப்பட்டுள்ளன.`,
              `ZIP downloaded! Active/ongoing project photos, survey plans, and gazettes were safely kept on Google Drive.`
            )
      );
      return;
    }

    setDriveDownloadProgress(
      pickLang(
        lang,
        `බාගත කළ ගොනු ${filesToDelete.length}ක් Google Drive වෙතින් ඉවත් කර ඉඩ ස්වයංක්‍රීයව නිදහස් කරමින් පවතී...`,
        `${filesToDelete.length} கோப்புகளை Google Drive இலிருந்து நீக்கி இடத்தை தானாக விடுவிக்கிறது...`,
        `Freeing Google Drive space for ${filesToDelete.length} selected file(s)...`
      )
    );

    let cleanupRes;
    if (isValidAppsScriptUrl(gasUrlInput)) {
      cleanupRes = await cleanupDriveFilesViaAppsScript(
        gasUrlInput,
        filesToDelete.map((f) => f.id)
      );
    } else if (workspaceToken) {
      let folders = driveFolders;
      if (!folders) {
        folders = await ensureDriveFolderStructure(workspaceToken);
        onUpdateDriveFolders(folders);
      }
      cleanupRes = await cleanupDriveFilesViaOAuth(workspaceToken, filesToDelete, folders);
    } else {
      return;
    }

    // Keep tiny thumbnails + mark cleared items as ZIP Backup Archived in Sheets/UI
    const errorIds = new Set(cleanupRes.errors.map((e) => e.split(':')[0].trim()));
    const successfullyCleared = filesToDelete.filter((f) => !errorIds.has(f.id));
    const keptFiles = downloadedFiles.filter((f) => !successfullyCleared.some((c) => c.id === f.id));
    if (keptFiles.length > 0) {
      onArchiveDriveMedia?.(
        keptFiles.map((f) => ({ driveFileId: f.id, thumbnailDataUrl: f.thumbnailDataUrl })),
        zipFileName,
        false
      );
    }
    if (successfullyCleared.length > 0) {
      onArchiveDriveMedia?.(
        successfullyCleared.map((f) => ({ driveFileId: f.id, thumbnailDataUrl: f.thumbnailDataUrl })),
        zipFileName,
        true
      );
    }

    if (cleanupRes.quota) {
      onUpdateDriveQuota(cleanupRes.quota);
    }
    if (cleanupRes.listing) {
      setDriveListing(cleanupRes.listing);
    } else {
      await handleRefreshQuotaAndFolders(true);
    }

    const totalClearedCount = cleanupRes.deletedCount + cleanupRes.trashedCount;
    const freedText = formatBytesShort(cleanupRes.freedBytes);
    const remainingText = cleanupRes.quota ? `${cleanupRes.quota.remainingGb} GB` : '';

    if (cleanupRes.deletedCount > 0) {
      setDriveCleanupSuccess(
        pickLang(
          lang,
          `ගොනු ${cleanupRes.deletedCount}ක් බාගත කර Google Drive හි ${freedText} ඉඩ ස්වයංක්‍රීයව නිදහස් කරන ලදී!${remainingText ? ` (නව ඉතිරි ඉඩ: ${remainingText})` : ''} කුඩා preview රූප හා "ZIP Backup" සටහන් App තුළ සුරැකුණි.`,
          `${cleanupRes.deletedCount} கோப்புகள் பதிவிறக்கப்பட்டு ${freedText} Google Drive இடம் தானாக விடுவிக்கப்பட்டது!`,
          `Downloaded and freed ${freedText} (${cleanupRes.deletedCount} file(s)) in Google Drive!${remainingText ? ` (Remaining: ${remainingText})` : ''} Small previews and ZIP Backup notes are preserved.`
        )
      );
    } else if (cleanupRes.trashedCount > 0) {
      setDriveCleanupSuccess(
        pickLang(
          lang,
          `ගොනු ${cleanupRes.trashedCount}ක් Google Drive Trash වෙත යවන ලදී (Drive quota නිදහස් වීමට Drive Trash හිස් කරන්න).`,
          `${cleanupRes.trashedCount} கோப்புகள் Drive Trash க்கு நகர்த்தப்பட்டன.`,
          `Moved ${cleanupRes.trashedCount} file(s) to Drive Trash (empty Google Drive Trash to reclaim quota immediately).`
        )
      );
    }

    if (cleanupRes.errors.length > 0) {
      setDriveFolderErr(
        pickLang(
          lang,
          `සමහර ගොනු ඉවත් කිරීමේදී ගැටලුවක් ඇතිවිය (${totalClearedCount}ක් ඉවත් කෙරිණි): ${cleanupRes.errors[0]}`,
          `சில கோப்புகளை நீக்குவதில் சிக்கல்: ${cleanupRes.errors[0]}`,
          `Some files could not be cleaned up automatically: ${cleanupRes.errors[0]}`
        )
      );
    }
  };

  const handleDownloadSingleDriveFile = async (
    file: DriveAppFileEntry,
    options?: { shouldRemoveFromDrive: boolean; scopeMode: 'completed_only' | 'all_downloaded'; folderKey?: string }
  ) => {
    if (!canDownloadAndFreeDrive) {
      setDriveFolderErr(
        pickLang(
          lang,
          'බාගත කිරීම අගුළු දමා ඇත: Google Drive ඉතිරි ඉඩ 5GB ට වඩා අඩු වූ (5GB අනතුරු ඇඟවීම) පසු පමණක් බාගත කළ හැක.',
          'பதிவிறக்கம் பூட்டப்பட்டுள்ளது: Google Drive மீதி 5GB க்குக் கீழ் குறைந்த பின்னரே பதிவிறக்கலாம்.',
          'Download locked: Folder downloads are enabled only after the 5 GB low-space warning is triggered.'
        )
      );
      return;
    }
    setDriveFolderErr(null);
    setDriveCleanupSuccess(null);
    setDriveDownloadProgress(
      pickLang(lang, `බාගත වෙමින්: ${file.name}...`, `பதிவிறக்குகிறது: ${file.name}...`, `Downloading ${file.name}...`)
    );
    try {
      const result = await fetchSingleDriveFileBytes(file);
      const thumb = await compressBytesToTinyThumbnail(result.bytes, result.mimeType, result.name);
      const blob = new Blob([result.bytes.buffer as ArrayBuffer], { type: result.mimeType });
      downloadBlob(blob, result.name);
      const fkMap = new Map<string, string>();
      if (options?.folderKey) fkMap.set(file.id, options.folderKey);
      const isCompleted =
        driveFileClassification.classifyFile(file, options?.folderKey) === 'completed';
      const effectiveMode =
        options?.scopeMode === 'completed_only' && !isCompleted ? 'completed_only' : 'all_downloaded';
      await runAutoDriveSpaceCleanup(
        [{ id: file.id, size: file.size || result.bytes.length, thumbnailDataUrl: thumb }],
        result.name,
        options?.shouldRemoveFromDrive ?? true,
        effectiveMode,
        fkMap
      );
      setDriveDownloadProgress(null);
    } catch (err) {
      setDriveDownloadProgress(null);
      setDriveFolderErr(err instanceof Error ? err.message : 'File download failed');
    }
  };

  const handleDownloadDriveFoldersZip = async (
    foldersToZip: DriveAppFolderSummary[],
    zipFileName: string,
    options?: { shouldRemoveFromDrive: boolean; scopeMode: 'completed_only' | 'all_downloaded' }
  ) => {
    if (!canDownloadAndFreeDrive) {
      setDriveFolderErr(
        pickLang(
          lang,
          'බාගත කිරීම අගුළු දමා ඇත: Google Drive ඉතිරි ඉඩ 5GB ට වඩා අඩු වූ (5GB අනතුරු ඇඟවීම) පසු පමණක් බාගත කළ හැක.',
          'பதிவிறக்கம் பூட்டப்பட்டுள்ளது: Google Drive மீதி 5GB க்குக் கீழ் குறைந்த பின்னரே பதிவிறக்கலாம்.',
          'Download locked: Folder downloads are enabled only after the 5 GB low-space warning is triggered.'
        )
      );
      return;
    }

    const allItems: Array<{ folderKey: string; folderName: string; file: DriveAppFileEntry }> = [];
    const folderKeyMap = new Map<string, string>();
    for (const folder of foldersToZip) {
      for (const f of folder.files) {
        allItems.push({ folderKey: folder.key, folderName: folder.name, file: f });
        folderKeyMap.set(f.id, folder.key);
      }
    }

    if (allItems.length === 0) {
      setDriveFolderErr(
        pickLang(
          lang,
          'තෝරාගත් ෆෝල්ඩරය තුළ දැනට ගොනු කිසිවක් නොමැත.',
          'தேர்ந்தெடுத்த கோப்புறையில் கோப்புகள் எதுவும் இல்லை.',
          'No files found inside the selected Google Drive folder(s).'
        )
      );
      return;
    }

    setDriveFolderErr(null);
    setDriveCleanupSuccess(null);
    const zipEntries: Array<{ name: string; data: Uint8Array }> = [];
    const downloadedFiles: Array<{ id: string; size: number; thumbnailDataUrl?: string }> = [];
    const skippedFiles: string[] = [];
    const seenPaths = new Set<string>();

    try {
      for (let i = 0; i < allItems.length; i++) {
        const { folderName, file } = allItems[i];
        setDriveDownloadProgress(
          pickLang(
            lang,
            `බාගත වෙමින් (${i + 1}/${allItems.length}): ${file.name}`,
            `பதிவிறக்கம் (${i + 1}/${allItems.length}): ${file.name}`,
            `Downloading (${i + 1}/${allItems.length}): ${file.name}`
          )
        );
        try {
          const downloaded = await fetchSingleDriveFileBytes(file);
          const thumb = await compressBytesToTinyThumbnail(downloaded.bytes, downloaded.mimeType, downloaded.name);
          const safeFolder = sanitizeZipPathPart(folderName);
          const safeName = sanitizeZipPathPart(downloaded.name);
          let entryPath = foldersToZip.length > 1 ? `${safeFolder}/${safeName}` : safeName;
          let dupIdx = 1;
          while (seenPaths.has(entryPath)) {
            const dotIdx = safeName.lastIndexOf('.');
            const uniqueName =
              dotIdx > 0
                ? `${safeName.slice(0, dotIdx)}_${dupIdx}${safeName.slice(dotIdx)}`
                : `${safeName}_${dupIdx}`;
            entryPath = foldersToZip.length > 1 ? `${safeFolder}/${uniqueName}` : uniqueName;
            dupIdx++;
          }
          seenPaths.add(entryPath);
          zipEntries.push({ name: entryPath, data: downloaded.bytes });
          downloadedFiles.push({
            id: file.id,
            size: file.size || downloaded.bytes.length,
            thumbnailDataUrl: thumb,
          });
        } catch (fileErr) {
          const reason = fileErr instanceof Error ? fileErr.message : 'Download error';
          skippedFiles.push(`${folderName}/${file.name}: ${reason}`);
        }
      }

      if (skippedFiles.length > 0) {
        const encoder = new TextEncoder();
        zipEntries.push({
          name: '_skipped_files_report.txt',
          data: encoder.encode(skippedFiles.join('\n')),
        });
      }

      if (downloadedFiles.length === 0) {
        throw new Error(skippedFiles[0] || 'No files could be downloaded.');
      }

      setDriveDownloadProgress(
        pickLang(lang, 'ZIP ගොනුව සකසමින් පවතී...', 'ZIP கோப்பு உருவாக்கப்படுகிறது...', 'Creating ZIP archive...')
      );
      const zipBlob = buildZipBlob(zipEntries);
      downloadBlob(zipBlob, zipFileName);

      await runAutoDriveSpaceCleanup(
        downloadedFiles,
        zipFileName,
        options?.shouldRemoveFromDrive ?? true,
        options?.scopeMode ?? 'completed_only',
        folderKeyMap
      );

      if (skippedFiles.length > 0) {
        setDriveFolderErr(
          pickLang(
            lang,
            `ගොනු ${skippedFiles.length}ක් බාගත කිරීමේදී මඟහැරුණු අතර ඒවා Drive වෙතින් ඉවත් නොකෙරිණි (විස්තර ZIP තුළ ඇත).`,
            `${skippedFiles.length} கோப்புகள் தவிர்க்கப்பட்டன; அவை Drive இலிருந்து நீக்கப்படவில்லை.`,
            `${skippedFiles.length} file(s) failed to download and were kept safely in Google Drive (see _skipped_files_report.txt).`
          )
        );
      }
    } catch (err) {
      setDriveFolderErr(err instanceof Error ? err.message : 'Unable to build folder ZIP');
    } finally {
      setDriveDownloadProgress(null);
    }
  };

  const executeConfirmedDownloadCleanup = async () => {
    const action = pendingDownloadCleanup;
    setPendingDownloadCleanup(null);
    if (!action) return;
    if (action.kind === 'zip') {
      await handleDownloadDriveFoldersZip(action.folders, action.zipName, {
        shouldRemoveFromDrive: removeFromDriveAfterDownload,
        scopeMode: cleanupScopeMode,
      });
    } else {
      await handleDownloadSingleDriveFile(action.file, {
        shouldRemoveFromDrive: removeFromDriveAfterDownload,
        scopeMode: cleanupScopeMode,
        folderKey: action.folderKey,
      });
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
        // Store a compact thumbnail (<= 11.5KB) so small preview survives in Google Sheets even after Drive cleanup
        previewDataUrl = await compressBlobToTinyThumbnail(file);
        if (!previewDataUrl) {
          previewDataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.readAsDataURL(file);
          });
        }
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
        {isSuperAdmin && (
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
        )}

        {/* Google Drive 5GB Remaining Monitor & Login-Free App Folder Downloads */}
        <div className={`royal-glass rounded-2xl p-5 ${isSuperAdmin ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-violet-700 dark:text-amber-400" />
              <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(lang, 'Google Drive ධාරිතාව (5GB අනතුරු ඇඟවීම)', 'Google Drive சேமிப்பு (5GB எச்சரிக்கை)', 'Google Drive Storage & 5GB Warning')}
              </h3>
            </div>
            {(hasGasConnection || workspaceToken) && (
              <button
                type="button"
                onClick={() => void handleRefreshQuotaAndFolders(false)}
                disabled={driveFoldersLoading}
                className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:underline disabled:opacity-50 dark:text-amber-300"
              >
                <RefreshCw className={`h-3 w-3 ${driveFoldersLoading ? 'animate-spin' : ''}`} />
                {pickLang(lang, 'පරීක්ෂා කරන්න', 'சரிபார்', 'Refresh Folders')}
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
            </div>
          ) : (
            <p className="text-xs text-violet-700/80 dark:text-violet-300">
              {hasGasConnection
                ? pickLang(
                    lang,
                    'Google Drive ධාරිතාව සහ ෆෝල්ඩර පරීක්ෂා කිරීමට "පරීක්ෂා කරන්න" ක්ලික් කරන්න.',
                    'Google Drive கோப்புறைகளைச் சரிபார்க்க "சரிபார்" ஐக் கிளிக் செய்க.',
                    'Click "Refresh Folders" to inspect Google Drive quota and download linked folders without Google login.'
                  )
                : pickLang(
                    lang,
                    'Google Apps Script සම්බන්ධතාව Super Admin විසින් සැකසූ පසු Google ගිණුමකින් තොරවම App Drive ෆෝල්ඩර බාගත කළ හැක.',
                    'Super Admin Apps Script இணைப்பை அமைத்த பின் Google உள்நுழைவு இன்றி கோப்புறைகளைப் பதிவிறக்கலாம்.',
                    'Once the Super Admin connects the Apps Script Web App URL, app Drive folders can be downloaded here without signing into Google.'
                  )}
            </p>
          )}

          {/* App-Linked Google Drive Folder Download Panel (Unlocked ONLY on 5GB Warning + Auto-Free Space) */}
          <div className="mt-4 space-y-2.5 border-t border-violet-200/70 pt-3 dark:border-violet-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-violet-950 dark:text-amber-200">
                <FolderArchive className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>
                  {pickLang(
                    lang,
                    'App Google Drive ෆෝල්ඩර බාගත කිරීම (5GB අනතුරු ඇඟවීමේදී පමණි)',
                    'App Google Drive கோப்புறை பதிவிறக்கம் (5GB எச்சரிக்கையின் போது மட்டும்)',
                    'App Drive Folder Backup & Auto-Cleanup (5GB Warning Only)'
                  )}
                </span>
              </div>

              {driveListing && driveListing.folders.some((f) => f.fileCount > 0) && (
                <button
                  type="button"
                  disabled={!canDownloadAndFreeDrive || Boolean(driveDownloadProgress) || driveFoldersLoading}
                  onClick={() => {
                    const foldersWithFiles = driveListing.folders.filter((f) => f.fileCount > 0);
                    const fileCount = foldersWithFiles.reduce((sum, f) => sum + f.fileCount, 0);
                    const totalBytes = foldersWithFiles.reduce((sum, f) => sum + f.totalBytes, 0);
                    const stamp = new Date().toISOString().slice(0, 10);
                    setPendingDownloadCleanup({
                      kind: 'zip',
                      folders: foldersWithFiles,
                      zipName: `${rootFolderName || 'DS_LA_System'}_${stamp}.zip`,
                      fileCount,
                      totalBytes,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-xs hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {canDownloadAndFreeDrive ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  {pickLang(lang, 'සියලුම ෆෝල්ඩර (.zip)', 'அனைத்து கோப்புறைகள் (.zip)', 'Download All (.zip)')}
                </button>
              )}
            </div>

            {!canDownloadAndFreeDrive && (
              <div className="flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50/80 px-3 py-2 text-[11px] text-violet-900 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-amber-400" />
                <span>
                  {pickLang(
                    lang,
                    'බාගත කිරීම අගුළු දමා ඇත: Google Drive ඉතිරි ධාරිතාව 5GB ට වඩා අඩු වී (5GB අනතුරු ඇඟවීම) ලැබුණු පසු පමණක් ෆෝල්ඩර බාගත කර Google Drive ඉඩ ස්වයංක්‍රීයව නිදහස් කිරීමට හැකි වේ.',
                    'பதிவிறக்கம் பூட்டப்பட்டுள்ளது: Google Drive மீதமுள்ள இடம் 5GB க்குக் கீழ் குறைந்து (5GB எச்சரிக்கை) வந்த பின் மட்டுமே பதிவிறக்கி Drive இடத்தை தானாக விடுவிக்கலாம்.',
                    'Download locked: Folder backup & auto-cleanup unlocks only after Google Drive remaining space drops to 5 GB or less (5GB Warning).'
                  )}
                </span>
              </div>
            )}

            {canDownloadAndFreeDrive && (
              <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-[11px] text-amber-950 dark:border-amber-600/50 dark:bg-amber-950/40 dark:text-amber-100">
                <p className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {pickLang(
                    lang,
                    '5GB අනතුරු ඇඟවීම සක්‍රියයි — බාගත කරන ගොනු ආරක්ෂිතව සුරැකීමේ උපදෙස්:',
                    '5GB எச்சரிக்கை செயலில் — பதிவிறக்கிய கோப்புகளை பாதுகாக்கும் வழிமுறைகள்:',
                    '5GB Warning Active — Backup Preservation & Auto-Space Recovery Guide:'
                  )}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 leading-relaxed">
                  <li>
                    {pickLang(
                      lang,
                      'බාගත කළ පසු Drive හි එම ගොනු ස්වයංක්‍රීයව ඉවත් වී Google Drive ඉඩ නැවත නිදහස් වේ.',
                      'பதிவிறக்கிய பின் அந்தக் கோப்புகள் Drive இலிருந்து தானாக நீக்கப்பட்டு இடம் விடுவிக்கப்படும்.',
                      'Once downloaded, backed-up files are automatically cleared from Google Drive to restore free space.'
                    )}
                  </li>
                  <li>
                    {pickLang(
                      lang,
                      'බාගත වූ .zip ගොනුව විවෘත කර පිඹුරු, ඡායාරූප සහ ලේඛන නිවැරදිව ඇතුළත් දැයි පළමුව පරීක්ෂා කරන්න.',
                      'பதிவிறக்கிய .zip கோப்பைத் திறந்து அனைத்து ஆவணங்களும் உள்ளதா எனச் சரிபார்க்கவும்.',
                      'Open and verify the downloaded .zip archive contains all plans, photos, and documents.'
                    )}
                  </li>
                  <li>
                    {pickLang(
                      lang,
                      'පිටපත් 2ක් තබාගන්න: කාර්යාලීය පරිගණකයේ ආරක්ෂිත ෆෝල්ඩරයක සහ බාහිර Hard Drive / Pen Drive එකක වෙනම සුරක්ෂිත කරන්න.',
                      'இரண்டு நகல்களைப் பாதுகாக்கவும்: அலுவலகக் கணினி மற்றும் வெளிப்புற Hard Drive / Pen Drive இல் சேமிக்கவும்.',
                      'Keep 2 copies: save on the office computer and a separate external Hard Drive / Pen Drive.'
                    )}
                  </li>
                  <li>
                    {pickLang(
                      lang,
                      'Google Sheet දත්ත වගු (ව්‍යාපෘති, බිම් කොටස්, වන්දි, ගෙවීම්) කිසිවක් මැකෙන්නේ නැත — Drive ගොනු පමණක් ඉඩ නිදහස් කිරීමට ඉවත් කෙරේ.',
                      'Google Sheet தரவுகள் எதுவும் நீக்கப்படாது — Drive கோப்புகள் மட்டுமே இடத்தை விடுவிக்க அகற்றப்படும்.',
                      'Google Sheet tables remain untouched — only backed-up Drive files are cleared for space.'
                    )}
                  </li>
                </ul>
              </div>
            )}

            {driveDownloadProgress && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-950 dark:border-amber-600/50 dark:bg-amber-950/50 dark:text-amber-200">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-600" />
                <span>{driveDownloadProgress}</span>
              </div>
            )}

            {driveCleanupSuccess && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-900 dark:border-emerald-700/50 dark:bg-emerald-950/50 dark:text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{driveCleanupSuccess}</span>
              </div>
            )}

            {driveFolderErr && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-900 dark:border-rose-700/50 dark:bg-rose-950/60 dark:text-rose-200">
                {driveFolderErr}
              </div>
            )}

            {driveListing ? (
              <div className="divide-y divide-violet-100 rounded-xl border border-violet-200/70 bg-white/60 dark:divide-violet-800/60 dark:border-violet-800 dark:bg-violet-950/40">
                {driveListing.folders.map((folder) => {
                  const isExpanded = expandedFolderKey === folder.key;
                  return (
                    <div key={folder.key} className="px-3 py-2 text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedFolderKey(isExpanded ? null : folder.key)}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left font-semibold text-violet-950 hover:text-violet-700 dark:text-violet-100"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                          )}
                          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span className="truncate">{folder.name}</span>
                          <span className="ml-1 shrink-0 rounded-md bg-violet-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-800 dark:bg-violet-900 dark:text-amber-200">
                            {folder.fileCount} · {formatBytesShort(folder.totalBytes)}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={!canDownloadAndFreeDrive || folder.fileCount === 0 || Boolean(driveDownloadProgress)}
                          onClick={() => {
                            const stamp = new Date().toISOString().slice(0, 10);
                            setPendingDownloadCleanup({
                              kind: 'zip',
                              folders: [folder],
                              zipName: `${folder.name}_${stamp}.zip`,
                              fileCount: folder.fileCount,
                              totalBytes: folder.totalBytes,
                            });
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-violet-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-violet-900 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-violet-700 dark:bg-violet-900/60 dark:text-amber-200"
                        >
                          {canDownloadAndFreeDrive ? <Download className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                          {pickLang(lang, 'බාගන්න (.zip)', 'பதிவிறக்கு (.zip)', 'Download (.zip)')}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="mt-2 space-y-1 border-t border-violet-100 pt-2 pl-5 dark:border-violet-800/70">
                          {folder.files.length === 0 ? (
                            <p className="text-[10px] text-violet-600 dark:text-violet-400">
                              {pickLang(lang, 'ගොනු නොමැත', 'கோப்புகள் இல்லை', 'No files in folder')}
                            </p>
                          ) : (
                            folder.files.map((f) => {
                              const statusTag = driveFileClassification.classifyFile(f, folder.key);
                              return (
                                <div key={f.id} className="flex items-center justify-between gap-2 py-0.5">
                                  <span className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-violet-800 dark:text-violet-200" title={f.name}>
                                    <span className="truncate">{f.name}</span>
                                    <span className="shrink-0 font-mono text-[10px] text-violet-500">
                                      ({formatBytesShort(f.size)})
                                    </span>
                                    <span
                                      className={`shrink-0 rounded px-1.5 py-0.2 text-[9px] font-bold ${
                                        statusTag === 'completed'
                                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
                                          : 'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-200'
                                      }`}
                                    >
                                      {statusTag === 'completed'
                                        ? pickLang(lang, 'සම්පූර්ණයි', 'நிறைவு', 'Completed')
                                        : pickLang(lang, 'සක්‍රිය', 'செயலில்', 'Active')}
                                    </span>
                                  </span>
                                  <button
                                    type="button"
                                    disabled={!canDownloadAndFreeDrive || Boolean(driveDownloadProgress)}
                                    onClick={() => setPendingDownloadCleanup({ kind: 'single', file: f, folderKey: folder.key })}
                                    className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold text-violet-700 hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-amber-300 dark:hover:bg-violet-900"
                                  >
                                    {canDownloadAndFreeDrive ? <Download className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                                    {pickLang(lang, 'බාගන්න', 'பதிவிறக்கு', 'Download')}
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              driveFolders && (
                <div className="space-y-1 text-[11px] text-violet-800 dark:text-violet-200">
                  <p className="flex items-center gap-1.5 font-medium">
                    <FolderOpen className="h-3.5 w-3.5 text-amber-600" /> {rootFolderName} / Survey_Plans
                  </p>
                  <p className="flex items-center gap-1.5 font-medium">
                    <FolderOpen className="h-3.5 w-3.5 text-amber-600" /> {rootFolderName} / Parcel_Before_After_Photos
                  </p>
                  <p className="flex items-center gap-1.5 font-medium">
                    <FolderOpen className="h-3.5 w-3.5 text-amber-600" /> {rootFolderName} / Project_Gazettes
                  </p>
                  <p className="flex items-center gap-1.5 font-medium">
                    <FolderOpen className="h-3.5 w-3.5 text-amber-600" /> {rootFolderName} / Monthly_Backups
                  </p>
                </div>
              )
            )}
          </div>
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
                {pickLang(
                  lang,
                  'පිඹුර / බිම් කොටස සොයන්න',
                  'வரைபடம் / காணி தேடல்',
                  'Search Plan / Parcel / Project / Owner'
                )}
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-violet-500" />
                <input
                  type="text"
                  value={mediaSearch}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setMediaSearch(nextVal);
                    const q = nextVal.trim().toLowerCase();
                    if (q) {
                      const tokens = q.split(/\s+/).filter(Boolean);
                      const firstMatch = parcels.find((pcl) => {
                        const ctx = parcelContextById.get(pcl.id);
                        return ctx ? tokens.every((tk) => ctx.searchBlob.includes(tk)) : false;
                      });
                      if (firstMatch && firstMatch.id !== selectedParcelId) {
                        onSelectParcel(firstMatch.id);
                      }
                    }
                  }}
                  placeholder={pickLang(
                    lang,
                    'පිඹුරු අංකය, ව්‍යාපෘති නම/කේතය, parcel_id, නම, NIC...',
                    'வரைபட எண், திட்டம், parcel_id, பெயர், NIC...',
                    'Plan No, Project Name/Code, parcel_id, Name, NIC...'
                  )}
                  className="w-full rounded-xl border border-violet-200 bg-white py-2 pr-8 pl-8 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                {mediaSearch && (
                  <button
                    type="button"
                    onClick={() => setMediaSearch('')}
                    className="absolute top-2 right-2.5 text-violet-500 hover:text-violet-800 dark:hover:text-white"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {mediaSearch.trim() && (
                <p className="mt-1 text-[11px] font-semibold text-violet-700 dark:text-amber-300">
                  {pickLang(
                    lang,
                    `ගැළපෙන බිම් කොටස්: ${filteredParcels.length} · උඩුගත කළ පිඹුරු: ${allUploadedSurveyPlans.length}`,
                    `பொருந்தும் காணிகள்: ${filteredParcels.length} · வரைபடங்கள்: ${allUploadedSurveyPlans.length}`,
                    `Matching parcels: ${filteredParcels.length} · Uploaded plans: ${allUploadedSurveyPlans.length}`
                  )}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'අදාළ බිම් කොටස', 'காணித் துண்டு', 'Target Parcel')}
              </label>
              <select
                value={selectedParcel?.id || ''}
                onChange={(e) => onSelectParcel(e.target.value)}
                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                {filteredParcels.length === 0 ? (
                  <option value="">
                    {pickLang(lang, 'ගැළපෙන බිම් කොටස් නැත', 'பொருந்தும் காணிகள் இல்லை', 'No matching parcels')}
                  </option>
                ) : (
                  filteredParcels.map((p) => {
                    const pr = parcelContextById.get(p.id)?.project;
                    const planRef = p.preliminary_plan_no || p.surveyPlan;
                    return (
                      <option key={p.id} value={p.id}>
                        {p.parcel_id || p.parcel_number}
                        {planRef ? ` · ${planRef}` : ''}
                        {p.GnDivision ? ` · ${p.GnDivision}` : ''}
                        {pr?.project_code ? ` (${pr.project_code})` : ''}
                      </option>
                    );
                  })
                )}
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
                    {beforePhotos.map((item) => {
                      const imgSrc = resolveImageThumbnailSrc(item);
                      return (
                        <div key={item.id} className="overflow-hidden rounded-xl border border-violet-200 bg-white dark:border-violet-700 dark:bg-violet-900/40">
                          {imgSrc && (
                            <button
                              type="button"
                              onClick={() => setPreviewItem({ item, subtitle: selectedParcel?.parcel_number || '' })}
                              className="block w-full text-left"
                            >
                              <img
                                src={imgSrc}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                                className="h-40 w-full object-cover transition-opacity hover:opacity-90"
                              />
                            </button>
                          )}
                          <div className="space-y-1 p-2 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-semibold text-violet-950 dark:text-white">{item.name}</span>
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPreviewItem({ item, subtitle: selectedParcel?.parcel_number || '' })}
                                  className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline dark:text-amber-300"
                                >
                                  <Eye className="h-3 w-3" /> {pickLang(lang, 'බලන්න', 'பார்', 'View')}
                                </button>
                                {item.webViewLink && (
                                  <a href={item.webViewLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-violet-700 hover:underline dark:text-amber-300">
                                    Drive <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            </div>
                            {item.archivedToZipAt && (
                              <p className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                                <FolderArchive className="h-3 w-3" />
                                {pickLang(
                                  lang,
                                  `ZIP Backup ලෙස බාගත කර ඇත (${item.archiveZipName || item.archivedToZipAt})`,
                                  `ZIP காப்பாகப் பதிவிறக்கப்பட்டது (${item.archiveZipName || item.archivedToZipAt})`,
                                  `Archived in ZIP Backup (${item.archiveZipName || item.archivedToZipAt})`
                                )}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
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
                    {afterPhotos.map((item) => {
                      const imgSrc = resolveImageThumbnailSrc(item);
                      return (
                        <div key={item.id} className="overflow-hidden rounded-xl border border-violet-200 bg-white dark:border-violet-700 dark:bg-violet-900/40">
                          {imgSrc && (
                            <button
                              type="button"
                              onClick={() => setPreviewItem({ item, subtitle: selectedParcel?.parcel_number || '' })}
                              className="block w-full text-left"
                            >
                              <img
                                src={imgSrc}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                                className="h-40 w-full object-cover transition-opacity hover:opacity-90"
                              />
                            </button>
                          )}
                          <div className="space-y-1 p-2 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-semibold text-violet-950 dark:text-white">{item.name}</span>
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPreviewItem({ item, subtitle: selectedParcel?.parcel_number || '' })}
                                  className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline dark:text-amber-300"
                                >
                                  <Eye className="h-3 w-3" /> {pickLang(lang, 'බලන්න', 'பார்', 'View')}
                                </button>
                                {item.webViewLink && (
                                  <a href={item.webViewLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-violet-700 hover:underline dark:text-amber-300">
                                    Drive <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            </div>
                            {item.archivedToZipAt && (
                              <p className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                                <FolderArchive className="h-3 w-3" />
                                {pickLang(
                                  lang,
                                  `ZIP Backup ලෙස බාගත කර ඇත (${item.archiveZipName || item.archivedToZipAt})`,
                                  `ZIP காப்பாகப் பதிவிறக்கப்பட்டது (${item.archiveZipName || item.archivedToZipAt})`,
                                  `Archived in ZIP Backup (${item.archiveZipName || item.archivedToZipAt})`
                                )}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="royal-glass rounded-2xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 pb-2.5 dark:border-amber-400/20">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-violet-700 dark:text-amber-400" />
                <h4 className="text-sm font-bold text-violet-950 dark:text-white">
                  {pickLang(lang, 'මැනුම් පිඹුරු ගොනු (Survey_Plans)', 'அளவைப் படங்கள் (Survey_Plans)', 'Uploaded Survey Plans (Drive: Survey_Plans)')}
                </h4>
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-violet-200/70 bg-violet-100/60 p-0.5 text-[11px] dark:border-violet-800 dark:bg-violet-950/60">
                <button
                  type="button"
                  onClick={() => setPlanScope('selected')}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                    planScope === 'selected' && !mediaSearch.trim()
                      ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white'
                      : 'text-violet-800 dark:text-violet-200'
                  }`}
                >
                  {pickLang(lang, 'තෝරාගත් බිම් කොටස', 'தேர்ந்தெடுத்த காணி', 'Selected Parcel')}
                </button>
                <button
                  type="button"
                  onClick={() => setPlanScope('all')}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                    planScope === 'all' || Boolean(mediaSearch.trim())
                      ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white'
                      : 'text-violet-800 dark:text-violet-200'
                  }`}
                >
                  {pickLang(
                    lang,
                    `සියලුම පිඹුරු (${allUploadedSurveyPlans.length})`,
                    `அனைத்தும் (${allUploadedSurveyPlans.length})`,
                    `All Matching (${allUploadedSurveyPlans.length})`
                  )}
                </button>
              </div>
            </div>

            {mediaSearch.trim() || planScope === 'all' ? (
              <div className="space-y-3 text-xs">
                {allUploadedSurveyPlans.length === 0 ? (
                  <div className="space-y-2">
                    <p className="text-violet-700 dark:text-violet-300">
                      {mediaSearch.trim()
                        ? pickLang(
                            lang,
                            'මෙම සෙවුමට ගැළපෙන උඩුගත කළ මැනුම් පිඹුරු ගොනු තවම නැත.',
                            'பொருந்தும் பதிவேற்றிய வரைபடக் கோப்புகள் இல்லை.',
                            'No uploaded survey plan files match this search yet.'
                          )
                        : pickLang(
                            lang,
                            'තවම කිසිදු මැනුම් පිඹුරු ගොනුවක් උඩුගත කර නැත.',
                            'பதிவேற்றிய வரைபடக் கோப்புகள் இல்லை.',
                            'No survey plan files have been uploaded yet.'
                          )}
                    </p>
                    {filteredParcels.length > 0 && (
                      <div className="divide-y divide-violet-100 rounded-xl border border-violet-200/70 bg-white/60 px-3 dark:divide-violet-800/60 dark:border-violet-800 dark:bg-violet-950/40">
                        {filteredParcels.slice(0, 12).map((pcl) => {
                          const ctx = parcelContextById.get(pcl.id);
                          return (
                            <div key={pcl.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                              <div>
                                <p className="font-mono font-bold text-violet-950 dark:text-amber-200">
                                  {pcl.parcel_id || pcl.parcel_number} · PP: {pcl.preliminary_plan_no || pcl.surveyPlan || '—'}
                                </p>
                                <p className="text-[11px] text-violet-700 dark:text-violet-300">
                                  {ctx?.project ? `${ctx.project.project_code} · ${ctx.project.project_name}` : pcl.project_code}
                                  {ctx?.owners.length
                                    ? ` · ${ctx.owners.map((o) => `${o.person_name} (${o.nic_number || '—'})`).join(', ')}`
                                    : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onSelectParcel(pcl.id)}
                                className="rounded-lg border border-violet-300 px-2.5 py-1 text-[11px] font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:text-amber-200"
                              >
                                {pickLang(lang, 'තෝරන්න', 'தேர்ந்தெடு', 'Select')}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-violet-100 dark:divide-violet-800/60">
                    {allUploadedSurveyPlans.map(({ item: sp, parcel, project, owners }) => {
                      const thumbSrc = resolveImageThumbnailSrc(sp);
                      const subtitle = `${parcel.parcel_id || parcel.parcel_number}${project ? ` · ${project.project_code}` : ''}`;
                      return (
                        <div key={`${parcel.id}-${sp.id}`} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            {thumbSrc && (
                              <button
                                type="button"
                                onClick={() => setPreviewItem({ item: sp, subtitle })}
                                className="shrink-0 overflow-hidden rounded-lg border border-violet-200 bg-white hover:opacity-90 dark:border-violet-700"
                                title={pickLang(lang, 'පිඹුර විශාල කර බලන්න', 'படத்தைப் பெரிதாக்க', 'Preview Plan Image')}
                              >
                                <img
                                  src={thumbSrc}
                                  alt={sp.name}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  }}
                                  className="h-14 w-20 object-cover"
                                />
                              </button>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold text-violet-950 dark:text-white">{sp.name}</p>
                                <span className="rounded-md bg-violet-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-900 dark:bg-violet-900 dark:text-amber-200">
                                  {parcel.parcel_id || parcel.parcel_number}
                                </span>
                                {(parcel.preliminary_plan_no || parcel.surveyPlan) && (
                                  <span className="font-mono text-[11px] text-violet-700 dark:text-violet-300">
                                    PP: {parcel.preliminary_plan_no || parcel.surveyPlan}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-violet-700 dark:text-violet-300">
                                {project ? `${project.project_code} · ${project.project_name}` : parcel.project_code || '—'}
                              </p>
                              {owners.length > 0 && (
                                <p className="mt-0.5 text-[11px] text-violet-800/90 dark:text-violet-200">
                                  {owners.map((o) => `${o.person_name} (${o.nic_number || '—'})`).join(', ')}
                                </p>
                              )}
                              <p className="mt-0.5 text-[10px] text-violet-600/90 dark:text-violet-400">
                                {sp.uploadedAt} · {sp.notes || 'Survey Plan'}
                              </p>
                              {sp.archivedToZipAt && (
                                <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                                  <FolderArchive className="h-3 w-3" />
                                  {pickLang(
                                    lang,
                                    `ZIP Backup ලෙස බාගත කර ඇත (${sp.archiveZipName || sp.archivedToZipAt})`,
                                    `ZIP காப்பாகப் பதிவிறக்கப்பட்டது (${sp.archiveZipName || sp.archivedToZipAt})`,
                                    `Archived in ZIP Backup (${sp.archiveZipName || sp.archivedToZipAt})`
                                  )}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectParcel(parcel.id)}
                              className="rounded-lg border border-violet-300 px-2.5 py-1 text-[11px] font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:text-amber-200"
                            >
                              {pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewItem({ item: sp, subtitle })}
                              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-700 to-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-95"
                            >
                              <Eye className="h-3 w-3" />
                              {pickLang(lang, 'පිඹුර බලන්න', 'படத்தைப் பார்', 'View Plan')}
                            </button>
                            {sp.webViewLink && (
                              <a
                                href={sp.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-violet-300 px-2.5 py-1 text-[11px] font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-amber-300"
                              >
                                Drive <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : surveyPlans.length === 0 ? (
              <p className="text-xs text-violet-700 dark:text-violet-300">
                Plan Ref: {selectedParcel?.surveyPlan || '—'} · PP No: {selectedParcel?.preliminary_plan_no || '—'}
              </p>
            ) : (
              <div className="divide-y divide-violet-100 text-xs dark:divide-violet-800/60">
                {surveyPlans.map((sp) => {
                  const thumbSrc = resolveImageThumbnailSrc(sp);
                  const subtitle = `${selectedParcel?.parcel_id || selectedParcel?.parcel_number || ''}`;
                  return (
                    <div key={sp.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {thumbSrc && (
                          <button
                            type="button"
                            onClick={() => setPreviewItem({ item: sp, subtitle })}
                            className="shrink-0 overflow-hidden rounded-lg border border-violet-200 bg-white hover:opacity-90 dark:border-violet-700"
                            title={pickLang(lang, 'පිඹුර විශාල කර බලන්න', 'படத்தைப் பெரிதாக்க', 'Preview Plan Image')}
                          >
                            <img
                              src={thumbSrc}
                              alt={sp.name}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = 'none';
                              }}
                              className="h-14 w-20 object-cover"
                            />
                          </button>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-violet-950 dark:text-white">{sp.name}</p>
                          <p className="text-violet-700 dark:text-violet-300">
                            {sp.uploadedAt} · {sp.notes || 'Survey Plan'}
                          </p>
                          {sp.archivedToZipAt && (
                            <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                              <FolderArchive className="h-3 w-3" />
                              {pickLang(
                                lang,
                                `ZIP Backup ලෙස බාගත කර ඇත (${sp.archiveZipName || sp.archivedToZipAt})`,
                                `ZIP காப்பாகப் பதிவிறக்கப்பட்டது (${sp.archiveZipName || sp.archivedToZipAt})`,
                                `Archived in ZIP Backup (${sp.archiveZipName || sp.archivedToZipAt})`
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewItem({ item: sp, subtitle })}
                          className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-700 to-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-95"
                        >
                          <Eye className="h-3 w-3" />
                          {pickLang(lang, 'පිඹුර බලන්න', 'படத்தைப் பார்', 'View Plan')}
                        </button>
                        {sp.webViewLink && (
                          <a href={sp.webViewLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline dark:text-amber-300">
                            Drive <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-violet-950/75 p-4 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="royal-glass flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 pb-2.5 dark:border-amber-400/20">
              <div className="min-w-0">
                <h4 className="truncate text-sm font-bold text-violet-950 dark:text-white">
                  {previewItem.item.name}
                </h4>
                <p className="text-[11px] text-violet-700 dark:text-violet-300">
                  {previewItem.subtitle ? `${previewItem.subtitle} · ` : ''}
                  {previewItem.item.uploadedAt}
                  {previewItem.item.notes ? ` · ${previewItem.item.notes}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewItem.item.webViewLink && (
                  <a
                    href={previewItem.item.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                  >
                    {pickLang(lang, 'Google Drive හි විවෘත කරන්න', 'Google Drive இல் திற', 'Open in Google Drive')}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="rounded-xl border border-violet-300 p-1.5 text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-auto rounded-xl border border-violet-200/70 bg-slate-950/5 p-2 dark:border-violet-800 dark:bg-black/40">
              {isImageMediaItem(previewItem.item) && resolveImageThumbnailSrc(previewItem.item) ? (
                <img
                  src={resolveImageThumbnailSrc(previewItem.item)}
                  alt={previewItem.item.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[74vh] w-auto rounded-lg object-contain shadow-md"
                />
              ) : resolveDriveEmbedSrc(previewItem.item) ? (
                <iframe
                  src={resolveDriveEmbedSrc(previewItem.item)}
                  title={previewItem.item.name}
                  className="h-[74vh] w-full rounded-lg border-0 bg-white"
                  allow="autoplay"
                />
              ) : (
                <div className="p-8 text-center text-xs text-violet-800 dark:text-violet-200">
                  <FileText className="mx-auto mb-2 h-8 w-8 text-violet-500" />
                  <p>
                    {previewItem.item.archivedToZipAt
                      ? pickLang(
                          lang,
                          `මෙම ගොනුව Google Drive ඉඩ නිදහස් කිරීම සඳහා ZIP Backup (${previewItem.item.archiveZipName || previewItem.item.archivedToZipAt}) ලෙස බාගත කර සුරක්ෂිත කර ඇත.`,
                          `இந்தக் கோப்பு ZIP காப்பாக (${previewItem.item.archiveZipName || previewItem.item.archivedToZipAt}) பதிவிறக்கப்பட்டுள்ளது.`,
                          `This file was archived to ZIP Backup (${previewItem.item.archiveZipName || previewItem.item.archivedToZipAt}) to free Google Drive space.`
                        )
                      : pickLang(
                          lang,
                          'මෙම ගොනුවේ පෙරදසුන ලබාගැනීමට Google Drive සම්බන්ධතාව හෝ රූප ගොනුවක් (JPG/PNG) අවශ්‍ය වේ.',
                          'இந்தக் கோப்பைப் பார்க்க Google Drive இணைப்பு அல்லது படக் கோப்பு (JPG/PNG) தேவை.',
                          'Preview requires a linked Google Drive file or an image file (JPG/PNG).'
                        )}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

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

      {pendingDownloadCleanup && (() => {
        const candidateFiles =
          pendingDownloadCleanup.kind === 'zip'
            ? pendingDownloadCleanup.folders.flatMap((fol) =>
                fol.files.map((f) => ({
                  file: f,
                  status: driveFileClassification.classifyFile(f, fol.key),
                }))
              )
            : [
                {
                  file: pendingDownloadCleanup.file,
                  status: driveFileClassification.classifyFile(
                    pendingDownloadCleanup.file,
                    pendingDownloadCleanup.folderKey
                  ),
                },
              ];
        const completedFiles = candidateFiles.filter((c) => c.status === 'completed');
        const activeFiles = candidateFiles.filter((c) => c.status !== 'completed');
        const completedBytes = completedFiles.reduce((sum, c) => sum + (c.file.size || 0), 0);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-violet-950/65 p-4 backdrop-blur-sm">
            <div className="royal-glass w-full max-w-lg rounded-2xl p-5 shadow-2xl">
              <div className="flex items-center gap-2 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                <h4 className="text-sm font-bold text-violet-950 dark:text-white">
                  {pickLang(
                    lang,
                    'බාගත කිරීම සහ Google Drive ඉඩ නිදහස් කිරීම තෝරන්න',
                    'பதிவிறக்கம் & Google Drive இடம் விடுவிப்பதைத் தேர்ந்தெடுக்கவும்',
                    'Download & Selective Google Drive Space Recovery'
                  )}
                </h4>
              </div>
              <div className="mt-3 space-y-3 text-xs text-violet-900 dark:text-violet-100">
                <p className="font-semibold">
                  {pendingDownloadCleanup.kind === 'zip'
                    ? `${pendingDownloadCleanup.zipName} (${pendingDownloadCleanup.fileCount} files · ${formatBytesShort(pendingDownloadCleanup.totalBytes)})`
                    : `${pendingDownloadCleanup.file.name} (${formatBytesShort(pendingDownloadCleanup.file.size)})`}
                </p>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-violet-300 bg-white/80 p-3 dark:border-violet-700 dark:bg-violet-950/70">
                  <input
                    type="checkbox"
                    checked={removeFromDriveAfterDownload}
                    onChange={(e) => setRemoveFromDriveAfterDownload(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-violet-400 text-violet-700 focus:ring-amber-500"
                  />
                  <span className="font-semibold text-violet-950 dark:text-white">
                    {pickLang(
                      lang,
                      'බාගත කළ පසු තෝරාගත් ගොනු Google Drive වෙතින් ඉවත් කර ඉඩ නිදහස් කරන්න',
                      'பதிவிறக்கிய பின் தேர்ந்தெடுத்த கோப்புகளை Google Drive இலிருந்து நீக்கவும்',
                      'Remove selected files from Google Drive after download to free space'
                    )}
                  </span>
                </label>

                {removeFromDriveAfterDownload && (
                  <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50/70 p-3 text-[11px] dark:border-violet-800 dark:bg-violet-950/50">
                    <label className="flex cursor-pointer items-start gap-2">
                      <input
                        type="radio"
                        name="cleanupScopeMode"
                        checked={cleanupScopeMode === 'completed_only'}
                        onChange={() => setCleanupScopeMode('completed_only')}
                        className="mt-0.5 h-3.5 w-3.5 text-violet-700"
                      />
                      <div>
                        <p className="font-bold text-emerald-900 dark:text-emerald-300">
                          {pickLang(
                            lang,
                            'සම්පූර්ණ වූ (Completed) ව්‍යාපෘති වල ගොනු පමණක් Drive වෙතින් ඉවත් කරන්න (නිර්දේශිතයි)',
                            'நிறைவடைந்த (Completed) திட்டங்களின் கோப்புகளை மட்டும் Drive இலிருந்து நீக்கு (பரிந்துரை)',
                            'Remove ONLY Completed project files from Drive (Recommended)'
                          )}
                        </p>
                        <p className="mt-0.5 text-violet-700 dark:text-violet-300">
                          {pickLang(
                            lang,
                            `ඉවත් වන ගොනු: ${completedFiles.length} (${formatBytesShort(completedBytes)}) · දැනට වැඩ කෙරෙන ව්‍යාපෘති ගොනු ${activeFiles.length}ක් Drive හි ආරක්ෂිතව තබාගැනේ.`,
                            `நீக்கப்படுபவை: ${completedFiles.length} (${formatBytesShort(completedBytes)}) · செயலில் உள்ள ${activeFiles.length} கோப்புகள் Drive இல் பாதுகாக்கப்படும்.`,
                            `Cleared: ${completedFiles.length} file(s) (${formatBytesShort(completedBytes)}) · Active files kept safely on Drive: ${activeFiles.length}`
                          )}
                        </p>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-start gap-2 border-t border-violet-200/70 pt-2 dark:border-violet-800">
                      <input
                        type="radio"
                        name="cleanupScopeMode"
                        checked={cleanupScopeMode === 'all_downloaded'}
                        onChange={() => setCleanupScopeMode('all_downloaded')}
                        className="mt-0.5 h-3.5 w-3.5 text-violet-700"
                      />
                      <div>
                        <p className="font-bold text-violet-950 dark:text-white">
                          {pickLang(
                            lang,
                            `බාගත කළ සියලුම ගොනු (${candidateFiles.length}) Drive වෙතින් ඉවත් කරන්න`,
                            `பதிவிறக்கிய அனைத்து கோப்புகளையும் (${candidateFiles.length}) Drive இலிருந்து நீக்கு`,
                            `Remove ALL downloaded files (${candidateFiles.length}) from Drive`
                          )}
                        </p>
                        <p className="mt-0.5 text-violet-700 dark:text-violet-300">
                          {pickLang(
                            lang,
                            'කුඩා thumbnail රූප සහ "ZIP Backup ලෙස බාගත කර ඇත" සටහන් App තුළ ඉතිරි වේ.',
                            'சிறிய preview படங்கள் & "ZIP Backup" குறிப்புகள் App இல் இருக்கும்.',
                            'Small image thumbnails & "Archived in ZIP Backup" notes stay visible in the app.'
                          )}
                        </p>
                      </div>
                    </label>
                  </div>
                )}

                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-950 dark:border-amber-600/50 dark:bg-amber-950/50 dark:text-amber-100">
                  <p className="font-bold">
                    {pickLang(
                      lang,
                      'ආරක්ෂිතව සුරැකීමේ උපදෙස්:',
                      'பாதுகாப்பு வழிமுறைகள்:',
                      'Important Preservation Instructions:'
                    )}
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    <li>
                      {pickLang(
                        lang,
                        'රූප ගොනු සඳහා කුඩා preview රූප හා "ZIP Backup ලෙස බාගත කර ඇත" සටහන් Google Sheet තුළ සුරැකෙන අතර KML මායිම් නොවෙනස්ව පවතී.',
                        'சிறிய preview படங்கள், "ZIP Backup" குறிப்புகள் மற்றும் KML எல்லைகள் மாறாமல் இருக்கும்.',
                        'Small thumbnails, "Archived in ZIP Backup" notes, and KML polygons remain preserved in Google Sheets.'
                      )}
                    </li>
                    <li>
                      {pickLang(
                        lang,
                        'බාගත වූ ගොනුව විවෘත කර පරීක්ෂා කිරීමෙන් පසු කාර්යාල පරිගණකයේ සහ බාහිර Hard Drive / Pen Drive එකක ආරක්ෂිතව පිටපත් කර තබන්න.',
                        'பதிவிறக்கிய கோப்பைச் சரிபார்த்த பின் அலுவலகக் கணினி மற்றும் வெளிப்புற Hard Drive இல் சேமிக்கவும்.',
                        'Verify the downloaded archive and keep backup copies on both the office PC and an external drive.'
                      )}
                    </li>
                  </ul>
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDownloadCleanup(null)}
                  className="rounded-xl border border-violet-300 px-3.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                >
                  {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => void executeConfirmedDownloadCleanup()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                >
                  <Download className="h-3.5 w-3.5" />
                  {removeFromDriveAfterDownload
                    ? pickLang(lang, 'බාගත කර Drive ඉඩ නිදහස් කරන්න', 'பதிவிறக்கி இடத்தை விடுவி', 'Download & Free Space')
                    : pickLang(lang, 'ZIP බාගත කරන්න', 'ZIP பதிவிறக்கு', 'Download ZIP Only')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
