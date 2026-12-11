import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Landmark,
  Lock,
  Moon,
  Settings2,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import { isValidAppsScriptUrl } from '../services/googleWorkspace';
import type { LandParcel, Language, ThemeMode } from '../types/landAcquisition';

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

export interface AuthSessionUser {
  id: string;
  username: string;
  nic_number: string;
  full_name: string;
  role: AuthUserRole;
  is_active: boolean;
  ds_approved: boolean;
  approval_ref?: string;
  linked_parcel_ids?: string[];
  created_at?: string;
}

export interface AccessRequestItem {
  id: string;
  nic_number: string;
  full_name: string;
  parcel_number: string;
  contact_number: string;
  request_note: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: string;
  created_at: string;
}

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
  const [superPassword, setSuperPassword] = useState('');
  const [sysNic, setSysNic] = useState('');
  const [sysName, setSysName] = useState('Matara DS System Admin');
  const [sysPassword, setSysPassword] = useState('');

  // Landowner public access request fields
  const [reqNic, setReqNic] = useState('');
  const [reqName, setReqName] = useState('');
  const [reqParcel, setReqParcel] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [reqSuccess, setReqSuccess] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAdminServer, setShowAdminServer] = useState(false);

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
          systemAdminNic: sysNic,
          systemAdminName: sysName,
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
        const data = (await res.json()) as { token?: string; user?: AuthSessionUser; error?: string };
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
          full_name: gasData.full_name || identifier,
          role: gasData.role,
          is_active: true,
          ds_approved: true,
          linked_parcel_ids: Array.isArray(gasData.linked_parcel_ids) ? gasData.linked_parcel_ids : [],
        });
        onSuccessClose?.();
        return;
      }

      setShowAdminServer(true);
      throw new Error(
        pickLang(
          lang,
          'සේවාදායක සම්බන්ධතාව තවම සකසා නැත. පහත "පරිපාලක සේවාදායක සැකසුම" තුළ Apps Script URL එක් වරක් ඇතුළත් කරන්න.',
          'சேவையக URL இன்னும் அமைக்கப்படவில்லை. கீழே உள்ள நிர்வாக அமைப்பில் Apps Script URL ஐ உள்ளிடவும்.',
          'Server URL is not configured yet. Expand "Admin Server Connection" below once to link your Apps Script Web App URL.'
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLandownerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setReqSuccess(null);
    setLoading(true);
    try {
      const reqPayload = {
        nic_number: reqNic,
        full_name: reqName,
        parcel_number: reqParcel,
        contact_number: reqPhone,
        request_note: reqNote,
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
          `ඔබගේ ඉල්ලීම (${requestId}) සාර්ථකව යොමු කරන ලදී. ප්‍රාදේශීය ලේකම් අනුමැතියෙන් පසු ගිණුම සක්‍රිය වේ.`,
          `உங்கள் கோரிக்கை (${requestId}) சமர்ப்பிக்கப்பட்டது. பிரதேச செயலாளர் அனுமதியின் பின் கணக்கு செயற்படுத்தப்படும்.`,
          `Request (${requestId}) submitted for Divisional Secretary approval. Your NIC account activates once approved.`
        )
      );
      setReqNic('');
      setReqName('');
      setReqParcel('');
      setReqPhone('');
      setReqNote('');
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

        <div className="border-t border-violet-200/70 pt-3 dark:border-violet-700/60">
          <p className="mb-2 text-xs font-semibold text-violet-900 dark:text-amber-300">
            {pickLang(lang, 'ආරම්භක System Admin (විකල්ප)', 'ஆரம்ப முறைமை நிர்வாகி (விருப்பம்)', 'Initial System Admin (Optional)')}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
              : pickLang(lang, 'ආරක්ෂිතව පිවිසෙන්න', 'பாதுகாப்பாக உள்நுழைக', 'Sign In to Workspace')}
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

          {onGasUrlInputChange && (
            <div className="border-t border-violet-200/60 pt-2.5 dark:border-amber-400/15">
              <button
                type="button"
                onClick={() => setShowAdminServer((v) => !v)}
                className="flex w-full items-center justify-between text-[11px] font-medium text-violet-700 hover:text-violet-950 dark:text-violet-300 dark:hover:text-amber-200"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Settings2 className="h-3.5 w-3.5" />
                  {pickLang(
                    lang,
                    'පරිපාලක සේවාදායක සැකසුම (Admin Server Setup)',
                    'நிர்வாக சேவையக அமைப்பு',
                    'Admin Server Connection'
                  )}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                  {isValidAppsScriptUrl(gasUrlInput || '')
                    ? pickLang(lang, 'සම්බන්ධිතයි', 'இணைக்கப்பட்டது', 'Linked')
                    : pickLang(lang, 'සකසන්න', 'அமை', 'Configure')}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAdminServer ? 'rotate-180' : ''}`} />
                </span>
              </button>

              {showAdminServer && (
                <div className="mt-2.5 space-y-1.5 rounded-xl border border-violet-200/80 bg-white/70 p-3 dark:border-violet-800 dark:bg-violet-950/60">
                  <label className="block text-[11px] font-semibold text-violet-800 dark:text-amber-300">
                    {pickLang(
                      lang,
                      'Google Apps Script Web App URL (එක් වරක් සැකසූ විට බ්‍රවුසරයේ සුරැකේ)',
                      'Google Apps Script Web App URL (ஒருமுறை மட்டும் அமைக்கவும்)',
                      'Apps Script Web App URL (saved once in browser)'
                    )}
                  </label>
                  <input
                    type="url"
                    value={gasUrlInput || ''}
                    onChange={(e) => onGasUrlInputChange(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>
              )}
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={handleLandownerRequest} className="space-y-3">
          <p className="text-xs text-violet-800 dark:text-violet-200">
            {pickLang(
              lang,
              'ඔබගේ ඉඩමට අදාළ අත්පත් කර ගැනීමේ තොරතුරු බැලීමට ප්‍රාදේශීය ලේකම් අනුමැතිය සඳහා ඉල්ලීමක් යොමු කරන්න.',
              'உங்கள் காணி சுவீகரிப்பு விவரங்களைப் பார்க்க பிரதேச செயலாளர் அனுமதிக்கு விண்ணப்பிக்கவும்.',
              'Submit your NIC and Parcel Reference to request a Landowner account upon Divisional Secretary approval.'
            )}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={reqNic}
              onChange={(e) => setReqNic(e.target.value)}
              placeholder={pickLang(lang, 'NIC අංකය', 'NIC எண்', 'NIC Number')}
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
            <input
              type="text"
              required
              value={reqName}
              onChange={(e) => setReqName(e.target.value)}
              placeholder={pickLang(lang, 'සම්පූර්ණ නම', 'முழுப் பெயர்', 'Full Name')}
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={reqParcel}
              onChange={(e) => setReqParcel(e.target.value)}
              placeholder={pickLang(lang, 'බිම් කොටස් අංකය', 'காணித் துண்டு எண்', 'Parcel / Lot No')}
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
            <input
              type="text"
              value={reqPhone}
              onChange={(e) => setReqPhone(e.target.value)}
              placeholder={pickLang(lang, 'දුරකථන අංකය', 'தொலைபேசி எண்', 'Contact Phone')}
              className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>
          <textarea
            rows={2}
            value={reqNote}
            onChange={(e) => setReqNote(e.target.value)}
            placeholder={pickLang(lang, 'ඔප්පු / විමසීම් විස්තර', 'உறுதி / விசாரணை விவரம்', 'Deed / Inquiry details for DS review')}
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          />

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
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 px-4 py-2.5 text-sm font-semibold text-violet-950 shadow-md hover:opacity-95 disabled:opacity-50"
          >
            {loading
              ? pickLang(lang, 'යොමු කරමින්...', 'சமர்ப்பிக்கிறது...', 'Submitting...')
              : pickLang(lang, 'අනුමැතිය සඳහා යොමු කරන්න', 'அனுமதிக்குச் சமர்ப்பிக்கவும்', 'Submit Access Request')}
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
}: LoginPortalPageProps) {
  return (
    <div className="royal-ambient-bg relative flex min-h-screen flex-col justify-between overflow-x-hidden px-4 py-6 sm:px-8">
      {/* Top Trilingual + Theme Bar */}
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-700 via-purple-700 to-amber-500 text-white shadow-md">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-violet-950 dark:text-amber-100">
              {pickLang(
                lang,
                'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය',
                'மாத்தறை பிரதேச செயலகம்',
                'Matara Divisional Secretariat'
              )}
            </p>
            <p className="text-[11px] text-violet-700/80 dark:text-violet-300">
              landacquisition.lk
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
                'මාතර ඉඩම් අත්පත් කර ගැනීම් හා වන්දි කළමනාකරණ පද්ධතිය',
                'மாத்தறை காணி சுவீகரிப்பு மற்றும் நட்டஈடு முகாமைத்துவம்',
                'Matara Land Acquisition & Compensation Portal'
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
            'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · ඉඩම් අංශය',
            'மாத்தறை பிரதேச செயலகம் · காணிப் பிரிவு',
            'Matara Divisional Secretariat · Land Acquisition Division'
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
  const [password, setPassword] = useState('');
  const [dsApproved, setDsApproved] = useState(true);
  const [approvalRef, setApprovalRef] = useState('');
  const [selectedParcelIds, setSelectedParcelIds] = useState<string[]>([]);

  const isRoleManager = Boolean(
    currentUser && (currentUser.role === 'super_admin' || currentUser.role === 'system_admin')
  );
  const canInspectDirectory = Boolean(
    currentUser && (isRoleManager || isSupervisoryRole(currentUser.role))
  );

  const fetchAll = async () => {
    if (!token || !canInspectDirectory) return;
    setLoading(true);
    setError(null);
    try {
      const [uRes, rRes] = await Promise.all([
        fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
        fetch('/api/access-requests', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
      ]);

      if (uRes && uRes.headers.get('content-type')?.includes('application/json')) {
        const uData = (await uRes.json()) as { users?: AuthSessionUser[]; error?: string };
        const rData = rRes ? ((await rRes.json()) as { requests?: AccessRequestItem[] }) : { requests: [] };
        if (!uRes.ok) throw new Error(uData.error || 'Failed to load users');
        setUsers(uData.users || []);
        setRequests(rData.requests || []);
      } else if (gasUrlInput?.trim() && isValidAppsScriptUrl(gasUrlInput)) {
        const [gUsersRes, gReqRes] = await Promise.all([
          fetch(gasUrlInput.trim(), {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'listUsers', requesterRole: currentUser?.role }),
          }),
          fetch(gasUrlInput.trim(), {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'listAccessRequests' }),
          }),
        ]);
        const gu = (await gUsersRes.json()) as { users?: AuthSessionUser[]; error?: string };
        const gr = (await gReqRes.json()) as { requests?: AccessRequestItem[] };
        if (!gUsersRes.ok) throw new Error(gu.error || 'Apps Script failed loading users');
        setUsers(gu.users || []);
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

  if (!currentUser || !canInspectDirectory) {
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
      setApprovalRef(`DS-APPROVED-${reqItem.id}`);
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
                    <th className="py-2 pr-3 font-semibold">{pickLang(lang, 'භූමිකාව', 'பங்கு', 'Role')}</th>
                    <th className="py-2 pr-3 font-semibold">{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</th>
                    {isRoleManager && <th className="py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියාව', 'செயல்', 'Action')}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={isRoleManager ? 5 : 4} className="py-6 text-center text-violet-500">
                        {pickLang(lang, 'පූරණය වෙමින්...', 'ஏற்றுகிறது...', 'Loading directory...')}
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={isRoleManager ? 5 : 4} className="py-6 text-center text-violet-500">
                        {pickLang(lang, 'තවම ගිණුම් සාදා නැත.', 'இன்னும் கணக்குகள் இல்லை.', 'No accounts created yet.')}
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-violet-50/60 dark:hover:bg-violet-900/30">
                        <td className="py-2.5 pr-3 font-semibold text-violet-950 dark:text-white">{u.full_name}</td>
                        <td className="py-2.5 pr-3 font-mono text-violet-700 dark:text-violet-200">{u.nic_number || u.username}</td>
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
                            <button
                              type="button"
                              onClick={() => handleToggleActive(u)}
                              className="text-xs font-semibold text-violet-700 hover:underline dark:text-amber-300"
                            >
                              {u.is_active
                                ? pickLang(lang, 'අක්‍රිය කරන්න', 'முடக்கு', 'Disable')
                                : pickLang(lang, 'සක්‍රිය කරන්න', 'செயற்படுத்து', 'Enable')}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="royal-glass rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                  {pickLang(
                    lang,
                    'ඉඩම් හිමියන්ගේ ගිණුම් ඉල්ලීම් (ප්‍රාදේශීය ලේකම් අනුමැතිය)',
                    'காணி உரிமையாளர் கோரிக்கைகள் (பிரதேச செயலாளர் அனுமதி)',
                    'Landowner Portal Access Requests (DS Approval Queue)'
                  )}
                </h3>
              </div>
              <span className="font-mono text-xs text-violet-700 tabular-nums dark:text-amber-300">{requests.length}</span>
            </div>

            {requests.length === 0 ? (
              <p className="py-4 text-center text-xs text-violet-600 dark:text-violet-300">
                {pickLang(
                  lang,
                  'තවම ඉඩම් හිමි ඉල්ලීම් ලැබී නැත.',
                  'இன்னும் கோரிக்கைகள் சமர்ப்பிக்கப்படவில்லை.',
                  'No landowner access requests submitted yet.'
                )}
              </p>
            ) : (
              <div className="divide-y divide-violet-100 dark:divide-violet-800/60">
                {requests.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-violet-950 dark:text-white">
                        {r.full_name} · <span className="font-mono text-violet-700 dark:text-amber-300">{r.nic_number}</span>
                      </p>
                      <p className="mt-0.5 text-violet-700 dark:text-violet-300">
                        Parcel: {r.parcel_number} · Phone: {r.contact_number || 'N/A'} · Status: {r.status}
                      </p>
                    </div>
                    {isRoleManager && r.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproveRequest(r, 'approved')}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          {pickLang(lang, 'අනුමත කර සාදන්න', 'அனுமதி & உருவாக்கு', 'Approve & Create')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveRequest(r, 'rejected')}
                          className="rounded-lg border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                        >
                          {pickLang(lang, 'ප්‍රතික්ෂේප කරන්න', 'நிராகரி', 'Reject')}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
