import React, { useMemo, useState } from 'react';
import { Calculator, Download, Edit3, ExternalLink, FileText, Plus, Printer, Search, ShieldAlert, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { pickLang, stageLabel } from '../i18n/labels';
import { buildSingleTableWorkbook, downloadBlob } from '../utils/excelExport';
import {
  ACQUISITION_STAGES,
  BI13_SUB_STATUSES,
  COMPENSATION_STATUS_OPTIONS,
  GAZETTE_CATEGORY_OPTIONS,
  INTEREST_STATUS_OPTIONS,
  OWNERSHIP_TYPE_OPTIONS,
  PERSON_STATUS_OPTIONS,
  QUARTERLY_PODU_COLUMNS,
  computeSlaDueDate,
  createDefaultMataraOfficeSettings,
  extractWhtFromNotes,
  formatOptionByLang,
  generateNextParcelId,
  generateNextPersonId,
  isPerson10_1aStatus,
  resolveParcelPoduStatus,
  resolveOfficeSettings,
  resolveSubStatusDef,
  type AcquisitionStageCode,
  type BI13StatusOption,
  type GazetteCategoryCode,
  type LandAcquisitionDataset,
  type LandCompensation,
  type LandInterest,
  type LandParcel,
  type LandPayment,
  type LandPerson,
  type LandProject,
  type Language,
  type OfficeSettings,
  type ProjectGazetteFile,
  type ProjectStatus,
  type UploadedDocAttachment,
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
  officerOptions?: string[];
  customGnDivisions: string[];
  customStatuses: BI13StatusOption[];
  onAddCustomGnDivision: (gnName: string) => void;
  onAddCustomStatus: (opt: BI13StatusOption) => void;
  onUploadProjectGazette?: (
    project: LandProject,
    file: File,
    meta?: {
      gazette_type?: GazetteCategoryCode;
      gazette_no?: string;
      gazette_date?: string;
      is_amended?: boolean;
      amendment_note?: string;
    }
  ) => Promise<ProjectGazetteFile | null>;
  onUploadParcelAttachment?: (
    parcelId: string,
    docType: 'state_reg' | 'sec44_letter',
    file: File
  ) => Promise<UploadedDocAttachment | null>;
  onPreviewAttachment?: (title: string, att: UploadedDocAttachment) => void;
  onPreviewGazette?: (gf: ProjectGazetteFile, project: LandProject) => void;
  onPrint10_1aAdvance?: (parcel: LandParcel, person?: LandPerson) => void;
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
  officerOptions = [],
  customGnDivisions,
  customStatuses,
  onAddCustomGnDivision,
  onAddCustomStatus,
  onUploadProjectGazette,
  onUploadParcelAttachment,
  onPreviewAttachment,
  onPreviewGazette,
  onPrint10_1aAdvance,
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
            currentOfficerName={currentOfficerName}
            officerOptions={officerOptions}
            gnOptions={gnOptions}
            onAddCustomGnDivision={onAddCustomGnDivision}
            onUploadProjectGazette={onUploadProjectGazette}
            onPreviewGazette={onPreviewGazette}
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
            onUploadParcelAttachment={onUploadParcelAttachment}
            onPreviewAttachment={onPreviewAttachment}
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
            onPrint10_1aAdvance={onPrint10_1aAdvance}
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
  currentOfficerName,
  officerOptions,
  gnOptions,
  onAddCustomGnDivision,
  onUploadProjectGazette,
  onPreviewGazette,
  onCancel,
  onSave,
}: {
  lang: Language;
  mode: 'create' | 'edit';
  initial?: LandProject;
  dataset: LandAcquisitionDataset;
  currentOfficerName: string;
  officerOptions: string[];
  gnOptions: string[];
  onAddCustomGnDivision: (name: string) => void;
  onUploadProjectGazette?: (
    project: LandProject,
    file: File,
    meta?: {
      gazette_type?: GazetteCategoryCode;
      gazette_no?: string;
      gazette_date?: string;
      is_amended?: boolean;
      amendment_note?: string;
    }
  ) => Promise<ProjectGazetteFile | null>;
  onPreviewGazette?: (gf: ProjectGazetteFile, project: LandProject) => void;
  onCancel: () => void;
  onSave: (p: LandProject) => void;
}) {
  const office = resolveOfficeSettings(dataset);
  const nextNum = dataset.Land_projects.length + 1;
  const [form, setForm] = useState<LandProject>(
    initial
      ? {
          ...initial,
          village_name: initial.village_name || '',
          funding_institution: initial.funding_institution || '',
          total_land_extent: initial.total_land_extent || '',
          remarks: initial.remarks || '',
          assigned_officer: initial.assigned_officer || currentOfficerName || '',
          gazette_files: initial.gazette_files || [],
          is_archived_to_record_room: Boolean(initial.is_archived_to_record_room),
          record_room_no: initial.record_room_no || '',
          record_room_archived_date: initial.record_room_archived_date || '',
        }
      : {
          id: `PRJ-${String(Date.now()).slice(-6)}`,
          project_code: `${office.ds_division_code || 'DS'}/LND/L1/ACQUI/${4000 + nextNum}`,
          project_name: '',
          project_type: 'B1 - Public Infrastructure',
          location: office.district_name || office.office_name_en || '',
          village_name: '',
          start_date: new Date().toISOString().slice(0, 10),
          status: 'In Progress',
          created_at: new Date().toISOString(),
          project_description: '',
          divisional_secretariat: office.district_name || office.office_name_en || '',
          gn_division: gnOptions[0] || '',
          gazette_number: '',
          remarks: '',
          total_land_extent: '',
          requesting_institution: '',
          funding_institution: '',
          ministry_reference_number: '',
          applicant_institution_ref: '',
          acquisition_ref: '',
          assigned_officer: currentOfficerName || '',
          gazette_files: [],
          is_archived_to_record_room: false,
          record_room_no: '',
          record_room_archived_date: '',
          data_entry_completed: true,
          data_entry_verified_date: new Date().toISOString().slice(0, 10),
        }
  );
  const [uploadingGazette, setUploadingGazette] = useState(false);
  const [selectedGazetteType, setSelectedGazetteType] = useState<GazetteCategoryCode>('38a_proviso');
  const [uploadGazetteNo, setUploadGazetteNo] = useState('');
  const [uploadGazetteDate, setUploadGazetteDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [editingGazetteId, setEditingGazetteId] = useState<string | null>(null);
  const [amendNoteInput, setAmendNoteInput] = useState('');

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

  const officerSuggestions = useMemo(() => {
    const set = new Set<string>([
      ...officerOptions,
      currentOfficerName,
      ...dataset.Land_projects.map((p) => p.assigned_officer || '').filter(Boolean),
    ]);
    return Array.from(set).filter(Boolean).sort();
  }, [officerOptions, currentOfficerName, dataset.Land_projects]);

  const handleGazetteFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, replaceGazetteId?: string) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingGazette(true);
    try {
      const targetMeta = {
        gazette_type: selectedGazetteType,
        gazette_no: uploadGazetteNo.trim(),
        gazette_date: uploadGazetteDate,
        is_amended: Boolean(replaceGazetteId),
        amendment_note: replaceGazetteId ? (amendNoteInput.trim() || 'සංශෝධිත ගැසට්පත උඩුගත කළා') : undefined,
      };
      const added: ProjectGazetteFile[] = [];
      for (const file of files) {
        if (onUploadProjectGazette) {
          const uploaded = await onUploadProjectGazette(form, file, targetMeta);
          if (uploaded) {
            added.push({
              ...uploaded,
              ...targetMeta,
              ...(replaceGazetteId ? { amended_at: new Date().toISOString().slice(0, 10), amended_by: currentOfficerName } : {}),
            });
            continue;
          }
        }
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        added.push({
          id: replaceGazetteId || `GAZ-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          name: file.name,
          mimeType: file.type || 'application/pdf',
          url: '',
          previewDataUrl: dataUrl,
          gazette_type: selectedGazetteType,
          gazette_no: uploadGazetteNo.trim(),
          gazette_date: uploadGazetteDate,
          is_amended: Boolean(replaceGazetteId),
          amendment_note: replaceGazetteId ? (amendNoteInput.trim() || 'සංශෝධිත ගැසට්පත') : undefined,
          amended_at: replaceGazetteId ? new Date().toISOString().slice(0, 10) : undefined,
          amended_by: replaceGazetteId ? currentOfficerName : undefined,
          uploadedAt: new Date().toISOString(),
          uploadedBy: currentOfficerName || 'Subject Officer',
        });
      }
      if (added.length > 0) {
        setForm((prev) => ({
          ...prev,
          gazette_files: replaceGazetteId
            ? (prev.gazette_files || []).map((g) => (g.id === replaceGazetteId ? added[0] : g))
            : [...(prev.gazette_files || []), ...added],
        }));
        if (replaceGazetteId) {
          setEditingGazetteId(null);
          setAmendNoteInput('');
        }
      }
    } finally {
      setUploadingGazette(false);
      e.target.value = '';
    }
  };

  const printGazetteInModal = (gf: ProjectGazetteFile) => {
    if (onPreviewGazette) {
      onPreviewGazette(gf, form);
      return;
    }
    const src = gf.previewDataUrl || gf.url;
    if (!src) return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(`<!doctype html><html><head><title>${gf.name}</title><style>@page{size:A4;margin:10mm;}body{font-family:'Noto Sans Sinhala',sans-serif;margin:0;}img{max-width:100%;height:auto;}h3{margin:0 0 8px 0;font-size:13px;}</style></head><body><h3>${form.project_code} · ${gf.name}</h3>${src.startsWith('data:image/') ? `<img src="${src}" />` : `<embed src="${src}" width="100%" height="960px" />`}</body></html>`);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1500);
    }, 450);
  };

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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගමේ නම (Village Name)', 'கிராமத்தின் பெயர்', 'Village Name')}</label>
          <input
            value={form.village_name || ''}
            onChange={(e) => setForm({ ...form, village_name: e.target.value })}
            placeholder={pickLang(lang, 'අදාළ ගමේ නම...', 'கிராமப் பெயர்...', 'Enter village name...')}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>
            {pickLang(lang, 'ප්‍රතිපාදන වෙන්වන ආයතනය (Funding Institution)', 'நிதி ஒதுக்கீடு செய்யும் நிறுவனம்', 'Funding / Provisioning Institution')}
          </label>
          <input
            value={form.funding_institution || ''}
            onChange={(e) => setForm({ ...form, funding_institution: e.target.value })}
            placeholder={pickLang(lang, 'උදා: මහාමාර්ග අමාත්‍යාංශය / UDA / RDA', 'உதா: RDA / UDA / அமைச்சு', 'e.g. RDA / UDA / Ministry...')}
            className={inputCls}
          />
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

      <div>
        <label className={labelCls}>{pickLang(lang, 'විෂය නිලධාරියා (Subject Officer)', 'விடய அலுவலர்', 'Subject Officer')}</label>
        <input
          list="matara-officer-list"
          value={form.assigned_officer || ''}
          onChange={(e) => setForm({ ...form, assigned_officer: e.target.value })}
          placeholder={pickLang(lang, 'නිලධාරියාගේ නම...', 'அலுவலர் பெயர்...', 'Subject officer name...')}
          className={inputCls}
        />
        <datalist id="matara-officer-list">
          {officerSuggestions.map((off) => (
            <option key={off} value={off} />
          ))}
        </datalist>
      </div>

      {/* 7 Gazette Types Upload & Management */}
      <div className="rounded-xl border border-violet-200/80 bg-violet-50/70 p-3 dark:border-amber-400/25 dark:bg-violet-950/50">
        <p className="mb-2 text-[11px] font-bold text-violet-950 dark:text-amber-200">
          {pickLang(
            lang,
            'ගැසට් පත්‍ර වර්ග 7 උඩුගත කිරීම, සංශෝධනය හා මුද්‍රණය (7 Gazette Categories)',
            '7 வகையான வர்த்தமானி பதிவேற்றம் & திருத்தம்',
            'Upload, Amend & Print Project Gazettes (7 Statutory Types)'
          )}
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div>
            <label className={labelCls}>{pickLang(lang, 'ගැසට් වර්ගය', 'வர்த்தமானி வகை', 'Gazette Type')}</label>
            <select
              value={selectedGazetteType}
              onChange={(e) => setSelectedGazetteType(e.target.value as GazetteCategoryCode)}
              className={inputCls}
            >
              {GAZETTE_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {pickLang(lang, opt.si, opt.ta, opt.en)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{pickLang(lang, 'ගැසට් අංකය (විකල්ප)', 'வர்த்தமானி எண்', 'Gazette No')}</label>
            <input
              value={uploadGazetteNo}
              onChange={(e) => setUploadGazetteNo(e.target.value)}
              placeholder="2345/12"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>{pickLang(lang, 'ගැසට් දිනය', 'வர்த்தமானி திகதி', 'Gazette Date')}</label>
            <input
              type="date"
              value={uploadGazetteDate}
              onChange={(e) => setUploadGazetteDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
        <div className="mt-2">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-violet-400 bg-white/80 px-3 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100 dark:border-amber-400/40 dark:bg-violet-950/60 dark:text-amber-200">
            <Upload className="h-3.5 w-3.5" />
            <span>
              {uploadingGazette
                ? pickLang(lang, 'උඩුගත වෙමින්...', 'பதிவேற்றப்படுகிறது...', 'Uploading Gazette...')
                : pickLang(lang, 'තෝරාගත් වර්ගයේ PDF / රූප ගැසට්පත උඩුගත කරන්න', 'PDF / பட வர்த்தமானியைத் தேர்ந்தெடுக்கவும்', 'Select PDF or Image Gazette to Upload')}
            </span>
            <input
              type="file"
              accept=".pdf,image/*"
              multiple
              disabled={uploadingGazette}
              onChange={(e) => void handleGazetteFileSelect(e)}
              className="hidden"
            />
          </label>
        </div>

        {(form.gazette_files || []).length > 0 && (
          <div className="mt-2.5 space-y-1.5">
            {(form.gazette_files || []).map((gf) => {
              const catMeta = GAZETTE_CATEGORY_OPTIONS.find((c) => c.code === gf.gazette_type);
              const isEditingThis = editingGazetteId === gf.id;
              return (
                <div key={gf.id} className="rounded-lg border border-violet-200/70 bg-white/85 px-2.5 py-2 text-xs dark:border-violet-700/60 dark:bg-violet-900/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-900 dark:bg-violet-800 dark:text-amber-200">
                        {catMeta ? pickLang(lang, catMeta.si, catMeta.ta, catMeta.en) : pickLang(lang, 'සාමාන්‍ය ගැසට්', 'பொது', 'General Gazette')}
                      </span>
                      {gf.gazette_no && <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">#{gf.gazette_no}</span>}
                      {gf.is_amended && (
                        <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                          {pickLang(lang, 'සංශෝධිත', 'திருத்தப்பட்டது', 'Amended')}
                        </span>
                      )}
                      <span className="truncate font-medium text-violet-950 dark:text-white">{gf.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => printGazetteInModal(gf)}
                        className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline dark:text-amber-300"
                      >
                        <Printer className="h-3 w-3" />
                        {pickLang(lang, 'බලන්න / මුද්‍රණය', 'பார் / அச்சிடு', 'View / Print')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingThis) {
                            setEditingGazetteId(null);
                          } else {
                            setEditingGazetteId(gf.id);
                            setSelectedGazetteType((gf.gazette_type || '38a_proviso') as GazetteCategoryCode);
                            setUploadGazetteNo(gf.gazette_no || '');
                            setUploadGazetteDate(gf.gazette_date || new Date().toISOString().slice(0, 10));
                            setAmendNoteInput(gf.amendment_note || '');
                          }
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline dark:text-amber-300"
                      >
                        <Edit3 className="h-3 w-3" />
                        {pickLang(lang, 'සංශෝධනය', 'திருத்து', 'Amend')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            gazette_files: (prev.gazette_files || []).filter((x) => x.id !== gf.id),
                          }))
                        }
                        className="text-rose-600 hover:underline dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {gf.amendment_note && (
                    <p className="mt-1 text-[10px] text-amber-800 dark:text-amber-200">
                      {pickLang(lang, 'සංශෝධන සටහන:', 'திருத்தக் குறிப்பு:', 'Amendment Note:')} {gf.amendment_note}
                    </p>
                  )}
                  {isEditingThis && (
                    <div className="mt-2 space-y-2 rounded-lg border border-amber-300/70 bg-amber-50/70 p-2 dark:border-amber-500/30 dark:bg-amber-950/30">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <select
                          value={selectedGazetteType}
                          onChange={(e) => setSelectedGazetteType(e.target.value as GazetteCategoryCode)}
                          className={inputCls}
                        >
                          {GAZETTE_CATEGORY_OPTIONS.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {pickLang(lang, opt.si, opt.ta, opt.en)}
                            </option>
                          ))}
                        </select>
                        <input
                          value={uploadGazetteNo}
                          onChange={(e) => setUploadGazetteNo(e.target.value)}
                          placeholder={pickLang(lang, 'නව ගැසට් අංකය', 'புதிய வர்த்தமானி எண்', 'Gazette No')}
                          className={inputCls}
                        />
                        <input
                          value={amendNoteInput}
                          onChange={(e) => setAmendNoteInput(e.target.value)}
                          placeholder={pickLang(lang, 'සංශෝධනයට හේතුව / සටහන', 'திருத்தக் குறிப்பு', 'Amendment note')}
                          className={inputCls}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-violet-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-800">
                          <Upload className="h-3 w-3" />
                          <span>{pickLang(lang, 'නව ගොනුවක් මගින් ප්‍රතිස්ථාපනය කරන්න', 'புதிய கோப்பால் மாற்று', 'Replace File')}</span>
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            onChange={(e) => void handleGazetteFileSelect(e, gf.id)}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              gazette_files: (prev.gazette_files || []).map((x) =>
                                x.id === gf.id
                                  ? {
                                      ...x,
                                      gazette_type: selectedGazetteType,
                                      gazette_no: uploadGazetteNo.trim(),
                                      gazette_date: uploadGazetteDate,
                                      is_amended: true,
                                      amendment_note: amendNoteInput.trim() || 'විස්තර සංශෝධනය කරන ලදී',
                                      amended_at: new Date().toISOString().slice(0, 10),
                                      amended_by: currentOfficerName,
                                    }
                                  : x
                              ),
                            }));
                            setEditingGazetteId(null);
                          }}
                          className="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                        >
                          {pickLang(lang, 'සංශෝධන සුරකින්න', 'திருத்தத்தைச் சேமி', 'Apply Amendment')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Completed Project Record Room Archiving */}
      <div className="rounded-xl border border-emerald-300/80 bg-emerald-50/70 p-3 dark:border-emerald-500/30 dark:bg-emerald-950/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-emerald-950 dark:text-emerald-200">
            <input
              type="checkbox"
              checked={Boolean(form.is_archived_to_record_room)}
              onChange={(e) =>
                setForm({
                  ...form,
                  is_archived_to_record_room: e.target.checked,
                  record_room_archived_date:
                    e.target.checked && !form.record_room_archived_date
                      ? new Date().toISOString().slice(0, 10)
                      : form.record_room_archived_date,
                })
              }
              className="h-4 w-4 rounded accent-emerald-600"
            />
            {pickLang(
              lang,
              'සියලු වැඩ අවසන් ගොනු · Record Room වෙත යොමු කළා',
              'அனைத்து பணிகளும் முடிந்த கோப்புகள் · Record Room',
              'All Work Completed · Archived to Record Room'
            )}
          </label>
          <span className="font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
            {form.project_code} · {form.project_name || '—'}
          </span>
        </div>
        {form.is_archived_to_record_room && (
          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{pickLang(lang, 'Record Room No.', 'Record Room இல.', 'Record Room No.')}</label>
              <input
                value={form.record_room_no || ''}
                onChange={(e) => setForm({ ...form, record_room_no: e.target.value })}
                placeholder="RR-2026-045"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>{pickLang(lang, 'Record Room දැමූ දිනය', 'Record Room வைத்த திகதி', 'Record Room Archived Date')}</label>
              <input
                type="date"
                value={form.record_room_archived_date || ''}
                onChange={(e) => setForm({ ...form, record_room_archived_date: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
        )}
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
  onUploadParcelAttachment,
  onPreviewAttachment,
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
  onUploadParcelAttachment?: (
    parcelId: string,
    docType: 'state_reg' | 'sec44_letter',
    file: File
  ) => Promise<UploadedDocAttachment | null>;
  onPreviewAttachment?: (title: string, att: UploadedDocAttachment) => void;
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
          land_name: initial.land_name || '',
          status_pause_reason: initial.status_pause_reason || '',
          has_court_case: Boolean(initial.has_court_case),
          court_case_no: initial.court_case_no || '',
          court_case_filing_method: initial.court_case_filing_method || '',
          court_case_filing_other: initial.court_case_filing_other || '',
          court_case_status: initial.court_case_status || '',
          court_case_closed: Boolean(initial.court_case_closed),
          court_case_closed_date: initial.court_case_closed_date || '',
          court_case_reopened_date: initial.court_case_reopened_date || '',
          state_land_handed_over: Boolean(initial.state_land_handed_over),
          state_land_handover_subject: initial.state_land_handover_subject || '',
          state_land_handover_date: initial.state_land_handover_date || '',
          sub_status: initial.sub_status || initialMatchedSub?.subStatusSi || '',
          podu_status: initial.podu_status || resolveParcelPoduStatus(initial, customStatuses),
          allowed_days: initial.allowed_days || initialMatchedSub?.allowedDays || 14,
          period_label: initial.period_label || initialMatchedSub?.periodLabelSi || 'සති 02',
          provisions_received_date: initial.provisions_received_date || '',
          ds_deposited_date: initial.ds_deposited_date || '',
          receipt_number: initial.receipt_number || '',
          boundary_north: initial.boundary_north || '',
          boundary_east: initial.boundary_east || '',
          boundary_south: initial.boundary_south || '',
          boundary_west: initial.boundary_west || '',
        }
      : {
          id: initialAutoParcelId,
          parcel_id: initialAutoParcelId,
          parcel_number: initialAutoParcelId,
          project_id: parentProjectId || defaultProject?.id || '',
          project_code: defaultProject?.project_code || '',
          lotNo: extractLotSuffix(initialAutoParcelId),
          land_name: '',
          block: '',
          surveyPlan: '',
          village: defaultProject?.gn_division || '',
          GnDivision: defaultProject?.gn_division || '',
          land_extent: '',
          location: defaultProject?.location || 'Matara',
          acquisition_reference: defaultProject?.acquisition_ref || '',
          current_status: '03_SECTION_2',
          status_date: new Date().toISOString().slice(0, 10),
          status_pause_reason: '',
          has_court_case: false,
          court_case_no: '',
          court_case_filing_method: '',
          court_case_filing_other: '',
          court_case_status: '',
          court_case_closed: false,
          court_case_closed_date: '',
          court_case_reopened_date: '',
          state_land_handed_over: false,
          state_land_handover_subject: '',
          state_land_handover_date: '',
          created_at: new Date().toISOString(),
          gazette_reference_no: defaultProject?.gazette_number || '',
          preliminary_plan_no: '',
          provisions_received_date: '',
          ds_deposited_date: '',
          receipt_number: '',
          boundary_north: '',
          boundary_east: '',
          boundary_south: '',
          boundary_west: '',
          sub_status: BI13_SUB_STATUSES[0].subStatusSi,
          podu_status: BI13_SUB_STATUSES[0].poduStatus,
          allowed_days: BI13_SUB_STATUSES[0].allowedDays,
          period_label: BI13_SUB_STATUSES[0].periodLabelSi,
        }
  );
  const [uploadingParcelDoc, setUploadingParcelDoc] = useState<'state_reg' | 'sec44_letter' | null>(null);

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

  const handleParcelAttachmentUpload = async (
    docType: 'state_reg' | 'sec44_letter',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingParcelDoc(docType);
    try {
      let att: UploadedDocAttachment | null = null;
      if (onUploadParcelAttachment) {
        att = await onUploadParcelAttachment(form.parcel_id || form.id, docType, file);
      }
      if (!att) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        att = {
          id: `DOC-${Date.now()}`,
          name: file.name,
          mimeType: file.type || 'application/pdf',
          previewDataUrl: dataUrl,
          uploadedAt: new Date().toISOString().slice(0, 10),
          uploadedBy: 'Subject Officer',
        };
      }
      setForm((prev) =>
        docType === 'state_reg'
          ? { ...prev, state_registration_form: att || undefined }
          : { ...prev, sec44_institution_letter: att || undefined }
      );
    } finally {
      setUploadingParcelDoc(null);
      e.target.value = '';
    }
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div>
          <label className={labelCls}>{pickLang(lang, 'කැබලි අංකය (Lot)', 'துண்டு (Lot No)', 'Lot No')}</label>
          <input required value={form.lotNo} onChange={(e) => setForm({ ...form, lotNo: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ඉඩමේ නම (Land Name)', 'காணியின் பெயர்', 'Land Name')}</label>
          <input
            value={form.land_name || ''}
            onChange={(e) => setForm({ ...form, land_name: e.target.value })}
            placeholder={pickLang(lang, 'උදා: ගොඩගම වත්ත', 'காணிப் பெயர்...', 'Land name...')}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ඉඩමේ ප්‍රමාණය', 'காணி அளவு', 'Land Extent (e.g. 0A-0R-14.5P)')}</label>
          <input required value={form.land_extent} onChange={(e) => setForm({ ...form, land_extent: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'මූලික පිඹුරු අංකය (PP)', 'ஆரம்பப் பட எண் (PP)', 'Preliminary Plan No')}</label>
          <input value={form.preliminary_plan_no} onChange={(e) => setForm({ ...form, preliminary_plan_no: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
        <div>
          <label className={labelCls}>{pickLang(lang, 'රිසිට් අංකය (Receipt No)', 'ரசீது எண் (Receipt No)', 'Receipt Number')}</label>
          <input
            value={form.receipt_number || ''}
            onChange={(e) => setForm({ ...form, receipt_number: e.target.value })}
            placeholder={pickLang(lang, 'රිසිට් අංකය ඇතුළත් කරන්න...', 'ரசீது எண்...', 'Enter receipt number...')}
            className={`${inputCls} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'ප්‍රතිපාදන ලැබුණු දිනය', 'நிதி கிடைத்த திகதி', 'Provisions Received Date')}</label>
          <input
            type="date"
            value={form.provisions_received_date || ''}
            onChange={(e) => setForm({ ...form, provisions_received_date: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ප්‍රාදේශීය ලේකම් කාර්යාලයේ තැන්පත් කළ දිනය', 'பிரதேச செயலகத்தில் வைப்பு செய்த திகதி', 'DS Office Deposited Date')}</label>
          <input
            type="date"
            value={form.ds_deposited_date || ''}
            onChange={(e) => setForm({ ...form, ds_deposited_date: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className={labelCls}>
          {pickLang(
            lang,
            'GPS ඛණ්ඩාංක / ස්ථානය (location)',
            'GPS ஆள்கூறுகள் / இடம் (location)',
            'GPS Coordinates / Location (lat, lng)'
          )}
        </label>
        <input
          value={form.location || ''}
          onChange={(e) => setForm({ ...form, location: e.target.value })}
          placeholder="5.95124, 80.54218"
          className={`${inputCls} font-mono`}
        />
        <p className="mt-1 text-[10px] text-violet-700/80 dark:text-violet-300/80">
          {pickLang(
            lang,
            'Google Maps හි ඉඩම මත Right-Click කර ලැබෙන ඛණ්ඩාංක (උදා: 5.95124, 80.54218) මෙහි Paste කළ විට සිතියමේ සැබෑ ස්ථානය ස්වයංක්‍රීයව පෙන්වයි.',
            'Google Maps இல் வலது கிளிக் செய்து பெறும் ஆள்கூறுகளை (எ.கா: 5.95124, 80.54218) இங்கு இட்டால் வரைபடத்தில் சரியான இடம் காட்டப்படும்.',
            'Paste Google Maps coordinates (e.g. 5.95124, 80.54218) to automatically pin the exact location on the Leaflet map.'
          )}
        </p>
      </div>

      <div className="rounded-xl border border-violet-200/80 bg-violet-50/60 p-3 dark:border-violet-700/60 dark:bg-violet-950/40">
        <p className="mb-2 text-[11px] font-bold text-violet-950 dark:text-amber-200">
          {pickLang(lang, 'හතර මායිම් (Four Boundaries)', 'நான்கு எல்லைகள் (Four Boundaries)', 'Four Boundaries (N / E / S / W)')}
        </p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{pickLang(lang, 'උතුර (North)', 'வடக்கு (North)', 'North Boundary')}</label>
            <input
              value={form.boundary_north || ''}
              onChange={(e) => setForm({ ...form, boundary_north: e.target.value })}
              placeholder={pickLang(lang, 'උදා: ප්‍රධාන මාර්ගය / කැබලි අංක ...', 'எ.கா: வீதி / துண்டு ...', 'e.g. Main Road / Lot ...')}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{pickLang(lang, 'නැගෙනහිර (East)', 'கிழக்கு (East)', 'East Boundary')}</label>
            <input
              value={form.boundary_east || ''}
              onChange={(e) => setForm({ ...form, boundary_east: e.target.value })}
              placeholder={pickLang(lang, 'උදා: කැබලි අංක ... / ඉඩම', 'எ.கா: துண்டு ...', 'e.g. Lot ... / Adjoining land')}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{pickLang(lang, 'දකුණ (South)', 'தெற்கு (South)', 'South Boundary')}</label>
            <input
              value={form.boundary_south || ''}
              onChange={(e) => setForm({ ...form, boundary_south: e.target.value })}
              placeholder={pickLang(lang, 'උදා: ඇළ මාර්ගය / කැබලි අංක ...', 'எ.கா: கால்வாய் / துண்டு ...', 'e.g. Canal / Lot ...')}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{pickLang(lang, 'බටහිර (West)', 'மேற்கு (West)', 'West Boundary')}</label>
            <input
              value={form.boundary_west || ''}
              onChange={(e) => setForm({ ...form, boundary_west: e.target.value })}
              placeholder={pickLang(lang, 'උදා: කැබලි අංක ... / ඉඩම', 'எ.கா: துண்டு ...', 'e.g. Lot ... / Adjoining land')}
              className={inputCls}
            />
          </div>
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්ව දිනය', 'நிலைத் திகதி', 'Status Date')}</label>
          <input type="date" value={form.status_date} onChange={(e) => setForm({ ...form, status_date: e.target.value })} className={inputCls} />
        </div>
        {/* Reason for Pause / Delay at Current Status */}
        <div className="sm:col-span-2">
          <label className={labelCls}>
            {pickLang(lang, 'වත්මන් තත්ත්වයේ නැවතී තිබීමට හේතුව (Pause Reason)', 'தற்போதைய நிலையில் தாமதமாகக் காரணம்', 'Reason Held / Paused at Current Status')}
          </label>
          <input
            value={form.status_pause_reason || ''}
            onChange={(e) => setForm({ ...form, status_pause_reason: e.target.value })}
            placeholder={pickLang(lang, 'තත්ත්වය නැවතී ඇත්නම් හේතුව සඳහන් කරන්න...', 'காரணம் இருப்பின் குறிப்பிடவும்...', 'Specify reason if paused or delayed...')}
            className={inputCls}
          />
        </div>
      </div>

      {/* Litigation / Court Case Management */}
      <div className="rounded-xl border border-rose-200/80 bg-rose-50/60 p-3 dark:border-rose-500/30 dark:bg-rose-950/35">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-rose-950 dark:text-rose-200">
            <input
              type="checkbox"
              checked={Boolean(form.has_court_case)}
              onChange={(e) => setForm({ ...form, has_court_case: e.target.checked })}
              className="h-4 w-4 rounded accent-rose-600"
            />
            {pickLang(lang, 'නඩුවක් පවතී (Court Case / Litigation)', 'வழக்கு உள்ளது', 'Active / Recorded Court Case')}
          </label>
          {form.has_court_case && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                  form.court_case_closed
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200'
                }`}
              >
                {form.court_case_closed
                  ? pickLang(lang, `නඩුව අවසන් (${form.court_case_closed_date || ''})`, 'வழக்கு முடிந்தது', 'Case Closed')
                  : pickLang(lang, 'නඩුව ක්‍රියාත්මකයි', 'வழக்கு நிலுவையில்', 'Case Open / Active')}
              </span>
              {!form.court_case_closed ? (
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      court_case_closed: true,
                      court_case_closed_date: new Date().toISOString().slice(0, 10),
                      court_case_status: form.court_case_status || 'නඩුව අවසන් කරන ලදී',
                    })
                  }
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                >
                  {pickLang(lang, 'නඩුව අවසන් කිරීම', 'வழக்கை முடி', 'Close Case')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      court_case_closed: false,
                      court_case_reopened_date: new Date().toISOString().slice(0, 10),
                    })
                  }
                  className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                >
                  {pickLang(lang, 'නඩුව නැවත ඇරඹීම', 'வழக்கை மீண்டும் திற', 'Reopen Case')}
                </button>
              )}
            </div>
          )}
        </div>
        {form.has_court_case && (
          <div className="mt-2.5 space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>
                <label className={labelCls}>{pickLang(lang, 'නඩු අංකය', 'வழக்கு எண்', 'Case Number')}</label>
                <input
                  value={form.court_case_no || ''}
                  onChange={(e) => setForm({ ...form, court_case_no: e.target.value })}
                  placeholder="DC / HC / SC ..."
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>{pickLang(lang, 'නඩුව ගොනු කළ ක්‍රමවේදය', 'வழக்கு தாக்கல் முறை', 'Filing Method')}</label>
                <select
                  value={form.court_case_filing_method || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      court_case_filing_method: e.target.value as LandParcel['court_case_filing_method'],
                    })
                  }
                  className={inputCls}
                >
                  <option value="">— {pickLang(lang, 'තෝරන්න', 'தேர்ந்தெடுக்கவும்', 'Select')} —</option>
                  <option value="sec_33">33 වගන්තිය යටතේ</option>
                  <option value="sec_10_1_b_ag">10(1)(b) වගන්තිය යටතේ නීතිපති</option>
                  <option value="other">{pickLang(lang, 'වෙනත් (ටයිප් කරන්න)', 'ஏனையவை', 'Other (Type)')}</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{pickLang(lang, 'නඩුවේ තත්ත්වය', 'வழக்கின் நிலை', 'Court Case Status')}</label>
                <input
                  value={form.court_case_status || ''}
                  onChange={(e) => setForm({ ...form, court_case_status: e.target.value })}
                  placeholder={pickLang(lang, 'වත්මන් තත්ත්වය ටයිප් කරන්න...', 'நிலை...', 'Type current case status...')}
                  className={inputCls}
                />
              </div>
            </div>
            {form.court_case_filing_method === 'other' && (
              <div>
                <label className={labelCls}>{pickLang(lang, 'වෙනත් ක්‍රමවේදය සඳහන් කරන්න', 'ஏனைய முறை விபரம்', 'Specify Filing Method')}</label>
                <input
                  value={form.court_case_filing_other || ''}
                  onChange={(e) => setForm({ ...form, court_case_filing_other: e.target.value })}
                  className={inputCls}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* State Land Handover to Relevant Subject */}
      <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-3 dark:border-indigo-500/30 dark:bg-indigo-950/35">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-indigo-950 dark:text-indigo-200">
          <input
            type="checkbox"
            checked={Boolean(form.state_land_handed_over)}
            onChange={(e) =>
              setForm({
                ...form,
                state_land_handed_over: e.target.checked,
                state_land_handover_date:
                  e.target.checked && !form.state_land_handover_date
                    ? new Date().toISOString().slice(0, 10)
                    : form.state_land_handover_date,
              })
            }
            className="h-4 w-4 rounded accent-indigo-600"
          />
          {pickLang(
            lang,
            'රජයේ ඉඩම් පැවරීම අදාළ විෂයට භාර දී ඇත',
            'அரச காணி ஒப்படைப்பு உரிய விடயத்திற்கு ஒப்படைக்கப்பட்டது',
            'State Land Handover Handed Over to Relevant Subject'
          )}
        </label>
        {form.state_land_handed_over && (
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className={labelCls}>{pickLang(lang, 'භාර දුන් විෂය / නිලධාරියා', 'ஒப்படைக்கப்பட்ட விடயம்', 'Handed Over Subject / Officer')}</label>
              <input
                value={form.state_land_handover_subject || ''}
                onChange={(e) => setForm({ ...form, state_land_handover_subject: e.target.value })}
                placeholder={pickLang(lang, 'උදා: රජයේ ඉඩම් විෂය / පරිපාලන ග්‍රාම නිලධාරී', 'விடயம்...', 'Subject / Branch...')}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{pickLang(lang, 'භාර දුන් දිනය', 'ஒப்படைத்த திகதி', 'Handover Date')}</label>
              <input
                type="date"
                value={form.state_land_handover_date || ''}
                onChange={(e) => setForm({ ...form, state_land_handover_date: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
        )}
      </div>

      {/* Returned State Registration Form & Section 44 Institution Letter Uploads */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-violet-200/80 bg-violet-50/60 p-2.5 dark:border-violet-700/60 dark:bg-violet-950/40">
          <p className="mb-1.5 text-[11px] font-bold text-violet-950 dark:text-amber-200">
            {pickLang(lang, 'රජයේ අයිතිය ලියාපදිංචි ආකෘති පත්‍රය', 'அரச உரிமைப் பதிவுப் படிவம்', 'Returned State Title Registration Form')}
          </p>
          {form.state_registration_form ? (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-white/85 px-2 py-1.5 text-xs dark:bg-violet-900/50">
              <span className="truncate font-medium text-violet-950 dark:text-white">{form.state_registration_form.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                {(form.state_registration_form.previewDataUrl || form.state_registration_form.url) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onPreviewAttachment && form.state_registration_form) {
                        onPreviewAttachment('රජයේ අයිතිය ලියාපදිංචි ආකෘති පත්‍රය', form.state_registration_form);
                      }
                    }}
                    className="font-semibold text-violet-700 hover:underline dark:text-amber-300"
                  >
                    {pickLang(lang, 'බලන්න', 'பார்', 'View')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setForm({ ...form, state_registration_form: undefined })}
                  className="text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-violet-400 bg-white/70 px-2.5 py-2 text-[11px] font-semibold text-violet-900 hover:bg-violet-100 dark:border-amber-400/40 dark:bg-violet-900/40 dark:text-amber-200">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingParcelDoc === 'state_reg' ? 'Uploading...' : pickLang(lang, 'ආකෘති පත්‍රය Upload කරන්න', 'படிவத்தைப் பதிவேற்று', 'Upload Registration Form')}</span>
              <input type="file" accept=".pdf,image/*" onChange={(e) => void handleParcelAttachmentUpload('state_reg', e)} className="hidden" />
            </label>
          )}
        </div>

        <div className="rounded-xl border border-violet-200/80 bg-violet-50/60 p-2.5 dark:border-violet-700/60 dark:bg-violet-950/40">
          <p className="mb-1.5 text-[11px] font-bold text-violet-950 dark:text-amber-200">
            {pickLang(lang, '44 වගන්තිය යටතේ ආයතනයෙන් ලැබෙන ලිපිය', 'பிரிவு 44 நிறுவனக் கடிதம்', 'Returned Sec 44 Institutional Letter')}
          </p>
          {form.sec44_institution_letter ? (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-white/85 px-2 py-1.5 text-xs dark:bg-violet-900/50">
              <span className="truncate font-medium text-violet-950 dark:text-white">{form.sec44_institution_letter.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                {(form.sec44_institution_letter.previewDataUrl || form.sec44_institution_letter.url) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onPreviewAttachment && form.sec44_institution_letter) {
                        onPreviewAttachment('44 වගන්තිය යටතේ ආයතනයෙන් ලැබෙන ලිපිය', form.sec44_institution_letter);
                      }
                    }}
                    className="font-semibold text-violet-700 hover:underline dark:text-amber-300"
                  >
                    {pickLang(lang, 'බලන්න', 'பார்', 'View')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setForm({ ...form, sec44_institution_letter: undefined })}
                  className="text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-violet-400 bg-white/70 px-2.5 py-2 text-[11px] font-semibold text-violet-900 hover:bg-violet-100 dark:border-amber-400/40 dark:bg-violet-900/40 dark:text-amber-200">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingParcelDoc === 'sec44_letter' ? 'Uploading...' : pickLang(lang, 'ආයතන ලිපිය Upload කරන්න', 'நிறுவனக் கடிதம் பதிவேற்று', 'Upload Sec 44 Letter')}</span>
              <input type="file" accept=".pdf,image/*" onChange={(e) => void handleParcelAttachmentUpload('sec44_letter', e)} className="hidden" />
            </label>
          )}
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
  onPrint10_1aAdvance,
  onCancel,
  onSave,
}: {
  lang: Language;
  mode: 'create' | 'edit';
  initial?: LandPerson;
  parentParcelId?: string;
  dataset: LandAcquisitionDataset;
  onPrint10_1aAdvance?: (parcel: LandParcel, person?: LandPerson) => void;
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
          status_date: initial.status_date || '',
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
          current_status: PERSON_STATUS_OPTIONS[0].code,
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
    const items = OWNERSHIP_TYPE_OPTIONS.map((o) => ({
      value: o.code,
      label: formatOptionByLang(o.code, OWNERSHIP_TYPE_OPTIONS, lang),
    }));
    const raw = (form.ownership_type || '').trim();
    if (
      raw &&
      !OWNERSHIP_TYPE_OPTIONS.some(
        (o) =>
          o.code.toLowerCase() === raw.toLowerCase() ||
          o.si.toLowerCase() === raw.toLowerCase() ||
          o.en.toLowerCase() === raw.toLowerCase()
      )
    ) {
      return [{ value: raw, label: raw }, ...items];
    }
    return items;
  }, [form.ownership_type, lang]);

  const personStatusChoices = useMemo(() => {
    const items = PERSON_STATUS_OPTIONS.map((o) => ({
      value: o.code,
      label: formatOptionByLang(o.code, PERSON_STATUS_OPTIONS, lang),
    }));
    const raw = (form.current_status || '').trim();
    if (
      raw &&
      !PERSON_STATUS_OPTIONS.some(
        (o) =>
          o.code.toLowerCase() === raw.toLowerCase() ||
          o.si.toLowerCase() === raw.toLowerCase() ||
          o.en.toLowerCase() === raw.toLowerCase() ||
          o.ta.toLowerCase() === raw.toLowerCase()
      )
    ) {
      return [{ value: raw, label: raw }, ...items];
    }
    return items;
  }, [form.current_status, lang]);

  const matchedOwnershipValue = useMemo(() => {
    const raw = (form.ownership_type || '').trim();
    const match = OWNERSHIP_TYPE_OPTIONS.find(
      (o) =>
        o.code.toLowerCase() === raw.toLowerCase() ||
        o.si.toLowerCase() === raw.toLowerCase() ||
        o.en.toLowerCase() === raw.toLowerCase()
    );
    return match ? match.code : raw;
  }, [form.ownership_type]);

  const matchedStatusValue = useMemo(() => {
    const raw = (form.current_status || '').trim();
    const match = PERSON_STATUS_OPTIONS.find(
      (o) =>
        o.code.toLowerCase() === raw.toLowerCase() ||
        o.si.toLowerCase() === raw.toLowerCase() ||
        o.en.toLowerCase() === raw.toLowerCase() ||
        o.ta.toLowerCase() === raw.toLowerCase()
    );
    return match ? match.code : raw;
  }, [form.current_status]);

  const linkedParcel = dataset.land_parcel.find((p) => p.id === form.parcel_id || p.parcel_id === form.parcel_id);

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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'දුරකථන අංකය', 'தொலைபேசி', 'Contact Number')}</label>
          <input value={form.contact_number} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'හිමිකම් වර්ගය', 'உரிமை வகை', 'Ownership Type')}</label>
          <select
            value={matchedOwnershipValue}
            onChange={(e) => setForm({ ...form, ownership_type: e.target.value })}
            className={inputCls}
          >
            {ownershipChoices.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'වත්මන් තත්ත්වය (current_status)', 'தற்போதைய நிலை', 'Current Status')}</label>
          <select
            value={matchedStatusValue}
            onChange={(e) => setForm({ ...form, current_status: e.target.value })}
            className={inputCls}
          >
            {personStatusChoices.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්ව දිනය (status-date)', 'நிலைத் திகதி', 'Status Date')}</label>
          <input
            type="date"
            value={form.status_date || ''}
            onChange={(e) => setForm({ ...form, status_date: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      {isPerson10_1aStatus(form.current_status) && linkedParcel && onPrint10_1aAdvance && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-2 text-xs dark:border-amber-500/40 dark:bg-amber-950/40">
          <span className="font-semibold text-amber-950 dark:text-amber-200">
            {pickLang(
              lang,
              '10(1)(අ) තීරණය මුද්‍රණය කළ පසු තක්සේරු වාර්තාව ඉල්ලා යැවීමේ අදියරට ස්වයංක්‍රීයව යාවත්කාලීන වේ.',
              '10(1)(அ) தீர்மானம் அச்சிட்டவுடன் அடுத்த கட்டத்திற்குச் செல்லும்.',
              'Printing 10(1)(a) Decision automatically advances to Valuation Report Requested.'
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              const pid = (form.personal_id || form.id).trim();
              const savedPer: LandPerson = {
                ...form,
                personal_id: pid,
                person_id: pid,
                ...(mode === 'create' ? { id: pid } : {}),
              };
              onSave(savedPer);
              onPrint10_1aAdvance(linkedParcel, savedPer);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            <Printer className="h-3.5 w-3.5" />
            {pickLang(lang, 'තීරණය මුද්‍රණය කර ඊළඟට යන්න', 'அச்சிட்டு முன்னேறு', 'Print 10(1)(a) & Advance')}
          </button>
        </div>
      )}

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

  const computeCompTotal = (c: LandCompensation): number =>
    Number(c.land_value || 0) +
    Number(c.building_value || 0) +
    Number(c.crop_value || 0) +
    Number(c.other_approved || 0) +
    Number(c.statutory_compensation || 0) +
    Number(c.regulation_2008_allowance || 0) +
    Number(c.development_value || 0) +
    Number(c.rent_act_amount || 0) +
    Number(c.leasehold_right || 0) +
    Number(c.unclaimed_nominal_value || 0) +
    Number(c.complete_compensation || 0);

  const buildCompensationBaselineNote = (c: LandCompensation): string => {
    const total = c.compensation_amount || computeCompTotal(c);
    const statusText = formatOptionByLang(c.current_status, COMPENSATION_STATUS_OPTIONS, lang);
    if (lang === 'si') {
      return `ඉඩම: LKR ${c.land_value.toLocaleString()}, ගොඩනැගිලි: LKR ${c.building_value.toLocaleString()}, බෝග: LKR ${c.crop_value.toLocaleString()}, වෙනත්: LKR ${c.other_approved.toLocaleString()}, ව්‍යවස්ථාපිත: LKR ${(c.statutory_compensation || 0).toLocaleString()}, 2008 රෙගුලාසි: LKR ${(c.regulation_2008_allowance || 0).toLocaleString()}, සංවර්ධන: LKR ${(c.development_value || 0).toLocaleString()}, කුලී පනත: LKR ${(c.rent_act_amount || 0).toLocaleString()}, බදු: LKR ${(c.leasehold_right || 0).toLocaleString()}, හිමිකම් නොකී: LKR ${(c.unclaimed_nominal_value || 0).toLocaleString()}, සම්පූර්ණ වන්දි: LKR ${(c.complete_compensation || 0).toLocaleString()} | මුළු වන්දිය: LKR ${total.toLocaleString()} | තත්ත්වය: ${statusText}${c.voucher_number ? ` | වවුචරය: ${c.voucher_number}` : ''}${c.payment_date ? ` | ගෙවූ දිනය: ${c.payment_date}` : ''}`;
    }
    return `Land: LKR ${c.land_value.toLocaleString()}, Building: LKR ${c.building_value.toLocaleString()}, Crop: LKR ${c.crop_value.toLocaleString()}, Other: LKR ${c.other_approved.toLocaleString()} | Total: LKR ${total.toLocaleString()} | Status: ${statusText}${c.voucher_number ? ` | Voucher: ${c.voucher_number}` : ''}${c.payment_date ? ` | Paid: ${c.payment_date}` : ''}`;
  };

  const [form, setForm] = useState<LandCompensation>(() => {
    if (initial) {
      return {
        ...initial,
        project_code: initial.project_code || initialParcel?.project_code || initialProject?.project_code || '',
        project_name: initial.project_name || initialProject?.project_name || '',
        personal_id: initial.personal_id || parcelPersons[0]?.personal_id || initial.person_id,
        statutory_compensation: initial.statutory_compensation ?? 0,
        regulation_2008_allowance: initial.regulation_2008_allowance ?? 0,
        development_value: initial.development_value ?? 0,
        rent_act_amount: initial.rent_act_amount ?? 0,
        leasehold_right: initial.leasehold_right ?? 0,
        unclaimed_nominal_value: initial.unclaimed_nominal_value ?? 0,
        complete_compensation: initial.complete_compensation ?? 0,
      };
    }
    const blank: LandCompensation = {
      id: `CMP-${String(Date.now()).slice(-6)}`,
      project_code: initialParcel?.project_code || initialProject?.project_code || '',
      project_name: initialProject?.project_name || '',
      parcel_id: parcelId,
      personal_id: parcelPersons[0]?.personal_id || parcelPersons[0]?.id || '',
      person_id: parcelPersons[0]?.id || '',
      compensation_amount: 0,
      current_status: COMPENSATION_STATUS_OPTIONS[0].code,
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
      statutory_compensation: 0,
      regulation_2008_allowance: 0,
      development_value: 0,
      rent_act_amount: 0,
      leasehold_right: 0,
      unclaimed_nominal_value: 0,
      complete_compensation: 0,
    };
    return blank;
  });
  const [autoNotesSync, setAutoNotesSync] = useState<boolean>(() => mode === 'create' || !initial?.notes?.trim());

  const updateCompWithNotes = (next: LandCompensation) => {
    if (autoNotesSync) {
      setForm({ ...next, notes: buildCompensationBaselineNote(next) });
    } else {
      setForm(next);
    }
  };

  const updateCompNumericField = (field: keyof LandCompensation, val: number) => {
    const nextDraft = { ...form, [field]: val };
    const total = computeCompTotal(nextDraft);
    updateCompWithNotes({ ...nextDraft, compensation_amount: total });
  };

  const compStatusChoices = useMemo(() => {
    const items = COMPENSATION_STATUS_OPTIONS.map((o) => ({
      value: o.code,
      label: formatOptionByLang(o.code, COMPENSATION_STATUS_OPTIONS, lang),
    }));
    const raw = (form.current_status || '').trim();
    if (
      raw &&
      !COMPENSATION_STATUS_OPTIONS.some(
        (o) =>
          o.code.toLowerCase() === raw.toLowerCase() ||
          o.si.toLowerCase() === raw.toLowerCase() ||
          o.en.toLowerCase() === raw.toLowerCase() ||
          o.ta.toLowerCase() === raw.toLowerCase()
      )
    ) {
      return [{ value: raw, label: raw }, ...items];
    }
    return items;
  }, [form.current_status, lang]);

  const matchedCompStatusValue = useMemo(() => {
    const raw = (form.current_status || '').trim();
    const match = COMPENSATION_STATUS_OPTIONS.find(
      (o) =>
        o.code.toLowerCase() === raw.toLowerCase() ||
        o.si.toLowerCase() === raw.toLowerCase() ||
        o.en.toLowerCase() === raw.toLowerCase() ||
        o.ta.toLowerCase() === raw.toLowerCase()
    );
    return match ? match.code : raw;
  }, [form.current_status]);

  const autoSum = computeCompTotal(form);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const selParcel = dataset.land_parcel.find((p) => p.id === form.parcel_id);
        const selProj = dataset.Land_projects.find((pr) => pr.id === selParcel?.project_id);
        const selPerson = dataset.Land_person.find((per) => per.id === form.person_id || per.personal_id === form.person_id);
        const finalRecord: LandCompensation = {
          ...form,
          project_code: form.project_code || selParcel?.project_code || selProj?.project_code || '',
          project_name: form.project_name || selProj?.project_name || '',
          personal_id: selPerson?.personal_id || form.personal_id || form.person_id,
          compensation_amount: form.compensation_amount || autoSum,
        };
        if (!finalRecord.notes.trim()) {
          finalRecord.notes = buildCompensationBaselineNote(finalRecord);
        }
        onSave(finalRecord);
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
              updateCompWithNotes({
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
              updateCompWithNotes({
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
          <input type="number" min={0} value={form.land_value} onChange={(e) => updateCompNumericField('land_value', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගොඩනැගිලි', 'கட்டிடம்', 'Building Value')}</label>
          <input type="number" min={0} value={form.building_value} onChange={(e) => updateCompNumericField('building_value', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'බෝග හා ගස්', 'பயிர் மதிப்பு', 'Crop Value')}</label>
          <input type="number" min={0} value={form.crop_value} onChange={(e) => updateCompNumericField('crop_value', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වෙනත් අනුමත', 'ஏனையவை', 'Other Approved')}</label>
          <input type="number" min={0} value={form.other_approved} onChange={(e) => updateCompNumericField('other_approved', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ව්‍යවස්ථාපිත වන්දි', 'சட்ட நட்டஈடு', 'Statutory Compensation')}</label>
          <input type="number" min={0} value={form.statutory_compensation ?? 0} onChange={(e) => updateCompNumericField('statutory_compensation', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, '2008 රෙගුලාසි අමතර වන්දි', '2008 ஒழுங்குமுறை மேலதிக நட்டஈடு', '2008 Regulation Allowance')}</label>
          <input type="number" min={0} value={form.regulation_2008_allowance ?? 0} onChange={(e) => updateCompNumericField('regulation_2008_allowance', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'සංවර්ධන වටිනාකම', 'அபிவிருத்தி மதிப்பு', 'Development Value')}</label>
          <input type="number" min={0} value={form.development_value ?? 0} onChange={(e) => updateCompNumericField('development_value', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'කුලී පනත අනුව', 'வாடகைச் சட்டப்படி', 'Rent Act Amount')}</label>
          <input type="number" min={0} value={form.rent_act_amount ?? 0} onChange={(e) => updateCompNumericField('rent_act_amount', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'බදු අයිතිය', 'குத்தகை உரிமை', 'Leasehold Right')}</label>
          <input type="number" min={0} value={form.leasehold_right ?? 0} onChange={(e) => updateCompNumericField('leasehold_right', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'හිමිකම් නොකී කොටසේ නාමික අගය', 'உரிமை கோராத பெயரளவு மதிப்பு', 'Unclaimed Nominal Value')}</label>
          <input type="number" min={0} value={form.unclaimed_nominal_value ?? 0} onChange={(e) => updateCompNumericField('unclaimed_nominal_value', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>{pickLang(lang, 'සම්පූර්ණ වන්දි', 'முழுமையான நட்டஈடு', 'Complete Compensation')}</label>
          <input type="number" min={0} value={form.complete_compensation ?? 0} onChange={(e) => updateCompNumericField('complete_compensation', Number(e.target.value || 0))} className={`${inputCls} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>{pickLang(lang, 'මුළු වන්දි මුදල (LKR)', 'மொத்த நட்டஈடு (LKR)', 'Total Compensation (LKR)')}</label>
          <input
            type="number"
            required
            value={form.compensation_amount}
            onChange={(e) => updateCompWithNotes({ ...form, compensation_amount: Number(e.target.value || 0) })}
            className={`${inputCls} font-mono font-bold`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</label>
          <select
            value={matchedCompStatusValue}
            onChange={(e) => updateCompWithNotes({ ...form, current_status: e.target.value })}
            className={inputCls}
          >
            {compStatusChoices.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වවුචර් අංකය', 'வவுச்சர் எண்', 'Voucher Number')}</label>
          <input
            value={form.voucher_number}
            onChange={(e) => updateCompWithNotes({ ...form, voucher_number: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>{pickLang(lang, 'තක්සේරු දිනය', 'மதிப்பீட்டுத் திகதி', 'Valuation Date')}</label>
          <input
            type="date"
            value={form.valuation_date}
            onChange={(e) => updateCompWithNotes({ ...form, valuation_date: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ගෙවූ දිනය', 'கொடுப்பனவுத் திகதி', 'Payment Date')}</label>
          <input
            type="date"
            value={form.payment_date}
            onChange={(e) => updateCompWithNotes({ ...form, payment_date: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-violet-900 dark:text-violet-200">
            {pickLang(lang, 'සටහන් (මූලික විස්තරය ස්වයංක්‍රීයව)', 'குறிப்புகள்', 'Notes (Auto-Generated Summary)')}
          </label>
          <button
            type="button"
            onClick={() => {
              setAutoNotesSync(true);
              setForm({ ...form, notes: buildCompensationBaselineNote(form) });
            }}
            className="text-[11px] font-bold text-violet-700 hover:underline dark:text-amber-300"
          >
            {pickLang(lang, 'සාරාංශය සටහන් තුළට පුරවන්න', 'சுருக்கத்தை நிரப்பு', 'Fill Summary Note')}
          </button>
        </div>
        <textarea
          rows={2}
          value={form.notes}
          onChange={(e) => {
            setAutoNotesSync(false);
            setForm({ ...form, notes: e.target.value });
          }}
          placeholder={buildCompensationBaselineNote(form)}
          className={inputCls}
        />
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

  const parsedWht = extractWhtFromNotes(initial?.notes);
  const initialGross = initial ? (initial.interest_amount ?? initial.compensation_amount ?? 0) : 0;
  const initialWhtRate = initial?.withholding_tax_rate ?? parsedWht.rate ?? 0;
  const initialWhtAmount =
    initial?.withholding_tax_amount ??
    (parsedWht.taxAmount || Math.round(initialGross * (initialWhtRate / 100)));
  const initialNet =
    initial?.net_interest_amount ??
    parsedWht.netAmount ??
    Math.max(0, initialGross - initialWhtAmount);

  const [form, setForm] = useState<LandInterest>(
    initial
      ? {
          ...initial,
          project_code: initial.project_code || initialParcel?.project_code || initialProject?.project_code || '',
          project_name: initial.project_name || initialProject?.project_name || '',
          personal_id: initial.personal_id || firstOwner?.personal_id || initial.person_id,
          compensation_amount: initial.compensation_amount ?? initial.interest_amount,
          withholding_tax_rate: initialWhtRate,
          withholding_tax_amount: initialWhtAmount,
          net_interest_amount: initialNet,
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
          withholding_tax_rate: 0,
          withholding_tax_amount: 0,
          net_interest_amount: 0,
          current_status: INTEREST_STATUS_OPTIONS[0].code,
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

  const interestStatusChoices = useMemo(() => {
    const items = INTEREST_STATUS_OPTIONS.map((o) => ({
      value: o.code,
      label: formatOptionByLang(o.code, INTEREST_STATUS_OPTIONS, lang),
    }));
    const raw = (form.current_status || '').trim();
    if (
      raw &&
      !INTEREST_STATUS_OPTIONS.some(
        (o) =>
          o.code.toLowerCase() === raw.toLowerCase() ||
          o.si.toLowerCase() === raw.toLowerCase() ||
          o.en.toLowerCase() === raw.toLowerCase() ||
          o.ta.toLowerCase() === raw.toLowerCase()
      )
    ) {
      return [{ value: raw, label: raw }, ...items];
    }
    return items;
  }, [form.current_status, lang]);

  const matchedInterestStatusValue = useMemo(() => {
    const raw = (form.current_status || '').trim();
    const match = INTEREST_STATUS_OPTIONS.find(
      (o) =>
        o.code.toLowerCase() === raw.toLowerCase() ||
        o.si.toLowerCase() === raw.toLowerCase() ||
        o.en.toLowerCase() === raw.toLowerCase() ||
        o.ta.toLowerCase() === raw.toLowerCase()
    );
    return match ? match.code : raw;
  }, [form.current_status]);

  const recomputeTax = (grossAmount: number, whtRate: number) => {
    const tax = Math.round(Math.max(0, grossAmount) * (Math.max(0, whtRate) / 100));
    const net = Math.max(0, grossAmount - tax);
    return { tax, net };
  };

  const handleAutoComputeInterest = () => {
    const fromMs = Date.parse(form.interest_period_from);
    const toMs = Date.parse(form.interest_period_to);
    if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) return;
    const days = Math.round((toMs - fromMs) / 86400000);
    const computed = Math.round(principalLkr * (form.interest_rate / 100) * (days / 365));
    const whtRate = Number(form.withholding_tax_rate || 0);
    const { tax, net } = recomputeTax(computed, whtRate);
    setForm((prev) => ({
      ...prev,
      interest_amount: computed,
      compensation_amount: computed,
      withholding_tax_amount: tax,
      net_interest_amount: net,
      notes: `Auto-computed (${days} days @ ${form.interest_rate}% p.a. on LKR ${principalLkr.toLocaleString()})`,
    }));
  };

  const whtRateNum = Number(form.withholding_tax_rate || 0);
  const whtTaxNum = Number(form.withholding_tax_amount || 0);
  const netInterestNum = form.net_interest_amount ?? Math.max(0, form.interest_amount - whtTaxNum);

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
          withholding_tax_rate: whtRateNum,
          withholding_tax_amount: whtTaxNum,
          net_interest_amount: netInterestNum,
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
          <label className={labelCls}>{pickLang(lang, '38(a) අතුරු විධාන නිකුත් කළ දිනය', '38(a) இடைக்கால ஆணைத் திகதி', '38(a) Proviso Issue Date')}</label>
          <input
            type="date"
            value={form.interest_period_from}
            onChange={(e) => setForm({ ...form, interest_period_from: e.target.value, valuation_date: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වන්දි මුදල් ගෙවූ දිනය', 'நட்டஈடு செலுத்திய திகதி', 'Compensation Paid Date')}</label>
          <input
            type="date"
            value={form.interest_period_to}
            onChange={(e) => setForm({ ...form, interest_period_to: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'පොලී අනුපාතය (7% හෝ 3%)', 'வட்டி வீதம் (7% அல்லது 3%)', 'Interest Rate (7% or 3%)')}</label>
          <div className="grid grid-cols-2 gap-1.5">
            {[7, 3].map((rateOpt) => (
              <button
                key={rateOpt}
                type="button"
                onClick={() => setForm({ ...form, interest_rate: rateOpt })}
                className={`rounded-xl border px-3 py-2 font-mono text-xs font-bold transition ${
                  Number(form.interest_rate) === rateOpt
                    ? 'border-amber-500 bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow'
                    : 'border-violet-200 bg-white text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200'
                }`}
              >
                {rateOpt}%
              </button>
            ))}
          </div>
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
          <label className={labelCls}>{pickLang(lang, 'මුළු පොලී මුදල (LKR)', 'மொத்த வட்டித் தொகை (LKR)', 'Gross Interest (LKR)')}</label>
          <input
            type="number"
            required
            value={form.interest_amount}
            onChange={(e) => {
              const v = Number(e.target.value || 0);
              const { tax, net } = recomputeTax(v, whtRateNum);
              setForm({
                ...form,
                interest_amount: v,
                compensation_amount: v,
                withholding_tax_amount: tax,
                net_interest_amount: net,
              });
            }}
            className={`${inputCls} font-mono font-bold`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</label>
          <select
            value={matchedInterestStatusValue}
            onChange={(e) => setForm({ ...form, current_status: e.target.value })}
            className={inputCls}
          >
            {interestStatusChoices.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'වවුචර් අංකය / චෙක්පත් අංකය', 'வவுச்சர் / காசோலை எண்', 'Voucher / Cheque Number')}</label>
          <input value={form.voucher_number} onChange={(e) => setForm({ ...form, voucher_number: e.target.value })} className={`${inputCls} font-mono`} />
        </div>
      </div>

      {/* Withholding Tax (WHT) Separate Calculation Panel */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-violet-200/80 bg-violet-50/75 p-3 sm:grid-cols-3 dark:border-amber-400/25 dark:bg-violet-950/60">
        <div>
          <label className={labelCls}>{pickLang(lang, 'රඳවා ගැනීමේ බදු ප්‍රතිශතය (%)', 'பிடித்த வரி வீதம் (%)', 'Withholding Tax (%)')}</label>
          <input
            type="number"
            min={0}
            max={100}
            step="0.5"
            value={whtRateNum}
            onChange={(e) => {
              const r = Number(e.target.value || 0);
              const { tax, net } = recomputeTax(form.interest_amount, r);
              setForm({
                ...form,
                withholding_tax_rate: r,
                withholding_tax_amount: tax,
                net_interest_amount: net,
              });
            }}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'අය කළ රඳවා ගැනීමේ බද්ද (LKR)', 'பிடித்த வரித் தொகை (LKR)', 'Withholding Tax Amount')}</label>
          <input
            type="number"
            min={0}
            value={whtTaxNum}
            onChange={(e) => {
              const tVal = Number(e.target.value || 0);
              setForm({
                ...form,
                withholding_tax_amount: tVal,
                net_interest_amount: Math.max(0, form.interest_amount - tVal),
              });
            }}
            className={`${inputCls} font-mono font-semibold text-rose-700 dark:text-rose-300`}
          />
        </div>
        <div>
          <label className={labelCls}>{pickLang(lang, 'ශුද්ධ පොලී මුදල (LKR)', 'நிகர வட்டித் தொகை (LKR)', 'Net Interest Payable')}</label>
          <input
            type="number"
            min={0}
            value={netInterestNum}
            onChange={(e) => setForm({ ...form, net_interest_amount: Number(e.target.value || 0) })}
            className={`${inputCls} font-mono font-bold text-emerald-700 dark:text-emerald-300`}
          />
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
  person?: LandPerson | null;
  project?: LandProject;
  owners: LandPerson[];
  comps: LandCompensation[];
  lang: Language;
  officeSettings?: OfficeSettings;
  onAfterPrintAdvance10_1a?: (parcel: LandParcel, person?: LandPerson | null) => void;
  onClose: () => void;
}

export function OfficialNoticePrintModal({
  parcel,
  person,
  project,
  owners,
  comps,
  lang,
  officeSettings = createDefaultMataraOfficeSettings(),
  onAfterPrintAdvance10_1a,
  onClose,
}: NoticePrintModalProps) {
  if (!parcel) return null;
  const stage = ACQUISITION_STAGES.find((s) => s.code === parcel.current_status);
  const totalComp = comps.reduce((sum, c) => sum + c.compensation_amount, 0);
  const is10_1aPrint =
    parcel.current_status === '12_SECTION_10' ||
    isPerson10_1aStatus(person?.current_status) ||
    owners.some((o) => isPerson10_1aStatus(o.current_status));

  const handlePrintAndAutoAdvance = () => {
    window.print();
    if (is10_1aPrint && onAfterPrintAdvance10_1a) {
      onAfterPrintAdvance10_1a(parcel, person || owners.find((o) => isPerson10_1aStatus(o.current_status)) || owners[0] || null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-violet-950/60 p-4 backdrop-blur-sm">
      <div className="royal-glass my-auto w-full max-w-2xl rounded-2xl p-6 shadow-2xl">
        <div className="no-print mb-4 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
          <h3 className="text-sm font-bold text-violet-950 dark:text-white">
            {is10_1aPrint
              ? pickLang(
                  lang,
                  '10(1)(අ) හිමිකම් තීරණය මුද්‍රණය හා ස්වයංක්‍රීය ඉදිරි අදියර',
                  '10(1)(அ) தீர்மானம் அச்சு முன்னோட்டம்',
                  'Section 10(1)(a) Decision Notice & Auto-Advance'
                )
              : pickLang(
                  lang,
                  'නිල දැන්වීම් හා ලේඛන මුද්‍රණ පෙරදසුන',
                  'அதிகாரபூர்வ அறிவிப்பு அச்சு முன்னோட்டம்',
                  'Official Acquisition Notice Summary Sheet'
                )}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintAndAutoAdvance}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-1.5 text-xs font-semibold text-white"
            >
              <Printer className="h-3.5 w-3.5" />
              {is10_1aPrint
                ? pickLang(lang, 'මුද්‍රණය කර ඊළඟ අදියරට යන්න', 'அச்சிட்டு முன்னேறு', 'Print & Advance')
                : pickLang(lang, 'මුද්‍රණය කරන්න', 'அச்சிடு', 'Print Sheet')}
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
                `${officeSettings.office_name_si} · ඉඩම් අත්පත් කර ගැනීමේ අංශය`,
                `${officeSettings.office_name_ta} · காணி சுவீகரிப்பு பிரிவு`,
                `${officeSettings.office_name_en} · Land Acquisition Division`
              )}
            </p>
            <h4 className="mt-1 text-base font-bold text-slate-900">
              {is10_1aPrint
                ? pickLang(
                    lang,
                    '1950 අංක 09 දරන ඉඩම් අත්පත් කර ගැනීමේ පනත — 10(1)(අ) වගන්තිය යටතේ හිමිකම් තීරණය',
                    '1950 காணி சுவீகரிப்புச் சட்டம் — பிரிவு 10(1)(அ) உரிமைத் தீர்மானம்',
                    'Land Acquisition Act No. 09 of 1950 — Section 10(1)(a) Ownership Decision'
                  )
                : stageLabel(lang, stage)}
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
              <p className="text-slate-500">{pickLang(lang, 'මූලික පිඹුර හා ප්‍රමාණය', 'ஆரம்பப் படம் & அளவு', 'Plan & Extent')}</p>
              <p className="font-mono font-semibold">{parcel.preliminary_plan_no || parcel.surveyPlan || '—'} · {parcel.land_extent}</p>
            </div>
          </div>

          {(parcel.boundary_north || parcel.boundary_east || parcel.boundary_south || parcel.boundary_west) && (
            <div className="mt-4 border-t border-slate-200 pt-3">
              <p className="mb-1.5 font-semibold text-slate-700">
                {pickLang(lang, 'හතර මායිම් (Four Boundaries)', 'நான்கு எல்லைகள்', 'Four Boundaries')}
              </p>
              <div className="grid grid-cols-2 gap-2 text-slate-800">
                <p><span className="font-semibold text-slate-600">{pickLang(lang, 'උතුර:', 'வடக்கு:', 'North:')}</span> {parcel.boundary_north || '—'}</p>
                <p><span className="font-semibold text-slate-600">{pickLang(lang, 'නැගෙනහිර:', 'கிழக்கு:', 'East:')}</span> {parcel.boundary_east || '—'}</p>
                <p><span className="font-semibold text-slate-600">{pickLang(lang, 'දකුණ:', 'தெற்கு:', 'South:')}</span> {parcel.boundary_south || '—'}</p>
                <p><span className="font-semibold text-slate-600">{pickLang(lang, 'බටහිර:', 'மேற்கு:', 'West:')}</span> {parcel.boundary_west || '—'}</p>
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="mb-1.5 font-semibold text-slate-700">
              {pickLang(lang, 'හිමිකම්කරුවන් / ඉඩම් හිමියන්', 'உரிமையாளர்கள்', 'Registered Claimants / Landowners')}
            </p>
            {owners.map((o) => (
              <p key={o.id} className="text-slate-800">
                • {o.person_name} — NIC: <span className="font-mono">{o.nic_number}</span> ({formatOptionByLang(o.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang)}, {o.ownership_share}) —{' '}
                <span className="font-semibold">{formatOptionByLang(o.current_status, PERSON_STATUS_OPTIONS, lang)}</span>
                {o.status_date ? ` [${o.status_date}]` : ''}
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
  const [personNicFilter, setPersonNicFilter] = useState('');
  const [auditProjectFilter, setAuditProjectFilter] = useState('');
  const [auditParcelFilter, setAuditParcelFilter] = useState('');
  const [auditPersonFilter, setAuditPersonFilter] = useState('');
  const [auditUserFilter, setAuditUserFilter] = useState('');

  const todayIsoDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const normKey = (val?: string) =>
    String(val ?? '')
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/^[/\\-]+|[/\\-]+$/g, '');

  const extractLotTok = (val?: string) => {
    const n = normKey(val);
    if (!n) return '';
    const tail = n.includes('/') ? n.split('/').pop() || n : n;
    return tail.replace(/^lot[-_]?/, '').replace(/^l[-_]?/, '') || tail;
  };

  const findParcelForRef = (parcelId?: string, projectCode?: string) => {
    const clean = normKey(parcelId);
    if (!clean) return undefined;
    const projNorm = normKey(projectCode);
    if (projNorm) {
      const cleanTok = extractLotTok(clean);
      const scoped = dataset.land_parcel.find(
        (p) =>
          (normKey(p.project_code) === projNorm || normKey(p.project_id) === projNorm) &&
          (normKey(p.id) === clean ||
            normKey(p.parcel_id) === clean ||
            normKey(p.parcel_number) === clean ||
            normKey(p.lotNo) === clean ||
            (Boolean(cleanTok) &&
              (extractLotTok(p.parcel_number) === cleanTok ||
                extractLotTok(p.parcel_id) === cleanTok ||
                extractLotTok(p.lotNo) === cleanTok)))
      );
      if (scoped) return scoped;
    }
    return dataset.land_parcel.find(
      (p) =>
        normKey(p.id) === clean ||
        normKey(p.parcel_id) === clean ||
        normKey(p.parcel_number) === clean
    );
  };

  const resolvePersonInfo = (parcelId?: string, personId?: string, personalId?: string) => {
    const idCandidates = [personalId, personId]
      .map((v) => normKey(v))
      .filter(Boolean);

    if (idCandidates.length > 0) {
      const exactMatches = dataset.Land_person.filter((per) => {
        const perIds = [per.personal_id, per.person_id, per.id]
          .map((v) => normKey(v))
          .filter(Boolean);
        return idCandidates.some((cid) => perIds.includes(cid));
      });
      if (exactMatches.length > 0) {
        return {
          name: exactMatches.map((m) => m.person_name).filter(Boolean).join(', ') || '—',
          nic: exactMatches.map((m) => m.nic_number).filter(Boolean).join(', ') || '—',
          rawNames: exactMatches.map((m) => (m.person_name || '').toLowerCase()),
          rawNics: exactMatches.map((m) => (m.nic_number || '').toLowerCase()),
        };
      }
    }

    const pcl = findParcelForRef(parcelId);
    const parcelNorm = normKey(parcelId);
    const parcelMatches = dataset.Land_person.filter((per) => {
      const perParcel = normKey(per.parcel_id);
      if (!perParcel) return false;
      if (pcl) {
        return (
          perParcel === normKey(pcl.id) ||
          perParcel === normKey(pcl.parcel_id) ||
          perParcel === normKey(pcl.parcel_number)
        );
      }
      return perParcel === parcelNorm;
    });

    if (parcelMatches.length > 0) {
      return {
        name: parcelMatches.map((m) => m.person_name).filter(Boolean).join(', ') || '—',
        nic: parcelMatches.map((m) => m.nic_number).filter(Boolean).join(', ') || '—',
        rawNames: parcelMatches.map((m) => (m.person_name || '').toLowerCase()),
        rawNics: parcelMatches.map((m) => (m.nic_number || '').toLowerCase()),
      };
    }

    return { name: '—', nic: '—', rawNames: [] as string[], rawNics: [] as string[] };
  };

  const resolveProjectForParcel = (pcl?: LandParcel, fallbackCode?: string) => {
    if (pcl?.project_id) {
      const byId = dataset.Land_projects.find((pr) => pr.id === pcl.project_id || normKey(pr.id) === normKey(pcl.project_id));
      if (byId) return byId;
    }
    const codeNorm = normKey(pcl?.project_code || fallbackCode);
    if (codeNorm) {
      return dataset.Land_projects.find((pr) => normKey(pr.project_code) === codeNorm);
    }
    return undefined;
  };

  const matchesParcelAndProjectQuery = (
    q: string,
    parcelId?: string,
    explicitProjectCode?: string,
    explicitProjectName?: string
  ) => {
    const pcl = findParcelForRef(parcelId);
    const proj = resolveProjectForParcel(pcl, explicitProjectCode);
    const parcelPlanMatch =
      (pcl?.preliminary_plan_no || '').toLowerCase().includes(q) ||
      (pcl?.surveyPlan || '').toLowerCase().includes(q) ||
      (pcl?.parcel_number || '').toLowerCase().includes(q) ||
      (pcl?.parcel_id || '').toLowerCase().includes(q);
    const projectMatch =
      (proj?.project_name || '').toLowerCase().includes(q) ||
      (proj?.project_code || '').toLowerCase().includes(q) ||
      (explicitProjectName || '').toLowerCase().includes(q) ||
      (explicitProjectCode || '').toLowerCase().includes(q);
    return parcelPlanMatch || projectMatch;
  };

  const normalizedPersonNicQuery = personNicFilter.trim().toLowerCase();

  const filteredPersons = useMemo(() => {
    if (!normalizedPersonNicQuery) return dataset.Land_person;
    return dataset.Land_person.filter(
      (per) =>
        (per.person_name || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        (per.nic_number || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        (per.personal_id || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        (per.person_id || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        matchesParcelAndProjectQuery(
          normalizedPersonNicQuery,
          per.parcel_id,
          per.project_code,
          per.project_name
        )
    );
  }, [dataset.Land_person, dataset.land_parcel, dataset.Land_projects, normalizedPersonNicQuery]);

  const filteredComps = useMemo(() => {
    if (!normalizedPersonNicQuery) return dataset.land_compensation;
    return dataset.land_compensation.filter((c) => {
      const info = resolvePersonInfo(c.parcel_id, c.person_id, c.personal_id);
      return (
        info.rawNames.some((n) => n.includes(normalizedPersonNicQuery)) ||
        info.rawNics.some((n) => n.includes(normalizedPersonNicQuery)) ||
        (c.personal_id || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        (c.person_id || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        matchesParcelAndProjectQuery(
          normalizedPersonNicQuery,
          c.parcel_id,
          c.project_code,
          c.project_name
        )
      );
    });
  }, [dataset.land_compensation, dataset.Land_person, dataset.land_parcel, dataset.Land_projects, normalizedPersonNicQuery]);

  const filteredInterests = useMemo(() => {
    if (!normalizedPersonNicQuery) return dataset.land_interest;
    return dataset.land_interest.filter((intr) => {
      const info = resolvePersonInfo(intr.parcel_id, intr.person_id, intr.personal_id);
      return (
        info.rawNames.some((n) => n.includes(normalizedPersonNicQuery)) ||
        info.rawNics.some((n) => n.includes(normalizedPersonNicQuery)) ||
        (intr.personal_id || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        (intr.person_id || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        matchesParcelAndProjectQuery(
          normalizedPersonNicQuery,
          intr.parcel_id,
          intr.project_code,
          intr.project_name
        )
      );
    });
  }, [dataset.land_interest, dataset.Land_person, dataset.land_parcel, dataset.Land_projects, normalizedPersonNicQuery]);

  const filteredPayments = useMemo(() => {
    if (!normalizedPersonNicQuery) return dataset.land_payments;
    return dataset.land_payments.filter((pay) => {
      const info = resolvePersonInfo(pay.parcel_id, pay.person_id);
      return (
        info.rawNames.some((n) => n.includes(normalizedPersonNicQuery)) ||
        info.rawNics.some((n) => n.includes(normalizedPersonNicQuery)) ||
        (pay.person_id || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        (pay.payment_reference || '').toLowerCase().includes(normalizedPersonNicQuery) ||
        matchesParcelAndProjectQuery(normalizedPersonNicQuery, pay.parcel_id)
      );
    });
  }, [dataset.land_payments, dataset.Land_person, dataset.land_parcel, dataset.Land_projects, normalizedPersonNicQuery]);

  const filteredAuditLogs = useMemo(() => {
    const pq = auditProjectFilter.trim().toLowerCase();
    const pclq = auditParcelFilter.trim().toLowerCase();
    const perq = auditPersonFilter.trim().toLowerCase();
    const uq = auditUserFilter.trim().toLowerCase();
    return dataset.audit_log.filter((a) => {
      if (pq) {
        const matchProj =
          (a.project_code || '').toLowerCase().includes(pq) ||
          (a.record_id || '').toLowerCase().includes(pq) ||
          (a.new_value || '').toLowerCase().includes(pq);
        if (!matchProj) return false;
      }
      if (pclq) {
        const matchParcel =
          (a.parcel_id || '').toLowerCase().includes(pclq) ||
          (a.record_id || '').toLowerCase().includes(pclq) ||
          (a.new_value || '').toLowerCase().includes(pclq);
        if (!matchParcel) return false;
      }
      if (perq) {
        const matchPerson =
          (a.person_id || '').toLowerCase().includes(perq) ||
          (a.record_id || '').toLowerCase().includes(perq) ||
          (a.new_value || '').toLowerCase().includes(perq);
        if (!matchPerson) return false;
      }
      if (uq) {
        const matchUser =
          (a.user_id || '').toLowerCase().includes(uq) ||
          (a.username || '').toLowerCase().includes(uq);
        if (!matchUser) return false;
      }
      return true;
    });
  }, [dataset.audit_log, auditProjectFilter, auditParcelFilter, auditPersonFilter, auditUserFilter]);

  const handleExportAuditExcel = () => {
    const headers = [
      'id',
      'created_at',
      'user_id',
      'username',
      'action',
      'module',
      'project_code',
      'parcel_id',
      'person_id',
      'record_id',
      'previous_value',
      'new_value',
    ];
    const rows = filteredAuditLogs.map((a) => [
      a.id,
      a.created_at,
      a.user_id,
      a.username,
      a.action,
      a.module,
      a.project_code || '',
      a.parcel_id || '',
      a.person_id || '',
      a.record_id,
      a.previous_value,
      a.new_value,
    ]);
    const blob = buildSingleTableWorkbook('audit_logs', headers, rows);
    const office = resolveOfficeSettings(dataset);
    downloadBlob(blob, `${office.ds_division_code || 'DS'}_Audit_Logs_${todayIsoDate}.xlsx`);
  };

  const tabs: Array<{ id: typeof activeSheet; label: string; count: number }> = [
    { id: 'person', label: pickLang(lang, 'හිමිකරුවන් (Land_person)', 'உரிமையாளர்கள்', 'Claimants (Land_person)'), count: dataset.Land_person.length },
    { id: 'compensation', label: pickLang(lang, 'වන්දි (land_compensation)', 'நட்டஈடு', 'Compensation'), count: dataset.land_compensation.length },
    { id: 'interest', label: pickLang(lang, 'පොලී (land_interest)', 'வட்டி', 'Interest'), count: dataset.land_interest.length },
    { id: 'payment', label: pickLang(lang, 'ගෙවීම් (land_payments)', 'கொடுப்பனவுகள்', 'Payments'), count: dataset.land_payments.length },
    { id: 'audit', label: pickLang(lang, 'විගණන ලොගය (audit_logs)', 'தணிக்கைப் பதிவு', 'Audit Logs'), count: dataset.audit_log.length },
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
              : pickLang(lang, 'කියවීමට පමණි (අධීක්ෂණ නිලධාරී)', 'பார்வைக்கு மட்டும்', 'Read-only inspection mode')}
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

      {activeSheet !== 'audit' && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200/80 bg-violet-50/70 px-3 py-2.5 dark:border-violet-800 dark:bg-violet-950/60">
          <div className="relative flex-1 min-w-[260px] max-w-xl">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-violet-400" />
            <input
              type="text"
              value={personNicFilter}
              onChange={(e) => setPersonNicFilter(e.target.value)}
              placeholder={pickLang(
                lang,
                'ව්‍යාපෘති නම (කොටසක්), පිඹුරු අංකය (කොටසක්), හිමිකරුගේ නම (කොටසක්) හෝ NIC අංකය මගින් සොයන්න...',
                'திட்டப் பெயர், வரைபட இல., உரிமையாளர் பெயர் அல்லது NIC மூலம் தேடுக...',
                'Search partial project name, plan no, person name, or NIC...'
              )}
              className="w-full rounded-lg border border-violet-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-3 text-[11px] text-violet-700 dark:text-violet-300">
            <span>
              {activeSheet === 'person' && `${filteredPersons.length} / ${dataset.Land_person.length}`}
              {activeSheet === 'compensation' && `${filteredComps.length} / ${dataset.land_compensation.length}`}
              {activeSheet === 'interest' && `${filteredInterests.length} / ${dataset.land_interest.length}`}
              {activeSheet === 'payment' && `${filteredPayments.length} / ${dataset.land_payments.length}`}
            </span>
            {personNicFilter && (
              <button
                type="button"
                onClick={() => setPersonNicFilter('')}
                className="font-semibold text-amber-700 hover:underline dark:text-amber-300"
              >
                {pickLang(lang, 'හිස් කරන්න', 'அழி', 'Clear')}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        {activeSheet === 'person' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">ID</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'නම', 'பெயர்', 'Name')}</th>
                <th className="px-3 py-2 font-semibold">NIC</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකම් වර්ගය', 'உரிமை', 'Ownership')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'තත්ත්වය හා දිනය', 'நிலை & திகதி', 'Status & Date')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'දුරකථන', 'தொலைபேசி', 'Contact')}</th>
                {canMutate && <th className="px-3 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {filteredPersons.length === 0 ? (
                <tr>
                  <td colSpan={canMutate ? 8 : 7} className="px-3 py-6 text-center text-violet-500">
                    {pickLang(lang, 'සෙවුමට ගැළපෙන හිමිකරුවන් හමු නොවීය.', 'பொருந்தும் உரிமையாளர்கள் இல்லை.', 'No claimants match the search.')}
                  </td>
                </tr>
              ) : (
                filteredPersons.map((per) => {
                  const pcl = findParcelForRef(per.parcel_id, per.project_code);
                  return (
                    <tr key={per.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                      <td className="px-3 py-2.5 font-mono text-[11px] text-violet-700 dark:text-amber-200">{per.personal_id || per.id}</td>
                      <td className="px-3 py-2.5 font-semibold text-violet-950 dark:text-white">{per.person_name}</td>
                      <td className="px-3 py-2.5 font-mono text-violet-800 dark:text-amber-300">{per.nic_number}</td>
                      <td className="px-3 py-2.5 font-mono text-violet-700 dark:text-violet-200">{pcl?.parcel_id || pcl?.parcel_number || per.parcel_id}</td>
                      <td className="px-3 py-2.5 text-violet-800 dark:text-violet-200">
                        {formatOptionByLang(per.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang)} · {per.ownership_share}
                      </td>
                      <td className="px-3 py-2.5 text-violet-900 dark:text-amber-200">
                        <p className="font-medium">{formatOptionByLang(per.current_status, PERSON_STATUS_OPTIONS, lang)}</p>
                        {per.status_date && <p className="font-mono text-[10px] text-violet-600 dark:text-violet-300">{per.status_date}</p>}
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
                })
              )}
            </tbody>
          </table>
        )}

        {activeSheet === 'compensation' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකරු ID', 'உரிமையாளர் ID', 'Person ID')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකරුගේ නම', 'பெயர்', 'Person Name')}</th>
                <th className="px-3 py-2 font-semibold">NIC</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ඉඩම් වටිනාකම', 'காணி', 'Land (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ගොඩනැගිලි/බෝග', 'கட்டிடம்/பயிர்', 'Bldg + Crop')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'මුළු වන්දිය', 'மொத்த நட்டஈடு', 'Total (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'වවුචරය', 'வவுச்சர்', 'Voucher')}</th>
                {canMutate && <th className="px-3 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {filteredComps.length === 0 ? (
                <tr>
                  <td colSpan={canMutate ? 10 : 9} className="px-3 py-6 text-center text-violet-500">
                    {pickLang(lang, 'සෙවුමට ගැළපෙන වන්දි දත්ත හමු නොවීය.', 'பொருந்தும் நட்டஈடு தரவுகள் இல்லை.', 'No compensation records match the search.')}
                  </td>
                </tr>
              ) : (
                filteredComps.map((c) => {
                  const pcl = findParcelForRef(c.parcel_id, c.project_code);
                  const personInfo = resolvePersonInfo(c.parcel_id, c.person_id, c.personal_id);
                  return (
                    <tr key={c.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                      <td className="px-3 py-2.5 font-mono font-semibold text-violet-950 dark:text-white">{pcl?.parcel_id || pcl?.parcel_number || c.parcel_id}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-violet-700 dark:text-violet-300">{c.personal_id || c.person_id || '—'}</td>
                      <td className="px-3 py-2.5 font-semibold text-violet-950 dark:text-white">{personInfo.name}</td>
                      <td className="px-3 py-2.5 font-mono text-violet-800 dark:text-amber-300">{personInfo.nic}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-violet-800 dark:text-violet-200">{c.land_value.toLocaleString()}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-violet-700 dark:text-violet-300">{(c.building_value + c.crop_value).toLocaleString()}</td>
                      <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {c.compensation_amount.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-violet-900 dark:text-amber-200">
                        {formatOptionByLang(c.current_status, COMPENSATION_STATUS_OPTIONS, lang)}
                      </td>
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
                })
              )}
            </tbody>
          </table>
        )}

        {activeSheet === 'interest' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකරු ID', 'உரிமையாளர் ID', 'Person ID')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකරුගේ නම', 'பெயர்', 'Person Name')}</th>
                <th className="px-3 py-2 font-semibold">NIC</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'දිනය / කාල සීමාව', 'திகதி / காலம்', 'Period / Valuation')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'මුළු පොලී (LKR)', 'மொத்த வட்டி', 'Gross (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'රඳවා ගැනීමේ බද්ද', 'வரி', 'WHT Tax')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ශුද්ධ පොලිය', 'நிகர வட்டி', 'Net (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'වවුචර් / චෙක්පත්', 'வவுச்சர் / காசோலை', 'Voucher / Cheque')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</th>
                {canMutate && <th className="px-3 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {filteredInterests.length === 0 ? (
                <tr>
                  <td colSpan={canMutate ? 11 : 10} className="px-3 py-6 text-center text-violet-500">
                    {pickLang(lang, 'සෙවුමට ගැළපෙන පොලී දත්ත හමු නොවීය.', 'பொருந்தும் வட்டி தரவுகள் இல்லை.', 'No interest records match the search.')}
                  </td>
                </tr>
              ) : (
                filteredInterests.map((intr) => {
                  const pcl = findParcelForRef(intr.parcel_id, intr.project_code);
                  const personInfo = resolvePersonInfo(intr.parcel_id, intr.person_id, intr.personal_id);
                  const amt = intr.interest_amount || intr.compensation_amount || 0;
                  const wht = intr.withholding_tax_amount ?? extractWhtFromNotes(intr.notes).taxAmount;
                  const netAmt = intr.net_interest_amount ?? Math.max(0, amt - wht);
                  return (
                    <tr key={intr.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                      <td className="px-3 py-2.5 font-mono font-semibold text-violet-950 dark:text-white">{pcl?.parcel_id || pcl?.parcel_number || intr.parcel_id}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-violet-700 dark:text-violet-300">{intr.personal_id || intr.person_id || '—'}</td>
                      <td className="px-3 py-2.5 font-semibold text-violet-950 dark:text-white">{personInfo.name}</td>
                      <td className="px-3 py-2.5 font-mono text-violet-800 dark:text-amber-300">{personInfo.nic}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-violet-700 dark:text-violet-200">
                        {intr.interest_period_from || intr.valuation_date || '—'} → {intr.interest_period_to || intr.status_date || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-violet-950 dark:text-white">
                        {amt.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-rose-700 dark:text-rose-300">
                        {wht > 0 ? `${wht.toLocaleString()} (${intr.withholding_tax_rate ?? extractWhtFromNotes(intr.notes).rate}%)` : '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {netAmt.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-violet-700 dark:text-violet-300">
                        {intr.voucher_number || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-violet-800 dark:text-violet-200">
                        {formatOptionByLang(intr.current_status, INTEREST_STATUS_OPTIONS, lang)}
                      </td>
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
                })
              )}
            </tbody>
          </table>
        )}

        {activeSheet === 'payment' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'යොමුව', 'குறிப்பு', 'Reference')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'බිම් කොටස', 'காணி', 'Parcel')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'හිමිකරුගේ නම', 'பெயர்', 'Person Name')}</th>
                <th className="px-3 py-2 font-semibold">NIC</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'වර්ගය', 'வகை', 'Type')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'මුදල (LKR)', 'தொகை', 'Amount (LKR)')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'දිනය', 'திகதி', 'Date')}</th>
                <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ක්‍රමය', 'முறை', 'Method')}</th>
                {canMutate && <th className="px-3 py-2 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்', 'Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={canMutate ? 9 : 8} className="px-3 py-6 text-center text-violet-500">
                    {pickLang(lang, 'සෙවුමට ගැළපෙන ගෙවීම් දත්ත හමු නොවීය.', 'பொருந்தும் கொடுப்பனவு தரவுகள் இல்லை.', 'No payment records match the search.')}
                  </td>
                </tr>
              ) : (
                filteredPayments.map((pay) => {
                  const pcl = findParcelForRef(pay.parcel_id);
                  const personInfo = resolvePersonInfo(pay.parcel_id, pay.person_id);
                  return (
                    <tr key={pay.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                      <td className="px-3 py-2.5 font-mono font-semibold text-violet-950 dark:text-white">{pay.payment_reference}</td>
                      <td className="px-3 py-2.5 font-mono text-violet-700 dark:text-violet-200">{pcl?.parcel_id || pcl?.parcel_number || pay.parcel_id}</td>
                      <td className="px-3 py-2.5 font-semibold text-violet-950 dark:text-white">{personInfo.name}</td>
                      <td className="px-3 py-2.5 font-mono text-violet-800 dark:text-amber-300">{personInfo.nic}</td>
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
                })
              )}
            </tbody>
          </table>
        )}

        {activeSheet === 'audit' && (
          <div className="space-y-3">
            {/* Multi-field Search Bar for Audit Logs */}
            <div className="rounded-xl border border-violet-200/80 bg-violet-50/70 p-3 dark:border-violet-800 dark:bg-violet-950/60">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-violet-400" />
                  <input
                    type="text"
                    value={auditProjectFilter}
                    onChange={(e) => setAuditProjectFilter(e.target.value)}
                    placeholder="project_code..."
                    className="w-full rounded-lg border border-violet-200 bg-white py-1.5 pl-8 pr-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>
                <input
                  type="text"
                  value={auditParcelFilter}
                  onChange={(e) => setAuditParcelFilter(e.target.value)}
                  placeholder="parcel_id..."
                  className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <input
                  type="text"
                  value={auditPersonFilter}
                  onChange={(e) => setAuditPersonFilter(e.target.value)}
                  placeholder="person_id..."
                  className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <input
                  type="text"
                  value={auditUserFilter}
                  onChange={(e) => setAuditUserFilter(e.target.value)}
                  placeholder="user_id / username..."
                  className="w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleExportAuditExcel}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-900 dark:text-amber-200"
                  title="Export filtered audit logs (.xlsx)"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Excel</span>
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-violet-700 dark:text-violet-300">
                <span>
                  {pickLang(
                    lang,
                    `පෙන්වන විගණන සටහන්: ${filteredAuditLogs.length} / ${dataset.audit_log.length}`,
                    `காட்டப்படும் பதிவுகள்: ${filteredAuditLogs.length} / ${dataset.audit_log.length}`,
                    `Showing ${filteredAuditLogs.length} of ${dataset.audit_log.length} audit entries (Google Sheet audit_logs + Live)`
                  )}
                </span>
                {(auditProjectFilter || auditParcelFilter || auditPersonFilter || auditUserFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuditProjectFilter('');
                      setAuditParcelFilter('');
                      setAuditPersonFilter('');
                      setAuditUserFilter('');
                    }}
                    className="font-semibold text-amber-700 hover:underline dark:text-amber-300"
                  >
                    {pickLang(lang, 'පෙරහන් හිස් කරන්න', 'வடிகட்டியை மீட்டமை', 'Clear filters')}
                  </button>
                )}
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-violet-200/70 text-violet-700 dark:border-violet-800 dark:text-violet-300">
                  <th className="px-3 py-2 font-semibold">{pickLang(lang, 'වේලාව (created_at)', 'நேரம்', 'Timestamp')}</th>
                  <th className="px-3 py-2 font-semibold">{pickLang(lang, 'නිලධාරි (user_id)', 'பயனர்', 'User')}</th>
                  <th className="px-3 py-2 font-semibold">{pickLang(lang, 'ක්‍රියාව / වගුව', 'செயல் / பகுதி', 'Action / Module')}</th>
                  <th className="px-3 py-2 font-semibold">Project / Parcel / Person</th>
                  <th className="px-3 py-2 font-semibold">{pickLang(lang, 'පෙර අගය', 'முந்தைய', 'Previous')}</th>
                  <th className="px-3 py-2 font-semibold">{pickLang(lang, 'නව අගය / විස්තරය', 'புதிய', 'New Value')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                {filteredAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-violet-500">
                      {pickLang(lang, 'තෝරාගත් පෙරහනට ගැළපෙන විගණන සටහන් නැත.', 'தணிக்கைப் பதிவுகள் இல்லை.', 'No audit entries match the selected filters.')}
                    </td>
                  </tr>
                ) : (
                  filteredAuditLogs.slice(0, 250).map((a) => (
                    <tr key={a.id} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                      <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums text-violet-700 whitespace-nowrap dark:text-violet-300">
                        {(a.created_at || '').slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-violet-950 dark:text-white">{a.username}</p>
                        {a.user_id && a.user_id !== a.username && (
                          <p className="font-mono text-[10px] text-violet-600 dark:text-amber-300">{a.user_id}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-amber-700 dark:text-amber-300">{a.action}</span>
                        <p className="font-mono text-[11px] text-violet-700 dark:text-violet-200">{a.module}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-violet-800 dark:text-violet-200">
                        {a.project_code && <div>P: {a.project_code}</div>}
                        {a.parcel_id && <div>L: {a.parcel_id}</div>}
                        {a.person_id && <div>O: {a.person_id}</div>}
                        {!a.project_code && !a.parcel_id && !a.person_id && <span>{a.record_id || '—'}</span>}
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2.5 text-violet-600 dark:text-violet-300" title={a.previous_value}>
                        {a.previous_value || '—'}
                      </td>
                      <td className="max-w-[260px] px-3 py-2.5 text-violet-900 dark:text-violet-100">{a.new_value || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
