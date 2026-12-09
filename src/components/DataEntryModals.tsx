import React, { useMemo, useState } from 'react';
import { Calculator, Edit3, Plus, Printer, ShieldAlert, Sparkles, Trash2, X } from 'lucide-react';
import { pickLang, stageLabel } from '../i18n/labels';
import {
  ACQUISITION_STAGES,
  BI13_SUB_STATUSES,
  QUARTERLY_PODU_COLUMNS,
  computeSlaDueDate,
  generateNextParcelId,
  generateNextPersonId,
  resolveParcelPoduStatus,
  resolveSubStatusDef,
  stageToDefaultPodu,
  type AcquisitionStageCode,
  type BI13StatusOption,
  type LandAcquisitionDataset,
  type LandCompensation,
  type LandInterest,
  type LandParcel,
  type LandPayment,
  type LandPerson,
  type LandProject,
  type Language,
  type ProjectStatus,
} from '../types/landAcquisition';

export type CrudEntityType = 'project' | 'parcel' | 'person' | 'compensation' | 'interest' | 'payment';

export interface CrudModalTarget {
  entity: CrudEntityType;
  mode: 'create' | 'edit';
  parentProjectId?: string;
  parentParcelId?: string;
  record?: unknown;
}

interface DataEntryModalProps {
  target: CrudModalTarget | null;
  lang: Language;
  dataset: LandAcquisitionDataset;
  currentOfficerName: string;
  customGnDivisions: string[];
  customStatuses: BI13StatusOption[];
  onAddCustomGnDivision: (gnName: string) => void;
  onAddCustomStatus: (opt: BI13StatusOption) => void;
  onClose: () => void;
  onSaveProject: (proj: LandProject, mode: 'create' | 'edit') => void;
  onSaveParcel: (pcl: LandParcel, mode: 'create' | 'edit') => void;
  onSavePerson: (per: LandPerson, mode: 'create' | 'edit') => void;
  onSaveCompensation: (cmp: LandCompensation, mode: 'create' | 'edit') => void;
  onSaveInterest: (intr: LandInterest, mode: 'create' | 'edit') => void;
  onSavePayment: (pay: LandPayment, mode: 'create' | 'edit') => void;
}

const inputCls =
  'w-full rounded-xl border border-violet-200 bg-white/90 px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950/75 dark:text-white';
const labelCls = 'mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200';

export function DataEntryModal({
  target,
  lang,
  dataset,
  currentOfficerName,
  customGnDivisions,
  customStatuses,
  onAddCustomGnDivision,
  onAddCustomStatus,
  onClose,
  onSaveProject,
  onSaveParcel,
  onSavePerson,
  onSaveCompensation,
  onSaveInterest,
  onSavePayment,
}: DataEntryModalProps) {
  if (!target) return null;

  const gnOptions = Array.from(
    new Set([
      ...customGnDivisions,
      ...dataset.Land_projects.map((p) => p.gn_division?.trim()).filter(Boolean),
      ...dataset.land_parcel.map((p) => p.GnDivision?.trim()).filter(Boolean),
    ])
  ).sort();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-violet-950/60 p-4 backdrop-blur-sm">
      <div className="royal-glass my-auto w-full max-w-2xl rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
          <h3 className="text-base font-bold text-violet-950 dark:text-white">
            {target.entity === 'project' &&
              (target.mode === 'create'
                ? pickLang(lang, 'නව ඉඩම් අත්පත් ව්‍යාපෘතියක් එක් කරන්න', 'புதிய காணி சுவீகரிப்பு திட்டம்', 'Add New Acquisition Project')
                : pickLang(lang, 'ව්‍යාපෘති විස්තර සංස්කරණය', 'திட்ட விவரங்களைத் திருத்து', 'Edit Acquisition Project'))}
            {target.entity === 'parcel' &&
              (target.mode === 'create'
                ? pickLang(lang, 'නව බිම් කොටසක් (Lot) එක් කරන්න', 'புதிய காணித் துண்டு சேர்க்க', 'Add Land Parcel (Lot)')
                : pickLang(lang, 'බිම් කොටස සංස්කරණය', 'காணித் துண்டு திருத்து', 'Edit Land Parcel'))}
            {target.entity === 'person' &&
              (target.mode === 'create'
                ? pickLang(lang, 'හිමිකරු / අයිතිකරු එක් කරන්න', 'உரிமையாளர் சேர்க்க', 'Add Claimant / Landowner')
                : pickLang(lang, 'හිමිකරු විස්තර සංස්කරණය', 'உரிமையாளர் திருத்து', 'Edit Claimant / Landowner'))}
            {target.entity === 'compensation' &&
              (target.mode === 'create'
                ? pickLang(lang, 'තක්සේරු හා වන්දි දත්ත ඇතුළත් කරන්න', 'நட்டஈடு / மதிப்பீடு சேர்க்க', 'Add Compensation Valuation & Award')
                : pickLang(lang, 'වන්දි විස්තර සංස්කරණය', 'நட்டஈடு திருத்து', 'Edit Compensation Record'))}
            {target.entity === 'interest' &&
              (target.mode === 'create'
                ? pickLang(lang, 'ව්‍යවස්ථාපිත පොලී ගණනය හා ඇතුළත් කිරීම', 'சட்ட வட்டி கணக்கீடு & சேர்க்கை', 'Add Statutory Interest Record')
                : pickLang(lang, 'පොලී විස්තර සංස්කරණය', 'வட்டி திருத்து', 'Edit Interest Record'))}
            {target.entity === 'payment' &&
              (target.mode === 'create'
                ? pickLang(lang, 'නව ගෙවීම් වවුචරයක් ඇතුළත් කරන්න', 'புதிய கொடுப்பனவு சேர்க்க', 'Record Compensation / Interest Payment')
                : pickLang(lang, 'ගෙවීම් විස්තර සංස්කරණය', 'கொடுப்பனவு திருத்து', 'Edit Payment Record'))}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-violet-700 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-violet-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {target.entity === 'project' && (
          <ProjectForm
            lang={lang}
            mode={target.mode}
            initial={target.record as LandProject | undefined}
            dataset={dataset}
            gnOptions={gnOptions}
            onAddCustomGnDivision={onAddCustomGnDivision}
            onCancel={onClose}
            onSave={(proj) => {
              onSaveProject(proj, target.mode);
              onClose();
            }}
          />
        )}

        {target.entity === 'parcel' && (
          <ParcelForm
            lang={lang}
            mode={target.mode}
            initial={target.record as LandParcel | undefined}
            parentProjectId={target.parentProjectId}
            dataset={dataset}
            gnOptions={gnOptions}
            customStatuses={customStatuses}
            onAddCustomGnDivision={onAddCustomGnDivision}
            onAddCustomStatus={onAddCustomStatus}
            onCancel={onClose}
            onSave={(pcl) => {
              onSaveParcel(pcl, target.mode);
              onClose();
            }}
          />
        )}

        {target.entity === 'person' && (
          <PersonForm
            lang={lang}
            mode={target.mode}
            initial={target.record as LandPerson | undefined}
            parentParcelId={target.parentParcelId}
            dataset={dataset}
            onCancel={onClose}
            onSave={(per) => {
              onSavePerson(per, target.mode);
              onClose();
            }}
          />
        )}

        {target.entity === 'compensation' && (
          <CompensationForm
            lang={lang}
            mode={target.mode}
            initial={target.record as LandCompensation | undefined}
            parentParcelId={target.parentParcelId}
            dataset={dataset}
            onCancel={onClose}
            onSave={(cmp) => {
              onSaveCompensation(cmp, target.mode);
              onClose();
            }}
          />
        )}

        {target.entity === 'interest' && (
          <InterestForm
            lang={lang}
            mode={target.mode}
            initial={target.record as LandInterest | undefined}
            parentParcelId={target.parentParcelId}
            dataset={dataset}
            onCancel={onClose}
            onSave={(intr) => {
              onSaveInterest(intr, target.mode);
              onClose();
            }}
          />
        )}

        {target.entity === 'payment' && (
          <PaymentForm
            lang={lang}
            mode={target.mode}
            initial={target.record as LandPayment | undefined}
            parentParcelId={target.parentParcelId}
            dataset={dataset}
            currentOfficerName={currentOfficerName}
            onCancel={onClose}
            onSave={(pay) => {
              onSavePayment(pay, target.mode);
              onClose();
            }}
          />
        )}
      </div>
    </div>
  );
}

function GnDivisionPicker({
  lang,
  value,
  options,
  required,
  onChange,
  onAddNew,
}: {
  lang: Language;
  value: string;
  options: string[];
  required?: boolean;
  onChange: (val: string) => void;
  onAddNew: (name: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newGnName, setNewGnName] = useState('');

  const allOptions = useMemo(() => {
    const set = new Set(options);
    if (value?.trim()) set.add(value.trim());
    return Array.from(set).sort();
  }, [options, value]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <select
          required={required && !adding}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        >
          <option value="">
            — {pickLang(lang, 'GN වසම තෝරන්න', 'GN பிரிவைத் தேர்ந்தெடுக்கவும்', 'Select GN Division')} —
          </option>
          {allOptions.map((gn) => (
            <option key={gn} value={gn}>
              {gn}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          title={pickLang(lang, 'නව GN වසමක් එක් කරන්න', 'புதிய GN பிரிவு சேர்க்க', 'Add New GN Division')}
          className="shrink-0 rounded-xl border border-violet-300 bg-violet-50 px-2.5 py-2 text-[11px] font-bold text-violet-800 hover:bg-violet-100 dark:border-amber-400/30 dark:bg-violet-900/60 dark:text-amber-200"
        >
          + GN
        </button>
      </div>
      {adding && (
        <div className="flex items-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50/70 p-2 dark:border-amber-500/30 dark:bg-amber-950/35">
          <input
            type="text"
            value={newGnName}
            onChange={(e) => setNewGnName(e.target.value)}
            placeholder={pickLang(lang, 'නව GN වසමේ නම...', 'புதிய GN பிரிவு பெயர்...', 'New GN division name...')}
            className={inputCls}
          />
          <button
            type="button"
            onClick={() => {
              const clean = newGnName.trim();
              if (!clean) return;
              onAddNew(clean);
              onChange(clean);
              setNewGnName('');
              setAdding(false);
            }}
            className="shrink-0 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-[11px] font-bold text-white"
          >
            {pickLang(lang, 'එක් කරන්න', 'சேர்', 'Add')}
          </button>
        </div>
      )}
    </div>
  );
}

function ProjectForm({
  lang,
  mode,
  initial,
  dataset,
  gnOptions,
  onAddCustomGnDivision,
  onCancel,
  onSave,
}: {
  lang: Language;
  mode: 'create' | 'edit';
  initial?: LandProject;
  dataset: LandAcquisitionDataset;
  gnOptions: string[];
  onAddCustomGnDivision: (name: string) => void;
  onCancel: () => void;
  onSave: (p: LandProject) => void;
}) {
  const nextNum = dataset.Land_projects.length + 1;
  const [form, setForm] = useState<LandProject>(
    initial
      ? {
          ...initial,
          total_land_extent: initial.total_land_extent || '',
          remarks: initial.remarks || '',
        }
      : {
          id: `PRJ-${String(Date.now()).slice(-6)}`,
          project_code: `MTR/LND/L1/ACQUI/${4000 + nextNum}`,
          project_name: '',
          project_type: 'B1 - Public Infrastructure',
          location: 'Matara',
          start_date: new Date().toISOString().slice(0, 10),
          status: 'In Progress',
          created_at: new Date().toISOString(),
          project_description: '',
          divisional_secretariat: 'Matara',
          gn_division: gnOptions[0] || '',
          gazette_number: '',
          remarks: '',
          total_land_extent: '',
          requesting_institution: '',
          ministry_reference_number: '',
          applicant_institution_ref: '',
          acquisition_ref: '',
          data_entry_completed: true,
          data_entry_verified_date: new Date().toISOString().slice(0, 10),
        }
  );

  const duplicateGazette = useMemo(() => {
    if (!form.gazette_number.trim()) return null;
    return dataset.Land_projects.find(
      (p) => p.id !== form.id && p.gazette_number.toLowerCase() === form.gazette_number.trim().toLowerCase()
    );
  }, [dataset.Land_projects, form.gazette_number, form.id]);

  const statusList = useMemo(() => {
    const base = ['Pending', 'In Progress', 'Completed', 'On Hold'];
    if (form.status && !base.includes(form.status)) {
      return [form.status, ...base];
    }
    return base;
  }, [form.status]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const trimmedCode = form.project_code.trim();
        const existingWithCode = dataset.Land_projects.some(
          (p) => p.id === trimmedCode && p.id !== form.id
        );
        const finalId =
          mode === 'create'
            ? existingWithCode
              ? `${trimmedCode}-${String(Date.now()).slice(-4)}`
              : trimmedCode || form.id
            : form.id;
        onSave({ ...form, id: finalId, project_code: trimmedCode });
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ව්‍යාපෘති කේතය (Project Code)', 'திட்டக் குறியீடு', 'Project Code')}</label>
          <input
            required
            value={form.project_code}
            onChange={(e) => setForm({ ...form, project_code: e.target.value })}
            placeholder="MTR/LND/L1/ACQUI/..."
            className={`${inputCls} font-mono`}
          />
          {mode === 'create' && (
            <p className="mt-1 text-[10px] text-violet-700 dark:text-amber-300">
              {pickLang(
                lang,
                `නව බිම් කොටස්: ${form.project_code || 'CODE'}/L-1 ලෙස ස්වයංක්‍රීයව සෑදේ`,
                `காணிகள்: ${form.project_code || 'CODE'}/L-1 என உருவாக்கப்படும்`,
                `Parcels auto-generate as ${form.project_code || 'CODE'}/L-1`
              )}
            </p>
          )}
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>{pickLang(lang, 'ව්‍යාපෘති නාමය', 'திட்டப் பெயர்', 'Project Name')}</label>
          <input
            required
            value={form.project_name}
            onChange={(e) => setForm({ ...form, project_name: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ආකෘති වර්ගය (B1/B2/B3)', 'வகை (B1/B2/B3)', 'Project Type')}</label>
          <input
            value={form.project_type}
            onChange={(e) => setForm({ ...form, project_type: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ග්‍රාම නිලධාරී වසම (GN Division)', 'கிராம சேவகர் பிரிவு', 'GN Division')}</label>
          <GnDivisionPicker
            lang={lang}
            value={form.gn_division}
            options={gnOptions}
            onChange={(val) => setForm({ ...form, gn_division: val })}
            onAddNew={onAddCustomGnDivision}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</label>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
            className={inputCls}
          >
            {statusList.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ඉල්ලුම්කාර ආයතනය', 'கோரும் நிறுவனம்', 'Requesting Institution')}</label>
          <input
            value={form.requesting_institution}
            onChange={(e) => setForm({ ...form, requesting_institution: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'මුළු භූමි ප්‍රමාණය (Total Land Extent)', 'மொத்த காணி அளவு', 'Total Land Extent')}</label>
          <input
            value={form.total_land_extent || ''}
            onChange={(e) => setForm({ ...form, total_land_extent: e.target.value })}
            placeholder="0.45 ha / 0A-2R-15P"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගැසට් අංකය', 'வர்த்தமானி எண்', 'Gazette Number')}</label>
          <input
            value={form.gazette_number}
            onChange={(e) => setForm({ ...form, gazette_number: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </div>
      </div>

      {duplicateGazette && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            {pickLang(
              lang,
              `සමාන ගැසට් අංකයක් දැනටමත් ${duplicateGazette.project_code} හි ඇත.`,
              `இதே வர்த்தமானி எண் ${duplicateGazette.project_code} இல் உள்ளது.`,
              `Note: Matching gazette number already exists on ${duplicateGazette.project_code}.`
            )}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div>
          <label className={labelCls}>{pickLang(lang, 'අත්පත් යොමු අංකය', 'சுவீகரிப்பு குறிப்பு', 'Acquisition Ref')}</label>
          <input
            value={form.acquisition_ref}
            onChange={(e) => setForm({ ...form, acquisition_ref: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'අමාත්‍යාංශ යොමුව', 'அமைச்சு குறிப்பு', 'Ministry Ref')}</label>
          <input
            value={form.ministry_reference_number}
            onChange={(e) => setForm({ ...form, ministry_reference_number: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ස්ථානය (Location)', 'இடம்', 'Location')}</label>
          <input
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ආරම්භක දිනය', 'ஆரம்பத் திகதி', 'Start Date')}</label>
          <input
            type="date"
            value={form.start_date}
            onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ව්‍යාපෘති විස්තරය', 'திட்ட விவரம்', 'Project Description')}</label>
          <textarea
            rows={2}
            value={form.project_description}
            onChange={(e) => setForm({ ...form, project_description: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'සටහන් (Remarks)', 'குறிப்புகள் (Remarks)', 'Remarks')}</label>
          <textarea
            rows={2}
            value={form.remarks}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
            placeholder={pickLang(lang, 'අතිරේක සටහන් ඇතුළත් කරන්න...', 'கூடுதல் குறிப்புகள்...', 'Enter project remarks...')}
            className={inputCls}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-violet-300 px-4 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
        >
          {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
        </button>
        <button
          type="submit"
          className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-5 py-2 text-xs font-semibold text-white shadow-md hover:opacity-95"
        >
          {mode === 'create'
            ? pickLang(lang, 'ව්‍යාපෘතිය සුරකින්න', 'திட்டத்தைச் சேமி', 'Save Project')
            : pickLang(lang, 'වෙනස්කම් සුරකින්න', 'மாற்றங்களைச் சேமி', 'Update Project')}
        </button>
      </div>
    </form>
  );
}

function ParcelForm({
  lang,
  mode,
  initial,
  parentProjectId,
  dataset,
  gnOptions,
  customStatuses,
  onAddCustomGnDivision,
  onAddCustomStatus,
  onCancel,
  onSave,
}: {
  lang: Language;
  mode: 'create' | 'edit';
  initial?: LandParcel;
  parentProjectId?: string;
  dataset: LandAcquisitionDataset;
  gnOptions: string[];
  customStatuses: BI13StatusOption[];
  onAddCustomGnDivision: (name: string) => void;
  onAddCustomStatus: (opt: BI13StatusOption) => void;
  onCancel: () => void;
  onSave: (p: LandParcel) => void;
}) {
  const defaultProject =
    dataset.Land_projects.find((p) => p.id === (initial?.project_id || parentProjectId)) || dataset.Land_projects[0];
  const initialMatchedSub = resolveSubStatusDef(initial?.sub_status, initial?.current_status, customStatuses);

  const initialAutoParcelId = useMemo(() => {
    const code = defaultProject?.project_code || 'MTR-LA';
    return generateNextParcelId(code, dataset.land_parcel, defaultProject?.id);
  }, [defaultProject, dataset.land_parcel]);

  const extractLotSuffix = (parcelId: string): string => {
    const m = parcelId.match(/\/L-(\d+)$/i);
    return m ? `Lot ${m[1]}` : `Lot ${dataset.land_parcel.length + 1}`;
  };

  const [form, setForm] = useState<LandParcel>(
    initial
      ? {
          ...initial,
          parcel_id: initial.parcel_id || initial.id,
          project_code: initial.project_code || defaultProject?.project_code || '',
          sub_status: initial.sub_status || initialMatchedSub?.subStatusSi || '',
          podu_status: initial.podu_status || resolveParcelPoduStatus(initial, customStatuses),
          allowed_days: initial.allowed_days || initialMatchedSub?.allowedDays || 14,
          period_label: initial.period_label || initialMatchedSub?.periodLabelSi || 'සති 02',
        }
      : {
          id: initialAutoParcelId,
          parcel_id: initialAutoParcelId,
          parcel_number: initialAutoParcelId,
          project_id: parentProjectId || defaultProject?.id || '',
          project_code: defaultProject?.project_code || '',
          lotNo: extractLotSuffix(initialAutoParcelId),
          block: 'Block A',
          surveyPlan: '',
          village: defaultProject?.gn_division || '',
          GnDivision: defaultProject?.gn_division || '',
          land_extent: '',
          location: defaultProject?.location || 'Matara',
          acquisition_reference: defaultProject?.acquisition_ref || '',
          current_status: '03_SECTION_2',
          status_date: new Date().toISOString().slice(0, 10),
          created_at: new Date().toISOString(),
          gazette_reference_no: defaultProject?.gazette_number || '',
          preliminary_plan_no: '',
          sub_status: BI13_SUB_STATUSES[0].subStatusSi,
          podu_status: BI13_SUB_STATUSES[0].poduStatus,
          allowed_days: BI13_SUB_STATUSES[0].allowedDays,
          period_label: BI13_SUB_STATUSES[0].periodLabelSi,
        }
  );

  // New Custom Status Builder state
  const [showAddStatus, setShowAddStatus] = useState(false);
  const [newStatusLabel, setNewStatusLabel] = useState('');
  const [newStatusPodu, setNewStatusPodu] = useState<string>('17');
  const [newStatusStage, setNewStatusStage] = useState<AcquisitionStageCode>('14_SECTION_17_AWARD');
  const [newStatusDays, setNewStatusDays] = useState<number>(14);
  const [newStatusPeriod, setNewStatusPeriod] = useState<string>('සති 02');

  const allStatusCatalog = useMemo(() => [...customStatuses, ...BI13_SUB_STATUSES], [customStatuses]);

  const groupedSubStatuses = useMemo(() => {
    const groups = new Map<string, BI13StatusOption[]>();
    for (const item of allStatusCatalog) {
      const list = groups.get(item.poduGroupLabel) || [];
      list.push(item);
      groups.set(item.poduGroupLabel, list);
    }
    return Array.from(groups.entries());
  }, [allStatusCatalog]);

  const selectedSubOption = useMemo(
    () => resolveSubStatusDef(form.sub_status, form.current_status, customStatuses),
    [form.sub_status, form.current_status, customStatuses]
  );
  const activePodu = resolveParcelPoduStatus(form, customStatuses);
  const activeDays = form.allowed_days || selectedSubOption?.allowedDays || 14;
  const activePeriodLabel = form.period_label || selectedSubOption?.periodLabelSi || 'සති 02';
  const computedDueDate = computeSlaDueDate(form.status_date, activeDays);

  const handleProjectSelectionChange = (nextProjId: string) => {
    const pr = dataset.Land_projects.find((p) => p.id === nextProjId);
    if (!pr) {
      setForm({ ...form, project_id: nextProjId });
      return;
    }
    if (mode === 'create') {
      const nextPid = generateNextParcelId(pr.project_code, dataset.land_parcel, pr.id);
      setForm({
        ...form,
        project_id: pr.id,
        project_code: pr.project_code,
        id: nextPid,
        parcel_id: nextPid,
        parcel_number: nextPid,
        lotNo: extractLotSuffix(nextPid),
        GnDivision: pr.gn_division || form.GnDivision,
        village: pr.gn_division || form.village,
        acquisition_reference: pr.acquisition_ref || form.acquisition_reference,
        gazette_reference_no: pr.gazette_number || form.gazette_reference_no,
      });
    } else {
      setForm({
        ...form,
        project_id: pr.id,
        project_code: pr.project_code,
      });
    }
  };

  const handleCreateCustomStatus = () => {
    const clean = newStatusLabel.trim();
    if (!clean) return;
    const opt: BI13StatusOption = {
      id: `CUSTOM-${Date.now()}`,
      poduStatus: newStatusPodu,
      poduGroupLabel: `නව තත්ත්වයන් · පොදු ${newStatusPodu}`,
      subStatusSi: clean,
      stageCode: newStatusStage,
      allowedDays: Math.max(1, Number(newStatusDays || 14)),
      periodLabelSi: newStatusPeriod.trim() || `${newStatusDays} දින`,
    };
    onAddCustomStatus(opt);
    setForm({
      ...form,
      sub_status: opt.subStatusSi,
      podu_status: opt.poduStatus,
      current_status: opt.stageCode,
      allowed_days: opt.allowedDays,
      period_label: opt.periodLabelSi,
    });
    setNewStatusLabel('');
    setShowAddStatus(false);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          ...form,
          parcel_id: form.parcel_id || form.id,
        });
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'අදාළ ව්‍යාපෘතිය', 'தொடர்புடைய திட்டம்', 'Project')}</label>
          <select
            value={form.project_id}
            onChange={(e) => handleProjectSelectionChange(e.target.value)}
            className={inputCls}
          >
            {dataset.Land_projects.map((pr) => (
              <option key={pr.id} value={pr.id}>
                {pr.project_code} · {pr.project_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>
            {pickLang(lang, 'බිම් කොටස් ID / අංකය (parcel_id)', 'காணித் துண்டு ID', 'Parcel ID / Number')}
          </label>
          <input
            required
            value={form.parcel_id || form.parcel_number}
            onChange={(e) =>
              setForm({
                ...form,
                parcel_id: e.target.value,
                parcel_number: e.target.value,
                ...(mode === 'create' ? { id: e.target.value } : {}),
              })
            }
            className={`${inputCls} font-mono`}
          />
          {mode === 'create' && (
            <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
              <Sparkles className="h-3 w-3" />
              {pickLang(
                lang,
                `Auto-generated: ${form.project_code || 'Project'}/L-N (පවතින ID වෙනස් නොකර ඊළඟ අංකය)`,
                'தானியங்கி அடுத்த இலக்கம்',
                'Auto-sequenced after existing IDs'
              )}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'කැබලි අංකය (Lot)', 'துண்டு (Lot No)', 'Lot No')}</label>
          <input required value={form.lotNo} onChange={(e) => setForm({ ...form, lotNo: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'බ්ලොක් / කොටස', 'பிளாக்', 'Block')}</label>
          <input value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ඉඩමේ ප්‍රමාණය', 'காணி அளவு', 'Land Extent (e.g. 0A-0R-14.5P)')}</label>
          <input required value={form.land_extent} onChange={(e) => setForm({ ...form, land_extent: e.target.value })} className={inputCls} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'මැනුම් පිඹුරු අංකය', 'அளவைப் பட எண்', 'Survey Plan')}</label>
          <input value={form.surveyPlan} onChange={(e) => setForm({ ...form, surveyPlan: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'මූලික පිඹුරු අංකය (PP)', 'ஆரம்பப் பட எண் (PP)', 'Preliminary Plan No')}</label>
          <input value={form.preliminary_plan_no} onChange={(e) => setForm({ ...form, preliminary_plan_no: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ග්‍රාම නිලධාරී වසම (GN Division)', 'கிராம சேவகர் பிரிவு', 'GN Division')}</label>
          <GnDivisionPicker
            lang={lang}
            value={form.GnDivision}
            options={gnOptions}
            onChange={(val) => setForm({ ...form, GnDivision: val })}
            onAddNew={onAddCustomGnDivision}
          />
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(
              lang,
              'බි - 13 උප තත්ත්වය (Form බි-13 / Custom Status)',
              'படிவம் பி-13 துணை நிலை',
              'Form බි - 13 / Custom Sub-Status'
            )}
          </label>
          <button
            type="button"
            onClick={() => setShowAddStatus((v) => !v)}
            className="text-[11px] font-bold text-violet-700 hover:underline dark:text-amber-300"
          >
            + {pickLang(lang, 'නව තත්ත්වයක් (Status) එක් කරන්න', 'புதிய நிலை சேர்', 'Add New Status')}
          </button>
        </div>

        <select
          value={selectedSubOption?.id || ''}
          onChange={(e) => {
            const opt = allStatusCatalog.find((s) => s.id === e.target.value);
            if (!opt) return;
            setForm({
              ...form,
              sub_status: opt.subStatusSi,
              podu_status: opt.poduStatus,
              current_status: opt.stageCode,
              allowed_days: opt.allowedDays,
              period_label: opt.periodLabelSi,
            });
          }}
          className={inputCls}
        >
          <option value="">— {pickLang(lang, 'උප තත්ත්වය තෝරන්න', 'துணை நிலையைத் தேர்ந்தெடுக்கவும்', 'Select Form බි-13 Sub-Status')} —</option>
          {groupedSubStatuses.map(([groupLabel, options]) => (
            <optgroup key={groupLabel} label={groupLabel}>
              {options.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.subStatusSi} [{opt.periodLabelSi}]
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        {showAddStatus && (
          <div className="mt-2 space-y-2 rounded-xl border border-amber-300/70 bg-amber-50/75 p-3 dark:border-amber-500/30 dark:bg-amber-950/35">
            <p className="text-[11px] font-bold text-violet-950 dark:text-amber-200">
              {pickLang(
                lang,
                'Subject Officer: නව Status / අදියරක් එක් කරන්න',
                'புதிய நிலை (Status) சேர்க்கவும்',
                'Subject Officer: Define New Acquisition Status'
              )}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={newStatusLabel}
                onChange={(e) => setNewStatusLabel(e.target.value)}
                placeholder={pickLang(lang, 'නව තත්ත්වයේ නම (උදා: 17 වන්දි ගෙවීමට අනුමත කළා)', 'புதிய நிலை பெயர்...', 'New status label...')}
                className={inputCls}
              />
              <select
                value={newStatusStage}
                onChange={(e) => setNewStatusStage(e.target.value as AcquisitionStageCode)}
                className={inputCls}
              >
                {ACQUISITION_STAGES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.stepNo}. {stageLabel(lang, st)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={newStatusPodu}
                onChange={(e) => setNewStatusPodu(e.target.value)}
                className={inputCls}
              >
                {QUARTERLY_PODU_COLUMNS.map((col) => (
                  <option key={col} value={col}>
                    පොදු {col}
                  </option>
                ))}
                <option value="වෙනත්">වෙනත්</option>
              </select>
              <input
                type="number"
                min={1}
                value={newStatusDays}
                onChange={(e) => {
                  const d = Number(e.target.value || 14);
                  setNewStatusDays(d);
                  setNewStatusPeriod(d >= 28 ? 'මාස 01' : d >= 21 ? 'සති 03' : 'සති 02');
                }}
                placeholder="Days (14)"
                className={`${inputCls} font-mono`}
              />
              <button
                type="button"
                onClick={handleCreateCustomStatus}
                className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                {pickLang(lang, 'සුරකින්න', 'சேர்', 'Save Status')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Left Podu Status & Right Time Period + Calculated Alert Due Date */}
      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-violet-200/80 bg-violet-50/75 p-3 sm:grid-cols-2 dark:border-amber-400/25 dark:bg-violet-950/60">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
            {pickLang(lang, 'වම් පස · අදාළ පොදු තත්ත්වය (Podu Status)', 'இடது · பொது நிலை (Podu)', 'Left · Podu Status')}
          </p>
          <p className="mt-1 inline-flex items-center rounded-lg bg-violet-700 px-2.5 py-1 font-mono text-xs font-bold text-white dark:bg-amber-500 dark:text-violet-950">
            පොදු {activePodu}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
            {pickLang(lang, 'දකුණු පස · කාලසීමාව සහ Alert දිනය', 'வலது · கால அளவு & Alert திகதி', 'Right · SLA Period & Alert Date')}
          </p>
          <p className="mt-1 text-xs font-bold text-rose-700 tabular-nums dark:text-amber-300">
            {activePeriodLabel} ({activeDays} {pickLang(lang, 'දින', 'நாட்கள்', 'days')}) · Alert: {computedDueDate}
          </p>
          {selectedSubOption?.optionalNote && (
            <p className="mt-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-200">
              {selectedSubOption.optionalNote}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'වත්මන් නීතිමය අදියර', 'தற்போதைய சட்ட நிலை', 'Current Legal Stage')}</label>
          <select
            value={form.current_status}
            onChange={(e) => {
              const nextCode = e.target.value as AcquisitionStageCode;
              const stageMeta = ACQUISITION_STAGES.find((s) => s.code === nextCode);
              setForm({
                ...form,
                current_status: nextCode,
                podu_status: form.sub_status ? form.podu_status : stageToDefaultPodu(nextCode),
                allowed_days: form.sub_status ? form.allowed_days : stageMeta?.defaultAllowedDays || 14,
              });
            }}
            className={inputCls}
          >
            {ACQUISITION_STAGES.map((st) => (
              <option key={st.code} value={st.code}>
                {st.stepNo}. {stageLabel(lang, st)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්ව දිනය', 'நிலைத் திகதி', 'Status Date')}</label>
          <input type="date" value={form.status_date} onChange={(e) => setForm({ ...form, status_date: e.target.value })} className={inputCls} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-violet-300 px-4 py-2 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200">
          {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
        </button>
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-5 py-2 text-xs font-semibold text-white shadow-md">
          {mode === 'create' ? pickLang(lang, 'සුරකින්න', 'சேமி', 'Save Parcel') : pickLang(lang, 'යාවත්කාලීන කරන්න', 'புதுப்பி', 'Update Parcel')}
        </button>
      </div>
    </form>
  );
}

function PersonForm({
  lang,
  mode,
  initial,
  parentParcelId,
  dataset,
  onCancel,
  onSave,
}: {
  lang: Language;
  mode: 'create' | 'edit';
  initial?: LandPerson;
  parentParcelId?: string;
  dataset: LandAcquisitionDataset;
  onCancel: () => void;
  onSave: (p: LandPerson) => void;
}) {
  const defaultParcel =
    dataset.land_parcel.find((pcl) => pcl.id === (initial?.parcel_id || parentParcelId)) || dataset.land_parcel[0];
  const defaultProj = dataset.Land_projects.find((pr) => pr.id === defaultParcel?.project_id);
  const initialAutoPersonalId = generateNextPersonId(
    defaultParcel?.parcel_id || defaultParcel?.id || '',
    dataset.Land_person
  );

  const [form, setForm] = useState<LandPerson>(
    initial
      ? {
          ...initial,
          personal_id: initial.personal_id || initial.person_id || initial.id,
          person_id: initial.person_id || initial.personal_id || initial.id,
          project_code: initial.project_code || defaultParcel?.project_code || defaultProj?.project_code || '',
          project_name: initial.project_name || defaultProj?.project_name || '',
        }
      : {
          id: initialAutoPersonalId,
          personal_id: initialAutoPersonalId,
          person_id: initialAutoPersonalId,
          project_code: defaultParcel?.project_code || defaultProj?.project_code || '',
          project_name: defaultProj?.project_name || '',
          parcel_id: defaultParcel?.id || '',
          person_name: '',
          nic_number: '',
          address: '',
          contact_number: '',
          current_status: 'ACTIVE',
          status_date: new Date().toISOString().slice(0, 10),
          created_at: new Date().toISOString(),
          ownership_type: 'Sole Owner',
          ownership_share: '100%',
        }
  );

  const handleParcelChange = (nextParcelId: string) => {
    const pcl = dataset.land_parcel.find((p) => p.id === nextParcelId);
    const pr = dataset.Land_projects.find((x) => x.id === pcl?.project_id);
    if (mode === 'create') {
      const nextPersonId = generateNextPersonId(pcl?.parcel_id || pcl?.id || nextParcelId, dataset.Land_person);
      setForm({
        ...form,
        parcel_id: nextParcelId,
        id: nextPersonId,
        personal_id: nextPersonId,
        person_id: nextPersonId,
        project_code: pcl?.project_code || pr?.project_code || '',
        project_name: pr?.project_name || '',
      });
    } else {
      setForm({
        ...form,
        parcel_id: nextParcelId,
        project_code: pcl?.project_code || pr?.project_code || form.project_code,
        project_name: pr?.project_name || form.project_name,
      });
    }
  };

  const nicMatches = useMemo(() => {
    if (!form.nic_number.trim()) return [];
    return dataset.Land_person.filter(
      (p) => p.id !== form.id && p.nic_number.toLowerCase() === form.nic_number.trim().toLowerCase()
    );
  }, [dataset.Land_person, form.nic_number, form.id]);

  const ownershipChoices = useMemo(() => {
    const base = ['Sole Owner', 'Co-Owner', 'Heir', 'Mortgagee', 'Lessee', 'Tenant'];
    if (form.ownership_type && !base.includes(form.ownership_type)) {
      return [form.ownership_type, ...base];
    }
    return base;
  }, [form.ownership_type]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const pid = (form.personal_id || form.id).trim();
        onSave({
          ...form,
          personal_id: pid,
          person_id: pid,
          ...(mode === 'create' ? { id: pid } : {}),
        });
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'බිම් කොටස (Parcel)', 'காணித் துண்டு', 'Parcel')}</label>
          <select value={form.parcel_id} onChange={(e) => handleParcelChange(e.target.value)} className={inputCls}>
            {dataset.land_parcel.map((pcl) => (
              <option key={pcl.id} value={pcl.id}>
                {pcl.parcel_id || pcl.parcel_number} · {pcl.GnDivision}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'හිමිකරු ID (personal_id)', 'உரிமையாளர் ID', 'Personal ID')}</label>
          <input
            required
            value={form.personal_id || form.id}
            onChange={(e) =>
              setForm({
                ...form,
                personal_id: e.target.value,
                person_id: e.target.value,
                ...(mode === 'create' ? { id: e.target.value } : {}),
              })
            }
            className={`${inputCls} font-mono`}
          />
          {mode === 'create' && (
            <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
              <Sparkles className="h-3 w-3" />
              {pickLang(
                lang,
                'parcel_id අනුව පවතින P-අංක වලින් පසු අංකය ස්වයංක්‍රීයව ලබාදී ඇත',
                'தானியங்கி அடுத்த P-இலக்கம்',
                'Auto-sequenced after existing P-numbers'
              )}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'හිමිකරුගේ නම', 'உரிமையாளர் பெயர்', 'Claimant Full Name')}</label>
          <input required value={form.person_name} onChange={(e) => setForm({ ...form, person_name: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'NIC අංකය', 'NIC எண்', 'NIC Number')}</label>
          <input required value={form.nic_number} onChange={(e) => setForm({ ...form, nic_number: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'දුරකථන අංකය', 'தொலைபேசி', 'Contact Number')}</label>
          <input value={form.contact_number} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'හිමිකම් වර්ගය', 'உரிமை வகை', 'Ownership Type')}</label>
          <select
            value={form.ownership_type}
            onChange={(e) => setForm({ ...form, ownership_type: e.target.value })}
            className={inputCls}
          >
            {ownershipChoices.map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්වය (current_status)', 'நிலை', 'Status')}</label>
          <input
            value={form.current_status}
            onChange={(e) => setForm({ ...form, current_status: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      {nicMatches.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            {pickLang(
              lang,
              `මෙම NIC අංකය වෙනත් බිම් කොටස් ${nicMatches.length} ක ද සටහන් වී ඇත (හිමිකම් හරස් පරීක්ෂාව).`,
              `இந்த NIC எண் மேலும் ${nicMatches.length} காணிகளில் பதிவு செய்யப்பட்டுள்ளது.`,
              `Smart Cross-Check: This NIC already appears on ${nicMatches.length} other parcel record(s).`
            )}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className={labelCls}>{pickLang(lang, 'ලිපිනය', 'முகவரி', 'Address')}</label>
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'හිමිකම් කොටස', 'பங்கு', 'Ownership Share')}</label>
          <input value={form.ownership_share} onChange={(e) => setForm({ ...form, ownership_share: e.target.value })} className={inputCls} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-violet-300 px-4 py-2 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200">
          {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
        </button>
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-5 py-2 text-xs font-semibold text-white shadow-md">
          {mode === 'create' ? pickLang(lang, 'හිමිකරු සුරකින්න', 'உரிமையாளரைச் சேமி', 'Save Claimant') : pickLang(lang, 'යාවත්කාලීන කරන්න', 'புதுப்பி', 'Update Claimant')}
        </button>
      </div>
    </form>
  );
}

function CompensationForm({
  lang,
  mode,
  initial,
  parentParcelId,
  dataset,
  onCancel,
  onSave,
}: {
  lang: Language;
  mode: 'create' | 'edit';
  initial?: LandCompensation;
  parentParcelId?: string;
  dataset: LandAcquisitionDataset;
  onCancel: () => void;
  onSave: (c: LandCompensation) => void;
}) {
  const parcelId = initial?.parcel_id || parentParcelId || dataset.land_parcel[0]?.id || '';
  const initialParcel = dataset.land_parcel.find((p) => p.id === parcelId);
  const initialProject = dataset.Land_projects.find((pr) => pr.id === initialParcel?.project_id);
  const parcelPersons = dataset.Land_person.filter((per) => per.parcel_id === parcelId);
  const [form, setForm] = useState<LandCompensation>(
    initial
      ? {
          ...initial,
          project_code: initial.project_code || initialParcel?.project_code || initialProject?.project_code || '',
          project_name: initial.project_name || initialProject?.project_name || '',
          personal_id: initial.personal_id || parcelPersons[0]?.personal_id || initial.person_id,
        }
      : {
          id: `CMP-${String(Date.now()).slice(-6)}`,
          project_code: initialParcel?.project_code || initialProject?.project_code || '',
          project_name: initialProject?.project_name || '',
          parcel_id: parcelId,
          personal_id: parcelPersons[0]?.personal_id || parcelPersons[0]?.id || '',
          person_id: parcelPersons[0]?.id || '',
          compensation_amount: 0,
          current_status: 'Awarded',
          status_date: new Date().toISOString().slice(0, 10),
          voucher_number: '',
          payment_date: '',
          notes: '',
          created_at: new Date().toISOString(),
          valuation_date: new Date().toISOString().slice(0, 10),
          land_value: 0,
          building_value: 0,
          crop_value: 0,
          other_approved: 0,
        }
  );

  const compStatuses = useMemo(() => {
    const base = [
      'Pending Valuation',
      'Awarded',
      'SECTION_17_COMPENSATION_DECLARED',
      'SECTION_17_COMPENSATION_ISSUED',
      'Partially Paid',
      'Paid',
      'Deposited in Court',
    ];
    if (form.current_status && !base.includes(form.current_status)) {
      return [form.current_status, ...base];
    }
    return base;
  }, [form.current_status]);

  const autoSum = form.land_value + form.building_value + form.crop_value + form.other_approved;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const selParcel = dataset.land_parcel.find((p) => p.id === form.parcel_id);
        const selProj = dataset.Land_projects.find((pr) => pr.id === selParcel?.project_id);
        const selPerson = dataset.Land_person.find((per) => per.id === form.person_id || per.personal_id === form.person_id);
        onSave({
          ...form,
          project_code: form.project_code || selParcel?.project_code || selProj?.project_code || '',
          project_name: form.project_name || selProj?.project_name || '',
          personal_id: selPerson?.personal_id || form.personal_id || form.person_id,
          compensation_amount: form.compensation_amount || autoSum,
        });
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'බිම් කොටස', 'காணித் துண்டு', 'Parcel')}</label>
          <select
            value={form.parcel_id}
            onChange={(e) => {
              const nextPcl = dataset.land_parcel.find((p) => p.id === e.target.value);
              const nextProj = dataset.Land_projects.find((pr) => pr.id === nextPcl?.project_id);
              const firstOwner = dataset.Land_person.find((per) => per.parcel_id === e.target.value);
              setForm({
                ...form,
                parcel_id: e.target.value,
                project_code: nextPcl?.project_code || nextProj?.project_code || form.project_code,
                project_name: nextProj?.project_name || form.project_name,
                person_id: firstOwner?.id || '',
                personal_id: firstOwner?.personal_id || firstOwner?.id || '',
              });
            }}
            className={inputCls}
          >
            {dataset.land_parcel.map((pcl) => (
              <option key={pcl.id} value={pcl.id}>
                {pcl.parcel_id || pcl.parcel_number}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'හිමිකරු', 'உரிமையாளர்', 'Claimant')}</label>
          <select
            value={form.person_id}
            onChange={(e) => {
              const per = dataset.Land_person.find((x) => x.id === e.target.value);
              setForm({
                ...form,
                person_id: e.target.value,
                personal_id: per?.personal_id || e.target.value,
              });
            }}
            className={inputCls}
          >
            <option value="">— Select —</option>
            {dataset.Land_person.filter((p) => p.parcel_id === form.parcel_id).map((per) => (
              <option key={per.id} value={per.id}>
                {per.person_name} ({per.personal_id || per.nic_number})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ඉඩම් වටිනාකම', 'காணி மதிப்பு', 'Land Value (LKR)')}</label>
          <input
            type="number"
            min={0}
            value={form.land_value}
            onChange={(e) => {
              const v = Number(e.target.value || 0);
              setForm({ ...form, land_value: v, compensation_amount: v + form.building_value + form.crop_value + form.other_approved });
            }}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගොඩනැගිලි', 'கட்டிடம்', 'Building Value')}</label>
          <input
            type="number"
            min={0}
            value={form.building_value}
            onChange={(e) => {
              const v = Number(e.target.value || 0);
              setForm({ ...form, building_value: v, compensation_amount: form.land_value + v + form.crop_value + form.other_approved });
            }}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'බෝග හා ගස්', 'பயிர் மதிப்பு', 'Crop Value')}</label>
          <input
            type="number"
            min={0}
            value={form.crop_value}
            onChange={(e) => {
              const v = Number(e.target.value || 0);
              setForm({ ...form, crop_value: v, compensation_amount: form.land_value + form.building_value + v + form.other_approved });
            }}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වෙනත් අනුමත', 'ஏனையவை', 'Other Approved')}</label>
          <input
            type="number"
            min={0}
            value={form.other_approved}
            onChange={(e) => {
              const v = Number(e.target.value || 0);
              setForm({ ...form, other_approved: v, compensation_amount: form.land_value + form.building_value + form.crop_value + v });
            }}
            className={`${inputCls} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'මුළු වන්දි මුදල (LKR)', 'மொத்த நட்டஈடு (LKR)', 'Total Compensation (LKR)')}</label>
          <input
            type="number"
            required
            value={form.compensation_amount}
            onChange={(e) => setForm({ ...form, compensation_amount: Number(e.target.value || 0) })}
            className={`${inputCls} font-mono font-bold`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</label>
          <select
            value={form.current_status}
            onChange={(e) => setForm({ ...form, current_status: e.target.value })}
            className={inputCls}
          >
            {compStatuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වවුචර් අංකය', 'வவுச்சர் எண்', 'Voucher Number')}</label>
          <input value={form.voucher_number} onChange={(e) => setForm({ ...form, voucher_number: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'තක්සේරු දිනය', 'மதிப்பீட்டுத் திகதி', 'Valuation Date')}</label>
          <input type="date" value={form.valuation_date} onChange={(e) => setForm({ ...form, valuation_date: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගෙවූ දිනය', 'கொடுப்பனவுத் திகதி', 'Payment Date')}</label>
          <input type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'සටහන්', 'குறிப்புகள்', 'Notes')}</label>
          <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-violet-300 px-4 py-2 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200">
          {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
        </button>
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-5 py-2 text-xs font-semibold text-white shadow-md">
          {mode === 'create' ? pickLang(lang, 'වන්දි සුරකින්න', 'நட்டஈட்டைச் சேமி', 'Save Compensation') : pickLang(lang, 'යාවත්කාලීන කරන්න', 'புதுப்பி', 'Update Compensation')}
        </button>
      </div>
    </form>
  );
}

function InterestForm({
  lang,
  mode,
  initial,
  parentParcelId,
  dataset,
  onCancel,
  onSave,
}: {
  lang: Language;
  mode: 'create' | 'edit';
  initial?: LandInterest;
  parentParcelId?: string;
  dataset: LandAcquisitionDataset;
  onCancel: () => void;
  onSave: (i: LandInterest) => void;
}) {
  const parcelId = initial?.parcel_id || parentParcelId || dataset.land_parcel[0]?.id || '';
  const initialParcel = dataset.land_parcel.find((p) => p.id === parcelId);
  const initialProject = dataset.Land_projects.find((pr) => pr.id === initialParcel?.project_id);
  const parcelComp = dataset.land_compensation.find((c) => c.parcel_id === parcelId);
  const firstOwner = dataset.Land_person.find((p) => p.parcel_id === parcelId);
  const [principalLkr, setPrincipalLkr] = useState<number>(parcelComp?.compensation_amount || 1000000);

  const [form, setForm] = useState<LandInterest>(
    initial
      ? {
          ...initial,
          project_code: initial.project_code || initialParcel?.project_code || initialProject?.project_code || '',
          project_name: initial.project_name || initialProject?.project_name || '',
          personal_id: initial.personal_id || firstOwner?.personal_id || initial.person_id,
          compensation_amount: initial.compensation_amount ?? initial.interest_amount,
        }
      : {
          id: `INT-${String(Date.now()).slice(-6)}`,
          project_code: initialParcel?.project_code || initialProject?.project_code || '',
          project_name: initialProject?.project_name || '',
          parcel_id: parcelId,
          personal_id: firstOwner?.personal_id || firstOwner?.id || '',
          person_id: firstOwner?.id || '',
          compensation_amount: 0,
          interest_period_from: '2025-01-01',
          interest_period_to: new Date().toISOString().slice(0, 10),
          interest_rate: 7,
          interest_amount: 0,
          current_status: 'Calculated',
          status_date: new Date().toISOString().slice(0, 10),
          voucher_number: '',
          payment_date: '',
          notes: '',
          created_at: new Date().toISOString(),
          valuation_date: new Date().toISOString().slice(0, 10),
          land_value: 0,
          building_value: 0,
          crop_value: 0,
          other_approved: 0,
        }
  );

  const interestStatuses = useMemo(() => {
    const base = [
      'Pending',
      'Calculated',
      'Approved',
      'Paid',
      'SECTION_17_COMPENSATION_DECLARED',
      'SECTION_17_COMPENSATION_ISSUED',
    ];
    if (form.current_status && !base.includes(form.current_status)) {
      return [form.current_status, ...base];
    }
    return base;
  }, [form.current_status]);

  const handleAutoComputeInterest = () => {
    const fromMs = Date.parse(form.interest_period_from);
    const toMs = Date.parse(form.interest_period_to);
    if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) return;
    const days = Math.round((toMs - fromMs) / 86400000);
    const computed = Math.round(principalLkr * (form.interest_rate / 100) * (days / 365));
    setForm((prev) => ({
      ...prev,
      interest_amount: computed,
      compensation_amount: computed,
      notes: `Auto-computed (${days} days @ ${form.interest_rate}% p.a. on LKR ${principalLkr.toLocaleString()})`,
    }));
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const selParcel = dataset.land_parcel.find((p) => p.id === form.parcel_id);
        const selProj = dataset.Land_projects.find((pr) => pr.id === selParcel?.project_id);
        const selPerson = dataset.Land_person.find((per) => per.id === form.person_id || per.personal_id === form.person_id);
        onSave({
          ...form,
          project_code: form.project_code || selParcel?.project_code || selProj?.project_code || '',
          project_name: form.project_name || selProj?.project_name || '',
          personal_id: selPerson?.personal_id || form.personal_id || form.person_id,
          compensation_amount: form.interest_amount,
        });
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'බිම් කොටස', 'காணித் துண்டு', 'Parcel')}</label>
          <select
            value={form.parcel_id}
            onChange={(e) => {
              const nextPcl = dataset.land_parcel.find((p) => p.id === e.target.value);
              const nextProj = dataset.Land_projects.find((pr) => pr.id === nextPcl?.project_id);
              const nextOwner = dataset.Land_person.find((per) => per.parcel_id === e.target.value);
              setForm({
                ...form,
                parcel_id: e.target.value,
                project_code: nextPcl?.project_code || nextProj?.project_code || form.project_code,
                project_name: nextProj?.project_name || form.project_name,
                person_id: nextOwner?.id || '',
                personal_id: nextOwner?.personal_id || nextOwner?.id || '',
              });
            }}
            className={inputCls}
          >
            {dataset.land_parcel.map((pcl) => (
              <option key={pcl.id} value={pcl.id}>
                {pcl.parcel_id || pcl.parcel_number}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'හිමිකරු', 'உரிமையாளர்', 'Claimant')}</label>
          <select
            value={form.person_id}
            onChange={(e) => {
              const per = dataset.Land_person.find((x) => x.id === e.target.value);
              setForm({
                ...form,
                person_id: e.target.value,
                personal_id: per?.personal_id || e.target.value,
              });
            }}
            className={inputCls}
          >
            <option value="">— Select —</option>
            {dataset.Land_person.filter((p) => p.parcel_id === form.parcel_id).map((per) => (
              <option key={per.id} value={per.id}>
                {per.person_name} ({per.personal_id || per.nic_number})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'මූලික වන්දි මුදල (ගණනය සඳහා)', 'அடிப்படை நட்டஈடு (கணக்கீட்டிற்கு)', 'Principal Award (Calculator)')}</label>
          <input
            type="number"
            value={principalLkr}
            onChange={(e) => setPrincipalLkr(Number(e.target.value || 0))}
            className={`${inputCls} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'සිට / තක්සේරු දිනය', 'தொடக்கம்', 'Period From / Valuation Date')}</label>
          <input
            type="date"
            value={form.interest_period_from}
            onChange={(e) => setForm({ ...form, interest_period_from: e.target.value, valuation_date: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'දක්වා (දිනය)', 'முடிவு', 'Period To')}</label>
          <input
            type="date"
            value={form.interest_period_to}
            onChange={(e) => setForm({ ...form, interest_period_to: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'පොලී අනුපාතය (%)', 'வட்டி வீதம் (%)', 'Annual Rate (%)')}</label>
          <input
            type="number"
            step="0.1"
            value={form.interest_rate}
            onChange={(e) => setForm({ ...form, interest_rate: Number(e.target.value || 0) })}
            className={`${inputCls} font-mono`}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/70 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-950/35">
        <span className="text-xs font-medium text-amber-950 dark:text-amber-200">
          {pickLang(
            lang,
            'ස්මාර්ට් පොලී ගණකය (1950 පනතේ දින ගණන අනුව)',
            'ஸ்மார்ட் வட்டி கணிப்பான் (நாட்களின் அடிப்படையில்)',
            'Smart Statutory Interest Calculator (exact day-count basis)'
          )}
        </span>
        <button
          type="button"
          onClick={handleAutoComputeInterest}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
        >
          <Calculator className="h-3.5 w-3.5" />
          {pickLang(lang, 'පොලිය ගණනය කරන්න', 'வட்டியைக் கணக்கிடு', 'Calculate Interest')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'පොලී / වන්දි මුදල (LKR)', 'வட்டித் தொகை (LKR)', 'Interest / Amount (LKR)')}</label>
          <input
            type="number"
            required
            value={form.interest_amount}
            onChange={(e) => {
              const v = Number(e.target.value || 0);
              setForm({ ...form, interest_amount: v, compensation_amount: v });
            }}
            className={`${inputCls} font-mono font-bold`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</label>
          <select
            value={form.current_status}
            onChange={(e) => setForm({ ...form, current_status: e.target.value })}
            className={inputCls}
          >
            {interestStatuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වවුචර් අංකය', 'வவுச்சர் எண்', 'Voucher Number')}</label>
          <input value={form.voucher_number} onChange={(e) => setForm({ ...form, voucher_number: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගෙවූ දිනය', 'கொடுப்பனவுத் திகதி', 'Payment Date')}</label>
          <input type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'සටහන් (Notes)', 'குறிப்புகள்', 'Notes')}</label>
          <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-violet-300 px-4 py-2 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200">
          {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
        </button>
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-5 py-2 text-xs font-semibold text-white shadow-md">
          {mode === 'create' ? pickLang(lang, 'පොලී සුරකින්න', 'வட்டியைச் சேமி', 'Save Interest') : pickLang(lang, 'යාවත්කාලීන කරන්න', 'புதுப்பி', 'Update Interest')}
        </button>
      </div>
    </form>
  );
}

function PaymentForm({
  lang,
  mode,
  initial,
  parentParcelId,
  dataset,
  currentOfficerName,
  onCancel,
  onSave,
}: {
  lang: Language;
  mode: 'create' | 'edit';
  initial?: LandPayment;
  parentParcelId?: string;
  dataset: LandAcquisitionDataset;
  currentOfficerName: string;
  onCancel: () => void;
  onSave: (p: LandPayment) => void;
}) {
  const parcelId = initial?.parcel_id || parentParcelId || dataset.land_parcel[0]?.id || '';
  const [form, setForm] = useState<LandPayment>(
    initial || {
      id: `PAY-${String(Date.now()).slice(-6)}`,
      payment_reference: `MTR/PAY/${new Date().getFullYear()}/${String(dataset.land_payments.length + 1).padStart(3, '0')}`,
      parcel_id: parcelId,
      person_id: dataset.Land_person.find((p) => p.parcel_id === parcelId)?.id || '',
      payment_type: 'Compensation',
      payment_date: new Date().toISOString().slice(0, 10),
      amount: 0,
      payment_method: 'Bank Transfer',
      bank_reference: '',
      receipt_number: '',
      voucher_number: '',
      entered_by: currentOfficerName,
      status: 'Completed',
      notes: '',
      created_at: new Date().toISOString(),
    }
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form);
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගෙවීම් යොමුව', 'கொடுப்பனவு குறிப்பு', 'Payment Reference')}</label>
          <input required value={form.payment_reference} onChange={(e) => setForm({ ...form, payment_reference: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'බිම් කොටස', 'காணித் துண்டு', 'Parcel')}</label>
          <select value={form.parcel_id} onChange={(e) => setForm({ ...form, parcel_id: e.target.value })} className={inputCls}>
            {dataset.land_parcel.map((pcl) => (
              <option key={pcl.id} value={pcl.id}>
                {pcl.parcel_number}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගෙවීම් වර්ගය', 'வகை', 'Payment Type')}</label>
          <select
            value={form.payment_type}
            onChange={(e) => setForm({ ...form, payment_type: e.target.value as LandPayment['payment_type'] })}
            className={inputCls}
          >
            <option value="Compensation">Compensation</option>
            <option value="Interest">Interest</option>
            <option value="Advance">Advance</option>
            <option value="Court Deposit">Court Deposit</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'මුදල (LKR)', 'தொகை (LKR)', 'Amount (LKR)')}</label>
          <input
            type="number"
            required
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: Number(e.target.value || 0) })}
            className={`${inputCls} font-mono font-bold`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගෙවීම් ක්‍රමය', 'முறை', 'Payment Method')}</label>
          <select
            value={form.payment_method}
            onChange={(e) => setForm({ ...form, payment_method: e.target.value as LandPayment['payment_method'] })}
            className={inputCls}
          >
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cheque">Cheque</option>
            <option value="Treasury Deposit">Treasury Deposit</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගෙවූ දිනය', 'திகதி', 'Payment Date')}</label>
          <input type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} className={inputCls} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'බැංකු යොමුව', 'வங்கி குறிப்பு', 'Bank Reference')}</label>
          <input value={form.bank_reference} onChange={(e) => setForm({ ...form, bank_reference: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'රිසිට් අංකය', 'ரசீது எண்', 'Receipt Number')}</label>
          <input value={form.receipt_number} onChange={(e) => setForm({ ...form, receipt_number: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වවුචර් අංකය', 'வவுச்சர் எண்', 'Voucher Number')}</label>
          <input value={form.voucher_number} onChange={(e) => setForm({ ...form, voucher_number: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-violet-300 px-4 py-2 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200">
          {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Cancel')}
        </button>
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-5 py-2 text-xs font-semibold text-white shadow-md">
          {mode === 'create' ? pickLang(lang, 'ගෙවීම සුරකින්න', 'கொடுப்பனவைச் சேமி', 'Save Payment') : pickLang(lang, 'යාවත්කාලීන කරන්න', 'புதுப்பி', 'Update Payment')}
        </button>
      </div>
    </form>
  );
}

interface NoticePrintModalProps {
  parcel: LandParcel | null;
  project?: LandProject;
  owners: LandPerson[];
  comps: LandCompensation[];
  lang: Language;
  onClose: () => void;
}

export function OfficialNoticePrintModal({
  parcel,
  project,
  owners,
  comps,
  lang,
  onClose,
}: NoticePrintModalProps) {
  if (!parcel) return null;
  const stage = ACQUISITION_STAGES.find((s) => s.code === parcel.current_status);
  const totalComp = comps.reduce((sum, c) => sum + c.compensation_amount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-violet-950/60 p-4 backdrop-blur-sm">
      <div className="royal-glass my-auto w-full max-w-2xl rounded-2xl p-6 shadow-2xl">
        <div className="no-print mb-4 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
          <h3 className="text-sm font-bold text-violet-950 dark:text-white">
            {pickLang(
              lang,
              'නිල දැන්වීම් හා ලේඛන මුද්‍රණ පෙරදසුන',
              'அதிகாரபூர்வ அறிவிப்பு அச்சு முன்னோட்டம்',
              'Official Acquisition Notice Summary Sheet'
            )}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-1.5 text-xs font-semibold text-white"
            >
              <Printer className="h-3.5 w-3.5" />
              {pickLang(lang, 'මුද්‍රණය කරන්න', 'அச்சிடு', 'Print Sheet')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
            >
              {pickLang(lang, 'වසන්න', 'மூடு', 'Close')}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-violet-200 bg-white p-6 text-xs text-slate-900">
          <div className="border-b border-slate-300 pb-4 text-center">
            <p className="font-semibold text-slate-600">
              {pickLang(
                lang,
                'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · ඉඩම් අත්පත් කර ගැනීමේ අංශය',
                'மாத்தறை பிரதேச செயலகம் · காணி சுவீகரிப்பு பிரிவு',
                'Divisional Secretariat – Matara · Land Acquisition Division'
              )}
            </p>
            <h4 className="mt-1 text-base font-bold text-slate-900">
              {stageLabel(lang, stage)}
            </h4>
            {parcel.sub_status && (
              <p className="mt-1 text-xs font-semibold text-violet-800">
                [පොදු {resolveParcelPoduStatus(parcel)}] {parcel.sub_status}
              </p>
            )}
            <p className="mt-1 font-mono text-slate-600">
              Ref: {parcel.acquisition_reference || project?.acquisition_ref} · Gazette: {parcel.gazette_reference_no || project?.gazette_number}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <p className="text-slate-500">{pickLang(lang, 'ව්‍යාපෘතිය', 'திட்டம்', 'Project')}</p>
              <p className="font-semibold">{project?.project_name}</p>
            </div>
            <div>
              <p className="text-slate-500">{pickLang(lang, 'බිම් කොටස් අංකය', 'காணித் துண்டு', 'Parcel / Lot')}</p>
              <p className="font-mono font-semibold">{parcel.parcel_number} ({parcel.lotNo})</p>
            </div>
            <div>
              <p className="text-slate-500">{pickLang(lang, 'ග්‍රාම නිලධාරී වසම', 'கிராம சேவகர் பிரிவு', 'GN Division')}</p>
              <p className="font-semibold">{parcel.GnDivision}</p>
            </div>
            <div>
              <p className="text-slate-500">{pickLang(lang, 'මැනුම් පිඹුර හා ප්‍රමාණය', 'வரைபடம் & அளவு', 'Plan & Extent')}</p>
              <p className="font-mono font-semibold">{parcel.surveyPlan} · {parcel.land_extent}</p>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="mb-1.5 font-semibold text-slate-700">
              {pickLang(lang, 'හිමිකම්කරුවන් / ඉඩම් හිමියන්', 'உரிமையாளர்கள்', 'Registered Claimants / Landowners')}
            </p>
            {owners.map((o) => (
              <p key={o.id} className="text-slate-800">
                • {o.person_name} — NIC: <span className="font-mono">{o.nic_number}</span> ({o.ownership_type}, {o.ownership_share})
              </p>
            ))}
          </div>

          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="font-semibold text-slate-700">
              {pickLang(lang, 'වන්දි තක්සේරු එකතුව', 'மொத்த நட்டஈடு', 'Total Assessed / Awarded Compensation')}
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-slate-900">
              LKR {totalComp.toLocaleString()}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-8 pt-6 text-slate-600">
            <div className="border-t border-slate-300 pt-2">
              {pickLang(lang, 'විෂය නිලධාරි (Subject Officer)', 'விடய அலுவலர்', 'Subject Officer (Land Acquisition)')}
            </div>
            <div className="border-t border-slate-300 pt-2">
              {pickLang(lang, 'ප්‍රාදේශීය ලේකම් / අත්පත් නිලධාරි', 'பிரதேச செயலாளர்', 'Divisional Secretary / Acquiring Officer')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AllRegistersWorkbenchProps {
  lang: Language;
  dataset: LandAcquisitionDataset;
  canMutate: boolean;
  onOpenModal: (target: CrudModalTarget) => void;
  onDeleteRecord: (entity: CrudEntityType, id: string, label: string) => void;
}

export function AllRegistersWorkbench({
  lang,
  dataset,
  canMutate,
  onOpenModal,
  onDeleteRecord,
}: AllRegistersWorkbenchProps) {
  const [activeSheet, setActiveSheet] = useState<'person' | 'compensation' | 'interest' | 'payment' | 'audit'>('compensation');

  const tabs: Array<{ id: typeof activeSheet; label: string; count: number }> = [
    { id: 'person', label: pickLang(lang, 'හිමිකරුවන් (Land_person)', 'உரிமையாளர்கள்', 'Claimants (Land_person)'), count: dataset.Land_person.length },
    { id: 'compensation', label: pickLang(lang, 'වන්දි (land_compensation)', 'நட்டஈடு', 'Compensation'), count: dataset.land_compensation.length },
    { id: 'interest', label: pickLang(lang, 'පොලී (land_interest)', 'வட்டி', 'Interest'), count: dataset.land_interest.length },
    { id: 'payment', label: pickLang(lang, 'ගෙවීම් (land_payments)', 'கொடுப்பனவுகள்', 'Payments'), count: dataset.land_payments.length },
    { id: 'audit', label: pickLang(lang, 'විගණන ලොගය (audit_log)', 'தணிக்கைப் பதிவு', 'Audit Log'), count: dataset.audit_log.length },
  ];

  return (
    <div className="royal-glass rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
        <div>
          <h3 className="text-sm font-bold text-violet-950 dark:text-white">
            {pickLang(
              lang,
              'සියලුම දත්ත වගු කළමනාකරණය (හිමිකම්, වන්දි, පොලී, ගෙවීම්, විගණන)',
              'அனைத்து தரவு அட்டவணைகள் (உரிமையாளர், நட்டஈடு, வட்டி, கொடுப்பனவு)',
              'Complete Schema Registers (Claimants, Compensation, Interest, Payments & Audit)'
            )}
          </h3>
          <p className="text-xs text-violet-700/80 dark:text-violet-300">
            {canMutate
              ? pickLang(lang, 'Subject Officer: සියලුම වගු වලට දත්ත එක් කිරීම, සංස්කරණය හා මැකීම කළ හැක.', 'Subject Officer: தரவுகளைச் சேர்க்க, திருத்த, நீக்க முடியும்.', 'Subject Officer: Create, edit, and delete across all tables.')
              : pickLang(lang, 'කියවීමට පමණි (Administrative Officer 2 / Viewer)', 'பார்வைக்கு மட்டும்', 'Read-only inspection mode')}
          </p>
        </div>

        {canMutate && activeSheet !== 'audit' && (
          <button
            type="button"
            onClick={() => onOpenModal({ entity: activeSheet, mode: 'create' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" />
            {pickLang(lang, 'නව දත්තයක් එක් කරන්න', 'புதிய பதிவு சேர்', 'Add New Record')}
          </button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5 rounded-xl border border-violet-200/70 bg-violet-100/60 p-1 dark:border-violet-800 dark:bg-violet-950/60">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSheet(tab.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
              activeSheet === tab.id
                ? 'bg-gradient-to-r from-violet-700 to-purple-700 text-white shadow-xs dark:from-amber-500 dark:to-amber-600 dark:text-violet-950'
                : 'text-violet-800 hover:bg-white/60 dark:text-violet-200 dark:hover:bg-violet-900/50'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        {activeSheet === 'person' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">ID</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'නම', 'பெயர்', 'Name')}</th>
                <th className="px-3 py-2 font-semibold">NIC</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකම', 'உரிமை', 'Ownership')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'දුරකථන', 'தொலைபேசி', 'Contact')}</th>
                {canMutate && <th className="px-3 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {dataset.Land_person.map((per) => {
                const pcl = dataset.land_parcel.find((p) => p.id === per.parcel_id);
                return (
                  <tr key={per.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                    <td className="px-3 py-2.5 font-mono text-[11px] text-violet-700 dark:text-amber-200">{per.personal_id || per.id}</td>
                    <td className="px-3 py-2.5 font-semibold text-violet-950 dark:text-white">{per.person_name}</td>
                    <td className="px-3 py-2.5 font-mono text-violet-800 dark:text-amber-300">{per.nic_number}</td>
                    <td className="px-3 py-2.5 font-mono text-violet-700 dark:text-violet-200">{pcl?.parcel_id || pcl?.parcel_number || per.parcel_id}</td>
                    <td className="px-3 py-2.5 text-violet-800 dark:text-violet-200">
                      {per.ownership_type} · {per.ownership_share}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-violet-700 dark:text-violet-300">{per.contact_number}</td>
                    {canMutate && (
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenModal({ entity: 'person', mode: 'edit', record: per })}
                          className="mr-2 inline-flex items-center gap-1 text-violet-700 hover:underline dark:text-amber-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord('person', per.id, per.person_name)}
                          className="inline-flex items-center gap-1 text-rose-600 hover:underline dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {activeSheet === 'compensation' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකරු ID', 'உரிமையாளர்', 'Person')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ඉඩම් වටිනාකම', 'காணி', 'Land (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ගොඩනැගිලි/බෝග', 'கட்டிடம்/பயிர்', 'Bldg + Crop')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'මුළු වන්දිය', 'மொத்த நட்டஈடு', 'Total (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'වවුචරය', 'வவுச்சர்', 'Voucher')}</th>
                {canMutate && <th className="px-3 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {dataset.land_compensation.map((c) => {
                const pcl = dataset.land_parcel.find((p) => p.id === c.parcel_id);
                return (
                  <tr key={c.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                    <td className="px-3 py-2.5 font-mono font-semibold text-violet-950 dark:text-white">{pcl?.parcel_id || pcl?.parcel_number || c.parcel_id}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-violet-700 dark:text-violet-300">{c.personal_id || c.person_id || '—'}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-violet-800 dark:text-violet-200">{c.land_value.toLocaleString()}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-violet-700 dark:text-violet-300">{(c.building_value + c.crop_value).toLocaleString()}</td>
                    <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {c.compensation_amount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-violet-900 dark:text-amber-200">{c.current_status}</td>
                    <td className="px-3 py-2.5 font-mono text-violet-700 dark:text-violet-300">{c.voucher_number || '—'}</td>
                    {canMutate && (
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenModal({ entity: 'compensation', mode: 'edit', record: c })}
                          className="mr-2 inline-flex items-center text-violet-700 hover:underline dark:text-amber-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord('compensation', c.id, c.id)}
                          className="inline-flex items-center text-rose-600 hover:underline dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {activeSheet === 'interest' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකරු ID', 'உரிமையாளர்', 'Person')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'දිනය / කාල සීමාව', 'திகதி / காலம்', 'Period / Valuation')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'පොලී / මුදල (LKR)', 'தொகை (LKR)', 'Amount (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</th>
                {canMutate && <th className="px-3 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {dataset.land_interest.map((intr) => {
                const pcl = dataset.land_parcel.find((p) => p.id === intr.parcel_id);
                const amt = intr.interest_amount || intr.compensation_amount || 0;
                return (
                  <tr key={intr.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                    <td className="px-3 py-2.5 font-mono font-semibold text-violet-950 dark:text-white">{pcl?.parcel_id || pcl?.parcel_number || intr.parcel_id}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-violet-700 dark:text-violet-300">{intr.personal_id || intr.person_id || '—'}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-violet-700 dark:text-violet-200">
                      {intr.interest_period_from || intr.valuation_date || '—'} → {intr.interest_period_to || intr.status_date || '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-violet-950 dark:text-white">
                      {amt.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-violet-800 dark:text-violet-200">{intr.current_status}</td>
                    {canMutate && (
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenModal({ entity: 'interest', mode: 'edit', record: intr })}
                          className="mr-2 inline-flex items-center text-violet-700 hover:underline dark:text-amber-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord('interest', intr.id, intr.id)}
                          className="inline-flex items-center text-rose-600 hover:underline dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {activeSheet === 'payment' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'යොමුව', 'குறிப்பு', 'Reference')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'වර්ගය', 'வகை', 'Type')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'මුදල (LKR)', 'தொகை', 'Amount (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'දිනය', 'திகதி', 'Date')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ක්‍රමය', 'முறை', 'Method')}</th>
                {canMutate && <th className="px-3 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {dataset.land_payments.map((pay) => {
                const pcl = dataset.land_parcel.find((p) => p.id === pay.parcel_id);
                return (
                  <tr key={pay.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                    <td className="px-3 py-2.5 font-mono font-semibold text-violet-950 dark:text-white">{pay.payment_reference}</td>
                    <td className="px-3 py-2.5 font-mono text-violet-700 dark:text-violet-200">{pcl?.parcel_number || pay.parcel_id}</td>
                    <td className="px-3 py-2.5 text-violet-800 dark:text-amber-300">{pay.payment_type}</td>
                    <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {pay.amount.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-violet-700 dark:text-violet-300">{pay.payment_date}</td>
                    <td className="px-3 py-2.5 text-violet-800 dark:text-violet-200">{pay.payment_method}</td>
                    {canMutate && (
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenModal({ entity: 'payment', mode: 'edit', record: pay })}
                          className="mr-2 inline-flex items-center text-violet-700 hover:underline dark:text-amber-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord('payment', pay.id, pay.payment_reference)}
                          className="inline-flex items-center text-rose-600 hover:underline dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {activeSheet === 'audit' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'වේලාව', 'நேரம்', 'Timestamp')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'නිලධාරියා', 'அலுவலர்', 'User')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ක්‍රියාව', 'செயல்', 'Action')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'වගුව', 'பகுதி', 'Module')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'විස්තරය', 'விவரம்', 'Change Summary')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {dataset.audit_log.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-violet-500">
                    {pickLang(lang, 'තවම විගණන සටහන් නැත.', 'இன்னும் தணிக்கைப் பதிவுகள் இல்லை.', 'No audit entries recorded in this session yet.')}
                  </td>
                </tr>
              ) : (
                dataset.audit_log.map((a) => (
                  <tr key={a.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                    <td className="px-3 py-2.5 font-mono tabular-nums text-violet-700 dark:text-violet-300">{a.created_at.slice(0, 19).replace('T', ' ')}</td>
                    <td className="px-3 py-2.5 font-semibold text-violet-950 dark:text-white">{a.username}</td>
                    <td className="px-3 py-2.5 font-semibold text-amber-700 dark:text-amber-300">{a.action}</td>
                    <td className="px-3 py-2.5 font-mono text-violet-700 dark:text-violet-200">{a.module}</td>
                    <td className="px-3 py-2.5 text-violet-800 dark:text-violet-200">{a.new_value}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
