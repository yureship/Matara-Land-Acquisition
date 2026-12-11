import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Printer,
  Search,
  ShieldAlert,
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
  type LandAcquisitionDataset,
  type Language,
  type PaymentVerificationRecord,
} from '../types/landAcquisition';
import { downloadWordHtmlDoc } from '../utils/excelExport';

interface PaymentVerificationViewProps {
  lang: Language;
  dataset: LandAcquisitionDataset;
  currentOfficerName: string;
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
  canVerify,
  canPrint,
  onSaveVerification,
}: PaymentVerificationViewProps) {
  const [query, setQuery] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [verificationStatus, setVerificationStatus] =
    useState<PaymentVerificationRecord['verification_status']>('Verified');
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
    if (!verificationTarget || !canVerify) return;
    if (!verificationNote.trim()) return;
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
      verified_by: verifyingOfficer.trim() || currentOfficerName || 'Officer',
      verified_at: new Date().toISOString(),
    };
    onSaveVerification(rec);
    setVerificationNote('');
    setSavedFeedback(
      pickLang(
        lang,
        'ගෙවීම් සත්‍යාපන සටහන සාර්ථකව සුරකින ලදී (Audit Log වෙතද එක් කරන ලදී).',
        'கொடுப்பனவு சரிபார்ப்பு குறிப்பு சேமிக்கப்பட்டது.',
        'Payment verification note saved and recorded in Audit Log.'
      )
    );
    setTimeout(() => setSavedFeedback(null), 5000);
  };

  const latestVerification = verificationTarget?.history[0] || null;
  const effectiveNote =
    verificationNote.trim() || latestVerification?.verification_note || '';
  const effectiveStatus = verificationNote.trim()
    ? verificationStatus
    : latestVerification?.verification_status || verificationStatus;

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

      <h2>4. ගෙවීම් පිළිබඳ සත්‍යාපන සටහන (Payment Verification Note)</h2>
      <table>
        <tr><th>සත්‍යාපන තත්ත්වය</th><td><strong>${escapeHtml(statusBadgeText(effectiveStatus))}</strong></td></tr>
        <tr><th>සත්‍යාපන සටහන</th><td>${escapeHtml(effectiveNote || 'සටහනක් ඇතුළත් කර නැත')}</td></tr>
        <tr><th>සත්‍යාපනය කළ නිලධාරියා</th><td>${escapeHtml(latestVerification?.verified_by || verifyingOfficer || currentOfficerName)} (${escapeHtml((latestVerification?.verified_at || new Date().toISOString()).slice(0, 10))})</td></tr>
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
                'NIC අංකය හෝ නමේ කොටසක් ඇතුළත් කර එම පුද්ගලයාගේ සියලුම වන්දි, පොලී සහ ගෙවීම් පරීක්ෂා කර සත්‍යාපන සටහන් හා වාර්තා සකසන්න.',
                'NIC எண் அல்லது பெயரின் பகுதியை உள்ளிட்டு அனைத்துக் கொடுப்பனவுகளையும் சரிபார்த்து அறிக்கை உருவாக்கவும்.',
                'Enter NIC or partial name to inspect every linked compensation, interest, and payment, add a verification note, and export Word/PDF.'
              )}
            </p>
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
                <div className="border-t border-black pt-1.5">ප්‍රාදේශීය ලේකම් / අනුමත නිලධාරි – මාතර</div>
              </div>
            </div>
          </section>

          {/* Interactive Verification Note Entry Form (Hidden on Print) */}
          <section className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form onSubmit={handleSaveNote} className="royal-glass rounded-2xl p-5 lg:col-span-6 space-y-4">
              <div className="border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                <h4 className="flex items-center gap-2 text-sm font-bold text-violet-950 dark:text-white">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {pickLang(
                    lang,
                    'ගෙවීම් පිළිබඳ සත්‍යාපන සටහනක් එක් කරන්න',
                    'கொடுப்பனவு சரிபார்ப்பு குறிப்பைச் சேர்க்கவும்',
                    'Add Payment Verification Note'
                  )}
                </h4>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-violet-900 dark:text-violet-200">
                    {pickLang(lang, 'සත්‍යාපන තත්ත්වය', 'சரிபார்ப்பு நிலை', 'Verification Status')}
                  </label>
                  <select
                    value={verificationStatus}
                    onChange={(e) =>
                      setVerificationStatus(e.target.value as PaymentVerificationRecord['verification_status'])
                    }
                    className="w-full rounded-xl border border-violet-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  >
                    <option value="Verified">
                      {pickLang(lang, 'සත්‍යාපනය කරන ලදී (Verified)', 'சரிபார்க்கப்பட்டது', 'Verified — Records Match')}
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
                    {pickLang(lang, 'සත්‍යාපනය කරන නිලධාරියා', 'சரிபார்க்கும் அலுவலர்', 'Verifying Officer')}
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
                    'ගෙවීම් පිළිබඳ සත්‍යාපන සටහන (Verification Note)',
                    'கொடுப்பனவு சரிபார்ப்பு குறிப்பு',
                    'Payment Verification Note'
                  )}
                </label>
                <textarea
                  rows={3}
                  required
                  value={verificationNote}
                  onChange={(e) => setVerificationNote(e.target.value)}
                  placeholder={pickLang(
                    lang,
                    'උදා: වවුචර අංක හා බැංකු ලදුපත් පරීක්ෂා කර සියලු වන්දි සහ පොලී ගෙවීම් නිවැරදි බව සත්‍යාපනය කරන ලදී.',
                    'வவுச்சர் மற்றும் வங்கிப் பற்றுச்சீட்டுகள் சரிபார்க்கப்பட்டன...',
                    'e.g. Vouchers and payment receipts checked; compensation and net interest amounts verified accurately.'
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45"
              >
                <ClipboardCheck className="h-4 w-4" />
                {pickLang(
                  lang,
                  'සත්‍යාපන සටහන සුරකින්න',
                  'சரிபார்ப்பு குறிப்பைச் சேமி',
                  'Save Payment Verification Note'
                )}
              </button>
            </form>

            {/* Saved Verification History for this Claimant */}
            <div className="royal-glass rounded-2xl p-5 lg:col-span-6">
              <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
                <h4 className="text-sm font-bold text-violet-950 dark:text-white">
                  {pickLang(lang, 'සත්‍යාපන ඉතිහාසය', 'சரிபார்ப்பு வரலாறு', 'Verification History')}
                </h4>
                <span className="font-mono text-xs font-semibold text-violet-700 dark:text-amber-300">
                  {verificationTarget.history.length}
                </span>
              </div>

              {verificationTarget.history.length === 0 ? (
                <p className="py-8 text-center text-xs text-violet-600 dark:text-violet-300">
                  {pickLang(
                    lang,
                    'මෙම හිමිකරු සඳහා තවම සත්‍යාපන සටහන් සුරැකී නැත.',
                    'இன்னும் சரிபார்ப்பு குறிப்புகள் இல்லை.',
                    'No verification notes recorded for this claimant yet.'
                  )}
                </p>
              ) : (
                <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {verificationTarget.history.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl border border-violet-200/70 bg-white/75 p-3 text-xs dark:border-violet-800 dark:bg-violet-950/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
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
                        <span className="font-mono text-[11px] text-violet-600 dark:text-violet-300">
                          {h.verified_at.slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>
                      <p className="mt-1.5 text-violet-950 dark:text-violet-100">{h.verification_note}</p>
                      <p className="mt-1 font-mono text-[10px] text-violet-700 dark:text-amber-300">
                        {h.verified_by} · Paid: LKR {h.total_paid.toLocaleString()} · Due: LKR{' '}
                        {h.balance_due.toLocaleString()}
                      </p>
                    </div>
                  ))}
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
