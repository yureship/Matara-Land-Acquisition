import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileCheck,
  FileText,
  Info,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import {
  COMPENSATION_STATUS_OPTIONS,
  INTEREST_STATUS_OPTIONS,
  OWNERSHIP_TYPE_OPTIONS,
  PERSON_STATUS_OPTIONS,
  extractWhtFromNotes,
  formatOptionByLang,
  isRecordSettledStatus,
  resolveOfficeSettings,
  type LandAcquisitionDataset,
  type Language,
  type PaymentVerificationRecord,
} from '../types/landAcquisition';
import { downloadWordHtmlDoc } from '../utils/excelExport';

interface PaymentVerificationViewProps {
  lang: Language;
  dataset: LandAcquisitionDataset;
  currentOfficerName: string;
  currentUserRole?: string;
  canVerify: boolean;
  canPrint: boolean;
  onSaveVerification: (record: PaymentVerificationRecord) => void;
}

function escapeHtml(text: string | number | undefined): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface UnifiedPaymentLine {
  id: string;
  category: 'Compensation' | 'Interest' | 'Direct Payment';
  categorySi: string;
  projectCode: string;
  parcelId: string;
  grossAmount: number;
  whtAmount: number;
  netPayable: number;
  paidAmount: number;
  balanceDue: number;
  voucherNo: string;
  paymentDate: string;
  statusLabel: string;
  notes: string;
}

export function PaymentVerificationView({
  lang,
  dataset,
  currentOfficerName,
  currentUserRole,
  canVerify,
  canPrint,
  onSaveVerification,
}: PaymentVerificationViewProps) {
  const officeSettings = useMemo(() => resolveOfficeSettings(dataset), [dataset]);
  const isSubjectOfficer = currentUserRole === 'subject_officer';
  const isDsOrAds =
    currentUserRole === 'divisional_secretary' ||
    currentUserRole === 'assistant_divisional_secretary';

  const [query, setQuery] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [verificationStatus, setVerificationStatus] =
    useState<PaymentVerificationRecord['verification_status']>(
      isDsOrAds ? 'Verified' : 'Pending Check'
    );
  const [verificationMethod, setVerificationMethod] = useState<'digital' | 'physical'>('digital');
  const [physicalRef, setPhysicalRef] = useState('');
  const [verificationNote, setVerificationNote] = useState('');
  const [verifyingOfficer, setVerifyingOfficer] = useState(currentOfficerName || 'Officer');
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const matchedPersons = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = dataset.Land_person;
    if (!q) return list.slice(0, 30);
    return list.filter(
      (p) =>
        p.nic_number.toLowerCase().includes(q) ||
        p.person_name.toLowerCase().includes(q) ||
        (p.personal_id || '').toLowerCase().includes(q) ||
        (p.person_id || '').toLowerCase().includes(q) ||
        (p.parcel_id || '').toLowerCase().includes(q)
    );
  }, [dataset.Land_person, query]);

  const verificationTarget = useMemo(() => {
    if (dataset.Land_person.length === 0) return null;
    const selected =
      dataset.Land_person.find((p) => p.id === selectedPersonId) ||
      (query.trim() ? matchedPersons[0] : null);
    if (!selected) return null;

    const cleanNic = selected.nic_number.trim().toLowerCase();
    const personRecords = cleanNic
      ? dataset.Land_person.filter((p) => p.nic_number.trim().toLowerCase() === cleanNic)
      : [selected];

    const personKeys = new Set<string>();
    personRecords.forEach((p) => {
      if (p.id) personKeys.add(p.id.trim().toLowerCase());
      if (p.personal_id) personKeys.add(p.personal_id.trim().toLowerCase());
      if (p.person_id) personKeys.add(p.person_id.trim().toLowerCase());
    });
    const parcelKeys = new Set(
      personRecords.map((p) => (p.parcel_id || '').trim().toLowerCase()).filter(Boolean)
    );

    const matchesPerson = (personId?: string, personalId?: string, parcelId?: string) => {
      const p1 = (personId || '').trim().toLowerCase();
      const p2 = (personalId || '').trim().toLowerCase();
      const pcl = (parcelId || '').trim().toLowerCase();
      if (p1 && personKeys.has(p1)) return true;
      if (p2 && personKeys.has(p2)) return true;
      if (!p1 && !p2 && pcl && parcelKeys.has(pcl)) return true;
      return false;
    };

    const lines: UnifiedPaymentLine[] = [];

    dataset.land_compensation
      .filter((c) => matchesPerson(c.person_id, c.personal_id, c.parcel_id))
      .forEach((c) => {
        const gross = Number(c.compensation_amount || 0);
        const settled = isRecordSettledStatus(c.current_status) || Boolean(c.payment_date);
        const paid = settled ? gross : 0;
        lines.push({
          id: c.id,
          category: 'Compensation',
          categorySi: 'වන්දි ගෙවීම',
          projectCode: c.project_code || '—',
          parcelId: c.parcel_id || '—',
          grossAmount: gross,
          whtAmount: 0,
          netPayable: gross,
          paidAmount: paid,
          balanceDue: Math.max(0, gross - paid),
          voucherNo: c.voucher_number || '—',
          paymentDate: c.payment_date || c.status_date || '—',
          statusLabel: formatOptionByLang(c.current_status, COMPENSATION_STATUS_OPTIONS, lang),
          notes: c.notes || '',
        });
      });

    dataset.land_interest
      .filter((i) => matchesPerson(i.person_id, i.personal_id, i.parcel_id))
      .forEach((i) => {
        const gross = Number(i.interest_amount || i.compensation_amount || 0);
        const wht = Number(i.withholding_tax_amount ?? extractWhtFromNotes(i.notes).taxAmount ?? 0);
        const net = Number(i.net_interest_amount ?? Math.max(0, gross - wht));
        const settled = isRecordSettledStatus(i.current_status) || Boolean(i.payment_date);
        const paid = settled ? net : 0;
        lines.push({
          id: i.id,
          category: 'Interest',
          categorySi: 'ව්‍යවස්ථාපිත පොලී',
          projectCode: i.project_code || '—',
          parcelId: i.parcel_id || '—',
          grossAmount: gross,
          whtAmount: wht,
          netPayable: net,
          paidAmount: paid,
          balanceDue: Math.max(0, net - paid),
          voucherNo: i.voucher_number || '—',
          paymentDate: i.payment_date || i.status_date || '—',
          statusLabel: formatOptionByLang(i.current_status, INTEREST_STATUS_OPTIONS, lang),
          notes: i.notes || '',
        });
      });

    dataset.land_payments
      .filter((pay) => matchesPerson(pay.person_id, pay.person_id, pay.parcel_id))
      .forEach((pay) => {
        const amt = Number(pay.amount || 0);
        const isDone = pay.status === 'Completed' || Boolean(pay.payment_date);
        const paid = isDone ? amt : 0;
        const pcl = dataset.land_parcel.find((x) => x.id === pay.parcel_id || x.parcel_id === pay.parcel_id);
        lines.push({
          id: pay.id,
          category: 'Direct Payment',
          categorySi: `සෘජු ගෙවීම (${pay.payment_type})`,
          projectCode: pcl?.project_code || '—',
          parcelId: pay.parcel_id || '—',
          grossAmount: amt,
          whtAmount: 0,
          netPayable: amt,
          paidAmount: paid,
          balanceDue: Math.max(0, amt - paid),
          voucherNo: pay.voucher_number || pay.receipt_number || pay.payment_reference || '—',
          paymentDate: pay.payment_date || '—',
          statusLabel: pay.status,
          notes: pay.notes || '',
        });
      });

    const totalComp = lines
      .filter((l) => l.category === 'Compensation')
      .reduce((s, l) => s + l.grossAmount, 0);
    const totalInterestGross = lines
      .filter((l) => l.category === 'Interest')
      .reduce((s, l) => s + l.grossAmount, 0);
    const totalWht = lines.reduce((s, l) => s + l.whtAmount, 0);
    const totalNetPayable = lines.reduce((s, l) => s + l.netPayable, 0);
    const totalPaid = lines.reduce((s, l) => s + l.paidAmount, 0);
    const balanceDue = Math.max(0, totalNetPayable - totalPaid);

    const history = (dataset.payment_verifications || []).filter(
      (v) =>
        (cleanNic && v.nic_number.trim().toLowerCase() === cleanNic) ||
        personKeys.has((v.person_id || '').trim().toLowerCase())
    );

    const linkedProjects = Array.from(
      new Set(
        personRecords
          .map((p) => p.project_code)
          .concat(lines.map((l) => l.projectCode))
          .filter((x): x is string => Boolean(x && x !== '—'))
      )
    );

    return {
      primary: selected,
      personRecords,
      linkedProjects,
      lines,
      totalComp,
      totalInterestGross,
      totalWht,
      totalNetPayable,
      totalPaid,
      balanceDue,
      history,
    };
  }, [dataset, selectedPersonId, query, matchedPersons, lang]);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationTarget || (!isSubjectOfficer && !isDsOrAds)) return;
    if (!verificationNote.trim()) return;

    const nowIso = new Date().toISOString();
    const randomCode = Math.random().toString(16).slice(2, 10).toUpperCase();

    if (isSubjectOfficer) {
      const officerStatus: PaymentVerificationRecord['verification_status'] =
        verificationStatus === 'Discrepancy Found' ? 'Discrepancy Found' : 'Pending Check';
      const rec: PaymentVerificationRecord = {
        id: `NOTE-${Date.now()}`,
        nic_number: verificationTarget.primary.nic_number || '',
        person_id: verificationTarget.primary.personal_id || verificationTarget.primary.id,
        person_name: verificationTarget.primary.person_name,
        project_code: verificationTarget.linkedProjects.join(', '),
        parcel_id: verificationTarget.personRecords.map((p) => p.parcel_id).join(', '),
        total_compensation: verificationTarget.totalComp,
        total_interest: verificationTarget.totalInterestGross,
        total_paid: verificationTarget.totalPaid,
        balance_due: verificationTarget.balanceDue,
        verification_status: officerStatus,
        verification_note: verificationNote.trim(),
        verified_by: verifyingOfficer.trim() || currentOfficerName || 'Subject Officer',
        verified_at: nowIso,
        record_stage: 'officer_note',
        verification_method: '',
        prepared_by: currentOfficerName || verifyingOfficer || 'Subject Officer',
        prepared_by_role: 'subject_officer',
      };
      onSaveVerification(rec);
      setVerificationNote('');
      setSavedFeedback(
        pickLang(
          lang,
          'Subject Officer සටහන සාර්ථකව එක් කරන ලදී. අවසන් සත්‍යාපනය ප්‍රාදේශීය ලේකම් හෝ සහකාර ප්‍රා.ලේ. විසින් සිදු කළ යුතුය.',
          'பாட அலுவலர் குறிப்பு சேர்க்கப்பட்டது. இறுதிச் சரிபார்ப்பு DS / Asst. DS மூலம் செய்யப்படும்.',
          'Officer note saved. Final verification must be completed by Divisional Secretary or Asst. DS.'
        )
      );
      setTimeout(() => setSavedFeedback(null), 5000);
      return;
    }

    // DS / Asst. DS official Digital or Physical verification
    const rec: PaymentVerificationRecord = {
      id: `VER-${Date.now()}`,
      nic_number: verificationTarget.primary.nic_number || '',
      person_id: verificationTarget.primary.personal_id || verificationTarget.primary.id,
      person_name: verificationTarget.primary.person_name,
      project_code: verificationTarget.linkedProjects.join(', '),
      parcel_id: verificationTarget.personRecords.map((p) => p.parcel_id).join(', '),
      total_compensation: verificationTarget.totalComp,
      total_interest: verificationTarget.totalInterestGross,
      total_paid: verificationTarget.totalPaid,
      balance_due: verificationTarget.balanceDue,
      verification_status: verificationStatus,
      verification_note: verificationNote.trim(),
      verified_by: verifyingOfficer.trim() || currentOfficerName || 'DS / Asst. DS',
      verified_at: nowIso,
      record_stage: 'ds_verified',
      verification_method: verificationMethod,
      physical_ref: verificationMethod === 'physical' ? physicalRef.trim() : '',
      digital_signature_hash: verificationMethod === 'digital' ? `PAYSIG-${randomCode}` : '',
      verified_by_role: currentUserRole || 'divisional_secretary',
    };
    onSaveVerification(rec);
    setVerificationNote('');
    setPhysicalRef('');
    setSavedFeedback(
      verificationMethod === 'digital'
        ? pickLang(
            lang,
            `Digital ගෙවීම් සත්‍යාපනය සාර්ථකව සුරැකිණි (${rec.digital_signature_hash}).`,
            `டிஜிட்டல் கொடுப்பனவு சரிபார்ப்பு சேமிக்கப்பட்டது (${rec.digital_signature_hash}).`,
            `Digital Payment Verification saved (${rec.digital_signature_hash}).`
          )
        : pickLang(
            lang,
            'භෞතික (Physical) ගෙවීම් සත්‍යාපනය සාර්ථකව සුරැකිණි.',
            'நேரடி (Physical) கொடுப்பனவு சரிபார்ப்பு சேமிக்கப்பட்டது.',
            'Physical Payment Verification saved and logged.'
          )
    );
    setTimeout(() => setSavedFeedback(null), 5000);
  };

  const latestVerification = verificationTarget?.history[0] || null;
  const effectiveNote =
    verificationNote.trim() || latestVerification?.verification_note || '';
  const effectiveStatus = verificationNote.trim()
    ? isSubjectOfficer && verificationStatus === 'Verified'
      ? 'Pending Check'
      : verificationStatus
    : latestVerification?.verification_status || 'Pending Check';

  const statusBadgeText = (st: PaymentVerificationRecord['verification_status']) => {
    if (st === 'Verified') return pickLang(lang, 'සත්‍යාපනය කරන ලදී (Verified)', 'சரிபார்க்கப்பட்டது', 'Verified');
    if (st === 'Pending Check') return pickLang(lang, 'වැඩිදුර පරීක්ෂාවට (Pending)', 'மேலதிக சரிபார்ப்பு', 'Pending Further Check');
    return pickLang(lang, 'විෂමතාවක් ඇත (Discrepancy)', 'முரண்பாடு உள்ளது', 'Discrepancy Found');
  };

  const handleDownloadWordReport = () => {
    if (!verificationTarget) return;
    const tData = verificationTarget;
    const html = `
      <div class="header-box">
        <h1>මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය — ඉඩම් අත්පත් කර ගැනීමේ අංශය</h1>
        <p><strong>ගෙවීම් සත්‍යාපන වාර්තාව (Official Payment Verification Report)</strong></p>
        <p>නිකුත් කළ දිනය: ${new Date().toISOString().slice(0, 10)}</p>
      </div>

      <h2>1. හිමිකරුගේ තොරතුරු (Claimant Details)</h2>
      <table>
        <tr><th>සම්පූර්ණ නම</th><td>${escapeHtml(tData.primary.person_name)}</td><th>NIC අංකය</th><td>${escapeHtml(tData.primary.nic_number || '—')}</td></tr>
        <tr><th>Personal ID</th><td>${escapeHtml(tData.primary.personal_id || tData.primary.id)}</td><th>දුරකථන අංකය</th><td>${escapeHtml(tData.primary.contact_number || '—')}</td></tr>
        <tr><th>ලිපිනය</th><td colspan="3">${escapeHtml(tData.primary.address || '—')}</td></tr>
        <tr><th>ව්‍යාපෘති කේත</th><td>${escapeHtml(tData.linkedProjects.join(', ') || '—')}</td><th>හිමිකම් වර්ගය / තත්ත්වය</th><td>${escapeHtml(formatOptionByLang(tData.primary.ownership_type, OWNERSHIP_TYPE_OPTIONS, lang))} · ${escapeHtml(formatOptionByLang(tData.primary.current_status, PERSON_STATUS_OPTIONS, lang))}</td></tr>
      </table>

      <h2>2. සියලු ගෙවීම් විස්තර (Itemized Payments & Deductions)</h2>
      <table>
        <tr>
          <th>වර්ගය</th>
          <th>ව්‍යාපෘතිය / බිම් කොටස</th>
          <th>මුළු අගය (LKR)</th>
          <th>බදු (WHT)</th>
          <th>ශුද්ධ අගය (LKR)</th>
          <th>ගෙවූ මුදල (LKR)</th>
          <th>හිඟ මුදල (LKR)</th>
          <th>වවුචරය / දිනය</th>
          <th>තත්ත්වය</th>
        </tr>
        ${
          tData.lines.length === 0
            ? '<tr><td colspan="9">ගෙවීම් වාර්තා හමු නොවීය</td></tr>'
            : tData.lines
                .map(
                  (l) => `<tr>
                    <td>${escapeHtml(l.categorySi)}</td>
                    <td>${escapeHtml(l.projectCode)}<br/>${escapeHtml(l.parcelId)}</td>
                    <td class="num">${l.grossAmount.toLocaleString()}</td>
                    <td class="num">${l.whtAmount.toLocaleString()}</td>
                    <td class="num">${l.netPayable.toLocaleString()}</td>
                    <td class="num"><strong>${l.paidAmount.toLocaleString()}</strong></td>
                    <td class="num">${l.balanceDue.toLocaleString()}</td>
                    <td>${escapeHtml(l.voucherNo)}<br/>${escapeHtml(l.paymentDate)}</td>
                    <td>${escapeHtml(l.statusLabel)}</td>
                  </tr>`
                )
                .join('')
        }
      </table>

      <h2>3. මූල්‍ය සාරාංශය (Verification Totals)</h2>
      <table>
        <tr><th>මුළු වන්දිය</th><td class="num">LKR ${tData.totalComp.toLocaleString()}</td><th>මුළු පොලිය (Gross)</th><td class="num">LKR ${tData.totalInterestGross.toLocaleString()}</td></tr>
        <tr><th>රඳවා ගැනීමේ බද්ද (WHT)</th><td class="num">LKR ${tData.totalWht.toLocaleString()}</td><th>ශුද්ධ ගෙවිය යුතු මුළු මුදල</th><td class="num">LKR ${tData.totalNetPayable.toLocaleString()}</td></tr>
        <tr><th>සත්‍යාපිත ගෙවූ මුළු මුදල</th><td class="num"><strong>LKR ${tData.totalPaid.toLocaleString()}</strong></td><th>ගෙවීමට ඉතිරි හිඟ මුදල</th><td class="num"><strong>LKR ${tData.balanceDue.toLocaleString()}</strong></td></tr>
      </table>

      <h2>4. ගෙවීම් පිළිබඳ සටහන හා සත්‍යාපනය (Payment Note & Official Verification)</h2>
      <table>
        <tr><th>සත්‍යාපන තත්ත්වය</th><td><strong>${escapeHtml(statusBadgeText(effectiveStatus))}</strong></td></tr>
        <tr><th>සත්‍යාපන ක්‍රමය</th><td>${escapeHtml(
          latestVerification?.record_stage === 'officer_note'
            ? 'Subject Officer සටහන (DS අනුමැතියට යොමු කර ඇත)'
            : latestVerification?.verification_method === 'digital'
              ? `Digital සත්‍යාපනය (${latestVerification.digital_signature_hash || 'Verified'})`
              : latestVerification?.verification_method === 'physical'
                ? `Physical සත්‍යාපනය (${latestVerification.physical_ref || 'File Signed'})`
                : '—'
        )}</td></tr>
        <tr><th>සටහන</th><td>${escapeHtml(effectiveNote || 'සටහනක් ඇතුළත් කර නැත')}</td></tr>
        <tr><th>නිලධාරියා</th><td>${escapeHtml(latestVerification?.verified_by || verifyingOfficer || currentOfficerName)} (${escapeHtml((latestVerification?.verified_at || new Date().toISOString()).slice(0, 10))})</td></tr>
      </table>

      <br/><br/>
      <table style="border:none;">
        <tr>
          <td style="border:none;width:50%;padding-top:30px;">......................................................<br/>සත්‍යාපනය කළ නිලධාරි</td>
          <td style="border:none;width:50%;padding-top:30px;">......................................................<br/>ප්‍රාදේශීය ලේකම් / අනුමත කළ නිලධාරි – මාතර</td>
        </tr>
      </table>
    `;
    const safeName = (tData.primary.nic_number || tData.primary.person_name || 'Claimant').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadWordHtmlDoc(`Payment_Verification_Report_${safeName}.doc`, `Payment Verification - ${tData.primary.person_name}`, html);
  };

  return (
    <div className="space-y-6">
      {/* Search & Controls Header (Hidden on Print) */}
      <section className="no-print royal-glass rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-violet-950 dark:text-white">
              <ClipboardCheck className="h-5 w-5 text-emerald-600 dark:text-amber-400" />
              {pickLang(
                lang,
                'පුද්ගල ගෙවීම් සත්‍යාපනය (NIC / නම අනුව)',
                'தனிநபர் கொடுப்பனவு சரிபார்ப்பு (NIC / பெயர்)',
                'Claimant Payment Verification & Certification'
              )}
            </h2>
            <p className="mt-0.5 text-xs text-violet-700/80 dark:text-violet-300">
              {pickLang(
                lang,
                'NIC හෝ නමේ කොටසක් මඟින් ගෙවීම් පරීක්ෂා කරන්න. Subject Officer හට සටහන් එක් කළ හැකි අතර, අවසන් සත්‍යාපනය (Digital හෝ Physical) ප්‍රාදේශීය ලේකම් හෝ සහකාර ප්‍රා.ලේ. මඟින් සිදු කෙරේ. සියලු නිලධාරීන්ට සියල්ල බැලීමට හැක.',
                'NIC மூலம் கொடுப்பனவுகளைச் சரிபார்க்கவும். பாட அலுவலர் குறிப்புகளைச் சேர்க்கலாம்; பிரதேச செயலாளர் / உதவிப் பிரதேச செயலாளர் Digital அல்லது Physical சரிபார்ப்பை வழங்குவர்.',
                'Subject Officer adds verification notes; Divisional Secretary / Asst. DS performs Digital or Physical verification. Viewable by all officers.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="rounded-lg bg-violet-100 px-2.5 py-1 text-violet-900 dark:bg-violet-900/70 dark:text-amber-200">
              {isSubjectOfficer
                ? pickLang(lang, 'ඔබගේ කාර්යභාරය: සටහන් එක් කිරීම (Subject Officer)', 'பங்கு: குறிப்பு சேர்த்தல்', 'Your Role: Add Note (Subject Officer)')
                : isDsOrAds
                  ? pickLang(lang, 'ඔබගේ කාර්යභාරය: Digital / Physical සත්‍යාපනය (DS / Asst. DS)', 'பங்கு: DS / Asst. DS சரிபார்ப்பு', 'Your Role: Digital / Physical Verification')
                  : pickLang(lang, 'ඔබගේ කාර්යභාරය: පූර්ණ බැලීම (View Only)', 'பங்கு: பார்வை மட்டும்', 'Your Role: Full View Only')}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-violet-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedPersonId('');
              }}
              placeholder={pickLang(
                lang,
                'NIC අංකය හෝ හිමිකරුගේ නමේ කොටසක් ඇතුළත් කරන්න...',
                'NIC எண் அல்லது பெயரின் பகுதியை உள்ளிடவும்...',
                'Search by NIC number, partial name, or personal_id...'
              )}
              className="w-full rounded-xl border border-violet-200 bg-white/95 py-2.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            />
          </div>

          <div className="md:col-span-6">
            <select
              value={verificationTarget?.primary.id || ''}
              onChange={(e) => setSelectedPersonId(e.target.value)}
              className="w-full rounded-xl border border-violet-200 bg-white/95 px-3 py-2.5 text-xs font-medium text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            >
              <option value="">
                — {pickLang(lang, 'හිමිකරුවෙකු තෝරන්න', 'உரிமையாளரைத் தேர்ந்தெடுக்கவும்', 'Select Matching Claimant')} ({matchedPersons.length}) —
              </option>
              {matchedPersons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nic_number || 'No NIC'} · {p.person_name} ({p.parcel_id || p.personal_id})
                </option>
              ))}
            </select>
          </div>
        </div>

        {query.trim() && matchedPersons.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {matchedPersons.slice(0, 10).map((p) => {
              const active = verificationTarget?.primary.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPersonId(p.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    active
                      ? 'border-violet-700 bg-violet-700 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-violet-950'
                      : 'border-violet-200 bg-white/80 text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200'
                  }`}
                >
                  {p.person_name} ({p.nic_number || p.personal_id || p.id})
                </button>
              );
            })}
          </div>
        )}
      </section>

      {verificationTarget ? (
        <div className="space-y-6">
          {/* Official Report Sheet Container (Visible on Screen & Cleanly Formatted on Print) */}
          <section className="royal-glass rounded-2xl p-5 sm:p-6">
            {/* Print-Only Official Heading */}
            <div className="hidden print-only mb-4 border-b-2 border-slate-900 pb-3 text-center">
              <h1 className="text-lg font-bold text-black">
                මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය — ඉඩම් අත්පත් කර ගැනීමේ අංශය
              </h1>
              <p className="text-sm font-bold text-black">
                ගෙවීම් සත්‍යාපන වාර්තාව (Official Payment Verification Report)
              </p>
              <p className="text-xs text-slate-700">
                දිනය: {new Date().toISOString().slice(0, 10)}
              </p>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-violet-200/70 pb-4 dark:border-amber-400/20">
              <div>
                <div className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-violet-700 dark:text-amber-400" />
                  <h3 className="text-lg font-bold text-violet-950 dark:text-white">
                    {verificationTarget.primary.person_name}
                  </h3>
                </div>
                <p className="mt-1 font-mono text-xs text-violet-700 dark:text-amber-200">
                  NIC: {verificationTarget.primary.nic_number || '—'} · Personal ID:{' '}
                  {verificationTarget.primary.personal_id || verificationTarget.primary.id} · Tel:{' '}
                  {verificationTarget.primary.contact_number || '—'}
                </p>
                <p className="mt-0.5 text-xs text-violet-700/80 dark:text-violet-300">
                  {verificationTarget.primary.address || '—'} ·{' '}
                  {pickLang(lang, 'ව්‍යාපෘති', 'திட்டங்கள்', 'Projects')}:{' '}
                  <span className="font-mono font-semibold">
                    {verificationTarget.linkedProjects.join(', ') || '—'}
                  </span>
                </p>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadWordReport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3.5 py-2 text-xs font-semibold text-violet-950 shadow-xs hover:bg-violet-50 dark:border-amber-400/30 dark:bg-violet-900 dark:text-amber-200"
                >
                  <FileText className="h-4 w-4" />
                  {pickLang(lang, 'Word (.doc) වාර්තාව බාගන්න', 'Word (.doc) அறிக்கை', 'Download Word (.doc)')}
                </button>
                {canPrint && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                  >
                    <Printer className="h-4 w-4" />
                    {pickLang(lang, 'PDF මුද්‍රණය කරන්න', 'PDF அச்சிடு', 'Print PDF Report')}
                  </button>
                )}
              </div>
            </div>

            {/* Financial Verification Summary Cards */}
            <div className="my-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-violet-200/80 bg-violet-50/70 p-3 dark:border-violet-800 dark:bg-violet-950/50">
                <p className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                  {pickLang(lang, 'මුළු වන්දිය', 'மொத்த நட்டஈடு', 'Compensation')}
                </p>
                <p className="mt-1 font-mono text-sm font-extrabold tabular-nums text-violet-950 dark:text-white">
                  LKR {verificationTarget.totalComp.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-violet-950/50">
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  {pickLang(lang, 'මුළු පොලිය', 'மொத்த வட்டி', 'Gross Interest')}
                </p>
                <p className="mt-1 font-mono text-sm font-extrabold tabular-nums text-amber-900 dark:text-amber-300">
                  LKR {verificationTarget.totalInterestGross.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-3 dark:border-rose-500/30 dark:bg-violet-950/50">
                <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {pickLang(lang, 'රඳවා ගැනීමේ බද්ද', 'நிறுத்த வரி', 'WHT Deducted')}
                </p>
                <p className="mt-1 font-mono text-sm font-extrabold tabular-nums text-rose-700 dark:text-rose-300">
                  LKR {verificationTarget.totalWht.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3 dark:border-indigo-500/30 dark:bg-violet-950/50">
                <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                  {pickLang(lang, 'ශුද්ධ ගෙවිය යුතු', 'நிகர தொகை', 'Net Payable')}
                </p>
                <p className="mt-1 font-mono text-sm font-extrabold tabular-nums text-indigo-900 dark:text-indigo-200">
                  LKR {verificationTarget.totalNetPayable.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/75 p-3 dark:border-emerald-500/30 dark:bg-violet-950/50">
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {pickLang(lang, 'ගෙවූ මුළු මුදල', 'செலுத்திய தொகை', 'Total Paid')}
                </p>
                <p className="mt-1 font-mono text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                  LKR {verificationTarget.totalPaid.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-pink-200/80 bg-pink-50/75 p-3 dark:border-pink-500/30 dark:bg-violet-950/50">
                <p className="text-[11px] font-semibold text-pink-800 dark:text-pink-300">
                  {pickLang(lang, 'මුළු හිඟ මුදල', 'நிலுவைத் தொகை', 'Balance Due')}
                </p>
                <p className="mt-1 font-mono text-sm font-extrabold tabular-nums text-rose-700 dark:text-rose-400">
                  LKR {verificationTarget.balanceDue.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Unified Itemized Payments Table */}
            <div className="overflow-x-auto rounded-xl border border-violet-200/70 dark:border-violet-800">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-violet-200/70 bg-violet-100/60 text-violet-900 dark:border-violet-800 dark:bg-violet-950/80 dark:text-amber-200">
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'වර්ගය', 'வகை', 'Type')}</th>
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'ව්‍යාපෘතිය / බිම් කොටස', 'திட்டம் / காணி', 'Project / Parcel')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'මුළු අගය', 'மொத்த மதிப்பு', 'Gross (LKR)')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'බද්ද (WHT)', 'வரி', 'WHT')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'ශුද්ධ අගය', 'நிகரம்', 'Net (LKR)')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'ගෙවූ මුදල', 'செலுத்தியது', 'Paid (LKR)')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'හිඟ මුදල', 'நிலுவை', 'Due (LKR)')}</th>
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'වවුචරය / දිනය', 'வவுச்சர் / திகதி', 'Voucher & Date')}</th>
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'තත්ත්වය', 'நிலை', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                  {verificationTarget.lines.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-violet-500">
                        {pickLang(
                          lang,
                          'මෙම පුද්ගලයා සඳහා වන්දි, පොලී හෝ ගෙවීම් වාර්තා හමු නොවීය.',
                          'இவருக்குக் கொடுப்பனவு விவரங்கள் எதுவும் இல்லை.',
                          'No compensation, interest, or direct payment records linked to this claimant yet.'
                        )}
                      </td>
                    </tr>
                  ) : (
                    verificationTarget.lines.map((l) => (
                      <tr key={`${l.category}-${l.id}`} className="hover:bg-violet-50/40 dark:hover:bg-violet-900/20">
                        <td className="px-3 py-2.5 font-semibold text-violet-950 dark:text-white">
                          {lang === 'si' ? l.categorySi : l.category}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-violet-800 dark:text-amber-200">
                          <div>{l.projectCode}</div>
                          <div className="text-violet-600 dark:text-violet-300">{l.parcelId}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{l.grossAmount.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-rose-700 dark:text-rose-300">
                          {l.whtAmount > 0 ? l.whtAmount.toLocaleString() : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                          {l.netPayable.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {l.paidAmount.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-rose-700 dark:text-rose-400">
                          {l.balanceDue.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          <div>{l.voucherNo}</div>
                          <div className="text-violet-600 dark:text-violet-300">{l.paymentDate}</div>
                        </td>
                        <td className="px-3 py-2.5 text-violet-900 dark:text-violet-200">{l.statusLabel}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Print-Only Active Verification Note & Signature Block */}
            <div className="hidden print-only mt-5 space-y-4">
              <div className="rounded-lg border border-slate-400 p-3 text-xs text-black">
                <p className="font-bold">
                  ගෙවීම් පිළිබඳ සත්‍යාපන සටහන: {statusBadgeText(effectiveStatus)}
                </p>
                <p className="mt-1">{effectiveNote || '—'}</p>
                <p className="mt-1 text-[11px]">
                  සත්‍යාපනය කළ නිලධාරියා: {latestVerification?.verified_by || verifyingOfficer || currentOfficerName} ·{' '}
                  {(latestVerification?.verified_at || new Date().toISOString()).slice(0, 10)}
                </p>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-10 pt-8 text-xs text-black">
                <div className="border-t border-black pt-1.5">සත්‍යාපනය කළ නිලධාරි</div>
                <div className="border-t border-black pt-1.5">ප්‍රාදේශීය ලේකම් / අනුමත නිලධාරි – {officeSettings.office_name_si}</div>
              </div>
            </div>
          </section>

          {/* Interactive Role-Separated Verification Form + Full History (Hidden on Print) */}
          <section className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
            {isSubjectOfficer ? (
              <form onSubmit={handleSaveNote} className="royal-glass rounded-2xl p-5 lg:col-span-6 space-y-4">
                <div className="border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-violet-950 dark:text-white">
                    <ClipboardCheck className="h-4 w-4 text-violet-600 dark:text-amber-400" />
                    {pickLang(
                      lang,
                      'ගෙවීම් සත්‍යාපනයට සටහන් එක් කිරීම (Subject Officer)',
                      'கொடுப்பனவு சரிபார்ப்பிற்கு குறிப்பு சேர்த்தல் (Subject Officer)',
                      'Add Payment Verification Note (Subject Officer)'
                    )}
                  </h4>
                  <p className="mt-1 text-[11px] text-violet-700/80 dark:text-violet-300">
                    {pickLang(
                      lang,
                      'Subject Officer විසින් ගෙවීම් පරීක්ෂා කර සටහන ඇතුළත් කළ පසු, අවසන් සත්‍යාපනය ප්‍රාදේශීය ලේකම් හෝ සහකාර ප්‍රා.ලේ. විසින් සිදු කරනු ඇත.',
                      'குறிப்பைச் சேர்த்த பின் DS / Asst. DS இறுதிச் சரிபார்ப்பை வழங்குவர்.',
                      'Notes prepared here are reviewed and officially verified (Digital or Physical) by DS / Asst. DS.'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                      {pickLang(lang, 'සටහන් තත්ත්වය', 'குறிப்பு நிலை', 'Note Flag')}
                    </label>
                    <select
                      value={verificationStatus === 'Verified' ? 'Pending Check' : verificationStatus}
                      onChange={(e) =>
                        setVerificationStatus(e.target.value as PaymentVerificationRecord['verification_status'])
                      }
                      className="w-full rounded-xl border border-violet-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                    >
                      <option value="Pending Check">
                        {pickLang(
                          lang,
                          'ප්‍රා.ලේ. / සහ.ප්‍රා.ලේ. සත්‍යාපනයට යොමු කරන්න',
                          'DS / Asst. DS சரிபார்ப்புக்கு அனுப்புக',
                          'Ready for DS / Asst. DS Verification'
                        )}
                      </option>
                      <option value="Discrepancy Found">
                        {pickLang(lang, 'විෂමතාවක් / අඩුපාඩුවක් සටහන් කරන්න', 'முரண்பாடு உள்ளது', 'Flag Discrepancy Found')}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                      {pickLang(lang, 'සටහන තබන නිලධාරියා', 'குறிப்பு இடுபவர்', 'Prepared By (Subject Officer)')}
                    </label>
                    <input
                      type="text"
                      value={verifyingOfficer}
                      onChange={(e) => setVerifyingOfficer(e.target.value)}
                      className="w-full rounded-xl border border-violet-200 bg-white/95 px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                    {pickLang(
                      lang,
                      'ගෙවීම් පිළිබඳ විෂය නිලධාරි සටහන (Officer Note)',
                      'பாட அலுவலர் குறிப்பு',
                      'Subject Officer Note for Verification'
                    )}
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={verificationNote}
                    onChange={(e) => setVerificationNote(e.target.value)}
                    placeholder={pickLang(
                      lang,
                      'උදා: වවුචර අංක හා බැංකු ලදුපත් පරීක්ෂා කර සටහන ඉදිරිපත් කරමි. ප්‍රාදේශීය ලේකම් සත්‍යාපනය සඳහා යොමු කෙරේ.',
                      'வவுச்சர் மற்றும் வங்கிப் பற்றுச்சீட்டுகள் சரிபார்க்கப்பட்டு அனுப்பப்படுகின்றன...',
                      'e.g. Vouchers and bank slips checked and attached for DS / Asst. DS verification...'
                    )}
                    className="w-full rounded-xl border border-violet-200 bg-white/95 p-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>

                {savedFeedback && (
                  <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/60 dark:text-emerald-200">
                    {savedFeedback}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!canVerify || !verificationNote.trim()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-700 to-purple-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  {pickLang(
                    lang,
                    'සත්‍යාපන සටහන එක් කරන්න (Subject Officer)',
                    'குறிப்பைச் சேமி (Subject Officer)',
                    'Save Note for DS / Asst. DS Verification'
                  )}
                </button>
              </form>
            ) : isDsOrAds ? (
              <form onSubmit={handleSaveNote} className="royal-glass rounded-2xl p-5 lg:col-span-6 space-y-4">
                <div className="border-b border-emerald-200/80 pb-3 dark:border-emerald-500/30">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-emerald-950 dark:text-emerald-200">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    {pickLang(
                      lang,
                      'ගෙවීම් නිල සත්‍යාපනය — ප්‍රාදේශීය ලේකම් / සහකාර ප්‍රා.ලේ.',
                      'அதிகாரபூர்வ கொடுப்பனவு சரிபார்ப்பு — DS / Asst. DS',
                      'Official Payment Verification — DS / Asst. DS'
                    )}
                  </h4>
                  <p className="mt-1 text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    {pickLang(
                      lang,
                      'Digital අත්සන මඟින් හෝ භෞතික (Physical) ලේඛන පරීක්ෂාවෙන් නිල සත්‍යාපනය තහවුරු කරන්න.',
                      'டிஜிட்டல் அல்லது நேரடி (Physical) சரிபார்ப்பு முறையைத் தேர்ந்தெடுக்கவும்.',
                      'Certify payment accuracy using Digital Verification or Physical File Verification.'
                    )}
                  </p>
                </div>

                {/* Verification Method: Digital vs Physical */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setVerificationMethod('digital')}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-all ${
                      verificationMethod === 'digital'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-xs dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border-violet-200 bg-white/80 text-violet-900 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-200'
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <div>{pickLang(lang, 'Digital සත්‍යාපනය', 'டிஜிட்டல் சரிபார்ப்பு', 'Digital Verification')}</div>
                      <div className="text-[10px] font-normal opacity-80">Electronic Seal & Hash</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVerificationMethod('physical')}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-all ${
                      verificationMethod === 'physical'
                        ? 'border-amber-600 bg-amber-50 text-amber-950 shadow-xs dark:border-amber-400 dark:bg-amber-950/50 dark:text-amber-200'
                        : 'border-violet-200 bg-white/80 text-violet-900 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-200'
                    }`}
                  >
                    <FileCheck className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div>
                      <div>{pickLang(lang, 'භෞතික (Physical) සත්‍යාපනය', 'நேரடி (Physical) சரிபார்ப்பு', 'Physical Verification')}</div>
                      <div className="text-[10px] font-normal opacity-80">Signed Voucher / File Ref</div>
                    </div>
                  </button>
                </div>

                {verificationMethod === 'physical' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                      {pickLang(
                        lang,
                        'භෞතික ලිපිගොනු / ලේඛන අංකය (Physical File / Register Ref)',
                        'நேரடி கோப்பு இலக்கம் (Physical Ref)',
                        'Physical File / Register Reference No.'
                      )}
                    </label>
                    <input
                      type="text"
                      value={physicalRef}
                      onChange={(e) => setPhysicalRef(e.target.value)}
                      placeholder="උදා: ගිණුම් ලේඛන පිටු 14 / වවුචර් ගොනුව අත්සන් කළා"
                      className="w-full rounded-xl border border-amber-300 bg-white/95 px-3 py-2 text-xs text-slate-900 dark:border-amber-600/50 dark:bg-violet-950 dark:text-white"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                      {pickLang(lang, 'සත්‍යාපන තත්ත්වය', 'சரிபார்ப்பு நிலை', 'Verification Decision')}
                    </label>
                    <select
                      value={verificationStatus}
                      onChange={(e) =>
                        setVerificationStatus(e.target.value as PaymentVerificationRecord['verification_status'])
                      }
                      className="w-full rounded-xl border border-violet-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                    >
                      <option value="Verified">
                        {pickLang(lang, 'සත්‍යාපනය කරන ලදී (Verified)', 'சரிபார்க்கப்பட்டது', 'Verified — Approved')}
                      </option>
                      <option value="Pending Check">
                        {pickLang(lang, 'වැඩිදුර පරීක්ෂාවට (Pending)', 'மேலதிக சரிபார்ப்பு', 'Pending Further Check')}
                      </option>
                      <option value="Discrepancy Found">
                        {pickLang(lang, 'විෂමතාවක් ඇත (Discrepancy)', 'முரண்பாடு உள்ளது', 'Discrepancy Found')}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                      {pickLang(lang, 'සත්‍යාපනය කරන නිලධාරියා', 'சரிபார்க்கும் அலுவலர்', 'DS / Asst. DS Officer')}
                    </label>
                    <input
                      type="text"
                      value={verifyingOfficer}
                      onChange={(e) => setVerifyingOfficer(e.target.value)}
                      className="w-full rounded-xl border border-violet-200 bg-white/95 px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                    {pickLang(lang, 'සත්‍යාපන තීරණ සටහන (Verification Remark)', 'சரிபார்ப்பு குறிப்பு', 'Verification Decision Remark')}
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={verificationNote}
                    onChange={(e) => setVerificationNote(e.target.value)}
                    placeholder={pickLang(
                      lang,
                      'උදා: වවුචර හා විෂය නිලධාරි සටහන් පරීක්ෂා කර ගෙවීම් නිවැරදි බව සත්‍යාපනය කරමි.',
                      'வவுச்சர் மற்றும் குறிப்புகள் சரிபார்க்கப்பட்டன...',
                      'e.g. Reviewed vouchers and officer notes; all payments verified accurately.'
                    )}
                    className="w-full rounded-xl border border-violet-200 bg-white/95 p-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>

                {savedFeedback && (
                  <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/60 dark:text-emerald-200">
                    {savedFeedback}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!canVerify || !verificationNote.trim()}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45 ${
                    verificationMethod === 'digital'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
                      : 'bg-gradient-to-r from-amber-600 to-orange-600'
                  }`}
                >
                  {verificationMethod === 'digital' ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <FileCheck className="h-4 w-4" />
                  )}
                  {verificationMethod === 'digital'
                    ? pickLang(lang, 'Digital සත්‍යාපනය තහවුරු කරන්න', 'டிஜிட்டல் சரிபார்ப்பை சேமி', 'Confirm Digital Verification')
                    : pickLang(lang, 'භෞතික (Physical) සත්‍යාපනය සුරකින්න', 'நேரடி சரிபார்ப்பை சேமி', 'Save Physical Verification')}
                </button>
              </form>
            ) : (
              <div className="royal-glass flex flex-col justify-center rounded-2xl p-6 text-xs lg:col-span-6">
                <div className="flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50/70 p-4 dark:border-violet-800 dark:bg-violet-950/60">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-violet-700 dark:text-amber-400" />
                  <div className="space-y-1.5">
                    <p className="font-bold text-violet-950 dark:text-white">
                      {pickLang(
                        lang,
                        'සියලු නිලධාරීන් සඳහා කියවීමේ / බැලීමේ ප්‍රවේශය',
                        'அனைத்து அலுவலர்களுக்கான பார்வை அணுகல்',
                        'Read-Only Officer View Access'
                      )}
                    </p>
                    <p className="leading-relaxed text-violet-800/90 dark:text-violet-300">
                      {pickLang(
                        lang,
                        'මෙම හිමිකරුගේ සියලු වන්දි, පොලී, ගෙවීම්, විෂය නිලධාරි සටහන් සහ ප්‍රාදේශීය ලේකම් / සහකාර ප්‍රා.ලේ. සත්‍යාපන වාර්තා දකුණු පසින් පරීක්ෂා කළ හැක. සටහන් එක් කිරීම Subject Officer මඟින්ද, අවසන් සත්‍යාපනය DS / Asst. DS මඟින්ද සිදු කෙරේ.',
                        'குறிப்புகளை Subject Officer சேர்ப்பார்; இறுதிச் சரிபார்ப்பை DS / Asst. DS வழங்குவார்.',
                        'You have full view access to all financial summaries, officer notes, and verification history. Notes are entered by Subject Officer and verified (Digital or Physical) by DS or Asst. DS.'
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Saved Notes & Verification History for this Claimant */}
            <div className="royal-glass rounded-2xl p-5 lg:col-span-6">
              <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                <h4 className="text-sm font-bold text-violet-950 dark:text-white">
                  {pickLang(lang, 'සටහන් සහ සත්‍යාපන ඉතිහාසය', 'குறிப்புகள் & சரிபார்ப்பு வரலாறு', 'Notes & Verification History')}
                </h4>
                <span className="font-mono text-xs font-semibold text-violet-700 dark:text-amber-300">
                  {verificationTarget.history.length}
                </span>
              </div>

              {verificationTarget.history.length === 0 ? (
                <p className="py-8 text-center text-xs text-violet-600 dark:text-violet-300">
                  {pickLang(
                    lang,
                    'මෙම හිමිකරු සඳහා තවම සටහන් හෝ සත්‍යාපන සුරැකී නැත.',
                    'இன்னும் குறிப்புகள் அல்லது சரிபார்ப்புகள் இல்லை.',
                    'No notes or verification records saved for this claimant yet.'
                  )}
                </p>
              ) : (
                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {verificationTarget.history.map((h) => {
                    const isOfficerNote = h.record_stage === 'officer_note';
                    return (
                      <div
                        key={h.id}
                        className="rounded-xl border border-violet-200/70 bg-white/75 p-3 text-xs dark:border-violet-800 dark:bg-violet-950/60"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                                isOfficerNote
                                  ? 'bg-violet-100 text-violet-900 dark:bg-violet-800 dark:text-violet-100'
                                  : h.verification_method === 'physical'
                                    ? 'bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-200'
                                    : 'bg-teal-100 text-teal-900 dark:bg-teal-500/20 dark:text-teal-200'
                              }`}
                            >
                              {isOfficerNote
                                ? 'Subject Officer සටහන'
                                : h.verification_method === 'physical'
                                  ? 'Physical සත්‍යාපනය (DS/ADS)'
                                  : 'Digital සත්‍යාපනය (DS/ADS)'}
                            </span>

                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                                h.verification_status === 'Verified'
                                  ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
                                  : h.verification_status === 'Discrepancy Found'
                                    ? 'bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200'
                                    : 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                              }`}
                            >
                              {h.verification_status === 'Discrepancy Found' ? (
                                <ShieldAlert className="h-3 w-3" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              {statusBadgeText(h.verification_status)}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-violet-600 dark:text-violet-300">
                            {h.verified_at.slice(0, 16).replace('T', ' ')}
                          </span>
                        </div>
                        <p className="mt-1.5 text-violet-950 dark:text-violet-100">{h.verification_note}</p>
                        {(h.digital_signature_hash || h.physical_ref) && (
                          <p className="mt-1 font-mono text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-300">
                            {h.digital_signature_hash
                              ? `Digital Seal: ${h.digital_signature_hash}`
                              : `Physical Ref: ${h.physical_ref}`}
                          </p>
                        )}
                        <p className="mt-1 font-mono text-[10px] text-violet-700 dark:text-amber-300">
                          {h.verified_by} · Paid: LKR {h.total_paid.toLocaleString()} · Due: LKR{' '}
                          {h.balance_due.toLocaleString()}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        <section className="no-print royal-glass rounded-2xl p-10 text-center text-xs text-violet-700 dark:text-violet-300">
          {pickLang(
            lang,
            'පුද්ගලයෙකුගේ NIC අංකය හෝ නමේ කොටසක් ඉහතින් ඇතුළත් කර ගෙවීම් සත්‍යාපනය ආරම්භ කරන්න.',
            'சரிபார்ப்பைத் தொடங்க மேலே NIC எண் அல்லது பெயரை உள்ளிடவும்.',
            'Enter an NIC number or part of a claimant name above to verify all their payments.'
          )}
        </section>
      )}
    </div>
  );
}
