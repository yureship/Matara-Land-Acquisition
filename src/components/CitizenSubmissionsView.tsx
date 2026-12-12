import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Forward,
  Mail,
  MessageSquarePlus,
  Paperclip,
  Printer,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import type { AuthSessionUser } from './AuthAndUsersView';
import {
  isValidAppsScriptUrl,
  sendSubmissionEmailViaAppsScript,
  uploadFileToDriveFolder,
  uploadMediaViaAppsScript,
  type DriveFolderBundle,
} from '../services/googleWorkspace';
import {
  SUBMISSION_CATEGORY_OPTIONS,
  type CitizenSubmission,
  type CitizenSubmissionAttachment,
  type CitizenSubmissionCategory,
  type CitizenSubmissionStatus,
  type LandParcel,
  type LandProject,
  type Language,
} from '../types/landAcquisition';

export function categoryLabel(lang: Language, category: CitizenSubmissionCategory): string {
  const found = SUBMISSION_CATEGORY_OPTIONS.find((c) => c.value === category);
  if (!found) return category;
  return pickLang(lang, found.labelSi, found.labelTa, found.labelEn);
}

export function submissionStatusLabel(lang: Language, status: CitizenSubmissionStatus): string {
  switch (status) {
    case 'submitted':
      return pickLang(lang, 'ලැබී ඇත', 'சமர்ப்பிக்கப்பட்டது', 'Submitted');
    case 'officer_reviewed':
      return pickLang(lang, 'විෂය නිලධාරි පරීක්ෂාව', 'அலுவலர் ஆய்வு', 'Officer Reviewed');
    case 'forwarded_to_ds':
      return pickLang(lang, 'ප්‍රාදේශීය ලේකම් වෙත යොමු කළා', 'பிரதேச செயலாளருக்கு அனுப்பப்பட்டது', 'Forwarded to DS');
    case 'ds_action_taken':
      return pickLang(lang, 'ප්‍රාදේශීය ලේකම් ක්‍රියාමාර්ග ගත්තා', 'பிரதேச செயலாளர் நடவடிக்கை எடுத்தார்', 'DS Action Taken');
    case 'closed':
      return pickLang(lang, 'අවසන් කළා', 'முடிவடைந்தது', 'Closed');
  }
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

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export async function prepareSubmissionAttachment(
  file: File,
  options?: {
    gasUrlInput?: string;
    workspaceToken?: string | null;
    driveFolders?: DriveFolderBundle | null;
  }
): Promise<CitizenSubmissionAttachment> {
  const mime = file.type || 'application/octet-stream';
  let url = '';
  let driveFileId = '';
  let previewDataUrl = '';

  if (file.size <= 1_400_000 && (mime.startsWith('image/') || mime === 'application/pdf')) {
    previewDataUrl = await readFileAsDataUrl(file);
  }

  if (options?.gasUrlInput && isValidAppsScriptUrl(options.gasUrlInput)) {
    try {
      const uploaded = await uploadMediaViaAppsScript(
        options.gasUrlInput,
        'citizen_submission',
        file.name,
        mime,
        file
      );
      url = uploaded.url;
      driveFileId = uploaded.id;
    } catch {
      // Keep local preview fallback if Drive upload fails
    }
  } else if (options?.workspaceToken && options.driveFolders?.surveyPlansFolderId) {
    try {
      const uploaded = await uploadFileToDriveFolder(
        options.workspaceToken,
        options.driveFolders.surveyPlansFolderId,
        file.name,
        mime,
        file
      );
      url = uploaded.webViewLink;
      driveFileId = uploaded.id;
    } catch {
      // Keep local preview fallback
    }
  }

  return {
    id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    name: file.name,
    mimeType: mime,
    ...(url ? { url } : {}),
    ...(driveFileId ? { driveFileId } : {}),
    ...(previewDataUrl ? { previewDataUrl } : {}),
    uploadedAt: new Date().toISOString(),
  };
}

interface CitizenSubmissionFormProps {
  lang: Language;
  source: 'public' | 'landowner';
  projects: LandProject[];
  parcels: LandParcel[];
  defaultName?: string;
  defaultNic?: string;
  gasUrlInput?: string;
  workspaceToken?: string | null;
  driveFolders?: DriveFolderBundle | null;
  onSubmit: (submission: Omit<CitizenSubmission, 'id' | 'status' | 'created_at' | 'updated_at'>) => Promise<CitizenSubmission>;
}

export function CitizenSubmissionForm({
  lang,
  source,
  projects,
  parcels,
  defaultName = '',
  defaultNic = '',
  gasUrlInput,
  workspaceToken,
  driveFolders,
  onSubmit,
}: CitizenSubmissionFormProps) {
  const [category, setCategory] = useState<CitizenSubmissionCategory>('request');
  const [name, setName] = useState(defaultName);
  const [nic, setNic] = useState(defaultNic);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [selectedProjectCode, setSelectedProjectCode] = useState('');
  const [selectedParcelId, setSelectedParcelId] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<CitizenSubmissionAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdRef, setCreatedRef] = useState<CitizenSubmission | null>(null);

  const filteredParcels = useMemo(() => {
    if (!selectedProjectCode) return parcels;
    const norm = selectedProjectCode.trim().toLowerCase();
    return parcels.filter((p) => (p.project_code || '').trim().toLowerCase() === norm);
  }, [parcels, selectedProjectCode]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const prepared: CitizenSubmissionAttachment[] = [];
      for (const f of files.slice(0, Math.max(0, 5 - attachments.length))) {
        if (f.size > 5 * 1024 * 1024) {
          throw new Error(
            pickLang(
              lang,
              `${f.name}: ගොනුව 5MB ට වඩා කුඩා විය යුතුය.`,
              `${f.name}: கோப்பு 5MB க்குக் குறைவாக இருக்க வேண்டும்.`,
              `${f.name}: File must be smaller than 5 MB.`
            )
          );
        }
        const att = await prepareSubmissionAttachment(f, {
          gasUrlInput,
          workspaceToken,
          driveFolders,
        });
        if (!att.url && !att.previewDataUrl) {
          throw new Error(
            pickLang(
              lang,
              `${f.name}: කරුණාකර 1.4MB ට අඩු PDF හෝ රූප ගොනුවක් තෝරන්න.`,
              `${f.name}: 1.4MB க்கும் குறைவான PDF அல்லது படத்தைத் தேர்ந்தெடுக்கவும்.`,
              `${f.name}: Please choose a PDF or image under 1.4 MB when Drive is offline.`
            )
          );
        }
        prepared.push(att);
      }
      setAttachments((prev) => [...prev, ...prepared].slice(0, 5));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatedRef(null);
    if (!name.trim() || !subject.trim() || !description.trim()) {
      setError(
        pickLang(
          lang,
          'නම, මාතෘකාව සහ විස්තරය අනිවාර්යයෙන් ඇතුළත් කරන්න.',
          'பெயர், தலைப்பு மற்றும் விவரம் அவசியம்.',
          'Name, subject, and description are required.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const matchedProj = projects.find((p) => p.project_code === selectedProjectCode);
      const matchedParcel = parcels.find((p) => p.id === selectedParcelId || p.parcel_id === selectedParcelId);
      const created = await onSubmit({
        category,
        source,
        submitter_name: name.trim(),
        submitter_nic: nic.trim().toUpperCase(),
        submitter_phone: phone.trim(),
        submitter_email: email.trim(),
        submitter_address: address.trim(),
        project_code: matchedProj?.project_code || selectedProjectCode || matchedParcel?.project_code || '',
        project_name: matchedProj?.project_name || '',
        parcel_id: matchedParcel?.id || selectedParcelId || '',
        parcel_number: matchedParcel?.parcel_number || matchedParcel?.parcel_id || '',
        subject: subject.trim(),
        description: description.trim(),
        attachments,
      });
      setCreatedRef(created);
      setSubject('');
      setDescription('');
      setAttachments([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleFormSubmit} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-violet-900 dark:text-violet-200">
          {pickLang(
            lang,
            'ඉදිරිපත් කිරීමේ වර්ගය තෝරන්න',
            'சமர்ப்பிப்பு வகையைத் தேர்ந்தெடுக்கவும்',
            'Select Submission Type'
          )}
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {SUBMISSION_CATEGORY_OPTIONS.map((opt) => {
            const active = category === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                    : 'border-violet-200 bg-white/80 text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200 dark:hover:bg-violet-900/50'
                }`}
              >
                {pickLang(lang, opt.labelSi, opt.labelTa, opt.labelEn)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(lang, 'සම්පූර්ණ නම *', 'முழுப் பெயர் *', 'Full Name *')}
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(lang, 'NIC අංකය', 'NIC எண்', 'NIC Number')}
          </label>
          <input
            type="text"
            value={nic}
            onChange={(e) => setNic(e.target.value)}
            placeholder="198512345678 / 851234567V"
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(lang, 'දුරකථන අංකය', 'தொலைபேசி எண்', 'Phone Number')}
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="07X-XXXXXXX"
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(lang, 'ඊමේල් ලිපිනය (පිළිතුරු ලැබීමට)', 'மின்னஞ்சல் முகவரி', 'Email (for official reply)')}
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(lang, 'තැපැල් ලිපිනය', 'முகவரி', 'Postal Address')}
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={pickLang(lang, 'ලිපිය යැවීම සඳහා ලිපිනය', 'அஞ்சல் முகவரி', 'Address for formal letters')}
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(lang, 'අදාළ ව්‍යාපෘතිය (විකල්ප)', 'தொடர்புடைய திட்டம்', 'Related Project (Optional)')}
          </label>
          <select
            value={selectedProjectCode}
            onChange={(e) => {
              setSelectedProjectCode(e.target.value);
              setSelectedParcelId('');
            }}
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          >
            <option value="">{pickLang(lang, '— ව්‍යාපෘතියක් තෝරන්න —', '— திட்டம் —', '— Select Project —')}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.project_code}>
                {p.project_code} · {p.project_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(lang, 'අදාළ බිම් කොටස (විකල්ප)', 'தொடர்புடைய காணித் துண்டு', 'Related Parcel (Optional)')}
          </label>
          <select
            value={selectedParcelId}
            onChange={(e) => setSelectedParcelId(e.target.value)}
            className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          >
            <option value="">{pickLang(lang, '— බිම් කොටස තෝරන්න —', '— காணித் துண்டு —', '— Select Parcel —')}</option>
            {filteredParcels.map((pcl) => (
              <option key={pcl.id} value={pcl.id}>
                {pcl.parcel_number || pcl.parcel_id} · {pcl.preliminary_plan_no || pcl.surveyPlan || pcl.GnDivision}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
          {pickLang(lang, 'මාතෘකාව *', 'தலைப்பு *', 'Subject / Heading *')}
        </label>
        <input
          type="text"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={pickLang(
            lang,
            'උදා: මායිම් ගැටලුව / වන්දි විමසීම / ඔප්පු ඉදිරිපත් කිරීම',
            'எ.கா: எல்லைப் பிரச்சினை / நட்டஈடு விசாரணை',
            'e.g., Boundary clarification / Ownership objection / Compensation inquiry'
          )}
          className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
          {pickLang(lang, 'සවිස්තර විස්තරය *', 'விரிவான விளக்கம் *', 'Detailed Description *')}
        </label>
        <textarea
          rows={4}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={pickLang(
            lang,
            'ඔබගේ අදහස, යෝජනාව, විරෝධතාව, පැමිණිල්ල හෝ ඉල්ලීම පැහැදිලිව සඳහන් කරන්න...',
            'உங்கள் கருத்து, பரிந்துரை, ஆட்சேபனை, முறைப்பாடு அல்லது கோரிக்கையை விரிவாகக் குறிப்பிடவும்...',
            'Describe your idea, suggestion, objection, complaint, or request clearly...'
          )}
          className="w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
        />
      </div>

      {/* Document / Photo Attachments */}
      <div className="rounded-xl border border-violet-200/80 bg-white/60 p-3 dark:border-violet-700/70 dark:bg-violet-950/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'අදාළ ලේඛන හා ඡායාරූප උඩුගත කරන්න (PDF / JPG / PNG · උපරිම ගොනු 5)',
                'ஆதார ஆவணங்கள் / படங்களைப் பதிவேற்றவும் (PDF / JPG / PNG)',
                'Attach Supporting Documents or Photos (PDF / JPG / PNG · up to 5)'
              )}
            </p>
            <p className="text-[11px] text-violet-700/80 dark:text-violet-300">
              {pickLang(
                lang,
                'ඔබ උඩුගත කරන ලේඛන අනුව ඉඩම් අත්පත් නිලධාරියා මඟින් ප්‍රාදේශීය ලේකම් වෙත යොමු කෙරේ.',
                'பதிவேற்றப்பட்ட ஆவணங்களின் அடிப்படையில் காணி அலுவலர் ஊடாக பிரதேச செயலாளருக்கு அனுப்பப்படும்.',
                'Attached documents will be reviewed by the Land Acquisition Officer and escalated to the Divisional Secretary.'
              )}
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-900/60 dark:text-amber-200">
            <Upload className="h-3.5 w-3.5" />
            {uploading
              ? pickLang(lang, 'උඩුගත වෙමින්...', 'பதிவேற்றுகிறது...', 'Uploading...')
              : pickLang(lang, 'ලේඛන තෝරන්න', 'ஆவணம் சேர்க்க', 'Upload Files')}
            <input
              type="file"
              multiple
              accept=".pdf,image/*"
              disabled={uploading || attachments.length >= 5}
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {attachments.length > 0 && (
          <div className="mt-2.5 divide-y divide-violet-100 rounded-lg border border-violet-200/70 bg-white/80 dark:divide-violet-800/60 dark:border-violet-800 dark:bg-violet-950/60">
            {attachments.map((att) => (
              <div key={att.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <Paperclip className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-amber-400" />
                  <span className="truncate font-medium text-violet-950 dark:text-white">{att.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                  className="text-rose-600 hover:text-rose-800 dark:text-rose-400"
                  aria-label="Remove attachment"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-700/50 dark:bg-rose-950/60 dark:text-rose-200">
          {error}
        </p>
      )}

      {createdRef && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950 dark:border-emerald-700/50 dark:bg-emerald-950/50 dark:text-emerald-100">
          <p className="font-bold">
            {pickLang(
              lang,
              `ඔබගේ ${categoryLabel(lang, createdRef.category)} සාර්ථකව යොමු කරන ලදී!`,
              `உங்கள் ${categoryLabel(lang, createdRef.category)} வெற்றிகரமாக சமர்ப்பிக்கப்பட்டது!`,
              `Your ${categoryLabel(lang, createdRef.category)} submission has been recorded!`
            )}
          </p>
          <p className="mt-1">
            {pickLang(lang, 'යොමු අංකය (Reference ID)', 'குறிப்பு எண்', 'Reference ID')}:{' '}
            <span className="font-mono font-extrabold">{createdRef.id}</span>
            {createdRef.submitter_nic ? ` · NIC: ${createdRef.submitter_nic}` : ''}
          </p>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting || uploading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-700 via-purple-700 to-amber-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          {submitting
            ? pickLang(lang, 'යොමු කරමින්...', 'சமர்ப்பிக்கிறது...', 'Submitting...')
            : pickLang(lang, 'නිල වශයෙන් යොමු කරන්න', 'சமர்ப்பிக்கவும்', 'Submit Officially')}
        </button>
      </div>
    </form>
  );
}

interface CitizenSubmissionsViewProps {
  lang: Language;
  currentUser: AuthSessionUser | null;
  submissions: CitizenSubmission[];
  projects: LandProject[];
  parcels: LandParcel[];
  gasUrlInput?: string;
  workspaceToken?: string | null;
  driveFolders?: DriveFolderBundle | null;
  onCreateSubmission: (
    sub: Omit<CitizenSubmission, 'id' | 'status' | 'created_at' | 'updated_at'>
  ) => Promise<CitizenSubmission>;
  onUpdateSubmission: (
    id: string,
    patch: Partial<CitizenSubmission>,
    auditLabel: string
  ) => Promise<void>;
}

export function CitizenSubmissionsView({
  lang,
  currentUser,
  submissions,
  projects,
  parcels,
  gasUrlInput,
  workspaceToken,
  driveFolders,
  onCreateSubmission,
  onUpdateSubmission,
}: CitizenSubmissionsViewProps) {
  const isLandowner = currentUser?.role === 'landowner';
  const isDSOrAdmin = Boolean(
    currentUser &&
      (currentUser.role === 'divisional_secretary' ||
        currentUser.role === 'assistant_divisional_secretary' ||
        currentUser.role === 'system_admin' ||
        currentUser.role === 'super_admin')
  );

  const [activeCategory, setActiveCategory] = useState<CitizenSubmissionCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<CitizenSubmissionStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showLandownerForm, setShowLandownerForm] = useState(false);

  // Action workspace local states
  const [officerNoteDraft, setOfficerNoteDraft] = useState('');
  const [dsDecisionDraft, setDsDecisionDraft] = useState('');
  const [dsStepsDraft, setDsStepsDraft] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Preview & Print & Email modals
  const [previewAttachment, setPreviewAttachment] = useState<CitizenSubmissionAttachment | null>(null);
  const [emailModalTarget, setEmailModalTarget] = useState<CitizenSubmission | null>(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailSending, setEmailSending] = useState(false);
  const [printLetterTarget, setPrintLetterTarget] = useState<CitizenSubmission | null>(null);

  const visibleSubmissions = useMemo(() => {
    let list = submissions;
    if (isLandowner && currentUser) {
      const myNic = (currentUser.nic_number || '').trim().toUpperCase();
      const linkedSet = new Set((currentUser.linked_parcel_ids || []).map((x) => x.trim().toLowerCase()));
      list = list.filter(
        (s) =>
          (myNic && (s.submitter_nic || '').trim().toUpperCase() === myNic) ||
          (s.parcel_id && linkedSet.has(s.parcel_id.trim().toLowerCase()))
      );
    }
    return list;
  }, [submissions, isLandowner, currentUser]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: visibleSubmissions.length,
      idea: 0,
      suggestion: 0,
      objection: 0,
      complaint: 0,
      request: 0,
    };
    for (const s of visibleSubmissions) {
      counts[s.category] = (counts[s.category] || 0) + 1;
    }
    return counts;
  }, [visibleSubmissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleSubmissions.filter((s) => {
      if (activeCategory !== 'all' && s.category !== activeCategory) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.submitter_name.toLowerCase().includes(q) ||
        (s.submitter_nic || '').toLowerCase().includes(q) ||
        s.subject.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.project_code || '').toLowerCase().includes(q) ||
        (s.parcel_number || '').toLowerCase().includes(q)
      );
    });
  }, [visibleSubmissions, activeCategory, statusFilter, searchQuery]);

  const selectedSubmission = useMemo(
    () =>
      filteredSubmissions.find((s) => s.id === selectedId) ||
      visibleSubmissions.find((s) => s.id === selectedId) ||
      filteredSubmissions[0] ||
      null,
    [filteredSubmissions, visibleSubmissions, selectedId]
  );

  const selectSubmissionForAction = (sub: CitizenSubmission) => {
    setSelectedId(sub.id);
    setOfficerNoteDraft(sub.officer_action_note || '');
    setDsDecisionDraft(sub.ds_decision_note || '');
    setDsStepsDraft(sub.ds_action_steps || '');
    setFeedbackMsg(null);
  };

  React.useEffect(() => {
    if (selectedSubmission && selectedId !== selectedSubmission.id) {
      setOfficerNoteDraft(selectedSubmission.officer_action_note || '');
      setDsDecisionDraft(selectedSubmission.ds_decision_note || '');
      setDsStepsDraft(selectedSubmission.ds_action_steps || '');
    }
  }, [selectedSubmission?.id]);

  const handleSaveOfficerAction = async (forwardToDs: boolean) => {
    if (!selectedSubmission || !currentUser || isLandowner) return;
    setActionBusy(true);
    setFeedbackMsg(null);
    const now = new Date().toISOString();
    try {
      await onUpdateSubmission(
        selectedSubmission.id,
        {
          officer_action_note: officerNoteDraft.trim(),
          officer_name: currentUser.full_name || currentUser.username,
          officer_acted_at: now,
          ...(forwardToDs ? { forwarded_to_ds_at: now } : {}),
          status: forwardToDs
            ? 'forwarded_to_ds'
            : selectedSubmission.status === 'submitted'
              ? 'officer_reviewed'
              : selectedSubmission.status,
        },
        forwardToDs
          ? `Forwarded ${selectedSubmission.id} to Divisional Secretary`
          : `Officer review updated for ${selectedSubmission.id}`
      );
      setFeedbackMsg(
        forwardToDs
          ? pickLang(
              lang,
              'ඉඩම් අත්පත් නිලධාරි සටහන සමඟ ප්‍රාදේශීය ලේකම් වෙත යොමු කරන ලදී.',
              'பிரதேச செயலாளருக்கு அனுப்பப்பட்டது.',
              'Forwarded to Divisional Secretary with officer examination note.'
            )
          : pickLang(lang, 'නිලධාරි සටහන සුරකින ලදී.', 'சேமிக்கப்பட்டது.', 'Officer note saved.')
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveDsDecision = async (closeAfter: boolean) => {
    if (!selectedSubmission || !currentUser || isLandowner) return;
    setActionBusy(true);
    setFeedbackMsg(null);
    const now = new Date().toISOString();
    try {
      await onUpdateSubmission(
        selectedSubmission.id,
        {
          ...(officerNoteDraft.trim() && !selectedSubmission.officer_action_note
            ? {
                officer_action_note: officerNoteDraft.trim(),
                officer_name: currentUser.full_name || currentUser.username,
                officer_acted_at: now,
              }
            : {}),
          ds_decision_note: dsDecisionDraft.trim(),
          ds_action_steps: dsStepsDraft.trim(),
          ds_officer_name: currentUser.full_name || currentUser.username,
          ds_acted_at: now,
          status: closeAfter ? 'closed' : 'ds_action_taken',
        },
        `DS decision recorded for ${selectedSubmission.id}`
      );
      setFeedbackMsg(
        pickLang(
          lang,
          'ප්‍රාදේශීය ලේකම් තීරණය සහ ගත් ක්‍රියාමාර්ග සාර්ථකව සුරකින ලදී.',
          'பிரதேச செயலாளர் தீர்மானம் சேமிக்கப்பட்டது.',
          'Divisional Secretary decision and action details recorded.'
        )
      );
    } finally {
      setActionBusy(false);
    }
  };

  const openEmailComposer = (sub: CitizenSubmission) => {
    const catSi = categoryLabel('si', sub.category);
    const catEn = categoryLabel('en', sub.category);
    const docList = (sub.attachments || []).map((a) => `• ${a.name}`).join('\n') || '—';
    const bodyText = [
      `මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · ඉඩම් අත්පත් කර ගැනීමේ අංශය`,
      `Divisional Secretariat – Matara · Land Acquisition Division`,
      ``,
      `යොමු අංකය (Reference No): ${sub.id}`,
      `වර්ගය (Category): ${catSi} (${catEn})`,
      `ඉදිරිපත් කළේ (Submitted By): ${sub.submitter_name} (NIC: ${sub.submitter_nic || '—'})`,
      `ව්‍යාපෘතිය / බිම් කොටස: ${sub.project_code || '—'} · ${sub.parcel_number || '—'}`,
      `මාතෘකාව (Subject): ${sub.subject}`,
      ``,
      `ඉදිරිපත් කළ ලේඛන (Uploaded Documents):`,
      docList,
      ``,
      `1. ඉඩම් අත්පත් / විෂය නිලධාරි පරීක්ෂණ වාර්තාව:`,
      `${sub.officer_action_note || officerNoteDraft || 'පරීක්ෂා කර ප්‍රාදේශීය ලේකම් වෙත යොමු කරන ලදී.'}`,
      sub.officer_name ? `නිලධාරී: ${sub.officer_name}` : '',
      ``,
      `2. ප්‍රාදේශීය ලේකම් තීරණය හා ගත් සවිස්තර ක්‍රියාමාර්ගය:`,
      `${sub.ds_decision_note || dsDecisionDraft || '—'}`,
      ``,
      `සවිස්තර ක්‍රියාමාර්ග / පියවර:`,
      `${sub.ds_action_steps || dsStepsDraft || '—'}`,
      sub.ds_officer_name ? `තීරණය කළේ: ${sub.ds_officer_name}` : '',
      ``,
      `මෙයට විශ්වාසී,`,
      `ප්‍රාදේශීය ලේකම්`,
      `මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය`,
    ]
      .filter((line) => line !== undefined)
      .join('\n');

    setEmailModalTarget(sub);
    setEmailTo(sub.submitter_email || '');
    setEmailSubject(`[${sub.id}] මාතර ප්‍රා.ලේ. ඉඩම් අත්පත් කාර්යාලය — ${catSi} පිළිබඳ ගත් ක්‍රියාමාර්ගය`);
    setEmailBody(bodyText);
  };

  const handleSendOfficialEmail = async () => {
    if (!emailModalTarget || !emailTo.trim()) return;
    setEmailSending(true);
    try {
      const htmlBody = `<div style="font-family:sans-serif;line-height:1.6;color:#1e1b4b;max-width:680px">
        <h3 style="margin-bottom:4px;color:#4c1d95">මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · ඉඩම් අත්පත් අංශය</h3>
        <pre style="white-space:pre-wrap;font-family:inherit;background:#f8f7ff;padding:16px;border-radius:8px;border:1px solid #ddd6fe">${emailBody
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')}</pre>
      </div>`;

      const gasResult = gasUrlInput && isValidAppsScriptUrl(gasUrlInput)
        ? await sendSubmissionEmailViaAppsScript(gasUrlInput, {
            to: emailTo.trim(),
            subject: emailSubject,
            textBody: emailBody,
            htmlBody,
            submissionId: emailModalTarget.id,
          })
        : { ok: false, error: 'GAS not configured' };

      if (!gasResult.ok) {
        // Fallback: open local email client with mailto:
        const mailtoHref = `mailto:${encodeURIComponent(emailTo.trim())}?subject=${encodeURIComponent(
          emailSubject
        )}&body=${encodeURIComponent(emailBody)}`;
        window.location.href = mailtoHref;
      }

      await onUpdateSubmission(
        emailModalTarget.id,
        {
          email_sent_at: new Date().toISOString(),
          email_sent_to: emailTo.trim(),
        },
        `Email prepared/sent to ${emailTo.trim()} for ${emailModalTarget.id}`
      );
      setEmailModalTarget(null);
      setFeedbackMsg(
        gasResult.ok
          ? pickLang(
              lang,
              `${emailTo.trim()} වෙත Email පණිවිඩය සාර්ථකව යවන ලදී.`,
              `${emailTo.trim()} க்கு மின்னஞ்சல் அனுப்பப்பட்டது.`,
              `Official action email sent via Apps Script to ${emailTo.trim()}.`
            )
          : pickLang(
              lang,
              `ඔබගේ Email වැඩසටහන හරහා ${emailTo.trim()} වෙත යැවීමට සූදානම් කර සටහන් කරන ලදී.`,
              `மின்னஞ்சல் செயலி மூலம் அனுப்பத் தயாராக உள்ளது.`,
              `Prepared email in your default mail app and logged dispatch to ${emailTo.trim()}.`
            )
      );
    } finally {
      setEmailSending(false);
    }
  };

  const handleOpenPrintLetter = async (sub: CitizenSubmission) => {
    setPrintLetterTarget(sub);
    if (!isLandowner) {
      await onUpdateSubmission(
        sub.id,
        { letter_printed_at: new Date().toISOString() },
        `Opened printable action letter for ${sub.id}`
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Category Tabs */}
      <div className="no-print royal-glass rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
          <div>
            <h2 className="text-sm font-extrabold text-violet-950 dark:text-white">
              {isLandowner
                ? pickLang(
                    lang,
                    'මගේ අදහස්, යෝජනා, විරෝධතා, පැමිණිලි හා ඉල්ලීම්',
                    'எனது கருத்துகள், பரிந்துரைகள், ஆட்சேபனைகள், முறைப்பாடுகள் & கோரிக்கைகள்',
                    'My Ideas, Suggestions, Objections, Complaints & Requests'
                  )
                : pickLang(
                    lang,
                    'මහජන හා ඉඩම් හිමි අදහස්, යෝජනා, විරෝධතා, පැමිණිලි හා ඉල්ලීම් (සියලු නිලධාරීන් සඳහා)',
                    'பொதுமக்கள் & உரிமையாளர்களின் கருத்துகள், பரிந்துரைகள், ஆட்சேபனைகள், முறைப்பாடுகள் & கோரிக்கைகள்',
                    'Public & Landowner Ideas, Suggestions, Objections, Complaints & Requests'
                  )}
            </h2>
            <p className="mt-0.5 text-xs text-violet-700/85 dark:text-violet-300">
              {isLandowner
                ? pickLang(
                    lang,
                    'ඔබට අදාළ ලේඛන සමඟ නව ඉදිරිපත් කිරීමක් කළ හැකි අතර නිලධාරීන් හා ප්‍රාදේශීය ලේකම් ගත් ක්‍රියාමාර්ග මෙහි බලා ගත හැක.',
                    'ஆவணங்களுடன் சமர்ப்பித்து அதிகாரிகள் மற்றும் பிரதேச செயலாளரின் நடவடிக்கைகளைப் பார்க்கலாம்.',
                    'Submit documents and track Land Acquisition Officer and Divisional Secretary actions.'
                  )
                : pickLang(
                    lang,
                    'සියලු නිලධාරීන්ට එක් එක් වර්ගය වෙන වෙනම පරීක්ෂා කළ හැකි අතර, ඉඩම් අත්පත් නිලධාරි මඟින් ප්‍රාදේශීය ලේකම් වෙත යොමු කර Email / Print මඟින් සේවාලාභියාට දැන්විය හැක.',
                    'அனைத்து அலுவலர்களும் ஒவ்வொரு வகையையும் தனித்தனியாகப் பார்த்து, பிரதேச செயலாளருக்கு அனுப்பி Email / Print மூலம் பதிலளிக்கலாம்.',
                    'All connected officers can inspect each category separately, forward via Land Officer to Divisional Secretary, and dispatch detailed Email or Print replies.'
                  )}
            </p>
          </div>

          {isLandowner && (
            <button
              type="button"
              onClick={() => setShowLandownerForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              {showLandownerForm
                ? pickLang(lang, 'පෝරමය වසන්න', 'படிவத்தை மூடு', 'Hide Form')
                : pickLang(lang, '+ නව ඉදිරිපත් කිරීමක් කරන්න', '+ புதிய சமர்ப்பிப்பு', '+ New Submission')}
            </button>
          )}
        </div>

        {isLandowner && showLandownerForm && (
          <div className="mt-4 rounded-xl border border-violet-200 bg-white/75 p-4 dark:border-violet-700 dark:bg-violet-950/60">
            <CitizenSubmissionForm
              lang={lang}
              source="landowner"
              projects={projects}
              parcels={parcels}
              defaultName={currentUser?.full_name || ''}
              defaultNic={currentUser?.nic_number || ''}
              gasUrlInput={gasUrlInput}
              workspaceToken={workspaceToken}
              driveFolders={driveFolders}
              onSubmit={async (payload) => {
                const created = await onCreateSubmission(payload);
                setSelectedId(created.id);
                return created;
              }}
            />
          </div>
        )}

        {/* Separate Category Tabs (Zero-Pill Interactive Segmented Buttons) */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
              activeCategory === 'all'
                ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                : 'border-violet-200 bg-white/80 text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200'
            }`}
          >
            {pickLang(lang, 'සියල්ල', 'அனைத்தும்', 'All')} ·{' '}
            <span className="font-mono tabular-nums">{categoryCounts.all}</span>
          </button>
          {SUBMISSION_CATEGORY_OPTIONS.map((opt) => {
            const active = activeCategory === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setActiveCategory(opt.value)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                    : 'border-violet-200 bg-white/80 text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200'
                }`}
              >
                {pickLang(lang, opt.labelSi, opt.labelTa, opt.labelEn)} ·{' '}
                <span className="font-mono tabular-nums">{categoryCounts[opt.value] || 0}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Status Filter */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-violet-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickLang(
                lang,
                'යොමු අංකය, නම, NIC, මාතෘකාව, ව්‍යාපෘතිය හෝ බිම් කොටස අනුව සොයන්න...',
                'குறிப்பு எண், பெயர், NIC, தலைப்பு மூலம் தேடுக...',
                'Search by Ref ID, name, NIC, subject, project, or parcel...'
              )}
              className="w-full rounded-xl border border-violet-200 bg-white/90 py-2 pr-3 pl-8 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as CitizenSubmissionStatus | 'all')}
            className="rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/70 dark:text-white"
          >
            <option value="all">{pickLang(lang, 'සියලු තත්ත්වයන්', 'அனைத்து நிலைகள்', 'All Workflow Stages')}</option>
            <option value="submitted">{submissionStatusLabel(lang, 'submitted')}</option>
            <option value="officer_reviewed">{submissionStatusLabel(lang, 'officer_reviewed')}</option>
            <option value="forwarded_to_ds">{submissionStatusLabel(lang, 'forwarded_to_ds')}</option>
            <option value="ds_action_taken">{submissionStatusLabel(lang, 'ds_action_taken')}</option>
            <option value="closed">{submissionStatusLabel(lang, 'closed')}</option>
          </select>
        </div>
      </div>

      {/* Split Inbox & Action Workspace */}
      <div className="no-print grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Submissions List */}
        <div className="royal-glass rounded-2xl p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-2 dark:border-amber-400/20">
            <h3 className="text-xs font-bold text-violet-950 dark:text-white">
              {activeCategory === 'all'
                ? pickLang(lang, 'ලැබුණු සියලු ඉදිරිපත් කිරීම්', 'அனைத்து சமர்ப்பிப்புகள்', 'All Submissions')
                : categoryLabel(lang, activeCategory)}
            </h3>
            <span className="font-mono text-xs text-violet-700 tabular-nums dark:text-amber-300">
              {filteredSubmissions.length}
            </span>
          </div>

          {filteredSubmissions.length === 0 ? (
            <p className="py-8 text-center text-xs text-violet-600 dark:text-violet-300">
              {pickLang(
                lang,
                'තෝරාගත් වර්ගය යටතේ ඉදිරිපත් කිරීම් තවම නැත.',
                'தேர்ந்தெடுத்த வகையில் சமர்ப்பிப்புகள் எதுவும் இல்லை.',
                'No submissions found in this category.'
              )}
            </p>
          ) : (
            <div className="max-h-[640px] divide-y divide-violet-100 overflow-y-auto dark:divide-violet-800/60">
              {filteredSubmissions.map((sub) => {
                const isSelected = selectedSubmission?.id === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => selectSubmissionForAction(sub)}
                    className={`w-full rounded-xl p-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-violet-100/90 dark:bg-violet-800/50'
                        : 'hover:bg-violet-50/70 dark:hover:bg-violet-900/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-bold text-violet-800 dark:text-amber-300">
                        {sub.id} · {categoryLabel(lang, sub.category)}
                      </span>
                      <span className="font-semibold text-amber-800 dark:text-amber-200">
                        {submissionStatusLabel(lang, sub.status)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-bold text-violet-950 dark:text-white">
                      {sub.subject}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-violet-700 dark:text-violet-300">
                      {sub.submitter_name}
                      {sub.submitter_nic ? ` · ${sub.submitter_nic}` : ''}
                      {sub.source === 'landowner' ? ' · Landowner' : ' · Public'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-violet-600/80 dark:text-violet-400">
                      {sub.created_at.slice(0, 10)}
                      {sub.attachments?.length ? ` · ${sub.attachments.length} ලේඛන` : ''}
                      {sub.email_sent_at ? ' · Email යැව්වා' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Submission Details & Official Two-Step Action Desk */}
        <div className="royal-glass rounded-2xl p-5 lg:col-span-7">
          {!selectedSubmission ? (
            <p className="py-12 text-center text-xs text-violet-600 dark:text-violet-300">
              {pickLang(
                lang,
                'විස්තර බැලීමට හා ක්‍රියාමාර්ග ගැනීමට වම් පැත්තෙන් ඉදිරිපත් කිරීමක් තෝරන්න.',
                'விவரங்களைப் பார்க்க இடதுபுறத்தில் இருந்து ஒன்றைத் தேர்ந்தெடுக்கவும்.',
                'Select a submission from the left list to inspect details and take action.'
              )}
            </p>
          ) : (
            <div className="space-y-4">
              {/* Metadata Header */}
              <div className="border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-violet-700 dark:text-amber-300">
                      {selectedSubmission.id} · {categoryLabel(lang, selectedSubmission.category)} ·{' '}
                      {submissionStatusLabel(lang, selectedSubmission.status)}
                    </p>
                    <h3 className="mt-1 text-base font-extrabold text-violet-950 dark:text-white">
                      {selectedSubmission.subject}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEmailComposer(selectedSubmission)}
                      disabled={isLandowner}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 disabled:hidden dark:border-amber-400/30 dark:bg-violet-900/60 dark:text-amber-200"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      {pickLang(lang, 'Email යවන්න', 'Email அனுப்பு', 'Send Email')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOpenPrintLetter(selectedSubmission)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      {pickLang(lang, 'ලිපිය Print / PDF', 'அச்சிடு / PDF', 'Print Action Letter')}
                    </button>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-violet-800 sm:grid-cols-2 dark:text-violet-200">
                  <p>
                    <span className="font-semibold">{pickLang(lang, 'ඉදිරිපත් කළේ', 'சமர்ப்பித்தவர்', 'Submitted by')}:</span>{' '}
                    {selectedSubmission.submitter_name} ({selectedSubmission.source === 'landowner' ? 'Landowner' : 'Public'})
                  </p>
                  <p>
                    <span className="font-semibold">NIC:</span>{' '}
                    <span className="font-mono">{selectedSubmission.submitter_nic || '—'}</span>
                  </p>
                  <p>
                    <span className="font-semibold">{pickLang(lang, 'දුරකථන / ඊමේල්', 'தொலைபேசி / மின்னஞ்சல்', 'Phone / Email')}:</span>{' '}
                    {selectedSubmission.submitter_phone || '—'} · {selectedSubmission.submitter_email || '—'}
                  </p>
                  <p>
                    <span className="font-semibold">{pickLang(lang, 'ව්‍යාපෘතිය / බිම් කොටස', 'திட்டம் / காணி', 'Project / Parcel')}:</span>{' '}
                    {selectedSubmission.project_code || '—'} · {selectedSubmission.parcel_number || '—'}
                  </p>
                  {selectedSubmission.submitter_address && (
                    <p className="sm:col-span-2">
                      <span className="font-semibold">{pickLang(lang, 'ලිපිනය', 'முகவரி', 'Address')}:</span>{' '}
                      {selectedSubmission.submitter_address}
                    </p>
                  )}
                </div>
              </div>

              {/* Citizen Description */}
              <div className="rounded-xl border border-violet-200/80 bg-white/75 p-3.5 text-xs leading-relaxed text-slate-900 dark:border-violet-700/70 dark:bg-violet-950/60 dark:text-violet-100">
                <p className="mb-1 font-bold text-violet-900 dark:text-amber-300">
                  {pickLang(lang, 'ඉදිරිපත් කළ කරුණු:', 'சமர்ப்பித்த விவரம்:', 'Submission Details:')}
                </p>
                <p className="whitespace-pre-wrap">{selectedSubmission.description}</p>
              </div>

              {/* Uploaded Citizen Documents */}
              <div className="rounded-xl border border-violet-200/80 bg-white/70 p-3.5 text-xs dark:border-violet-700/70 dark:bg-violet-950/50">
                <p className="mb-2 font-bold text-violet-900 dark:text-amber-300">
                  {pickLang(
                    lang,
                    `උඩුගත කළ ලේඛන (${selectedSubmission.attachments?.length || 0})`,
                    `பதிவேற்றப்பட்ட ஆவணங்கள் (${selectedSubmission.attachments?.length || 0})`,
                    `Uploaded Supporting Documents (${selectedSubmission.attachments?.length || 0})`
                  )}
                </p>
                {!selectedSubmission.attachments || selectedSubmission.attachments.length === 0 ? (
                  <p className="text-violet-600 dark:text-violet-400">
                    {pickLang(lang, 'ලේඛන අමුණා නැත.', 'ஆவணங்கள் இணைக்கப்படவில்லை.', 'No documents attached.')}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {selectedSubmission.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-2 dark:border-violet-700 dark:bg-violet-900/40"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-violet-700 dark:text-amber-300" />
                          <span className="truncate font-medium text-violet-950 dark:text-white">{att.name}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {(att.previewDataUrl || att.url) && (
                            <button
                              type="button"
                              onClick={() => setPreviewAttachment(att)}
                              className="inline-flex items-center gap-1 rounded-lg bg-violet-100 px-2 py-1 text-[11px] font-semibold text-violet-900 hover:bg-violet-200 dark:bg-violet-800 dark:text-amber-200"
                            >
                              <Eye className="h-3 w-3" />
                              {pickLang(lang, 'බලන්න', 'பார்', 'View')}
                            </button>
                          )}
                          {att.url && (
                            <a
                              href={att.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Official Two-Step Action Workflow */}
              {isLandowner ? (
                <div className="space-y-3 rounded-xl border border-amber-300/70 bg-amber-50/70 p-4 text-xs dark:border-amber-500/30 dark:bg-amber-950/30">
                  <div>
                    <p className="font-bold text-violet-950 dark:text-amber-200">
                      {pickLang(lang, '1. ඉඩම් අත්පත් / විෂය නිලධාරි පරීක්ෂාව', '1. காணி அலுவலர் ஆய்வு', '1. Land Acquisition Officer Review')}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-violet-900 dark:text-violet-100">
                      {selectedSubmission.officer_action_note ||
                        pickLang(lang, 'තවම පරීක්ෂා කරමින් පවතී.', 'ஆய்வில் உள்ளது.', 'Under examination.')}
                    </p>
                  </div>
                  <div className="border-t border-amber-200 pt-2.5 dark:border-amber-500/20">
                    <p className="font-bold text-violet-950 dark:text-amber-200">
                      {pickLang(lang, '2. ප්‍රාදේශීය ලේකම් තීරණය හා ගත් ක්‍රියාමාර්ගය', '2. பிரதேச செயலாளர் தீர்மானம்', '2. Divisional Secretary Decision & Action')}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-violet-900 dark:text-violet-100">
                      {selectedSubmission.ds_decision_note ||
                        pickLang(lang, 'ප්‍රාදේශීය ලේකම් තීරණය අපේක්ෂිතයි.', 'பிரதேச செயலாளர் முடிவு எதிர்பார்க்கப்படுகிறது.', 'Awaiting Divisional Secretary decision.')}
                    </p>
                    {selectedSubmission.ds_action_steps && (
                      <p className="mt-1.5 whitespace-pre-wrap text-violet-800 dark:text-violet-200">
                        {selectedSubmission.ds_action_steps}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Step 1: Land Acquisition / Subject Officer Examination & Forward to DS */}
                  <div className="rounded-xl border border-violet-200 bg-white/80 p-4 dark:border-violet-700 dark:bg-violet-950/60">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-violet-950 dark:text-white">
                        {pickLang(
                          lang,
                          'පියවර 1: ඉඩම් අත්පත් නිලධාරි / විෂය නිලධාරි පරීක්ෂාව සහ ප්‍රාදේශීය ලේකම් වෙත යොමු කිරීම',
                          'படி 1: காணி அலுவலர் ஆய்வு மற்றும் பிரதேச செயலாளருக்கு அனுப்புதல்',
                          'Step 1: Land Acquisition Officer Review & Forward to Divisional Secretary'
                        )}
                      </p>
                      {selectedSubmission.officer_name && (
                        <span className="text-[11px] text-violet-700 dark:text-violet-300">
                          {selectedSubmission.officer_name} · {(selectedSubmission.officer_acted_at || '').slice(0, 10)}
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={officerNoteDraft}
                      onChange={(e) => setOfficerNoteDraft(e.target.value)}
                      placeholder={pickLang(
                        lang,
                        'උඩුගත කළ ලේඛන පරීක්ෂා කර ඉඩම් අත්පත් නිලධාරි නිර්දේශය හා නිරීක්ෂණ ලියන්න...',
                        'ஆவணங்களை ஆய்வு செய்து அலுவலர் பரிந்துரையை உள்ளிடவும்...',
                        'Enter document verification findings and Land Acquisition Officer recommendation...'
                      )}
                      className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                    />
                    <div className="mt-2.5 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleSaveOfficerAction(false)}
                        className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 disabled:opacity-50 dark:border-violet-700 dark:text-violet-200"
                      >
                        {pickLang(lang, 'සටහන සුරකින්න', 'குறிப்பைச் சேமி', 'Save Officer Note')}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleSaveOfficerAction(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
                      >
                        <Forward className="h-3.5 w-3.5" />
                        {pickLang(
                          lang,
                          'ප්‍රාදේශීය ලේකම් වෙත යොමු කරන්න',
                          'பிரதேச செயலாளருக்கு அனுப்பு',
                          'Forward to Divisional Secretary'
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Step 2: Divisional Secretary Decision & Detailed Action Taken */}
                  <div className="rounded-xl border border-amber-300/70 bg-amber-50/75 p-4 dark:border-amber-500/30 dark:bg-amber-950/30">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-violet-950 dark:text-amber-100">
                        {pickLang(
                          lang,
                          'පියවර 2: ප්‍රාදේශීය ලේකම් තීරණය සහ සේවාලාභියාට දැන්විය යුතු සවිස්තර ක්‍රියාමාර්ගය',
                          'படி 2: பிரதேச செயலாளர் தீர்மானம் & விரிவான நடவடிக்கை',
                          'Step 2: Divisional Secretary Decision & Detailed Client Action Plan'
                        )}
                      </p>
                      {selectedSubmission.ds_officer_name && (
                        <span className="text-[11px] text-amber-900 dark:text-amber-300">
                          {selectedSubmission.ds_officer_name} · {(selectedSubmission.ds_acted_at || '').slice(0, 10)}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={dsDecisionDraft}
                        onChange={(e) => setDsDecisionDraft(e.target.value)}
                        placeholder={pickLang(
                          lang,
                          'ප්‍රාදේශීය ලේකම්ගේ මූලික තීරණය (උදා: අනුමත කළා / 9 වගන්ති විමර්ශනයට කැඳවන්න)',
                          'பிரதேச செயலாளரின் தீர்மானம்',
                          'Divisional Secretary Decision Summary (e.g., Approved for inquiry / Boundary inspection ordered)'
                        )}
                        className="w-full rounded-xl border border-amber-300/70 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                      />
                      <textarea
                        rows={3}
                        value={dsStepsDraft}
                        onChange={(e) => setDsStepsDraft(e.target.value)}
                        placeholder={pickLang(
                          lang,
                          'සේවාලාභියාට Email / ලිපිය මඟින් යැවීමට ගත් සවිස්තර ක්‍රියාමාර්ග (දින, ස්ථාන, ඉදිරි පියවර)...',
                          'மின்னஞ்சல் / அஞ்சல் மூலம் தெரிவிக்க வேண்டிய விரிவான நடவடிக்கைகள்...',
                          'Detailed action steps taken & instructions to send to client via Email or Print...'
                        )}
                        className="w-full rounded-xl border border-amber-300/70 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                      />
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-amber-900/80 dark:text-amber-200/80">
                        {isDSOrAdmin
                          ? pickLang(lang, 'ප්‍රාදේශීය ලේකම් / පරිපාලක බලය සක්‍රියයි', 'பிரதேச செயலாளர் அனுமதி', 'DS / Admin action active')
                          : pickLang(lang, 'ප්‍රා.ලේ. සටහන යාවත්කාලීන කළ හැක', 'பிரதேச செயலாளர் குறிப்பு', 'Record DS minute & action')}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleSaveDsDecision(false)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {pickLang(lang, 'ප්‍රා.ලේ. ක්‍රියාමාර්ග සුරකින්න', 'நடவடிக்கையைச் சேமி', 'Record DS Action')}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleSaveDsDecision(true)}
                          className="rounded-xl border border-amber-500/60 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50 dark:text-amber-200 dark:hover:bg-amber-900/40"
                        >
                          {pickLang(lang, 'සම්පූර්ණ කර අවසන් කරන්න', 'முடிவு செய்', 'Mark Closed')}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Dispatch Status & Direct Client Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200/70 bg-white/70 px-3.5 py-2.5 text-xs dark:border-violet-700 dark:bg-violet-950/50">
                    <div className="text-[11px] text-violet-700 dark:text-violet-300">
                      {selectedSubmission.email_sent_at
                        ? `Email යැව්වා: ${selectedSubmission.email_sent_to} (${selectedSubmission.email_sent_at.slice(0, 10)})`
                        : pickLang(lang, 'සේවාලාභියාට තවම Email යවා නැත.', 'இன்னும் Email அனுப்பப்படவில்லை.', 'Not emailed yet.')}
                      {selectedSubmission.letter_printed_at
                        ? ` · Print: ${selectedSubmission.letter_printed_at.slice(0, 10)}`
                        : ''}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEmailComposer(selectedSubmission)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {pickLang(lang, 'සවිස්තර Email යවන්න', 'விரிவான Email அனுப்பு', 'Email Detailed Action')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleOpenPrintLetter(selectedSubmission)}
                        className="inline-flex items-center gap-1 rounded-lg border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:text-amber-200"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {pickLang(lang, 'Print ලිපිය', 'அச்சிடு', 'Print Letter')}
                      </button>
                    </div>
                  </div>

                  {feedbackMsg && (
                    <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-200">
                      {feedbackMsg}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Attachment Image/PDF Preview Modal */}
      {previewAttachment && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-violet-950/75 p-4 backdrop-blur-sm"
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            className="royal-glass flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <h4 className="truncate text-sm font-bold text-violet-950 dark:text-white">{previewAttachment.name}</h4>
              <div className="flex items-center gap-2">
                {safeMediaHref(previewAttachment.url) && (
                  <a
                    href={safeMediaHref(previewAttachment.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Google Drive
                  </a>
                )}
                {safeMediaHref(previewAttachment.previewDataUrl || previewAttachment.url) && (
                  <a
                    href={safeMediaHref(previewAttachment.previewDataUrl || previewAttachment.url)}
                    download={previewAttachment.name}
                    className="inline-flex items-center gap-1 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 dark:border-violet-700 dark:text-amber-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {pickLang(lang, 'බාගන්න', 'பதிவிறக்கு', 'Download')}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
                >
                  {pickLang(lang, 'වසන්න', 'மூடு', 'Close')}
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto rounded-xl bg-slate-100 p-2 dark:bg-violet-950">
              {previewAttachment.mimeType.startsWith('image/') ? (
                <img
                  src={safeMediaHref(previewAttachment.previewDataUrl || previewAttachment.url)}
                  alt={previewAttachment.name}
                  className="mx-auto max-h-[70vh] rounded-lg object-contain"
                />
              ) : (
                <iframe
                  title={previewAttachment.name}
                  src={safeMediaHref(previewAttachment.previewDataUrl || previewAttachment.url)}
                  className="h-[70vh] w-full rounded-lg border-0 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Email Dispatch Modal */}
      {emailModalTarget && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-violet-950/70 p-4 backdrop-blur-sm"
          onClick={() => setEmailModalTarget(null)}
        >
          <div
            className="royal-glass w-full max-w-2xl rounded-2xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <h4 className="text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(
                  lang,
                  'සේවාලාභියාට සවිස්තර ක්‍රියාමාර්ග Email මඟින් යැවීම',
                  'விண்ணப்பதாரருக்கு விரிவான மின்னஞ்சல் அனுப்புதல்',
                  'Send Detailed Action Email to Client'
                )}
              </h4>
              <button
                type="button"
                onClick={() => setEmailModalTarget(null)}
                className="rounded-lg p-1 text-violet-700 hover:bg-violet-100 dark:text-amber-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-violet-900 dark:text-violet-200">
                  {pickLang(lang, 'සේවාලාභියාගේ Email ලිපිනය *', 'மின்னஞ்சல் முகவரி *', 'Recipient Email *')}
                </label>
                <input
                  type="email"
                  required
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-violet-900 dark:text-violet-200">
                  {pickLang(lang, 'විෂය (Subject)', 'பொருள் (Subject)', 'Subject')}
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-violet-900 dark:text-violet-200">
                  {pickLang(lang, 'සවිස්තර පණිවිඩය', 'விரிவான செய்தி', 'Detailed Action Body')}
                </label>
                <textarea
                  rows={11}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 font-sans text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <a
                  href={`mailto:${encodeURIComponent(emailTo.trim())}?subject=${encodeURIComponent(
                    emailSubject
                  )}&body=${encodeURIComponent(emailBody)}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-violet-300 px-3 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:text-amber-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {pickLang(lang, 'Email App හරහා විවෘත කරන්න', 'மின்னஞ்சல் செயலியில் திற', 'Open in Mail App')}
                </a>
                <button
                  type="button"
                  disabled={emailSending || !emailTo.trim()}
                  onClick={() => void handleSendOfficialEmail()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {emailSending
                    ? pickLang(lang, 'යවමින්...', 'அனுப்புகிறது...', 'Sending...')
                    : pickLang(lang, 'Email යවන්න හා සටහන් කරන්න', 'அனுப்பிப் பதிவு செய்', 'Send Email & Log')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Action Letter Modal (also supports @media print clean sheet) */}
      {printLetterTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-violet-950/75 p-4 backdrop-blur-sm print:static print:bg-white print:p-0"
          onClick={() => setPrintLetterTarget(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-white p-6 text-slate-900 shadow-2xl print:max-w-none print:rounded-none print:p-0 print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-xs font-bold text-slate-700">
                {pickLang(lang, 'නිල පිළිතුරු ලිපිය (Print / PDF)', 'அதிகாரபூர்வ பதில் கடிதம்', 'Official Client Response Letter')}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {pickLang(lang, 'මුද්‍රණය / PDF කරන්න', 'அச்சிடு / PDF', 'Print / Save PDF')}
                </button>
                <button
                  type="button"
                  onClick={() => setPrintLetterTarget(null)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  {pickLang(lang, 'වසන්න', 'மூடு', 'Close')}
                </button>
              </div>
            </div>

            {/* Formal Letter Content */}
            <div className="space-y-4 border border-slate-300 p-8 text-xs leading-relaxed text-slate-900 print:border-0 print:p-4">
              <div className="border-b-2 border-slate-900 pb-3 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජය · ඉඩම් අත්පත් කර ගැනීමේ පනත
                </p>
                <h2 className="mt-1 text-base font-extrabold text-slate-900">
                  මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · ඉඩම් අත්පත් කර ගැනීමේ අංශය
                </h2>
                <p className="text-[11px] text-slate-600">
                  Divisional Secretariat – Matara · Land Acquisition Division
                </p>
              </div>

              <div className="flex flex-wrap justify-between gap-4 font-mono text-[11px]">
                <div>
                  <p>මගේ අංකය (Ref): <strong>{printLetterTarget.id}</strong></p>
                  <p>ව්‍යාපෘතිය / බිම් කොටස: {printLetterTarget.project_code || '—'} · {printLetterTarget.parcel_number || '—'}</p>
                </div>
                <div className="text-right">
                  <p>දිනය (Date): {new Date().toISOString().slice(0, 10)}</p>
                  <p>වර්ගය: {categoryLabel('si', printLetterTarget.category)}</p>
                </div>
              </div>

              <div className="pt-1">
                <p className="font-bold">{printLetterTarget.submitter_name}</p>
                {printLetterTarget.submitter_nic && <p>ජා.හැ.අ.: {printLetterTarget.submitter_nic}</p>}
                {printLetterTarget.submitter_address && <p>{printLetterTarget.submitter_address}</p>}
                {printLetterTarget.submitter_phone && <p>දුරකථන: {printLetterTarget.submitter_phone}</p>}
              </div>

              <p className="pt-1 font-bold underline">
                මාතෘකාව: {printLetterTarget.subject} ({categoryLabel('si', printLetterTarget.category)})
              </p>

              <p>මහත්මයාණෙනි / මහත්මියනි,</p>
              <p>
                {printLetterTarget.created_at.slice(0, 10)} දින ඔබ විසින් {printLetterTarget.id} යොමු අංකය යටතේ
                ඉදිරිපත් කරන ලද {categoryLabel('si', printLetterTarget.category)} ඉදිරිපත් කිරීම සහ අදාළ ලේඛන
                මාතර ප්‍රාදේශීය ලේකම් කාර්යාලයේ ඉඩම් අත්පත් අංශය මඟින් පරීක්ෂා කර ප්‍රාදේශීය ලේකම් වෙත ඉදිරිපත් කරන ලදී.
              </p>

              <div className="rounded border border-slate-300 bg-slate-50 p-3">
                <p className="font-bold text-slate-800">1. ඉඩම් අත්පත් / විෂය නිලධාරි නිරීක්ෂණ:</p>
                <p className="mt-1 whitespace-pre-wrap">
                  {printLetterTarget.officer_action_note || 'ඉදිරිපත් කළ ලේඛන පරීක්ෂා කර ප්‍රාදේශීය ලේකම් වෙත යොමු කරන ලදී.'}
                </p>
              </div>

              <div className="rounded border border-slate-300 bg-slate-50 p-3">
                <p className="font-bold text-slate-800">2. ප්‍රාදේශීය ලේකම් තීරණය හා ගත් සවිස්තර ක්‍රියාමාර්ගය:</p>
                <p className="mt-1 font-semibold">
                  {printLetterTarget.ds_decision_note || '—'}
                </p>
                {printLetterTarget.ds_action_steps && (
                  <p className="mt-1.5 whitespace-pre-wrap">{printLetterTarget.ds_action_steps}</p>
                )}
              </div>

              {printLetterTarget.attachments && printLetterTarget.attachments.length > 0 && (
                <div>
                  <p className="font-semibold">සලකා බලන ලද ලේඛන:</p>
                  <ul className="ml-4 list-disc">
                    {printLetterTarget.attachments.map((a) => (
                      <li key={a.id}>{a.name}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-2 gap-8 pt-10 text-center">
                <div className="border-t border-slate-500 pt-2">
                  <p className="font-semibold">{printLetterTarget.officer_name || 'ඉඩම් අත්පත් / විෂය නිලධාරි'}</p>
                  <p className="text-[10px] text-slate-600">ඉඩම් අත්පත් අංශය · මාතර ප්‍රා.ලේ. කාර්යාලය</p>
                </div>
                <div className="border-t border-slate-500 pt-2">
                  <p className="font-semibold">{printLetterTarget.ds_officer_name || 'ප්‍රාදේශීය ලේකම්'}</p>
                  <p className="text-[10px] text-slate-600">මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
