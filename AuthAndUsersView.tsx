import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Globe2,
  History,
  KeyRound,
  Landmark,
  Lock,
  Mail,
  Moon,
  Scale,
  ShieldCheck,
  Sun,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import { isValidAppsScriptUrl, uploadMediaViaAppsScript } from '../services/googleWorkspace';
import {
  createDefaultMataraOfficeSettings,
  type LandParcel,
  type Language,
  type OfficeSettings,
  type ThemeMode,
} from '../types/landAcquisition';
import { StateEmblemWatermark } from './StateEmblemWatermark';

export type AuthUserRole =
  | 'super_admin'
  | 'system_admin'
  | 'divisional_secretary'
  | 'assistant_divisional_secretary'
  | 'land_officer'
  | 'section_head'
  | 'administrative_officer_2'
  | 'subject_officer'
  | 'landowner';

export const SUPERVISORY_INSPECTION_ROLES: AuthUserRole[] = [
  'divisional_secretary',
  'assistant_divisional_secretary',
  'land_officer',
  'section_head',
  'administrative_officer_2',
];

export function isSupervisoryRole(role?: AuthUserRole | string | null): boolean {
  if (!role) return false;
  return (SUPERVISORY_INSPECTION_ROLES as string[]).includes(role);
}

function safeMediaHref(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:(image\/(png|jpeg|jpg|webp|gif)|application\/pdf);base64,/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export interface AuthSessionUser {
  id: string;
  username: string;
  nic_number: string;
  full_name: string;
  role: AuthUserRole;
  phone_number?: string;
  is_active: boolean;
  ds_approved: boolean;
  approval_ref?: string;
  linked_parcel_ids?: string[];
  created_at?: string;
}

export type RegistrationType = 'local' | 'foreign';
export type VideoCheckStatus = 'not_required' | 'pending' | 'scheduled' | 'passed' | 'failed';
export type AccessWorkflowStage =
  | 'submitted'
  | 'initial_verified'
  | 'recommended'
  | 'ds_approved'
  | 'account_activated'
  | 'rejected';

export interface AccessRequestAuditEntry {
  id: string;
  stage: AccessWorkflowStage | 'otp_verified' | 'identity_verified' | 'notification';
  action: string;
  actor_name: string;
  actor_role: string;
  timestamp: string;
  note?: string;
}

export interface AccessRequestItem {
  id: string;
  registration_type?: RegistrationType;
  nic_number: string;
  passport_number?: string;
  full_name: string;
  parcel_number: string;
  contact_number: string;
  email?: string;
  residential_address?: string;
  request_note: string;
  otp_verified?: boolean;
  otp_channel?: string;
  otp_verified_at?: string;
  nic_front_name?: string;
  nic_front_url?: string;
  nic_front_data_url?: string;
  nic_back_name?: string;
  nic_back_url?: string;
  nic_back_data_url?: string;
  passport_doc_name?: string;
  passport_doc_url?: string;
  passport_doc_data_url?: string;
  embassy_doc_name?: string;
  embassy_doc_url?: string;
  embassy_doc_data_url?: string;
  deed_doc_name?: string;
  deed_doc_url?: string;
  deed_doc_data_url?: string;
  survey_plan_doc_name?: string;
  survey_plan_doc_url?: string;
  survey_plan_doc_data_url?: string;
  verification_method?: string;
  verification_ref?: string;
  lawyer_name?: string;
  verification_doc_name?: string;
  verification_doc_url?: string;
  verification_doc_data_url?: string;
  identity_verified?: boolean;
  verified_by?: string;
  verified_at?: string;
  verification_note?: string;
  video_check_status?: VideoCheckStatus;
  video_check_date?: string;
  video_check_platform?: string;
  video_check_note?: string;
  video_verified_by?: string;
  workflow_stage?: AccessWorkflowStage;
  initial_verified?: boolean;
  initial_verified_by?: string;
  initial_verified_role?: string;
  initial_verified_at?: string;
  initial_verification_report?: string;
  land_officer_recommended?: boolean;
  land_officer_name?: string;
  land_officer_role?: string;
  land_officer_at?: string;
  land_officer_recommendation?: string;
  ds_final_approved?: boolean;
  ds_final_by?: string;
  ds_final_role?: string;
  ds_final_at?: string;
  ds_final_note?: string;
  activated_user_id?: string;
  activated_by?: string;
  activated_at?: string;
  notification_sent_at?: string;
  notification_channel?: string;
  audit_log?: AccessRequestAuditEntry[];
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
}

interface UploadedDocPayload {
  name: string;
  url: string;
  dataUrl: string;
}

async function processProofFile(file: File, gasUrlInput?: string): Promise<UploadedDocPayload> {
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('File must be smaller than 4 MB.');
  }
  let dataUrl = '';
  if (file.size <= 1_400_000 && (file.type.startsWith('image/') || file.type === 'application/pdf')) {
    dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }
  let url = '';
  if (gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
    const uploaded = await uploadMediaViaAppsScript(
      gasUrlInput,
      'identity_verification',
      file.name,
      file.type || 'application/pdf',
      file
    );
    url = uploaded.url;
  }
  return { name: file.name, url, dataUrl };
}

export const LEGAL_VERIFICATION_METHODS: Array<{ value: string; si: string; ta: string; en: string }> = [
  {
    value: 'Lawyer Confirmation Letter',
    si: 'නීතිඥ සහතික ලිපිය (Attorney-at-Law Confirmation)',
    ta: 'சட்டத்தரணி உறுதிப்படுத்தல் கடிதம்',
    en: 'Lawyer Confirmation Letter (Attorney-at-Law)',
  },
  {
    value: 'Certified Deed Copy',
    si: 'සහතික කළ ඔප්පු පිටපත (Certified Deed Copy)',
    ta: 'சான்றளிக்கப்பட்ட உறுதிப் பிரதி',
    en: 'Certified Deed Copy',
  },
  {
    value: 'Sworn Affidavit',
    si: 'දිවුරුම් ප්‍රකාශය (Sworn Affidavit)',
    ta: 'சத்தியக்கடதாசி (Affidavit)',
    en: 'Sworn Affidavit',
  },
  {
    value: 'GN & Title Certificate',
    si: 'ග්‍රාම නිලධාරී හා හිමිකම් සහතිකය',
    ta: 'கிராம அலுவலர் & உரிமைச் சான்றிதழ்',
    en: 'Grama Niladhari & Ownership Certificate',
  },
  {
    value: 'NIC In-Person Verification',
    si: 'කාර්යාලයේදී NIC සහ මුල් ලේඛන පරීක්ෂාව',
    ta: 'நேரடி NIC & மூல ஆவணச் சரிபார்ப்பு',
    en: 'In-Person NIC & Original Deed Check',
  },
];

export function roleDisplayLabel(lang: Language, role: AuthUserRole): string {
  switch (role) {
    case 'super_admin':
      return pickLang(lang, 'ප්‍රධාන පරිපාලක (Super Admin)', 'தலைமை நிர்வாகி (Super Admin)', 'Super Admin');
    case 'system_admin':
      return pickLang(lang, 'පද්ධති පරිපාලක (System Admin)', 'முறைமை நிர்வாகி (System Admin)', 'System Admin');
    case 'divisional_secretary':
      return pickLang(
        lang,
        'ප්‍රාදේශීය ලේකම් (සියලු තොරතුරු නිරීක්ෂණය)',
        'பிரதேச செயலாளர் (முழுப் பார்வை)',
        'Divisional Secretary (Full Inspection)'
      );
    case 'assistant_divisional_secretary':
      return pickLang(
        lang,
        'සහකාර ප්‍රාදේශීය ලේකම් (සියලු තොරතුරු නිරීක්ෂණය)',
        'உதவிப் பிரதேச செயலாளர் (முழுப் பார்வை)',
        'Assistant Divisional Secretary (Full Inspection)'
      );
    case 'land_officer':
      return pickLang(
        lang,
        'ඉඩම් නිලධාරී (ජනපද නිලධාරී)',
        'காணி அலுவலர் (குடியேற்ற அலுவலர்)',
        'Land Officer (Colonization Officer)'
      );
    case 'section_head':
      return pickLang(
        lang,
        'අංශ ප්‍රධානී (සියලු තොරතුරු නිරීක්ෂණය)',
        'பிரிவுத் தலைவர் (முழுப் பார்வை)',
        'Section Head (Full Inspection)'
      );
    case 'administrative_officer_2':
      return pickLang(
        lang,
        'අධීක්ෂණ නිලධාරී (සියලු තොරතුරු නිරීක්ෂණය)',
        'மேற்பார்வை அலுவலர் (முழுப் பார்வை)',
        'Supervisory Officer (Full Inspection)'
      );
    case 'subject_officer':
      return pickLang(
        lang,
        'විෂය නිලධාරි (ඇතුළත් / සංස්කරණ / මැකීම් / මුද්‍රණ)',
        'விடய அலுவலர் (தரவு / திருத்தம் / அச்சிடல்)',
        'Subject Officer (Full Entry, Edit, Delete & Print)'
      );
    case 'landowner':
      return pickLang(lang, 'ඉඩම් හිමියා (අනුමත)', 'காணி உரிமையாளர் (அனுமதி)', 'Landowner (Approved)');
  }
}

interface LoginFormPanelProps {
  lang: Language;
  onAuthenticated: (token: string, user: AuthSessionUser) => void;
  onSuccessClose?: () => void;
  onEnterPreview?: () => void;
  gasUrlInput?: string;
  onGasUrlInputChange?: (val: string) => void;
}

function LoginFormPanel({
  lang,
  onAuthenticated,
  onSuccessClose,
  onEnterPreview,
  gasUrlInput,
  onGasUrlInputChange,
}: LoginFormPanelProps) {
  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [mode, setMode] = useState<'login' | 'landowner_request'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // First-run bootstrap fields
  const [superUsername, setSuperUsername] = useState('');
  const [superFullName, setSuperFullName] = useState('Matara DS Super Admin');
  const [superPhone, setSuperPhone] = useState('');
  const [superPassword, setSuperPassword] = useState('');
  const [sysNic, setSysNic] = useState('');
  const [sysName, setSysName] = useState('Matara DS System Admin');
  const [sysPhone, setSysPhone] = useState('');
  const [sysPassword, setSysPassword] = useState('');

  // Landowner public access request fields (Local vs Foreign Registration)
  const [regType, setRegType] = useState<RegistrationType>('local');
  const [reqNic, setReqNic] = useState('');
  const [reqPassport, setReqPassport] = useState('');
  const [reqName, setReqName] = useState('');
  const [reqParcel, setReqParcel] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqAddress, setReqAddress] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [reqVideoDate, setReqVideoDate] = useState('');
  const [reqVideoPlatform, setReqVideoPlatform] = useState('Google Meet');

  // Required & Optional Scanned Document uploads
  const [nicFrontDoc, setNicFrontDoc] = useState<UploadedDocPayload>({ name: '', url: '', dataUrl: '' });
  const [nicBackDoc, setNicBackDoc] = useState<UploadedDocPayload>({ name: '', url: '', dataUrl: '' });
  const [passportDoc, setPassportDoc] = useState<UploadedDocPayload>({ name: '', url: '', dataUrl: '' });
  const [embassyDoc, setEmbassyDoc] = useState<UploadedDocPayload>({ name: '', url: '', dataUrl: '' });
  const [deedDoc, setDeedDoc] = useState<UploadedDocPayload>({ name: '', url: '', dataUrl: '' });
  const [surveyDoc, setSurveyDoc] = useState<UploadedDocPayload>({ name: '', url: '', dataUrl: '' });

  // Supplemental legal proof
  const [reqVerifyMethod, setReqVerifyMethod] = useState('Lawyer Confirmation Letter');
  const [reqLawyerName, setReqLawyerName] = useState('');
  const [reqVerifyRef, setReqVerifyRef] = useState('');
  const [reqDocName, setReqDocName] = useState('');
  const [reqDocUrl, setReqDocUrl] = useState('');
  const [reqDocDataUrl, setReqDocDataUrl] = useState('');
  const [reqDocUploading, setReqDocUploading] = useState(false);
  const [reqLegalAck, setReqLegalAck] = useState(false);
  const [reqSuccess, setReqSuccess] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setError(null);
    setReqSuccess(null);
    fetch('/api/auth/bootstrap-status')
      .then((r) => {
        if (!r.ok) throw new Error('No local backend');
        return r.json();
      })
      .then((d: { initialized?: boolean }) => setInitialized(Boolean(d.initialized)))
      .catch(() => setInitialized(true));
  }, []);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          superUsername,
          superPassword,
          superFullName,
          superPhone,
          systemAdminNic: sysNic,
          systemAdminName: sysName,
          systemAdminPhone: sysPhone,
          systemAdminPassword: sysPassword,
        }),
      });
      const data = (await res.json()) as { token?: string; user?: AuthSessionUser; error?: string };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || 'Initialization failed');
      }
      onAuthenticated(data.token, data.user);
      onSuccessClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Initialization failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // Try Express backend first; if static Cloudflare Pages without backend, fallback to GAS Web App URL if set
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      }).catch(() => null);

      if (res && res.headers.get('content-type')?.includes('application/json')) {
        const data = (await res.json()) as {
          token?: string;
          user?: AuthSessionUser;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          throw new Error(data.error || 'Sign in failed');
        }
        onAuthenticated(data.token, data.user);
        onSuccessClose?.();
        return;
      }

      if (gasUrlInput?.trim()) {
        if (!isValidAppsScriptUrl(gasUrlInput)) {
          throw new Error('Invalid Apps Script Web App URL. It must start with https://script.google.com/macros/s/...');
        }
        const gasRes = await fetch(gasUrlInput.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'login', identifier, password }),
        });
        const gasData = (await gasRes.json()) as {
          ok?: boolean;
          role?: AuthUserRole;
          full_name?: string;
          id?: string;
          nic_number?: string;
          phone_number?: string;
          linked_parcel_ids?: string[];
          error?: string;
        };
        if (!gasData.ok || !gasData.role) {
          throw new Error(gasData.error || 'Apps Script sign in failed');
        }
        onAuthenticated(`gas-session-${Date.now()}`, {
          id: gasData.id || `GAS-${identifier}`,
          username: identifier,
          nic_number: (gasData.nic_number || identifier).toUpperCase(),
          phone_number: gasData.phone_number || '',
          full_name: gasData.full_name || identifier,
          role: gasData.role,
          is_active: true,
          ds_approved: true,
          linked_parcel_ids: Array.isArray(gasData.linked_parcel_ids) ? gasData.linked_parcel_ids : [],
        });
        onSuccessClose?.();
        return;
      }

      throw new Error(
        pickLang(
          lang,
          'සේවාදායක සම්බන්ධතාව තවම සකසා නැත. කරුණාකර Super Admin අමතන්න.',
          'சேவையக இணைப்பு இன்னும் அமைக்கப்படவில்லை. Super Admin ஐத் தொடர்பு கொள்ளவும்.',
          'Server connection is not configured yet. Please contact your Super Admin.'
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleNamedDocUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<UploadedDocPayload>>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReqDocUploading(true);
    try {
      const processed = await processProofFile(file, gasUrlInput);
      setter(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document upload failed');
    } finally {
      setReqDocUploading(false);
      e.target.value = '';
    }
  };

  const handleReqDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReqDocUploading(true);
    try {
      const processed = await processProofFile(file, gasUrlInput);
      setReqDocName(processed.name);
      setReqDocUrl(processed.url);
      setReqDocDataUrl(processed.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document upload failed');
    } finally {
      setReqDocUploading(false);
      e.target.value = '';
    }
  };

  const handleLandownerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setReqSuccess(null);

    if (!reqLegalAck) {
      setError(
        pickLang(
          lang,
          'ගිණුමක් සෑදූ පමණින් ඉඩම් හිමිකම හෝ නීත්‍යානුකූල උරුමය සනාථ නොවන බවට වන නීතිමය දැනුම්දීම පිළිගන්න.',
          'கணக்கு உருவாக்குவதால் காணி உரிமை உறுதி செய்யப்படாது என்ற சட்ட அறிவிப்பை ஏற்கவும்.',
          'Please acknowledge that account registration does not establish land ownership or lawful inheritance.'
        )
      );
      return;
    }

    if (regType === 'local') {
      if (!nicFrontDoc.name || !nicBackDoc.name || !deedDoc.name || !surveyDoc.name) {
        setError(
          pickLang(
            lang,
            'දේශීය ඉඩම් හිමියන් සඳහා NIC (ඉදිරිපස හා පිටුපස), ඉඩම් ඔප්පු පිටපත සහ මිනින්දෝරු සැලැස්ම අනිවාර්ය වේ.',
            'உள்ளூர் விண்ணப்பதாரருக்கு NIC (முன்/பின்), உறுதிப் பிரதி மற்றும் அளவைத் திட்டம் அவசியம்.',
            'For Local Registration, NIC (Front & Back), Land Deed Copy, and Survey Plan are required.'
          )
        );
        return;
      }
    } else {
      if (!reqPassport.trim() || !passportDoc.name || !embassyDoc.name || !deedDoc.name) {
        setError(
          pickLang(
            lang,
            'විදේශගත ඉඩම් හිමියන් සඳහා විදේශ ගමන් බලපත්‍ර අංකය, Passport පිටපත, තානාපති කාර්යාල සහතික කළ ලේඛන සහ ඔප්පු පිටපත අනිවාර්ය වේ.',
            'வெளிநாட்டு விண்ணப்பதாரருக்கு கடவுச்சீட்டு எண், பிரதி, தூதரக சான்றளித்த ஆவணங்கள் மற்றும் உறுதிப் பிரதி அவசியம்.',
            'For Foreign Registration, Passport No & Copy, Sri Lankan Embassy Attested Documents, and Land Deed Copy are required.'
          )
        );
        return;
      }
    }

    setLoading(true);
    try {
      const reqPayload = {
        registration_type: regType,
        nic_number: reqNic,
        passport_number: reqPassport,
        full_name: reqName,
        parcel_number: reqParcel,
        contact_number: reqPhone,
        email: reqEmail,
        residential_address: reqAddress,
        request_note: reqNote,
        otp_verified: false,
        nic_front_name: nicFrontDoc.name,
        nic_front_url: nicFrontDoc.url,
        nic_front_data_url: nicFrontDoc.dataUrl,
        nic_back_name: nicBackDoc.name,
        nic_back_url: nicBackDoc.url,
        nic_back_data_url: nicBackDoc.dataUrl,
        passport_doc_name: passportDoc.name,
        passport_doc_url: passportDoc.url,
        passport_doc_data_url: passportDoc.dataUrl,
        embassy_doc_name: embassyDoc.name,
        embassy_doc_url: embassyDoc.url,
        embassy_doc_data_url: embassyDoc.dataUrl,
        deed_doc_name: deedDoc.name,
        deed_doc_url: deedDoc.url,
        deed_doc_data_url: deedDoc.dataUrl,
        survey_plan_doc_name: surveyDoc.name,
        survey_plan_doc_url: surveyDoc.url,
        survey_plan_doc_data_url: surveyDoc.dataUrl,
        video_check_date: reqVideoDate,
        video_check_platform: reqVideoPlatform,
        verification_method: reqVerifyMethod,
        lawyer_name: reqLawyerName,
        verification_ref: reqVerifyRef,
        verification_doc_name: reqDocName,
        verification_doc_url: reqDocUrl,
        verification_doc_data_url: reqDocDataUrl,
      };
      const res = await fetch('/api/access-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqPayload),
      }).catch(() => null);

      let requestId = '';
      if (res && res.headers.get('content-type')?.includes('application/json')) {
        const data = (await res.json()) as { request?: AccessRequestItem; error?: string };
        if (!res.ok) throw new Error(data.error || 'Failed to submit request');
        requestId = data.request?.id || '';
      } else if (gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
        const gRes = await fetch(gasUrlInput.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'submitAccessRequest', ...reqPayload }),
        });
        const gData = (await gRes.json()) as { ok?: boolean; request?: { id?: string }; error?: string };
        if (!gRes.ok || !gData.ok) throw new Error(gData.error || 'Apps Script request failed');
        requestId = gData.request?.id || '';
      } else {
        throw new Error('Server connection not configured.');
      }

      setReqSuccess(
        pickLang(
          lang,
          `ඔබගේ ලියාපදිංචි ඉල්ලීම (${requestId}) සාර්ථකව යොමු කෙරිණි. ඉඩම් අත්පත් කරගැනීමේ නිලධාරී පරීක්ෂාව -> ඉඩම් නිලධාරී නිර්දේශය -> ප්‍රාදේශීය ලේකම් අනුමැතියෙන් පසු ගිණුම සක්‍රීය වේ. (සටහන: ගිණුමක් සෑදීමෙන් හිමිකම හෝ උරුමය නීත්‍යානුකූලව සනාථ නොවේ.)`,
          `உங்கள் பதிவுக் கோரிக்கை (${requestId}) சமர்ப்பிக்கப்பட்டது. அலுவலர் சரிபார்ப்பு -> காணி அலுவலர் பரிந்துரை -> பிரதேச செயலாளர் அனுமதியின் பின் கணக்கு செயற்படுத்தப்படும். (குறிப்பு: கணக்கு உரிமையை உறுதிப்படுத்தாது.)`,
          `Application (${requestId}) submitted into the 4-stage approval workflow (Initial Verification -> Land Officer Recommendation -> Divisional Secretary Approval -> Account Activation). Note: Account creation does not confirm land title or lawful inheritance.`
        )
      );
      setReqNic('');
      setReqPassport('');
      setReqName('');
      setReqParcel('');
      setReqPhone('');
      setReqEmail('');
      setReqAddress('');
      setReqNote('');
      setReqVideoDate('');
      setNicFrontDoc({ name: '', url: '', dataUrl: '' });
      setNicBackDoc({ name: '', url: '', dataUrl: '' });
      setPassportDoc({ name: '', url: '', dataUrl: '' });
      setEmbassyDoc({ name: '', url: '', dataUrl: '' });
      setDeedDoc({ name: '', url: '', dataUrl: '' });
      setSurveyDoc({ name: '', url: '', dataUrl: '' });
      setReqLawyerName('');
      setReqVerifyRef('');
      setReqDocName('');
      setReqDocUrl('');
      setReqDocDataUrl('');
      setReqLegalAck(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setLoading(false);
    }
  };

  if (initialized === false) {
    return (
      <form onSubmit={handleBootstrap} className="space-y-4">
        <div className="rounded-xl border border-amber-300/60 bg-amber-50/90 p-3 text-xs text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-100">
          {pickLang(
            lang,
            'පළමු වරට Super Admin ගිණුම (System Admin ට නොපෙනෙන) මෙහිදී සකසන්න.',
            'முதல் தடவையாக மறைக்கப்பட்ட Super Admin கணக்கை இங்கே அமைக்கவும்.',
            'Initialize the hidden Super Admin account (invisible to System Admins) and optionally your first System Admin.'
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-violet-950 dark:text-violet-100">
              {pickLang(lang, 'Super Admin පරිශීලක නාමය', 'Super Admin பயனர்பெயர்', 'Super Admin Username')}
            </label>
            <input
              type="text"
              required
              value={superUsername}
              onChange={(e) => setSuperUsername(e.target.value)}
              placeholder="ds_superadmin"
              className="w-full rounded-xl border border-violet-200 bg-white/85 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-violet-950 dark:text-violet-100">
              {pickLang(lang, 'සම්පූර්ණ නම', 'முழுப் பெயர்', 'Full Name')}
            </label>
            <input
              type="text"
              value={superFullName}
              onChange={(e) => setSuperFullName(e.target.value)}
              className="w-full rounded-xl border border-violet-200 bg-white/85 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-violet-950 dark:text-violet-100">
              {pickLang(lang, 'Super Admin මුරපදය (අවම අකුරු 8)', 'Super Admin கடவுச்சொல் (குறைந்தது 8 எழுத்து)', 'Super Admin Password (min 8 chars)')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={superPassword}
              onChange={(e) => setSuperPassword(e.target.value)}
              className="w-full rounded-xl border border-violet-200 bg-white/85 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-violet-950 dark:text-violet-100">
              {pickLang(lang, 'Super Admin ජංගම දුරකථන (විකල්ප)', 'Super Admin கைபேசி', 'Super Admin Mobile (Optional)')}
            </label>
            <input
              type="text"
              value={superPhone}
              onChange={(e) => setSuperPhone(e.target.value)}
              placeholder="07XXXXXXXX"
              className="w-full rounded-xl border border-violet-200 bg-white/85 px-3 py-2 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>
        </div>

        <div className="border-t border-violet-200/70 pt-3 dark:border-violet-700/60">
          <p className="mb-2 text-xs font-semibold text-violet-900 dark:text-amber-300">
            {pickLang(lang, 'ආරම්භක System Admin (විකල්ප)', 'ஆரம்ப முறைமை நிர்வாகி (விருப்பம்)', 'Initial System Admin (Optional)')}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={sysNic}
              onChange={(e) => setSysNic(e.target.value)}
              placeholder="Admin NIC"
              className="rounded-xl border border-violet-200 bg-white/85 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
            <input
              type="text"
              value={sysName}
              onChange={(e) => setSysName(e.target.value)}
              placeholder="Full Name"
              className="rounded-xl border border-violet-200 bg-white/85 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
            <input
              type="text"
              value={sysPhone}
              onChange={(e) => setSysPhone(e.target.value)}
              placeholder="Mobile 07XXXXXXXX (Optional)"
              className="rounded-xl border border-violet-200 bg-white/85 px-3 py-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
            <input
              type="password"
              value={sysPassword}
              onChange={(e) => setSysPassword(e.target.value)}
              placeholder="Password (6+)"
              className="rounded-xl border border-violet-200 bg-white/85 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-700/50 dark:bg-rose-950/60 dark:text-rose-200">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-violet-700 via-purple-700 to-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          {loading
            ? pickLang(lang, 'සකසමින් පවතී...', 'அமைக்கிறது...', 'Initializing...')
            : pickLang(lang, 'පරිපාලක සකසා පිවිසෙන්න', 'நிர்வாகியை அமைத்து உள்நுழைக', 'Initialize Admin & Enter Portal')}
        </button>
      </form>
    );
  }

  return (
    <div>
      <div className="mb-5 flex gap-1 rounded-xl border border-violet-200/70 bg-violet-100/70 p-1 dark:border-violet-700/60 dark:bg-violet-950/60">
        <button
          type="button"
          onClick={() => setMode('login')}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
            mode === 'login'
              ? 'bg-gradient-to-r from-violet-700 to-purple-700 text-white shadow-sm dark:from-amber-500 dark:to-amber-600 dark:text-violet-950'
              : 'text-violet-800 hover:text-violet-950 dark:text-violet-200 dark:hover:text-white'
          }`}
        >
          {pickLang(lang, 'පරිශීලක පිවිසුම', 'பயனர் உள்நுழைவு', 'Official & User Sign In')}
        </button>
        <button
          type="button"
          onClick={() => setMode('landowner_request')}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
            mode === 'landowner_request'
              ? 'bg-gradient-to-r from-violet-700 to-purple-700 text-white shadow-sm dark:from-amber-500 dark:to-amber-600 dark:text-violet-950'
              : 'text-violet-800 hover:text-violet-950 dark:text-violet-200 dark:hover:text-white'
          }`}
        >
          {pickLang(lang, 'ඉඩම් හිමි ඉල්ලීම', 'காணி உரிமையாளர் கோரிக்கை', 'Landowner Request')}
        </button>
      </div>

      {mode === 'login' ? (
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-violet-950 dark:text-violet-100">
              {pickLang(lang, 'ජාතික හැඳුනුම්පත් අංකය (NIC) හෝ Username', 'தேசிய அடையாள அட்டை (NIC) / பயனர்பெயர்', 'NIC Number or Username')}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. 198817603305 / superadmin"
              className="w-full rounded-xl border border-violet-200 bg-white/90 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none dark:border-violet-700/80 dark:bg-violet-950/70 dark:text-white dark:placeholder:text-violet-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-violet-950 dark:text-violet-100">
              {pickLang(lang, 'මුරපදය (Password)', 'கடவுச்சொல் (Password)', 'Password')}
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-violet-200 bg-white/90 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700/80 dark:bg-violet-950/70 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-2.5 text-violet-500 hover:text-violet-800 dark:text-violet-300"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-700/50 dark:bg-rose-950/60 dark:text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-700 via-purple-700 to-amber-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/20 transition-transform active:scale-[0.99] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {loading
              ? pickLang(lang, 'පරීක්ෂා කරමින්...', 'சரிபார்க்கிறது...', 'Authenticating...')
              : pickLang(lang, 'පද්ධතියට පිවිසෙන්න', 'பயனர் உள்நுழைவு', 'Sign In to System')}
          </button>

          {onEnterPreview && (
            <button
              type="button"
              onClick={onEnterPreview}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-300/80 bg-white/60 px-4 py-2.5 text-xs font-semibold text-violet-900 transition-colors hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-900/30 dark:text-amber-200 dark:hover:bg-violet-900/50"
            >
              <span>
                {pickLang(
                  lang,
                  'පිවිසීමකින් තොරව මහජන තොරතුරු බලන්න (ව්‍යාපෘති, බිම් කොටස්, ගැසට් හා දැන්වීම්)',
                  'உள்நுழையாமல் பொதுத் தகவல்களைக் காண்க (திட்டம், காணி, வர்த்தமானி)',
                  'View Public Acquisition Status Without Signing In'
                )}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </form>
      ) : (
        <form onSubmit={handleLandownerRequest} className="max-h-[72vh] space-y-3 overflow-y-auto pr-1">
          {/* Registration Type Switcher: Local vs Foreign */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-violet-950 dark:text-amber-200">
              {pickLang(
                lang,
                'ලියාපදිංචි වර්ගය තෝරන්න (Registration Type)',
                'பதிவு வகையைத் தேர்ந்தெடுக்கவும்',
                'Select Landowner Registration Type'
              )}
            </label>
            <div className="flex gap-1 rounded-xl border border-violet-200/80 bg-violet-100/70 p-1 dark:border-violet-700/60 dark:bg-violet-950/60">
              <button
                type="button"
                onClick={() => {
                  setRegType('local');
                  setError(null);
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all ${
                  regType === 'local'
                    ? 'bg-gradient-to-r from-violet-700 to-purple-700 text-white shadow-sm dark:from-amber-500 dark:to-amber-600 dark:text-violet-950'
                    : 'text-violet-800 hover:text-violet-950 dark:text-violet-200'
                }`}
              >
                <Landmark className="h-3.5 w-3.5 shrink-0" />
                <span>{pickLang(lang, 'දේශීය ඉඩම් හිමියා', 'உள்ளூர் உரிமையாளர்', 'Local Landowner')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegType('foreign');
                  setError(null);
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all ${
                  regType === 'foreign'
                    ? 'bg-gradient-to-r from-violet-700 to-purple-700 text-white shadow-sm dark:from-amber-500 dark:to-amber-600 dark:text-violet-950'
                    : 'text-violet-800 hover:text-violet-950 dark:text-violet-200'
                }`}
              >
                <Globe2 className="h-3.5 w-3.5 shrink-0" />
                <span>{pickLang(lang, 'විදේශගත ඉඩම් හිමියා', 'வெளிநாட்டு உரிமையாளர்', 'Foreign Landowner')}</span>
              </button>
            </div>
          </div>

          {/* Mandatory Land Acquisition Act No. 9 of 1950 Sec 9 & 10 Notice */}
          <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 p-2.5 text-[11px] leading-relaxed text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-100">
            <p className="font-bold">
              {pickLang(
                lang,
                'වැදගත් නීතිමය දැනුම්දීම (1950 අංක 9 ඉඩම් අත්පත් කර ගැනීමේ පනත - 9 හා 10 වගන්ති)',
                'முக்கிய சட்ட அறிவிப்பு (1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டம்)',
                'Important Legal Notice (Land Acquisition Act No. 9 of 1950 · Sections 9 & 10)'
              )}
            </p>
            <p className="mt-0.5">
              {pickLang(
                lang,
                'මෙමඟින් ගිණුමක් සෑදූ පමණින්ම හෝ ලේඛන / තානාපති සහතික / OTP ඉදිරිපත් කළ පමණින්ම එම ඉඩමේ හිමිකම හෝ නීත්‍යානුකූල උරුමය සනාථ නොවේ. මෙම අනුමැතිය පරිපාලන ගිණුම් පිවිසුමක් සඳහා පමණක් වන අතර, අවසන් හිමිකම් පරීක්ෂණය 9 සහ 10 වගන්ති යටතේ ප්‍රාදේශීය ලේකම්වරයා විසින් වෙනම සිදු කෙරේ.',
                'இதன் மூலம் கணக்கு உருவாக்குவதாலோ ஆவணங்கள்/தூதரக சான்றிதழ்/OTP சமர்ப்பிப்பதாலோ காணியின் உரிமை அல்லது சட்டபூர்வ வாரிசுரிமை உறுதி செய்யப்படாது. இறுதி உரிமை விசாரணை பிரிவுகள் 9 & 10 இன் கீழ் தனியாக நடைபெறும்.',
                'Creating an account, submitting documents, Embassy certification, or OTP verification does NOT confirm land ownership or lawful inheritance. Portal approval is strictly administrative; statutory title inquiry is conducted separately by the Divisional Secretary under Sections 9 & 10.'
              )}
            </p>
          </div>

          {/* Core Identity & Land Reference Fields */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              required={regType === 'local'}
              value={reqNic}
              onChange={(e) => setReqNic(e.target.value)}
              placeholder={
                regType === 'local'
                  ? pickLang(lang, 'NIC අංකය * (අනිවාර්යයි)', 'NIC எண் *', 'Sri Lankan NIC No. *')
                  : pickLang(lang, 'NIC අංකය (තිබේ නම්)', 'NIC எண் (இருப்பின்)', 'Sri Lankan NIC (if available)')
              }
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
            {regType === 'foreign' ? (
              <input
                type="text"
                required
                value={reqPassport}
                onChange={(e) => setReqPassport(e.target.value)}
                placeholder={pickLang(lang, 'විදේශ ගමන් බලපත්‍ර අංකය *', 'கடவுச்சீட்டு எண் *', 'Passport Number *')}
                className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
              />
            ) : (
              <input
                type="text"
                value={reqPassport}
                onChange={(e) => setReqPassport(e.target.value)}
                placeholder={pickLang(lang, 'Passport අංකය (විකල්ප)', 'கடவுச்சீட்டு எண் (விருப்பம்)', 'Passport No. (Optional)')}
                className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              required
              value={reqName}
              onChange={(e) => setReqName(e.target.value)}
              placeholder={pickLang(lang, 'සම්පූර්ණ නම *', 'முழுப் பெயர் *', 'Full Name *')}
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
            <input
              type="text"
              required
              value={reqParcel}
              onChange={(e) => setReqParcel(e.target.value)}
              placeholder={pickLang(lang, 'බිම් කොටස් අංකය / Lot No *', 'காணித் துண்டு எண் *', 'Parcel / Lot No. *')}
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={reqPhone}
              onChange={(e) => setReqPhone(e.target.value)}
              placeholder={
                regType === 'local'
                  ? pickLang(lang, 'දුරකථන අංකය (විකල්ප)', 'தொலைபேசி எண்', 'Contact Number (Optional)')
                  : pickLang(lang, 'විදේශ / සම්බන්ධීකරණ දුරකථන', 'தொலைபேசி எண்', 'Overseas Contact Number')
              }
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
            <input
              type="email"
              required={regType === 'foreign'}
              value={reqEmail}
              onChange={(e) => setReqEmail(e.target.value)}
              placeholder={
                regType === 'foreign'
                  ? pickLang(lang, 'විද්‍යුත් තැපෑල * (දැනුම්දීම්)', 'மின்னஞ்சல் *', 'Email Address * (Notices)')
                  : pickLang(lang, 'විද්‍යුත් තැපෑල (විකල්ප)', 'மின்னஞ்சல் (விருப்பம்)', 'Email Address (Optional)')
              }
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>

          <input
            type="text"
            required
            value={reqAddress}
            onChange={(e) => setReqAddress(e.target.value)}
            placeholder={
              regType === 'local'
                ? pickLang(lang, 'පදිංචි ලිපිනය *', 'வசிப்பிட முகவரி *', 'Residential Address in Sri Lanka *')
                : pickLang(lang, 'විදේශ පදිංචි ලිපිනය හා රට *', 'வெளிநாட்டு முகவரி *', 'Overseas Residential Address & Country *')
            }
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          />

          {/* Required Identity & Land Documents Grid */}
          <div className="space-y-2 rounded-xl border border-violet-200/80 bg-white/75 p-2.5 dark:border-violet-700/70 dark:bg-violet-950/50">
            <p className="text-[11px] font-bold text-violet-950 dark:text-amber-200">
              {regType === 'local'
                ? pickLang(
                    lang,
                    'අවශ්‍ය ලේඛන (දේශීය ඉඩම් හිමියා) — බලයලත් නිලධාරීන්ට පමණක් දෘශ්‍යමාන වේ',
                    'தேவையான ஆவணங்கள் (உள்ளூர் உரிமையாளர்)',
                    'Required Documents (Local) — Restricted to Authorized Officers Only'
                  )
                : pickLang(
                    lang,
                    'අවශ්‍ය ලේඛන (විදේශගත ඉඩම් හිමියා) — බලයලත් නිලධාරීන්ට පමණක් දෘශ්‍යමාන වේ',
                    'தேவையான ஆவணங்கள் (வெளிநாட்டு உரிமையாளர்)',
                    'Required Documents (Foreign) — Restricted to Authorized Officers Only'
                  )}
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {regType === 'local' ? (
                <>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {nicFrontDoc.name || pickLang(lang, 'NIC ඉදිරිපස *', 'NIC முன்பக்கம் *', 'NIC Front Copy *')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setNicFrontDoc)} className="hidden" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {nicBackDoc.name || pickLang(lang, 'NIC පිටුපස *', 'NIC பின்பக்கம் *', 'NIC Back Copy *')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setNicBackDoc)} className="hidden" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {deedDoc.name || pickLang(lang, 'ඉඩම් ඔප්පුවේ පිටපත *', 'காணி உறுதிப் பிரதி *', 'Land Deed Copy *')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setDeedDoc)} className="hidden" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {surveyDoc.name || pickLang(lang, 'මිනින්දෝරු සැලැස්ම *', 'அளவைத் திட்டம் *', 'Survey Plan Copy *')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setSurveyDoc)} className="hidden" />
                  </label>
                </>
              ) : (
                <>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {passportDoc.name || pickLang(lang, 'විදේශ ගමන් බලපත්‍ර පිටපත *', 'கடவுச்சீட்டுப் பிரதி *', 'Passport Copy *')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setPassportDoc)} className="hidden" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {embassyDoc.name || pickLang(lang, 'තානාපති කාර්යාල සහතික ලේඛන *', 'தூதரக சான்றளித்த ஆவணம் *', 'SL Embassy Attested Docs *')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setEmbassyDoc)} className="hidden" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {nicFrontDoc.name || pickLang(lang, 'NIC පිටපත (තිබේ නම්)', 'NIC பிரதி (இருப்பின்)', 'NIC Copy (If available)')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setNicFrontDoc)} className="hidden" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {deedDoc.name || pickLang(lang, 'ඉඩම් ඔප්පුවේ පිටපත *', 'காணி உறுதிப் பிரதி *', 'Land Deed Copy *')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setDeedDoc)} className="hidden" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] hover:bg-violet-50 sm:col-span-2 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100">
                    <span className="truncate font-medium">
                      {surveyDoc.name || pickLang(lang, 'මිනින්දෝරු සැලැස්ම / ඉඩම් විස්තර (විකල්ප)', 'அளவைத் திட்டம் (விருப்பம்)', 'Survey Plan / Land Details (Optional)')}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0 text-violet-700 dark:text-amber-300" />
                    <input type="file" accept=".pdf,image/*" onChange={(e) => void handleNamedDocUpload(e, setSurveyDoc)} className="hidden" />
                  </label>
                </>
              )}
            </div>
          </div>

          {/* Video Conference Preference (Mandatory check for Foreign, Optional as-needed for Local) */}
          <div className="space-y-2 rounded-xl border border-violet-200/80 bg-white/75 p-2.5 dark:border-violet-700/70 dark:bg-violet-950/50">
            <p className="text-[11px] font-bold text-violet-950 dark:text-amber-200">
              {regType === 'foreign'
                ? pickLang(
                    lang,
                    'වීඩියෝ සම්මන්ත්‍රණ අනන්‍යතා පරීක්ෂණය (විදේශගත හිමියන් සඳහා අනිවාර්යයි)',
                    'காணொளி நேர்காணல் சரிபார்ப்பு (வெளிநாட்டவருக்கு அவசியம்)',
                    'Video Conference Identity Check (Required for Foreign Landowners)'
                  )
                : pickLang(
                    lang,
                    'වීඩියෝ පරීක්ෂණ වේලාව (අවශ්‍ය අවස්ථාවලදී පමණි - විකල්ප)',
                    'காணொளி சரிபார்ப்பு (தேவையானபோது மட்டும் - விருப்பம்)',
                    'Video Conference Preference (Only if requested by Officer - Optional)'
                  )}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={reqVideoPlatform}
                onChange={(e) => setReqVideoPlatform(e.target.value)}
                className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="Google Meet">Google Meet</option>
                <option value="Zoom">Zoom</option>
                <option value="WhatsApp Video">WhatsApp Video</option>
              </select>
              <input
                type="text"
                value={reqVideoDate}
                onChange={(e) => setReqVideoDate(e.target.value)}
                placeholder={pickLang(lang, 'කැමති දිනය හා වේලාව (SL Time)', 'விரும்பிய திகதி / நேரம்', 'Preferred Date & Time (SLST)')}
                className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
            </div>
          </div>

          {/* Supplemental Legal Proof (Lawyer Confirmation Letter etc.) */}
          <div className="space-y-2 rounded-xl border border-violet-200/80 bg-white/70 p-2.5 dark:border-violet-700/70 dark:bg-violet-950/50">
            <p className="text-[11px] font-semibold text-violet-950 dark:text-amber-200">
              {pickLang(
                lang,
                'අමතර නීතිමය සනාථ ලේඛන (නීතිඥ සහතික ලිපිය / දිවුරුම් ප්‍රකාශය - විකල්ප)',
                'கூடுதல் சட்ட ஆவணங்கள் (சட்டத்தரணி கடிதம் / சத்தியக்கடதாசி)',
                'Additional Legal Proof (Lawyer Confirmation Letter / Affidavit - Optional)'
              )}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={reqVerifyMethod}
                onChange={(e) => setReqVerifyMethod(e.target.value)}
                className="rounded-lg border border-violet-200 bg-white px-2 py-1.5 text-[11px] text-slate-900 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                {LEGAL_VERIFICATION_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {pickLang(lang, m.si, m.ta, m.en)}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={reqLawyerName}
                onChange={(e) => setReqLawyerName(e.target.value)}
                placeholder={pickLang(lang, 'නීතිඥ / සහතික නිලධාරි නම', 'சட்டத்தரணி பெயர்', 'Attorney / Certifier Name')}
                className="rounded-lg border border-violet-200 bg-white px-2 py-1.5 text-[11px] text-slate-900 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
              <input
                type="text"
                value={reqVerifyRef}
                onChange={(e) => setReqVerifyRef(e.target.value)}
                placeholder={pickLang(lang, 'ලිපි යොමු / ඔප්පු අංකය', 'குறிப்பு / உறுதி எண்', 'Letter Ref / Deed No.')}
                className="rounded-lg border border-violet-200 bg-white px-2 py-1.5 text-[11px] text-slate-900 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/50 dark:text-amber-200">
                <Upload className="h-3.5 w-3.5" />
                {reqDocUploading
                  ? pickLang(lang, 'උඩුගත වෙමින්...', 'பதிவேற்றுகிறது...', 'Uploading...')
                  : reqDocName || pickLang(lang, 'නීතිඥ ලිපිය / අමතර ලේඛනය', 'சட்ட ஆவணம் இணைக்கவும்', 'Attach Lawyer Letter / Extra Proof')}
                <input type="file" accept=".pdf,image/*" onChange={handleReqDocUpload} className="hidden" />
              </label>
              <input
                type="text"
                value={reqNote}
                onChange={(e) => setReqNote(e.target.value)}
                placeholder={pickLang(lang, 'ඔප්පු / ඉඩම් විස්තර සටහන', 'உறுதி விவரக் குறிப்பு', 'Deed / Parcel Inquiry Note')}
                className="flex-1 rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-[11px] text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
            </div>
          </div>

          <label className="flex items-start gap-2 rounded-xl border border-violet-200 bg-white/85 p-2.5 text-[11px] leading-snug text-violet-950 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-100">
            <input
              type="checkbox"
              checked={reqLegalAck}
              onChange={(e) => setReqLegalAck(e.target.checked)}
              className="mt-0.5 rounded border-violet-300"
            />
            <span>
              {pickLang(
                lang,
                'මෙම පද්ධතියේ ගිණුමක් සෑදූ පමණින්ම හෝ ලේඛන ඉදිරිපත් කළ පමණින්ම එම ඉඩමේ හිමිකම හෝ නීත්‍යානුකූල උරුමය සනාථ නොවන බවත්, 1950 අංක 9 ඉඩම් අත්පත් කර ගැනීමේ පනතේ 9 හා 10 වගන්ති යටතේ අවසන් හිමිකම් පරීක්ෂණය වෙනම සිදුවන බවත් මම පිළිගනිමි.',
                'இதன் மூலம் கணக்கு உருவாக்குவதால் காணி உரிமை அல்லது சட்டபூர்வ வாரிசுரிமை உறுதி செய்யப்படாது என்பதையும், 1950/9 சட்டத்தின் பிரிவு 9 & 10 இன் கீழ் இறுதி விசாரணை தனியாக நடைபெறும் என்பதையும் ஏற்கிறேன்.',
                'I acknowledge that creating a portal account or submitting documents does NOT legally confirm land ownership or lawful inheritance, and statutory title inquiry under Sections 9 & 10 of the Land Acquisition Act No. 9 of 1950 is conducted separately.'
              )}
            </span>
          </label>

          {error && (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-700/50 dark:bg-rose-950/60 dark:text-rose-200">
              {error}
            </p>
          )}
          {reqSuccess && (
            <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-200">
              {reqSuccess}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || reqDocUploading}
            className="w-full rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 px-4 py-2.5 text-sm font-semibold text-violet-950 shadow-md hover:opacity-95 disabled:opacity-50"
          >
            {loading
              ? pickLang(lang, 'යොමු කරමින්...', 'சமர்ப்பிக்கிறது...', 'Submitting...')
              : pickLang(lang, 'ලියාපදිංචි අයදුම්පත යොමු කරන්න', 'பதிவு விண்ணப்பத்தைச் சமர்ப்பி', 'Submit Registration Application')}
          </button>
        </form>
      )}
    </div>
  );
}

interface LoginPortalPageProps {
  lang: Language;
  onChangeLang: (l: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (token: string, user: AuthSessionUser) => void;
  onEnterPreview: () => void;
  gasUrlInput: string;
  onGasUrlInputChange: (val: string) => void;
  officeSettings?: OfficeSettings;
}

export function LoginPortalPage({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  onAuthenticated,
  onEnterPreview,
  gasUrlInput,
  onGasUrlInputChange,
  officeSettings = createDefaultMataraOfficeSettings(),
}: LoginPortalPageProps) {
  return (
    <div className="royal-ambient-bg relative flex min-h-screen flex-col justify-between overflow-x-hidden px-4 py-6 sm:px-8">
      <StateEmblemWatermark />
      {/* Top Trilingual + Theme Bar */}
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1 shadow-md ring-1 ring-amber-400/50">
            <img
              src="/assets/aistudio/images_7190501d.png"
              alt="ශ්‍රී ලංකා රාජ්‍ය ලාංඡනය"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="text-sm font-bold text-violet-950 dark:text-amber-100">
              {pickLang(
                lang,
                officeSettings.office_name_si,
                officeSettings.office_name_ta,
                officeSettings.office_name_en
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-violet-200/80 bg-white/75 p-1 backdrop-blur-md dark:border-amber-400/25 dark:bg-violet-950/70">
            {(['si', 'ta', 'en'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  lang === code
                    ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white'
                    : 'text-violet-800 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-violet-900/60'
                }`}
              >
                {code === 'si' ? 'සිංහල' : code === 'ta' ? 'தமிழ்' : 'English'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-violet-200/80 bg-white/75 text-violet-900 backdrop-blur-md transition-colors hover:bg-violet-100 dark:border-amber-400/25 dark:bg-violet-950/70 dark:text-amber-300 dark:hover:bg-violet-900"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Center 2-Column Glassmorphic Showcase + Login Card */}
      <div className="mx-auto my-8 grid w-full max-w-6xl grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left Royal Violet + Gold Feature Showcase */}
        <div className="royal-glass relative flex flex-col justify-between overflow-hidden rounded-3xl p-7 sm:p-9 lg:col-span-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gradient-to-br from-amber-400/25 to-violet-600/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-60 w-60 rounded-full bg-gradient-to-tr from-violet-600/25 to-fuchsia-500/15 blur-2xl" />

          <div className="relative z-10">
            <p className="text-xs font-bold tracking-wide text-amber-700 dark:text-amber-300">
              {pickLang(
                lang,
                '1950 අංක 9 දරන ඉඩම් අත්පත් කර ගැනීමේ පනත · ඩිජිටල් කළමනාකරණ පද්ධතිය',
                '1950 ஆம் ஆண்டின் 9 ஆம் இலக்க காணி சுவீகரிப்புச் சட்டம் · டிஜிட்டல் தளம்',
                'Land Acquisition Act No. 9 of 1950 · Official Digital Portal'
              )}
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-violet-950 text-balance sm:text-4xl dark:text-white">
              {pickLang(
                lang,
                `${officeSettings.brand_title_si || officeSettings.office_name_si} · වන්දි හා කළමනාකරණ පද්ධතිය`,
                `${officeSettings.brand_title_ta || officeSettings.office_name_ta} · நட்டஈடு முகாமைத்துவம்`,
                `${officeSettings.brand_title_en || officeSettings.office_name_en} & Compensation Portal`
              )}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-violet-900/80 dark:text-violet-200/90">
              {pickLang(
                lang,
                '2 වන වගන්තියේ සිට 38 වන වගන්තිය දක්වා සියලු නීතිමය අදියර, තක්සේරු, වන්දි, පොලී, GIS සිතියම් සහ පිඹුරු ලේඛන එකම ආරක්ෂිත පද්ධතියකින්.',
                'பிரிவு 2 முதல் பிரிவு 38 வரையிலான சட்ட நிலைகள், மதிப்பீடுகள், நட்டஈடு, வட்டி மற்றும் GIS வரைபடங்களை ஒரே பாதுகாப்பான தளத்தில் நிர்வகிக்கவும்.',
                'Manage every statutory stage from Section 2 to Section 38 handover, valuations, compensation, statutory interest, KML maps, and official records.'
              )}
            </p>
          </div>

          {/* 3 Colorful Role & Capability Cards */}
          <div className="relative z-10 mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-violet-300/60 bg-gradient-to-br from-violet-600/15 to-purple-500/10 p-4 dark:border-violet-500/30 dark:from-violet-700/30 dark:to-purple-900/30">
              <Building2 className="h-5 w-5 text-violet-700 dark:text-violet-300" />
              <p className="mt-2.5 text-xs font-bold text-violet-950 dark:text-white">
                {pickLang(lang, 'විෂය නිලධාරි (Subject Officer)', 'விடய அலுவலர்', 'Subject Officer')}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-violet-800/85 dark:text-violet-200">
                {pickLang(
                  lang,
                  'සියලු දත්ත ඇතුළත් කිරීම, සංස්කරණය, මැකීම සහ නිල වාර්තා මුද්‍රණය.',
                  'தரவு உள்ளீடு, திருத்தம், நீக்கம் மற்றும் அதிகாரபூர்வ அச்சிடல்.',
                  'Full data entry, editing, deletion, KML binding, and official printing.'
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-300/70 bg-gradient-to-br from-amber-500/15 to-yellow-500/10 p-4 dark:border-amber-400/30 dark:from-amber-600/20 dark:to-yellow-900/25">
              <Eye className="h-5 w-5 text-amber-700 dark:text-amber-300" />
              <p className="mt-2.5 text-xs font-bold text-violet-950 dark:text-white">
                {pickLang(
                  lang,
                  'ප්‍රාදේශීය ලේකම් · සහකාර ප්‍රා.ලේ. · ඉඩම් නිලධාරී (ජනපද නිලධාරී) · අංශ ප්‍රධානී',
                  'பிரதேச செயலாளர் · உதவிப் பி.செ · காணி அலுவலர் · பிரிவுத் தலைவர்',
                  'DS · Asst. DS · Land Officer (Colonization) · Section Head'
                )}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-violet-800/85 dark:text-violet-200">
                {pickLang(
                  lang,
                  'සියලු ව්‍යාපෘති, බිම් කොටස්, වන්දි, පොලී, ගෙවීම් සහ ප්‍රගතිය සම්පූර්ණයෙන් නිරීක්ෂණය කිරීම.',
                  'அனைத்துத் திட்டங்கள், காணிகள் மற்றும் கொடுப்பனவுகளை முழுமையாகப் பார்வையிடல்.',
                  'Complete read-only oversight across every project, parcel, compensation, interest, and report.'
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-300/70 bg-gradient-to-br from-emerald-500/15 to-teal-500/10 p-4 dark:border-emerald-400/30 dark:from-emerald-600/20 dark:to-teal-900/25">
              <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
              <p className="mt-2.5 text-xs font-bold text-violet-950 dark:text-white">
                {pickLang(lang, 'ඉඩම් හිමි / පරිපාලක', 'உரிமையாளர் / நிர்வாகி', 'Landowner & DS Admin')}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-violet-800/85 dark:text-violet-200">
                {pickLang(
                  lang,
                  'ප්‍රාදේශීය ලේකම් අනුමැතියෙන් තම ඉඩම් විස්තර හා වන්දි බැලීම.',
                  'பிரதேச செயலாளர் அனுமதியுடன் தமது காணித் தகவல்களைப் பார்த்தல்.',
                  'DS-approved NIC portal for landowners & role-governed user accounts.'
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Right Glassmorphic Login Form Card */}
        <div className="royal-glass-gold flex flex-col justify-center rounded-3xl p-6 sm:p-8 lg:col-span-5">
          <div className="mb-5 border-b border-violet-200/70 pb-4 dark:border-amber-400/20">
            <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
              {pickLang(lang, 'ආරක්ෂිත පිවිසුම', 'பாதுகாப்பான உள்நுழைவு', 'Authenticated Access')}
            </p>
            <h2 className="mt-1 text-xl font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'ඔබගේ ගිණුමට පිවිසෙන්න',
                'உங்கள் கணக்கில் உள்நுழையவும்',
                'Sign In to Your Account'
              )}
            </h2>
          </div>

          <LoginFormPanel
            lang={lang}
            onAuthenticated={onAuthenticated}
            onEnterPreview={onEnterPreview}
            gasUrlInput={gasUrlInput}
            onGasUrlInputChange={onGasUrlInputChange}
          />
        </div>
      </div>

      {/* Clean Footer */}
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 text-xs text-violet-800/75 dark:text-violet-300/75">
        <span>
          {pickLang(
            lang,
            `${officeSettings.office_name_si} · ඉඩම් අංශය`,
            `${officeSettings.office_name_ta} · காணிப் பிரிவு`,
            `${officeSettings.office_name_en} · Land Acquisition Division`
          )}
        </span>
        <span className="font-mono">Cloudflare Pages + Google Sheets Ready</span>
      </footer>
    </div>
  );
}

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  onAuthenticated: (token: string, user: AuthSessionUser) => void;
  gasUrlInput?: string;
  onGasUrlInputChange?: (val: string) => void;
}

export function AuthModal({
  isOpen,
  onClose,
  lang,
  onAuthenticated,
  gasUrlInput,
  onGasUrlInputChange,
}: AuthModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-violet-950/60 p-4 backdrop-blur-sm">
      <div className="royal-glass w-full max-w-lg rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-violet-200/70 pb-4 dark:border-amber-400/20">
          <div>
            <h2 className="text-lg font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'පද්ධතියට පිවිසීම / ඉඩම් හිමි ඉල්ලීම',
                'கணக்கு உள்நுழைவு / காணி உரிமையாளர் கோரிக்கை',
                'Portal Sign In & Landowner Access'
              )}
            </h2>
            <p className="mt-1 text-xs text-violet-700 dark:text-violet-300">
              {pickLang(
                lang,
                'ප්‍රාදේශීය ලේකම්, සහකාර ප්‍රාදේශීය ලේකම්, ඉඩම් නිලධාරී (ජනපද නිලධාරී), අංශ ප්‍රධානී, විෂය නිලධාරි හෝ ඉඩම් හිමියා',
                'பிரதேச செயலாளர், உதவிப் பிரதேச செயலாளர், காணி அலுவலர், பிரிவுத் தலைவர், விடய அலுவலர்',
                'Divisional Secretary, Asst. DS, Land Officer, Section Head, Subject Officer, or Landowner'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-violet-900"
          >
            {pickLang(lang, 'වසන්න', 'மூடு', 'Close')}
          </button>
        </div>

        <LoginFormPanel
          lang={lang}
          onAuthenticated={onAuthenticated}
          onSuccessClose={onClose}
          gasUrlInput={gasUrlInput}
          onGasUrlInputChange={onGasUrlInputChange}
        />
      </div>
    </div>
  );
}

interface UserManagementViewProps {
  lang: Language;
  token: string | null;
  currentUser: AuthSessionUser | null;
  parcels: LandParcel[];
  onOpenAuth: () => void;
  gasUrlInput?: string;
}

export function UserManagementView({
  lang,
  token,
  currentUser,
  parcels,
  onOpenAuth,
  gasUrlInput,
}: UserManagementViewProps) {
  const [users, setUsers] = useState<AuthSessionUser[]>([]);
  const [requests, setRequests] = useState<AccessRequestItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [role, setRole] = useState<AuthUserRole>('subject_officer');
  const [fullName, setFullName] = useState('');
  const [nicNumber, setNicNumber] = useState('');
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [dsApproved, setDsApproved] = useState(true);
  const [approvalRef, setApprovalRef] = useState('');
  const [selectedParcelIds, setSelectedParcelIds] = useState<string[]>([]);
  const [editingPhoneUserId, setEditingPhoneUserId] = useState<string | null>(null);
  const [editingPhoneVal, setEditingPhoneVal] = useState('');
  const [editingPasswordUserId, setEditingPasswordUserId] = useState<string | null>(null);
  const [editingPasswordVal, setEditingPasswordVal] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Legal Identity Verification states for Landowner Requests
  const [verifyingReqId, setVerifyingReqId] = useState<string | null>(null);
  const [verifyMethod, setVerifyMethod] = useState('Lawyer Confirmation Letter');
  const [verifyLawyerName, setVerifyLawyerName] = useState('');
  const [verifyRef, setVerifyRef] = useState('');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifyDocName, setVerifyDocName] = useState('');
  const [verifyDocUrl, setVerifyDocUrl] = useState('');
  const [verifyDocDataUrl, setVerifyDocDataUrl] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [proofPreviewTarget, setProofPreviewTarget] = useState<{ name: string; src: string; isPdf: boolean } | null>(null);

  // 4-Stage Registration & Approval Workflow states
  const [reqFilter, setReqFilter] = useState<'all' | 'local' | 'foreign' | 'pending' | 'activated'>('all');
  const [activeWorkflowReqId, setActiveWorkflowReqId] = useState<string | null>(null);
  const [auditOpenReqId, setAuditOpenReqId] = useState<string | null>(null);
  const [wfVideoStatus, setWfVideoStatus] = useState<VideoCheckStatus>('passed');
  const [wfVideoDate, setWfVideoDate] = useState('');
  const [wfVideoPlatform, setWfVideoPlatform] = useState('Google Meet');
  const [wfVideoNote, setWfVideoNote] = useState('');
  const [wfInitialReport, setWfInitialReport] = useState('');
  const [wfLandOfficerRec, setWfLandOfficerRec] = useState('');
  const [wfDsNote, setWfDsNote] = useState('');
  const [wfRejectNote, setWfRejectNote] = useState('');
  const [actPassword, setActPassword] = useState('');
  const [actPhoneNumber, setActPhoneNumber] = useState('');
  const [actApprovalRef, setActApprovalRef] = useState('');
  const [actParcelIds, setActParcelIds] = useState<string[]>([]);
  const [wfBusy, setWfBusy] = useState(false);

  const isRoleManager = Boolean(
    currentUser && (currentUser.role === 'super_admin' || currentUser.role === 'system_admin')
  );
  const canInspectDirectory = Boolean(
    currentUser && (isRoleManager || isSupervisoryRole(currentUser.role))
  );
  const canVerifyRequests = Boolean(
    currentUser && (canInspectDirectory || currentUser.role === 'subject_officer')
  );
  const canStage2InitialVerify = Boolean(
    currentUser && ['subject_officer', 'super_admin', 'system_admin'].includes(currentUser.role)
  );
  const canStage3Recommend = Boolean(
    currentUser && ['land_officer', 'section_head', 'super_admin', 'system_admin'].includes(currentUser.role)
  );
  const canStage4DsApprove = Boolean(
    currentUser && ['divisional_secretary', 'assistant_divisional_secretary', 'super_admin', 'system_admin'].includes(currentUser.role)
  );
  const canStage5Activate = Boolean(
    currentUser && ['divisional_secretary', 'super_admin', 'system_admin'].includes(currentUser.role)
  );

  const fetchAll = async () => {
    if (!token || !canVerifyRequests) return;
    setLoading(true);
    setError(null);
    try {
      const [uRes, rRes] = await Promise.all([
        canInspectDirectory
          ? fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null)
          : Promise.resolve(null),
        fetch('/api/access-requests', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
      ]);

      if (
        (uRes && uRes.headers.get('content-type')?.includes('application/json')) ||
        (rRes && rRes.headers.get('content-type')?.includes('application/json'))
      ) {
        if (uRes && uRes.headers.get('content-type')?.includes('application/json')) {
          const uData = (await uRes.json()) as { users?: AuthSessionUser[]; error?: string };
          if (uRes.ok) setUsers(uData.users || []);
        }
        if (rRes && rRes.headers.get('content-type')?.includes('application/json')) {
          const rData = (await rRes.json()) as { requests?: AccessRequestItem[]; error?: string };
          if (!rRes.ok) throw new Error(rData.error || 'Failed to load access requests');
          setRequests(rData.requests || []);
        }
      } else if (gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
        const [gUsersRes, gReqRes] = await Promise.all([
          canInspectDirectory
            ? fetch(gasUrlInput.trim(), {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action: 'listUsers', requesterRole: currentUser?.role }),
              })
            : Promise.resolve(null),
          fetch(gasUrlInput.trim(), {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'listAccessRequests' }),
          }),
        ]);
        if (gUsersRes) {
          const gu = (await gUsersRes.json()) as { users?: AuthSessionUser[]; error?: string };
          if (gUsersRes.ok) setUsers(gu.users || []);
        }
        const gr = (await gReqRes.json()) as { requests?: AccessRequestItem[] };
        setRequests(gr.requests || []);
      } else {
        throw new Error('Server unreachable and no Apps Script URL configured.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load user directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAll();
  }, [token, currentUser?.id]);

  if (!currentUser || !canVerifyRequests) {
    return (
      <div className="royal-glass rounded-2xl p-8 text-center">
        <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-violet-600 dark:text-amber-400" />
        <h3 className="text-base font-bold text-violet-950 dark:text-white">
          {pickLang(
            lang,
            'පරිශීලක ගිණුම් කළමනාකරණය (System Admin / Super Admin)',
            'பயனர் கணக்கு முகாமைத்துவம் (System Admin / Super Admin)',
            'Role-Based Account Management'
          )}
        </h3>
        <p className="mx-auto mt-2 max-w-lg text-sm text-violet-800/80 dark:text-violet-200">
          {pickLang(
            lang,
            'ප්‍රාදේශීය ලේකම්, සහකාර ප්‍රාදේශීය ලේකම්, ඉඩම් නිලධාරී (ජනපද නිලධාරී), අංශ ප්‍රධානී, විෂය නිලධාරී සහ ඉඩම් හිමියන්ගේ ගිණුම් කළමනාකරණය කිරීමට System Admin හෝ Super Admin ලෙස පිවිසෙන්න.',
            'பிரதேச செயலாளர், உதவிப் பிரதேச செயலாளர், காணி அலுவலர், பிரிவுத் தலைவர் மற்றும் விடய அலுவலர் கணக்குகளை உருவாக்க System Admin ஆக உள்நுழையவும்.',
            'Sign in as System Admin or Super Admin to create Divisional Secretary, Asst. DS, Land Officer, Section Head, Subject Officer, or Landowner accounts.'
          )}
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95"
        >
          <KeyRound className="h-4 w-4" />
          {pickLang(lang, 'පිවිසෙන්න', 'உள்நுழைக', 'Sign In')}
        </button>
      </div>
    );
  }

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setStatusMsg(null);
    try {
      const payload = {
        role,
        full_name: fullName,
        nic_number: nicNumber,
        phone_number: phoneNumber.trim(),
        username: role === 'super_admin' ? username : nicNumber || username,
        password,
        ds_approved: role === 'landowner' ? dsApproved : true,
        approval_ref: approvalRef,
        linked_parcel_ids: selectedParcelIds,
      };

      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }).catch(() => null);

      if (res && res.headers.get('content-type')?.includes('application/json')) {
        const data = (await res.json()) as { user?: AuthSessionUser; error?: string };
        if (!res.ok) throw new Error(data.error || 'Failed to create account');
        setStatusMsg(
          pickLang(
            lang,
            `${data.user?.full_name} (${data.user?.role}) සඳහා ගිණුම සාර්ථකව සාදන ලදී.`,
            `${data.user?.full_name} (${data.user?.role}) கணக்கு உருவாக்கப்பட்டது.`,
            `Account created for ${data.user?.full_name} (${data.user?.role}).`
          )
        );
      } else if (gasUrlInput?.trim()) {
        if (!isValidAppsScriptUrl(gasUrlInput)) {
          throw new Error('Invalid Apps Script Web App URL. It must start with https://script.google.com/macros/s/...');
        }
        const gRes = await fetch(gasUrlInput.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'createUser',
            creatorRole: currentUser.role,
            ...payload,
          }),
        });
        if (!gRes.ok) throw new Error('Apps Script user creation failed');
        setStatusMsg(
          pickLang(
            lang,
            `${fullName} සඳහා Google Sheet Users පත්‍රිකාවේ ගිණුම සාදන ලදී.`,
            `${fullName} கணக்கு Google Sheet இல் உருவாக்கப்பட்டது.`,
            `Account saved in Google Sheet Users tab for ${fullName}.`
          )
        );
      } else {
        throw new Error('Server unreachable and no Apps Script URL configured.');
      }

      setFullName('');
      setNicNumber('');
      setUsername('');
      setPhoneNumber('');
      setPassword('');
      setApprovalRef('');
      setSelectedParcelIds([]);
      await fetchAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Creation failed');
    }
  };

  const handleToggleActive = async (u: AuthSessionUser) => {
    if (!token) return;
    const res = await fetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ is_active: !u.is_active }),
    }).catch(() => null);

    if ((!res || !res.headers.get('content-type')?.includes('application/json')) && gasUrlInput?.trim()) {
      await fetch(gasUrlInput.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'toggleUser', userId: u.id, is_active: !u.is_active }),
      });
    }
    await fetchAll();
  };

  const handleSaveUserPhone = async (u: AuthSessionUser) => {
    if (!token) return;
    const cleanPhone = editingPhoneVal.trim();
    setError(null);
    const res = await fetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ phone_number: cleanPhone }),
    }).catch(() => null);

    if (res && res.headers.get('content-type')?.includes('application/json')) {
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        setError(d.error || 'Failed to update mobile number');
        return;
      }
    } else if (gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
      await fetch(gasUrlInput.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'updateUserPhone', userId: u.id, phone_number: cleanPhone }),
      });
    }
    setEditingPhoneUserId(null);
    setEditingPhoneVal('');
    await fetchAll();
  };

  const handleSaveUserPassword = async (u: AuthSessionUser) => {
    if (!token) return;
    if (editingPasswordVal.length < 6) {
      setError(
        pickLang(
          lang,
          'නව මුරපදය අවම වශයෙන් අකුරු 6ක් විය යුතුය.',
          'புதிய கடவுச்சொல் குறைந்தது 6 எழுத்துகள் இருக்க வேண்டும்.',
          'New password must be at least 6 characters.'
        )
      );
      return;
    }
    setError(null);
    setStatusMsg(null);
    setPasswordSaving(true);
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ new_password: editingPasswordVal }),
      }).catch(() => null);

      if (res && res.headers.get('content-type')?.includes('application/json')) {
        if (!res.ok) {
          const d = (await res.json()) as { error?: string };
          throw new Error(d.error || 'Failed to update password');
        }
      } else if (gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
        const gRes = await fetch(gasUrlInput.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'updateUserPassword',
            userId: u.id,
            new_password: editingPasswordVal,
            requesterRole: currentUser?.role,
          }),
        });
        const gData = (await gRes.json()) as { ok?: boolean; error?: string };
        if (!gRes.ok || gData.ok === false) {
          throw new Error(gData.error || 'Apps Script password update failed');
        }
      } else {
        throw new Error('Server unreachable and no Apps Script URL configured.');
      }

      setStatusMsg(
        pickLang(
          lang,
          `${u.full_name} ගේ මුරපදය සාර්ථකව වෙනස් කරන ලදී.`,
          `${u.full_name} கடவுச்சொல் வெற்றிகரமாக மாற்றப்பட்டது.`,
          `Password updated successfully for ${u.full_name}.`
        )
      );
      setEditingPasswordUserId(null);
      setEditingPasswordVal('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setPasswordSaving(false);
    }
  };

  const openVerifyForm = (reqItem: AccessRequestItem) => {
    setVerifyingReqId(reqItem.id);
    setVerifyMethod(reqItem.verification_method || 'Lawyer Confirmation Letter');
    setVerifyLawyerName(reqItem.lawyer_name || '');
    setVerifyRef(reqItem.verification_ref || '');
    setVerifyNote(reqItem.verification_note || '');
    setVerifyDocName(reqItem.verification_doc_name || '');
    setVerifyDocUrl(reqItem.verification_doc_url || '');
    setVerifyDocDataUrl(reqItem.verification_doc_data_url || '');
  };

  const handleOfficerVerifyDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setVerifyBusy(true);
    try {
      setVerifyDocName(file.name);
      if (file.size <= 1_400_000 && (file.type.startsWith('image/') || file.type === 'application/pdf')) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
        setVerifyDocDataUrl(dataUrl);
      }
      if (gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
        const uploaded = await uploadMediaViaAppsScript(
          gasUrlInput,
          'identity_verification',
          file.name,
          file.type || 'application/pdf',
          file
        );
        setVerifyDocUrl(uploaded.url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification document upload failed');
    } finally {
      setVerifyBusy(false);
      e.target.value = '';
    }
  };

  const handleConfirmLegalVerification = async (reqItem: AccessRequestItem) => {
    if (!token) return;
    setVerifyBusy(true);
    setError(null);
    try {
      const payload = {
        verification_method: verifyMethod,
        lawyer_name: verifyLawyerName,
        verification_ref: verifyRef,
        verification_note: verifyNote,
        verification_doc_name: verifyDocName,
        verification_doc_url: verifyDocUrl,
        verification_doc_data_url: verifyDocDataUrl,
        identity_verified: true,
      };
      const res = await fetch(`/api/access-requests/${reqItem.id}/verify`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }).catch(() => null);

      if ((!res || !res.headers.get('content-type')?.includes('application/json')) && gasUrlInput?.trim()) {
        await fetch(gasUrlInput.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'verifyAccessRequest',
            requestId: reqItem.id,
            verified_by: currentUser?.full_name || 'Officer',
            ...payload,
          }),
        });
      }
      setStatusMsg(
        pickLang(
          lang,
          `${reqItem.full_name} (${reqItem.nic_number}) ගේ අනන්‍යතාව නීත්‍යානුකූලව සනාථ කරන ලදී (${verifyMethod}).`,
          `${reqItem.full_name} (${reqItem.nic_number}) அடையாளம் சட்டபூர்வமாக உறுதிப்படுத்தப்பட்டது.`,
          `Identity legally verified for ${reqItem.full_name} (${verifyMethod}).`
        )
      );
      setVerifyingReqId(null);
      await fetchAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleApproveRequest = async (reqItem: AccessRequestItem, decision: 'approved' | 'rejected') => {
    if (!token) return;
    const res = await fetch(`/api/access-requests/${reqItem.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: decision }),
    }).catch(() => null);

    if ((!res || !res.headers.get('content-type')?.includes('application/json')) && gasUrlInput?.trim()) {
      await fetch(gasUrlInput.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'updateAccessRequest',
          requestId: reqItem.id,
          status: decision,
          reviewed_by: currentUser?.full_name || 'Admin',
        }),
      });
    }

    if (decision === 'approved') {
      const matchedParcel = parcels.find(
        (p) => p.parcel_number.toLowerCase() === reqItem.parcel_number.toLowerCase() || p.id === reqItem.parcel_number
      );
      setRole('landowner');
      setFullName(reqItem.full_name);
      setNicNumber(reqItem.nic_number);
      setDsApproved(true);
      setApprovalRef(
        reqItem.verification_ref
          ? `DS-APPROVED-${reqItem.id} (${reqItem.verification_ref})`
          : `DS-APPROVED-${reqItem.id}`
      );
      if (matchedParcel) setSelectedParcelIds([matchedParcel.id]);
      setStatusMsg(
        pickLang(
          lang,
          `ඉල්ලීම ${reqItem.id} අනුමත කෙරිණි. පහතින් මුරපදය ලබා දී ගිණුම සක්‍රිය කරන්න.`,
          `கோரிக்கை ${reqItem.id} அனுமதிக்கப்பட்டது. கீழே கடவுச்சொல் அமைத்து கணக்கை உருவாக்கவும்.`,
          `Request ${reqItem.id} approved. Set a password below to issue the Landowner account.`
        )
      );
    }
    await fetchAll();
  };

  const openWorkflowPanel = (r: AccessRequestItem) => {
    setActiveWorkflowReqId(r.id);
    setWfVideoStatus(r.video_check_status || (r.registration_type === 'foreign' ? 'passed' : 'not_required'));
    setWfVideoDate(r.video_check_date || '');
    setWfVideoPlatform(r.video_check_platform || 'Google Meet');
    setWfVideoNote(r.video_check_note || '');
    setWfInitialReport(r.initial_verification_report || '');
    setWfLandOfficerRec(r.land_officer_recommendation || '');
    setWfDsNote(r.ds_final_note || '');
    setWfRejectNote('');
    setActPassword('');
    setActPhoneNumber(r.contact_number || '');
    setActApprovalRef(
      r.verification_ref ? `DS-ADMIN-${r.id} (${r.verification_ref})` : `DS-ADMIN-${r.id}`
    );
    const matchedParcel = parcels.find(
      (p) => p.parcel_number.toLowerCase() === r.parcel_number.toLowerCase() || p.id === r.parcel_number
    );
    setActParcelIds(matchedParcel ? [matchedParcel.id] : []);
  };

  const handleWorkflowAction = async (
    reqItem: AccessRequestItem,
    stepAction: 'initial_verify' | 'recommend' | 'ds_approve' | 'activate' | 'reject'
  ) => {
    if (!token || !currentUser) return;
    setWfBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const payload: Record<string, unknown> = { step_action: stepAction };
      if (stepAction === 'initial_verify') {
        payload.video_check_status = wfVideoStatus;
        payload.video_check_date = wfVideoDate;
        payload.video_check_platform = wfVideoPlatform;
        payload.video_check_note = wfVideoNote;
        payload.initial_verification_report = wfInitialReport;
      } else if (stepAction === 'recommend') {
        payload.land_officer_recommendation = wfLandOfficerRec;
      } else if (stepAction === 'ds_approve') {
        payload.ds_final_note = wfDsNote;
      } else if (stepAction === 'activate') {
        payload.password = actPassword;
        payload.phone_number = actPhoneNumber.trim() || reqItem.contact_number || '';
        payload.approval_ref = actApprovalRef;
        payload.linked_parcel_ids = actParcelIds;
      } else if (stepAction === 'reject') {
        payload.note = wfRejectNote;
      }

      const res = await fetch(`/api/access-requests/${reqItem.id}/workflow`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }).catch(() => null);

      if (res && res.headers.get('content-type')?.includes('application/json')) {
        const data = (await res.json()) as { request?: AccessRequestItem; error?: string };
        if (!res.ok) throw new Error(data.error || 'Workflow update failed');
      } else if (gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
        const gRes = await fetch(gasUrlInput.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'workflowAccessRequest',
            requestId: reqItem.id,
            actor_name: currentUser.full_name,
            actor_role: currentUser.role,
            ...payload,
          }),
        });
        const gData = (await gRes.json()) as { ok?: boolean; error?: string };
        if (!gRes.ok || !gData.ok) throw new Error(gData.error || 'Apps Script workflow update failed');
      } else {
        throw new Error('Server unreachable and no Apps Script URL configured.');
      }

      // If activating and applicant has email + GAS URL, dispatch confirmation email via Apps Script as well
      if (stepAction === 'activate' && reqItem.email && gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
        try {
          await fetch(gasUrlInput.trim(), {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
              action: 'sendCitizenEmail',
              to: reqItem.email,
              subject: 'Matara DS Land Acquisition Portal - Landowner Account Activated',
              textBody: `Dear ${reqItem.full_name},\n\nYour Landowner account (Login ID: ${reqItem.nic_number || reqItem.passport_number}) has been approved and activated by the Matara Divisional Secretariat.\n\nImportant Legal Notice: Account creation is an administrative portal approval only and does NOT confirm legal ownership or lawful inheritance under Sections 9 & 10 of the Land Acquisition Act No. 9 of 1950.`,
            }),
          });
        } catch {
          // Non-blocking if MailApp email quota is unavailable
        }
      }

      setStatusMsg(
        stepAction === 'initial_verify'
          ? pickLang(lang, `අදියර 2: ${reqItem.full_name} ගේ මූලික පරීක්ෂාව සහ වාර්තාව සුරැකිණි.`, 'படி 2: ஆரம்ப சரிபார்ப்பு முடிந்தது.', `Stage 2 Initial Verification recorded for ${reqItem.full_name}.`)
          : stepAction === 'recommend'
          ? pickLang(lang, `අදියර 3: ඉඩම් නිලධාරී නිර්දේශය සුරැකිණි.`, 'படி 3: காணி அலுவலர் பரிந்துரை பதிவு செய்யப்பட்டது.', `Stage 3 Land Officer Recommendation submitted for ${reqItem.full_name}.`)
          : stepAction === 'ds_approve'
          ? pickLang(lang, `අදියර 4: ප්‍රාදේශීය ලේකම් පරිපාලන අනුමැතිය ලබා දෙන ලදී.`, 'படி 4: பிரதேச செயலாளர் இறுதி அனுமதி வழங்கப்பட்டது.', `Stage 4 Divisional Secretary Administrative Approval granted for ${reqItem.full_name}.`)
          : stepAction === 'activate'
          ? pickLang(lang, `අදියර 5: ${reqItem.full_name} ගේ ඉඩම් හිමි ගිණුම සක්‍රීය කර දැනුම්දීම සටහන් කෙරිණි.`, 'படி 5: கணக்கு செயற்படுத்தப்பட்டது.', `Stage 5 Landowner account activated & notification logged for ${reqItem.full_name}.`)
          : pickLang(lang, `ඉල්ලීම ${reqItem.id} ප්‍රතික්ෂේප කරන ලදී.`, 'கோரிக்கை நிராகரிக்கப்பட்டது.', `Application ${reqItem.id} rejected.`)
      );
      if (stepAction === 'activate' || stepAction === 'reject') {
        setActiveWorkflowReqId(null);
      }
      await fetchAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Workflow action failed');
    } finally {
      setWfBusy(false);
    }
  };

  const allowedRoleChoices: Array<{ value: AuthUserRole; label: string }> =
    currentUser.role === 'super_admin'
      ? [
          { value: 'subject_officer', label: roleDisplayLabel(lang, 'subject_officer') },
          { value: 'divisional_secretary', label: roleDisplayLabel(lang, 'divisional_secretary') },
          { value: 'assistant_divisional_secretary', label: roleDisplayLabel(lang, 'assistant_divisional_secretary') },
          { value: 'land_officer', label: roleDisplayLabel(lang, 'land_officer') },
          { value: 'section_head', label: roleDisplayLabel(lang, 'section_head') },
          { value: 'system_admin', label: roleDisplayLabel(lang, 'system_admin') },
          { value: 'landowner', label: roleDisplayLabel(lang, 'landowner') },
          { value: 'super_admin', label: roleDisplayLabel(lang, 'super_admin') },
        ]
      : [
          { value: 'subject_officer', label: roleDisplayLabel(lang, 'subject_officer') },
          { value: 'divisional_secretary', label: roleDisplayLabel(lang, 'divisional_secretary') },
          { value: 'assistant_divisional_secretary', label: roleDisplayLabel(lang, 'assistant_divisional_secretary') },
          { value: 'land_officer', label: roleDisplayLabel(lang, 'land_officer') },
          { value: 'section_head', label: roleDisplayLabel(lang, 'section_head') },
          { value: 'landowner', label: roleDisplayLabel(lang, 'landowner') },
          { value: 'system_admin', label: roleDisplayLabel(lang, 'system_admin') },
        ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create User Form (Admin Only) */}
        {isRoleManager && (
        <div className="royal-glass rounded-2xl p-5 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
            <UserPlus className="h-4 w-4 text-violet-700 dark:text-amber-400" />
            <h3 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(lang, 'නව පරිශීලක ගිණුමක් සාදන්න', 'புதிய பயனர் கணக்கை உருவாக்கவும்', 'Create User Account')}
            </h3>
          </div>

          <form onSubmit={handleCreateUser} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'තනතුර / භූමිකාව', 'பதவி / பங்கு', 'Account Role')}
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as AuthUserRole)}
                className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
              >
                {allowedRoleChoices.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'සම්පූර්ණ නම', 'முழுப் பெயர்', 'Full Name')}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={pickLang(lang, 'නිලධාරි / ඉඩම් හිමියාගේ නම', 'அலுவலர் / உரிமையாளர் பெயர்', 'Officer / Landowner Full Name')}
                className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
              />
            </div>

            {role === 'super_admin' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                  {pickLang(lang, 'Super Admin පරිශීලක නාමය', 'Super Admin பயனர்பெயர்', 'Super Admin Username')}
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                  {pickLang(lang, 'ජාතික හැඳුනුම්පත් අංකය (NIC)', 'தேசிய அடையாள அட்டை எண் (NIC)', 'NIC Number (Login ID)')}
                </label>
                <input
                  type="text"
                  required
                  value={nicNumber}
                  onChange={(e) => setNicNumber(e.target.value)}
                  placeholder="198817603305 / 881763305V"
                  className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(
                  lang,
                  'ජංගම දුරකථන අංකය (විකල්ප)',
                  'கைபேசி எண் (விருப்பம்)',
                  'Mobile Number (Optional)'
                )}
              </label>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="077XXXXXXX / +9477XXXXXXX"
                className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                {pickLang(lang, 'මුරපදය (අවම අකුරු 6)', 'கடவுச்சொல் (குறைந்தது 6)', 'Password (min 6 characters)')}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
              />
            </div>

            {role === 'landowner' && (
              <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50/70 p-3 dark:border-violet-700 dark:bg-violet-950/50">
                <label className="flex items-center gap-2 text-xs font-medium text-violet-950 dark:text-violet-100">
                  <input
                    type="checkbox"
                    checked={dsApproved}
                    onChange={(e) => setDsApproved(e.target.checked)}
                    className="rounded border-violet-300"
                  />
                  {pickLang(
                    lang,
                    'ප්‍රාදේශීය ලේකම් අනුමැතිය ලැබී ඇත',
                    'பிரதேச செயலாளர் அனுமதி உறுதிப்படுத்தப்பட்டது',
                    'Divisional Secretary Approval Verified'
                  )}
                </label>
                <input
                  type="text"
                  value={approvalRef}
                  onChange={(e) => setApprovalRef(e.target.value)}
                  placeholder={pickLang(lang, 'අනුමැති යොමු අංකය', 'அனுமதி குறிப்பு எண்', 'Approval Ref / Minute No.')}
                  className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <div>
                  <label className="mb-1 block text-xs font-medium text-violet-900 dark:text-violet-200">
                    {pickLang(lang, 'අදාළ බිම් කොටස්', 'தொடர்புடைய காணிகள்', 'Link Parcel(s)')}
                  </label>
                  <select
                    multiple
                    value={selectedParcelIds}
                    onChange={(e) =>
                      setSelectedParcelIds(Array.from(e.target.selectedOptions, (opt) => opt.value))
                    }
                    className="h-24 w-full rounded-lg border border-violet-200 bg-white p-1.5 text-xs text-slate-900 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  >
                    {parcels.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.parcel_number} · {p.GnDivision}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-200">
                {error}
              </p>
            )}
            {statusMsg && (
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                {statusMsg}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-violet-700 via-purple-700 to-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95"
            >
              {pickLang(lang, 'ගිණුම සාදන්න', 'கணக்கை உருவாக்கு', 'Create Account')}
            </button>
          </form>
        </div>
        )}

        {/* User Directory + Landowner Approval Queue */}
        <div className={`space-y-6 ${isRoleManager ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          {canInspectDirectory && (
          <div className="royal-glass rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-violet-700 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                  {pickLang(lang, 'ක්‍රියාකාරී පරිශීලක නාමාවලිය', 'செயலில் உள்ள பயனர் பட்டியல்', 'Active Accounts Directory')}
                </h3>
              </div>
              <span className="font-mono text-xs text-violet-700 tabular-nums dark:text-amber-300">
                {users.length} {pickLang(lang, 'ගිණුම්', 'கணக்குகள்', 'visible')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                    <th className="py-2 pr-3 font-semibold">{pickLang(lang, 'නම', 'பெயர்', 'Name')}</th>
                    <th className="py-2 pr-3 font-semibold">{pickLang(lang, 'NIC / Username', 'NIC / பயனர்', 'NIC / Username')}</th>
                    <th className="py-2 pr-3 font-semibold">{pickLang(lang, 'දුරකථන අංකය', 'தொலைபேசி', 'Contact Phone')}</th>
                    <th className="py-2 pr-3 font-semibold">{pickLang(lang, 'භූමිකාව', 'பங்கு', 'Role')}</th>
                    <th className="py-2 pr-3 font-semibold">{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</th>
                    {isRoleManager && <th className="py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියාව / මුරපදය', 'செயல் / கடவுச்சொல்', 'Action / Password')}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={isRoleManager ? 6 : 5} className="py-6 text-center text-violet-500">
                        {pickLang(lang, 'පූරණය වෙමින්...', 'ஏற்றுகிறது...', 'Loading directory...')}
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={isRoleManager ? 6 : 5} className="py-6 text-center text-violet-500">
                        {pickLang(lang, 'තවම ගිණුම් සාදා නැත.', 'இன்னும் கணக்குகள் இல்லை.', 'No accounts created yet.')}
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-violet-50/60 dark:hover:bg-violet-900/30">
                        <td className="py-2.5 pr-3 font-semibold text-violet-950 dark:text-white">{u.full_name}</td>
                        <td className="py-2.5 pr-3 font-mono text-violet-700 dark:text-violet-200">{u.nic_number || u.username}</td>
                        <td className="py-2.5 pr-3">
                          {editingPhoneUserId === u.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editingPhoneVal}
                                onChange={(e) => setEditingPhoneVal(e.target.value)}
                                placeholder="077XXXXXXX"
                                className="w-28 rounded-lg border border-violet-300 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSaveUserPhone(u)}
                                className="rounded bg-emerald-700 px-2 py-1 text-[10px] font-semibold text-white"
                              >
                                {pickLang(lang, 'සුරකින්න', 'சேமி', 'Save')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPhoneUserId(null);
                                  setEditingPhoneVal('');
                                }}
                                className="rounded border border-violet-300 px-1.5 py-1 text-[10px] text-violet-700 dark:text-violet-200"
                              >
                                ×
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              {u.phone_number ? (
                                <span className="font-mono text-violet-800 dark:text-emerald-300">{u.phone_number}</span>
                              ) : (
                                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                  {pickLang(lang, 'නොමැත', 'இல்லை', 'Not set')}
                                </span>
                              )}
                              {isRoleManager && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPhoneUserId(u.id);
                                    setEditingPhoneVal(u.phone_number || '');
                                  }}
                                  className="text-[10px] font-semibold text-violet-700 hover:underline dark:text-amber-300"
                                >
                                  {u.phone_number ? pickLang(lang, 'වෙනස්', 'மாற்று', 'Edit') : pickLang(lang, '+ එක් කරන්න', '+ சேர்', '+ Add')}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-violet-800 dark:text-amber-200">{roleDisplayLabel(lang, u.role)}</td>
                        <td className="py-2.5 pr-3">
                          <span className={u.is_active ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-rose-600 dark:text-rose-400'}>
                            {u.is_active
                              ? pickLang(lang, 'සක්‍රියයි', 'செயலில்', 'Active')
                              : pickLang(lang, 'අක්‍රියයි', 'நிறுத்தப்பட்டது', 'Disabled')}
                          </span>
                        </td>
                        {isRoleManager && (
                          <td className="py-2.5 text-right">
                            {editingPasswordUserId === u.id ? (
                              <div className="flex flex-wrap items-center justify-end gap-1">
                                <input
                                  type="password"
                                  minLength={6}
                                  value={editingPasswordVal}
                                  onChange={(e) => setEditingPasswordVal(e.target.value)}
                                  placeholder={pickLang(lang, 'නව මුරපදය (6+)', 'புதிய கடவுச்சொல் (6+)', 'New pass (6+)')}
                                  className="w-28 rounded-lg border border-violet-300 bg-white px-2 py-1 text-[11px] text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                                />
                                <button
                                  type="button"
                                  disabled={passwordSaving}
                                  onClick={() => void handleSaveUserPassword(u)}
                                  className="rounded bg-emerald-700 px-2 py-1 text-[10px] font-semibold text-white disabled:opacity-50"
                                >
                                  {pickLang(lang, 'සුරකින්න', 'சேமி', 'Save')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPasswordUserId(null);
                                    setEditingPasswordVal('');
                                  }}
                                  className="rounded border border-violet-300 px-1.5 py-1 text-[10px] text-violet-700 dark:text-violet-200"
                                >
                                  ×
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                {(u.role !== 'super_admin' || currentUser.role === 'super_admin') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPasswordUserId(u.id);
                                      setEditingPasswordVal('');
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-violet-300 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-800 hover:bg-violet-100 dark:border-amber-400/30 dark:bg-violet-900/50 dark:text-amber-200"
                                  >
                                    <KeyRound className="h-3 w-3" />
                                    {pickLang(lang, 'මුරපදය වෙනස්', 'கடவுச்சொல்', 'Change Password')}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleToggleActive(u)}
                                  className="text-xs font-semibold text-violet-700 hover:underline dark:text-amber-300"
                                >
                                  {u.is_active
                                    ? pickLang(lang, 'අක්‍රිය කරන්න', 'முடக்கு', 'Disable')
                                    : pickLang(lang, 'සක්‍රිය කරන්න', 'செயற்படுத்து', 'Enable')}
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}

          <div className="royal-glass rounded-2xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <div>
                  <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                    {pickLang(
                      lang,
                      'දේශීය හා විදේශීය ඉඩම් හිමි ලියාපදිංචි හා 4-අදියර අනුමැති පද්ධතිය',
                      'உள்ளூர் & வெளிநாட்டு காணி உரிமையாளர் பதிவு மற்றும் 4-நிலை அனுமதி',
                      'Local & Foreign Landowner Registration · 4-Stage Approval & Audit Log'
                    )}
                  </h3>
                  <p className="text-[11px] text-violet-700 dark:text-violet-300">
                    {pickLang(
                      lang,
                      'පියවර: ඉල්ලීම -> ඉඩම් අත්පත් නිලධාරී පරීක්ෂාව -> ඉඩම් නිලධාරී නිර්දේශය -> ප්‍රාදේශීය ලේකම් අනුමැතිය -> ගිණුම සක්‍රීය කිරීම',
                      'விண்ணப்பம் -> ஆரம்ப சரிபார்ப்பு -> காணி அலுவலர் பரிந்துரை -> பிரதேச செயலாளர் அனுமதி -> கணக்கு செயற்பாடு',
                      'Submitted -> Land Acquisition Officer Verification -> Land Officer Recommendation -> DS Approval -> Account Activated'
                    )}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs text-violet-700 tabular-nums dark:text-amber-300">
                {requests.length} {pickLang(lang, 'ඉල්ලීම්', 'கோரிக்கைகள்', 'total')}
              </span>
            </div>

            {/* Legal Notice + Approval Authority Matrix */}
            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="rounded-xl border border-amber-300/80 bg-amber-50/85 p-3 text-[11px] leading-relaxed text-amber-950 lg:col-span-6 dark:border-amber-400/30 dark:bg-amber-950/35 dark:text-amber-100">
                <p className="flex items-center gap-1.5 font-bold">
                  <Scale className="h-3.5 w-3.5 shrink-0" />
                  {pickLang(
                    lang,
                    'නීතිමය සටහන: 1950 අංක 9 ඉඩම් අත්පත් කර ගැනීමේ පනත (9 හා 10 වගන්ති)',
                    'சட்ட குறிப்பு: 1950/9 காணி சுவீகரிப்புச் சட்டம் (பிரிவுகள் 9 & 10)',
                    'Statutory Notice: Land Acquisition Act No. 9 of 1950 (Sec 9 & 10)'
                  )}
                </p>
                <p className="mt-1">
                  {pickLang(
                    lang,
                    'මෙම අනුමැතිය ගිණුම් ලියාපදිංචි කිරීමේ පරිපාලන අනුමැතියක් පමණි. මෙමඟින් ගිණුමක් සෑදූ පමණින්ම හෝ තානාපති කාර්යාල සහතික / OTP සනාථ කළ පමණින්ම එම ඉඩමේ හිමිකම හෝ නීත්‍යානුකූල උරුමය සනාථ නොවේ. නීතිමය හිමිකම් පරීක්ෂණය 9 සහ 10 වගන්ති යටතේ වෙනම පවත්වාගත යුතුය.',
                    'இந்த அனுமதி நிர்வாகக் கணக்குப் பதிவு மட்டுமே. இதனால் காணி உரிமை அல்லது வாரிசுரிமை உறுதி செய்யப்படாது. பிரிவு 9 & 10 உரிமை விசாரணை தனியாக நடத்தப்பட வேண்டும்.',
                    'This workflow grants administrative portal access ONLY. Account creation, Embassy attestation, or OTP check never establishes ownership or lawful inheritance; statutory title inquiry is maintained separately under Sections 9 & 10.'
                  )}
                </p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-violet-200/80 bg-white/75 p-2.5 lg:col-span-6 dark:border-violet-700/70 dark:bg-violet-950/50">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-amber-300">
                      <th className="py-1 pr-3 font-bold">{pickLang(lang, 'නිලධාරියා', 'அலுவலர்', 'Official Role')}</th>
                      <th className="py-1 font-bold">{pickLang(lang, 'බලය / අදියර', 'அதிகாரம் / நிலை', 'Authority / Workflow Stage')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-100 text-violet-950 dark:divide-violet-800/50 dark:text-violet-100">
                    <tr>
                      <td className="py-1.5 pr-3 font-semibold">{pickLang(lang, 'ඉඩම් අත්පත් කරගැනීමේ නිලධාරී', 'காணி சுவீகரிப்பு அலுவலர்', 'Land Acquisition Officer')}</td>
                      <td className="py-1.5">{pickLang(lang, 'පරීක්ෂා කිරීම (ලේඛන + වීඩියෝ පරීක්ෂණය)', 'ஆரம்ப சரிபார்ப்பு + காணொளி', 'Initial Verification & Video Check')}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-semibold">{pickLang(lang, 'ඉඩම් නිලධාරී (ජනපද නිලධාරී)', 'காணி அலுவலர் (குடியேற்றம்)', 'Land Officer (Colonization)')}</td>
                      <td className="py-1.5">{pickLang(lang, 'නිර්දේශ කිරීම (හිමිකම් තොරතුරු සමාලෝචනය)', 'பரிந்துரை செய்தல்', 'Title Record Review & Recommendation')}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-semibold">{pickLang(lang, 'ප්‍රාදේශීය ලේකම්', 'பிரதேச செயலாளர்', 'Divisional Secretary')}</td>
                      <td className="py-1.5">{pickLang(lang, 'අවසන් අනුමැතිය හා ගිණුම සක්‍රීය කිරීම', 'இறுதி அனுமதி & செயற்பாடு', 'Final Administrative Approval & Activation')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Segmented Filter Bar */}
            <div className="mb-4 flex flex-wrap items-center gap-1 rounded-xl border border-violet-200/80 bg-violet-100/60 p-1 dark:border-violet-700/60 dark:bg-violet-950/60">
              {(
                [
                  { id: 'all', si: 'සියල්ල', ta: 'அனைத்தும்', en: 'All' },
                  { id: 'local', si: 'දේශීය හිමියන්', ta: 'உள்ளூர்', en: 'Local' },
                  { id: 'foreign', si: 'විදේශගත හිමියන්', ta: 'வெளிநாட்டு', en: 'Foreign' },
                  { id: 'pending', si: 'ක්‍රියාමාර්ග අපේක්ෂිත', ta: 'நிலுவையில்', en: 'In Progress' },
                  { id: 'activated', si: 'සක්‍රීය කළ ගිණුම්', ta: 'செயற்படுத்தப்பட்டது', en: 'Activated' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReqFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    reqFilter === tab.id
                      ? 'bg-white text-violet-950 shadow-sm dark:bg-amber-500 dark:text-violet-950'
                      : 'text-violet-800 hover:text-violet-950 dark:text-violet-200'
                  }`}
                >
                  {pickLang(lang, tab.si, tab.ta, tab.en)}
                </button>
              ))}
            </div>

            {(() => {
              const filteredReqs = requests.filter((r) => {
                const rType = r.registration_type || 'local';
                const stage = r.workflow_stage || (r.status === 'approved' ? 'ds_approved' : r.status === 'rejected' ? 'rejected' : 'submitted');
                if (reqFilter === 'local') return rType === 'local';
                if (reqFilter === 'foreign') return rType === 'foreign';
                if (reqFilter === 'pending') return r.status === 'pending' || stage === 'ds_approved';
                if (reqFilter === 'activated') return stage === 'account_activated';
                return true;
              });

              if (filteredReqs.length === 0) {
                return (
                  <p className="py-6 text-center text-xs text-violet-600 dark:text-violet-300">
                    {pickLang(
                      lang,
                      'තෝරාගත් කාණ්ඩය යටතේ ඉල්ලීම් නොමැත.',
                      'தேர்ந்தெடுத்த பிரிவில் கோரிக்கைகள் இல்லை.',
                      'No landowner applications in this filter.'
                    )}
                  </p>
                );
              }

              return (
                <div className="divide-y divide-violet-200/70 dark:divide-violet-800/70">
                  {filteredReqs.map((r) => {
                    const rType = r.registration_type || 'local';
                    const stage: AccessWorkflowStage =
                      r.workflow_stage ||
                      (r.status === 'approved' ? 'ds_approved' : r.status === 'rejected' ? 'rejected' : 'submitted');
                    const isWorkflowOpen = activeWorkflowReqId === r.id;
                    const isAuditOpen = auditOpenReqId === r.id;
                    const isVerifyingThis = verifyingReqId === r.id;

                    const docEntries = [
                      { label: 'NIC Front', name: r.nic_front_name, src: r.nic_front_data_url || r.nic_front_url },
                      { label: 'NIC Back', name: r.nic_back_name, src: r.nic_back_data_url || r.nic_back_url },
                      { label: 'Passport', name: r.passport_doc_name, src: r.passport_doc_data_url || r.passport_doc_url },
                      { label: 'SL Embassy Cert', name: r.embassy_doc_name, src: r.embassy_doc_data_url || r.embassy_doc_url },
                      { label: 'Land Deed', name: r.deed_doc_name, src: r.deed_doc_data_url || r.deed_doc_url },
                      { label: 'Survey Plan', name: r.survey_plan_doc_name, src: r.survey_plan_doc_data_url || r.survey_plan_doc_url },
                      { label: r.verification_method || 'Legal Proof', name: r.verification_doc_name, src: r.verification_doc_data_url || r.verification_doc_url },
                    ].filter((d) => Boolean(d.src || d.name));

                    return (
                      <div key={r.id} className="space-y-3 py-4 text-xs">
                        {/* Top Metadata Header (Zero-Pill Clean Inline Text) */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-bold text-violet-950 dark:text-white">{r.full_name}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-violet-700 dark:text-amber-300">
                                {rType === 'foreign'
                                  ? pickLang(lang, 'විදේශගත ඉඩම් හිමියා', 'வெளிநாட்டு உரிமையாளர்', 'Foreign Registration')
                                  : pickLang(lang, 'දේශීය ඉඩම් හිමියා', 'உள்ளூர் உரிமையாளர்', 'Local Registration')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-violet-700 tabular-nums dark:text-violet-200">{r.id}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-violet-800/90 dark:text-violet-200">
                              {r.nic_number && <span>NIC: <strong className="font-mono">{r.nic_number}</strong></span>}
                              {r.passport_number && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Passport: <strong className="font-mono">{r.passport_number}</strong></span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>Parcel: <strong>{r.parcel_number}</strong></span>
                              <span aria-hidden="true">·</span>
                              <span>Tel: {r.contact_number || 'N/A'}</span>
                              {r.email && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{r.email}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className={r.otp_verified ? 'font-semibold text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>
                                {r.otp_verified
                                  ? pickLang(lang, `OTP තහවුරුයි (${r.otp_channel || 'Contact'})`, 'OTP உறுதி', `OTP Verified (${r.otp_channel || 'Contact'})`)
                                  : pickLang(lang, 'OTP අපේක්ෂිතයි', 'OTP இல்லை', 'No OTP Verified')}
                              </span>
                            </div>

                            {(r.residential_address || r.request_note) && (
                              <p className="text-[11px] text-violet-800/80 dark:text-violet-300">
                                {r.residential_address ? `${r.residential_address}` : ''}
                                {r.residential_address && r.request_note ? ' · ' : ''}
                                {r.request_note || ''}
                              </p>
                            )}
                          </div>

                          {/* Top Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAuditOpenReqId(isAuditOpen ? null : r.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-violet-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/40 dark:text-violet-100"
                            >
                              <History className="h-3.5 w-3.5" />
                              Audit ({r.audit_log?.length || 0})
                            </button>

                            {canVerifyRequests && stage !== 'rejected' && stage !== 'account_activated' && (
                              <button
                                type="button"
                                onClick={() => (isVerifyingThis ? setVerifyingReqId(null) : openVerifyForm(r))}
                                className="inline-flex items-center gap-1 rounded-lg border border-violet-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-900/50 dark:text-amber-200"
                              >
                                <FileCheck2 className="h-3.5 w-3.5" />
                                {pickLang(lang, 'නීතිඥ/ලේඛන සනාථය', 'சட்ட ஆவண சரிபார்ப்பு', 'Legal Proof')}
                              </button>
                            )}

                            {canVerifyRequests && stage !== 'rejected' && stage !== 'account_activated' && (
                              <button
                                type="button"
                                onClick={() => (isWorkflowOpen ? setActiveWorkflowReqId(null) : openWorkflowPanel(r))}
                                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {pickLang(lang, 'අනුමැති පියවර සකසන්න', 'அனுமதி படிநிலை', 'Process Approval Stage')}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Restricted Documents Vault Bar */}
                        <div className="flex flex-wrap items-center gap-2 border-y border-violet-100 py-2 text-[11px] dark:border-violet-800/50">
                          <span className="font-semibold text-violet-900 dark:text-amber-200">
                            {pickLang(lang, 'සීමිත බලයලත් ලේඛන:', 'அதிகாரபூர்வ ஆவணங்கள்:', 'Restricted Officer Docs:')}
                          </span>
                          {docEntries.length === 0 ? (
                            <span className="text-violet-500">{pickLang(lang, 'ලේඛන අමුණා නැත', 'ஆவணங்கள் இல்லை', 'No documents attached')}</span>
                          ) : (
                            docEntries.map((doc, idx) =>
                              doc.src ? (
                                <button
                                  key={`${doc.label}-${idx}`}
                                  type="button"
                                  onClick={() =>
                                    setProofPreviewTarget({
                                      name: `${doc.label} — ${doc.name || r.full_name}`,
                                      src: doc.src || '',
                                      isPdf:
                                        (doc.src || '').startsWith('data:application/pdf') ||
                                        (doc.name || '').toLowerCase().endsWith('.pdf'),
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-white px-2 py-0.5 font-medium text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/50 dark:text-amber-200"
                                >
                                  <FileText className="h-3 w-3" />
                                  {doc.label}
                                </button>
                              ) : (
                                <span key={`${doc.label}-${idx}`} className="text-violet-700 dark:text-violet-300">
                                  {doc.label}: {doc.name}
                                </span>
                              )
                            )
                          )}
                          {(rType === 'foreign' || r.video_check_date || (r.video_check_status && r.video_check_status !== 'not_required')) && (
                            <span className="ml-auto inline-flex items-center gap-1 font-medium text-violet-800 dark:text-amber-200">
                              <Video className="h-3.5 w-3.5" />
                              Video: {r.video_check_status || 'pending'}
                              {r.video_check_platform ? ` · ${r.video_check_platform}` : ''}
                              {r.video_check_date ? ` (${r.video_check_date})` : ''}
                            </span>
                          )}
                        </div>

                        {/* 5-Step Workflow Progress Bar */}
                        <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-5">
                          {[
                            {
                              done: true,
                              label: pickLang(lang, '1. ඉල්ලීම යොමු විය', '1. விண்ணப்பம்', '1. Submitted'),
                              sub: r.created_at ? new Date(r.created_at).toLocaleDateString() : '',
                            },
                            {
                              done: Boolean(r.initial_verified),
                              label: pickLang(lang, '2. මූලික පරීක්ෂාව', '2. ஆரம்ப சரிபார்ப்பு', '2. Initial Verification'),
                              sub: r.initial_verified_by || pickLang(lang, 'අත්පත් නිලධාරී', 'சுவீகரிப்பு அலுவலர்', 'Land Acq. Officer'),
                            },
                            {
                              done: Boolean(r.land_officer_recommended),
                              label: pickLang(lang, '3. ඉඩම් නිලධාරී නිර්දේශය', '3. காணி அலுவலர் பரிந்துரை', '3. Recommendation'),
                              sub: r.land_officer_name || pickLang(lang, 'ඉඩම් නිලධාරී', 'காணி அலுவலர்', 'Land Officer'),
                            },
                            {
                              done: Boolean(r.ds_final_approved),
                              label: pickLang(lang, '4. ප්‍රා.ලේ. අනුමැතිය', '4. பி.செ அனுமதி', '4. DS Final Approval'),
                              sub: r.ds_final_by || pickLang(lang, 'ප්‍රාදේශීය ලේකම්', 'பிரதேச செயலாளர்', 'Div. Secretary'),
                            },
                            {
                              done: stage === 'account_activated',
                              label: pickLang(lang, '5. ගිණුම සක්‍රීයයි', '5. கணக்கு செயலில்', '5. Account Activated'),
                              sub: r.activated_by || (stage === 'rejected' ? 'Rejected' : 'Pending Activation'),
                            },
                          ].map((st, idx) => (
                            <div
                              key={idx}
                              className={`rounded-lg border px-2.5 py-1.5 ${
                                stage === 'rejected' && idx === 4
                                  ? 'border-rose-300 bg-rose-50/80 text-rose-900 dark:border-rose-700/60 dark:bg-rose-950/40 dark:text-rose-200'
                                  : st.done
                                  ? 'border-emerald-300/80 bg-emerald-50/75 text-emerald-950 dark:border-emerald-700/60 dark:bg-emerald-950/35 dark:text-emerald-200'
                                  : 'border-violet-200/70 bg-white/50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300'
                              }`}
                            >
                              <div className="flex items-center gap-1 font-bold">
                                {stage === 'rejected' && idx === 4 ? (
                                  <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                                ) : st.done ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                                )}
                                <span className="truncate">{st.label}</span>
                              </div>
                              <p className="mt-0.5 truncate text-[10px] opacity-80">{st.sub}</p>
                            </div>
                          ))}
                        </div>

                        {/* Interactive Role-Scoped Stage Action Panel */}
                        {isWorkflowOpen && (
                          <div className="space-y-3 rounded-xl border border-violet-300/70 bg-white/85 p-3.5 dark:border-amber-400/30 dark:bg-violet-950/75">
                            {/* Stage 2: Land Acquisition Officer Initial Verification */}
                            <div className="space-y-2 border-b border-violet-100 pb-3 dark:border-violet-800">
                              <p className="font-bold text-violet-950 dark:text-amber-200">
                                {pickLang(
                                  lang,
                                  'අදියර 2: ඉඩම් අත්පත් කරගැනීමේ නිලධාරී පරීක්ෂාව (ලේඛන + වීඩියෝ සම්මුඛ පරීක්ෂණය)',
                                  'படி 2: காணி சுவீகரிப்பு அலுவலர் ஆரம்ப சரிபார்ப்பு & காணொளி ஆய்வு',
                                  'Stage 2: Land Acquisition Officer Initial Verification & Video Interview'
                                )}
                              </p>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                <select
                                  value={wfVideoStatus}
                                  onChange={(e) => setWfVideoStatus(e.target.value as VideoCheckStatus)}
                                  className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                                >
                                  <option value="passed">{pickLang(lang, 'වීඩියෝ පරීක්ෂාව: සමත් (Passed)', 'காணொளி: தேர்ச்சி', 'Video Check: Passed')}</option>
                                  <option value="scheduled">{pickLang(lang, 'වීඩියෝ පරීක්ෂාව: වේලාව වෙන් කළා', 'காணொளி: திட்டமிடப்பட்டது', 'Video Check: Scheduled')}</option>
                                  <option value="pending">{pickLang(lang, 'වීඩියෝ පරීක්ෂාව: අපේක්ෂිතයි', 'காணொளி: நிலுவையில்', 'Video Check: Pending')}</option>
                                  <option value="failed">{pickLang(lang, 'වීඩියෝ පරීක්ෂාව: අසමත් (Failed)', 'காணொளி: தோல்வி', 'Video Check: Failed')}</option>
                                  <option value="not_required">{pickLang(lang, 'දේශීය - වීඩියෝ අවශ්‍ය නොවේ', 'உள்ளூர் - தேவையில்லை', 'Local - Not Required')}</option>
                                </select>
                                <input
                                  type="text"
                                  value={wfVideoPlatform}
                                  onChange={(e) => setWfVideoPlatform(e.target.value)}
                                  placeholder="Meet / Zoom / WhatsApp"
                                  className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                                />
                                <input
                                  type="text"
                                  value={wfVideoDate}
                                  onChange={(e) => setWfVideoDate(e.target.value)}
                                  placeholder={pickLang(lang, 'සම්මුඛ දිනය / වේලාව', 'நேர்காணல் திகதி/நேரம்', 'Interview Date & Time')}
                                  className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                                />
                              </div>
                              <input
                                type="text"
                                value={wfVideoNote}
                                onChange={(e) => setWfVideoNote(e.target.value)}
                                placeholder={pickLang(lang, 'වීඩියෝ මුහුණ හා ගමන් බලපත්‍ර/NIC සැසඳීම් සටහන...', 'காணொளி & அடையாள ஒப்பீட்டுக் குறிப்பு...', 'Face match & live ID check notes...')}
                                className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                              />
                              <textarea
                                rows={2}
                                value={wfInitialReport}
                                onChange={(e) => setWfInitialReport(e.target.value)}
                                placeholder={pickLang(lang, 'ලේඛන, අනන්‍යතාව සහ ඉඩම් විස්තර පිළිබඳ මූලික පරීක්ෂණ වාර්තාව...', 'ஆவணங்கள் மற்றும் காணி விவரங்கள் குறித்த ஆரம்ப அறிக்கை...', 'Initial inspection report on NIC/Passport, Embassy attestation, Deed & Parcel details...')}
                                className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                              />
                              {canStage2InitialVerify && (
                                <button
                                  type="button"
                                  disabled={wfBusy}
                                  onClick={() => void handleWorkflowAction(r, 'initial_verify')}
                                  className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
                                >
                                  {pickLang(lang, 'අදියර 2 මූලික පරීක්ෂාව තහවුරු කරන්න', 'படி 2 ஆரம்ப சரிபார்ப்பை உறுதி செய்', 'Complete Stage 2 Initial Verification')}
                                </button>
                              )}
                            </div>

                            {/* Stage 3: Land Officer (Colonization Officer) Recommendation */}
                            <div className="space-y-2 border-b border-violet-100 pb-3 dark:border-violet-800">
                              <p className="font-bold text-violet-950 dark:text-amber-200">
                                {pickLang(
                                  lang,
                                  'අදියර 3: ඉඩම් නිලධාරී (ජනපද නිලධාරී) නිර්දේශය',
                                  'படி 3: காணி அலுவலர் (குடியேற்ற அலுவலர்) பரிந்துரை',
                                  'Stage 3: Land Officer (Colonization Officer) Recommendation'
                                )}
                              </p>
                              <textarea
                                rows={2}
                                value={wfLandOfficerRec}
                                onChange={(e) => setWfLandOfficerRec(e.target.value)}
                                placeholder={pickLang(lang, 'ඉඩමේ හිමිකම් ලේඛන හා වාර්තා පරීක්ෂා කර නිර්දේශය සටහන් කරන්න...', 'உரிமை ஆவணங்களைப் பரிசீலித்து பரிந்துரையைப் பதிவிடவும்...', 'Enter Land Officer review of ownership documents & formal recommendation...')}
                                className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                              />
                              {canStage3Recommend && (
                                <button
                                  type="button"
                                  disabled={wfBusy || !r.initial_verified}
                                  onClick={() => void handleWorkflowAction(r, 'recommend')}
                                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                                >
                                  {pickLang(lang, 'අදියර 3 නිර්දේශය යොමු කරන්න', 'படி 3 பரிந்துரையைச் சமர்ப்பி', 'Submit Stage 3 Recommendation')}
                                </button>
                              )}
                            </div>

                            {/* Stage 4 & Stage 5: Divisional Secretary Final Approval + Account Activation */}
                            <div className="space-y-2 border-b border-violet-100 pb-3 dark:border-violet-800">
                              <p className="font-bold text-violet-950 dark:text-amber-200">
                                {pickLang(
                                  lang,
                                  'අදියර 4 & 5: ප්‍රාදේශීය ලේකම් අවසන් අනුමැතිය සහ ගිණුම සක්‍රීය කිරීම',
                                  'படி 4 & 5: பிரதேச செயலாளர் இறுதி அனுமதி மற்றும் கணக்கு செயற்பாடு',
                                  'Stage 4 & 5: Divisional Secretary Final Approval & Account Activation'
                                )}
                              </p>
                              <textarea
                                rows={2}
                                value={wfDsNote}
                                onChange={(e) => setWfDsNote(e.target.value)}
                                placeholder={pickLang(lang, 'ප්‍රාදේශීය ලේකම් පරිපාලන අනුමැති සටහන (9/10 වගන්ති හිමිකම් පරීක්ෂණය වෙනම සිදුවන බවට)...', 'பிரதேச செயலாளர் அனுமதி குறிப்பு...', 'Divisional Secretary final administrative approval minute...')}
                                className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                              />
                              {canStage4DsApprove && !r.ds_final_approved && (
                                <button
                                  type="button"
                                  disabled={wfBusy || !r.land_officer_recommended}
                                  onClick={() => void handleWorkflowAction(r, 'ds_approve')}
                                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                                >
                                  {pickLang(lang, 'අදියර 4 ප්‍රා.ලේ. අවසන් අනුමැතිය ලබාදෙන්න', 'படி 4 இறுதி அனுமதி வழங்கு', 'Grant Stage 4 DS Final Approval')}
                                </button>
                              )}

                              {r.ds_final_approved && canStage5Activate && (
                                <div className="mt-2 space-y-2 rounded-lg border border-emerald-300/70 bg-emerald-50/70 p-2.5 dark:border-emerald-700/60 dark:bg-emerald-950/35">
                                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                                    {pickLang(
                                      lang,
                                      'ගිණුම සක්‍රීය කර ඉඩම් හිමියාට දැනුම්දීම යවන්න',
                                      'கணக்கைச் செயற்படுத்தி அறிவிப்பு அனுப்புக',
                                      'Activate Landowner Account & Dispatch Notice'
                                    )}
                                  </p>
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                    <input
                                      type="text"
                                      value={actApprovalRef}
                                      onChange={(e) => setActApprovalRef(e.target.value)}
                                      placeholder={pickLang(lang, 'අනුමැති යොමු අංකය', 'அனுமதி குறிப்பு', 'DS Approval Ref')}
                                      className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-emerald-700 dark:bg-violet-950 dark:text-white"
                                    />
                                    <input
                                      type="text"
                                      value={actPhoneNumber}
                                      onChange={(e) => setActPhoneNumber(e.target.value)}
                                      placeholder={pickLang(lang, 'දුරකථන අංකය (විකල්ප)', 'தொலைபேசி எண்', 'Contact Phone (Optional)')}
                                      className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-emerald-700 dark:bg-violet-950 dark:text-white"
                                    />
                                    <input
                                      type="password"
                                      minLength={6}
                                      value={actPassword}
                                      onChange={(e) => setActPassword(e.target.value)}
                                      placeholder={pickLang(lang, 'ආරම්භක මුරපදය (අකුරු 6+)', 'ஆரம்ப கடவுச்சொல் (6+)', 'Initial Password (min 6 chars)')}
                                      className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-emerald-700 dark:bg-violet-950 dark:text-white"
                                    />
                                  </div>
                                  <select
                                    multiple
                                    value={actParcelIds}
                                    onChange={(e) =>
                                      setActParcelIds(Array.from(e.target.selectedOptions, (opt) => opt.value))
                                    }
                                    className="h-20 w-full rounded-lg border border-emerald-300 bg-white p-1.5 text-xs text-slate-900 dark:border-emerald-700 dark:bg-violet-950 dark:text-white"
                                  >
                                    {parcels.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {p.parcel_number} · {p.GnDivision}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={wfBusy || actPassword.length < 6}
                                    onClick={() => void handleWorkflowAction(r, 'activate')}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                                  >
                                    <Mail className="h-3.5 w-3.5" />
                                    {pickLang(lang, 'ගිණුම සක්‍රීය කර දැනුම්දීම යවන්න', 'கணக்கைச் செயற்படுத்து & அறிவி', 'Activate Account & Send Notice')}
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Reject Action */}
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={wfRejectNote}
                                onChange={(e) => setWfRejectNote(e.target.value)}
                                placeholder={pickLang(lang, 'ප්‍රතික්ෂේප කිරීමේ හේතුව (අවශ්‍ය නම්)...', 'நிராகரிப்புக் காரணம்...', 'Rejection reason (if rejecting)...')}
                                className="flex-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-rose-800 dark:bg-violet-950 dark:text-white"
                              />
                              <button
                                type="button"
                                disabled={wfBusy}
                                onClick={() => void handleWorkflowAction(r, 'reject')}
                                className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200"
                              >
                                {pickLang(lang, 'ඉල්ලීම ප්‍රතික්ෂේප කරන්න', 'விண்ணப்பத்தை நிராகரி', 'Reject Application')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveWorkflowReqId(null)}
                                className="rounded-lg border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
                              >
                                {pickLang(lang, 'වසන්න', 'மூடு', 'Close')}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Supplemental Legal Verification Form (existing Lawyer Letter / Deed helper) */}
                        {isVerifyingThis && (
                          <div className="space-y-2.5 rounded-xl border border-violet-200 bg-white/80 p-3 dark:border-violet-700 dark:bg-violet-950/70">
                            <p className="font-bold text-violet-950 dark:text-amber-200">
                              {pickLang(
                                lang,
                                'නිලධාරි නීතිමය අනන්‍යතා සනාථ කිරීම (නීතිඥ ලිපිය / ඔප්පු / දිවුරුම් ප්‍රකාශය)',
                                'அலுவலர் சட்டபூர்வ அடையாள உறுதிப்படுத்தல்',
                                'Officer Legal Identity Verification (Lawyer Confirmation / Deed / Affidavit)'
                              )}
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <select
                                value={verifyMethod}
                                onChange={(e) => setVerifyMethod(e.target.value)}
                                className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                              >
                                {LEGAL_VERIFICATION_METHODS.map((m) => (
                                  <option key={m.value} value={m.value}>
                                    {pickLang(lang, m.si, m.ta, m.en)}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={verifyLawyerName}
                                onChange={(e) => setVerifyLawyerName(e.target.value)}
                                placeholder={pickLang(lang, 'නීතිඥ / සහතික කරන නිලධාරි නම', 'சட்டத்தரணி பெயர்', 'Attorney / Certifier Name')}
                                className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                              />
                              <input
                                type="text"
                                value={verifyRef}
                                onChange={(e) => setVerifyRef(e.target.value)}
                                placeholder={pickLang(lang, 'ලිපි / ඔප්පු / ලියාපදිංචි අංකය', 'குறிப்பு / பதிவு எண்', 'Letter Ref / Bar / Deed No.')}
                                className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                              />
                            </div>
                            <input
                              type="text"
                              value={verifyNote}
                              onChange={(e) => setVerifyNote(e.target.value)}
                              placeholder={pickLang(lang, 'නීතිමය සනාථ කිරීමේ නිලධාරි සටහන...', 'சரிபார்ப்பு குறிப்பு...', 'Verification findings & confirmation note...')}
                              className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-900/50 dark:text-amber-200">
                                <Upload className="h-3.5 w-3.5" />
                                {verifyDocName || pickLang(lang, 'නීතිඥ ලිපිය / ලේඛනය උඩුගත කරන්න', 'ஆவணம் பதிவேற்றுக', 'Attach Scanned Lawyer Letter')}
                                <input type="file" accept=".pdf,image/*" onChange={handleOfficerVerifyDocUpload} className="hidden" />
                              </label>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setVerifyingReqId(null)}
                                  className="rounded-lg border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
                                >
                                  {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
                                </button>
                                <button
                                  type="button"
                                  disabled={verifyBusy}
                                  onClick={() => void handleConfirmLegalVerification(r)}
                                  className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
                                >
                                  {pickLang(lang, 'නීත්‍යානුකූලව සනාථ කරන්න', 'உறுதிப்படுத்துக', 'Confirm Legal Verification')}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Audit Log Table per Application */}
                        {isAuditOpen && (
                          <div className="overflow-x-auto rounded-xl border border-violet-200/80 bg-white/80 p-3 dark:border-violet-700 dark:bg-violet-950/60">
                            <p className="mb-2 font-bold text-violet-950 dark:text-amber-200">
                              {pickLang(lang, 'නිලධාරී අනුමැති Audit Log සටහන', 'அலுவலர் அனுமதி Audit Log', 'Workflow Audit Trail Log')}
                            </p>
                            {!r.audit_log || r.audit_log.length === 0 ? (
                              <p className="text-[11px] text-violet-600 dark:text-violet-300">No audit entries yet.</p>
                            ) : (
                              <table className="w-full text-left text-[11px]">
                                <thead>
                                  <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-amber-300">
                                    <th className="py-1 pr-3">{pickLang(lang, 'දිනය / වේලාව', 'திகதி / நேரம்', 'Date & Time')}</th>
                                    <th className="py-1 pr-3">{pickLang(lang, 'නිලධාරියා සහ තනතුර', 'அலுவலர் & பதவி', 'Actor & Designation')}</th>
                                    <th className="py-1 pr-3">{pickLang(lang, 'ක්‍රියාව', 'செயல்', 'Action')}</th>
                                    <th className="py-1">{pickLang(lang, 'සටහන', 'குறிப்பு', 'Note')}</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-violet-100 dark:divide-violet-800/50">
                                  {r.audit_log.map((entry) => (
                                    <tr key={entry.id}>
                                      <td className="py-1.5 pr-3 font-mono text-[10px] tabular-nums text-violet-700 dark:text-violet-300">
                                        {new Date(entry.timestamp).toLocaleString()}
                                      </td>
                                      <td className="py-1.5 pr-3 font-medium text-violet-950 dark:text-white">
                                        {entry.actor_name} · <span className="opacity-75">{entry.actor_role}</span>
                                      </td>
                                      <td className="py-1.5 pr-3 font-semibold text-violet-900 dark:text-amber-200">{entry.action}</td>
                                      <td className="py-1.5 text-violet-800 dark:text-violet-200">{entry.note || '-'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Inline Legal Proof Preview Modal */}
      {proofPreviewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-violet-950/75 p-4 backdrop-blur-sm"
          onClick={() => setProofPreviewTarget(null)}
        >
          <div
            className="royal-glass flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <h4 className="truncate text-sm font-bold text-violet-950 dark:text-white">{proofPreviewTarget.name}</h4>
              <div className="flex items-center gap-2">
                {safeMediaHref(proofPreviewTarget.src) && proofPreviewTarget.src.startsWith('http') && (
                  <a
                    href={safeMediaHref(proofPreviewTarget.src)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Google Drive
                  </a>
                )}
                {safeMediaHref(proofPreviewTarget.src) && (
                  <a
                    href={safeMediaHref(proofPreviewTarget.src)}
                    download={proofPreviewTarget.name}
                    className="inline-flex items-center gap-1 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 dark:border-violet-700 dark:text-amber-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {pickLang(lang, 'බාගන්න', 'பதிவிறக்கு', 'Download')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setProofPreviewTarget(null)}
                  className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
                >
                  {pickLang(lang, 'වසන්න', 'மூடு', 'Close')}
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto rounded-xl bg-slate-100 p-2 dark:bg-violet-950">
              {proofPreviewTarget.isPdf ? (
                <iframe
                  title={proofPreviewTarget.name}
                  src={safeMediaHref(proofPreviewTarget.src)}
                  className="h-[68vh] w-full rounded-lg border-0 bg-white"
                />
              ) : (
                <img
                  src={safeMediaHref(proofPreviewTarget.src)}
                  alt={proofPreviewTarget.name}
                  className="mx-auto max-h-[68vh] rounded-lg object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
