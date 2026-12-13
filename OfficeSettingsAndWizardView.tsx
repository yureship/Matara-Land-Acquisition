import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileImage,
  FolderOpen,
  Globe2,
  Image as ImageIcon,
  LocateFixed,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import { isValidAppsScriptUrl } from '../services/googleWorkspace';
import {
  createBlankOfficeSettings,
  createDefaultMataraOfficeSettings,
  type Language,
  type OfficeLetterheadMode,
  type OfficeSettings,
} from '../types/landAcquisition';
import { compressFileToLetterheadImage } from '../utils/imageThumb';

const DISTRICT_MAP_PRESETS: Array<{ label: string; lat: number; lng: number }> = [
  { label: 'Matara (මාතර)', lat: 5.9485, lng: 80.5353 },
  { label: 'Galle (ගාල්ල)', lat: 6.0535, lng: 80.221 },
  { label: 'Hambantota (හම්බන්තොට)', lat: 6.1241, lng: 81.1185 },
  { label: 'Colombo (කොළඹ)', lat: 6.9271, lng: 79.8612 },
  { label: 'Gampaha (ගම්පහ)', lat: 7.084, lng: 80.0098 },
  { label: 'Kalutara (කළුතර)', lat: 6.5854, lng: 79.9607 },
  { label: 'Kandy (මහනුවර)', lat: 7.2906, lng: 80.6337 },
  { label: 'Kurunegala (කුරුණෑගල)', lat: 7.4863, lng: 80.3647 },
  { label: 'Ratnapura (රත්නපුර)', lat: 6.6828, lng: 80.3992 },
  { label: 'Anuradhapura (අනුරාධපුර)', lat: 8.3114, lng: 80.4037 },
  { label: 'Badulla (බදුල්ල)', lat: 6.9934, lng: 81.055 },
  { label: 'Jaffna (යාපනය)', lat: 9.6615, lng: 80.0255 },
  { label: 'Batticaloa (මඩකලපුව)', lat: 7.731, lng: 81.6747 },
];

const inputCls =
  'w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/75 dark:text-white';
const labelCls = 'mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200';

interface OfficeSettingsFormContentProps {
  lang: Language;
  initialSettings: OfficeSettings;
  gasUrlInput: string;
  onGasUrlInputChange: (val: string) => void;
  onSyncFromGas?: () => Promise<void>;
  onSaveSettings: (
    next: OfficeSettings,
    options?: { clearLocalDemoData?: boolean }
  ) => Promise<void> | void;
  hasDemoRecords: boolean;
  isWizardMode?: boolean;
  onSkipWizard?: () => void;
}

function OfficeSettingsFormContent({
  lang,
  initialSettings,
  gasUrlInput,
  onGasUrlInputChange,
  onSyncFromGas,
  onSaveSettings,
  hasDemoRecords,
  isWizardMode = false,
  onSkipWizard,
}: OfficeSettingsFormContentProps) {
  const [form, setForm] = useState<OfficeSettings>(() => ({ ...initialSettings }));
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [newGnInput, setNewGnInput] = useState('');
  const [clearDemoData, setClearDemoData] = useState(false);
  const [busySaving, setBusySaving] = useState(false);
  const [busySyncing, setBusySyncing] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<'top' | 'footer' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setForm({ ...initialSettings });
  }, [initialSettings]);

  const handleAutoFillDerivedNames = (siName: string, enName: string) => {
    setForm((prev) => {
      const nextSi = siName;
      const nextEn = enName;
      const autoSignatory =
        nextSi.trim() &&
        (!prev.signatory_default_title.trim() ||
          prev.signatory_default_title.includes('මාතර කඩවත්සතර') ||
          prev.signatory_default_title === 'ප්‍රාදේශීය ලේකම් / ඉඩම් අත්පත් නිලධාරි.')
          ? `ප්‍රාදේශීය ලේකම් / ඉඩම් අත්පත් නිලධාරි,\n${nextSi.trim()}.`
          : prev.signatory_default_title;
      return {
        ...prev,
        office_name_si: nextSi,
        office_name_en: nextEn,
        brand_title_si:
          nextSi.trim() && (!prev.brand_title_si || prev.brand_title_si === 'ප්‍රා.ලේ. ඉඩම් අත්පත් පද්ධතිය')
            ? `${nextSi.trim()} · ඉඩම් අත්පත්`
            : prev.brand_title_si,
        brand_title_en:
          nextEn.trim() && (!prev.brand_title_en || prev.brand_title_en === 'DS Land Acquisition System')
            ? `${nextEn.trim()} · Land Acquisition`
            : prev.brand_title_en,
        signatory_default_title: autoSignatory,
      };
    });
  };

  const handleAddGnList = () => {
    const items = newGnInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0) return;
    setForm((prev) => ({
      ...prev,
      gn_divisions: Array.from(new Set([...(prev.gn_divisions || []), ...items])).sort(),
    }));
    setNewGnInput('');
  };

  const handleRemoveGn = (gn: string) => {
    setForm((prev) => ({
      ...prev,
      gn_divisions: (prev.gn_divisions || []).filter((item) => item !== gn),
    }));
  };

  const handleUploadLetterheadImage = async (target: 'top' | 'footer', file: File) => {
    setErrorMsg(null);
    setUploadingImage(target);
    try {
      const compressed = await compressFileToLetterheadImage(file, 42000);
      if (!compressed) {
        setErrorMsg(
          pickLang(
            lang,
            'රූපය සැකසීම අසාර්ථක විය. PNG හෝ JPG රූපයක් තෝරන්න.',
            'படத்தைச் செயலாக்க முடியவில்லை. PNG அல்லது JPG தேர்ந்தெடுக்கவும்.',
            'Could not process image. Please choose a valid PNG or JPG image.'
          )
        );
        return;
      }
      setForm((prev) => ({
        ...prev,
        letterhead_mode: 'custom_image',
        ...(target === 'top'
          ? { letterhead_top_data_url: compressed }
          : { letterhead_footer_data_url: compressed }),
      }));
    } finally {
      setUploadingImage(null);
    }
  };

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          map_center_lat: Number(pos.coords.latitude.toFixed(6)),
          map_center_lng: Number(pos.coords.longitude.toFixed(6)),
        }));
      },
      () => {
        setErrorMsg(
          pickLang(
            lang,
            'බ්‍රවුසරයෙන් ස්ථානය ලබා ගැනීමට අවසර නොමැත. කරුණාකර දිස්ත්‍රික්කය තෝරන්න.',
            'உலாவியிலிருந்து இருப்பிடத்தைப் பெற முடியவில்லை.',
            'Location access unavailable. Please choose a district preset or enter coordinates.'
          )
        );
      }
    );
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    if (!form.office_name_si.trim() && !form.office_name_en.trim()) {
      setErrorMsg(
        pickLang(
          lang,
          'කරුණාකර කාර්යාලයේ නම (සිංහල හෝ ඉංග්‍රීසි) ඇතුළත් කරන්න.',
          'தயவுசெய்து அலுவலகப் பெயரை உள்ளிடவும்.',
          'Please enter the Divisional Secretariat office name.'
        )
      );
      return;
    }

    setBusySaving(true);
    try {
      const normalizedFolder =
        (form.drive_root_folder_name || '').trim().replace(/[^\w-]+/g, '_') || 'DS_LA_System';
      const payload: OfficeSettings = {
        ...form,
        id: 'default',
        is_configured: true,
        office_name_si: form.office_name_si.trim() || form.office_name_en.trim(),
        office_name_ta: form.office_name_ta.trim() || form.office_name_en.trim() || form.office_name_si.trim(),
        office_name_en: form.office_name_en.trim() || form.office_name_si.trim(),
        brand_title_si:
          form.brand_title_si.trim() || `${form.office_name_si.trim() || form.office_name_en.trim()} · ඉඩම් අත්පත්`,
        brand_title_ta:
          form.brand_title_ta.trim() || `${form.office_name_ta.trim() || form.office_name_en.trim()} · காணி`,
        brand_title_en:
          form.brand_title_en.trim() || `${form.office_name_en.trim() || form.office_name_si.trim()} · Land Acquisition`,
        ds_division_code: (form.ds_division_code || 'DS').trim().toUpperCase(),
        drive_root_folder_name: normalizedFolder,
        updated_at: new Date().toISOString(),
      };
      await onSaveSettings(payload, { clearLocalDemoData: clearDemoData });
      setClearDemoData(false);
      setFeedback(
        pickLang(
          lang,
          'කාර්යාල සැකසුම් සාර්ථකව සුරැකිණි! මුළු පද්ධතියම මෙම කාර්යාලයේ නමින් යාවත්කාලීන විය.',
          'அலுவலக அமைப்புகள் வெற்றிகரமாக சேமிக்கப்பட்டன!',
          'Office settings saved! The entire app has been updated for this Divisional Secretariat.'
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save office settings');
    } finally {
      setBusySaving(false);
    }
  };

  const handleSyncGasNow = async () => {
    if (!onSyncFromGas || !isValidAppsScriptUrl(gasUrlInput)) return;
    setBusySyncing(true);
    setErrorMsg(null);
    try {
      await onSyncFromGas();
      setFeedback(
        pickLang(
          lang,
          'Google Apps Script සමඟ දත්ත හා සැකසුම් සාර්ථකව සමමුහුර්ත විය.',
          'Google Apps Script உடன் ஒத்திசைக்கப்பட்டது.',
          'Synced successfully with Google Apps Script.'
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'GAS sync failed');
    } finally {
      setBusySyncing(false);
    }
  };

  const renderStep1Identity = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div>
          <label className={labelCls}>
            {pickLang(lang, 'කාර්යාලයේ නම (සිංහල) *', 'அலுவலகப் பெயர் (சிங்களம்) *', 'Office Name (Sinhala) *')}
          </label>
          <input
            type="text"
            className={inputCls}
            placeholder="උදා: ගාල්ල කඩවත්සතර ප්‍රාදේශීය ලේකම් කාර්යාලය"
            value={form.office_name_si}
            onChange={(e) => handleAutoFillDerivedNames(e.target.value, form.office_name_en)}
          />
        </div>
        <div>
          <label className={labelCls}>
            {pickLang(lang, 'කාර්යාලයේ නම (දෙමළ)', 'அலுவலகப் பெயர் (தமிழ்)', 'Office Name (Tamil)')}
          </label>
          <input
            type="text"
            className={inputCls}
            placeholder="எ.கா: காலி பிரதேச செயலகம்"
            value={form.office_name_ta}
            onChange={(e) => setForm((prev) => ({ ...prev, office_name_ta: e.target.value }))}
          />
        </div>
        <div>
          <label className={labelCls}>
            {pickLang(lang, 'කාර්යාලයේ නම (ඉංග්‍රීසි) *', 'அலுவலகப் பெயர் (ஆங்கிலம்) *', 'Office Name (English) *')}
          </label>
          <input
            type="text"
            className={inputCls}
            placeholder="e.g. Galle Divisional Secretariat"
            value={form.office_name_en}
            onChange={(e) => handleAutoFillDerivedNames(form.office_name_si, e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div>
          <label className={labelCls}>{pickLang(lang, 'දිස්ත්‍රික්කය', 'மாவட்டம்', 'District')}</label>
          <input
            type="text"
            className={inputCls}
            placeholder="Matara / Galle / Colombo"
            value={form.district_name}
            onChange={(e) => setForm((prev) => ({ ...prev, district_name: e.target.value }))}
          />
        </div>
        <div>
          <label className={labelCls}>
            {pickLang(lang, 'කෙටි කාර්යාල කේතය (Code)', 'குறியீடு', 'Division Code (3–5 letters)')}
          </label>
          <input
            type="text"
            className={`${inputCls} font-mono uppercase`}
            placeholder="GAL / MTR / HMB"
            maxLength={8}
            value={form.ds_division_code}
            onChange={(e) => setForm((prev) => ({ ...prev, ds_division_code: e.target.value.toUpperCase() }))}
          />
        </div>
        <div className="md:col-span-2">
          <label className={labelCls}>
            {pickLang(lang, 'පද්ධති කෙටි නාමය (Sidebar Title - සිංහල)', 'பக்கப்பட்டி தலைப்பு', 'App Sidebar Title (Sinhala)')}
          </label>
          <input
            type="text"
            className={inputCls}
            placeholder="ගාල්ල ප්‍රා.ලේ. ඉඩම් අත්පත් පද්ධතිය"
            value={form.brand_title_si}
            onChange={(e) => setForm((prev) => ({ ...prev, brand_title_si: e.target.value }))}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'කාර්යාල ලිපිනය', 'அலுவலக முகவரி', 'Office Address')}</label>
          <input
            type="text"
            className={inputCls}
            placeholder="ප්‍රාදේශීය ලේකම් කාර්යාලය, ..."
            value={form.office_address}
            onChange={(e) => setForm((prev) => ({ ...prev, office_address: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>{pickLang(lang, 'දුරකථන (Tel)', 'தொலைபேசி', 'Telephone')}</label>
            <input
              type="text"
              className={inputCls}
              placeholder="091-2222200"
              value={form.phone}
              onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>{pickLang(lang, 'ෆැක්ස් (Fax)', 'தொலைநகல்', 'Fax')}</label>
            <input
              type="text"
              className={inputCls}
              placeholder="091-2222201"
              value={form.fax}
              onChange={(e) => setForm((prev) => ({ ...prev, fax: e.target.value }))}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'නිල විද්‍යුත් තැපෑල (Email)', 'மின்னஞ்சல்', 'Official Email')}</label>
          <input
            type="email"
            className={inputCls}
            placeholder="ds.office@dist.gov.lk"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වෙබ් අඩවිය (Website)', 'இணையதளம்', 'Website')}</label>
          <input
            type="text"
            className={inputCls}
            placeholder="www.office.ds.gov.lk"
            value={form.website}
            onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
          />
        </div>
        <div>
          <label className={labelCls}>
            {pickLang(lang, 'පෙරනිමි අත්සන් තනතුර (ලිපි සඳහා)', 'கையொப்பப் பதவி', 'Default Letter Signatory Title')}
          </label>
          <textarea
            rows={2}
            className={inputCls}
            placeholder={'ප්‍රාදේශීය ලේකම් / ඉඩම් අත්පත් නිලධාරි,\n...'}
            value={form.signatory_default_title}
            onChange={(e) => setForm((prev) => ({ ...prev, signatory_default_title: e.target.value }))}
          />
        </div>
      </div>
    </div>
  );

  const renderStep2Letterhead = () => {
    const modeOptions: Array<{
      id: OfficeLetterheadMode;
      titleSi: string;
      titleEn: string;
      descSi: string;
      descEn: string;
    }> = [
      {
        id: 'custom_text_emblem',
        titleSi: 'රාජ්‍ය ලාංඡනය + කාර්යාල නමින් ස්වයංක්‍රීය ලිපි ශීර්ෂය (නිර්දේශිත)',
        titleEn: 'Auto Official Letterhead (State Emblem + Office Details)',
        descSi: 'රූපයක් Upload නොකර, රාජ්‍ය ලාංඡනය හා ඔබේ කාර්යාල තොරතුරු ඇසුරින් A4 ලිපි ශීර්ෂය ස්වයංක්‍රීයව සැකසේ.',
        descEn: 'Automatically generates an official Sri Lankan trilingual A4 header & footer using the State Emblem and your office details.',
      },
      {
        id: 'custom_image',
        titleSi: 'ඔබේ කාර්යාලයේ Letterhead රූපයක් Upload කරන්න',
        titleEn: 'Upload Custom Office Letterhead Image',
        descSi: 'ඔබේ කාර්යාලයේ දැනට භාවිත වන Letterhead Header / Footer රූපය PNG හෝ JPG ලෙස Upload කරන්න.',
        descEn: 'Upload your scanned/designed letterhead header & footer PNG/JPG image (automatically optimized for Google Sheets).',
      },
      {
        id: 'default_matara',
        titleSi: 'මාතර ප්‍රා.ලේ. පෙරනිමි ලිපි ශීර්ෂය',
        titleEn: 'Default Matara Four Gravets Letterhead',
        descSi: 'දැනට පවතින මාතර කඩවත්සතර නිල ලිපි ශීර්ෂ රූප භාවිත කරයි.',
        descEn: 'Uses the built-in Matara Four Gravets Divisional Secretariat letterhead images.',
      },
    ];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {modeOptions.map((opt) => {
            const active = form.letterhead_mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, letterhead_mode: opt.id }))}
                className={`rounded-2xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-amber-500 bg-amber-50/90 shadow-md ring-2 ring-amber-400/40 dark:border-amber-400 dark:bg-amber-500/15'
                    : 'border-violet-200 bg-white/75 hover:border-violet-400 dark:border-violet-800 dark:bg-violet-950/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-violet-950 dark:text-amber-200">
                    {pickLang(lang, opt.titleSi, opt.titleEn, opt.titleEn)}
                  </span>
                  {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-violet-700 dark:text-violet-300">
                  {pickLang(lang, opt.descSi, opt.descEn, opt.descEn)}
                </p>
              </button>
            );
          })}
        </div>

        {form.letterhead_mode === 'custom_image' && (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-violet-200 bg-white/80 p-4 md:grid-cols-2 dark:border-violet-800 dark:bg-violet-950/60">
            <div>
              <label className={labelCls}>
                {pickLang(lang, 'ඉහළ ලිපි ශීර්ෂ රූපය (Header Banner - PNG/JPG)', 'தலைப்புப் படம்', 'Top Header Image (PNG/JPG)')}
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-violet-400 bg-violet-50/70 px-3 py-3 text-xs font-semibold text-violet-900 hover:bg-violet-100 dark:border-amber-400/40 dark:bg-violet-900/40 dark:text-amber-200">
                <Upload className="h-4 w-4" />
                {uploadingImage === 'top'
                  ? pickLang(lang, 'සැකසෙමින්...', 'செயலாக்குகிறது...', 'Processing...')
                  : pickLang(lang, 'Header රූපය තෝරන්න', 'Header படத்தைத் தேர்ந்தெடுக்கவும்', 'Choose Header Image')}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadLetterheadImage('top', f);
                    e.target.value = '';
                  }}
                />
              </label>
              {form.letterhead_top_data_url && (
                <div className="mt-2 space-y-1">
                  <img
                    src={form.letterhead_top_data_url}
                    alt="Custom Top Letterhead"
                    className="max-h-24 w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                  />
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, letterhead_top_data_url: '' }))}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600"
                  >
                    <Trash2 className="h-3 w-3" /> {pickLang(lang, 'ඉවත් කරන්න', 'அகற்று', 'Remove')}
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>
                {pickLang(lang, 'පහළ තොරතුරු තීරුව (Footer Banner - විකල්ප)', 'அடிக்குறிப்பு படம் (விருப்பம்)', 'Bottom Footer Image (Optional)')}
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-violet-400 bg-violet-50/70 px-3 py-3 text-xs font-semibold text-violet-900 hover:bg-violet-100 dark:border-amber-400/40 dark:bg-violet-900/40 dark:text-amber-200">
                <ImageIcon className="h-4 w-4" />
                {uploadingImage === 'footer'
                  ? pickLang(lang, 'සැකසෙමින්...', 'செயலாக்குகிறது...', 'Processing...')
                  : pickLang(lang, 'Footer රූපය තෝරන්න', 'Footer படத்தைத் தேர்ந்தெடுக்கவும்', 'Choose Footer Image')}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadLetterheadImage('footer', f);
                    e.target.value = '';
                  }}
                />
              </label>
              {form.letterhead_footer_data_url && (
                <div className="mt-2 space-y-1">
                  <img
                    src={form.letterhead_footer_data_url}
                    alt="Custom Footer Letterhead"
                    className="max-h-20 w-full rounded-lg border border-slate-200 bg-white object-contain p-1"
                  />
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, letterhead_footer_data_url: '' }))}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600"
                  >
                    <Trash2 className="h-3 w-3" /> {pickLang(lang, 'ඉවත් කරන්න', 'அகற்று', 'Remove')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Live Mini Letterhead Preview */}
        <div className="rounded-2xl border border-slate-300 bg-white p-4 text-slate-900 shadow-sm">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            {pickLang(lang, 'A4 ලිපි ශීර්ෂ පූර්ව දසුන (Preview)', 'முன்னோட்டம்', 'Live A4 Letterhead Preview')}
          </p>
          {form.letterhead_mode === 'default_matara' ? (
            <img src="/assets/letterhead_top.png" alt="Matara Letterhead Preview" className="w-full max-h-28 object-contain" />
          ) : form.letterhead_mode === 'custom_image' && form.letterhead_top_data_url ? (
            <img src={form.letterhead_top_data_url} alt="Uploaded Letterhead Preview" className="w-full max-h-28 object-contain" />
          ) : (
            <div className="flex items-center gap-3 border-b-2 border-slate-900 pb-2.5">
              <img
                src="/assets/aistudio/images_7190501d.png"
                alt="Sri Lanka State Emblem"
                className="h-16 w-auto shrink-0 object-contain"
              />
              <div className="flex-1 text-center leading-snug">
                <p className="text-sm font-bold text-slate-900">
                  {form.office_name_si || 'ප්‍රාදේශීය ලේකම් කාර්යාලය'}
                </p>
                {form.office_name_ta && <p className="text-xs font-semibold text-slate-800">{form.office_name_ta}</p>}
                <p className="text-xs font-bold text-slate-900">
                  {form.office_name_en || 'Divisional Secretariat'}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-600">
                  {[
                    form.phone ? `Tel: ${form.phone}` : '',
                    form.fax ? `Fax: ${form.fax}` : '',
                    form.email ? `Email: ${form.email}` : '',
                    form.website ? `Web: ${form.website}` : '',
                  ]
                    .filter(Boolean)
                    .join('  |  ') || 'Tel / Fax / Email / Website'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderStep3GnMapDrive = () => (
    <div className="space-y-4">
      {/* GN Divisions */}
      <div className="rounded-2xl border border-violet-200/80 bg-white/80 p-4 dark:border-violet-800 dark:bg-violet-950/60">
        <label className={labelCls}>
          {pickLang(
            lang,
            'මෙම කාර්යාලයට අයත් ග්‍රාම නිලධාරී වසම් (GN Divisions)',
            'கிராம அலுவலர் பிரிவுகள் (GN Divisions)',
            'Office Grama Niladhari (GN) Divisions'
          )}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            className={inputCls}
            placeholder={pickLang(
              lang,
              'වසම් නම් ඇතුළත් කරන්න (කොමා වලින් වෙන් කර කිහිපයක් වුවද දැමිය හැක: උදා: Fort, Kaluwella, Pettah)',
              'கிராம அலுவலர் பிரிவுகளை உள்ளிடவும் (எ.கா: Fort, Kaluwella)',
              'Enter GN Division name(s), comma-separated (e.g. Fort, Kaluwella, Pettah)'
            )}
            value={newGnInput}
            onChange={(e) => setNewGnInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddGnList();
              }
            }}
          />
          <button
            type="button"
            onClick={handleAddGnList}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800"
          >
            <Plus className="h-3.5 w-3.5" />
            {pickLang(lang, 'එක් කරන්න', 'சேர்க்க', 'Add GN')}
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(form.gn_divisions || []).length === 0 ? (
            <span className="text-[11px] text-violet-600 dark:text-violet-300">
              {pickLang(
                lang,
                'ව්‍යාපෘති ඇතුළත් කිරීමේදී හමුවන වසම් ද ස්වයංක්‍රීයව ලැයිස්තුවට එක් වේ.',
                'திட்டங்களில் சேர்க்கப்படும் பிரிவுகளும் தானாகவே சேர்க்கப்படும்.',
                'No custom preset GNs added yet (GN divisions from entered projects are also included automatically).'
              )}
            </span>
          ) : (
            (form.gn_divisions || []).map((gn) => (
              <span
                key={gn}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-100/80 px-2.5 py-1 text-[11px] font-semibold text-violet-950 dark:border-violet-700 dark:bg-violet-900/70 dark:text-amber-200"
              >
                {gn}
                <button
                  type="button"
                  onClick={() => handleRemoveGn(gn)}
                  className="text-rose-600 hover:text-rose-800 dark:text-rose-300"
                  aria-label={`Remove ${gn}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* Map Center & Drive Root Folder */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-violet-200/80 bg-white/80 p-4 dark:border-violet-800 dark:bg-violet-950/60">
          <div className="mb-2 flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-bold text-violet-950 dark:text-amber-200">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              {pickLang(lang, 'සිතියම් මධ්‍යස්ථානය (Default Map GPS)', 'வரைபட மையம் (GPS)', 'Default GIS Map Center')}
            </label>
            <button
              type="button"
              onClick={handleUseBrowserGps}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-200"
            >
              <LocateFixed className="h-3 w-3" />
              {pickLang(lang, 'මගේ ස්ථානය ගන්න', 'தற்போதைய இடம்', 'Use My GPS')}
            </button>
          </div>
          <div className="mb-2">
            <select
              className={inputCls}
              value=""
              onChange={(e) => {
                const hit = DISTRICT_MAP_PRESETS.find((d) => d.label === e.target.value);
                if (hit) {
                  setForm((prev) => ({ ...prev, map_center_lat: hit.lat, map_center_lng: hit.lng }));
                }
              }}
            >
              <option value="">
                {pickLang(lang, 'දිස්ත්‍රික්කයක් අනුව GPS තෝරන්න...', 'மாவட்டத்தைத் தேர்ந்தெடுக்கவும்...', 'Select District Preset...')}
              </option>
              {DISTRICT_MAP_PRESETS.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label} ({p.lat}, {p.lng})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Latitude</label>
              <input
                type="number"
                step="0.0001"
                className={`${inputCls} font-mono`}
                value={form.map_center_lat}
                onChange={(e) => setForm((prev) => ({ ...prev, map_center_lat: Number(e.target.value) || 7.8731 }))}
              />
            </div>
            <div>
              <label className={labelCls}>Longitude</label>
              <input
                type="number"
                step="0.0001"
                className={`${inputCls} font-mono`}
                value={form.map_center_lng}
                onChange={(e) => setForm((prev) => ({ ...prev, map_center_lng: Number(e.target.value) || 80.7718 }))}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-violet-200/80 bg-white/80 p-4 dark:border-violet-800 dark:bg-violet-950/60">
          <label className="mb-2 flex items-center gap-1.5 text-xs font-bold text-violet-950 dark:text-amber-200">
            <FolderOpen className="h-3.5 w-3.5 text-amber-600" />
            {pickLang(lang, 'Google Drive ප්‍රධාන ෆෝල්ඩර නාමය', 'Google Drive கோப்புறைப் பெயர்', 'Google Drive Root Folder Name')}
          </label>
          <input
            type="text"
            className={`${inputCls} font-mono`}
            placeholder="e.g. Galle_LA_System"
            value={form.drive_root_folder_name}
            onChange={(e) => setForm((prev) => ({ ...prev, drive_root_folder_name: e.target.value }))}
          />
          <p className="mt-2 text-[11px] leading-relaxed text-violet-700 dark:text-violet-300">
            {pickLang(
              lang,
              'මෙම කාර්යාලයේ ඡායාරූප, පිඹුරු හා ගැසට් ගබඩා වන ප්‍රධාන Google Drive ෆෝල්ඩරය. (උදා: Galle_LA_System)',
              'இந்த அலுவலகத்தின் கோப்புகள் சேமிக்கப்படும் Google Drive கோப்புறை.',
              'Primary Google Drive folder where this office stores Survey Plans, Photos, and Gazettes (e.g. Galle_LA_System).'
            )}
          </p>
        </div>
      </div>
    </div>
  );

  const renderStep4SheetAndSave = () => (
    <div className="space-y-4">
      <div className="rounded-2xl border border-violet-200/80 bg-white/80 p-4 dark:border-violet-800 dark:bg-violet-950/60">
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-violet-950 dark:text-amber-200">
          <Globe2 className="h-3.5 w-3.5 text-violet-600 dark:text-amber-400" />
          {pickLang(
            lang,
            'මෙම කාර්යාලයේ Google Apps Script (GAS) Web App URL',
            'Google Apps Script Web App URL',
            'Office Google Apps Script (GAS) Web App URL'
          )}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            className={`${inputCls} font-mono`}
            placeholder="https://script.google.com/macros/s/.../exec"
            value={gasUrlInput}
            onChange={(e) => onGasUrlInputChange(e.target.value)}
          />
          {onSyncFromGas && (
            <button
              type="button"
              disabled={busySyncing || !isValidAppsScriptUrl(gasUrlInput)}
              onClick={() => void handleSyncGasNow()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-violet-300 px-3.5 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-50 disabled:opacity-50 dark:border-amber-400/30 dark:text-amber-200 dark:hover:bg-violet-900/50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busySyncing ? 'animate-spin' : ''}`} />
              {pickLang(lang, 'GAS පරීක්ෂා / Sync', 'GAS ஒத்திசை', 'Test & Sync GAS')}
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-violet-700 dark:text-violet-300">
          {pickLang(
            lang,
            'Save කළ විට මෙම කාර්යාල සැකසුම් Google Sheet හි "office_settings" ටැබයට සුරැකෙන අතර අනෙක් සියලු නිලධාරීන්ටද ස්වයංක්‍රීයව ලැබේ.',
            'சேமித்தவுடன் Google Sheet இல் "office_settings" தாவலில் சேமிக்கப்படும்.',
            'Saving syncs these settings into the "office_settings" tab of your Google Sheet so all staff devices inherit them automatically.'
          )}
        </p>
      </div>

      {hasDemoRecords && (
        <label className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-100">
          <input
            type="checkbox"
            checked={clearDemoData}
            onChange={(e) => setClearDemoData(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
          />
          <div>
            <p className="font-bold">
              {pickLang(
                lang,
                'නව කාර්යාලයක් සඳහා දේශීය ආදර්ශ (Demo) දත්ත ඉවත් කර හිස් පද්ධතියක් ලෙස ආරම්භ කරන්න',
                'புதிய அலுவலகத்திற்காக மாதிரி தரவை நீக்கி காலியாகத் தொடங்கவும்',
                'Clear local Demo sample records and start with an empty register for this new office'
              )}
            </p>
            <p className="mt-0.5 text-[11px] opacity-85">
              {pickLang(
                lang,
                'සටහන: මෙමගින් ඉවත් වන්නේ මෙම බ්‍රවුසරයේ ඇති ආදර්ශ දත්ත පමණි. ඔබේ Google Sheet හි ඇති කිසිදු සැබෑ දත්තයක් මැකෙන්නේ නැත.',
                'குறிப்பு: இது உலாவி மாதிரி தரவை மட்டுமே நீக்கும்; Google Sheet தரவை நீக்காது.',
                'Note: Only clears local browser demo records. Existing rows inside any connected Google Sheet are NEVER deleted.'
              )}
            </p>
          </div>
        </label>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {errorMsg}
        </div>
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {isWizardMode ? (
        <>
          {/* Stepper Indicator */}
          <div className="grid grid-cols-4 gap-2">
            {[
              { step: 1 as const, si: '1. කාර්යාල විස්තර', en: '1. Identity' },
              { step: 2 as const, si: '2. ලිපි ශීර්ෂය', en: '2. Letterhead' },
              { step: 3 as const, si: '3. වසම් හා සිතියම', en: '3. GNs & Map' },
              { step: 4 as const, si: '4. GAS හා සුරැකීම', en: '4. Sync & Save' },
            ].map((s) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setWizardStep(s.step)}
                className={`rounded-xl border px-2.5 py-2 text-center text-[11px] font-bold transition-all ${
                  wizardStep === s.step
                    ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                    : wizardStep > s.step
                      ? 'border-emerald-400/50 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200'
                      : 'border-violet-200 bg-white/70 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300'
                }`}
              >
                {pickLang(lang, s.si, s.en, s.en)}
              </button>
            ))}
          </div>

          <div className="min-h-[260px]">
            {wizardStep === 1 && renderStep1Identity()}
            {wizardStep === 2 && renderStep2Letterhead()}
            {wizardStep === 3 && renderStep3GnMapDrive()}
            {wizardStep === 4 && renderStep4SheetAndSave()}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-violet-200/70 pt-4 dark:border-amber-400/20">
            <div className="flex items-center gap-2">
              {onSkipWizard && (
                <button
                  type="button"
                  onClick={onSkipWizard}
                  className="rounded-xl border border-violet-300 px-3 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                >
                  {pickLang(lang, 'පසුව සකසන්න', 'பின்னர் அமைக்கவும்', 'Skip for now')}
                </button>
              )}
              {wizardStep > 1 && (
                <button
                  type="button"
                  onClick={() => setWizardStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                  className="inline-flex items-center gap-1 rounded-xl border border-violet-300 px-3 py-2 text-xs font-semibold text-violet-900 dark:border-violet-700 dark:text-amber-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {pickLang(lang, 'පෙර පියවර', 'முந்தையது', 'Back')}
                </button>
              )}
            </div>

            {wizardStep < 4 ? (
              <button
                type="button"
                onClick={() => setWizardStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
              >
                {pickLang(lang, 'ඊළඟ පියවර', 'அடுத்தது', 'Next Step')}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busySaving}
                onClick={() => void handleSubmit()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {busySaving
                  ? pickLang(lang, 'සුරකිමින්...', 'சேமிக்கிறது...', 'Saving...')
                  : pickLang(lang, 'සැකසුම් අවසන් කර පද්ධතිය අරඹන්න', 'சேமித்து தொடங்குக', 'Complete Setup & Save')}
              </button>
            )}
          </div>
        </>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
          <div className="royal-glass rounded-2xl p-5">
            <h4 className="mb-3 flex items-center gap-2 border-b border-violet-200/70 pb-2 text-sm font-bold text-violet-950 dark:border-amber-400/20 dark:text-amber-200">
              <Building2 className="h-4 w-4 text-violet-600 dark:text-amber-400" />
              {pickLang(lang, '1. කාර්යාල නාමය, ලිපිනය සහ සම්බන්ධතා', '1. அலுவலக விவரங்கள்', '1. Office Identity & Contact Information')}
            </h4>
            {renderStep1Identity()}
          </div>

          <div className="royal-glass rounded-2xl p-5">
            <h4 className="mb-3 flex items-center gap-2 border-b border-violet-200/70 pb-2 text-sm font-bold text-violet-950 dark:border-amber-400/20 dark:text-amber-200">
              <FileImage className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              {pickLang(lang, '2. නිල A4 ලිපි ශීර්ෂය (Letterhead)', '2. கடிதத் தலைப்பு', '2. Official A4 Letterhead Configuration')}
            </h4>
            {renderStep2Letterhead()}
          </div>

          <div className="royal-glass rounded-2xl p-5">
            <h4 className="mb-3 flex items-center gap-2 border-b border-violet-200/70 pb-2 text-sm font-bold text-violet-950 dark:border-amber-400/20 dark:text-amber-200">
              <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {pickLang(lang, '3. ග්‍රාම නිලධාරී වසම්, සිතියම හා Drive ෆෝල්ඩරය', '3. பிரிவுகள் & வரைபடம்', '3. GN Divisions, GIS Map & Google Drive')}
            </h4>
            {renderStep3GnMapDrive()}
          </div>

          <div className="royal-glass rounded-2xl p-5">
            <h4 className="mb-3 flex items-center gap-2 border-b border-violet-200/70 pb-2 text-sm font-bold text-violet-950 dark:border-amber-400/20 dark:text-amber-200">
              <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-amber-400" />
              {pickLang(lang, '4. Google Sheet සමමුහුර්තකරණය හා සුරැකීම', '4. ஒத்திசைவு & சேமிப்பு', '4. Apps Script Sync & Save')}
            </h4>
            {renderStep4SheetAndSave()}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-violet-200/70 pt-4 dark:border-amber-400/20">
              <button
                type="button"
                onClick={() => setForm(createDefaultMataraOfficeSettings())}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 px-3 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200 dark:hover:bg-violet-900/40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {pickLang(lang, 'මාතර පෙරනිමි සැකසුම් වෙත', 'மாத்தறை இயல்புநிலை', 'Reset to Matara Defaults')}
              </button>
              <button
                type="submit"
                disabled={busySaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {busySaving
                  ? pickLang(lang, 'සුරකිමින්...', 'சேமிக்கிறது...', 'Saving...')
                  : pickLang(lang, 'කාර්යාල සැකසුම් සුරකින්න', 'அமைப்புகளைச் சேமி', 'Save Office Settings')}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

interface OfficeSettingsTabProps {
  lang: Language;
  officeSettings: OfficeSettings;
  gasUrlInput: string;
  onGasUrlInputChange: (val: string) => void;
  onSyncFromGas?: () => Promise<void>;
  onSaveSettings: (
    next: OfficeSettings,
    options?: { clearLocalDemoData?: boolean }
  ) => Promise<void> | void;
  hasDemoRecords: boolean;
  onLaunchWizard: () => void;
}

export function OfficeSettingsView({
  lang,
  officeSettings,
  gasUrlInput,
  onGasUrlInputChange,
  onSyncFromGas,
  onSaveSettings,
  hasDemoRecords,
  onLaunchWizard,
}: OfficeSettingsTabProps) {
  return (
    <div className="space-y-5">
      <div className="royal-glass-gold flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-700 to-amber-600 text-white shadow-sm">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-violet-950 dark:text-amber-100">
              {pickLang(
                lang,
                'කාර්යාල සැකසුම් (Multi-Office System Admin Panel)',
                'அலுவலக அமைப்புகள் (System Admin)',
                'Divisional Secretariat Office Settings (System Admin)'
              )}
            </h3>
            <p className="mt-0.5 text-xs text-violet-800 dark:text-violet-200">
              {pickLang(
                lang,
                'මෙම ඇප් එක වෙනත් ඕනෑම ප්‍රාදේශීය ලේකම් කාර්යාලයකට ගැළපෙන පරිදි කාර්යාලයේ නම, ලිපි ශීර්ෂය (Letterhead), ග්‍රාම නිලධාරී වසම් සහ සිතියම මෙහිදී සකසා ගත හැක.',
                'இந்த செயலியை எந்தவொரு பிரதேச செயலகத்திற்கும் ஏற்ப அமைக்கலாம்.',
                'Customize office identity, trilingual branding, A4 letterhead, GN divisions, GIS map center, and Google Drive folder for any Divisional Secretariat.'
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLaunchWizard}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {pickLang(
            lang,
            'නව කාර්යාල Setup Wizard අරඹන්න',
            'Setup Wizard தொடங்குக',
            'Run New-Office Setup Wizard'
          )}
        </button>
      </div>

      <OfficeSettingsFormContent
        lang={lang}
        initialSettings={officeSettings}
        gasUrlInput={gasUrlInput}
        onGasUrlInputChange={onGasUrlInputChange}
        onSyncFromGas={onSyncFromGas}
        onSaveSettings={onSaveSettings}
        hasDemoRecords={hasDemoRecords}
      />
    </div>
  );
}

interface FirstTimeOfficeSetupModalProps {
  isOpen: boolean;
  lang: Language;
  initialSettings: OfficeSettings;
  gasUrlInput: string;
  onGasUrlInputChange: (val: string) => void;
  onSyncFromGas?: () => Promise<void>;
  onSaveSettings: (
    next: OfficeSettings,
    options?: { clearLocalDemoData?: boolean }
  ) => Promise<void> | void;
  hasDemoRecords: boolean;
  onClose: () => void;
}

export function FirstTimeOfficeSetupModal({
  isOpen,
  lang,
  initialSettings,
  gasUrlInput,
  onGasUrlInputChange,
  onSyncFromGas,
  onSaveSettings,
  hasDemoRecords,
  onClose,
}: FirstTimeOfficeSetupModalProps) {
  if (!isOpen) return null;

  const starterSettings: OfficeSettings = initialSettings.is_configured
    ? createBlankOfficeSettings()
    : initialSettings;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-violet-950/75 p-4 backdrop-blur-sm">
      <div className="royal-glass my-auto w-full max-w-4xl rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-amber-400/50">
              <img
                src="/assets/aistudio/images_7190501d.png"
                alt="ශ්‍රී ලංකා රාජ්‍ය ලාංඡනය"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-violet-950 dark:text-amber-100">
                {pickLang(
                  lang,
                  'ප්‍රාදේශීය ලේකම් කාර්යාල පළමු වර සැකසුම් විශාරදය (Setup Wizard)',
                  'அலுவலக முதன்மை அமைப்பு வழிகாட்டி',
                  'First-Time Divisional Secretariat Setup Wizard'
                )}
              </h3>
              <p className="text-[11px] text-violet-700 dark:text-violet-300">
                {pickLang(
                  lang,
                  'පියවර 4 කින් ඔබේ කාර්යාලයට ගැළපෙන පරිදි පද්ධතිය සකස් කරන්න',
                  '4 எளிய படிகளில் உங்கள் அலுவலகத்திற்கு ஏற்ப அமைக்கவும்',
                  'Configure this installation for your Divisional Secretariat in 4 quick steps'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-violet-700 hover:bg-violet-100 dark:text-amber-300 dark:hover:bg-violet-900/50"
            aria-label="Close setup wizard"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <OfficeSettingsFormContent
          lang={lang}
          initialSettings={starterSettings}
          gasUrlInput={gasUrlInput}
          onGasUrlInputChange={onGasUrlInputChange}
          onSyncFromGas={onSyncFromGas}
          onSaveSettings={async (next, opts) => {
            await onSaveSettings(next, opts);
            onClose();
          }}
          hasDemoRecords={hasDemoRecords}
          isWizardMode
          onSkipWizard={onClose}
        />
      </div>
    </div>
  );
}
