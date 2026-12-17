import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  ClipboardCheck,
  Cloud,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  HardDrive,
  Landmark,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquarePlus,
  Moon,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Sheet,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  AuthModal,
  LoginPortalPage,
  UserManagementView,
  isSupervisoryRole,
  roleDisplayLabel,
  type AuthSessionUser,
} from './components/AuthAndUsersView';
import {
  AllRegistersWorkbench,
  DataEntryModal,
  OfficialNoticePrintModal,
  type CrudEntityType,
  type CrudModalTarget,
} from './components/DataEntryModals';
import { ParcelMapAndKmlView } from './components/ParcelMapAndKmlView';
import { DriveMediaAndStorageView } from './components/DriveMediaAndStorageView';
import { QuarterlyReportAndAlertsView } from './components/QuarterlyReportAndAlertsView';
import { AppsScriptDeploymentView } from './components/AppsScriptDeploymentView';
import { PaymentVerificationView } from './components/PaymentVerificationView';
import { PublicPortalView } from './components/PublicPortalView';
import { CitizenSubmissionsView } from './components/CitizenSubmissionsView';
import { LettersAndNoticesView, type LetterComposerSeed } from './components/LettersAndNoticesView';
import {
  FirstTimeOfficeSetupModal,
  OfficeSettingsView,
} from './components/OfficeSettingsAndWizardView';
import { StateEmblemWatermark } from './components/StateEmblemWatermark';
import { createMataraSeedDataset } from './data/mataraSeedData';
import { pickLang, stageLabel, stageResponsible, t } from './i18n/labels';
import {
  ensureDriveFolderStructure,
  fetchDriveQuota,
  initGoogleWorkspaceAuth,
  isValidAppsScriptUrl,
  loadDatasetFromAppsScript,
  loadDatasetFromGoogleSheet,
  mutateRecordInGoogleSheet,
  mutateRecordViaAppsScript,
  serializeAuditLogForSheet,
  serializeCitizenSubmissionForSheet,
  serializeCompensationForSheet,
  serializeInterestForSheet,
  serializeIssuedDocumentForSheet,
  serializeOfficeSettingsForSheet,
  serializeParcelForSheet,
  serializeParcelGisForSheet,
  serializePaymentVerificationForSheet,
  serializePersonForSheet,
  serializeProjectForSheet,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  uploadFileToDriveFolder,
  uploadMediaViaAppsScript,
  type DriveFolderBundle,
  type DriveQuotaInfo,
} from './services/googleWorkspace';
import {
  ACQUISITION_STAGES,
  BI13_SUB_STATUSES,
  COMPENSATION_STATUS_OPTIONS,
  GAZETTE_CATEGORY_OPTIONS,
  INTEREST_STATUS_OPTIONS,
  OWNERSHIP_TYPE_OPTIONS,
  PERSON_STATUS_OPTIONS,
  buildPolygonFromCentroid,
  computeSlaDueDate,
  createEmptyDataset,
  deriveParcelWorkflowAlerts,
  formatOptionByLang,
  isPerson10_1aStatus,
  isRecordSettledStatus,
  parseExtentToHectares,
  parseFlexibleDateMs,
  parseLatLngFromLocation,
  resolveParcelPoduStatus,
  resolveSubStatusDef,
  type AcquisitionStageCode,
  type AuditLogEntry,
  type BI13StatusOption,
  type CitizenSubmission,
  type DriveMediaItem,
  type GazetteCategoryCode,
  type IssuedDocumentRecord,
  type LandAcquisitionDataset,
  type LandCompensation,
  type LandInterest,
  type LandParcel,
  type LandPayment,
  type LandPerson,
  type LandProject,
  type Language,
  type LatLngPoint,
  type OfficeSettings,
  type ParcelGisMeta,
  type PaymentVerificationRecord,
  type ProjectGazetteFile,
  type ProjectStatus,
  type StatusWorkflowAlert,
  type ThemeMode,
  type UploadedDocAttachment,
  resolveOfficeSettings,
} from './types/landAcquisition';
import { buildFullDatasetWorkbook, downloadBlob } from './utils/excelExport';

type NavTab =
  | 'overview'
  | 'projects'
  | 'payment_verify'
  | 'map'
  | 'alerts'
  | 'reports'
  | 'notices_letters'
  | 'media'
  | 'submissions'
  | 'users'
  | 'office_settings'
  | 'deploy';

const LAST_BACKUP_STORAGE_KEY = 'matara_la_last_excel_backup_iso';
const THEME_STORAGE_KEY = 'matara_la_theme';
const LANG_STORAGE_KEY = 'matara_la_lang';
const DATASET_STORAGE_KEY = 'matara_la_dataset_v2';
const GAS_URL_STORAGE_KEY = 'matara_la_gas_url';
const SPREADSHEET_INPUT_STORAGE_KEY = 'matara_la_spreadsheet_input';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'si' || saved === 'ta' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'si';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  const [dataset, setDataset] = useState<LandAcquisitionDataset>(() => {
    try {
      const raw = localStorage.getItem(DATASET_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LandAcquisitionDataset;
        if (Array.isArray(parsed.Land_projects) && Array.isArray(parsed.land_parcel)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return createMataraSeedDataset();
  });

  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('parcel') || 'PCL-001';
  });
  const [inspectedProjectId, setInspectedProjectId] = useState<string | null>(null);
  const [dossierSearch, setDossierSearch] = useState('');
  const [crudModal, setCrudModal] = useState<CrudModalTarget | null>(null);
  const [noticePrintTarget, setNoticePrintTarget] = useState<{ parcel: LandParcel; person?: LandPerson | null } | null>(null);
  const [gazettePreviewTarget, setGazettePreviewTarget] = useState<{ file: ProjectGazetteFile; project: LandProject } | null>(null);
  const [attachmentPreviewTarget, setAttachmentPreviewTarget] = useState<{ title: string; attachment: UploadedDocAttachment } | null>(null);
  const [dossierGazetteType, setDossierGazetteType] = useState<GazetteCategoryCode>('38a_proviso');
  const [editingIssuedDoc, setEditingIssuedDoc] = useState<IssuedDocumentRecord | null>(null);
  const [letterSeed, setLetterSeed] = useState<LetterComposerSeed | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'All'>('All');
  const [gnFilter, setGnFilter] = useState<string>('All');
  const [stageFilter, setStageFilter] = useState<AcquisitionStageCode | 'All'>('All');
  const [phaseFilter, setPhaseFilter] = useState<number | 'All'>('All');

  // Role Auth (Bearer token kept strictly in React memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthSessionUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [officeSetupWizardOpen, setOfficeSetupWizardOpen] = useState(false);
  const [wizardDismissedForSession, setWizardDismissedForSession] = useState(false);

  // Google Workspace & Apps Script State (Token kept in memory via googleWorkspace.ts)
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [workspaceEmail, setWorkspaceEmail] = useState<string | null>(null);
  const [spreadsheetInput, setSpreadsheetInput] = useState<string>(() => {
    try {
      return localStorage.getItem(SPREADSHEET_INPUT_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [gasUrlInput, setGasUrlInput] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(GAS_URL_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim();
    } catch {
      // ignore
    }
    return String(import.meta.env.VITE_GAS_WEBAPP_URL || '').trim();
  });
  const [sheetSyncStatus, setSheetSyncStatus] = useState<string | null>(null);
  const [sheetWriteBusy, setSheetWriteBusy] = useState(false);
  const [pendingSheetMutation, setPendingSheetMutation] = useState<{
    action: 'appendRecord' | 'updateRecord' | 'deleteRecord';
    tabCandidates: string[];
    rowObject: Record<string, unknown>;
    matchCriteria?: { sheetRow?: number; matchFields?: Array<{ key: string; value: string }> };
    label: string;
  } | null>(null);
  const [driveQuota, setDriveQuota] = useState<DriveQuotaInfo | null>(null);
  const [driveFolders, setDriveFolders] = useState<DriveFolderBundle | null>(null);

  // Monthly Full Excel Backup Reminder
  const [lastBackupIso, setLastBackupIso] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // ignore storage quota errors on large attachments
    }
  }, [dataset]);

  useEffect(() => {
    try {
      if (spreadsheetInput.trim()) {
        localStorage.setItem(SPREADSHEET_INPUT_STORAGE_KEY, spreadsheetInput.trim());
      } else {
        localStorage.removeItem(SPREADSHEET_INPUT_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [spreadsheetInput]);

  useEffect(() => {
    try {
      if (gasUrlInput.trim()) {
        localStorage.setItem(GAS_URL_STORAGE_KEY, gasUrlInput.trim());
      } else {
        localStorage.removeItem(GAS_URL_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [gasUrlInput]);

  const [initialParcelFilter] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('parcel') || '';
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('parcel')) {
      setPreviewMode(true);
    }
    if (isValidAppsScriptUrl(gasUrlInput)) {
      void handleSyncFromAppsScript(true, gasUrlInput);
    }
  }, []);

  useEffect(() => {
    const unsub = initGoogleWorkspaceAuth(
      (user, token) => {
        setWorkspaceToken(token);
        setWorkspaceEmail(user.email || user.displayName || 'Google User');
      },
      () => {
        setWorkspaceToken(null);
        setWorkspaceEmail(null);
      }
    );
    return () => unsub();
  }, []);

  // Strict Role Permissions per User Requirements:
  // - ONLY Subject Officers can enter, edit, delete, and print data
  // - Administrative Officer 2 can view ALL details (read-only)
  const canMutateData = currentUser?.role === 'subject_officer';
  const canPrintData = currentUser?.role === 'subject_officer';
  const isLandowner = currentUser?.role === 'landowner';
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const canManageOfficeSettings = currentUser?.role === 'super_admin';
  const canAccessDeployTab =
    currentUser?.role === 'super_admin' || currentUser?.role === 'system_admin';

  const officeSettings = useMemo(() => resolveOfficeSettings(dataset), [dataset]);

  useEffect(() => {
    if (activeTab === 'deploy' && !canAccessDeployTab) {
      setActiveTab('overview');
    }
    if (activeTab === 'office_settings' && !canManageOfficeSettings) {
      setActiveTab('overview');
    }
  }, [activeTab, canAccessDeployTab, canManageOfficeSettings]);

  useEffect(() => {
    if (
      canManageOfficeSettings &&
      dataset.office_settings?.is_configured === false &&
      !wizardDismissedForSession
    ) {
      setOfficeSetupWizardOpen(true);
    }
  }, [canManageOfficeSettings, dataset.office_settings?.is_configured, wizardDismissedForSession]);

  useEffect(() => {
    const officeTitle =
      lang === 'si'
        ? officeSettings.office_name_si
        : lang === 'ta'
          ? officeSettings.office_name_ta || officeSettings.office_name_si
          : officeSettings.office_name_en;
    document.title = `${officeTitle} — Land Acquisition & Compensation`;
  }, [lang, officeSettings.office_name_si, officeSettings.office_name_ta, officeSettings.office_name_en]);

  useEffect(() => {
    if (!authToken || !currentUser) return;
    fetch('/api/submissions', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('application/json') ? r.json() : null))
      .then((data: { submissions?: CitizenSubmission[] } | null) => {
        if (!data?.submissions?.length) return;
        setDataset((prev) => {
          const existingMap = new Map<string, CitizenSubmission>();
          for (const s of prev.citizen_submissions || []) existingMap.set(s.id, s);
          for (const srv of data.submissions || []) existingMap.set(srv.id, srv);
          const merged = Array.from(existingMap.values()).sort((a, b) =>
            String(b.created_at || '').localeCompare(String(a.created_at || ''))
          );
          return { ...prev, citizen_submissions: merged };
        });
      })
      .catch(() => {
        // Ignore when running purely on static Cloudflare + GAS without Node backend
      });

    if (currentUser.role !== 'landowner') {
      fetch('/api/issued-documents', {
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then((r) => (r.ok && r.headers.get('content-type')?.includes('application/json') ? r.json() : null))
        .then((data: { documents?: IssuedDocumentRecord[] } | null) => {
          if (!data?.documents?.length) return;
          setDataset((prev) => {
            const docMap = new Map<string, IssuedDocumentRecord>();
            for (const d of prev.issued_documents || []) docMap.set(d.id, d);
            for (const srv of data.documents || []) docMap.set(srv.id, srv);
            const merged = Array.from(docMap.values()).sort((a, b) =>
              String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''))
            );
            return { ...prev, issued_documents: merged };
          });
        })
        .catch(() => {
          // Ignore when running purely on static Cloudflare + GAS without Node backend
        });
    }
  }, [authToken, currentUser?.id, currentUser?.role]);

  const makeAuditEntry = (
    action: string,
    module: string,
    recordId: string,
    summary: string,
    meta?: {
      project_code?: string;
      parcel_id?: string;
      person_id?: string;
      previous_value?: string;
    }
  ): AuditLogEntry => {
    const entry: AuditLogEntry = {
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      user_id: currentUser?.nic_number || currentUser?.id || currentUser?.username || 'OFFICER',
      username: currentUser?.full_name || currentUser?.username || 'Subject Officer',
      action,
      module,
      record_id: recordId,
      project_code: meta?.project_code || '',
      parcel_id: meta?.parcel_id || '',
      person_id: meta?.person_id || '',
      previous_value: meta?.previous_value || '',
      new_value: summary,
      created_at: new Date().toISOString(),
    };
    if (isValidAppsScriptUrl(gasUrlInput)) {
      void mutateRecordViaAppsScript(
        gasUrlInput,
        'appendRecord',
        'audit_logs',
        serializeAuditLogForSheet(entry),
        entry.id
      );
    } else if (workspaceToken && spreadsheetInput.trim()) {
      void mutateRecordInGoogleSheet(
        workspaceToken,
        spreadsheetInput,
        'appendRecord',
        ['audit_logs', 'audit_log', 'audit-logs', 'audit-log'],
        serializeAuditLogForSheet(entry)
      ).catch(() => {
        // Silent background audit append; keep local entry intact
      });
    }
    return entry;
  };

  const handleGoogleSignIn = async () => {
    try {
      const { user, accessToken } = await signInWithGoogleWorkspace();
      setWorkspaceToken(accessToken);
      setWorkspaceEmail(user.email || user.displayName || 'Google User');
      const [quota, folders] = await Promise.all([
        fetchDriveQuota(accessToken),
        ensureDriveFolderStructure(accessToken, officeSettings.drive_root_folder_name),
      ]);
      setDriveQuota(quota);
      setDriveFolders(folders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed';
      setSheetSyncStatus(
        msg.includes('auth/unauthorized-domain')
          ? 'Google OAuth Sign-In සඳහා මෙම Domain එක Firebase Authorized Domains වෙත එක් කළ යුතුය. ඒ වෙනුවට දකුණු පස "GAS Sync" බොත්තම භාවිතයෙන් සෘජුවම Google Sheet දත්ත Sync කළ හැක.'
          : msg
      );
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleWorkspace();
    setWorkspaceToken(null);
    setWorkspaceEmail(null);
    setDriveQuota(null);
    setDriveFolders(null);
  };

  const handleSyncFromGoogleSheet = async () => {
    if (!workspaceToken || !spreadsheetInput.trim()) return;
    setSheetSyncStatus('Reading Google Sheet non-destructively...');
    try {
      const result = await loadDatasetFromGoogleSheet(workspaceToken, spreadsheetInput, dataset, { cleanReplace: true });
      setDataset(result.dataset);
      setSheetSyncStatus(
        `Connected "${result.title}" (${result.sheetTabs.length} tabs) · ව්‍යාපෘති ${result.dataset.Land_projects.length} · බිම් කොටස් ${result.dataset.land_parcel.length} · හිමිකරුවන් ${result.dataset.Land_person.length}`
      );
    } catch (err) {
      setSheetSyncStatus(err instanceof Error ? err.message : 'Failed to sync Google Sheet');
    }
  };

  const handleSyncFromAppsScript = async (silent = false, urlOverride?: string) => {
    const targetUrl = (urlOverride ?? gasUrlInput).trim();
    if (!isValidAppsScriptUrl(targetUrl)) return;
    if (!silent) setSheetSyncStatus('Connecting to Google Apps Script Web App...');
    try {
      const result = await loadDatasetFromAppsScript(targetUrl, dataset, { cleanReplace: true });
      if (
        !silent ||
        result.dataset.Land_projects.length > 0 ||
        result.dataset.land_parcel.length > 0 ||
        Boolean(result.dataset.office_settings?.sheet_row) ||
        result.dataset.office_settings?.is_configured === false
      ) {
        setDataset(result.dataset);
      }
      if (result.quota) setDriveQuota(result.quota);
      setSheetSyncStatus(
        `GAS Sync සාර්ථකයි · ව්‍යාපෘති ${result.dataset.Land_projects.length} · බිම් කොටස් ${result.dataset.land_parcel.length} · හිමිකරුවන් ${result.dataset.Land_person.length} · වන්දි ${result.dataset.land_compensation.length}`
      );
    } catch (err) {
      if (!silent) {
        setSheetSyncStatus(err instanceof Error ? err.message : 'Failed to connect Apps Script URL');
      }
    }
  };

  const handleAuthenticatedUser = (token: string, user: AuthSessionUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    setPreviewMode(false);
    if (isValidAppsScriptUrl(gasUrlInput)) {
      void handleSyncFromAppsScript(true, gasUrlInput);
    }
  };

  const isMonthlyBackupDue = useMemo(() => {
    if (!lastBackupIso) return true;
    const diffDays = (Date.now() - Date.parse(lastBackupIso)) / 86400000;
    return diffDays >= 30;
  }, [lastBackupIso]);

  const handleDownloadFullExcelBackup = async (alsoUploadToDrive: boolean) => {
    const blob = buildFullDatasetWorkbook(dataset);
    const stamp = new Date().toISOString().slice(0, 10);
    const safePrefix =
      officeSettings.ds_division_code === 'MTR'
        ? 'Matara'
        : (officeSettings.ds_division_code || 'DS').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${safePrefix}_DS_Land_Acquisition_Full_Backup_${stamp}.xlsx`;
    downloadBlob(blob, filename);

    const nowIso = new Date().toISOString();
    setLastBackupIso(nowIso);
    try {
      localStorage.setItem(LAST_BACKUP_STORAGE_KEY, nowIso);
    } catch {
      // ignore
    }

    if (alsoUploadToDrive && workspaceToken) {
      let folders = driveFolders;
      if (!folders) {
        folders = await ensureDriveFolderStructure(workspaceToken, officeSettings.drive_root_folder_name);
        setDriveFolders(folders);
      }
      await uploadFileToDriveFolder(
        workspaceToken,
        folders.backupsFolderId,
        filename,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        blob
      );
      const q = await fetchDriveQuota(workspaceToken);
      setDriveQuota(q);
    }
  };

  const hasUnsyncedSampleRecords = useMemo(
    () =>
      dataset.Land_projects.some(
        (p) => !p.sheet_row && (p.id.startsWith('PRJ-') || p.project_code.startsWith('MTR-LA-'))
      ),
    [dataset.Land_projects]
  );

  const handleSaveOfficeSettings = async (
    nextSettings: OfficeSettings,
    options?: { clearLocalDemoData?: boolean }
  ) => {
    if (!canManageOfficeSettings) return;
    const timestamp = new Date().toISOString();
    const cleaned: OfficeSettings = {
      ...nextSettings,
      id: nextSettings.id || 'OFFICE-DEFAULT',
      is_configured: true,
      updated_at: timestamp,
      updated_by: currentUser?.full_name || currentUser?.username || 'System Admin',
    };

    const existingRow = dataset.office_settings?.sheet_row || cleaned.sheet_row;

    setDataset((prev) => {
      const baseDataset = options?.clearLocalDemoData
        ? {
            ...createEmptyDataset(),
            Users: prev.Users,
            custom_statuses: prev.custom_statuses,
            audit_log: prev.audit_log,
          }
        : prev;

      const mergedGn = Array.from(
        new Set([
          ...(options?.clearLocalDemoData ? [] : prev.custom_gn_divisions || []),
          ...(cleaned.gn_divisions || []),
        ])
      ).sort();

      return {
        ...baseDataset,
        office_settings: {
          ...cleaned,
          sheet_row: existingRow,
        },
        custom_gn_divisions: mergedGn,
        audit_log: [
          makeAuditEntry(
            'UPDATE',
            'office-settings',
            cleaned.id,
            `Office settings saved: ${cleaned.office_name_si} (${cleaned.ds_division_code})${
              options?.clearLocalDemoData ? ' [Local sample cleared]' : ''
            }`
          ),
          ...(baseDataset.audit_log || []),
        ],
      };
    });

    setDriveFolders(null);
    setSheetSyncStatus(`Office settings saved: ${cleaned.office_name_si}`);

    const rowPayload = serializeOfficeSettingsForSheet(cleaned);
    if (isValidAppsScriptUrl(gasUrlInput)) {
      await mutateRecordViaAppsScript(
        gasUrlInput,
        existingRow ? 'updateRecord' : 'appendRecord',
        'office_settings',
        rowPayload,
        cleaned.id,
        existingRow
      );
    }
    if (workspaceToken && spreadsheetInput.trim()) {
      setPendingSheetMutation({
        action: existingRow ? 'updateRecord' : 'appendRecord',
        tabCandidates: ['office_settings', 'office-settings'],
        rowObject: rowPayload,
        matchCriteria: {
          sheetRow: existingRow,
          matchFields: [{ key: 'id', value: cleaned.id }],
        },
        label: `Office Settings (${cleaned.office_name_si})`,
      });
    }
  };

  const visibleProjects = useMemo(() => {
    if (!isLandowner || !currentUser) return dataset.Land_projects;
    const linkedSet = new Set(currentUser.linked_parcel_ids || []);
    const ownerParcelIds = new Set(
      dataset.Land_person.filter((per) => per.nic_number.toUpperCase() === currentUser.nic_number.toUpperCase()).map(
        (per) => per.parcel_id
      )
    );
    const allowedProjectIds = new Set(
      dataset.land_parcel
        .filter((pcl) => linkedSet.has(pcl.id) || ownerParcelIds.has(pcl.id))
        .map((pcl) => pcl.project_id)
    );
    return dataset.Land_projects.filter((pr) => allowedProjectIds.has(pr.id));
  }, [dataset, isLandowner, currentUser]);

  const visibleParcels = useMemo(() => {
    if (!isLandowner || !currentUser) return dataset.land_parcel;
    const linkedSet = new Set(currentUser.linked_parcel_ids || []);
    const ownerParcelIds = new Set(
      dataset.Land_person.filter((per) => per.nic_number.toUpperCase() === currentUser.nic_number.toUpperCase()).map(
        (per) => per.parcel_id
      )
    );
    return dataset.land_parcel.filter((pcl) => linkedSet.has(pcl.id) || ownerParcelIds.has(pcl.id));
  }, [dataset, isLandowner, currentUser]);

  const gnDivisions = useMemo(() => {
    const set = new Set([
      ...(officeSettings.gn_divisions || []),
      ...(dataset.custom_gn_divisions || []),
      ...visibleProjects.map((p) => p.gn_division).filter(Boolean),
      ...visibleParcels.map((pcl) => pcl.GnDivision).filter(Boolean),
    ]);
    return ['All', ...Array.from(set).sort()];
  }, [officeSettings.gn_divisions, dataset.custom_gn_divisions, visibleProjects, visibleParcels]);

  const normMatchKey = (val?: string | null) =>
    String(val ?? '')
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/^[/\\-]+|[/\\-]+$/g, '');

  const extractLotTokenKey = (val?: string | null): string => {
    const norm = normMatchKey(val);
    if (!norm) return '';
    const tail = norm.includes('/') ? norm.split('/').pop() || norm : norm;
    return tail.replace(/^lot[-_]?/, '').replace(/^l[-_]?/, '') || tail;
  };

  const parcelBelongsToProject = (pcl: LandParcel, proj: LandProject): boolean => {
    if (pcl.project_id === proj.id) return true;
    const projIdNorm = normMatchKey(proj.id);
    const projCodeNorm = normMatchKey(proj.project_code);
    const pclProjIdNorm = normMatchKey(pcl.project_id);
    const pclProjCodeNorm = normMatchKey(pcl.project_code);
    if (projIdNorm && (pclProjIdNorm === projIdNorm || pclProjCodeNorm === projIdNorm)) return true;
    if (projCodeNorm && (pclProjCodeNorm === projCodeNorm || pclProjIdNorm === projCodeNorm)) return true;
    const projCompact = projCodeNorm.replace(/[/-_]+/g, '');
    if (projCompact) {
      if (pclProjCodeNorm.replace(/[/-_]+/g, '') === projCompact || pclProjIdNorm.replace(/[/-_]+/g, '') === projCompact) {
        return true;
      }
    }
    if (projCodeNorm) {
      const pclNumNorm = normMatchKey(pcl.parcel_number || pcl.parcel_id);
      if (pclNumNorm && (pclNumNorm.startsWith(`${projCodeNorm}/`) || pclNumNorm.startsWith(`${projCodeNorm}-`))) {
        return true;
      }
    }
    return false;
  };

  const parcelMatchesRefKey = (pcl: LandParcel, refId?: string, refProjectCode?: string): boolean => {
    const refNorm = normMatchKey(refId);
    if (!refNorm) return false;
    if (
      normMatchKey(pcl.id) === refNorm ||
      normMatchKey(pcl.parcel_id) === refNorm ||
      normMatchKey(pcl.parcel_number) === refNorm
    ) {
      return true;
    }
    const refProjNorm = normMatchKey(refProjectCode);
    const pclProjNorm = normMatchKey(pcl.project_code || pcl.project_id);
    const sameProject =
      (Boolean(refProjNorm) && Boolean(pclProjNorm) && refProjNorm === pclProjNorm) ||
      (Boolean(pclProjNorm) && refNorm.startsWith(`${pclProjNorm}/`));
    if (sameProject) {
      if (normMatchKey(pcl.lotNo) === refNorm) return true;
      const refLotTok = extractLotTokenKey(refNorm);
      if (refLotTok) {
        for (const candidate of [pcl.lotNo, pcl.parcel_number, pcl.parcel_id, pcl.id]) {
          const candTok = extractLotTokenKey(candidate);
          if (candTok && candTok === refLotTok) return true;
        }
      }
    }
    return false;
  };

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleProjects.filter((proj) => {
      if (statusFilter !== 'All' && proj.status !== statusFilter) return false;
      const projParcels = visibleParcels.filter((pcl) => parcelBelongsToProject(pcl, proj));

      if (
        gnFilter !== 'All' &&
        proj.gn_division !== gnFilter &&
        !projParcels.some((pcl) => pcl.GnDivision === gnFilter)
      ) {
        return false;
      }

      if (stageFilter !== 'All' && !projParcels.some((pcl) => pcl.current_status === stageFilter)) {
        return false;
      }
      if (phaseFilter !== 'All') {
        const phaseStageCodes = new Set(
          ACQUISITION_STAGES.filter((s) => s.phase === phaseFilter).map((s) => s.code)
        );
        if (!projParcels.some((pcl) => phaseStageCodes.has(pcl.current_status))) {
          return false;
        }
      }

      if (!q) return true;
      const projOwners = dataset.Land_person.filter((per) =>
        projParcels.some((pcl) => parcelMatchesRefKey(pcl, per.parcel_id, per.project_code))
      );
      return (
        (proj.project_code || '').toLowerCase().includes(q) ||
        (proj.project_name || '').toLowerCase().includes(q) ||
        (proj.requesting_institution || '').toLowerCase().includes(q) ||
        (proj.gn_division || '').toLowerCase().includes(q) ||
        (proj.gazette_number || '').toLowerCase().includes(q) ||
        (proj.acquisition_ref || '').toLowerCase().includes(q) ||
        projParcels.some(
          (pcl) =>
            (pcl.id || '').toLowerCase().includes(q) ||
            (pcl.parcel_id || '').toLowerCase().includes(q) ||
            (pcl.parcel_number || '').toLowerCase().includes(q) ||
            (pcl.preliminary_plan_no || '').toLowerCase().includes(q) ||
            (pcl.surveyPlan || '').toLowerCase().includes(q) ||
            (pcl.GnDivision || '').toLowerCase().includes(q)
        ) ||
        projOwners.some(
          (per) =>
            (per.id || '').toLowerCase().includes(q) ||
            (per.person_id || '').toLowerCase().includes(q) ||
            (per.personal_id || '').toLowerCase().includes(q) ||
            (per.person_name || '').toLowerCase().includes(q) ||
            (per.nic_number || '').toLowerCase().includes(q)
        )
      );
    });
  }, [visibleProjects, visibleParcels, dataset.Land_person, searchQuery, statusFilter, gnFilter, stageFilter, phaseFilter]);

  const metrics = useMemo(() => {
    const nowMs = Date.now();
    const derivedAlerts = deriveParcelWorkflowAlerts(dataset);
    const overdueAlerts = derivedAlerts.filter((a) => {
      if (a.is_completed) return false;
      const dueMs = parseFlexibleDateMs(a.due_date || a.entered_date);
      return Number.isFinite(dueMs) && nowMs > dueMs;
    }).length;

    const totalCompAwarded = dataset.land_compensation.reduce((s, c) => s + (c.compensation_amount || 0), 0);
    const totalInterest = dataset.land_interest.reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
    const settledComp = dataset.land_compensation
      .filter((c) => isRecordSettledStatus(c.current_status) || Boolean(c.payment_date))
      .reduce((s, c) => s + (c.compensation_amount || 0), 0);
    const settledInterest = dataset.land_interest
      .filter((i) => isRecordSettledStatus(i.current_status) || Boolean(i.payment_date))
      .reduce((s, i) => s + (i.net_interest_amount ?? (i.interest_amount || i.compensation_amount || 0)), 0);
    const explicitPayments = dataset.land_payments.reduce((s, p) => s + (p.amount || 0), 0);
    const totalPaid = Math.max(explicitPayments, settledComp + settledInterest);
    const totalCompPaid = Math.max(settledComp, explicitPayments);
    const totalDue = Math.max(0, totalCompAwarded + totalInterest - totalPaid);

    const phaseCounts = [1, 2, 3, 4, 5, 6].map((ph) => {
      const codes = new Set(ACQUISITION_STAGES.filter((s) => s.phase === ph).map((s) => s.code));
      return visibleParcels.filter((pcl) => codes.has(pcl.current_status)).length;
    });

    const todayIso = new Date().toISOString().slice(0, 10);
    const officerMap = new Map<
      string,
      {
        officer: string;
        userId: string;
        role: string;
        projectsCount: number;
        parcelsCount: number;
        completedParcels: number;
        actionsCount: number;
        todayActionsCount: number;
        totalHandledAmount: number;
        projectsTouched: Set<string>;
        parcelsTouched: Set<string>;
        moduleCounts: Record<string, number>;
        lastActiveAt: string;
      }
    >();

    // Index known staff users for matching both user_id (ID/NIC/username) and full_name
    const userAliasToDisplay = new Map<string, { display: string; userId: string; role: string }>();
    for (const u of dataset.Users) {
      if (!u.full_name?.trim() && !u.username?.trim()) continue;
      const display = (u.full_name || u.username).trim();
      const userId = (u.nic_number || u.id || u.username || '').trim();
      const info = { display, userId, role: u.role };
      if (u.full_name?.trim()) userAliasToDisplay.set(u.full_name.trim().toLowerCase(), info);
      if (u.username?.trim()) userAliasToDisplay.set(u.username.trim().toLowerCase(), info);
      if (u.id?.trim()) userAliasToDisplay.set(u.id.trim().toLowerCase(), info);
      if (u.nic_number?.trim()) userAliasToDisplay.set(u.nic_number.trim().toLowerCase(), info);
    }

    const ensureOfficer = (rawName: string, rawUserId?: string) => {
      const lookupKey = (rawName || rawUserId || '').trim().toLowerCase();
      const idLookupKey = (rawUserId || '').trim().toLowerCase();
      const resolved =
        userAliasToDisplay.get(lookupKey) ||
        userAliasToDisplay.get(idLookupKey) ||
        null;
      const key = resolved?.display || rawName.trim() || rawUserId?.trim() || 'විෂය නිලධාරි (Subject Officer)';
      const existing = officerMap.get(key);
      if (existing) {
        if (!existing.userId && (resolved?.userId || rawUserId)) {
          existing.userId = resolved?.userId || rawUserId || '';
        }
        return existing;
      }
      const created = {
        officer: key,
        userId: resolved?.userId || rawUserId || '',
        role: resolved?.role || 'subject_officer',
        projectsCount: 0,
        parcelsCount: 0,
        completedParcels: 0,
        actionsCount: 0,
        todayActionsCount: 0,
        totalHandledAmount: 0,
        projectsTouched: new Set<string>(),
        parcelsTouched: new Set<string>(),
        moduleCounts: {} as Record<string, number>,
        lastActiveAt: '',
      };
      officerMap.set(key, created);
      return created;
    };

    for (const u of dataset.Users) {
      if (u.role === 'subject_officer' && (u.full_name?.trim() || u.username?.trim())) {
        ensureOfficer(u.full_name?.trim() || u.username, u.nic_number || u.id);
      }
    }
    if (currentUser?.role === 'subject_officer' && currentUser.full_name?.trim()) {
      ensureOfficer(currentUser.full_name.trim(), currentUser.nic_number || currentUser.id);
    }

    const defaultOfficerName =
      dataset.Users.find((u) => u.role === 'subject_officer')?.full_name ||
      currentUser?.full_name ||
      'විෂය නිලධාරි (Subject Officer)';

    for (const proj of visibleProjects) {
      const officerName = proj.assigned_officer?.trim() || defaultOfficerName;
      const bucket = ensureOfficer(officerName);
      bucket.projectsCount += 1;
      const projParcels = visibleParcels.filter(
        (pcl) =>
          pcl.project_id === proj.id ||
          (Boolean(proj.project_code) &&
            (pcl.project_code || '').trim().toLowerCase() === proj.project_code.trim().toLowerCase())
      );
      bucket.parcelsCount += projParcels.length;
      bucket.completedParcels += projParcels.filter(
        (pcl) => pcl.current_status === '16_SECTION_38' || pcl.current_status === '17_HANDOVER'
      ).length;
      const parcelIds = new Set(projParcels.map((pcl) => pcl.id));
      const compSum = dataset.land_compensation
        .filter((c) => parcelIds.has(c.parcel_id) || c.project_code === proj.project_code)
        .reduce((s, c) => s + (c.compensation_amount || 0), 0);
      bucket.totalHandledAmount += compSum;
    }

    for (const aud of dataset.audit_log) {
      const actorRaw = (aud.username || aud.user_id || '').trim();
      if (!actorRaw || actorRaw.toUpperCase() === 'SYSTEM') continue;
      const bucket = ensureOfficer(actorRaw, aud.user_id);
      bucket.actionsCount += 1;
      const audDate = (aud.created_at || '').slice(0, 10);
      if (audDate && audDate >= todayIso) {
        bucket.todayActionsCount += 1;
      }
      if (aud.project_code?.trim()) {
        bucket.projectsTouched.add(aud.project_code.trim());
      }
      if (aud.parcel_id?.trim()) {
        bucket.parcelsTouched.add(aud.parcel_id.trim());
      }
      if (aud.module?.trim()) {
        const mod = aud.module.trim();
        bucket.moduleCounts[mod] = (bucket.moduleCounts[mod] || 0) + 1;
      }
      if (aud.created_at && (!bucket.lastActiveAt || aud.created_at > bucket.lastActiveAt)) {
        bucket.lastActiveAt = aud.created_at;
      }
    }

    const officerPerformance = Array.from(officerMap.values())
      .map((item) => {
        const topModules = Object.entries(item.moduleCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([mod, cnt]) => `${mod} (${cnt})`)
          .join(' · ');
        return {
          officer: item.officer,
          userId: item.userId,
          role: item.role,
          projectsCount: item.projectsCount,
          parcelsCount: item.parcelsCount,
          completedParcels: item.completedParcels,
          actionsCount: item.actionsCount,
          todayActionsCount: item.todayActionsCount,
          totalHandledAmount: item.totalHandledAmount,
          auditProjectsCount: item.projectsTouched.size,
          auditParcelsCount: item.parcelsTouched.size,
          topModules,
          lastActiveAt: item.lastActiveAt,
        };
      })
      .sort(
        (a, b) =>
          b.actionsCount * 2 +
          b.projectsCount +
          b.parcelsCount -
          (a.actionsCount * 2 + a.projectsCount + a.parcelsCount)
      );

    return {
      overdueAlerts,
      totalCompAwarded,
      totalCompPaid,
      totalInterest,
      totalPaid,
      totalDue,
      phaseCounts,
      officerPerformance,
    };
  }, [dataset, visibleProjects, visibleParcels, currentUser]);

  const officerOptions = useMemo(() => {
    const names = new Set<string>();
    for (const u of dataset.Users) {
      if (u.full_name?.trim() && (u.role === 'subject_officer' || isSupervisoryRole(u.role))) {
        names.add(u.full_name.trim());
      }
    }
    for (const p of dataset.Land_projects) {
      if (p.assigned_officer?.trim()) names.add(p.assigned_officer.trim());
    }
    if (currentUser?.full_name?.trim()) names.add(currentUser.full_name.trim());
    return Array.from(names).sort();
  }, [dataset.Users, dataset.Land_projects, currentUser]);

  const handleAddCustomGnDivision = (gnName: string) => {
    if (!canMutateData) return;
    const clean = gnName.trim();
    if (!clean) return;
    setDataset((prev) => {
      const existing = new Set(prev.custom_gn_divisions || []);
      existing.add(clean);
      return {
        ...prev,
        custom_gn_divisions: Array.from(existing).sort(),
        audit_log: [
          makeAuditEntry('ADD_GN_DIVISION', 'GN_Divisions', clean, `Added GN Division: ${clean}`),
          ...prev.audit_log,
        ],
      };
    });
  };

  const handleAddCustomStatus = (opt: BI13StatusOption) => {
    if (!canMutateData) return;
    setDataset((prev) => {
      const current = prev.custom_statuses || [];
      if (current.some((s) => s.subStatusSi === opt.subStatusSi)) return prev;
      return {
        ...prev,
        custom_statuses: [opt, ...current],
        audit_log: [
          makeAuditEntry('ADD_CUSTOM_STATUS', 'BI13_Statuses', opt.id, `[පොදු ${opt.poduStatus}] ${opt.subStatusSi}`),
          ...prev.audit_log,
        ],
      };
    });
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed reading file'));
      reader.readAsDataURL(file);
    });

  const printAttachmentInIframe = (title: string, att: { name: string; mimeType?: string; url?: string; previewDataUrl?: string }) => {
    const src = att.previewDataUrl || att.url || '';
    if (!src) return;
    const isImg = (att.mimeType || '').startsWith('image/');
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc) {
      document.body.removeChild(frame);
      return;
    }
    if (isImg) {
      doc.open();
      doc.write(`<!doctype html><html><head><title>${title}</title><style>@page{margin:10mm;}body{margin:0;text-align:center;font-family:sans-serif;}img{max-width:100%;max-height:95vh;}</style></head><body><img src="${src}" onload="window.focus();window.print();" /></body></html>`);
      doc.close();
      window.setTimeout(() => frame.remove(), 60000);
    } else {
      frame.src = src;
      frame.onload = () => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
        } catch {
          // Cross-origin Drive PDF frames fallback: download button is available beside Print
        }
        window.setTimeout(() => frame.remove(), 60000);
      };
    }
  };

  const handleUploadProjectGazette = async (
    project: LandProject,
    file: File,
    meta?: {
      gazette_type?: GazetteCategoryCode;
      gazette_no?: string;
      gazette_date?: string;
      is_amended?: boolean;
      amendment_note?: string;
    }
  ): Promise<ProjectGazetteFile | null> => {
    if (!canMutateData) return null;
    const nowIso = new Date().toISOString();
    const mimeType = file.type || 'application/pdf';
    const metaFields: Partial<ProjectGazetteFile> = {
      gazette_type: meta?.gazette_type || '38a_proviso',
      gazette_no: meta?.gazette_no || project.gazette_number || '',
      gazette_date: meta?.gazette_date || nowIso.slice(0, 10),
      is_amended: meta?.is_amended || false,
      amendment_note: meta?.amendment_note || '',
      amended_at: meta?.is_amended ? nowIso.slice(0, 10) : undefined,
    };
    try {
      if (workspaceToken) {
        let folders = driveFolders;
        if (!folders) {
          folders = await ensureDriveFolderStructure(workspaceToken, officeSettings.drive_root_folder_name);
          setDriveFolders(folders);
        }
        const uploaded = await uploadFileToDriveFolder(
          workspaceToken,
          folders.gazettesFolderId,
          `${project.project_code}_${file.name}`,
          mimeType,
          file
        );
        const quota = await fetchDriveQuota(workspaceToken);
        setDriveQuota(quota);
        setSheetSyncStatus(`Gazette uploaded to Google Drive (${uploaded.name})`);
        return {
          id: `GAZ-${Date.now()}`,
          name: file.name,
          mimeType,
          url: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
          driveFileId: uploaded.id,
          uploadedAt: nowIso,
          uploadedBy: currentUser?.full_name || currentUser?.username || 'Subject Officer',
          ...metaFields,
        };
      }

      if (isValidAppsScriptUrl(gasUrlInput)) {
        const res = await uploadMediaViaAppsScript(
          gasUrlInput,
          'project_gazette',
          `${project.project_code}_${file.name}`,
          mimeType,
          file
        );
        setSheetSyncStatus(`Gazette uploaded to Drive folder ${res.folder || 'Project_Gazettes'}`);
        return {
          id: `GAZ-${Date.now()}`,
          name: file.name,
          mimeType,
          url: res.url,
          driveFileId: res.id,
          uploadedAt: nowIso,
          uploadedBy: currentUser?.full_name || currentUser?.username || 'Subject Officer',
          ...metaFields,
        };
      }

      const previewDataUrl = await readFileAsDataUrl(file);
      setSheetSyncStatus(`Gazette "${file.name}" attached locally (connect Google Drive for cloud link).`);
      return {
        id: `GAZ-${Date.now()}`,
        name: file.name,
        mimeType,
        url: '',
        previewDataUrl,
        uploadedAt: nowIso,
        uploadedBy: currentUser?.full_name || currentUser?.username || 'Subject Officer',
        ...metaFields,
      };
    } catch (err) {
      try {
        const previewDataUrl = await readFileAsDataUrl(file);
        setSheetSyncStatus(
          err instanceof Error ? `${err.message} — saved locally for direct preview.` : 'Saved Gazette locally.'
        );
        return {
          id: `GAZ-${Date.now()}`,
          name: file.name,
          mimeType,
          url: '',
          previewDataUrl,
          uploadedAt: nowIso,
          uploadedBy: currentUser?.full_name || currentUser?.username || 'Subject Officer',
          ...metaFields,
        };
      } catch {
        setSheetSyncStatus(err instanceof Error ? err.message : 'Gazette upload failed');
        return null;
      }
    }
  };

  const handleUploadParcelAttachment = async (
    parcelId: string,
    docType: 'state_reg' | 'sec44_letter',
    file: File
  ): Promise<UploadedDocAttachment | null> => {
    if (!canMutateData) return null;
    const nowIso = new Date().toISOString();
    const mimeType = file.type || 'application/pdf';
    const prefix = docType === 'state_reg' ? 'StateRegForm' : 'Sec44Letter';
    try {
      if (workspaceToken) {
        let folders = driveFolders;
        if (!folders) {
          folders = await ensureDriveFolderStructure(workspaceToken, officeSettings.drive_root_folder_name);
          setDriveFolders(folders);
        }
        const uploaded = await uploadFileToDriveFolder(
          workspaceToken,
          folders.gazettesFolderId,
          `${parcelId}_${prefix}_${file.name}`,
          mimeType,
          file
        );
        const quota = await fetchDriveQuota(workspaceToken);
        setDriveQuota(quota);
        setSheetSyncStatus(`${prefix} uploaded to Drive (${uploaded.name})`);
        return {
          id: `ATT-${Date.now()}`,
          name: file.name,
          mimeType,
          url: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
          driveFileId: uploaded.id,
          uploadedAt: nowIso,
          uploadedBy: currentUser?.full_name || currentUser?.username || 'Subject Officer',
        };
      }

      if (isValidAppsScriptUrl(gasUrlInput)) {
        const res = await uploadMediaViaAppsScript(
          gasUrlInput,
          'survey_plan',
          `${parcelId}_${prefix}_${file.name}`,
          mimeType,
          file
        );
        setSheetSyncStatus(`${prefix} uploaded to Drive (${file.name})`);
        return {
          id: `ATT-${Date.now()}`,
          name: file.name,
          mimeType,
          url: res.url,
          driveFileId: res.id,
          uploadedAt: nowIso,
          uploadedBy: currentUser?.full_name || currentUser?.username || 'Subject Officer',
        };
      }

      const previewDataUrl = await readFileAsDataUrl(file);
      setSheetSyncStatus(`${file.name} attached locally.`);
      return {
        id: `ATT-${Date.now()}`,
        name: file.name,
        mimeType,
        url: '',
        previewDataUrl,
        uploadedAt: nowIso,
        uploadedBy: currentUser?.full_name || currentUser?.username || 'Subject Officer',
      };
    } catch (err) {
      try {
        const previewDataUrl = await readFileAsDataUrl(file);
        return {
          id: `ATT-${Date.now()}`,
          name: file.name,
          mimeType,
          url: '',
          previewDataUrl,
          uploadedAt: nowIso,
          uploadedBy: currentUser?.full_name || currentUser?.username || 'Subject Officer',
        };
      } catch {
        setSheetSyncStatus(err instanceof Error ? err.message : 'Attachment upload failed');
        return null;
      }
    }
  };

  const handleQuickAttachGazetteToProject = async (
    project: LandProject,
    file: File,
    gazetteType: GazetteCategoryCode = '38a_proviso'
  ) => {
    const uploaded = await handleUploadProjectGazette(project, file, { gazette_type: gazetteType });
    if (!uploaded) return;
    const nextProject: LandProject = {
      ...project,
      gazette_files: [uploaded, ...(project.gazette_files || [])],
    };
    handleSaveProject(nextProject, 'edit');
  };

  // CRUD Handlers (Strictly Subject Officer)
  const syncSheetAndGas = (
    action: 'appendRecord' | 'updateRecord' | 'deleteRecord',
    sheetName: string,
    tabCandidates: string[],
    rowObject: Record<string, unknown>,
    label: string,
    recordId?: string,
    matchCriteria?: { sheetRow?: number; matchFields?: Array<{ key: string; value: string }> }
  ) => {
    if (gasUrlInput.trim()) {
      void mutateRecordViaAppsScript(gasUrlInput, action, sheetName, rowObject, recordId, matchCriteria?.sheetRow);
    }
    if (workspaceToken && spreadsheetInput.trim()) {
      setPendingSheetMutation({
        action,
        tabCandidates,
        rowObject,
        matchCriteria,
        label,
      });
    }
  };

  const handleConfirmDirectSheetMutation = async () => {
    if (!pendingSheetMutation || !workspaceToken || !spreadsheetInput.trim()) return;
    setSheetWriteBusy(true);
    try {
      const res = await mutateRecordInGoogleSheet(
        workspaceToken,
        spreadsheetInput,
        pendingSheetMutation.action,
        pendingSheetMutation.tabCandidates,
        pendingSheetMutation.rowObject,
        pendingSheetMutation.matchCriteria
      );
      setSheetSyncStatus(
        res.ok
          ? `Google Sheet (${res.tabName}) updated cleanly: ${pendingSheetMutation.label}`
          : `Record updated locally (${pendingSheetMutation.label})`
      );
      setPendingSheetMutation(null);
    } catch (err) {
      setSheetSyncStatus(err instanceof Error ? err.message : 'Google Sheet update failed');
    } finally {
      setSheetWriteBusy(false);
    }
  };

  const handleSaveProject = (proj: LandProject, mode: 'create' | 'edit') => {
    if (!canMutateData) return;
    const prevProj = dataset.Land_projects.find((p) => p.id === proj.id);
    setDataset((prev) => {
      const gnSet = new Set(prev.custom_gn_divisions || []);
      if (proj.gn_division?.trim()) gnSet.add(proj.gn_division.trim());
      return {
        ...prev,
        Land_projects:
          mode === 'create'
            ? [proj, ...prev.Land_projects]
            : prev.Land_projects.map((p) => (p.id === proj.id ? proj : p)),
        custom_gn_divisions: Array.from(gnSet).sort(),
        audit_log: [
          makeAuditEntry(mode.toUpperCase(), 'land-projects', proj.project_code, `${proj.project_code} - ${proj.project_name}`, {
            project_code: proj.project_code,
            previous_value:
              mode === 'edit' && prevProj ? `${prevProj.status} | ${prevProj.total_land_extent || ''}` : '',
          }),
          ...prev.audit_log,
        ],
      };
    });
    const payload = serializeProjectForSheet(proj);
    syncSheetAndGas(
      mode === 'create' ? 'appendRecord' : 'updateRecord',
      'land-projects',
      ['land-projects', 'land_projects', 'Land_projects'],
      payload,
      `Project ${proj.project_code}`,
      proj.project_code,
      {
        sheetRow: proj.sheet_row,
        matchFields: [{ key: 'project_code', value: proj.project_code }],
      }
    );
  };

  const handleSaveParcel = (pcl: LandParcel, mode: 'create' | 'edit') => {
    if (!canMutateData) return;
    const customStatuses = dataset.custom_statuses || [];
    const subDef = resolveSubStatusDef(pcl.sub_status, pcl.current_status, customStatuses);
    const podu = resolveParcelPoduStatus(pcl, customStatuses);
    const allowedDays = pcl.allowed_days || subDef?.allowedDays || 14;
    const enteredDate = pcl.status_date || new Date().toISOString().slice(0, 10);
    const parentProj = dataset.Land_projects.find((p) => p.id === pcl.project_id);
    const enrichedParcel: LandParcel = {
      ...pcl,
      parcel_id: pcl.parcel_id || pcl.id,
      project_code: pcl.project_code || parentProj?.project_code || '',
      podu_status: podu,
      allowed_days: allowedDays,
      period_label: pcl.period_label || subDef?.periodLabelSi || 'සති 02',
      status_date: enteredDate,
    };
    const prevParcel = dataset.land_parcel.find((p) => p.id === pcl.id);
    const statusOrDateChanged =
      mode === 'create' ||
      !prevParcel ||
      prevParcel.sub_status !== enrichedParcel.sub_status ||
      prevParcel.current_status !== enrichedParcel.current_status ||
      prevParcel.status_date !== enrichedParcel.status_date;

    const createdAlert: StatusWorkflowAlert | null =
      statusOrDateChanged && podu !== 'රජයේ අයිතිය'
        ? {
            id: `ALR-${Date.now()}`,
            workflow_code: `BI13-${podu}`,
            project_id: enrichedParcel.project_id,
            parcel_id: enrichedParcel.id,
            person_id: '',
            compensation_id: '',
            interest_id: '',
            latest_status: enrichedParcel.current_status,
            next_status: enrichedParcel.current_status,
            allowed_days: allowedDays,
            entered_date: enteredDate,
            due_date: computeSlaDueDate(enteredDate, allowedDays),
            is_completed: false,
            completed_by: '',
            completed_at: '',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            sub_status: enrichedParcel.sub_status,
            podu_status: podu,
            period_label: enrichedParcel.period_label,
            status_note: subDef?.optionalNote,
          }
        : null;

    let syncedGisMeta: ParcelGisMeta | null = null;
    const boundaryPayload =
      enrichedParcel.boundary_north ||
      enrichedParcel.boundary_east ||
      enrichedParcel.boundary_south ||
      enrichedParcel.boundary_west
        ? {
            north: enrichedParcel.boundary_north || '',
            east: enrichedParcel.boundary_east || '',
            south: enrichedParcel.boundary_south || '',
            west: enrichedParcel.boundary_west || '',
          }
        : undefined;

    setDataset((prev) => {
      const nextGis = { ...prev.parcel_gis_media };
      const existingMeta = nextGis[enrichedParcel.id];
      const gpsCoords = parseLatLngFromLocation(enrichedParcel.location);
      if (gpsCoords && (!existingMeta?.kmlSourceName || existingMeta.kmlSourceName === 'GPS (location)')) {
        syncedGisMeta = {
          ...(existingMeta || { parcel_id: enrichedParcel.id, media: [] }),
          parcel_id: enrichedParcel.id,
          centroid: gpsCoords,
          polygon: buildPolygonFromCentroid(gpsCoords),
          kmlSourceName: 'GPS (location)',
          ...(boundaryPayload ? { boundaries: boundaryPayload } : {}),
        };
        nextGis[enrichedParcel.id] = syncedGisMeta;
      } else if (!existingMeta) {
        syncedGisMeta = {
          parcel_id: enrichedParcel.id,
          centroid: { lat: 5.9485, lng: 80.5353 },
          polygon: [
            { lat: 5.9481, lng: 80.5349 },
            { lat: 5.9481, lng: 80.5357 },
            { lat: 5.9489, lng: 80.5357 },
            { lat: 5.9489, lng: 80.5349 },
          ],
          ...(boundaryPayload ? { boundaries: boundaryPayload } : {}),
          media: [],
        };
        nextGis[enrichedParcel.id] = syncedGisMeta;
      } else if (boundaryPayload) {
        syncedGisMeta = {
          ...existingMeta,
          boundaries: boundaryPayload,
        };
        nextGis[enrichedParcel.id] = syncedGisMeta;
      }
      const gnSet = new Set(prev.custom_gn_divisions || []);
      if (enrichedParcel.GnDivision?.trim()) gnSet.add(enrichedParcel.GnDivision.trim());
      return {
        ...prev,
        land_parcel:
          mode === 'create'
            ? [enrichedParcel, ...prev.land_parcel]
            : prev.land_parcel.map((p) => (p.id === enrichedParcel.id ? enrichedParcel : p)),
        status_workflow_alerts: createdAlert
          ? [createdAlert, ...prev.status_workflow_alerts]
          : prev.status_workflow_alerts,
        parcel_gis_media: nextGis,
        custom_gn_divisions: Array.from(gnSet).sort(),
        audit_log: [
          makeAuditEntry(
            mode.toUpperCase(),
            'land_parcel',
            enrichedParcel.parcel_id || enrichedParcel.id,
            `${enrichedParcel.parcel_number}: ${enrichedParcel.sub_status || enrichedParcel.current_status}`,
            {
              project_code: enrichedParcel.project_code,
              parcel_id: enrichedParcel.parcel_id || enrichedParcel.id,
              previous_value: prevParcel ? `${prevParcel.sub_status || prevParcel.current_status} (${prevParcel.status_date || ''})` : '',
            }
          ),
          ...prev.audit_log,
        ],
      };
    });

    const payload = serializeParcelForSheet(enrichedParcel, parentProj);
    syncSheetAndGas(
      mode === 'create' ? 'appendRecord' : 'updateRecord',
      'land_parcel',
      ['land_parcel', 'land-parcel'],
      payload,
      `Parcel ${enrichedParcel.parcel_id || enrichedParcel.parcel_number}`,
      enrichedParcel.parcel_id || enrichedParcel.id,
      {
        sheetRow: enrichedParcel.sheet_row,
        matchFields: [{ key: 'parcel_id', value: enrichedParcel.parcel_id || enrichedParcel.id }],
      }
    );
    if (boundaryPayload && syncedGisMeta && gasUrlInput.trim()) {
      const canonicalParcelId = enrichedParcel.parcel_id || enrichedParcel.id;
      void mutateRecordViaAppsScript(
        gasUrlInput,
        'updateRecord',
        'parcel_gis_media',
        serializeParcelGisForSheet(syncedGisMeta, enrichedParcel),
        canonicalParcelId
      );
    }
    if (createdAlert && gasUrlInput.trim()) {
      void mutateRecordViaAppsScript(
        gasUrlInput,
        'appendRecord',
        'status_workflow_alerts',
        createdAlert as unknown as Record<string, unknown>,
        createdAlert.id
      );
    }
  };

  const handleUpdateProjectGazettes = (project: LandProject, nextGazettes: ProjectGazetteFile[]) => {
    if (!canMutateData) return;
    handleSaveProject({ ...project, gazette_files: nextGazettes }, 'edit');
  };

  const handleQuickUploadParcelAttachment = async (
    parcel: LandParcel,
    docType: 'state_reg' | 'sec44_letter',
    file: File
  ) => {
    const uploaded = await handleUploadParcelAttachment(parcel.parcel_id || parcel.id, docType, file);
    if (!uploaded) return;
    const nextParcel: LandParcel =
      docType === 'state_reg'
        ? { ...parcel, state_registration_form: uploaded }
        : { ...parcel, sec44_institution_letter: uploaded };
    handleSaveParcel(nextParcel, 'edit');
  };

  const handleToggleCourtCase = (parcel: LandParcel, closed: boolean) => {
    if (!canMutateData) return;
    const today = new Date().toISOString().slice(0, 10);
    const nextParcel: LandParcel = {
      ...parcel,
      has_court_case: true,
      court_case_closed: closed,
      court_case_closed_date: closed ? parcel.court_case_closed_date || today : '',
      court_case_status: closed ? 'නඩුව අවසන් කළා' : 'නඩුව නැවත ආරම්භ කළා (විභාග වෙමින් පවතී)',
    };
    handleSaveParcel(nextParcel, 'edit');
  };

  const handleSavePerson = (per: LandPerson, mode: 'create' | 'edit') => {
    if (!canMutateData) return;
    const pcl = dataset.land_parcel.find((p) => p.id === per.parcel_id || p.parcel_id === per.parcel_id);
    const pr = dataset.Land_projects.find((x) => x.id === pcl?.project_id);
    const prevPer = dataset.Land_person.find((p) => p.id === per.id);
    const enriched: LandPerson = {
      ...per,
      personal_id: per.personal_id || per.person_id || per.id,
      person_id: per.person_id || per.personal_id || per.id,
      project_code: per.project_code || pcl?.project_code || pr?.project_code || '',
      project_name: per.project_name || pr?.project_name || '',
    };
    setDataset((prev) => ({
      ...prev,
      Land_person:
        mode === 'create' ? [enriched, ...prev.Land_person] : prev.Land_person.map((p) => (p.id === enriched.id ? enriched : p)),
      audit_log: [
        makeAuditEntry(
          mode.toUpperCase(),
          'land_person',
          enriched.personal_id || enriched.id,
          `${enriched.person_name} (${enriched.nic_number}) · ${enriched.current_status || ''}`,
          {
            project_code: enriched.project_code,
            parcel_id: enriched.parcel_id,
            person_id: enriched.personal_id || enriched.id,
            previous_value: prevPer ? `${prevPer.current_status || ''} (${prevPer.status_date || ''})` : '',
          }
        ),
        ...prev.audit_log,
      ],
    }));
    const payload = serializePersonForSheet(enriched, pcl, pr);
    syncSheetAndGas(
      mode === 'create' ? 'appendRecord' : 'updateRecord',
      'land_person',
      ['land_person', 'Land_person', 'land-person'],
      payload,
      `Claimant ${enriched.person_name}`,
      enriched.personal_id || enriched.id,
      {
        sheetRow: enriched.sheet_row,
        matchFields: [{ key: 'personal_id', value: enriched.personal_id || enriched.id }],
      }
    );
  };

  const handleSaveCompensation = (cmp: LandCompensation, mode: 'create' | 'edit') => {
    if (!canMutateData) return;
    const pcl = dataset.land_parcel.find((p) => p.id === cmp.parcel_id || p.parcel_id === cmp.parcel_id);
    const pr = dataset.Land_projects.find((x) => x.id === pcl?.project_id);
    const per = dataset.Land_person.find((x) => x.id === cmp.person_id || x.personal_id === cmp.person_id);
    const prevComp = dataset.land_compensation.find((c) => c.id === cmp.id);
    setDataset((prev) => ({
      ...prev,
      land_compensation:
        mode === 'create'
          ? [cmp, ...prev.land_compensation]
          : prev.land_compensation.map((c) => (c.id === cmp.id ? cmp : c)),
      audit_log: [
        makeAuditEntry(
          mode.toUpperCase(),
          'land_compensation',
          cmp.id,
          `LKR ${cmp.compensation_amount.toLocaleString()} (${cmp.current_status})`,
          {
            project_code: cmp.project_code || pcl?.project_code || pr?.project_code,
            parcel_id: pcl?.parcel_id || cmp.parcel_id,
            person_id: cmp.personal_id || per?.personal_id || cmp.person_id,
            previous_value: prevComp ? `LKR ${prevComp.compensation_amount.toLocaleString()} (${prevComp.current_status})` : '',
          }
        ),
        ...prev.audit_log,
      ],
    }));
    const payload = serializeCompensationForSheet(cmp, pcl, pr, per);
    syncSheetAndGas(
      mode === 'create' ? 'appendRecord' : 'updateRecord',
      'land_compensation',
      ['land_compensation', 'land-compensation'],
      payload,
      `Compensation (${cmp.personal_id || cmp.parcel_id})`,
      cmp.id,
      {
        sheetRow: cmp.sheet_row,
        matchFields: [
          { key: 'parcel_id', value: pcl?.parcel_id || cmp.parcel_id },
          ...(cmp.personal_id || per?.personal_id
            ? [{ key: 'personal_id', value: cmp.personal_id || per?.personal_id || '' }]
            : []),
        ],
      }
    );
  };

  const handleSaveInterest = (intr: LandInterest, mode: 'create' | 'edit') => {
    if (!canMutateData) return;
    const pcl = dataset.land_parcel.find((p) => p.id === intr.parcel_id || p.parcel_id === intr.parcel_id);
    const pr = dataset.Land_projects.find((x) => x.id === pcl?.project_id);
    const per = dataset.Land_person.find((x) => x.id === intr.person_id || x.personal_id === intr.person_id);
    const prevIntr = dataset.land_interest.find((i) => i.id === intr.id);
    setDataset((prev) => ({
      ...prev,
      land_interest:
        mode === 'create'
          ? [intr, ...prev.land_interest]
          : prev.land_interest.map((i) => (i.id === intr.id ? intr : i)),
      audit_log: [
        makeAuditEntry(
          mode.toUpperCase(),
          'land-interest',
          intr.id,
          `LKR ${(intr.interest_amount || intr.compensation_amount || 0).toLocaleString()} (${intr.current_status})`,
          {
            project_code: intr.project_code || pcl?.project_code || pr?.project_code,
            parcel_id: pcl?.parcel_id || intr.parcel_id,
            person_id: intr.personal_id || per?.personal_id || intr.person_id,
            previous_value: prevIntr
              ? `LKR ${(prevIntr.interest_amount || prevIntr.compensation_amount || 0).toLocaleString()} (${prevIntr.current_status})`
              : '',
          }
        ),
        ...prev.audit_log,
      ],
    }));
    const payload = serializeInterestForSheet(intr, pcl, pr, per);
    syncSheetAndGas(
      mode === 'create' ? 'appendRecord' : 'updateRecord',
      'land-interest',
      ['land-interest', 'land_interest'],
      payload,
      `Interest (${intr.personal_id || intr.parcel_id})`,
      intr.id,
      {
        sheetRow: intr.sheet_row,
        matchFields: [
          { key: 'parcel_id', value: pcl?.parcel_id || intr.parcel_id },
          ...(intr.personal_id || per?.personal_id
            ? [{ key: 'personal_id', value: intr.personal_id || per?.personal_id || '' }]
            : []),
        ],
      }
    );
  };

  const handleSavePayment = (pay: LandPayment, mode: 'create' | 'edit') => {
    if (!canMutateData) return;
    const pcl = dataset.land_parcel.find((p) => p.id === pay.parcel_id || p.parcel_id === pay.parcel_id);
    const prevPay = dataset.land_payments.find((p) => p.id === pay.id);
    setDataset((prev) => ({
      ...prev,
      land_payments:
        mode === 'create'
          ? [pay, ...prev.land_payments]
          : prev.land_payments.map((p) => (p.id === pay.id ? pay : p)),
      audit_log: [
        makeAuditEntry(
          mode.toUpperCase(),
          'land_payments',
          pay.id,
          `${pay.payment_reference} LKR ${pay.amount.toLocaleString()}`,
          {
            project_code: pcl?.project_code || '',
            parcel_id: pcl?.parcel_id || pay.parcel_id,
            person_id: pay.person_id,
            previous_value: prevPay ? `LKR ${prevPay.amount.toLocaleString()} (${prevPay.status})` : '',
          }
        ),
        ...prev.audit_log,
      ],
    }));
    syncSheetAndGas(
      mode === 'create' ? 'appendRecord' : 'updateRecord',
      'land_payments',
      ['land_payments', 'land-payments'],
      pay as unknown as Record<string, unknown>,
      `Payment ${pay.payment_reference}`,
      pay.id,
      { matchFields: [{ key: 'id', value: pay.id }] }
    );
  };

  const handleSavePaymentVerification = (record: PaymentVerificationRecord) => {
    const role = currentUser?.role;
    const isSo = role === 'subject_officer';
    const isDs = role === 'divisional_secretary' || role === 'assistant_divisional_secretary';
    if (!isSo && !isDs) return;
    if (isSo && record.record_stage === 'ds_verified') return;

    const normalizedRecord: PaymentVerificationRecord = isSo
      ? {
          ...record,
          record_stage: 'officer_note',
          verification_method: '',
          digital_signature_hash: '',
          physical_ref: '',
          verification_status:
            record.verification_status === 'Discrepancy Found' ? 'Discrepancy Found' : 'Pending Check',
          prepared_by: currentUser?.full_name || record.verified_by,
          prepared_by_role: 'subject_officer',
        }
      : {
          ...record,
          record_stage: 'ds_verified',
          verified_by_role: role,
        };

    const auditAction = isSo
      ? 'ADD_PAYMENT_NOTE'
      : normalizedRecord.verification_method === 'physical'
        ? 'VERIFY_PAYMENT_PHYSICAL'
        : 'VERIFY_PAYMENT_DIGITAL';

    setDataset((prev) => ({
      ...prev,
      payment_verifications: [normalizedRecord, ...(prev.payment_verifications || [])],
      audit_log: [
        makeAuditEntry(
          auditAction,
          'payment_verifications',
          normalizedRecord.id,
          `${normalizedRecord.verification_status}: ${normalizedRecord.person_name} (${normalizedRecord.nic_number}) · Paid LKR ${normalizedRecord.total_paid.toLocaleString()} — ${normalizedRecord.verification_note}`,
          {
            project_code: normalizedRecord.project_code,
            parcel_id: normalizedRecord.parcel_id,
            person_id: normalizedRecord.person_id || normalizedRecord.nic_number,
            previous_value: `Due LKR ${normalizedRecord.balance_due.toLocaleString()}`,
          }
        ),
        ...prev.audit_log,
      ],
    }));
    const payload = serializePaymentVerificationForSheet(normalizedRecord);
    if (isValidAppsScriptUrl(gasUrlInput)) {
      void mutateRecordViaAppsScript(gasUrlInput, 'appendRecord', 'payment_verifications', payload, normalizedRecord.id);
    } else if (workspaceToken && spreadsheetInput.trim()) {
      void mutateRecordInGoogleSheet(
        workspaceToken,
        spreadsheetInput,
        'appendRecord',
        ['payment_verifications', 'payment-verifications'],
        payload
      ).catch(() => {
        // Silent background save; state kept locally
      });
    }
  };

  const handleDeleteRecord = (entity: CrudEntityType, id: string, label: string) => {
    if (!canMutateData) return;

    // Capture exact sheet row & identifiers before updating local state
    let sheetRow: number | undefined;
    let matchFields: Array<{ key: string; value: string }> = [];
    let auditProjectCode = '';
    let auditParcelId = '';
    let auditPersonId = '';
    if (entity === 'project') {
      const rec = dataset.Land_projects.find((p) => p.id === id);
      sheetRow = rec?.sheet_row;
      if (rec?.project_code) {
        matchFields = [{ key: 'project_code', value: rec.project_code }];
        auditProjectCode = rec.project_code;
      }
    } else if (entity === 'parcel') {
      const rec = dataset.land_parcel.find((p) => p.id === id);
      sheetRow = rec?.sheet_row;
      matchFields = [{ key: 'parcel_id', value: rec?.parcel_id || id }];
      auditProjectCode = rec?.project_code || '';
      auditParcelId = rec?.parcel_id || id;
    } else if (entity === 'person') {
      const rec = dataset.Land_person.find((p) => p.id === id);
      sheetRow = rec?.sheet_row;
      matchFields = [{ key: 'personal_id', value: rec?.personal_id || id }];
      auditProjectCode = rec?.project_code || '';
      auditParcelId = rec?.parcel_id || '';
      auditPersonId = rec?.personal_id || id;
    } else if (entity === 'compensation') {
      const rec = dataset.land_compensation.find((c) => c.id === id);
      sheetRow = rec?.sheet_row;
      if (rec) {
        matchFields = [
          { key: 'parcel_id', value: rec.parcel_id },
          ...(rec.personal_id ? [{ key: 'personal_id', value: rec.personal_id }] : []),
        ];
        auditProjectCode = rec.project_code || '';
        auditParcelId = rec.parcel_id;
        auditPersonId = rec.personal_id || rec.person_id;
      }
    } else if (entity === 'interest') {
      const rec = dataset.land_interest.find((i) => i.id === id);
      sheetRow = rec?.sheet_row;
      if (rec) {
        matchFields = [
          { key: 'parcel_id', value: rec.parcel_id },
          ...(rec.personal_id ? [{ key: 'personal_id', value: rec.personal_id }] : []),
        ];
        auditProjectCode = rec.project_code || '';
        auditParcelId = rec.parcel_id;
        auditPersonId = rec.personal_id || rec.person_id;
      }
    } else if (entity === 'payment') {
      const rec = dataset.land_payments.find((p) => p.id === id);
      matchFields = [{ key: 'id', value: id }];
      auditParcelId = rec?.parcel_id || '';
      auditPersonId = rec?.person_id || '';
    }

    setDataset((prev) => {
      const next = { ...prev };
      if (entity === 'project') {
        const childParcelIds = new Set(prev.land_parcel.filter((p) => p.project_id === id).map((p) => p.id));
        next.Land_projects = prev.Land_projects.filter((p) => p.id !== id);
        next.land_parcel = prev.land_parcel.filter((p) => p.project_id !== id);
        next.Land_person = prev.Land_person.filter((per) => !childParcelIds.has(per.parcel_id));
        if (inspectedProjectId === id) setInspectedProjectId(null);
      } else if (entity === 'parcel') {
        next.land_parcel = prev.land_parcel.filter((p) => p.id !== id);
        next.Land_person = prev.Land_person.filter((per) => per.parcel_id !== id);
      } else if (entity === 'person') {
        next.Land_person = prev.Land_person.filter((p) => p.id !== id);
      } else if (entity === 'compensation') {
        next.land_compensation = prev.land_compensation.filter((c) => c.id !== id);
      } else if (entity === 'interest') {
        next.land_interest = prev.land_interest.filter((i) => i.id !== id);
      } else if (entity === 'payment') {
        next.land_payments = prev.land_payments.filter((p) => p.id !== id);
      }
      next.audit_log = [
        makeAuditEntry('DELETE', entity, id, `Deleted ${label}`, {
          project_code: auditProjectCode,
          parcel_id: auditParcelId,
          person_id: auditPersonId,
          previous_value: label,
        }),
        ...prev.audit_log,
      ];
      return next;
    });

    const sheetMap: Record<CrudEntityType, { primary: string; candidates: string[] }> = {
      project: { primary: 'land-projects', candidates: ['land-projects', 'land_projects', 'Land_projects'] },
      parcel: { primary: 'land_parcel', candidates: ['land_parcel', 'land-parcel'] },
      person: { primary: 'land_person', candidates: ['land_person', 'Land_person', 'land-person'] },
      compensation: { primary: 'land_compensation', candidates: ['land_compensation', 'land-compensation'] },
      interest: { primary: 'land-interest', candidates: ['land-interest', 'land_interest'] },
      payment: { primary: 'land_payments', candidates: ['land_payments', 'land-payments'] },
    };
    syncSheetAndGas(
      'deleteRecord',
      sheetMap[entity].primary,
      sheetMap[entity].candidates,
      {},
      `Delete ${label}`,
      id,
      { sheetRow, matchFields }
    );
  };

  const handleAdvanceParcelStage = (
    parcelId: string,
    nextStage: AcquisitionStageCode,
    subStatusOpt?: BI13StatusOption,
    customDate?: string
  ) => {
    if (!canMutateData) return;
    const target = dataset.land_parcel.find((p) => p.id === parcelId);
    if (!target) return;
    const customStatuses = dataset.custom_statuses || [];
    const parentProj = dataset.Land_projects.find((p) => p.id === target.project_id);

    const enteredDate = customDate || target.status_date || new Date().toISOString().slice(0, 10);
    const stageIdx = ACQUISITION_STAGES.findIndex((s) => s.code === nextStage);
    const nextStageDef = ACQUISITION_STAGES[Math.min(ACQUISITION_STAGES.length - 1, Math.max(0, stageIdx + 1))];
    const currentDef = ACQUISITION_STAGES[stageIdx];
    const allowedDays = subStatusOpt?.allowedDays || currentDef?.defaultAllowedDays || 14;
    const dueDate = computeSlaDueDate(enteredDate, allowedDays);
    const poduStatus = subStatusOpt?.poduStatus || resolveParcelPoduStatus({ ...target, current_status: nextStage }, customStatuses);
    const periodLabel = subStatusOpt?.periodLabelSi || (allowedDays >= 28 ? 'මාස 01' : allowedDays >= 21 ? 'සති 03' : 'සති 02');
    const subStatusText = subStatusOpt?.subStatusSi || target.sub_status || '';

    const updatedParcel: LandParcel = {
      ...target,
      current_status: nextStage,
      status_date: enteredDate,
      sub_status: subStatusText,
      podu_status: poduStatus,
      allowed_days: allowedDays,
      period_label: periodLabel,
    };

    const newAlert: StatusWorkflowAlert | null =
      poduStatus !== 'රජයේ අයිතිය' && nextStageDef
        ? {
            id: `ALR-${Date.now()}`,
            workflow_code: subStatusOpt ? `BI13-${poduStatus}` : `SLA-${nextStage}`,
            project_id: target.project_id,
            parcel_id: target.id,
            person_id: '',
            compensation_id: '',
            interest_id: '',
            latest_status: nextStage,
            next_status: nextStageDef.code,
            allowed_days: allowedDays,
            entered_date: enteredDate,
            due_date: dueDate,
            is_completed: false,
            completed_by: '',
            completed_at: '',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            sub_status: subStatusText,
            podu_status: poduStatus,
            period_label: periodLabel,
            status_note: subStatusOpt?.optionalNote,
          }
        : null;

    setDataset((prev) => ({
      ...prev,
      land_parcel: prev.land_parcel.map((p) => (p.id === parcelId ? updatedParcel : p)),
      land_status_history: [
        {
          id: `HIS-${Date.now()}`,
          parcel_id: parcelId,
          previous_status: target.sub_status || target.current_status,
          new_status: subStatusText || nextStage,
          status_date: enteredDate,
          action_note: `Updated by ${currentUser?.full_name || 'Subject Officer'} (Podu ${poduStatus})`,
          created_at: new Date().toISOString(),
        },
        ...prev.land_status_history,
      ],
      status_workflow_alerts: newAlert ? [newAlert, ...prev.status_workflow_alerts] : prev.status_workflow_alerts,
      audit_log: [
        makeAuditEntry(
          'STAGE_UPDATE',
          'land_parcel',
          target.parcel_id || parcelId,
          `${target.parcel_number}: [Podu ${poduStatus}] ${subStatusText || nextStage}`,
          {
            project_code: target.project_code || parentProj?.project_code || '',
            parcel_id: target.parcel_id || target.id,
            previous_value: target.sub_status || target.current_status,
          }
        ),
        ...prev.audit_log,
      ],
    }));

    const payload = serializeParcelForSheet(updatedParcel, parentProj);
    syncSheetAndGas(
      'updateRecord',
      'land_parcel',
      ['land_parcel', 'land-parcel'],
      payload,
      `Parcel ${updatedParcel.parcel_id || updatedParcel.parcel_number} Status`,
      updatedParcel.parcel_id || updatedParcel.id,
      {
        sheetRow: updatedParcel.sheet_row,
        matchFields: [{ key: 'parcel_id', value: updatedParcel.parcel_id || updatedParcel.id }],
      }
    );
    if (newAlert && gasUrlInput.trim()) {
      void mutateRecordViaAppsScript(
        gasUrlInput,
        'appendRecord',
        'status_workflow_alerts',
        newAlert as unknown as Record<string, unknown>,
        newAlert.id
      );
    }
  };

  const handleAdvance10_1aAfterPrint = (parcel: LandParcel, person?: LandPerson | null) => {
    if (!canMutateData) return;
    const today = new Date().toISOString().slice(0, 10);
    const targets = person
      ? [person]
      : dataset.Land_person.filter(
          (o) =>
            (o.parcel_id === parcel.id || o.parcel_id === parcel.parcel_id) &&
            isPerson10_1aStatus(o.current_status)
        );
    for (const owner of targets) {
      handleSavePerson(
        {
          ...owner,
          current_status: 'තක්සේරු වාර්තාව ඉල්ලා යැව්වා',
          status_date: today,
        },
        'edit'
      );
    }
    const valuationSub =
      BI13_SUB_STATUSES.find((s) => s.id === 'BI13-10-02') ||
      BI13_SUB_STATUSES.find((s) => s.stageCode === '13_VALUATION');
    handleAdvanceParcelStage(parcel.id, '13_VALUATION', valuationSub, today);
    setSheetSyncStatus(
      pickLang(
        lang,
        '10(1)(අ) තීරණය මුද්‍රණය කළ බැවින් ඊළඟ අදියර (තක්සේරු වාර්තාව ඉල්ලා යැව්වා) වෙත ස්වයංක්‍රීයව යාවත්කාලීන විය.',
        '10(1)(அ) தீர்மானம் அச்சிடப்பட்டதால் அடுத்த நிலைக்கு தானாக மாற்றப்பட்டது.',
        '10(1)(a) Decision printed — automatically advanced to Valuation Report Requested.'
      )
    );
  };

  const handleCompleteAlert = (alertId: string) => {
    if (!canMutateData) return;
    const now = new Date().toISOString();
    setDataset((prev) => {
      const exists = prev.status_workflow_alerts.some((a) => a.id === alertId);
      if (exists) {
        const matched = prev.status_workflow_alerts.find((a) => a.id === alertId);
        const proj = prev.Land_projects.find((p) => p.id === matched?.project_id);
        return {
          ...prev,
          status_workflow_alerts: prev.status_workflow_alerts.map((a) =>
            a.id === alertId
              ? {
                  ...a,
                  is_completed: true,
                  completed_by: currentUser?.full_name || 'Subject Officer',
                  completed_at: now,
                  updated_at: now,
                }
              : a
          ),
          audit_log: [
            makeAuditEntry('COMPLETE_ALERT', 'status_workflow_alerts', alertId, `Completed SLA alert: ${matched?.sub_status || matched?.latest_status || alertId}`, {
              project_code: proj?.project_code || '',
              parcel_id: matched?.parcel_id || '',
              person_id: matched?.person_id || '',
              previous_value: 'Pending',
            }),
            ...prev.audit_log,
          ],
        };
      }
      const derived = deriveParcelWorkflowAlerts(prev).find((a) => a.id === alertId);
      if (!derived) return prev;
      const proj = prev.Land_projects.find((p) => p.id === derived.project_id);
      return {
        ...prev,
        status_workflow_alerts: [
          {
            ...derived,
            id: `CLR-${Date.now()}`,
            is_completed: true,
            completed_by: currentUser?.full_name || 'Subject Officer',
            completed_at: now,
            updated_at: now,
          },
          ...prev.status_workflow_alerts,
        ],
        audit_log: [
          makeAuditEntry('COMPLETE_ALERT', 'status_workflow_alerts', alertId, `Completed SLA alert: ${derived.sub_status || derived.latest_status || alertId}`, {
            project_code: proj?.project_code || '',
            parcel_id: derived.parcel_id || '',
            person_id: derived.person_id || '',
            previous_value: 'Pending',
          }),
          ...prev.audit_log,
        ],
      };
    });
  };

  const handleUpdateParcelPolygon = (
    parcelId: string,
    polygon: LatLngPoint[],
    centroid: LatLngPoint,
    areaSqMeters: number,
    kmlSourceName: string
  ) => {
    if (!canMutateData) return;
    const parcel = dataset.land_parcel.find((p) => p.id === parcelId);
    const roundedCentroid: LatLngPoint = {
      lat: Number(centroid.lat.toFixed(6)),
      lng: Number(centroid.lng.toFixed(6)),
    };
    const roundedPolygon: LatLngPoint[] = polygon.map((pt) => ({
      lat: Number(pt.lat.toFixed(6)),
      lng: Number(pt.lng.toFixed(6)),
    }));
    const existing = dataset.parcel_gis_media[parcelId] || { parcel_id: parcelId, media: [] };
    const nextMeta: ParcelGisMeta = {
      ...existing,
      parcel_id: parcelId,
      polygon: roundedPolygon,
      centroid: roundedCentroid,
      areaSqMeters,
      kmlSourceName,
    };

    const existingLoc = (parcel?.location || '').trim();
    const shouldSyncLocation =
      Boolean(parcel) &&
      (!existingLoc ||
        existingLoc.toLowerCase() === 'matara' ||
        Boolean(parseLatLngFromLocation(existingLoc)));
    const nextLocationStr = `${roundedCentroid.lat}, ${roundedCentroid.lng}`;
    const updatedParcel =
      parcel && shouldSyncLocation ? { ...parcel, location: nextLocationStr } : parcel;

    setDataset((prev) => ({
      ...prev,
      land_parcel:
        updatedParcel && shouldSyncLocation
          ? prev.land_parcel.map((p) => (p.id === parcelId ? updatedParcel : p))
          : prev.land_parcel,
      parcel_gis_media: {
        ...prev.parcel_gis_media,
        [parcelId]: nextMeta,
      },
      audit_log: [
        makeAuditEntry(
          'UPDATE_KML',
          'parcel_gis_media',
          parcel?.parcel_id || parcelId,
          `${kmlSourceName} (${nextLocationStr})`,
          {
            project_code: parcel?.project_code || '',
            parcel_id: parcel?.parcel_id || parcelId,
            previous_value: existing.kmlSourceName || existingLoc || '',
          }
        ),
        ...prev.audit_log,
      ],
    }));

    const canonicalParcelId = parcel?.parcel_id || parcelId;
    const gisPayload = serializeParcelGisForSheet(nextMeta, parcel);
    syncSheetAndGas(
      'updateRecord',
      'parcel_gis_media',
      ['parcel_gis_media'],
      gisPayload,
      `KML / GIS (${parcel?.parcel_number || canonicalParcelId})`,
      canonicalParcelId,
      {
        matchFields: [{ key: 'parcel_id', value: canonicalParcelId }],
      }
    );
    if (updatedParcel && shouldSyncLocation && gasUrlInput.trim()) {
      const parentProj = dataset.Land_projects.find((pr) => pr.id === updatedParcel.project_id);
      void mutateRecordViaAppsScript(
        gasUrlInput,
        'updateRecord',
        'land_parcel',
        serializeParcelForSheet(updatedParcel, parentProj),
        canonicalParcelId,
        updatedParcel.sheet_row
      );
    }
  };

  const handleClearParcelPolygon = (parcelId: string) => {
    if (!canMutateData) return;
    const parcelIdx = Math.max(0, dataset.land_parcel.findIndex((p) => p.id === parcelId));
    const parcel = dataset.land_parcel.find((p) => p.id === parcelId);
    const existing = dataset.parcel_gis_media[parcelId];
    const offset = (parcelIdx % 8) * 0.0007;
    const fallbackCentroid: LatLngPoint = {
      lat: Number((5.9485 + offset).toFixed(6)),
      lng: Number((80.5353 + offset).toFixed(6)),
    };
    const nextMeta: ParcelGisMeta = {
      parcel_id: parcelId,
      centroid: fallbackCentroid,
      polygon: buildPolygonFromCentroid(fallbackCentroid),
      media: existing?.media || [],
      ...(existing?.boundaries ? { boundaries: existing.boundaries } : {}),
    };

    const hadGpsInLocation = Boolean(parcel && parseLatLngFromLocation(parcel.location));
    const updatedParcel = parcel && hadGpsInLocation ? { ...parcel, location: '' } : parcel;

    setDataset((prev) => ({
      ...prev,
      land_parcel:
        updatedParcel && hadGpsInLocation
          ? prev.land_parcel.map((p) => (p.id === parcelId ? updatedParcel : p))
          : prev.land_parcel,
      parcel_gis_media: {
        ...prev.parcel_gis_media,
        [parcelId]: nextMeta,
      },
      audit_log: [
        makeAuditEntry(
          'CLEAR_KML',
          'parcel_gis_media',
          parcel?.parcel_id || parcelId,
          `Cleared KML / GIS location (${existing?.kmlSourceName || parcel?.location || 'Reset'})`,
          {
            project_code: parcel?.project_code || '',
            parcel_id: parcel?.parcel_id || parcelId,
            previous_value: existing?.kmlSourceName || parcel?.location || '',
          }
        ),
        ...prev.audit_log,
      ],
    }));

    const canonicalParcelId = parcel?.parcel_id || parcelId;
    syncSheetAndGas(
      'updateRecord',
      'parcel_gis_media',
      ['parcel_gis_media'],
      serializeParcelGisForSheet(nextMeta, updatedParcel || parcel),
      `Clear KML / GIS (${parcel?.parcel_number || canonicalParcelId})`,
      canonicalParcelId,
      {
        matchFields: [{ key: 'parcel_id', value: canonicalParcelId }],
      }
    );
    if (updatedParcel && hadGpsInLocation && gasUrlInput.trim()) {
      const parentProj = dataset.Land_projects.find((pr) => pr.id === updatedParcel.project_id);
      void mutateRecordViaAppsScript(
        gasUrlInput,
        'updateRecord',
        'land_parcel',
        serializeParcelForSheet(updatedParcel, parentProj),
        canonicalParcelId,
        updatedParcel.sheet_row
      );
    }
  };

  const handleAddMedia = (parcelId: string, item: DriveMediaItem) => {
    if (!canMutateData) return;
    const parcel = dataset.land_parcel.find((p) => p.id === parcelId);
    const gpsFallback = parseLatLngFromLocation(parcel?.location) || { lat: 5.9485, lng: 80.5353 };
    const existing = dataset.parcel_gis_media[parcelId] || {
      parcel_id: parcelId,
      centroid: gpsFallback,
      polygon: [],
      media: [],
    };
    const nextMeta: ParcelGisMeta = {
      ...existing,
      media: [item, ...existing.media],
    };

    setDataset((prev) => ({
      ...prev,
      parcel_gis_media: {
        ...prev.parcel_gis_media,
        [parcelId]: nextMeta,
      },
    }));

    const canonicalParcelId = parcel?.parcel_id || parcelId;
    syncSheetAndGas(
      'updateRecord',
      'parcel_gis_media',
      ['parcel_gis_media'],
      serializeParcelGisForSheet(nextMeta, parcel),
      `Media (${item.name})`,
      canonicalParcelId,
      {
        matchFields: [{ key: 'parcel_id', value: canonicalParcelId }],
      }
    );
  };

  const handleArchiveDriveMediaAfterCleanup = (
    archivedItems: Array<{ driveFileId: string; thumbnailDataUrl?: string }>,
    zipFileName: string,
    removedFromDrive: boolean
  ) => {
    if (archivedItems.length === 0) return;
    const byId = new Map(archivedItems.map((it) => [it.driveFileId.trim(), it]));
    const today = new Date().toISOString().slice(0, 10);

    const extractIdFromUrl = (url?: string) => {
      if (!url) return '';
      const m1 = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (m1?.[1]) return m1[1];
      const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      return m2?.[1] || '';
    };

    const changedParcelGis: Array<{ parcel?: LandParcel; meta: ParcelGisMeta }> = [];
    const changedProjects: LandProject[] = [];

    setDataset((prev) => {
      const nextGis = { ...prev.parcel_gis_media };
      for (const [parcelId, meta] of Object.entries(prev.parcel_gis_media)) {
        let parcelChanged = false;
        const nextMedia = (meta.media || []).map((m) => {
          const idCandidate = (m.driveFileId || extractIdFromUrl(m.webViewLink)).trim();
          const match = idCandidate ? byId.get(idCandidate) : undefined;
          if (!match) return m;
          const nextThumb = m.previewDataUrl || match.thumbnailDataUrl || undefined;
          if (removedFromDrive) {
            parcelChanged = true;
            return {
              ...m,
              previewDataUrl: nextThumb,
              archivedDriveFileId: idCandidate,
              driveFileId: undefined,
              webViewLink: undefined,
              archivedToZipAt: today,
              archiveZipName: zipFileName,
            };
          }
          if (nextThumb && nextThumb !== m.previewDataUrl) {
            parcelChanged = true;
            return { ...m, previewDataUrl: nextThumb };
          }
          return m;
        });

        if (parcelChanged) {
          const updatedMeta: ParcelGisMeta = { ...meta, media: nextMedia };
          nextGis[parcelId] = updatedMeta;
          const pcl = prev.land_parcel.find((p) => p.id === parcelId);
          changedParcelGis.push({ parcel: pcl, meta: updatedMeta });
        }
      }

      const nextProjects = prev.Land_projects.map((proj) => {
        let projChanged = false;
        const nextGazettes = (proj.gazette_files || []).map((gf) => {
          const idCandidate = (gf.driveFileId || extractIdFromUrl(gf.url)).trim();
          const match = idCandidate ? byId.get(idCandidate) : undefined;
          if (!match) return gf;
          const nextThumb = gf.previewDataUrl || match.thumbnailDataUrl || undefined;
          if (removedFromDrive) {
            projChanged = true;
            return {
              ...gf,
              previewDataUrl: nextThumb,
              archivedDriveFileId: idCandidate,
              driveFileId: undefined,
              url: '',
              archivedToZipAt: today,
              archiveZipName: zipFileName,
            };
          }
          if (nextThumb && nextThumb !== gf.previewDataUrl) {
            projChanged = true;
            return { ...gf, previewDataUrl: nextThumb };
          }
          return gf;
        });
        if (!projChanged) return proj;
        const updatedProj: LandProject = { ...proj, gazette_files: nextGazettes };
        changedProjects.push(updatedProj);
        return updatedProj;
      });

      return {
        ...prev,
        parcel_gis_media: nextGis,
        Land_projects: nextProjects,
      };
    });

    if (gasUrlInput.trim()) {
      for (const item of changedParcelGis) {
        const canonicalId = item.parcel?.parcel_id || item.meta.parcel_id;
        void mutateRecordViaAppsScript(
          gasUrlInput,
          'updateRecord',
          'parcel_gis_media',
          serializeParcelGisForSheet(item.meta, item.parcel),
          canonicalId
        );
      }
      for (const proj of changedProjects) {
        void mutateRecordViaAppsScript(
          gasUrlInput,
          'updateRecord',
          'land-projects',
          serializeProjectForSheet(proj),
          proj.project_code || proj.id,
          proj.sheet_row
        );
      }
    }
  };

  const handleCreateSubmission = async (
    payload: Omit<CitizenSubmission, 'id' | 'status' | 'created_at' | 'updated_at'>
  ): Promise<CitizenSubmission> => {
    let created: CitizenSubmission | null = null;
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(payload),
      }).catch(() => null);
      if (res && res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const data = (await res.json()) as { submission?: CitizenSubmission };
        if (data.submission) created = data.submission;
      }
    } catch {
      // Fallback to GAS / local creation
    }

    if (!created) {
      const now = new Date().toISOString();
      created = {
        ...payload,
        id: `SUB-${Date.now()}`,
        status: 'submitted',
        created_at: now,
        updated_at: now,
      };
    }

    const finalSub = created;
    setDataset((prev) => ({
      ...prev,
      citizen_submissions: [
        finalSub,
        ...(prev.citizen_submissions || []).filter((s) => s.id !== finalSub.id),
      ],
      ...(currentUser
        ? {
            audit_log: [
              makeAuditEntry(
                'SUBMIT_FEEDBACK',
                'citizen_submissions',
                finalSub.id,
                `${finalSub.category}: ${finalSub.subject}`,
                {
                  project_code: finalSub.project_code,
                  parcel_id: finalSub.parcel_id,
                }
              ),
              ...prev.audit_log,
            ],
          }
        : {}),
    }));

    const sheetPayload = serializeCitizenSubmissionForSheet(finalSub);
    if (currentUser) {
      syncSheetAndGas(
        'appendRecord',
        'citizen_submissions',
        ['citizen_submissions', 'citizen-submissions'],
        sheetPayload,
        `Submission ${finalSub.id}`,
        finalSub.id
      );
    } else if (gasUrlInput.trim()) {
      void mutateRecordViaAppsScript(
        gasUrlInput,
        'appendRecord',
        'citizen_submissions',
        sheetPayload,
        finalSub.id
      );
    }
    return finalSub;
  };

  const handleUpdateSubmission = async (
    id: string,
    patch: Partial<CitizenSubmission>,
    auditLabel: string
  ): Promise<void> => {
    const existing = (dataset.citizen_submissions || []).find((s) => s.id === id);
    if (!existing) return;
    let updated: CitizenSubmission = {
      ...existing,
      ...patch,
      updated_at: new Date().toISOString(),
    };

    if (authToken) {
      try {
        const res = await fetch(`/api/submissions/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(patch),
        }).catch(() => null);
        if (res && res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = (await res.json()) as { submission?: CitizenSubmission };
          if (data.submission) updated = { ...existing, ...data.submission };
        }
      } catch {
        // Ignore network errors if running static GAS mode
      }
    }

    setDataset((prev) => ({
      ...prev,
      citizen_submissions: (prev.citizen_submissions || []).map((s) => (s.id === id ? updated : s)),
      audit_log: [
        makeAuditEntry('SUBMISSION_ACTION', 'citizen_submissions', id, auditLabel, {
          project_code: updated.project_code,
          parcel_id: updated.parcel_id,
          previous_value: existing.status,
        }),
        ...prev.audit_log,
      ],
    }));

    syncSheetAndGas(
      'updateRecord',
      'citizen_submissions',
      ['citizen_submissions', 'citizen-submissions'],
      serializeCitizenSubmissionForSheet(updated),
      auditLabel,
      id,
      {
        sheetRow: updated.sheet_row,
        matchFields: [{ key: 'id', value: id }],
      }
    );
  };

  const handleLookupPublicSubmission = async (refId: string, nic: string): Promise<CitizenSubmission[]> => {
    const cleanRef = refId.trim().toUpperCase();
    const cleanNic = nic.trim().toUpperCase();
    try {
      const res = await fetch(
        `/api/submissions?ref=${encodeURIComponent(cleanRef)}&nic=${encodeURIComponent(cleanNic)}`
      ).catch(() => null);
      if (res && res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const data = (await res.json()) as { submissions?: CitizenSubmission[] };
        if (Array.isArray(data.submissions)) return data.submissions;
      }
    } catch {
      // Fallback to local/GAS-synced dataset
    }
    return (dataset.citizen_submissions || []).filter(
      (s) => s.id.toUpperCase() === cleanRef && (s.submitter_nic || '').toUpperCase() === cleanNic
    );
  };

  const handleSaveIssuedDocument = async (doc: IssuedDocumentRecord): Promise<void> => {
    if (currentUser?.role !== 'subject_officer') return;
    const exists = (dataset.issued_documents || []).some((d) => d.id === doc.id);
    let savedDoc: IssuedDocumentRecord = {
      ...doc,
      updated_at: new Date().toISOString(),
    };

    if (authToken) {
      try {
        const endpoint = exists ? `/api/issued-documents/${encodeURIComponent(doc.id)}` : '/api/issued-documents';
        const res = await fetch(endpoint, {
          method: exists ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(doc),
        }).catch(() => null);
        if (res && res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = (await res.json()) as { document?: IssuedDocumentRecord };
          if (data.document) savedDoc = { ...doc, ...data.document };
        }
      } catch {
        // Continue with GAS / local save
      }
    }

    setDataset((prev) => {
      const nextList = exists
        ? (prev.issued_documents || []).map((d) => (d.id === savedDoc.id ? savedDoc : d))
        : [savedDoc, ...(prev.issued_documents || [])];
      return {
        ...prev,
        issued_documents: nextList,
        audit_log: [
          makeAuditEntry(
            exists ? 'UPDATE_DOCUMENT' : 'CREATE_DOCUMENT',
            'issued_documents',
            savedDoc.id,
            `${savedDoc.doc_kind.toUpperCase()} · ${savedDoc.my_no} · ${savedDoc.subject || savedDoc.notice_section_label || ''}`,
            {
              project_code: savedDoc.project_code,
              parcel_id: savedDoc.parcel_id,
              person_id: savedDoc.person_id,
            }
          ),
          ...prev.audit_log,
        ],
      };
    });

    syncSheetAndGas(
      exists ? 'updateRecord' : 'appendRecord',
      'issued_documents',
      ['issued_documents', 'issued-documents'],
      serializeIssuedDocumentForSheet(savedDoc),
      `${savedDoc.doc_kind === 'notice' ? 'Notice' : 'Letter'} ${savedDoc.my_no}`,
      savedDoc.id,
      {
        sheetRow: savedDoc.sheet_row,
        matchFields: [{ key: 'id', value: savedDoc.id }],
      }
    );
  };

  const handleSignIssuedDocument = async (
    doc: IssuedDocumentRecord,
    note: string
  ): Promise<IssuedDocumentRecord | void> => {
    const role = currentUser?.role;
    if (role !== 'divisional_secretary' && role !== 'assistant_divisional_secretary') return;
    if (
      (doc.signature_target_role === 'divisional_secretary' && role !== 'divisional_secretary') ||
      (doc.signature_target_role === 'assistant_divisional_secretary' &&
        role !== 'assistant_divisional_secretary')
    ) {
      return;
    }

    const nowIso = new Date().toISOString();
    let signedDoc: IssuedDocumentRecord = {
      ...doc,
      signature_status: 'digitally_signed',
      signed_by: currentUser?.full_name || currentUser?.username || 'Signatory Officer',
      signed_role: role,
      signed_at: nowIso,
      digital_signature_hash:
        doc.digital_signature_hash ||
        `DSIG-${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
      digital_signature_note: note,
      updated_at: nowIso,
    };

    if (authToken) {
      try {
        const res = await fetch(`/api/issued-documents/${encodeURIComponent(doc.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            signature_status: 'digitally_signed',
            digital_signature_note: note,
          }),
        }).catch(() => null);
        if (res && res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = (await res.json()) as { document?: IssuedDocumentRecord };
          if (data.document) signedDoc = { ...signedDoc, ...data.document };
        }
      } catch {
        // Fallback to local/Sheet sync
      }
    }

    setDataset((prev) => ({
      ...prev,
      issued_documents: (prev.issued_documents || []).map((d) =>
        d.id === signedDoc.id ? signedDoc : d
      ),
      audit_log: [
        makeAuditEntry(
          'DIGITAL_SIGN_DOCUMENT',
          'issued_documents',
          signedDoc.id,
          `Digitally signed ${signedDoc.my_no} (${signedDoc.digital_signature_hash})`,
          {
            project_code: signedDoc.project_code,
            parcel_id: signedDoc.parcel_id,
            person_id: signedDoc.person_id,
          }
        ),
        ...prev.audit_log,
      ],
    }));

    syncSheetAndGas(
      'updateRecord',
      'issued_documents',
      ['issued_documents', 'issued-documents'],
      serializeIssuedDocumentForSheet(signedDoc),
      `Digitally Signed ${signedDoc.my_no}`,
      signedDoc.id,
      {
        sheetRow: signedDoc.sheet_row,
        matchFields: [{ key: 'id', value: signedDoc.id }],
      }
    );

    return signedDoc;
  };

  const handleDeleteIssuedDocument = async (docId: string): Promise<void> => {
    if (currentUser?.role !== 'subject_officer') return;
    const existing = (dataset.issued_documents || []).find((d) => d.id === docId);
    if (!existing) return;

    if (authToken) {
      await fetch(`/api/issued-documents/${encodeURIComponent(docId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => null);
    }

    setDataset((prev) => ({
      ...prev,
      issued_documents: (prev.issued_documents || []).filter((d) => d.id !== docId),
      audit_log: [
        makeAuditEntry(
          'DELETE_DOCUMENT',
          'issued_documents',
          docId,
          `Removed ${existing.doc_kind} ${existing.my_no}`,
          {
            project_code: existing.project_code,
            parcel_id: existing.parcel_id,
          }
        ),
        ...prev.audit_log,
      ],
    }));

    syncSheetAndGas(
      'deleteRecord',
      'issued_documents',
      ['issued_documents', 'issued-documents'],
      { id: docId },
      `Document ${existing.my_no}`,
      docId,
      {
        sheetRow: existing.sheet_row,
        matchFields: [{ key: 'id', value: docId }],
      }
    );
  };

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; chipClass: string }> = [
    {
      id: 'overview',
      label: t(lang, 'navOverview'),
      icon: <FolderKanban className="h-4 w-4" />,
      chipClass: 'from-violet-600 to-purple-600 text-white',
    },
    {
      id: 'projects',
      label: t(lang, 'navProjects'),
      icon: <Database className="h-4 w-4" />,
      chipClass: 'from-amber-500 to-orange-500 text-white',
    },
    ...(!isLandowner
      ? [
          {
            id: 'payment_verify' as NavTab,
            label: t(lang, 'navPaymentVerify'),
            icon: <ClipboardCheck className="h-4 w-4" />,
            chipClass: 'from-teal-500 to-emerald-600 text-white',
          },
        ]
      : []),
    {
      id: 'map',
      label: t(lang, 'navMap'),
      icon: <MapIcon className="h-4 w-4" />,
      chipClass: 'from-emerald-500 to-teal-600 text-white',
    },
    {
      id: 'alerts',
      label: t(lang, 'navAlerts'),
      icon: <AlertTriangle className="h-4 w-4" />,
      chipClass: 'from-rose-500 to-pink-600 text-white',
    },
    {
      id: 'reports',
      label: t(lang, 'navReports'),
      icon: <FileSpreadsheet className="h-4 w-4" />,
      chipClass: 'from-sky-500 to-indigo-600 text-white',
    },
    ...(!isLandowner
      ? [
          {
            id: 'notices_letters' as NavTab,
            label: t(lang, 'navNoticesLetters'),
            icon: <FileText className="h-4 w-4" />,
            chipClass: 'from-amber-500 to-yellow-600 text-violet-950',
          },
        ]
      : []),
    {
      id: 'media',
      label: t(lang, 'navMedia'),
      icon: <HardDrive className="h-4 w-4" />,
      chipClass: 'from-fuchsia-500 to-purple-600 text-white',
    },
    {
      id: 'submissions',
      label: t(lang, 'navSubmissions'),
      icon: <MessageSquarePlus className="h-4 w-4" />,
      chipClass: 'from-amber-500 to-rose-500 text-white',
    },
    ...(!isLandowner
      ? [
          {
            id: 'users' as NavTab,
            label: t(lang, 'navUsers'),
            icon: <Users className="h-4 w-4" />,
            chipClass: 'from-indigo-500 to-violet-600 text-white',
          },
        ]
      : []),
    ...(canManageOfficeSettings
      ? [
          {
            id: 'office_settings' as NavTab,
            label: t(lang, 'navOfficeSettings'),
            icon: <Settings className="h-4 w-4" />,
            chipClass: 'from-violet-600 to-fuchsia-600 text-white',
          },
        ]
      : []),
    ...(canAccessDeployTab
      ? [
          {
            id: 'deploy' as NavTab,
            label: t(lang, 'navDeploy'),
            icon: <Cloud className="h-4 w-4" />,
            chipClass: 'from-amber-500 to-yellow-600 text-violet-950',
          },
        ]
      : []),
  ];

  const inspectedProject = useMemo(
    () => visibleProjects.find((p) => p.id === inspectedProjectId) || null,
    [visibleProjects, inspectedProjectId]
  );

  const openProjectDossier = (proj: LandProject) => {
    setInspectedProjectId(proj.id);
    const q = searchQuery.trim().toLowerCase();
    const qNorm = normMatchKey(searchQuery);
    if (!q || !qNorm) {
      setDossierSearch('');
      return;
    }
    const projMatchesDirectly =
      (proj.project_code || '').toLowerCase().includes(q) ||
      normMatchKey(proj.project_code).includes(qNorm) ||
      (proj.project_name || '').toLowerCase().includes(q) ||
      (proj.requesting_institution || '').toLowerCase().includes(q) ||
      (proj.gn_division || '').toLowerCase().includes(q) ||
      (proj.gazette_number || '').toLowerCase().includes(q) ||
      (proj.acquisition_ref || '').toLowerCase().includes(q);
    if (projMatchesDirectly) {
      setDossierSearch('');
      return;
    }
    setDossierSearch(searchQuery.trim());
  };

  const gazettePreviewModal = gazettePreviewTarget ? (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-violet-950/75 p-4 backdrop-blur-sm"
      onClick={() => setGazettePreviewTarget(null)}
    >
      <div
        className="royal-glass flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
          <div>
            <h4 className="text-sm font-bold text-violet-950 dark:text-white">
              {gazettePreviewTarget.project.project_code} · {gazettePreviewTarget.file.name}
            </h4>
            <p className="text-[11px] text-violet-600 dark:text-violet-300">
              {gazettePreviewTarget.project.gazette_number || gazettePreviewTarget.project.project_name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(gazettePreviewTarget.file.previewDataUrl || gazettePreviewTarget.file.url) && (
              <button
                type="button"
                onClick={() => printAttachmentInIframe(gazettePreviewTarget.file.name, gazettePreviewTarget.file)}
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Printer className="h-3.5 w-3.5" />
                {pickLang(lang, 'මුද්‍රණය', 'அச்சிடு', 'Print')}
              </button>
            )}
            {gazettePreviewTarget.file.url && (
              <a
                href={gazettePreviewTarget.file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Google Drive
              </a>
            )}
            {(gazettePreviewTarget.file.previewDataUrl || gazettePreviewTarget.file.url) && (
              <a
                href={gazettePreviewTarget.file.previewDataUrl || gazettePreviewTarget.file.url}
                download={gazettePreviewTarget.file.name}
                className="inline-flex items-center gap-1 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 dark:border-violet-700 dark:text-amber-200"
              >
                <Download className="h-3.5 w-3.5" />
                {pickLang(lang, 'බාගන්න', 'பதிவிறக்கு', 'Download')}
              </a>
            )}
            <button
              type="button"
              onClick={() => setGazettePreviewTarget(null)}
              className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
            >
              {t(lang, 'close')}
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto rounded-xl bg-slate-100 p-2 dark:bg-violet-950">
          {(gazettePreviewTarget.file.mimeType || '').startsWith('image/') &&
          (gazettePreviewTarget.file.previewDataUrl || gazettePreviewTarget.file.url) ? (
            <img
              src={gazettePreviewTarget.file.previewDataUrl || gazettePreviewTarget.file.url}
              alt={gazettePreviewTarget.file.name}
              className="mx-auto max-h-[70vh] rounded-lg object-contain"
            />
          ) : gazettePreviewTarget.file.previewDataUrl || gazettePreviewTarget.file.url ? (
            <iframe
              title={gazettePreviewTarget.file.name}
              src={gazettePreviewTarget.file.previewDataUrl || gazettePreviewTarget.file.url}
              className="h-[70vh] w-full rounded-lg border-0 bg-white"
            />
          ) : (
            <div className="flex h-56 flex-col items-center justify-center p-6 text-center text-xs text-violet-900 dark:text-violet-100">
              <FileText className="mb-2 h-8 w-8 text-amber-600 dark:text-amber-400" />
              <p className="font-bold">
                {pickLang(
                  lang,
                  'මෙම ගැසට් ගොනුව ZIP Backup ලෙස බාගත කර ඇත',
                  'இந்த வர்த்தமானி கோப்பு ZIP காப்பாகப் பதிவிறக்கப்பட்டுள்ளது',
                  'This Gazette file has been archived to an offline ZIP Backup'
                )}
              </p>
              <p className="mt-1 text-violet-700 dark:text-violet-300">
                {gazettePreviewTarget.file.archiveZipName || gazettePreviewTarget.file.archivedToZipAt || ''}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  ) : null;

  // Show eye-catching Login Page first when unauthenticated and not in guest preview
  if (!currentUser && !previewMode) {
    return (
      <LoginPortalPage
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onAuthenticated={handleAuthenticatedUser}
        onEnterPreview={() => {
          setPreviewMode(true);
          if (isValidAppsScriptUrl(gasUrlInput)) {
            void handleSyncFromAppsScript(true, gasUrlInput);
          }
        }}
        gasUrlInput={gasUrlInput}
        onGasUrlInputChange={setGasUrlInput}
        officeSettings={officeSettings}
      />
    );
  }

  // Public read-only status portal (strictly non-sensitive project/parcel/claimant/gazette/status data)
  if (!currentUser && previewMode) {
    return (
      <>
        <PublicPortalView
          lang={lang}
          onChangeLang={setLang}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          dataset={dataset}
          initialParcelFilter={initialParcelFilter}
          gasUrlInput={gasUrlInput}
          onOpenSignIn={() => setAuthModalOpen(true)}
          onBackToLogin={() => setPreviewMode(false)}
          onPreviewGazette={(file, project) => setGazettePreviewTarget({ file, project })}
          onSubmitFeedback={handleCreateSubmission}
          onLookupSubmissionStatus={handleLookupPublicSubmission}
        />
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          lang={lang}
          onAuthenticated={handleAuthenticatedUser}
          gasUrlInput={gasUrlInput}
          onGasUrlInputChange={setGasUrlInput}
        />
        {gazettePreviewModal}
      </>
    );
  }

  const phaseDefinitions: Array<{ phase: number; si: string; ta: string; en: string; gradient: string }> = [
    { phase: 1, si: 'අදියර 1 · යෝජනා', ta: 'நிலை 1 · முன்மொழிவுகள்', en: 'Phase 1 · Proposals', gradient: 'from-violet-600 to-purple-700' },
    { phase: 2, si: 'අදියර 2 · 2 වගන්තිය', ta: 'நிலை 2 · பிரிவு 2', en: 'Phase 2 · Section 2', gradient: 'from-indigo-600 to-blue-700' },
    { phase: 3, si: 'අදියර 3 · 4 වගන්තිය', ta: 'நிலை 3 · பிரிவு 4', en: 'Phase 3 · Section 4', gradient: 'from-amber-500 to-orange-600' },
    { phase: 4, si: 'අදියර 4 · 5–6 වගන්තිය', ta: 'நிலை 4 · பிரிவு 5–6', en: 'Phase 4 · Section 5–6', gradient: 'from-fuchsia-600 to-pink-600' },
    { phase: 5, si: 'අදියර 5 · 7–9 වගන්තිය', ta: 'நிலை 5 · பிரிவு 7–9', en: 'Phase 5 · Section 7–9', gradient: 'from-cyan-600 to-sky-700' },
    { phase: 6, si: 'අදියර 6 · 38 / 38(අ) වගන්තිය', ta: 'நிலை 6 · பிரிவு 38 / 38(அ)', en: 'Phase 6 · Sec 38 / 38(a)', gradient: 'from-emerald-600 to-teal-700' },
  ];

  return (
    <div className="royal-ambient-bg min-h-screen text-violet-950 dark:text-violet-50 print:bg-white">
      <StateEmblemWatermark />
      <div className="flex min-h-screen print:block">
        {/* Desktop Colorful Royal Violet + Gold Glass Sidebar */}
        <aside className="no-print royal-glass hidden w-68 shrink-0 flex-col border-r border-violet-200/70 lg:flex dark:border-amber-400/20">
          <div className="border-b border-violet-200/70 px-5 py-5 dark:border-amber-400/20">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-md ring-1 ring-amber-400/50">
                <img
                  src="/assets/aistudio/images_7190501d.png"
                  alt="ශ්‍රී ලංකා රාජ්‍ය ලාංඡනය"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold tracking-tight text-violet-950 dark:text-amber-100">
                  {lang === 'si'
                    ? officeSettings.brand_title_si
                    : lang === 'ta'
                      ? officeSettings.brand_title_ta || officeSettings.brand_title_si
                      : officeSettings.brand_title_en}
                </h1>
                <p className="truncate text-[11px] text-violet-700/80 dark:text-violet-300">
                  {t(lang, 'subBrand')}
                </p>
              </div>
            </div>
          </div>

          <nav className="flex-1 space-y-1.5 p-3">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-violet-700 via-purple-700 to-amber-600 text-white shadow-md shadow-violet-900/20'
                      : 'text-violet-900 hover:bg-violet-100/80 dark:text-violet-200 dark:hover:bg-violet-900/45'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${item.chipClass} shadow-xs`}
                  >
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-violet-200/70 p-4 text-xs dark:border-amber-400/20">
            <p className="font-bold text-violet-950 dark:text-amber-200">
              {lang === 'si'
                ? officeSettings.office_name_si
                : lang === 'ta'
                  ? officeSettings.office_name_ta || officeSettings.office_name_si
                  : officeSettings.office_name_en}
            </p>
            <p className="mt-0.5 text-[11px] text-violet-700/80 dark:text-violet-300">
              {visibleProjects.length} {pickLang(lang, 'ව්‍යාපෘති', 'திட்டங்கள்', 'Projects')}
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-40 flex lg:hidden">
            <div className="fixed inset-0 bg-violet-950/60 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
            <div className="royal-glass relative z-10 flex w-72 flex-col p-4 shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-sm ring-1 ring-amber-400/50">
                    <img
                      src="/assets/aistudio/images_7190501d.png"
                      alt="ශ්‍රී ලංකා රාජ්‍ය ලාංඡනය"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="truncate text-sm font-bold text-violet-950 dark:text-amber-100">
                    {lang === 'si'
                      ? officeSettings.brand_title_si
                      : lang === 'ta'
                        ? officeSettings.brand_title_ta || officeSettings.brand_title_si
                        : officeSettings.brand_title_en}
                  </span>
                </div>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1 text-violet-700 dark:text-amber-300">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1.5">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold ${
                      activeTab === item.id
                        ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white'
                        : 'text-violet-900 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-violet-900/50'
                    }`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${item.chipClass}`}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col print:block">
          {/* Top Header */}
          <header className="no-print royal-glass sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-violet-200/70 px-4 py-3 sm:px-6 dark:border-amber-400/20">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-xl border border-violet-200 p-2 text-violet-800 lg:hidden dark:border-violet-700 dark:text-amber-300"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="truncate text-xs text-violet-700 dark:text-violet-300">
                <span>
                  {lang === 'si'
                    ? officeSettings.office_name_si
                    : lang === 'ta'
                      ? officeSettings.office_name_ta || officeSettings.office_name_si
                      : officeSettings.office_name_en}
                </span>
                <span className="mx-1.5" aria-hidden="true">/</span>
                <span className="font-bold text-violet-950 dark:text-amber-200">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Trilingual Switcher */}
              <div className="flex items-center rounded-xl border border-violet-200/80 bg-white/75 p-0.5 dark:border-amber-400/25 dark:bg-violet-950/75">
                {(['si', 'ta', 'en'] as Language[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                      lang === code
                        ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white'
                        : 'text-violet-800 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-violet-900'
                    }`}
                  >
                    {code === 'si' ? 'සිං' : code === 'ta' ? 'தமி' : 'EN'}
                  </button>
                ))}
              </div>

              {/* Theme Switch */}
              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-violet-200/80 bg-white/75 text-violet-900 hover:bg-violet-100 dark:border-amber-400/25 dark:bg-violet-950/75 dark:text-amber-300 dark:hover:bg-violet-900"
                title={theme === 'dark' ? t(lang, 'lightMode') : t(lang, 'darkMode')}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {currentUser ? (
                <div className="flex items-center gap-2">
                  <span className="hidden text-xs text-violet-800 md:inline dark:text-violet-200">
                    {currentUser.full_name} ·{' '}
                    <span className="font-bold text-amber-700 dark:text-amber-300">
                      {roleDisplayLabel(lang, currentUser.role)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthToken(null);
                      setCurrentUser(null);
                      setPreviewMode(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 whitespace-nowrap dark:border-amber-400/30 dark:text-amber-200 dark:hover:bg-violet-900/50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {t(lang, 'signOut')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t(lang, 'signIn')}
                </button>
              )}
            </div>
          </header>

          {/* Role Permission & Operational Alerts Banner */}
          <div className="no-print space-y-2 px-4 pt-4 sm:px-6">
            {currentUser && isSupervisoryRole(currentUser.role) && (
              <div className="royal-glass-gold flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs text-violet-950 dark:text-amber-100">
                <span className="font-semibold">
                  {roleDisplayLabel(lang, currentUser.role)} — {t(lang, 'viewOnlyAo2')}
                </span>
                <span className="font-mono text-[11px] opacity-80">NIC: {currentUser.nic_number || currentUser.username}</span>
              </div>
            )}

            {currentUser?.role === 'subject_officer' && (
              <div className="royal-glass-gold flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs text-violet-950 dark:text-amber-100">
                <span className="font-semibold">{t(lang, 'subjectOfficerFull')}</span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('projects');
                    setCrudModal({ entity: 'project', mode: 'create' });
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t(lang, 'newProject')}
                </button>
              </div>
            )}

            {driveQuota?.isLowSpaceWarning && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50/90 px-4 py-3 text-xs text-rose-900 dark:border-rose-700/50 dark:bg-rose-950/70 dark:text-rose-100">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <span className="font-bold">{t(lang, 'drive5gbWarning')}</span>
                    <span className="ml-2 tabular-nums">
                      ({driveQuota.remainingGb} GB left of {driveQuota.totalGb} GB)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('media')}
                  className="font-bold underline"
                >
                  {pickLang(lang, 'Drive පරීක්ෂා කරන්න', 'Drive சரிபார்', 'Inspect Drive Storage')}
                </button>
              </div>
            )}

            {isMonthlyBackupDue && !isLandowner && (
              <div className="royal-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border-amber-300/60 px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <CalendarCheck className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div>
                    <span className="font-bold text-violet-950 dark:text-amber-200">{t(lang, 'backupWarning')}</span>
                    <span className="ml-2 text-violet-700 dark:text-violet-300">
                      {lastBackupIso
                        ? `${pickLang(lang, 'අවසන් Backup', 'கடைசி காப்பு', 'Last backup')}: ${lastBackupIso.slice(0, 10)}`
                        : pickLang(lang, 'මාසික සම්පූර්ණ .xlsx Backup ලබාගන්න.', 'மாதாந்திர .xlsx காப்பு எடுக்கவும்.', 'Monthly full 14-sheet .xlsx backup recommended.')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadFullExcelBackup(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-3 py-1.5 text-xs font-bold text-violet-950 shadow-xs hover:opacity-95 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t(lang, 'downloadBackup')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Main Tab Content */}
          <main className="flex-1 p-4 sm:p-6 print:p-0">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {isLandowner && (
                  <section className="royal-glass rounded-2xl p-5">
                    <h2 className="text-base font-bold text-violet-950 dark:text-white">{t(lang, 'landownerPortalTitle')}</h2>
                    <p className="mt-1 text-xs text-violet-700 dark:text-violet-300">
                      {pickLang(
                        lang,
                        `${currentUser?.full_name} (NIC: ${currentUser?.nic_number}) — ප්‍රාදේශීය ලේකම් අනුමැතිය ලත් ඔබගේ ඉඩම් කොටස් පමණක් පෙන්වයි.`,
                        `${currentUser?.full_name} (NIC: ${currentUser?.nic_number}) — பிரதேச செயலாளர் அனுமதி பெற்ற உங்கள் காணிகள் மட்டும்.`,
                        `Signed in as ${currentUser?.full_name} (NIC: ${currentUser?.nic_number}). Showing only your DS-approved parcel records.`
                      )}
                    </p>
                  </section>
                )}

                {/* 4 Pastel Glass KPI Cards */}
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="relative overflow-hidden rounded-2xl border border-violet-300/65 bg-gradient-to-br from-violet-100/85 via-purple-50/80 to-indigo-100/80 p-5 text-violet-950 shadow-md shadow-violet-200/40 backdrop-blur-xl dark:border-violet-400/30 dark:from-violet-500/20 dark:via-purple-500/15 dark:to-indigo-500/20 dark:text-violet-50 dark:shadow-none">
                    <p className="text-xs font-semibold text-violet-800/90 dark:text-violet-200">
                      {pickLang(lang, 'මුළු අත්පත් ව්‍යාපෘති', 'மொத்த சுவீகரிப்பு திட்டங்கள்', 'Total Acquisition Projects')}
                    </p>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-violet-950 tabular-nums dark:text-white">
                      {visibleProjects.length}
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-violet-700/90 tabular-nums dark:text-violet-200/85">
                      {visibleProjects.filter((p) => p.status === 'Completed').length} {pickLang(lang, 'අවසන්', 'முடிந்தது', 'Completed')} ·{' '}
                      {visibleProjects.filter((p) => p.status === 'In Progress').length} {pickLang(lang, 'ක්‍රියාත්මකයි', 'செயலில்', 'In Progress')}
                    </p>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border border-amber-300/70 bg-gradient-to-br from-amber-100/85 via-orange-50/80 to-yellow-100/75 p-5 text-amber-950 shadow-md shadow-amber-200/40 backdrop-blur-xl dark:border-amber-300/30 dark:from-amber-400/20 dark:via-orange-400/15 dark:to-yellow-400/15 dark:text-amber-50 dark:shadow-none">
                    <p className="text-xs font-semibold text-amber-900/90 dark:text-amber-200">
                      {pickLang(lang, 'ලියාපදිංචි බිම් කොටස් (Lots)', 'பதிவு செய்யப்பட்ட காணிகள்', 'Registered Land Parcels')}
                    </p>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-amber-950 tabular-nums dark:text-white">
                      {visibleParcels.length}
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-amber-800/90 dark:text-amber-200/85">
                      {pickLang(lang, 'GPS සහ KML සිතියම් සමඟ', 'GPS & KML வரைபடத்துடன்', 'Mapped with GPS & KML polygons')}
                    </p>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border border-rose-300/70 bg-gradient-to-br from-rose-100/85 via-pink-50/80 to-fuchsia-100/75 p-5 text-rose-950 shadow-md shadow-rose-200/40 backdrop-blur-xl dark:border-rose-400/30 dark:from-rose-500/20 dark:via-pink-500/15 dark:to-fuchsia-500/15 dark:text-rose-50 dark:shadow-none">
                    <p className="text-xs font-semibold text-rose-900/90 dark:text-rose-200">
                      {pickLang(lang, 'ප්‍රමාද වූ කාලසීමා ඇඟවීම්', 'காலாவதியான எச்சரிக்கைகள்', 'Overdue SLA Alerts')}
                    </p>
                    <p className="mt-2 font-mono text-3xl font-extrabold text-rose-950 tabular-nums dark:text-white">
                      {metrics.overdueAlerts}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('alerts')}
                      className="mt-1.5 text-xs font-bold text-rose-700 hover:underline dark:text-amber-200"
                    >
                      {pickLang(lang, 'කාලසීමා පරීක්ෂා කරන්න →', 'எச்சரிக்கைகளைக் காண்க →', 'Review workflow alerts →')}
                    </button>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border border-emerald-300/70 bg-gradient-to-br from-emerald-100/85 via-teal-50/80 to-cyan-100/75 p-5 text-emerald-950 shadow-md shadow-emerald-200/40 backdrop-blur-xl dark:border-emerald-400/30 dark:from-emerald-500/20 dark:via-teal-500/15 dark:to-cyan-500/15 dark:text-emerald-50 dark:shadow-none">
                    <p className="text-xs font-semibold text-emerald-900/90 dark:text-emerald-200">
                      {pickLang(lang, 'ගෙවූ මුළු මුදල (LKR)', 'வழங்கப்பட்ட மொத்தத் தொகை', 'Total Amount Paid')}
                    </p>
                    <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-950 tabular-nums dark:text-white">
                      LKR {metrics.totalPaid.toLocaleString()}
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-emerald-800/90 tabular-nums dark:text-emerald-200/85">
                      {pickLang(lang, 'මුළු හිඟ මුදල', 'நிலுவைத் தொகை', 'Due')}: LKR {metrics.totalDue.toLocaleString()}
                    </p>
                  </div>
                </section>

                {/* Compensation & Interest Financial Summary Strip */}
                <section className="royal-glass rounded-2xl p-5">
                  <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-2.5 dark:border-amber-400/20">
                    <div className="flex items-center gap-2">
                      <Landmark className="h-4 w-4 text-emerald-600 dark:text-amber-400" />
                      <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                        {pickLang(lang, 'වන්දි පිළිබඳ සාරාංශය', 'நட்டஈடு சுருக்கம்', 'Compensation & Interest Summary')}
                      </h3>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-violet-200/70 bg-white/70 p-3.5 dark:border-violet-800 dark:bg-violet-950/50">
                      <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                        {pickLang(lang, 'මුළු වන්දිය', 'மொத்த நட்டஈடு', 'Total Compensation')}
                      </p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-violet-950 tabular-nums dark:text-white">
                        LKR {metrics.totalCompAwarded.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200/80 bg-white/70 p-3.5 dark:border-amber-500/30 dark:bg-violet-950/50">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                        {pickLang(lang, 'මුළු පොලිය', 'மொத்த வட்டி', 'Total Interest')}
                      </p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-amber-800 tabular-nums dark:text-amber-300">
                        LKR {metrics.totalInterest.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200/80 bg-white/70 p-3.5 dark:border-emerald-500/30 dark:bg-violet-950/50">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        {pickLang(lang, 'ගෙවූ මුළු මුදල', 'வழங்கப்பட்ட மொத்தத் தொகை', 'Total Paid')}
                      </p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                        LKR {metrics.totalPaid.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-200/80 bg-white/70 p-3.5 dark:border-rose-500/30 dark:bg-violet-950/50">
                      <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        {pickLang(lang, 'මුළු හිඟ මුදල', 'மொத்த நிலுவைத் தொகை', 'Total Balance Due')}
                      </p>
                      <p className="mt-1 font-mono text-lg font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
                        LKR {metrics.totalDue.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Smart Analytics Row: 6-Phase Funnel + Subject Officer Performance */}
                <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className={`${isLandowner ? 'lg:col-span-12' : 'lg:col-span-7'} royal-glass rounded-2xl p-5`}>
                    <div className="mb-4 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-amber-500" />
                        <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                          {pickLang(
                            lang,
                            'ප්‍රධාන අදියර හරහා බිම් කොටස් ප්‍රගතිය',
                            'முக்கிய சட்டப் படிநிலைகள்',
                            'Main Acquisition Phases Funnel'
                          )}
                        </h3>
                      </div>
                      {canMutateData && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('projects');
                            setCrudModal({ entity: 'project', mode: 'create' });
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {t(lang, 'newProject')}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {phaseDefinitions.map((ph, idx) => {
                        const count = metrics.phaseCounts[idx] || 0;
                        return (
                          <button
                            key={ph.phase}
                            type="button"
                            onClick={() => {
                              setPhaseFilter(ph.phase);
                              setStageFilter('All');
                              setActiveTab('projects');
                            }}
                            className="group rounded-2xl border border-violet-200/80 bg-white/60 p-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-violet-700/60 dark:bg-violet-950/50"
                          >
                            <div className={`inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br ${ph.gradient} font-mono text-xs font-bold text-white`}>
                              0{ph.phase}
                            </div>
                            <p className="mt-2 font-mono text-2xl font-extrabold text-violet-950 tabular-nums dark:text-white">
                              {count}
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-violet-800 dark:text-amber-200">
                              {pickLang(lang, ph.si, ph.ta, ph.en)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!isLandowner && (
                    <div className="royal-glass rounded-2xl p-5 lg:col-span-5">
                      <div className="mb-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <UserCheck className="h-4 w-4 text-violet-700 dark:text-amber-400" />
                              <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                                {pickLang(
                                  lang,
                                  'විෂය නිලධාරියාගේ නම අනුව කාර්යසාධනය (Audit Log)',
                                  'விடய அலுவலர் செயல்திறன் (Audit Log)',
                                  'Subject Officer Performance (Audit Log)'
                                )}
                              </h3>
                            </div>
                            <p className="mt-0.5 text-[11px] text-violet-700/85 dark:text-violet-300">
                              {pickLang(
                                lang,
                                'ප්‍රාදේශීය ලේකම්, සහකාර ප්‍රා.ලේ., ඉඩම් නිලධාරී, අංශ ප්‍රධානී, පද්ධති පරිපාලක සහ විෂය නිලධාරීන් සඳහා විවෘතයි',
                                'அனைத்து மேற்பார்வை மற்றும் விடய அலுவலர்களுக்கு திறந்தது',
                                'Open to DS, Asst. DS, Land Officer, Section Head, Admin & Subject Officers'
                              )}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                            {metrics.officerPerformance.length} {pickLang(lang, 'නිලධාරීන්', 'அலுவலர்கள்', 'Officers')}
                          </span>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-violet-200/80 bg-violet-100/70 px-3.5 py-2 text-xs font-bold text-violet-950 dark:border-amber-400/25 dark:bg-violet-950/70 dark:text-amber-200">
                          <span>{pickLang(lang, 'මුළු පද්ධති සාරාංශය', 'மொத்த சுருக்கம்', 'System Totals')}</span>
                          <span className="font-mono tabular-nums">
                            {visibleProjects.length} {pickLang(lang, 'ව්‍යාපෘති', 'திட்டங்கள்', 'Projects')} ·{' '}
                            {visibleParcels.length} {pickLang(lang, 'බිම් කොටස්', 'காணிகள்', 'Parcels')}
                          </span>
                        </div>
                      </div>

                      <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                        {metrics.officerPerformance.map((item) => (
                          <div key={item.officer} className="rounded-xl border border-violet-200/70 bg-white/75 px-3.5 py-2.5 text-xs dark:border-violet-800 dark:bg-violet-950/55">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate font-bold text-violet-950 dark:text-white">
                                  {item.officer}
                                  {item.userId ? (
                                    <span className="ml-1.5 font-mono text-[10px] font-medium text-violet-600 dark:text-violet-300">
                                      ({item.userId})
                                    </span>
                                  ) : null}
                                </p>
                                <p className="mt-0.5 text-[11px] text-violet-700 tabular-nums dark:text-violet-300">
                                  {item.actionsCount} {pickLang(lang, 'ක්‍රියා (Audit)', 'செயல்கள்', 'audit actions')}
                                  {item.todayActionsCount > 0
                                    ? ` · ${item.todayActionsCount} ${pickLang(lang, 'අද දින', 'இன்று', 'today')}`
                                    : ''}
                                </p>
                                {item.topModules && (
                                  <p className="mt-0.5 truncate font-mono text-[10px] text-amber-800 dark:text-amber-300">
                                    {item.topModules}
                                  </p>
                                )}
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="font-mono font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                                  {item.actionsCount}
                                </p>
                                <p className="text-[10px] text-violet-600 dark:text-violet-300">
                                  {item.lastActiveAt ? item.lastActiveAt.slice(0, 10) : pickLang(lang, 'සක්‍රියයි', 'செயலில்', 'Active')}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* 18-Step Legal Workflow Pipeline */}
                <section className="royal-glass rounded-2xl p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                    <div>
                      <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                        {pickLang(
                          lang,
                          'ඉඩම් අත්පත් කර ගැනීමේ නීතිමය ක්‍රියාවලිය (2 වගන්තිය සිට 38 දක්වා)',
                          '1950 காணி சுவீகரிப்புச் சட்டப் படிநிலைகள் (பிரிவு 2 – 38)',
                          '1950 Land Acquisition Act Pipeline (Section 2 to Section 38 Handover)'
                        )}
                      </h3>
                      <p className="text-xs text-violet-700/80 dark:text-violet-300">
                        {pickLang(
                          lang,
                          'ඕනෑම අදියරක් මත ක්ලික් කර එම අදියරේ පවතින ව්‍යාපෘති පෙරහන් කරන්න.',
                          'எந்தப் படிநிலையையும் கிளிக் செய்து திட்டங்களை வடிகட்டவும்.',
                          'Click any legal stage to filter projects and parcels currently in that step.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadFullExcelBackup(false)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:text-amber-200 dark:hover:bg-violet-900/50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {t(lang, 'downloadBackup')}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                    {ACQUISITION_STAGES.map((stage) => {
                      const count = visibleParcels.filter((pcl) => pcl.current_status === stage.code).length;
                      return (
                        <button
                          key={stage.code}
                          type="button"
                          onClick={() => {
                            setStageFilter(stage.code);
                            setPhaseFilter('All');
                            setActiveTab('projects');
                          }}
                          className="flex flex-col justify-between rounded-xl border border-violet-200/80 bg-white/60 p-3 text-left transition-all hover:border-amber-500 hover:bg-violet-50/80 dark:border-violet-700/60 dark:bg-violet-950/50 dark:hover:border-amber-400 dark:hover:bg-violet-900/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                              {stage.stepNo}
                            </span>
                            <span className="font-mono text-sm font-extrabold text-violet-950 tabular-nums dark:text-white">
                              {count}
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-bold text-violet-950 dark:text-violet-100">
                            {stageLabel(lang, stage)}
                          </p>
                          <p className="mt-1 text-[11px] text-violet-700/80 dark:text-violet-300">
                            {stageResponsible(lang, stage)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'projects' && (
              <div className="space-y-5">
                {/* Filter, Add New Project & Print Bar */}
                <div className="no-print royal-glass rounded-2xl p-4">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
                    <div className="relative md:col-span-2">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-violet-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={pickLang(
                          lang,
                          'Project Code, Person ID, Land ID, ව්‍යාපෘති නම, පිඹුරු අංකය, ඉල්ලුම්කාර ආයතනය, GN වසම, හිමිකරු නම, NIC සොයන්න...',
                          'திட்டக் குறியீடு, நபர் ID, காணி ID, திட்டப் பெயர், வரைபட இல., நிறுவனம், GN, பெயர், NIC தேடுக...',
                          'Search project code, person ID, land ID, project name, plan no, agency, GN, person name, NIC...'
                        )}
                        className="w-full rounded-xl border border-violet-200 bg-white/90 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                      />
                    </div>

                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | 'All')}
                      className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                    >
                      <option value="All">{pickLang(lang, 'සියලු තත්ත්වයන්', 'அனைத்து நிலைகள்', 'All Statuses')}</option>
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="On Hold">On Hold</option>
                    </select>

                    <select
                      value={gnFilter}
                      onChange={(e) => setGnFilter(e.target.value)}
                      className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                    >
                      {gnDivisions.map((gn) => (
                        <option key={gn} value={gn}>
                          {gn === 'All' ? pickLang(lang, 'සියලු GN වසම්', 'அனைத்து GN பிரிவுகள்', 'All GN Divisions') : gn}
                        </option>
                      ))}
                    </select>

                    <select
                      value={stageFilter}
                      onChange={(e) => setStageFilter(e.target.value as AcquisitionStageCode | 'All')}
                      className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                    >
                      <option value="All">{pickLang(lang, 'සියලු නීතිමය අදියර', 'அனைத்து சட்ட நிலைகள்', 'All Legal Stages (Sec 2–38)')}</option>
                      {ACQUISITION_STAGES.map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.stepNo}. {stageLabel(lang, st)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-violet-200/70 pt-3 dark:border-violet-800">
                    <p className="text-xs font-medium text-violet-800 dark:text-violet-300">
                      {canMutateData
                        ? t(lang, 'subjectOfficerFull')
                        : t(lang, 'readOnlyGuard')}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('All');
                          setGnFilter('All');
                          setStageFilter('All');
                          setPhaseFilter('All');
                        }}
                        className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                      >
                        {pickLang(lang, 'පෙරහන් යළි සකසන්න', 'மீட்டமை', 'Reset Filters')}
                      </button>

                      {canMutateData && (
                        <button
                          type="button"
                          onClick={() => setCrudModal({ entity: 'project', mode: 'create' })}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 via-purple-700 to-amber-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {t(lang, 'newProject')}
                        </button>
                      )}

                      {!isLandowner && (
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-700 via-violet-700 to-purple-700 px-4 py-1.5 text-xs font-bold text-white shadow-md hover:opacity-95"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          {t(lang, 'printReport')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Direct Google Sheet Connection Bar */}
                {!isLandowner && (
                  <div className="no-print royal-glass rounded-2xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-violet-950 dark:text-amber-200">
                        <Sheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          {pickLang(
                            lang,
                            'Google Sheet සෘජු සම්බන්ධතාව (land-projects · land_parcel · land_person · land_compensation · land-interest)',
                            'Google Sheet நேரடி இணைப்பு',
                            'Direct Google Sheet Connection (Reads & edits your exact cleaned sheet tabs)'
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        {workspaceToken ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {workspaceEmail}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleGoogleSignIn()}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-violet-50"
                          >
                            {pickLang(lang, 'Google ගිණුම සම්බන්ධ කරන්න', 'Google இணைக்கவும்', 'Connect Google Account')}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
                      <div className="flex gap-2 lg:col-span-6">
                        <input
                          type="text"
                          value={spreadsheetInput}
                          onChange={(e) => setSpreadsheetInput(e.target.value)}
                          placeholder="Google Sheet URL / ID (https://docs.google.com/spreadsheets/d/...)"
                          className="flex-1 rounded-xl border border-violet-200 bg-white/90 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                        />
                        <button
                          type="button"
                          disabled={!workspaceToken || !spreadsheetInput.trim()}
                          onClick={() => void handleSyncFromGoogleSheet()}
                          className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs disabled:opacity-40 whitespace-nowrap"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {pickLang(lang, 'Sheet දත්ත ගන්න', 'Sheet பெறு', 'Load Sheet')}
                        </button>
                      </div>
                      <div className="flex gap-2 lg:col-span-6">
                        <input
                          type="text"
                          value={gasUrlInput}
                          onChange={(e) => setGasUrlInput(e.target.value)}
                          placeholder="Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec)"
                          className="flex-1 rounded-xl border border-violet-200 bg-white/90 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                        />
                        <button
                          type="button"
                          disabled={!isValidAppsScriptUrl(gasUrlInput)}
                          onClick={() => void handleSyncFromAppsScript(false)}
                          className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs disabled:opacity-40 whitespace-nowrap"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {pickLang(lang, 'GAS Sync', 'GAS Sync', 'Sync GAS')}
                        </button>
                      </div>
                    </div>
                    {sheetSyncStatus && (
                      <p className="mt-2 text-xs font-semibold text-violet-800 dark:text-amber-300">
                        {sheetSyncStatus}
                      </p>
                    )}
                  </div>
                )}

                {/* Projects Register Table (Screen Only) */}
                <div className="no-print royal-glass overflow-hidden rounded-2xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-violet-200/70 bg-violet-100/50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/70 dark:text-amber-200">
                          <th className="px-4 py-3 font-semibold">{pickLang(lang, 'කේතය', 'குறியீடு', 'Code')}</th>
                          <th className="px-4 py-3 font-semibold">{pickLang(lang, 'ව්‍යාපෘතිය සහ ආයතනය', 'திட்டம் & நிறுவனம்', 'Project Name & Agency')}</th>
                          <th className="px-4 py-3 font-semibold">{pickLang(lang, 'GN වසම', 'GN பிரிவு', 'GN Division')}</th>
                          <th className="px-4 py-3 font-semibold">{pickLang(lang, 'ගැසට් අංකය', 'வர்த்தமானி', 'Gazette / Ref')}</th>
                          <th className="px-4 py-3 font-semibold">{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</th>
                          <th className="px-4 py-3 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                        {filteredProjects.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-violet-500">
                              {pickLang(lang, 'ව්‍යාපෘති හමු නොවීය.', 'திட்டங்கள் எதுவும் இல்லை.', 'No projects match the current filters.')}
                            </td>
                          </tr>
                        ) : (
                          filteredProjects.map((proj) => {
                            const projParcels = visibleParcels.filter((pcl) => parcelBelongsToProject(pcl, proj));
                            return (
                              <tr key={proj.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                                <td className="px-4 py-3 font-mono font-bold text-violet-950 whitespace-nowrap dark:text-amber-300">
                                  {proj.project_code}
                                </td>
                                <td className="px-4 py-3">
                                  <p className="font-semibold text-violet-950 dark:text-white">{proj.project_name}</p>
                                  <p className="mt-0.5 text-violet-700 dark:text-violet-300">
                                    {proj.requesting_institution} · {projParcels.length} {pickLang(lang, 'බිම් කොටස්', 'காணிகள்', 'Parcel(s)')}
                                    {proj.total_land_extent ? ` · ${proj.total_land_extent}` : ''}
                                    {proj.village_name ? ` · ගම: ${proj.village_name}` : ''}
                                    {proj.funding_institution ? ` · ප්‍රතිපාදන: ${proj.funding_institution}` : ''}
                                  </p>
                                  {(proj.is_archived_to_record_room || proj.record_room_no) && (
                                    <span className="mt-1 inline-flex items-center gap-1 rounded-md border border-amber-400/70 bg-amber-100/90 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200">
                                      📁 Record Room No: {proj.record_room_no || '—'}
                                      {proj.record_room_archived_date ? ` (${proj.record_room_archived_date})` : ''}
                                    </span>
                                  )}
                                  {proj.remarks && (
                                    <p className="mt-0.5 line-clamp-1 text-[11px] text-amber-700 dark:text-amber-300">
                                      {proj.remarks}
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-violet-800 whitespace-nowrap dark:text-violet-200">{proj.gn_division}</td>
                                <td className="px-4 py-3 font-mono text-violet-700 dark:text-violet-300">
                                  <div>{proj.gazette_number || '—'}</div>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 font-sans">
                                    {(proj.gazette_files || []).map((gf) => {
                                      const catDef = GAZETTE_CATEGORY_OPTIONS.find((c) => c.code === gf.gazette_type);
                                      const catText = catDef ? catDef.si : gf.name;
                                      return (
                                        <button
                                          key={gf.id}
                                          type="button"
                                          onClick={() => setGazettePreviewTarget({ file: gf, project: proj })}
                                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                            gf.archivedToZipAt
                                              ? 'bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200'
                                              : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200'
                                          }`}
                                          title={`${catText} · ${gf.name}`}
                                        >
                                          <FileText className="h-3 w-3" />
                                          {catText}
                                          {gf.is_amended ? ' (සංශෝධිත)' : ''}
                                        </button>
                                      );
                                    })}
                                    {canMutateData && (
                                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-violet-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900 dark:text-amber-200">
                                        <Upload className="h-3 w-3" />
                                        {pickLang(lang, 'ගැසට් Upload', 'பதிவேற்றம்', 'Upload')}
                                        <input
                                          type="file"
                                          accept=".pdf,image/*"
                                          className="hidden"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) void handleQuickAttachGazetteToProject(proj, file);
                                            e.target.value = '';
                                          }}
                                        />
                                      </label>
                                    )}
                                  </div>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <span
                                    className={`font-bold ${
                                      proj.status === 'Completed'
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : proj.status === 'On Hold'
                                          ? 'text-rose-700 dark:text-rose-400'
                                          : proj.status === 'Pending'
                                            ? 'text-amber-700 dark:text-amber-300'
                                            : 'text-violet-700 dark:text-violet-300'
                                    }`}
                                  >
                                    {proj.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => openProjectDossier(proj)}
                                    className="mr-3 inline-flex items-center gap-1 rounded-lg bg-violet-100 px-2.5 py-1 font-bold text-violet-800 hover:bg-violet-200 dark:bg-violet-900/60 dark:text-amber-300 dark:hover:bg-violet-800"
                                  >
                                    {pickLang(lang, 'බිම් කොටස් බලන්න', 'விவரம் பார்', 'Inspect Lots')} ({projParcels.length})
                                  </button>
                                  {canMutateData && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setCrudModal({ entity: 'project', mode: 'edit', record: proj })}
                                        className="mr-2 inline-flex items-center text-violet-700 hover:underline dark:text-violet-300"
                                        title={t(lang, 'edit')}
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteRecord('project', proj.id, proj.project_code)}
                                        className="inline-flex items-center text-rose-600 hover:underline dark:text-rose-400"
                                        title={t(lang, 'delete')}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Project & Parcel Dossier Modal Overlay */}
                {inspectedProject && (() => {
                  const allProjectParcels = visibleParcels.filter((pcl) =>
                    parcelBelongsToProject(pcl, inspectedProject)
                  );
                  const dq = dossierSearch.trim().toLowerCase();
                  const matchesParcelRef = (pcl: LandParcel, refId?: string, refProjCode?: string) =>
                    parcelMatchesRefKey(pcl, refId, refProjCode);

                  const shownProjectParcels = dq
                    ? allProjectParcels.filter((pcl) => {
                        const pOwners = dataset.Land_person.filter((per) =>
                          matchesParcelRef(pcl, per.parcel_id, per.project_code)
                        );
                        return (
                          (pcl.id || '').toLowerCase().includes(dq) ||
                          (pcl.parcel_id || '').toLowerCase().includes(dq) ||
                          (pcl.parcel_number || '').toLowerCase().includes(dq) ||
                          (pcl.preliminary_plan_no || '').toLowerCase().includes(dq) ||
                          (pcl.surveyPlan || '').toLowerCase().includes(dq) ||
                          (pcl.lotNo || '').toLowerCase().includes(dq) ||
                          (pcl.GnDivision || '').toLowerCase().includes(dq) ||
                          pOwners.some(
                            (o) =>
                              (o.id || '').toLowerCase().includes(dq) ||
                              (o.person_id || '').toLowerCase().includes(dq) ||
                              (o.personal_id || '').toLowerCase().includes(dq) ||
                              o.person_name.toLowerCase().includes(dq) ||
                              o.nic_number.toLowerCase().includes(dq)
                          )
                        );
                      })
                    : allProjectParcels;

                  const projectIssuedDocs = (dataset.issued_documents || []).filter(
                    (d) =>
                      d.project_id === inspectedProject.id ||
                      (Boolean(inspectedProject.project_code) &&
                        normMatchKey(d.project_code) === normMatchKey(inspectedProject.project_code))
                  );

                  const projCodeNormModal = normMatchKey(inspectedProject.project_code);
                  const projNameNormModal = normMatchKey(inspectedProject.project_name);
                  const matchedOwnerIds = new Set<string>();
                  for (const pcl of allProjectParcels) {
                    for (const per of dataset.Land_person) {
                      if (matchesParcelRef(pcl, per.parcel_id, per.project_code)) {
                        matchedOwnerIds.add(per.id);
                      }
                    }
                  }
                  const unmatchedProjectOwners = dataset.Land_person.filter((per) => {
                    if (matchedOwnerIds.has(per.id)) return false;
                    const pCodeN = normMatchKey(per.project_code);
                    const pNameN = normMatchKey(per.project_name);
                    const pParcelN = normMatchKey(per.parcel_id);
                    return (
                      (Boolean(projCodeNormModal) &&
                        (pCodeN === projCodeNormModal ||
                          (Boolean(pParcelN) && pParcelN.startsWith(`${projCodeNormModal}/`)))) ||
                      (Boolean(projNameNormModal) && Boolean(pNameN) && pNameN === projNameNormModal)
                    );
                  });

                  return (
                    <div
                      className="no-print fixed inset-0 z-40 flex items-center justify-center bg-violet-950/65 p-3 backdrop-blur-sm sm:p-6"
                      onClick={() => setInspectedProjectId(null)}
                    >
                      <div
                        className="royal-glass flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-violet-200/70 bg-white/80 p-5 dark:border-amber-400/20 dark:bg-violet-950/90">
                          <div className="min-w-0 flex-1">
                            <p className="font-mono text-xs text-amber-700 dark:text-amber-300">
                              {inspectedProject.project_code}
                              {inspectedProject.acquisition_ref ? ` · ${inspectedProject.acquisition_ref}` : ''}
                              {inspectedProject.total_land_extent
                                ? ` · මුළු භූමි ප්‍රමාණය: ${inspectedProject.total_land_extent}`
                                : ''}
                              {` · ${allProjectParcels.length} ${pickLang(lang, 'බිම් කොටස්', 'காணிகள்', 'Lots')}`}
                            </p>
                            <h3 className="mt-0.5 text-base font-bold text-violet-950 dark:text-white">
                              {inspectedProject.project_name}
                            </h3>
                            {(inspectedProject.village_name || inspectedProject.funding_institution) && (
                              <p className="mt-0.5 text-xs font-semibold text-violet-800 dark:text-violet-200">
                                {inspectedProject.village_name ? `ගම: ${inspectedProject.village_name}` : ''}
                                {inspectedProject.village_name && inspectedProject.funding_institution ? ' · ' : ''}
                                {inspectedProject.funding_institution
                                  ? `ප්‍රතිපාදන වෙන්වන ආයතනය: ${inspectedProject.funding_institution}`
                                  : ''}
                              </p>
                            )}
                            {(inspectedProject.is_archived_to_record_room || inspectedProject.record_room_no) && (
                              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border-2 border-amber-400 bg-gradient-to-r from-amber-100 to-emerald-50 px-3 py-2 text-xs font-extrabold text-amber-950 shadow-xs dark:border-amber-400/60 dark:from-amber-500/20 dark:to-emerald-500/15 dark:text-amber-100">
                                <span>📁 සියලු වැඩ අවසන් · RECORD ROOM ගොනුගත ව්‍යාපෘතිය</span>
                                <span className="rounded bg-white/90 px-2 py-0.5 font-mono text-violet-950 dark:bg-violet-950 dark:text-amber-200">
                                  Project-Code: {inspectedProject.project_code}
                                </span>
                                <span className="rounded bg-white/90 px-2 py-0.5 font-mono text-emerald-900 dark:bg-violet-950 dark:text-emerald-300">
                                  Record Room No: {inspectedProject.record_room_no || '—'}
                                </span>
                                {inspectedProject.record_room_archived_date && (
                                  <span className="rounded bg-white/90 px-2 py-0.5 font-mono text-violet-900 dark:bg-violet-950 dark:text-violet-200">
                                    දැමූ දිනය: {inspectedProject.record_room_archived_date}
                                  </span>
                                )}
                              </div>
                            )}
                            {inspectedProject.project_description && (
                              <p className="mt-1 text-xs text-violet-700 dark:text-violet-300">
                                {inspectedProject.project_description}
                              </p>
                            )}
                            {inspectedProject.remarks && (
                              <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-200">
                                {pickLang(lang, 'සටහන්', 'குறிப்புகள்', 'Remarks')}: {inspectedProject.remarks}
                              </p>
                            )}
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {(inspectedProject.gazette_files || []).map((gf) => {
                                const catDef = GAZETTE_CATEGORY_OPTIONS.find((c) => c.code === gf.gazette_type);
                                const catText = catDef ? catDef.si : gf.name;
                                return (
                                  <button
                                    key={gf.id}
                                    type="button"
                                    onClick={() => setGazettePreviewTarget({ file: gf, project: inspectedProject })}
                                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                      gf.archivedToZipAt
                                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200'
                                        : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200'
                                    }`}
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    {catText}
                                    {gf.gazette_no ? ` (${gf.gazette_no})` : ''}
                                    {gf.is_amended ? ' · සංශෝධිත' : ''}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {canMutateData && (
                              <div className="flex items-center gap-1">
                                <select
                                  value={dossierGazetteType}
                                  onChange={(e) => setDossierGazetteType(e.target.value as GazetteCategoryCode)}
                                  className="max-w-[170px] rounded-xl border border-emerald-400 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-900 dark:border-emerald-500/40 dark:bg-violet-950 dark:text-white"
                                >
                                  {GAZETTE_CATEGORY_OPTIONS.map((opt) => (
                                    <option key={opt.code} value={opt.code}>
                                      {opt.si}
                                    </option>
                                  ))}
                                </select>
                                <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200">
                                  <Upload className="h-3.5 w-3.5" />
                                  {pickLang(lang, 'ගැසට් Upload', 'பதிவேற்றம்', 'Upload Gazette')}
                                  <input
                                    type="file"
                                    accept=".pdf,image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) void handleQuickAttachGazetteToProject(inspectedProject, file, dossierGazetteType);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                              </div>
                            )}
                            {canMutateData && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCrudModal({
                                    entity: 'parcel',
                                    mode: 'create',
                                    parentProjectId: inspectedProject.id,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                {pickLang(lang, 'නව බිම් කොටසක්', 'புதிய காணி', 'Add Lot')}
                              </button>
                            )}
                            {isValidAppsScriptUrl(gasUrlInput) && (
                              <button
                                type="button"
                                onClick={() => void handleSyncFromAppsScript(false)}
                                className="inline-flex items-center gap-1 rounded-xl border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200"
                                title={pickLang(lang, 'Google Sheet වෙතින් නවතම දත්ත ලබාගන්න', 'Sheet புதுப்பிக்கவும்', 'Sync latest rows from Google Sheet')}
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                GAS Sync
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setInspectedProjectId(null)}
                              className="inline-flex items-center gap-1 rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900 dark:text-violet-200"
                            >
                              <X className="h-3.5 w-3.5" />
                              {t(lang, 'close')}
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/60 bg-violet-50/70 px-5 py-2.5 dark:border-violet-800 dark:bg-violet-950/60">
                          <div className="relative flex-1 min-w-[220px] max-w-md">
                            <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-violet-400" />
                            <input
                              type="text"
                              value={dossierSearch}
                              onChange={(e) => setDossierSearch(e.target.value)}
                              placeholder={pickLang(
                                lang,
                                'බිම් කොටස, හිමිකරුගේ නම හෝ NIC අංකය සොයන්න...',
                                'காணி, உரிமையாளர் அல்லது NIC தேடுக...',
                                'Filter parcels by Parcel ID, Lot, Owner name, or NIC...'
                              )}
                              className="w-full rounded-xl border border-violet-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                            />
                          </div>
                          {dq && (
                            <button
                              type="button"
                              onClick={() => setDossierSearch('')}
                              className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200"
                            >
                              {pickLang(
                                lang,
                                `සියලු බිම් කොටස් (${allProjectParcels.length}) පෙන්වන්න`,
                                `அனைத்தையும் (${allProjectParcels.length}) காட்டு`,
                                `Show all (${allProjectParcels.length})`
                              )}
                            </button>
                          )}
                        </div>

                        <div className="flex-1 space-y-4 overflow-y-auto p-5">
                          {!isLandowner && (
                            <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-3.5 text-xs dark:border-amber-500/30 dark:bg-amber-950/30">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 font-bold text-amber-950 dark:text-amber-200">
                                  <FileText className="h-4 w-4" />
                                  <span>
                                    {pickLang(
                                      lang,
                                      `මෙම ව්‍යාපෘතියට නිකුත් කළ ලිපි හා දැන්වීම් (${projectIssuedDocs.length})`,
                                      `திட்டக் கடிதங்கள் & அறிவிப்புகள் (${projectIssuedDocs.length})`,
                                      `Issued Letters & Notices for Project (${projectIssuedDocs.length})`
                                    )}
                                  </span>
                                </div>
                                {canMutateData && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingIssuedDoc(null);
                                      setLetterSeed({ projectId: inspectedProject.id, docKind: 'letter' });
                                      setInspectedProjectId(null);
                                      setActiveTab('notices_letters');
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-700 to-amber-600 px-2.5 py-1 text-[11px] font-bold text-white"
                                  >
                                    <Plus className="h-3 w-3" />
                                    {pickLang(lang, 'ලිපියක් / දැන්වීමක් සකසන්න', 'புதிய கடிதம்/அறிவிப்பு', 'Compose Letter / Notice')}
                                  </button>
                                )}
                              </div>
                              {projectIssuedDocs.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                  {projectIssuedDocs.map((doc) => (
                                    <button
                                      key={doc.id}
                                      type="button"
                                      onClick={() => {
                                        setLetterSeed(null);
                                        setEditingIssuedDoc(doc);
                                        setInspectedProjectId(null);
                                        setActiveTab('notices_letters');
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-violet-950 hover:border-amber-500 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950 dark:text-amber-200"
                                    >
                                      <span className="font-mono font-bold">
                                        [{doc.doc_kind === 'notice' ? doc.notice_section_code || 'දැන්වීම' : 'ලිපිය'}] {doc.my_no}
                                      </span>
                                      <span className="max-w-[180px] truncate opacity-80">· {doc.subject || doc.recipient_name}</span>
                                      {canMutateData ? (
                                        <Edit3 className="h-3 w-3 shrink-0 opacity-75" />
                                      ) : (
                                        <Eye className="h-3 w-3 shrink-0 opacity-75" />
                                      )}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {unmatchedProjectOwners.length > 0 && (
                            <div className="rounded-2xl border border-emerald-300/80 bg-emerald-50/70 p-4 text-xs dark:border-emerald-500/30 dark:bg-emerald-950/30">
                              <p className="font-bold text-emerald-950 dark:text-emerald-200">
                                {pickLang(
                                  lang,
                                  `මෙම ව්‍යාපෘතියට අයත් හිමිකම්කරුවන් (බිම් කොටස් අංකය වෙනස් / සම්බන්ධ නොවූ පේළි ${unmatchedProjectOwners.length})`,
                                  `திட்ட உரிமையாளர்கள் (${unmatchedProjectOwners.length})`,
                                  `Additional Project Claimants (${unmatchedProjectOwners.length} unmatched parcel ref)`
                                )}
                              </p>
                              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {unmatchedProjectOwners.map((o) => (
                                  <div
                                    key={o.id}
                                    className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white/90 px-3 py-2 dark:border-emerald-700/50 dark:bg-violet-950/70"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-semibold text-violet-950 dark:text-white">
                                        <span className="font-mono text-[10px] text-amber-700 dark:text-amber-300">
                                          {o.personal_id || o.id}
                                        </span>{' '}
                                        · {o.person_name} {o.nic_number ? `(${o.nic_number})` : ''}
                                      </p>
                                      <p className="font-mono text-[11px] text-violet-700 dark:text-violet-300">
                                        parcel_id: {o.parcel_id || '—'} · {o.ownership_type} ({o.ownership_share})
                                      </p>
                                    </div>
                                    {canMutateData && (
                                      <button
                                        type="button"
                                        onClick={() => setCrudModal({ entity: 'person', mode: 'edit', record: o })}
                                        className="shrink-0 text-violet-700 hover:text-amber-500 dark:text-amber-300"
                                        title={t(lang, 'edit')}
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {shownProjectParcels.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-violet-300 p-8 text-center text-xs text-violet-700 dark:border-violet-700 dark:text-violet-300">
                              {allProjectParcels.length === 0
                                ? pickLang(
                                    lang,
                                    'මෙම ව්‍යාපෘතියට බිම් කොටස් තවම ඇතුළත් කර නැත.',
                                    'இந்தத் திட்டத்தில் காணிகள் இல்லை.',
                                    'No parcels recorded for this project yet.'
                                  )
                                : pickLang(
                                    lang,
                                    'සෙවුමට ගැළපෙන බිම් කොටස් හමු නොවීය. ඉහතින් සියලු බිම් කොටස් පෙන්වන්න.',
                                    'தேடலுக்குப் பொருந்தும் காணிகள் இல்லை.',
                                    'No parcels match the filter inside this project.'
                                  )}
                            </div>
                          ) : (
                            shownProjectParcels.map((pcl) => {
                              const customStatuses = dataset.custom_statuses || [];
                              const allStatusCatalog = [...customStatuses, ...BI13_SUB_STATUSES];
                              const owners = dataset.Land_person.filter((per) => matchesParcelRef(pcl, per.parcel_id, per.project_code));
                              const comps = dataset.land_compensation.filter((c) => matchesParcelRef(pcl, c.parcel_id, c.project_code));
                              const interests = dataset.land_interest.filter((i) => matchesParcelRef(pcl, i.parcel_id, i.project_code));
                              const stageDef = ACQUISITION_STAGES.find((s) => s.code === pcl.current_status);
                              const matchedSub = resolveSubStatusDef(pcl.sub_status, pcl.current_status, customStatuses);
                              const poduCode = resolveParcelPoduStatus(pcl, customStatuses);
                              const allowedDays = pcl.allowed_days || matchedSub?.allowedDays || stageDef?.defaultAllowedDays || 14;
                              const periodLabel = pcl.period_label || matchedSub?.periodLabelSi || 'සති 02';
                              const dueDate = computeSlaDueDate(pcl.status_date || pcl.created_at, allowedDays);
                              return (
                                <div key={pcl.id} className="rounded-2xl border border-violet-200/80 bg-white/80 p-4 text-xs dark:border-violet-700/60 dark:bg-violet-950/60">
                                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-violet-200/60 pb-3 dark:border-violet-800">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="rounded-md bg-violet-700 px-2 py-0.5 font-mono text-[11px] font-bold text-white dark:bg-amber-500 dark:text-violet-950">
                                            පොදු {poduCode}
                                          </span>
                                          <p className="font-mono text-sm font-bold text-violet-950 dark:text-amber-200">
                                            {pcl.parcel_id || pcl.parcel_number} ({pcl.lotNo || '-'})
                                            {pcl.land_name ? (
                                              <span className="ml-2 font-sans text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                                                · {pcl.land_name}
                                              </span>
                                            ) : null}
                                          </p>
                                          <span className="rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-800 tabular-nums dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-200">
                                            {periodLabel} · Alert: {dueDate}
                                          </span>
                                        </div>
                                        <p className="mt-1 text-violet-700 dark:text-violet-300">
                                          {pcl.preliminary_plan_no ? `${pcl.preliminary_plan_no} · ` : ''}{pcl.land_extent} · {pcl.GnDivision}
                                          {pcl.receipt_number ? ` · Receipt: ${pcl.receipt_number}` : ''}
                                          {pcl.provisions_received_date ? ` · ප්‍රතිපාදන: ${pcl.provisions_received_date}` : ''}
                                          {pcl.ds_deposited_date ? ` · තැන්පත්: ${pcl.ds_deposited_date}` : ''}
                                        </p>
                                        {(pcl.boundary_north || pcl.boundary_east || pcl.boundary_south || pcl.boundary_west) && (
                                          <p className="mt-1 text-[11px] text-violet-800/90 dark:text-violet-200/90">
                                            <span className="font-semibold">හතර මායිම්:</span>{' '}
                                            {pcl.boundary_north ? `උ: ${pcl.boundary_north}` : ''}
                                            {pcl.boundary_east ? ` · නැ: ${pcl.boundary_east}` : ''}
                                            {pcl.boundary_south ? ` · ද: ${pcl.boundary_south}` : ''}
                                            {pcl.boundary_west ? ` · බ: ${pcl.boundary_west}` : ''}
                                          </p>
                                        )}
                                        {pcl.sub_status && (
                                          <p className="mt-1 text-[11px] font-semibold text-violet-950 dark:text-amber-100">
                                            බි-13: {pcl.sub_status}
                                            {matchedSub?.optionalNote && (
                                              <span className="ml-2 text-amber-700 dark:text-amber-300">({matchedSub.optionalNote})</span>
                                            )}
                                          </p>
                                        )}
                                        {pcl.status_pause_reason && (
                                          <p className="mt-1.5 inline-block rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                                            ⏸ නැවතී තිබීමට හේතුව: {pcl.status_pause_reason}
                                          </p>
                                        )}
                                        {pcl.has_court_case && (
                                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300/80 bg-rose-50/90 px-3 py-2 text-[11px] dark:border-rose-500/40 dark:bg-rose-950/40">
                                            <div className="space-y-0.5">
                                              <span className="font-extrabold text-rose-900 dark:text-rose-200">
                                                ⚖️ නඩු අංකය: {pcl.court_case_no || '—'} ·{' '}
                                                {pcl.court_case_filing_method === 'sec_33'
                                                  ? '33 වගන්තිය යටතේ'
                                                  : pcl.court_case_filing_method === 'sec_10_1_b_ag'
                                                    ? '10(1)(b) වගන්තිය යටතේ නීතිපති'
                                                    : pcl.court_case_filing_other || 'වෙනත්'}
                                              </span>
                                              {pcl.court_case_status && (
                                                <p className="font-semibold text-rose-800 dark:text-rose-300">
                                                  තත්ත්වය: {pcl.court_case_status}
                                                </p>
                                              )}
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                              <span
                                                className={`rounded-md px-2 py-0.5 font-bold ${
                                                  pcl.court_case_closed
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-rose-600 text-white'
                                                }`}
                                              >
                                                {pcl.court_case_closed ? 'නඩුව අවසන්' : 'නඩුව පවතී'}
                                              </span>
                                              {canMutateData && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleToggleCourtCase(pcl, !pcl.court_case_closed)}
                                                  className="rounded-lg border border-violet-300 bg-white px-2 py-0.5 font-bold text-violet-900 hover:bg-violet-50 dark:border-amber-400/40 dark:bg-violet-950 dark:text-amber-200"
                                                >
                                                  {pcl.court_case_closed ? 'නඩුව නැවත ඇරඹීම' : 'නඩුව අවසන් කිරීම'}
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        )}
                                        {pcl.state_land_handed_over && (
                                          <div className="mt-2 rounded-xl border-2 border-emerald-400 bg-gradient-to-r from-emerald-100 to-teal-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-950 dark:border-emerald-500/50 dark:from-emerald-500/20 dark:to-teal-500/15 dark:text-emerald-200">
                                            ✅ රජයේ ඉඩම් පැවරීම අදාළ විෂයට භාර දී ඇත · විෂය / නිලධාරි:{' '}
                                            {pcl.state_land_handover_subject || '—'} · භාර දුන් දිනය:{' '}
                                            {pcl.state_land_handover_date || '—'}
                                          </div>
                                        )}
                                      </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <select
                                        disabled={!canMutateData}
                                        value={matchedSub?.id || ''}
                                        onChange={(e) => {
                                          const opt = allStatusCatalog.find((s) => s.id === e.target.value);
                                          if (opt) {
                                            handleAdvanceParcelStage(pcl.id, opt.stageCode, opt, pcl.status_date);
                                          }
                                        }}
                                        className="max-w-xs rounded-xl border border-violet-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 disabled:opacity-70 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                                      >
                                        <option value="">— බි-13 උප තත්ත්වය —</option>
                                        {allStatusCatalog.map((opt) => (
                                          <option key={opt.id} value={opt.id}>
                                            [පොදු {opt.poduStatus}] {opt.subStatusSi} ({opt.periodLabelSi})
                                          </option>
                                        ))}
                                      </select>
                                      <input
                                        type="date"
                                        disabled={!canMutateData}
                                        value={pcl.status_date || ''}
                                        onChange={(e) =>
                                          handleAdvanceParcelStage(
                                            pcl.id,
                                            pcl.current_status,
                                            matchedSub,
                                            e.target.value
                                          )
                                        }
                                        className="rounded-xl border border-violet-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 disabled:opacity-70 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedParcelId(pcl.id);
                                          setInspectedProjectId(null);
                                          setActiveTab('map');
                                        }}
                                        className="rounded-xl border border-violet-300 px-2.5 py-1.5 font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                                      >
                                        {pickLang(lang, 'සිතියම', 'வரைபடம்', 'Map')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedParcelId(pcl.id);
                                          setInspectedProjectId(null);
                                          setActiveTab('media');
                                        }}
                                        className="rounded-xl border border-violet-300 px-2.5 py-1.5 font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                                      >
                                        {pickLang(lang, 'පිඹුරු/ඡායාරූප', 'படம்/புகைப்படம்', 'Plans & Photos')}
                                      </button>
                                      {canPrintData && (
                                        <button
                                          type="button"
                                          onClick={() => setNoticePrintTarget({ parcel: pcl })}
                                          className="inline-flex items-center gap-1 rounded-xl border border-amber-400 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-950 dark:bg-amber-500/20 dark:text-amber-200"
                                        >
                                          <Printer className="h-3.5 w-3.5" />
                                          {pickLang(lang, 'දැන්වීම මුද්‍රණය', 'அறிக்கை அச்சிடு', 'Notice Print')}
                                        </button>
                                      )}
                                      {canMutateData && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => setCrudModal({ entity: 'parcel', mode: 'edit', record: pcl })}
                                            className="rounded-lg p-1.5 text-violet-700 hover:bg-violet-100 dark:text-amber-300"
                                          >
                                            <Edit3 className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteRecord('parcel', pcl.id, pcl.parcel_number)}
                                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
                                    <div>
                                      <div className="mb-1 flex items-center justify-between">
                                        <p className="font-bold text-violet-900 dark:text-violet-200">
                                          {pickLang(lang, 'හිමිකම්කරුවන් / ඉඩම් හිමියන්', 'உரிமையாளர்கள்', 'Claimants / Landowners')}
                                        </p>
                                        {canMutateData && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setCrudModal({ entity: 'person', mode: 'create', parentParcelId: pcl.id })
                                            }
                                            className="text-[11px] font-bold text-violet-700 hover:underline dark:text-amber-300"
                                          >
                                            + {pickLang(lang, 'හිමිකරුවෙකු එක් කරන්න', 'சேர்', 'Add Claimant')}
                                          </button>
                                        )}
                                      </div>
                                      {owners.map((o) => (
                                        <div key={o.id} className="mt-1 flex items-center justify-between gap-2 text-violet-800 dark:text-violet-300">
                                          <div className="min-w-0">
                                            <span>
                                              <span className="font-mono text-[10px] text-amber-700 dark:text-amber-300">{o.personal_id || o.id}</span> ·{' '}
                                              {o.person_name} ({o.nic_number || formatOptionByLang(o.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang)})
                                            </span>
                                            <p className="text-[11px] text-violet-600 dark:text-violet-300">
                                              {formatOptionByLang(o.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang)}
                                              {o.current_status ? ` · ${formatOptionByLang(o.current_status, PERSON_STATUS_OPTIONS, lang)}` : ''}
                                              {o.status_date ? ` (${o.status_date})` : ''}
                                            </p>
                                          </div>
                                          {canMutateData && (
                                            <span className="flex items-center gap-1 shrink-0">
                                              {(isPerson10_1aStatus(o.current_status) || pcl.current_status === '12_SECTION_10') && canPrintData && (
                                                <button
                                                  type="button"
                                                  onClick={() => setNoticePrintTarget({ parcel: pcl, person: o })}
                                                  className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-200"
                                                  title={pickLang(lang, '10(1)(අ) තීරණය මුද්‍රණය කර ඊළඟ අදියරට යන්න', 'Print 10(1)(a) & Advance', 'Print 10(1)(a) & Advance')}
                                                >
                                                  10(1)(අ)
                                                </button>
                                              )}
                                              <button
                                                type="button"
                                                onClick={() => setCrudModal({ entity: 'person', mode: 'edit', record: o })}
                                                className="text-violet-700 hover:text-amber-500 dark:text-amber-300"
                                                title={t(lang, 'edit')}
                                              >
                                                <Edit3 className="h-3 w-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleDeleteRecord('person', o.id, o.person_name)}
                                                className="text-rose-600 hover:text-rose-500 dark:text-rose-400"
                                                title={t(lang, 'delete')}
                                              >
                                                <Trash2 className="h-3 w-3" />
                                              </button>
                                            </span>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                    <div>
                                      <div className="mb-1 flex items-center justify-between">
                                        <p className="font-bold text-violet-900 dark:text-violet-200">
                                          {pickLang(lang, 'වන්දි සහ වත්මන් අදියර', 'நட்டஈடு & நிலை', 'Compensation')} ({stageDef?.stepNo})
                                        </p>
                                        {canMutateData && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setCrudModal({ entity: 'compensation', mode: 'create', parentParcelId: pcl.id })
                                            }
                                            className="text-[11px] font-bold text-violet-700 hover:underline dark:text-amber-300"
                                          >
                                            + {pickLang(lang, 'වන්දි එක් කරන්න', 'நட்டஈடு சேர்', 'Add Valuation')}
                                          </button>
                                        )}
                                      </div>
                                      {comps.length === 0 ? (
                                        <p className="text-violet-600 dark:text-violet-300">
                                          {stageLabel(lang, stageDef)}
                                        </p>
                                      ) : (
                                        comps.map((c) => (
                                          <div key={c.id} className="mt-1 flex items-center justify-between gap-2 font-mono font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                                            <span>
                                              LKR {c.compensation_amount.toLocaleString()} · {formatOptionByLang(c.current_status, COMPENSATION_STATUS_OPTIONS, lang)}
                                              {c.voucher_number ? ` (${c.voucher_number})` : ''}
                                            </span>
                                            {canMutateData && (
                                              <span className="flex items-center gap-1 shrink-0">
                                                <button
                                                  type="button"
                                                  onClick={() => setCrudModal({ entity: 'compensation', mode: 'edit', record: c })}
                                                  className="text-violet-700 hover:text-amber-500 dark:text-amber-300"
                                                  title={t(lang, 'edit')}
                                                >
                                                  <Edit3 className="h-3 w-3" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => handleDeleteRecord('compensation', c.id, c.id)}
                                                  className="text-rose-600 hover:text-rose-500 dark:text-rose-400"
                                                  title={t(lang, 'delete')}
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </button>
                                              </span>
                                            )}
                                          </div>
                                        ))
                                      )}
                                    </div>
                                    <div>
                                      <div className="mb-1 flex items-center justify-between">
                                        <p className="font-bold text-violet-900 dark:text-violet-200">
                                          {pickLang(lang, 'පොලී වාර්තා (land-interest)', 'வட்டி விவரம்', 'Interest Records')}
                                        </p>
                                        {canMutateData && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setCrudModal({ entity: 'interest', mode: 'create', parentParcelId: pcl.id })
                                            }
                                            className="text-[11px] font-bold text-violet-700 hover:underline dark:text-amber-300"
                                          >
                                            + {pickLang(lang, 'පොලී එක් කරන්න', 'வட்டி சேர்', 'Add Interest')}
                                          </button>
                                        )}
                                      </div>
                                      {interests.length === 0 ? (
                                        <p className="text-violet-500 dark:text-violet-400">
                                          {pickLang(lang, 'පොලී සටහන් නැත', 'பதிவு இல்லை', 'No interest records')}
                                        </p>
                                      ) : (
                                        interests.map((intr) => (
                                          <div key={intr.id} className="mt-1 flex items-center justify-between gap-2 font-mono font-bold text-amber-700 tabular-nums dark:text-amber-300">
                                            <span>
                                              LKR {(intr.interest_amount || intr.compensation_amount || 0).toLocaleString()} · {formatOptionByLang(intr.current_status, INTEREST_STATUS_OPTIONS, lang)}
                                            </span>
                                            {canMutateData && (
                                              <span className="flex items-center gap-1 shrink-0">
                                                <button
                                                  type="button"
                                                  onClick={() => setCrudModal({ entity: 'interest', mode: 'edit', record: intr })}
                                                  className="text-violet-700 hover:text-amber-500 dark:text-amber-300"
                                                  title={t(lang, 'edit')}
                                                >
                                                  <Edit3 className="h-3 w-3" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => handleDeleteRecord('interest', intr.id, intr.id)}
                                                  className="text-rose-600 hover:text-rose-500 dark:text-rose-400"
                                                  title={t(lang, 'delete')}
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </button>
                                              </span>
                                            )}
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  </div>

                                  {/* Returned Transfer Forms & Institutional Letters inside Parcel */}
                                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-violet-200/70 bg-violet-50/70 px-3 py-2 text-[11px] dark:border-violet-800 dark:bg-violet-900/30">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-bold text-violet-900 dark:text-amber-200">
                                        රජයේ අයිතිය ලියාපදිංචි ආකෘති පත්‍රය:
                                      </span>
                                      {pcl.state_registration_form ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setAttachmentPreviewTarget({
                                              title: `${pcl.parcel_number} · රජයේ අයිතිය ලියාපදිංචි ආකෘති පත්‍රය`,
                                              attachment: pcl.state_registration_form!,
                                            })
                                          }
                                          className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200"
                                        >
                                          <Eye className="h-3 w-3" />
                                          {pcl.state_registration_form.name}
                                        </button>
                                      ) : (
                                        <span className="text-violet-500">නැත</span>
                                      )}
                                      {canMutateData && (
                                        <label className="cursor-pointer rounded border border-violet-300 bg-white px-2 py-0.5 font-semibold text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950 dark:text-amber-200">
                                          Upload
                                          <input
                                            type="file"
                                            accept=".pdf,image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                              const f = e.target.files?.[0];
                                              if (f) void handleQuickUploadParcelAttachment(pcl, 'state_reg', f);
                                              e.target.value = '';
                                            }}
                                          />
                                        </label>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                      <span className="font-bold text-violet-900 dark:text-amber-200">
                                        44 වගන්තිය ආයතනයේ ලිපිය:
                                      </span>
                                      {pcl.sec44_institution_letter ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setAttachmentPreviewTarget({
                                              title: `${pcl.parcel_number} · 44 වගන්තිය යටතේ ආයතනයේ ලිපිය`,
                                              attachment: pcl.sec44_institution_letter!,
                                            })
                                          }
                                          className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200"
                                        >
                                          <Eye className="h-3 w-3" />
                                          {pcl.sec44_institution_letter.name}
                                        </button>
                                      ) : (
                                        <span className="text-violet-500">නැත</span>
                                      )}
                                      {canMutateData && (
                                        <label className="cursor-pointer rounded border border-violet-300 bg-white px-2 py-0.5 font-semibold text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950 dark:text-amber-200">
                                          Upload
                                          <input
                                            type="file"
                                            accept=".pdf,image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                              const f = e.target.files?.[0];
                                              if (f) void handleQuickUploadParcelAttachment(pcl, 'sec44_letter', f);
                                              e.target.value = '';
                                            }}
                                          />
                                        </label>
                                      )}
                                    </div>
                                  </div>

                                  {!isLandowner && (() => {
                                    const parcelDocs = projectIssuedDocs.filter(
                                      (d) =>
                                        d.parcel_id === pcl.id ||
                                        (pcl.parcel_id && d.parcel_id === pcl.parcel_id) ||
                                        (pcl.parcel_number && d.parcel_number === pcl.parcel_number)
                                    );
                                    return (
                                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-violet-200/60 pt-2.5 dark:border-violet-800/70">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="font-bold text-violet-900 dark:text-amber-200">
                                            {pickLang(
                                              lang,
                                              `නිකුත් කළ ලිපි / දැන්වීම් (${parcelDocs.length}):`,
                                              `கடிதங்கள் / அறிவிப்புகள் (${parcelDocs.length}):`,
                                              `Issued Letters & Notices (${parcelDocs.length}):`
                                            )}
                                          </span>
                                          {parcelDocs.length === 0 ? (
                                            <span className="text-[11px] text-violet-500 dark:text-violet-400">
                                              {pickLang(lang, 'තවම නැත', 'இல்லை', 'None')}
                                            </span>
                                          ) : (
                                            parcelDocs.map((doc) => (
                                              <button
                                                key={doc.id}
                                                type="button"
                                                onClick={() => {
                                                  setLetterSeed(null);
                                                  setEditingIssuedDoc(doc);
                                                  setInspectedProjectId(null);
                                                  setActiveTab('notices_letters');
                                                }}
                                                className="inline-flex items-center gap-1 rounded-lg border border-violet-300 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-950 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-900/70 dark:text-amber-200"
                                              >
                                                <FileText className="h-3 w-3" />
                                                {doc.my_no} · {doc.doc_kind === 'notice' ? doc.notice_section_code || 'Notice' : 'Letter'}
                                              </button>
                                            ))
                                          )}
                                        </div>
                                        {canMutateData && (
                                          <div className="flex items-center gap-1.5">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingIssuedDoc(null);
                                                setLetterSeed({
                                                  projectId: inspectedProject.id,
                                                  parcelId: pcl.id,
                                                  docKind: 'letter',
                                                });
                                                setInspectedProjectId(null);
                                                setActiveTab('notices_letters');
                                              }}
                                              className="rounded-lg border border-violet-300 px-2 py-0.5 text-[11px] font-bold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                                            >
                                              + {pickLang(lang, 'ලිපියක්', 'கடிதம்', 'Letter')}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingIssuedDoc(null);
                                                setLetterSeed({
                                                  projectId: inspectedProject.id,
                                                  parcelId: pcl.id,
                                                  docKind: 'notice',
                                                });
                                                setInspectedProjectId(null);
                                                setActiveTab('notices_letters');
                                              }}
                                              className="rounded-lg border border-amber-400 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-950 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200"
                                            >
                                              + {pickLang(lang, 'දැන්වීමක්', 'அறிவிப்பு', 'Notice')}
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })()}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Official Filtered Projects & Parcels Print Report (Print Only) */}
                {!noticePrintTarget && !gazettePreviewTarget && (
                  <div className="hidden print-only rounded-none bg-white p-4 text-xs text-slate-900">
                    <div className="border-b-2 border-slate-800 pb-3 text-center">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        {officeSettings.office_name_si} · ඉඩම් අත්පත් කර ගැනීමේ අංශය ({officeSettings.office_name_en})
                      </p>
                      <h2 className="mt-1 text-base font-extrabold text-slate-900">
                        පෙරහන් කළ ව්‍යාපෘති සහ බිම් කොටස් ප්‍රගති වාර්තාව (Filtered Projects Progress Report)
                      </h2>
                      <p className="mt-1 text-[11px] text-slate-600">
                        නිකුත් කළ දිනය: {new Date().toISOString().slice(0, 10)} · තත්ත්වය: {statusFilter} · GN වසම: {gnFilter} · අදියර: {stageFilter === 'All' ? 'All' : stageFilter}
                        {searchQuery.trim() ? ` · සෙවුම: "${searchQuery.trim()}"` : ''}
                      </p>
                    </div>

                    {(() => {
                      const phaseCodes =
                        phaseFilter !== 'All'
                          ? new Set(ACQUISITION_STAGES.filter((s) => s.phase === phaseFilter).map((s) => s.code))
                          : null;
                      let grandParcels = 0;
                      let grandHa = 0;
                      let grandComp = 0;
                      let grandInterest = 0;
                      let grandPaid = 0;

                      const printRows = filteredProjects.map((proj, idx) => {
                        const prCodeNorm = normMatchKey(proj.project_code);
                        const allPrParcels = visibleParcels.filter((pcl) => parcelBelongsToProject(pcl, proj));
                        const matchingParcels = allPrParcels.filter((pcl) => {
                          if (stageFilter !== 'All' && pcl.current_status !== stageFilter) return false;
                          if (phaseCodes && !phaseCodes.has(pcl.current_status)) return false;
                          return true;
                        });
                        const pclRefs = new Set<string>();
                        matchingParcels.forEach((p) => {
                          if (p.id) pclRefs.add(p.id.trim().toLowerCase());
                          if (p.parcel_id) pclRefs.add(p.parcel_id.trim().toLowerCase());
                          if (p.parcel_number) pclRefs.add(p.parcel_number.trim().toLowerCase());
                        });

                        const parcelHa = matchingParcels.reduce((s, p) => s + parseExtentToHectares(p.land_extent), 0);
                        const projHa = parseExtentToHectares(proj.total_land_extent || '');
                        const kmlHa = matchingParcels.reduce(
                          (s, p) => s + ((dataset.parcel_gis_media[p.id]?.areaSqMeters || 0) / 10000),
                          0
                        );
                        const effectiveHa = parcelHa > 0 ? parcelHa : projHa > 0 ? projHa : kmlHa;

                        const projComps = dataset.land_compensation.filter(
                          (c) =>
                            (c.parcel_id && pclRefs.has(c.parcel_id.trim().toLowerCase())) ||
                            (stageFilter === 'All' &&
                              phaseFilter === 'All' &&
                              Boolean(prCodeNorm) &&
                              (c.project_code || '').trim().toLowerCase() === prCodeNorm)
                        );
                        const projInts = dataset.land_interest.filter(
                          (i) =>
                            (i.parcel_id && pclRefs.has(i.parcel_id.trim().toLowerCase())) ||
                            (stageFilter === 'All' &&
                              phaseFilter === 'All' &&
                              Boolean(prCodeNorm) &&
                              (i.project_code || '').trim().toLowerCase() === prCodeNorm)
                        );
                        const compSum = projComps.reduce((s, c) => s + (c.compensation_amount || 0), 0);
                        const intSum = projInts.reduce((s, i) => s + (i.interest_amount || i.compensation_amount || 0), 0);
                        const settledComp = projComps
                          .filter((c) => isRecordSettledStatus(c.current_status) || Boolean(c.payment_date))
                          .reduce((s, c) => s + (c.compensation_amount || 0), 0);
                        const settledInt = projInts
                          .filter((i) => isRecordSettledStatus(i.current_status) || Boolean(i.payment_date))
                          .reduce((s, i) => s + (i.net_interest_amount ?? (i.interest_amount || i.compensation_amount || 0)), 0);
                        const explicitPay = dataset.land_payments
                          .filter((pay) => pay.parcel_id && pclRefs.has(pay.parcel_id.trim().toLowerCase()))
                          .reduce((s, pay) => s + (pay.amount || 0), 0);
                        const paidSum = Math.max(explicitPay, settledComp + settledInt);

                        grandParcels += matchingParcels.length;
                        grandHa += effectiveHa;
                        grandComp += compSum;
                        grandInterest += intSum;
                        grandPaid += paidSum;

                        const stageSummary = Array.from(
                          new Set(
                            matchingParcels.map((pcl) => {
                              const st = ACQUISITION_STAGES.find((x) => x.code === pcl.current_status);
                              return pcl.sub_status || (st ? `${st.stepNo}. ${st.labelSi}` : pcl.current_status);
                            })
                          )
                        )
                          .slice(0, 2)
                          .join(' / ');

                        return (
                          <tr key={proj.id} className="border-b border-slate-300 align-top">
                            <td className="px-2 py-1.5 font-mono">{idx + 1}</td>
                            <td className="px-2 py-1.5 font-mono font-bold whitespace-nowrap">{proj.project_code}</td>
                            <td className="px-2 py-1.5">
                              <div className="font-bold">{proj.project_name}</div>
                              <div className="text-[10px] text-slate-600">
                                {proj.requesting_institution} {proj.gazette_number ? `· Gazette: ${proj.gazette_number}` : ''}
                              </div>
                              {stageSummary && (
                                <div className="text-[10px] text-slate-700">{stageSummary}</div>
                              )}
                            </td>
                            <td className="px-2 py-1.5">{proj.gn_division || '—'}</td>
                            <td className="px-2 py-1.5">{proj.status}</td>
                            <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums">{matchingParcels.length}</td>
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums">{effectiveHa.toFixed(4)} ha</td>
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums">{compSum.toLocaleString()}</td>
                            <td className="px-2 py-1.5 text-right font-mono tabular-nums">{intSum.toLocaleString()}</td>
                            <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums">{paidSum.toLocaleString()}</td>
                          </tr>
                        );
                      });

                      return (
                        <>
                        <div className="print-table-wrap">
                          <table className="print-report-table mt-3 w-full border-collapse text-left text-[11px]">
                            <thead>
                              <tr className="border-y-2 border-slate-800 bg-slate-100 font-bold text-slate-900">
                                <th className="px-2 py-2">#</th>
                                <th className="px-2 py-2">කේතය</th>
                                <th className="px-2 py-2">ව්‍යාපෘතිය සහ වත්මන් පියවර</th>
                                <th className="px-2 py-2">GN වසම</th>
                                <th className="px-2 py-2">තත්ත්වය</th>
                                <th className="px-2 py-2 text-right">බිම් කොටස්</th>
                                <th className="px-2 py-2 text-right">භූමි ප්‍රමාණය</th>
                                <th className="px-2 py-2 text-right">වන්දි (LKR)</th>
                                <th className="px-2 py-2 text-right">පොලී (LKR)</th>
                                <th className="px-2 py-2 text-right">ගෙවූ මුදල</th>
                              </tr>
                            </thead>
                            <tbody>
                              {printRows.length === 0 ? (
                                <tr>
                                  <td colSpan={10} className="py-6 text-center text-slate-500">
                                    තෝරාගත් පෙරහන් වලට ගැළපෙන ව්‍යාපෘති නැත.
                                  </td>
                                </tr>
                              ) : (
                                printRows
                              )}
                            </tbody>
                            <tfoot>
                              <tr className="border-t-2 border-slate-800 bg-slate-100 font-extrabold text-slate-900">
                                <td colSpan={5} className="px-2 py-2 text-right">
                                  මුළු එකතුව ({filteredProjects.length} ව්‍යාපෘති):
                                </td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums">{grandParcels}</td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums">{grandHa.toFixed(4)} ha</td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums">{grandComp.toLocaleString()}</td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums">{grandInterest.toLocaleString()}</td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums">{grandPaid.toLocaleString()}</td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>

                          <div className="mt-10 grid grid-cols-3 gap-6 text-center text-[11px] text-slate-700">
                            <div className="border-t border-slate-400 pt-1.5">සකස් කළේ (විෂය නිලධාරී)</div>
                            <div className="border-t border-slate-400 pt-1.5">පරීක්ෂා කළේ (අංශ ප්‍රධානී / ඉඩම් නිලධාරී)</div>
                            <div className="border-t border-slate-400 pt-1.5">{officeSettings.signatory_default_title}</div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                {/* Complete Full-Schema Data Entry & Audit Registers Workbench */}
                <div className="no-print">
                  <AllRegistersWorkbench
                    lang={lang}
                    dataset={dataset}
                    canMutate={canMutateData}
                    onOpenModal={(target) => setCrudModal(target)}
                    onDeleteRecord={handleDeleteRecord}
                  />
                </div>
              </div>
            )}

            {activeTab === 'payment_verify' && !isLandowner && (
              <PaymentVerificationView
                lang={lang}
                dataset={dataset}
                currentOfficerName={currentUser?.full_name || currentUser?.username || 'Officer'}
                currentUserRole={currentUser?.role}
                canVerify={
                  currentUser?.role === 'subject_officer' ||
                  currentUser?.role === 'divisional_secretary' ||
                  currentUser?.role === 'assistant_divisional_secretary'
                }
                canPrint={canPrintData}
                onSaveVerification={handleSavePaymentVerification}
              />
            )}

            {activeTab === 'map' && (
              <ParcelMapAndKmlView
                lang={lang}
                projects={visibleProjects}
                parcels={visibleParcels}
                gisMap={dataset.parcel_gis_media}
                selectedParcelId={selectedParcelId}
                onSelectParcel={setSelectedParcelId}
                onUpdateParcelPolygon={handleUpdateParcelPolygon}
                onClearParcelPolygon={handleClearParcelPolygon}
                canEdit={canMutateData}
                defaultCenter={[officeSettings.map_center_lat, officeSettings.map_center_lng]}
              />
            )}

            {(activeTab === 'alerts' || activeTab === 'reports') && (
              <QuarterlyReportAndAlertsView
                mode={activeTab}
                lang={lang}
                dataset={dataset}
                onCompleteAlert={handleCompleteAlert}
                canEdit={canMutateData}
                canPrint={canPrintData}
                officeNameSi={officeSettings.office_name_si}
              />
            )}

            {activeTab === 'notices_letters' && !isLandowner && (
              <LettersAndNoticesView
                lang={lang}
                dataset={dataset}
                currentUser={currentUser}
                initialDocToEdit={editingIssuedDoc}
                initialSeed={letterSeed}
                onClearInitialSeed={() => {
                  setEditingIssuedDoc(null);
                  setLetterSeed(null);
                }}
                onSaveDocument={handleSaveIssuedDocument}
                onSignDocument={handleSignIssuedDocument}
                onDeleteDocument={canMutateData ? handleDeleteIssuedDocument : undefined}
                onUploadProjectGazette={canMutateData ? handleUploadProjectGazette : undefined}
                onUpdateProjectGazettes={canMutateData ? handleUpdateProjectGazettes : undefined}
                onPreviewGazette={(file, project) => setGazettePreviewTarget({ file, project })}
              />
            )}

            {activeTab === 'media' && (
              <DriveMediaAndStorageView
                lang={lang}
                projects={visibleProjects}
                parcels={visibleParcels}
                persons={
                  isLandowner
                    ? dataset.Land_person.filter((per) =>
                        visibleParcels.some(
                          (pcl) =>
                            pcl.id === per.parcel_id ||
                            pcl.parcel_id === per.parcel_id ||
                            pcl.parcel_number === per.parcel_id
                        )
                      )
                    : dataset.Land_person
                }
                gisMap={dataset.parcel_gis_media}
                selectedParcelId={selectedParcelId}
                onSelectParcel={setSelectedParcelId}
                onAddMedia={handleAddMedia}
                workspaceToken={workspaceToken}
                workspaceEmail={workspaceEmail}
                onGoogleSignIn={handleGoogleSignIn}
                onGoogleSignOut={handleGoogleSignOut}
                spreadsheetInput={spreadsheetInput}
                onSpreadsheetInputChange={setSpreadsheetInput}
                onSyncFromGoogleSheet={handleSyncFromGoogleSheet}
                gasUrlInput={gasUrlInput}
                onGasUrlInputChange={setGasUrlInput}
                onSyncFromAppsScript={() => handleSyncFromAppsScript(false)}
                sheetSyncStatus={sheetSyncStatus}
                driveQuota={driveQuota}
                onUpdateDriveQuota={setDriveQuota}
                driveFolders={driveFolders}
                onUpdateDriveFolders={setDriveFolders}
                onArchiveDriveMedia={handleArchiveDriveMediaAfterCleanup}
                canEdit={canMutateData}
                isSuperAdmin={isSuperAdmin}
                rootFolderName={officeSettings.drive_root_folder_name}
              />
            )}

            {activeTab === 'submissions' && (
              <CitizenSubmissionsView
                lang={lang}
                currentUser={currentUser}
                submissions={dataset.citizen_submissions || []}
                projects={visibleProjects}
                parcels={visibleParcels}
                gasUrlInput={gasUrlInput}
                workspaceToken={workspaceToken}
                driveFolders={driveFolders}
                onCreateSubmission={handleCreateSubmission}
                onUpdateSubmission={handleUpdateSubmission}
              />
            )}

            {activeTab === 'users' && !isLandowner && (
              <UserManagementView
                lang={lang}
                token={authToken}
                currentUser={currentUser}
                parcels={dataset.land_parcel}
                onOpenAuth={() => setAuthModalOpen(true)}
                gasUrlInput={gasUrlInput}
              />
            )}

            {activeTab === 'office_settings' && canManageOfficeSettings && (
              <OfficeSettingsView
                lang={lang}
                officeSettings={officeSettings}
                gasUrlInput={gasUrlInput}
                onGasUrlInputChange={setGasUrlInput}
                onSyncFromGas={() => handleSyncFromAppsScript(false)}
                onSaveSettings={handleSaveOfficeSettings}
                hasDemoRecords={hasUnsyncedSampleRecords}
                onLaunchWizard={() => {
                  setWizardDismissedForSession(false);
                  setOfficeSetupWizardOpen(true);
                }}
              />
            )}

            {activeTab === 'deploy' && canAccessDeployTab && <AppsScriptDeploymentView lang={lang} />}
          </main>
        </div>
      </div>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        lang={lang}
        onAuthenticated={handleAuthenticatedUser}
        gasUrlInput={gasUrlInput}
        onGasUrlInputChange={setGasUrlInput}
      />

      <DataEntryModal
        target={crudModal}
        lang={lang}
        dataset={dataset}
        currentOfficerName={currentUser?.full_name || 'Subject Officer'}
        officerOptions={officerOptions}
        customGnDivisions={dataset.custom_gn_divisions || []}
        customStatuses={dataset.custom_statuses || []}
        onAddCustomGnDivision={handleAddCustomGnDivision}
        onAddCustomStatus={handleAddCustomStatus}
        onUploadProjectGazette={handleUploadProjectGazette}
        onUploadParcelAttachment={handleUploadParcelAttachment}
        onPreviewAttachment={(title, attachment) => setAttachmentPreviewTarget({ title, attachment })}
        onPreviewGazette={(file, project) => setGazettePreviewTarget({ file, project })}
        onPrint10_1aAdvance={(parcel, person) => {
          setCrudModal(null);
          setNoticePrintTarget({ parcel, person });
        }}
        onClose={() => setCrudModal(null)}
        onSaveProject={handleSaveProject}
        onSaveParcel={handleSaveParcel}
        onSavePerson={handleSavePerson}
        onSaveCompensation={handleSaveCompensation}
        onSaveInterest={handleSaveInterest}
        onSavePayment={handleSavePayment}
      />

      {pendingSheetMutation && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-violet-950/60 p-4 backdrop-blur-sm">
          <div className="royal-glass w-full max-w-md rounded-2xl p-5 shadow-2xl">
            <h4 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'Google Sheet වෙත සෘජුවම යාවත්කාලීන කිරීම තහවුරු කරන්න',
                'Google Sheet புதுப்பிப்பை உறுதிப்படுத்தவும்',
                'Confirm Direct Google Sheet Update'
              )}
            </h4>
            <p className="mt-2 text-xs text-violet-800 dark:text-violet-200">
              {pendingSheetMutation.action === 'deleteRecord'
                ? pickLang(
                    lang,
                    `"${pendingSheetMutation.label}" Google Sheet වෙතින් ඉවත් කිරීමට අවශ්‍යද?`,
                    `"${pendingSheetMutation.label}" ஐ Google Sheet இலிருந்து நீக்கவா?`,
                    `Remove "${pendingSheetMutation.label}" from your connected Google Sheet (${pendingSheetMutation.tabCandidates[0]})?`
                  )
                : pickLang(
                    lang,
                    `"${pendingSheetMutation.label}" ඔබගේ Google Sheet (${pendingSheetMutation.tabCandidates[0]}) වෙත සුරැකීමට අවශ්‍යද?`,
                    `"${pendingSheetMutation.label}" ஐ Google Sheet (${pendingSheetMutation.tabCandidates[0]}) இல் சேமிக்கவா?`,
                    `Save "${pendingSheetMutation.label}" directly to your Google Sheet tab (${pendingSheetMutation.tabCandidates[0]})?`
                  )}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={sheetWriteBusy}
                onClick={() => setPendingSheetMutation(null)}
                className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
              >
                {pickLang(lang, 'ප්‍රාදේශීයව පමණක් තබන්න', 'ரத்து', 'Keep Local Only')}
              </button>
              <button
                type="button"
                disabled={sheetWriteBusy}
                onClick={() => void handleConfirmDirectSheetMutation()}
                className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
              >
                {sheetWriteBusy
                  ? '...'
                  : pickLang(lang, 'Google Sheet යාවත්කාලීන කරන්න', 'உறுதிப்படுத்து', 'Confirm Sheet Sync')}
              </button>
            </div>
          </div>
        </div>
      )}

      {gazettePreviewModal}

      {attachmentPreviewTarget && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-violet-950/75 p-4 backdrop-blur-sm"
          onClick={() => setAttachmentPreviewTarget(null)}
        >
          <div
            className="royal-glass flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <div>
                <h4 className="text-sm font-bold text-violet-950 dark:text-white">{attachmentPreviewTarget.title}</h4>
                <p className="text-[11px] text-violet-600 dark:text-violet-300">{attachmentPreviewTarget.attachment.name}</p>
              </div>
              <div className="flex items-center gap-2">
                {(attachmentPreviewTarget.attachment.previewDataUrl || attachmentPreviewTarget.attachment.url) && (
                  <button
                    type="button"
                    onClick={() =>
                      printAttachmentInIframe(attachmentPreviewTarget.title, attachmentPreviewTarget.attachment)
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {pickLang(lang, 'මුද්‍රණය', 'அச்சிடு', 'Print')}
                  </button>
                )}
                {(attachmentPreviewTarget.attachment.previewDataUrl || attachmentPreviewTarget.attachment.url) && (
                  <a
                    href={attachmentPreviewTarget.attachment.previewDataUrl || attachmentPreviewTarget.attachment.url}
                    download={attachmentPreviewTarget.attachment.name}
                    className="inline-flex items-center gap-1 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 dark:border-violet-700 dark:text-amber-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {pickLang(lang, 'බාගන්න', 'பதிவிறக்கு', 'Download')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setAttachmentPreviewTarget(null)}
                  className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
                >
                  {t(lang, 'close')}
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto rounded-xl bg-slate-100 p-2 dark:bg-violet-950">
              {(attachmentPreviewTarget.attachment.mimeType || '').startsWith('image/') &&
              (attachmentPreviewTarget.attachment.previewDataUrl || attachmentPreviewTarget.attachment.url) ? (
                <img
                  src={attachmentPreviewTarget.attachment.previewDataUrl || attachmentPreviewTarget.attachment.url}
                  alt={attachmentPreviewTarget.attachment.name}
                  className="mx-auto max-h-[70vh] rounded-lg object-contain"
                />
              ) : attachmentPreviewTarget.attachment.previewDataUrl || attachmentPreviewTarget.attachment.url ? (
                <iframe
                  title={attachmentPreviewTarget.attachment.name}
                  src={attachmentPreviewTarget.attachment.previewDataUrl || attachmentPreviewTarget.attachment.url}
                  className="h-[70vh] w-full rounded-lg border-0 bg-white"
                />
              ) : (
                <div className="flex h-48 items-center justify-center text-xs text-violet-700 dark:text-violet-200">
                  පූර්ව දසුන ලබාගත නොහැක (ගොනුවේ සාරාංශය පමණක් Google Sheet වෙත සුරැකී ඇත).
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <OfficialNoticePrintModal
        parcel={noticePrintTarget?.parcel || null}
        person={noticePrintTarget?.person || null}
        project={visibleProjects.find((p) => p.id === noticePrintTarget?.parcel?.project_id)}
        owners={
          noticePrintTarget?.parcel
            ? dataset.Land_person.filter((per) =>
                parcelMatchesRefKey(noticePrintTarget.parcel, per.parcel_id, per.project_code)
              )
            : []
        }
        comps={
          noticePrintTarget?.parcel
            ? dataset.land_compensation.filter((c) =>
                parcelMatchesRefKey(noticePrintTarget.parcel, c.parcel_id, c.project_code)
              )
            : []
        }
        lang={lang}
        officeSettings={officeSettings}
        onAfterPrintAdvance10_1a={handleAdvance10_1aAfterPrint}
        onClose={() => setNoticePrintTarget(null)}
      />

      <FirstTimeOfficeSetupModal
        isOpen={officeSetupWizardOpen && canManageOfficeSettings}
        lang={lang}
        initialSettings={officeSettings}
        gasUrlInput={gasUrlInput}
        onGasUrlInputChange={setGasUrlInput}
        onSyncFromGas={() => handleSyncFromAppsScript(false)}
        onSaveSettings={handleSaveOfficeSettings}
        hasDemoRecords={hasUnsyncedSampleRecords}
        onClose={() => {
          setOfficeSetupWizardOpen(false);
          setWizardDismissedForSession(true);
        }}
      />
    </div>
  );
}
