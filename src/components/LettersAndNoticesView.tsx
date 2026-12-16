import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  FolderOpen,
  Lock,
  Newspaper,
  PenTool,
  Printer,
  RotateCcw,
  Save,
  Scissors,
  ScrollText,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { pickLang } from '../i18n/labels';
import {
  BI13_SUB_STATUSES,
  GAZETTE_CATEGORY_OPTIONS,
  resolveOfficeSettings,
  type GazetteCategoryCode,
  type IssuedDocumentRecord,
  type LandAcquisitionDataset,
  type LandParcel,
  type LandProject,
  type Language,
  type OfficeSettings,
  type ProjectGazetteFile,
} from '../types/landAcquisition';
import { downloadBlob } from '../utils/excelExport';
import {
  STATUTORY_NOTICE_SECTIONS,
  buildOfficialLetterTemplate,
  buildStatutoryNoticeTemplate,
  getNoticeOptionLabel,
  getTranslatedSignatoryBlock,
  type DocOutputLanguage,
  type OfficialLetterTemplateCode,
} from '../utils/statutoryTemplates';
import { translateDynamicField } from '../utils/trilingualTranslator';

export { STATUTORY_NOTICE_SECTIONS };

export interface LetterComposerSeed {
  projectId?: string;
  parcelId?: string;
  personId?: string;
  docKind?: 'letter' | 'notice';
  noticeSectionCode?: string;
}

interface LettersAndNoticesViewProps {
  lang: Language;
  dataset: LandAcquisitionDataset;
  currentUser: { full_name: string; role: string } | null;
  initialDocToEdit?: IssuedDocumentRecord | null;
  initialSeed?: LetterComposerSeed | null;
  onClearInitialSeed?: () => void;
  onSaveDocument: (doc: IssuedDocumentRecord) => Promise<void> | void;
  onSignDocument?: (doc: IssuedDocumentRecord, note: string) => Promise<IssuedDocumentRecord | void> | void;
  onDeleteDocument?: (docId: string) => Promise<void> | void;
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
  onUpdateProjectGazettes?: (project: LandProject, nextGazettes: ProjectGazetteFile[]) => Promise<void> | void;
  onPreviewGazette?: (gf: ProjectGazetteFile, project: LandProject) => void;
}

function formatSignatoryRoleLabel(role?: string): string {
  switch (role) {
    case 'divisional_secretary':
      return 'ප්‍රාදේශීය ලේකම් (Divisional Secretary)';
    case 'assistant_divisional_secretary':
      return 'සහකාර ප්‍රාදේශීය ලේකම් (Asst. Divisional Secretary)';
    case 'either_ds_ads':
      return 'ප්‍රාදේශීය ලේකම් / සහකාර ප්‍රා.ලේ.';
    default:
      return role || 'බලයලත් නිලධාරි';
  }
}

// Notice templates & section catalog imported from ../utils/statutoryTemplates

function mapStageToNoticeSection(stageCode?: string): string {
  switch (stageCode) {
    case '03_SECTION_2':
    case '04_ADVANCE_TRACING':
      return 'SEC_2';
    case '05_SECTION_4':
    case '06_OBJECTION_INQUIRY':
      return 'SEC_4';
    case '07_SECTION_5':
      return 'SEC_5';
    case '08_SECTION_6_SURVEY':
      return 'SEC_6';
    case '09_SECTION_7':
      return 'SEC_7';
    case '10_SECTION_8':
      return 'SEC_8';
    case '11_SECTION_9':
      return 'SEC_9';
    case '12_SECTION_10':
      return 'SEC_10_1A';
    case '13_VALUATION':
    case '14_SECTION_17_AWARD':
    case '15_COMPENSATION':
      return 'SEC_17';
    case '16_SECTION_38':
      return 'SEC_38';
    case '16A_SECTION_38A_PROVISO':
      return 'SEC_38A';
    case '17_HANDOVER':
      return 'SEC_HANDOVER';
    default:
      return 'SEC_2';
  }
}

function escapeHtml(value: string | number | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hasEmbeddedSignature(text: string): boolean {
  const tail = (text || '').trim().slice(-280);
  return (
    tail.includes('............................................') ||
    /Yours faithfully,/i.test(tail) ||
    tail.includes('தங்கள் உண்மையுள்ள,') ||
    tail.includes('මෙයට විශ්වාසී,')
  );
}

function resolveLetterTextByLang(text: string | undefined, targetLang: DocOutputLanguage): string {
  const raw = (text || '').trim();
  if (!raw) return '';
  if (targetLang === 'ta' || targetLang === 'en') {
    return translateDynamicField(raw, targetLang);
  }
  return raw;
}

function splitLetterBodyIntoPages(
  rawBody: string,
  isOfficialLetter: boolean,
  hasRecipientBlock: boolean,
  hasSubjectBlock: boolean,
  copiesLineEstimate = 0
): string[] {
  const normalized = (rawBody || '').replace(/\r\n/g, '\n');
  const explicitChunks = normalized.split(/\[\[PAGE_BREAK\]\]/i);

  const pages: string[] = [];
  const continuationPageLineBudget = 42;
  // Official Letters reserve Page 1 space for letterhead + metadata + recipient + subject + signatory + footer
  // Statutory Notices / Sub-Sections / Gazettes have no letterhead or footer, so Page 1 gets the full A4 line budget
  const firstPageLineBudget = Math.max(
    12,
    (isOfficialLetter
      ? 27 - (hasRecipientBlock ? 4 : 0) - (hasSubjectBlock ? 2 : 0)
      : continuationPageLineBudget) - copiesLineEstimate
  );
  const approxCharsPerLine = 82;

  const estimateWrappedLines = (line: string): number => {
    if (!line.trim()) return 1;
    return Math.max(1, Math.ceil(line.length / approxCharsPerLine));
  };

  let currentPageLines: string[] = [];
  let usedLines = 0;
  let isPageOne = true;

  const flushPage = () => {
    pages.push(currentPageLines.join('\n').trimEnd());
    currentPageLines = [];
    usedLines = 0;
    isPageOne = false;
  };

  explicitChunks.forEach((chunk, chunkIdx) => {
    if (chunkIdx > 0) {
      flushPage();
    }
    const rawLines = chunk.trim() ? chunk.split('\n') : [''];
    for (const line of rawLines) {
      const budget = isPageOne ? firstPageLineBudget : continuationPageLineBudget;
      const lineWeight = estimateWrappedLines(line);
      if (currentPageLines.length > 0 && usedLines + lineWeight > budget) {
        flushPage();
      }
      currentPageLines.push(line);
      usedLines += lineWeight;
    }
  });

  if (currentPageLines.length > 0 || pages.length === 0) {
    pages.push(currentPageLines.join('\n').trimEnd());
  }

  return pages.filter((p, idx) => idx === 0 || p.trim().length > 0);
}

// buildStatutoryNoticeTemplate is imported from ../utils/statutoryTemplates

function getLetterheadAssetsAsBase64(
  officeSettings: OfficeSettings
): Promise<{ top: string; dsmfg: string; footer: string; emblem: string; office: OfficeSettings }> {
  const fetchToDataUrl = async (url: string): Promise<string> => {
    if (!url) return '';
    if (url.startsWith('data:')) return url;
    try {
      const res = await fetch(url);
      if (!res.ok) return url;
      const blob = await res.blob();
      return await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || url));
        reader.onerror = () => resolve(url);
        reader.readAsDataURL(blob);
      });
    } catch {
      return url;
    }
  };

  const topSrc =
    officeSettings.letterhead_mode === 'custom_image' && officeSettings.letterhead_top_data_url
      ? officeSettings.letterhead_top_data_url
      : '/assets/letterhead_top.png';
  const footerSrc =
    officeSettings.letterhead_mode === 'custom_image'
      ? officeSettings.letterhead_footer_data_url || ''
      : '/assets/letterhead_footer.png';

  return Promise.all([
    fetchToDataUrl(topSrc),
    fetchToDataUrl('/assets/letterhead_dsmfg.png'),
    fetchToDataUrl(footerSrc),
    fetchToDataUrl('/assets/aistudio/images_7190501d.png'),
  ]).then(([top, dsmfg, footer, emblem]) => ({ top, dsmfg, footer, emblem, office: officeSettings }));
}

function buildPrintableHtmlDocument(
  doc: IssuedDocumentRecord,
  assets: { top: string; dsmfg: string; footer: string; emblem: string; office: OfficeSettings },
  options?: { forWord?: boolean; docLang?: DocOutputLanguage }
): string {
  const forWord = Boolean(options?.forWord);
  const docLang = options?.docLang || 'si';
  const isOfficialLetter = doc.doc_kind === 'letter';

  const effectiveRecipientName = isOfficialLetter
    ? resolveLetterTextByLang(doc.recipient_name, docLang)
    : '';
  const effectiveRecipientAddress = isOfficialLetter
    ? resolveLetterTextByLang(doc.recipient_address, docLang)
    : '';
  const effectiveSubject = isOfficialLetter
    ? resolveLetterTextByLang(doc.subject, docLang)
    : '';

  const rawCopies = (doc.copies_note || '').trim();
  const effectiveCopiesNote = rawCopies
    ? docLang === 'ta' || docLang === 'en'
      ? translateDynamicField(rawCopies, docLang)
      : rawCopies
    : '';
  const copiesLineEst = effectiveCopiesNote ? Math.min(8, effectiveCopiesNote.split('\n').length + 1) : 0;

  const pages = splitLetterBodyIntoPages(
    doc.body_content,
    isOfficialLetter,
    Boolean(effectiveRecipientName || effectiveRecipientAddress),
    Boolean(effectiveSubject),
    copiesLineEst
  );

  const signatoryLabel =
    docLang === 'trilingual'
      ? getTranslatedSignatoryBlock(doc.signatory_title, assets.office, 'si')
      : getTranslatedSignatoryBlock(doc.signatory_title, assets.office, docLang);

  const salutationText =
    docLang === 'ta'
      ? 'தங்கள் உண்மையுள்ள,'
      : docLang === 'en'
        ? 'Yours faithfully,'
        : 'මෙයට විශ්වාසී,';
  const pageWord = docLang === 'ta' ? 'பக்கம்' : docLang === 'en' ? 'Page' : 'පිටුව';
  const continuedText =
    docLang === 'ta'
      ? '(அடுத்த பக்கத்தில் தொடர்கிறது...)'
      : docLang === 'en'
        ? '(Continued on next page...)'
        : '(ඊළඟ පිටුවට / Continued on next blank page...)';

  const bodyAlreadyHasSignature = hasEmbeddedSignature(doc.body_content);

  const renderPageHtml = (pageText: string, pageIdx: number, totalPages: number) => {
    const isFirstPage = pageIdx === 0;
    const isLastPage = pageIdx === totalPages - 1;
    const paragraphsHtml = pageText
      .split('\n')
      .map((line) => {
        if (!line.trim()) return '<p style="margin:0 0 8pt 0;">&nbsp;</p>';
        return `<p style="margin:0 0 5pt 0;line-height:1.58;white-space:pre-wrap;">${escapeHtml(line)}</p>`;
      })
      .join('');

    const digitalSealHtml =
      isLastPage && doc.signature_status === 'digitally_signed'
        ? `<div style="margin-top:16pt;margin-bottom:8pt;border:1.5px solid #047857;background:#ecfdf5;border-radius:6pt;padding:7pt 10pt;font-size:9pt;color:#064e3b;width:270pt;">
             <div style="font-weight:bold;font-size:9.5pt;color:#047857;margin-bottom:2pt;">&#10004; DIGITALLY SIGNED / ඩිජිටල් අත්සනින් තහවුරු කළ නිල ලේඛනයකි</div>
             <div><strong>අත්සන් කළ නිලධාරි:</strong> ${escapeHtml(doc.signed_by || '—')}</div>
             <div><strong>තනතුර:</strong> ${escapeHtml(formatSignatoryRoleLabel(doc.signed_role))}</div>
             <div><strong>දිනය හා වේලාව:</strong> ${escapeHtml((doc.signed_at || '').slice(0, 19).replace('T', ' '))}</div>
             <div><strong>සත්‍යාපන කේතය:</strong> <span style="font-family:monospace;font-weight:bold;">${escapeHtml(doc.digital_signature_hash || 'DSIG')}</span></div>
             ${doc.digital_signature_note ? `<div style="margin-top:2pt;"><strong>සටහන:</strong> ${escapeHtml(doc.digital_signature_note)}</div>` : ''}
           </div>`
        : '';

    const copiesNoteHtml =
      isLastPage && effectiveCopiesNote
        ? `<div style="margin-top:16pt;font-size:10pt;line-height:1.52;color:#111827;white-space:pre-line;">${escapeHtml(
            effectiveCopiesNote
          )}</div>`
        : '';

    // =========================================================================
    // STATUTORY NOTICES / SUB-SECTIONS / GAZETTES — NO LETTERHEAD, PURE FORM
    // =========================================================================
    if (!isOfficialLetter) {
      if (forWord) {
        return `
          ${!isFirstPage ? '<br clear="all" style="page-break-before:always" />' : ''}
          <div style="width:100%;font-size:10.8pt;${!isFirstPage ? 'padding-top:10pt;' : ''}">
            ${paragraphsHtml}
            ${digitalSealHtml}
            ${copiesNoteHtml}
          </div>
        `;
      }
      return `
        <div class="a4-sheet a4-notice">
          <div style="font-size:13px;color:#111827;">
            ${paragraphsHtml}
            ${digitalSealHtml}
            ${copiesNoteHtml}
          </div>
        </div>
      `;
    }

    // =========================================================================
    // OFFICIAL LETTERS — PAGE 1 WITH LETTERHEAD, CONTINUATION BLANK A4
    // =========================================================================
    const showTrailingSalutation = isLastPage && !bodyAlreadyHasSignature && docLang !== 'trilingual';
    const signatoryHtml = isLastPage
      ? `${digitalSealHtml}${
          showTrailingSalutation
            ? `<div style="margin-top:${doc.signature_status === 'digitally_signed' ? '10pt' : '26pt'};text-align:left;width:260pt;">
                 <p style="margin:0 0 ${doc.signature_status === 'digitally_signed' ? '8pt' : '22pt'} 0;font-size:10.5pt;">${escapeHtml(salutationText)}</p>
                 <div style="border-top:1px dotted #444;padding-top:4pt;font-size:10.5pt;font-weight:bold;white-space:pre-line;">${escapeHtml(
                   signatoryLabel
                 )}</div>
               </div>`
            : ''
        }${copiesNoteHtml}`
      : `<p style="margin-top:14pt;text-align:right;font-size:9pt;color:#475569;font-style:italic;">${escapeHtml(continuedText)}</p>`;

    if (isFirstPage) {
      const recipientBlock =
        effectiveRecipientName || effectiveRecipientAddress
          ? `<div style="margin:12pt 0 12pt 0;font-size:11pt;line-height:1.5;">
               ${effectiveRecipientName ? `<div style="font-weight:bold;">${escapeHtml(effectiveRecipientName)},</div>` : ''}
               ${
                 effectiveRecipientAddress
                   ? `<div style="white-space:pre-line;">${escapeHtml(effectiveRecipientAddress)}</div>`
                   : ''
               }
             </div>`
          : '';

      const subjectBlock = effectiveSubject
        ? `<div style="margin:10pt 0 12pt 0;font-size:11pt;font-weight:bold;text-decoration:underline;line-height:1.45;">
             ${escapeHtml(effectiveSubject)}
           </div>`
        : '';

      const contactParts = [
        assets.office.phone ? `Tel: ${assets.office.phone}` : '',
        assets.office.fax ? `Fax: ${assets.office.fax}` : '',
        assets.office.email ? `Email: ${assets.office.email}` : '',
        assets.office.website ? `Web: ${assets.office.website}` : '',
      ].filter(Boolean);

      const useGeneratedEmblemHeader = assets.office.letterhead_mode === 'custom_text_emblem';
      const useCustomImageHeader = assets.office.letterhead_mode === 'custom_image' && Boolean(assets.office.letterhead_top_data_url);

      const topBannerHtml = useGeneratedEmblemHeader
        ? `<table style="width:100%;border-collapse:collapse;border-bottom:1.5px solid #000000;margin-bottom:4pt;">
             <tr>
               <td style="width:62pt;vertical-align:middle;padding:2pt 8pt 4pt 0;">
                 <img src="${assets.emblem}" style="width:54pt;height:auto;display:block;" alt="State Emblem" />
               </td>
               <td style="text-align:center;vertical-align:middle;padding:2pt 0 4pt 0;">
                 <div style="font-size:13pt;font-weight:bold;color:#111827;">${escapeHtml(assets.office.office_name_si)}</div>
                 ${assets.office.office_name_ta ? `<div style="font-size:10.5pt;font-weight:bold;color:#1e293b;">${escapeHtml(assets.office.office_name_ta)}</div>` : ''}
                 <div style="font-size:11pt;font-weight:bold;color:#111827;">${escapeHtml(assets.office.office_name_en)}</div>
                 ${contactParts.length > 0 ? `<div style="font-size:8.5pt;color:#334155;margin-top:2pt;">${escapeHtml(contactParts.join('  |  '))}</div>` : ''}
               </td>
             </tr>
           </table>`
        : `<img src="${assets.top}" style="width:100%;height:auto;display:block;" alt="${escapeHtml(assets.office.office_name_en)} Letterhead" />`;

      const footerBannerHtml = useGeneratedEmblemHeader
        ? `<div style="border-top:1px solid #94a3b8;padding-top:4pt;text-align:center;font-size:8pt;color:#475569;">
             <div>${escapeHtml(assets.office.office_address || assets.office.office_name_si)}</div>
             ${contactParts.length > 0 ? `<div>${escapeHtml(contactParts.join('  ·  '))}</div>` : ''}
           </div>`
        : assets.footer
          ? `<img src="${assets.footer}" style="width:100%;height:auto;display:block;" alt="Divisional Secretariat Footer" />`
          : '';

      if (forWord) {
        return `
          <div style="width:100%;">
            ${topBannerHtml}
            <table style="width:100%;border-collapse:collapse;border-bottom:1.5px solid #000000;margin-top:2pt;margin-bottom:6pt;">
              <tr>
                ${
                  !useGeneratedEmblemHeader && !useCustomImageHeader
                    ? `<td style="width:52pt;vertical-align:middle;padding:2pt 6pt 4pt 0;">
                         <img src="${assets.dsmfg}" style="width:46pt;height:auto;display:block;" alt="DS" />
                       </td>`
                    : ''
                }
                <td style="vertical-align:middle;font-size:8.5pt;line-height:1.35;padding:2pt 4pt 4pt 0;">
                  <div>මගේ අංකය &nbsp;&nbsp;: <b>${escapeHtml(doc.my_no || '—')}</b></div>
                  <div>எனது இல. / My No :</div>
                </td>
                <td style="vertical-align:middle;font-size:8.5pt;line-height:1.35;padding:2pt 4pt 4pt 0;">
                  <div>ඔබේ අංකය &nbsp;&nbsp;: <b>${escapeHtml(doc.your_no || '—')}</b></div>
                  <div>உமது இல. / Your No :</div>
                </td>
                <td style="vertical-align:middle;font-size:8.5pt;line-height:1.35;padding:2pt 0 4pt 0;">
                  <div>දිනය / திகதி / Date : <b>${escapeHtml(doc.letter_date || '—')}</b></div>
                </td>
              </tr>
            </table>
            ${recipientBlock}
            ${subjectBlock}
            <div style="font-size:10.8pt;min-height:420pt;">
              ${paragraphsHtml}
              ${signatoryHtml}
            </div>
            ${footerBannerHtml ? `<div style="margin-top:16pt;padding-top:4pt;">${footerBannerHtml}</div>` : ''}
          </div>
        `;
      }

      return `
        <div class="a4-sheet a4-first">
          <div>
            ${topBannerHtml}
            <div style="display:flex;align-items:center;gap:10px;border-bottom:1.5px solid #000;padding:4px 0 6px 0;margin-top:2px;">
              ${
                !useGeneratedEmblemHeader && !useCustomImageHeader
                  ? `<img src="${assets.dsmfg}" style="width:48px;height:auto;flex-shrink:0;" alt="DS" />`
                  : ''
              }
              <div style="display:grid;grid-template-columns:1.2fr 1.1fr 0.9fr;gap:8px;flex:1;font-size:10.5px;line-height:1.35;color:#111827;">
                <div>
                  <div>මගේ අංකය : <strong style="font-size:11px;">${escapeHtml(doc.my_no || '—')}</strong></div>
                  <div>எனது இல. / My No</div>
                </div>
                <div>
                  <div>ඔබේ අංකය : <strong style="font-size:11px;">${escapeHtml(doc.your_no || '—')}</strong></div>
                  <div>உமது இல. / Your No</div>
                </div>
                <div>
                  <div>දිනය / திகதி : <strong style="font-size:11px;">${escapeHtml(doc.letter_date || '—')}</strong></div>
                  <div>Date</div>
                </div>
              </div>
            </div>

            <div style="padding:12px 4px 8px 4px;font-size:13px;color:#111827;">
              ${recipientBlock}
              ${subjectBlock}
              <div>${paragraphsHtml}</div>
              ${signatoryHtml}
            </div>
          </div>

          ${footerBannerHtml ? `<div style="margin-top:auto;padding-top:6px;">${footerBannerHtml}</div>` : ''}
        </div>
      `;
    }

    // Page 2+ — PLAIN BLANK A4 PAGE WITHOUT LETTERHEAD
    if (forWord) {
      return `
        <br clear="all" style="page-break-before:always" />
        <div style="width:100%;padding-top:10pt;">
          <div style="text-align:right;font-size:8.5pt;color:#64748b;margin-bottom:14pt;">
            ${escapeHtml(doc.my_no ? `${doc.my_no} · ` : '')}${escapeHtml(pageWord)} ${pageIdx + 1} / ${totalPages}
          </div>
          <div style="font-size:10.8pt;">
            ${paragraphsHtml}
            ${signatoryHtml}
          </div>
        </div>
      `;
    }

    return `
      <div class="a4-sheet a4-blank">
        <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#64748b;margin-bottom:18px;border-bottom:1px dashed #e2e8f0;padding-bottom:6px;">
          <span>${escapeHtml(doc.my_no ? `${doc.my_no}` : '')}</span>
          <span>${escapeHtml(pageWord)} ${pageIdx + 1} / ${totalPages}</span>
        </div>
        <div style="font-size:13px;color:#111827;">
          ${paragraphsHtml}
          ${signatoryHtml}
        </div>
      </div>
    `;
  };

  const renderedPages = pages.map((p, idx) => renderPageHtml(p, idx, pages.length)).join('\n');

  if (forWord) {
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(doc.subject || doc.my_no || 'Document')}</title>
        <style>
          @page WordSection1 {
            size: 210mm 297mm;
            margin: 12mm 15mm 12mm 17mm;
          }
          div.WordSection1 { page: WordSection1; }
          body { font-family: 'Noto Sans Sinhala', 'Iskoola Pota', 'Latha', 'Calibri', Arial, sans-serif; color: #111827; }
        </style>
      </head>
      <body>
        <div class="WordSection1">${renderedPages}</div>
      </body>
    </html>`;
  }

  return `<!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(doc.subject || doc.my_no || 'Official Document')}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 0;
          }
          * { box-sizing: border-box; }
          html, body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            color: #111827;
            font-family: 'Noto Sans Sinhala', 'Iskoola Pota', 'Segoe UI', Arial, sans-serif;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .a4-sheet {
            width: 210mm;
            min-height: 296mm;
            padding: 10mm 14mm 10mm 16mm;
            background: #ffffff;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            page-break-after: always;
            break-after: page;
          }
          .a4-sheet:last-child {
            page-break-after: auto;
            break-after: auto;
          }
          .a4-blank {
            justify-content: flex-start;
            padding-top: 16mm;
          }
          .a4-notice {
            justify-content: flex-start;
            padding: 15mm 16mm 14mm 18mm;
          }
        </style>
      </head>
      <body>${renderedPages}</body>
    </html>`;
}

// buildOfficialLetterTemplate is imported from ../utils/statutoryTemplates

export function LettersAndNoticesView({
  lang,
  dataset,
  currentUser,
  initialDocToEdit,
  initialSeed,
  onClearInitialSeed,
  onSaveDocument,
  onSignDocument,
  onDeleteDocument,
  onUploadProjectGazette,
  onUpdateProjectGazettes,
  onPreviewGazette,
}: LettersAndNoticesViewProps) {
  const officeSettings = useMemo(() => resolveOfficeSettings(dataset), [dataset]);
  const isSubjectOfficer = currentUser?.role === 'subject_officer';
  const isDsOrAds =
    currentUser?.role === 'divisional_secretary' ||
    currentUser?.role === 'assistant_divisional_secretary';

  const [subTab, setSubTab] = useState<'compose' | 'view' | 'gazettes'>(isSubjectOfficer ? 'compose' : 'view');
  const [docKind, setDocKind] = useState<'letter' | 'notice'>('letter');
  const [docLang, setDocLang] = useState<DocOutputLanguage>(lang);
  const [letterTemplateCode, setLetterTemplateCode] = useState<OfficialLetterTemplateCode>('custom');
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [supersedesDocId, setSupersedesDocId] = useState<string>('');
  const [draftRevisionNo, setDraftRevisionNo] = useState<number>(1);
  const [draftRevisionStatus, setDraftRevisionStatus] = useState<'active' | 'cancelled' | 'amended'>('active');

  // Linked Project / Parcel / Person
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedParcelId, setSelectedParcelId] = useState<string>('');
  const [selectedPersonId, setSelectedPersonId] = useState<string>('');
  const [noticeSectionCode, setNoticeSectionCode] = useState<string>('SEC_2');
  const [selectedBi13SubId, setSelectedBi13SubId] = useState<string>(BI13_SUB_STATUSES[0].id);

  // Form fields
  const [myNo, setMyNo] = useState<string>('');
  const [yourNo, setYourNo] = useState<string>('');
  const [letterDate, setLetterDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [recipientName, setRecipientName] = useState<string>('');
  const [recipientAddress, setRecipientAddress] = useState<string>('');
  const [subject, setSubject] = useState<string>('');
  const [bodyContent, setBodyContent] = useState<string>('');
  const [signatoryTitle, setSignatoryTitle] = useState<string>(() => officeSettings.signatory_default_title);
  const [copiesNote, setCopiesNote] = useState<string>('');
  const [signatureTargetRole, setSignatureTargetRole] = useState<
    'none' | 'either_ds_ads' | 'divisional_secretary' | 'assistant_divisional_secretary'
  >('none');

  const [formError, setFormError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [busySaving, setBusySaving] = useState(false);
  const [signNote, setSignNote] = useState<string>('');
  const [busySigning, setBusySigning] = useState(false);

  // 10(1) Notice Cancellation & Amended Re-issuance state
  const [cancellingDocTarget, setCancellingDocTarget] = useState<IssuedDocumentRecord | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState<string>('');

  // View tab filters & preview modal (separate Project and Land Parcel filters)
  const [viewSearch, setViewSearch] = useState<string>('');
  const [viewProjectId, setViewProjectId] = useState<string>('');
  const [viewParcelId, setViewParcelId] = useState<string>('');
  const [viewKindFilter, setViewKindFilter] = useState<'all' | 'letter' | 'notice' | 'pending_sign' | 'revisions'>('all');
  const [previewDoc, setPreviewDoc] = useState<IssuedDocumentRecord | null>(null);

  // Gazettes tab state
  const [gazetteFilterProjectId, setGazetteFilterProjectId] = useState<string>('');
  const [gazetteFilterParcelId, setGazetteFilterParcelId] = useState<string>('');
  const [gazetteFilterType, setGazetteFilterType] = useState<string>('all');
  const [gazetteSearch, setGazetteSearch] = useState<string>('');
  const [uploadGazProjId, setUploadGazProjId] = useState<string>(() => dataset.Land_projects[0]?.id || '');
  const [uploadGazType, setUploadGazType] = useState<GazetteCategoryCode>('38a_proviso');
  const [uploadGazNo, setUploadGazNo] = useState<string>('');
  const [uploadGazDate, setUploadGazDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [busyGazUpload, setBusyGazUpload] = useState<boolean>(false);
  const [amendGazTarget, setAmendGazTarget] = useState<{ project: LandProject; gazette: ProjectGazetteFile } | null>(null);
  const [amendGazType, setAmendGazType] = useState<GazetteCategoryCode>('38a_proviso');
  const [amendGazNo, setAmendGazNo] = useState<string>('');
  const [amendGazDate, setAmendGazDate] = useState<string>('');
  const [amendGazNote, setAmendGazNote] = useState<string>('');

  // Hidden Blob iframe for portrait A4 PDF print without window.open
  const printIframeRef = useRef<HTMLIFrameElement | null>(null);
  const printBlobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!editingDocId) {
      setSignatoryTitle(officeSettings.signatory_default_title);
    }
  }, [officeSettings.signatory_default_title, editingDocId]);

  useEffect(() => {
    if (!isSubjectOfficer && subTab === 'compose') {
      setSubTab('view');
    }
  }, [isSubjectOfficer, subTab]);

  useEffect(() => {
    return () => {
      if (printBlobUrlRef.current) {
        URL.revokeObjectURL(printBlobUrlRef.current);
      }
    };
  }, []);

  const selectedProject = useMemo(
    () => dataset.Land_projects.find((p) => p.id === selectedProjectId) || undefined,
    [dataset.Land_projects, selectedProjectId]
  );

  const projectParcels = useMemo(() => {
    if (!selectedProject) return dataset.land_parcel;
    const codeNorm = (selectedProject.project_code || '').trim().toLowerCase();
    return dataset.land_parcel.filter(
      (pcl) =>
        pcl.project_id === selectedProject.id ||
        (Boolean(codeNorm) && (pcl.project_code || '').trim().toLowerCase() === codeNorm)
    );
  }, [dataset.land_parcel, selectedProject]);

  const selectedParcel = useMemo(
    () =>
      dataset.land_parcel.find(
        (pcl) =>
          pcl.id === selectedParcelId ||
          pcl.parcel_id === selectedParcelId ||
          pcl.parcel_number === selectedParcelId
      ) || undefined,
    [dataset.land_parcel, selectedParcelId]
  );

  const parcelOwners = useMemo(() => {
    if (!selectedParcel) {
      if (!selectedProject) return dataset.Land_person;
      const projParcelIds = new Set(projectParcels.map((p) => p.id));
      const projParcelNums = new Set(projectParcels.map((p) => p.parcel_number));
      return dataset.Land_person.filter(
        (per) => projParcelIds.has(per.parcel_id) || projParcelNums.has(per.parcel_id)
      );
    }
    return dataset.Land_person.filter(
      (per) =>
        per.parcel_id === selectedParcel.id ||
        per.parcel_id === selectedParcel.parcel_id ||
        per.parcel_id === selectedParcel.parcel_number
    );
  }, [dataset.Land_person, selectedParcel, selectedProject, projectParcels]);

  const selectedPerson = useMemo(
    () =>
      dataset.Land_person.find(
        (per) =>
          per.id === selectedPersonId ||
          per.personal_id === selectedPersonId ||
          per.person_id === selectedPersonId
      ) || undefined,
    [dataset.Land_person, selectedPersonId]
  );

  const parcelComps = useMemo(() => {
    if (!selectedParcel) return [];
    return dataset.land_compensation.filter(
      (c) =>
        c.parcel_id === selectedParcel.id ||
        c.parcel_id === selectedParcel.parcel_id ||
        c.parcel_id === selectedParcel.parcel_number
    );
  }, [dataset.land_compensation, selectedParcel]);

  const parcelInterests = useMemo(() => {
    if (!selectedParcel) return [];
    return dataset.land_interest.filter(
      (i) =>
        i.parcel_id === selectedParcel.id ||
        i.parcel_id === selectedParcel.parcel_id ||
        i.parcel_id === selectedParcel.parcel_number
    );
  }, [dataset.land_interest, selectedParcel]);

  const parcelCompTotal = useMemo(
    () => parcelComps.reduce((sum, c) => sum + (c.compensation_amount || 0), 0),
    [parcelComps]
  );

  const allBi13SubCatalog = useMemo(
    () => [...(dataset.custom_statuses || []), ...BI13_SUB_STATUSES],
    [dataset.custom_statuses]
  );

  const loadDocIntoComposer = (doc: IssuedDocumentRecord) => {
    if (!isSubjectOfficer) {
      setSubTab('view');
      setPreviewDoc(doc);
      return;
    }
    setSubTab('compose');
    setEditingDocId(doc.id);
    setSupersedesDocId(doc.supersedes_doc_id || '');
    setDraftRevisionNo(doc.revision_no || 1);
    setDraftRevisionStatus(doc.revision_status || 'active');
    setDocKind(doc.doc_kind);
    setLetterTemplateCode('custom');
    setNoticeSectionCode(doc.notice_section_code || 'SEC_2');
    setSelectedProjectId(doc.project_id || '');
    setSelectedParcelId(doc.parcel_id || '');
    setSelectedPersonId(doc.person_id || '');
    setMyNo(doc.my_no || '');
    setYourNo(doc.your_no || '');
    setLetterDate(doc.letter_date || new Date().toISOString().slice(0, 10));
    setRecipientName(doc.recipient_name || '');
    setRecipientAddress(doc.recipient_address || '');
    setSubject(doc.subject || '');
    setBodyContent(doc.body_content || '');
    setSignatoryTitle(doc.signatory_title || officeSettings.signatory_default_title);
    setCopiesNote(doc.copies_note || '');
    setSignatureTargetRole(
      doc.signature_target_role === 'divisional_secretary' ||
        doc.signature_target_role === 'assistant_divisional_secretary' ||
        doc.signature_target_role === 'either_ds_ads'
        ? doc.signature_target_role
        : 'none'
    );
    setFormError(null);
    setSaveFeedback(null);
  };

  useEffect(() => {
    if (initialDocToEdit) {
      if (isSubjectOfficer) {
        loadDocIntoComposer(initialDocToEdit);
      } else {
        setSubTab('view');
        setPreviewDoc(initialDocToEdit);
      }
      onClearInitialSeed?.();
    }
  }, [initialDocToEdit, isSubjectOfficer]);

  useEffect(() => {
    if (!initialSeed) return;
    if (!isSubjectOfficer) {
      setSubTab('view');
      onClearInitialSeed?.();
      return;
    }
    setSubTab('compose');
    setEditingDocId(null);
    setSupersedesDocId('');
    setDraftRevisionNo(1);
    setDraftRevisionStatus('active');
    setDocKind(initialSeed.docKind || 'letter');
    if (initialSeed.projectId) setSelectedProjectId(initialSeed.projectId);
    if (initialSeed.parcelId) setSelectedParcelId(initialSeed.parcelId);
    if (initialSeed.personId) setSelectedPersonId(initialSeed.personId);
    const parcelObj = dataset.land_parcel.find((p) => p.id === initialSeed.parcelId);
    if (parcelObj && initialSeed.docKind === 'notice') {
      const sec = initialSeed.noticeSectionCode || mapStageToNoticeSection(parcelObj.current_status);
      setNoticeSectionCode(sec);
      const projObj = dataset.Land_projects.find((pr) => pr.id === (initialSeed.projectId || parcelObj.project_id));
      const owners = dataset.Land_person.filter(
        (per) =>
          per.parcel_id === parcelObj.id ||
          per.parcel_id === parcelObj.parcel_id ||
          per.parcel_id === parcelObj.parcel_number
      );
      const compsForParcel = dataset.land_compensation.filter(
        (c) => c.parcel_id === parcelObj.id || c.parcel_id === parcelObj.parcel_number
      );
      const intrsForParcel = dataset.land_interest.filter(
        (i) => i.parcel_id === parcelObj.id || i.parcel_id === parcelObj.parcel_number
      );
      const compSum = compsForParcel.reduce((s, c) => s + (c.compensation_amount || 0), 0);
      const tpl = buildStatutoryNoticeTemplate({
        sectionCode: sec,
        docLang,
        subStatusText: parcelObj.sub_status,
        project: projObj,
        parcel: parcelObj,
        owners,
        parcelComps: compsForParcel,
        parcelInterests: intrsForParcel,
        totalComp: compSum,
        letterDate,
        officeSettings,
        signatoryTitle,
      });
      setSubject(tpl.subject);
      setBodyContent(tpl.body);
      if (!recipientName) setRecipientName(tpl.recipientName);
      if (!recipientAddress) setRecipientAddress(tpl.recipientAddress);
    }
    onClearInitialSeed?.();
  }, [initialSeed, isSubjectOfficer]);

  const handleResetComposer = () => {
    setEditingDocId(null);
    setSupersedesDocId('');
    setDraftRevisionNo(1);
    setDraftRevisionStatus('active');
    setLetterTemplateCode('custom');
    setSelectedProjectId('');
    setSelectedParcelId('');
    setSelectedPersonId('');
    setMyNo('');
    setYourNo('');
    setLetterDate(new Date().toISOString().slice(0, 10));
    setRecipientName('');
    setRecipientAddress('');
    setSubject('');
    setBodyContent('');
    setCopiesNote('');
    setSignatureTargetRole('none');
    setFormError(null);
    setSaveFeedback(null);
  };

  const handleSelectProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    setSelectedParcelId('');
    setSelectedPersonId('');
    if (!myNo.trim()) {
      const proj = dataset.Land_projects.find((p) => p.id === projectId);
      if (proj?.acquisition_ref) setMyNo(proj.acquisition_ref);
    }
  };

  const handleSelectParcel = (parcelId: string) => {
    setSelectedParcelId(parcelId);
    setSelectedPersonId('');
    const pcl = dataset.land_parcel.find((p) => p.id === parcelId);
    if (pcl) {
      if (!selectedProjectId && pcl.project_id) {
        setSelectedProjectId(pcl.project_id);
      }
      if (!myNo.trim() && pcl.acquisition_reference) {
        setMyNo(pcl.acquisition_reference);
      }
      if (docKind === 'notice') {
        const mappedSec = mapStageToNoticeSection(pcl.current_status);
        setNoticeSectionCode(mappedSec);
        const proj = dataset.Land_projects.find((p) => p.id === (selectedProjectId || pcl.project_id));
        const owners = dataset.Land_person.filter(
          (per) => per.parcel_id === pcl.id || per.parcel_id === pcl.parcel_id || per.parcel_id === pcl.parcel_number
        );
        const compsForParcel = dataset.land_compensation.filter(
          (c) => c.parcel_id === pcl.id || c.parcel_id === pcl.parcel_number
        );
        const intrsForParcel = dataset.land_interest.filter(
          (i) => i.parcel_id === pcl.id || i.parcel_id === pcl.parcel_number
        );
        const compSum = compsForParcel.reduce((s, c) => s + (c.compensation_amount || 0), 0);
        const tpl = buildStatutoryNoticeTemplate({
          sectionCode: mappedSec,
          docLang,
          subStatusText: pcl.sub_status,
          project: proj,
          parcel: pcl,
          owners,
          parcelComps: compsForParcel,
          parcelInterests: intrsForParcel,
          totalComp: compSum,
          letterDate,
          officeSettings,
          signatoryTitle,
        });
        setSubject(tpl.subject);
        setBodyContent(tpl.body);
        setRecipientName(tpl.recipientName);
        setRecipientAddress(tpl.recipientAddress);
      }
    }
  };

  const handleSelectPerson = (personId: string) => {
    setSelectedPersonId(personId);
    const per = dataset.Land_person.find((p) => p.id === personId);
    if (per) {
      const targetLang = docLang === 'trilingual' ? 'si' : docLang;
      setRecipientName(translateDynamicField(per.person_name, targetLang));
      if (per.address) setRecipientAddress(translateDynamicField(per.address, targetLang));
    }
  };

  const handleApplyNoticeTemplate = (
    sectionOverride?: string,
    langOverride?: DocOutputLanguage,
    subStatusOverride?: string
  ) => {
    const code = sectionOverride || noticeSectionCode;
    const effectiveLang = langOverride || docLang;
    const bi13Choice = allBi13SubCatalog.find((s) => s.id === selectedBi13SubId);
    const effectiveSubText = subStatusOverride ?? (code === 'SUB_BI13' ? bi13Choice?.subStatusSi : selectedParcel?.sub_status);

    const tpl = buildStatutoryNoticeTemplate({
      sectionCode: code,
      docLang: effectiveLang,
      subStatusText: effectiveSubText,
      project: selectedProject,
      parcel: selectedParcel,
      owners: parcelOwners,
      selectedPerson,
      parcelComps,
      parcelInterests,
      totalComp: parcelCompTotal,
      letterDate,
      officeSettings,
      signatoryTitle,
    });
    setSubject(tpl.subject);
    setBodyContent(tpl.body);
    if (!recipientName.trim() || docKind === 'notice') setRecipientName(tpl.recipientName);
    if (!recipientAddress.trim() || docKind === 'notice') setRecipientAddress(tpl.recipientAddress);
  };

  const handleInsertParcelDetailsSnippet = () => {
    const targetLang = docLang === 'trilingual' ? 'si' : docLang;
    const tr = (val?: string) => (val ? translateDynamicField(val, targetLang) : '');
    const lines: string[] = [];
    if (selectedProject) {
      lines.push(
        targetLang === 'ta'
          ? `திட்டம்: ${tr(selectedProject.project_name)} (${selectedProject.project_code})`
          : targetLang === 'en'
            ? `Project: ${tr(selectedProject.project_name)} (${selectedProject.project_code})`
            : `ව්‍යාපෘතිය: ${selectedProject.project_name} (${selectedProject.project_code})`
      );
      if (selectedProject.gazette_number) {
        lines.push(
          targetLang === 'ta'
            ? `வர்த்தமானி இல.: ${selectedProject.gazette_number}`
            : targetLang === 'en'
              ? `Gazette No.: ${selectedProject.gazette_number}`
              : `ගැසට් අංකය: ${selectedProject.gazette_number}`
        );
      }
    }
    if (selectedParcel) {
      lines.push(
        targetLang === 'ta'
          ? `காணித் துண்டு: ${selectedParcel.parcel_number} (Lot ${selectedParcel.lotNo || '—'}) | வரைபடம்: ${
              selectedParcel.preliminary_plan_no || selectedParcel.surveyPlan || '—'
            } | பரப்பளவு: ${tr(selectedParcel.land_extent) || '—'} | கி.சே. பிரிவு: ${tr(selectedParcel.GnDivision) || '—'}`
          : targetLang === 'en'
            ? `Land Parcel: ${selectedParcel.parcel_number} (Lot ${selectedParcel.lotNo || '—'}) | Plan No.: ${
                selectedParcel.preliminary_plan_no || selectedParcel.surveyPlan || '—'
              } | Extent: ${tr(selectedParcel.land_extent) || '—'} | GN Division: ${tr(selectedParcel.GnDivision) || '—'}`
            : `බිම් කොටස: ${selectedParcel.parcel_number} (ලොට් ${selectedParcel.lotNo || '—'}) | පිඹුරු අංකය: ${
                selectedParcel.preliminary_plan_no || selectedParcel.surveyPlan || '—'
              } | ප්‍රමාණය: ${selectedParcel.land_extent || '—'} | GN වසම: ${selectedParcel.GnDivision || '—'}`
      );
    }
    if (selectedPerson) {
      lines.push(
        targetLang === 'ta'
          ? `உரிமையாளர்: ${tr(selectedPerson.person_name)} (NIC: ${selectedPerson.nic_number || '—'})`
          : targetLang === 'en'
            ? `Claimant / Owner: ${tr(selectedPerson.person_name)} (NIC: ${selectedPerson.nic_number || '—'})`
            : `හිමිකරු: ${selectedPerson.person_name} (NIC: ${selectedPerson.nic_number || '—'})`
      );
    }
    if (lines.length === 0) return;
    setBodyContent((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${lines.join('\n')}` : lines.join('\n')));
  };

  const buildCurrentDraftRecord = (): IssuedDocumentRecord => {
    const existing = editingDocId
      ? (dataset.issued_documents || []).find((d) => d.id === editingDocId)
      : undefined;
    const sectionDef = STATUTORY_NOTICE_SECTIONS.find((s) => s.code === noticeSectionCode);
    const nowIso = new Date().toISOString();
    const wantsForward = signatureTargetRole !== 'none';
    const keepSigned =
      existing &&
      existing.signature_status === 'digitally_signed' &&
      !wantsForward &&
      existing.body_content === bodyContent &&
      existing.subject === subject.trim() &&
      existing.my_no === myNo.trim() &&
      (existing.copies_note || '') === copiesNote.trim();

    return {
      id: existing?.id || `DOC-${Date.now()}`,
      doc_kind: docKind,
      notice_section_code: docKind === 'notice' ? noticeSectionCode : '',
      notice_section_label: docKind === 'notice' ? sectionDef?.labelSi || noticeSectionCode : '',
      project_id: selectedProject?.id || '',
      project_code: selectedProject?.project_code || selectedParcel?.project_code || '',
      project_name: selectedProject?.project_name || '',
      parcel_id: selectedParcel?.id || '',
      parcel_number: selectedParcel?.parcel_number || '',
      preliminary_plan_no: selectedParcel?.preliminary_plan_no || selectedParcel?.surveyPlan || '',
      person_id: selectedPerson?.id || '',
      person_name: selectedPerson?.person_name || '',
      person_nic: selectedPerson?.nic_number || '',
      my_no: myNo.trim(),
      your_no: yourNo.trim(),
      letter_date: letterDate,
      recipient_name: recipientName.trim(),
      recipient_address: recipientAddress.trim(),
      subject: subject.trim(),
      body_content: bodyContent,
      signatory_title: signatoryTitle.trim(),
      copies_note: copiesNote.trim(),
      created_by: existing?.created_by || currentUser?.full_name || 'Officer',
      created_at: existing?.created_at || nowIso,
      updated_at: nowIso,
      signature_status: keepSigned
        ? 'digitally_signed'
        : wantsForward
          ? 'pending_ds_sign'
          : 'none',
      signature_target_role: keepSigned
        ? existing?.signature_target_role || ''
        : wantsForward
          ? signatureTargetRole
          : '',
      forwarded_for_sign_by: keepSigned
        ? existing?.forwarded_for_sign_by || ''
        : wantsForward
          ? currentUser?.full_name || 'Subject Officer'
          : '',
      forwarded_for_sign_at: keepSigned
        ? existing?.forwarded_for_sign_at || ''
        : wantsForward
          ? nowIso
          : '',
      signed_by: keepSigned ? existing?.signed_by || '' : '',
      signed_role: keepSigned ? existing?.signed_role || '' : '',
      signed_at: keepSigned ? existing?.signed_at || '' : '',
      digital_signature_hash: keepSigned ? existing?.digital_signature_hash || '' : '',
      digital_signature_note: keepSigned ? existing?.digital_signature_note || '' : '',
      revision_status: existing?.revision_status || draftRevisionStatus,
      revision_no: existing?.revision_no || draftRevisionNo,
      supersedes_doc_id: existing?.supersedes_doc_id || supersedesDocId || '',
      superseded_by_doc_id: existing?.superseded_by_doc_id || '',
      cancellation_reason: existing?.cancellation_reason || '',
      cancelled_at: existing?.cancelled_at || '',
      cancelled_by: existing?.cancelled_by || '',
      sheet_row: existing?.sheet_row,
    };
  };

  const handleApplyLetterTemplate = (
    code: OfficialLetterTemplateCode,
    langOverride?: DocOutputLanguage
  ) => {
    setLetterTemplateCode(code);
    const tpl = buildOfficialLetterTemplate({
      templateCode: code,
      docLang: langOverride || docLang,
      project: selectedProject,
      parcel: selectedParcel,
      owners: parcelOwners,
      officeSettings,
      signatoryTitle,
    });
    if (!tpl) return;
    setRecipientName(tpl.recipientName);
    setRecipientAddress(tpl.recipientAddress);
    setSubject(tpl.subject);
    setBodyContent(tpl.body);
  };

  const handleConfirmCancelAndAmendNotice = async () => {
    if (!cancellingDocTarget || !isSubjectOfficer) return;
    const oldDoc = cancellingDocTarget;
    const reason = cancelReasonInput.trim() || '10(1) නිවේදනය සංශෝධනය කිරීම සඳහා අවලංගු කරන ලදී';
    const nowIso = new Date().toISOString();
    const cancelledRecord: IssuedDocumentRecord = {
      ...oldDoc,
      revision_status: 'cancelled',
      cancellation_reason: reason,
      cancelled_at: nowIso,
      cancelled_by: currentUser?.full_name || 'Subject Officer',
      updated_at: nowIso,
    };
    await onSaveDocument(cancelledRecord);

    // Open fresh amended notice in composer prefilled with previous notice content
    setCancellingDocTarget(null);
    setCancelReasonInput('');
    setPreviewDoc(null);
    setSubTab('compose');
    setEditingDocId(null);
    setSupersedesDocId(oldDoc.id);
    setDraftRevisionNo((oldDoc.revision_no || 1) + 1);
    setDraftRevisionStatus('amended');
    setDocKind(oldDoc.doc_kind);
    setNoticeSectionCode(oldDoc.notice_section_code || 'SEC_10_1A');
    setSelectedProjectId(oldDoc.project_id || '');
    setSelectedParcelId(oldDoc.parcel_id || '');
    setSelectedPersonId(oldDoc.person_id || '');
    setMyNo(oldDoc.my_no ? `${oldDoc.my_no}/R${(oldDoc.revision_no || 1) + 1}` : '');
    setYourNo(oldDoc.your_no || '');
    setLetterDate(new Date().toISOString().slice(0, 10));
    setRecipientName(oldDoc.recipient_name || '');
    setRecipientAddress(oldDoc.recipient_address || '');
    setSubject(`[සංශෝධිත නිවේදනය #${(oldDoc.revision_no || 1) + 1}] ${oldDoc.subject || ''}`);
    setBodyContent(
      `[අවලංගු කළ පෙර නිවේදනය: ${oldDoc.my_no} (${oldDoc.letter_date}) · හේතුව: ${reason}]\n\n${oldDoc.body_content || ''}`
    );
    setSignatoryTitle(oldDoc.signatory_title || officeSettings.signatory_default_title);
    setCopiesNote(oldDoc.copies_note || '');
    setSignatureTargetRole('none');
    setSaveFeedback(
      pickLang(
        lang,
        `පෙර නිවේදනය (${oldDoc.my_no}) අවලංගු කරන ලදී. දැන් සංශෝධිත නව නිවේදනය සකසා සුරකින්න.`,
        `முந்தைய அறிவிப்பு ரத்து செய்யப்பட்டது. இப்போது திருத்தப்பட்டதைச் சேமிக்கவும்.`,
        `Previous notice (${oldDoc.my_no}) marked cancelled. Edit and save the amended replacement below.`
      )
    );
  };

  const validateDraft = (): string | null => {
    if (!myNo.trim()) {
      return pickLang(
        lang,
        'කරුණාකර "මගේ අංකය" ඇතුළත් කරන්න (අනිවාර්යයි).',
        '"எனது இல." (My No) கட்டாயமாக உள்ளிடப்பட வேண்டும்.',
        '"My No" (මගේ අංකය) is mandatory.'
      );
    }
    if (!bodyContent.trim()) {
      return pickLang(
        lang,
        'කරුණාකර ලිපියේ හෝ දැන්වීමේ අඩංගු කරුණු ඇතුළත් කරන්න.',
        'கடிதம் அல்லது அறிவிப்பு உள்ளடக்கத்தை உள்ளிடவும்.',
        'Please enter the body content of the letter or notice.'
      );
    }
    return null;
  };

  const handleSaveCurrentDocument = async () => {
    if (!isSubjectOfficer) return;
    const err = validateDraft();
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setBusySaving(true);
    try {
      const record = buildCurrentDraftRecord();
      await onSaveDocument(record);
      if (record.supersedes_doc_id) {
        const oldDoc = (dataset.issued_documents || []).find((d) => d.id === record.supersedes_doc_id);
        if (oldDoc && !oldDoc.superseded_by_doc_id) {
          await onSaveDocument({ ...oldDoc, superseded_by_doc_id: record.id });
        }
      }
      setEditingDocId(record.id);
      setSaveFeedback(
        record.signature_status === 'pending_ds_sign'
          ? pickLang(
              lang,
              `ලේඛනය සුරැකි අතර Digital අත්සන සඳහා (${formatSignatoryRoleLabel(record.signature_target_role)}) වෙත යොමු කරන ලදී.`,
              `ஆவணம் சேமிக்கப்பட்டு டிஜிட்டல் கையொப்பத்திற்கு அனுப்பப்பட்டது.`,
              `Document saved and forwarded for digital signature.`
            )
          : pickLang(
              lang,
              `ලේඛනය සාර්ථකව සුරැකිණි (${record.id}). අවශ්‍ය නම් පසුවද මෙම ස්ථානයේම සංශෝධනය කළ හැක.`,
              `ஆவணம் சேமிக்கப்பட்டது (${record.id}).`,
              `Document saved (${record.id}). You can continue editing it anytime.`
            )
      );
    } finally {
      setBusySaving(false);
    }
  };

  const handleApplyDigitalSignature = async (doc: IssuedDocumentRecord) => {
    if (!isDsOrAds || !onSignDocument) return;
    setBusySigning(true);
    try {
      const resDoc = await onSignDocument(doc, signNote.trim());
      if (resDoc && previewDoc?.id === doc.id) {
        setPreviewDoc(resDoc);
      } else if (previewDoc?.id === doc.id) {
        setPreviewDoc({
          ...doc,
          signature_status: 'digitally_signed',
          signed_by: currentUser?.full_name || 'Signatory Officer',
          signed_role: currentUser?.role || '',
          signed_at: new Date().toISOString(),
          digital_signature_note: signNote.trim(),
        });
      }
      setSignNote('');
    } finally {
      setBusySigning(false);
    }
  };

  const handlePrintPdfDocument = async (targetDoc?: IssuedDocumentRecord) => {
    if (!isSubjectOfficer) return;
    const doc = targetDoc || buildCurrentDraftRecord();
    if (!targetDoc) {
      const err = validateDraft();
      if (err) {
        setFormError(err);
        return;
      }
      setFormError(null);
    }
    const assets = await getLetterheadAssetsAsBase64(officeSettings);
    const inferredLang: DocOutputLanguage = targetDoc
      ? targetDoc.body_content.includes('================ [ 2.')
        ? 'trilingual'
        : lang
      : docLang;
    const html = buildPrintableHtmlDocument(doc, assets, {
      forWord: false,
      docLang: inferredLang,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    if (printBlobUrlRef.current) {
      URL.revokeObjectURL(printBlobUrlRef.current);
    }
    printBlobUrlRef.current = url;
    const iframe = printIframeRef.current;
    if (iframe) {
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          // ignore browser print cancellation
        }
      };
      iframe.src = url;
    }
  };

  const handleDownloadWordDocument = async (targetDoc?: IssuedDocumentRecord) => {
    if (!isSubjectOfficer) return;
    const doc = targetDoc || buildCurrentDraftRecord();
    if (!targetDoc) {
      const err = validateDraft();
      if (err) {
        setFormError(err);
        return;
      }
      setFormError(null);
    }
    const assets = await getLetterheadAssetsAsBase64(officeSettings);
    const inferredLang: DocOutputLanguage = targetDoc
      ? targetDoc.body_content.includes('================ [ 2.')
        ? 'trilingual'
        : lang
      : docLang;
    const wordHtml = buildPrintableHtmlDocument(doc, assets, {
      forWord: true,
      docLang: inferredLang,
    });
    const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
    const safePrefix = (doc.my_no || doc.project_code || doc.id).replace(/[^a-zA-Z0-9_-]+/g, '_');
    const kindLabel = doc.doc_kind === 'notice' ? `Notice_${doc.notice_section_code || ''}` : 'Letter';
    downloadBlob(blob, `${officeSettings.ds_division_code || 'DS'}_DS_${kindLabel}_${safePrefix}_${doc.letter_date || 'doc'}.doc`);
  };

  const previewPages = useMemo(() => {
    const trimmedCopies = copiesNote.trim();
    const copiesLines = trimmedCopies ? Math.min(8, trimmedCopies.split('\n').length + 1) : 0;
    return splitLetterBodyIntoPages(
      bodyContent,
      docKind === 'letter',
      Boolean(recipientName.trim() || recipientAddress.trim()),
      Boolean(subject.trim()),
      copiesLines
    );
  }, [bodyContent, docKind, recipientName, recipientAddress, subject, copiesNote]);

  const pendingSignatureCount = useMemo(
    () => (dataset.issued_documents || []).filter((d) => d.signature_status === 'pending_ds_sign').length,
    [dataset.issued_documents]
  );

  // Saved / Issued Documents filtering for Sub-tab 2 ("ලිපි හා දැන්වීම් බැලීම")
  const filteredIssuedDocs = useMemo(() => {
    const docs = dataset.issued_documents || [];
    const q = viewSearch.trim().toLowerCase();
    const selProjObj = viewProjectId ? dataset.Land_projects.find((p) => p.id === viewProjectId) : undefined;
    const selParcelObj = viewParcelId ? dataset.land_parcel.find((pcl) => pcl.id === viewParcelId) : undefined;

    return docs.filter((doc) => {
      if (viewKindFilter === 'pending_sign') {
        if (doc.signature_status !== 'pending_ds_sign') return false;
      } else if (viewKindFilter === 'revisions') {
        if (doc.revision_status !== 'cancelled' && doc.revision_status !== 'amended') return false;
      } else if (viewKindFilter !== 'all' && doc.doc_kind !== viewKindFilter) {
        return false;
      }
      if (viewProjectId) {
        const matchesProj =
          doc.project_id === viewProjectId ||
          (selProjObj?.project_code && doc.project_code === selProjObj.project_code);
        if (!matchesProj) return false;
      }
      if (viewParcelId) {
        const matchesParcel =
          doc.parcel_id === viewParcelId ||
          (selParcelObj?.parcel_id && doc.parcel_id === selParcelObj.parcel_id) ||
          (selParcelObj?.parcel_number && doc.parcel_number === selParcelObj.parcel_number);
        if (!matchesParcel) return false;
      }
      if (!q) return true;

      const linkedProject = dataset.Land_projects.find(
        (p) => p.id === doc.project_id || (doc.project_code && p.project_code === doc.project_code)
      );
      const linkedParcel = dataset.land_parcel.find(
        (pcl) =>
          pcl.id === doc.parcel_id ||
          pcl.parcel_id === doc.parcel_id ||
          (doc.parcel_number && pcl.parcel_number === doc.parcel_number)
      );
      const linkedPerson = doc.person_id
        ? dataset.Land_person.find((per) => per.id === doc.person_id || per.personal_id === doc.person_id)
        : undefined;
      const parcelOwners = linkedParcel
        ? dataset.Land_person.filter(
            (per) =>
              per.parcel_id === linkedParcel.id ||
              per.parcel_id === linkedParcel.parcel_id ||
              per.parcel_id === linkedParcel.parcel_number
          )
        : [];

      return (
        (doc.project_name || '').toLowerCase().includes(q) ||
        (linkedProject?.project_name || '').toLowerCase().includes(q) ||
        (doc.project_code || '').toLowerCase().includes(q) ||
        (doc.parcel_id || '').toLowerCase().includes(q) ||
        (doc.parcel_number || '').toLowerCase().includes(q) ||
        (linkedParcel?.parcel_id || '').toLowerCase().includes(q) ||
        (linkedParcel?.parcel_number || '').toLowerCase().includes(q) ||
        (doc.preliminary_plan_no || '').toLowerCase().includes(q) ||
        (linkedParcel?.preliminary_plan_no || '').toLowerCase().includes(q) ||
        (linkedParcel?.surveyPlan || '').toLowerCase().includes(q) ||
        (doc.person_name || '').toLowerCase().includes(q) ||
        (doc.recipient_name || '').toLowerCase().includes(q) ||
        (linkedPerson?.person_name || '').toLowerCase().includes(q) ||
        (doc.person_nic || '').toLowerCase().includes(q) ||
        (linkedPerson?.nic_number || '').toLowerCase().includes(q) ||
        parcelOwners.some(
          (o) => (o.person_name || '').toLowerCase().includes(q) || (o.nic_number || '').toLowerCase().includes(q)
        ) ||
        (doc.my_no || '').toLowerCase().includes(q) ||
        (doc.subject || '').toLowerCase().includes(q) ||
        (doc.id || '').toLowerCase().includes(q)
      );
    });
  }, [dataset.issued_documents, dataset.Land_projects, dataset.land_parcel, dataset.Land_person, viewSearch, viewKindFilter, viewProjectId, viewParcelId]);

  const allProjectGazetteItems = useMemo(() => {
    const items: Array<{ project: LandProject; gazette: ProjectGazetteFile }> = [];
    for (const pr of dataset.Land_projects) {
      for (const gf of pr.gazette_files || []) {
        items.push({ project: pr, gazette: gf });
      }
    }
    return items;
  }, [dataset.Land_projects]);

  const filteredGazetteItems = useMemo(() => {
    const parcelObj = gazetteFilterParcelId ? dataset.land_parcel.find((p) => p.id === gazetteFilterParcelId) : undefined;
    const q = gazetteSearch.trim().toLowerCase();
    return allProjectGazetteItems.filter(({ project, gazette }) => {
      if (gazetteFilterProjectId && project.id !== gazetteFilterProjectId) return false;
      if (parcelObj) {
        const sameProj =
          project.id === parcelObj.project_id ||
          (parcelObj.project_code && project.project_code === parcelObj.project_code);
        if (!sameProj) return false;
      }
      if (gazetteFilterType !== 'all' && (gazette.gazette_type || 'other') !== gazetteFilterType) return false;
      if (!q) return true;
      return (
        project.project_code.toLowerCase().includes(q) ||
        project.project_name.toLowerCase().includes(q) ||
        gazette.name.toLowerCase().includes(q) ||
        (gazette.gazette_no || '').toLowerCase().includes(q) ||
        (gazette.amendment_note || '').toLowerCase().includes(q)
      );
    });
  }, [allProjectGazetteItems, dataset.land_parcel, gazetteFilterProjectId, gazetteFilterParcelId, gazetteFilterType, gazetteSearch]);

  const printGazetteDirect = (project: LandProject, gf: ProjectGazetteFile) => {
    if (onPreviewGazette) {
      onPreviewGazette(gf, project);
      return;
    }
    const src = gf.previewDataUrl || gf.url;
    if (!src) return;
    const iframe = printIframeRef.current;
    if (!iframe) return;
    const html = `<!doctype html><html><head><meta charset="utf-8" /><title>${escapeHtml(gf.name)}</title><style>@page{size:A4 portrait;margin:10mm;}body{font-family:'Noto Sans Sinhala',sans-serif;margin:0;padding:12px;}h3{margin:0 0 6px 0;font-size:13px;}p{margin:0 0 10px 0;font-size:11px;color:#475569;}img{max-width:100%;height:auto;}</style></head><body><h3>${escapeHtml(project.project_code)} · ${escapeHtml(project.project_name)}</h3><p>${escapeHtml(gf.name)} ${gf.gazette_no ? `| ගැසට් අංකය: ${escapeHtml(gf.gazette_no)}` : ''}</p>${src.startsWith('data:image/') ? `<img src="${src}" />` : `<embed src="${src}" width="100%" height="960px" />`}</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    if (printBlobUrlRef.current) URL.revokeObjectURL(printBlobUrlRef.current);
    printBlobUrlRef.current = url;
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // ignore
      }
    };
    iframe.src = url;
  };

  const handleGazetteTabUpload = async (e: React.ChangeEvent<HTMLInputElement>, replaceTarget?: { project: LandProject; gazette: ProjectGazetteFile }) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const proj = replaceTarget?.project || dataset.Land_projects.find((p) => p.id === uploadGazProjId) || dataset.Land_projects[0];
    if (!proj) return;
    setBusyGazUpload(true);
    try {
      const meta = replaceTarget
        ? {
            gazette_type: amendGazType,
            gazette_no: amendGazNo.trim(),
            gazette_date: amendGazDate,
            is_amended: true,
            amendment_note: amendGazNote.trim() || 'සංශෝධිත ගැසට්පත උඩුගත කළා',
          }
        : {
            gazette_type: uploadGazType,
            gazette_no: uploadGazNo.trim(),
            gazette_date: uploadGazDate,
            is_amended: false,
          };
      let uploaded: ProjectGazetteFile | null = null;
      if (onUploadProjectGazette) {
        uploaded = await onUploadProjectGazette(proj, file, meta);
      }
      if (!uploaded) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        uploaded = {
          id: replaceTarget ? replaceTarget.gazette.id : `GAZ-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          name: file.name,
          mimeType: file.type || 'application/pdf',
          url: '',
          previewDataUrl: dataUrl,
          uploadedAt: new Date().toISOString().slice(0, 10),
          uploadedBy: currentUser?.full_name || 'Subject Officer',
          ...meta,
          ...(replaceTarget ? { amended_at: new Date().toISOString().slice(0, 10), amended_by: currentUser?.full_name || '' } : {}),
        };
      } else {
        uploaded = {
          ...uploaded,
          ...meta,
          ...(replaceTarget ? { amended_at: new Date().toISOString().slice(0, 10), amended_by: currentUser?.full_name || '' } : {}),
        };
      }
      const nextList = replaceTarget
        ? (proj.gazette_files || []).map((x) => (x.id === replaceTarget.gazette.id ? uploaded! : x))
        : [...(proj.gazette_files || []), uploaded];
      if (onUpdateProjectGazettes) {
        await onUpdateProjectGazettes(proj, nextList);
      }
      if (replaceTarget) setAmendGazTarget(null);
      else setUploadGazNo('');
    } finally {
      setBusyGazUpload(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Hidden A4 Portrait Print Iframe (avoids window.open) */}
      <iframe
        ref={printIframeRef}
        title="A4 Portrait Print Frame"
        className="pointer-events-none fixed -left-[9999px] top-0 h-0 w-0 border-0 opacity-0"
      />

      {/* Top Navigation Switcher between Print/Compose, View All, and Gazettes */}
      <div className="no-print royal-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h2 className="text-base font-bold text-violet-950 dark:text-white">
            {pickLang(
              lang,
              'දැන්වීම්, ගැසට්, නිවේදන හා ලිපි මුද්‍රණය හා බැලීම',
              'அறிவிப்புகள், வர்த்தமானிகள் & கடிதங்கள் அச்சிடல் & பார்வை',
              'Notices, Gazettes, Notifications & Official Letters'
            )}
          </h2>
          <p className="text-xs text-violet-700/80 dark:text-violet-300">
            {isSubjectOfficer
              ? pickLang(
                  lang,
                  'විෂය භාර නිලධාරි (Subject Officer) සඳහා ලිපි / දැන්වීම් සකස් කිරීම, 10(1) සංශෝධන, ගැසට් වර්ග 7 හා ප්‍රාදේශීය ලේකම් Digital අත්සනට යොමු කිරීම.',
                  'பாட அலுவலர் கடிதங்கள் / அறிவிப்புகள் / வர்த்தமானிகளை நிர்வகிக்கவும்.',
                  'Subject Officer workspace for official letters, 10(1) revisions, 7 statutory gazettes, and digital signature routing.'
                )
              : isDsOrAds
                ? pickLang(
                    lang,
                    'නිකුත් කළ සියලු ලිපි, දැන්වීම් හා ගැසට් පත්‍ර පරීක්ෂා කර Digital අත්සන යොදන්න. (මුද්‍රණය Subject Officer සඳහා පමණි)',
                    'அனைத்து கடிதங்களையும் வர்த்தமானிகளையும் பார்வையிட்டு டிஜிட்டல் கையொப்பமிடவும்.',
                    'View all issued letters, notices & gazettes and apply Digital Signature where requested.'
                  )
                : pickLang(
                    lang,
                    'සියලු නිකුත් කළ ලිපි, දැන්වීම් හා ගැසට් පත්‍ර කියවීමට/බැලීමට පමණි.',
                    'அனைத்து கடிதங்கள், அறிவிப்புகள் மற்றும் வர்த்தமானிகளைப் பார்வையிட மட்டும்.',
                    'Read-only archive of all issued letters, notices, and project gazettes.'
                  )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-violet-200/80 bg-violet-100/70 p-1 dark:border-violet-800 dark:bg-violet-950/70">
          {isSubjectOfficer ? (
            <button
              type="button"
              onClick={() => setSubTab('compose')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-all ${
                subTab === 'compose'
                  ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                  : 'text-violet-900 hover:bg-white/60 dark:text-violet-200 dark:hover:bg-violet-900/50'
              }`}
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              {pickLang(lang, 'ලිපි හා නිවේදන මුද්‍රණය', 'கடிதங்கள் & அறிவிப்புகள் அச்சு', 'Compose / Print')}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:bg-violet-900/60 dark:text-violet-200">
              <Lock className="h-3 w-3" />
              {pickLang(lang, 'මුද්‍රණය: Subject Officer පමණි', 'அச்சு: Subject Officer மட்டும்', 'Print: Subject Officer Only')}
            </span>
          )}
          <button
            type="button"
            onClick={() => setSubTab('view')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-all ${
              subTab === 'view'
                ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                : 'text-violet-900 hover:bg-white/60 dark:text-violet-200 dark:hover:bg-violet-900/50'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {pickLang(lang, 'ලිපි හා නිවේදන බැලීම', 'கடிதங்கள் & அறிவிப்புகள் பார்வை', 'Letters & Notices')} (
            {(dataset.issued_documents || []).length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('gazettes')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-all ${
              subTab === 'gazettes'
                ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-sm'
                : 'text-violet-900 hover:bg-white/60 dark:text-violet-200 dark:hover:bg-violet-900/50'
            }`}
          >
            <Newspaper className="h-3.5 w-3.5" />
            {pickLang(lang, 'ගැසට් පත්‍ර (වර්ග 7)', 'வர்த்தமானிகள் (7 வகை)', 'Gazettes (7 Types)')} ({allProjectGazetteItems.length})
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: COMPOSE & PRINT LETTERS OR STATUTORY NOTICES              */}
      {/* ===================================================================== */}
      {subTab === 'compose' && isSubjectOfficer && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Left Composer Column */}
          <div className="royal-glass space-y-4 rounded-2xl p-5 xl:col-span-5">
            {/* Mode Switch: Letter vs Statutory Notice */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 pb-3 dark:border-violet-800">
              <div className="flex items-center gap-1 rounded-xl border border-violet-200 bg-violet-50 p-1 dark:border-violet-700 dark:bg-violet-950/70">
                <button
                  type="button"
                  onClick={() => setDocKind('letter')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                    docKind === 'letter'
                      ? 'bg-violet-700 text-white shadow-xs dark:bg-amber-500 dark:text-violet-950'
                      : 'text-violet-800 dark:text-violet-200'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  {pickLang(lang, 'නිල ලිපිය (Letterhead)', 'அதிகாரபூர்வ கடிதம்', 'Official Letter')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDocKind('notice');
                    if (selectedParcel && !bodyContent.trim()) {
                      handleApplyNoticeTemplate(mapStageToNoticeSection(selectedParcel.current_status));
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                    docKind === 'notice'
                      ? 'bg-violet-700 text-white shadow-xs dark:bg-amber-500 dark:text-violet-950'
                      : 'text-violet-800 dark:text-violet-200'
                  }`}
                >
                  <ScrollText className="h-3.5 w-3.5" />
                  {pickLang(lang, 'වගන්ති අනුව දැන්වීම', 'சட்டப்பிரிவு அறிவிப்பு', 'Statutory Notice')}
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetComposer}
                className="inline-flex items-center gap-1 rounded-lg border border-violet-300 px-2.5 py-1 text-[11px] font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
              >
                <RotateCcw className="h-3 w-3" />
                {pickLang(lang, 'නව ලේඛනයක්', 'புதியது', 'New Draft')}
              </button>
            </div>

            {editingDocId && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200">
                <span>
                  {pickLang(lang, 'සංශෝධනය කරමින් පවතී:', 'திருத்தப்படுகிறது:', 'Editing Saved Document:')}{' '}
                  <strong className="font-mono">{editingDocId}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleResetComposer}
                  className="font-bold underline"
                >
                  {pickLang(lang, 'සංශෝධනය අවලංගු කරන්න', 'ரத்து', 'Cancel Edit')}
                </button>
              </div>
            )}

            {/* Distinct Selectors for Project, Land Parcel, and Person */}
            <div className="space-y-2.5 rounded-xl border border-violet-200/80 bg-white/70 p-3.5 dark:border-violet-800 dark:bg-violet-950/50">
              <p className="text-[11px] font-bold uppercase tracking-wide text-violet-800 dark:text-amber-300">
                {pickLang(
                  lang,
                  'ව්‍යාපෘතිය / බිම් කොටස / පුද්ගලයා තේරීම (වෙන වෙනම)',
                  'திட்டம் / காணித் துண்டு / நபர் தெரிவு',
                  'Link to Project, Land Parcel & Person'
                )}
              </p>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                  {pickLang(lang, '1. ව්‍යාපෘතිය (Project)', '1. திட்டம் (Project)', '1. Project')}
                </label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => handleSelectProject(e.target.value)}
                  className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                >
                  <option value="">— {pickLang(lang, 'ව්‍යාපෘතියක් තෝරන්න (විකල්ප)', 'திட்டத்தைத் தேர்ந்தெடுக்கவும்', 'Select Project (Optional)')} —</option>
                  {dataset.Land_projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.project_code} · {p.project_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                  {pickLang(lang, '2. බිම් කොටස (Land Parcel)', '2. காணித் துண்டு (Parcel)', '2. Land Parcel')}
                </label>
                <select
                  value={selectedParcelId}
                  onChange={(e) => handleSelectParcel(e.target.value)}
                  className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                >
                  <option value="">— {pickLang(lang, 'බිම් කොටසක් තෝරන්න (විකල්ප)', 'காணியைத் தேர்ந்தெடுக்கவும்', 'Select Land Parcel (Optional)')} —</option>
                  {projectParcels.map((pcl) => (
                    <option key={pcl.id} value={pcl.id}>
                      {pcl.parcel_number || pcl.id} · ලොට් {pcl.lotNo || '—'} · පිඹුරු {pcl.preliminary_plan_no || pcl.surveyPlan || '—'} ({pcl.GnDivision})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                  {pickLang(lang, '3. පුද්ගලයා / හිමිකරු (Person)', '3. நபர் / உரிமையாளர் (Person)', '3. Person / Claimant')}
                </label>
                <select
                  value={selectedPersonId}
                  onChange={(e) => handleSelectPerson(e.target.value)}
                  className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                >
                  <option value="">— {pickLang(lang, 'පුද්ගලයෙකු තෝරන්න (විකල්ප)', 'நபரைத் தேர்ந்தெடுக்கவும்', 'Select Person (Optional)')} —</option>
                  {parcelOwners.map((per) => (
                    <option key={per.id} value={per.id}>
                      {per.person_name} · NIC {per.nic_number || '—'} ({per.personal_id || per.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Document Output Language Switcher (Trilingual Support: Si / Ta / En / All 3) */}
            <div className="rounded-xl border border-violet-200/80 bg-violet-50/75 p-3 dark:border-violet-700/60 dark:bg-violet-950/50">
              <p className="mb-1.5 text-[11px] font-bold text-violet-950 dark:text-amber-200">
                {pickLang(
                  lang,
                  'ලේඛන භාෂාව තෝරන්න (භාෂා ත්‍රිත්වයෙන්ම සකසන්න)',
                  'ஆவண மொழியைத் தேர்ந்தெடுக்கவும் (மும்மொழிகளிலும்)',
                  'Document Output Language (Sinhala / Tamil / English / Trilingual)'
                )}
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {(
                  [
                    { code: 'si', label: 'සිංහල' },
                    { code: 'ta', label: 'தமிழ்' },
                    { code: 'en', label: 'English' },
                    { code: 'trilingual', label: 'භාෂා 3 ම (All 3)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setDocLang(item.code);
                      if (docKind === 'notice') {
                        handleApplyNoticeTemplate(noticeSectionCode, item.code);
                      } else if (letterTemplateCode !== 'custom') {
                        handleApplyLetterTemplate(letterTemplateCode, item.code);
                      }
                    }}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition-all ${
                      docLang === item.code
                        ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                        : 'border border-violet-200 bg-white text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-900/60 dark:text-violet-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Official Letter Template Selector (State Registration / Sec 44 Transfer) */}
            {docKind === 'letter' && (
              <div className="space-y-2 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3.5 dark:border-indigo-500/30 dark:bg-indigo-950/35">
                <label className="block text-xs font-bold text-indigo-950 dark:text-indigo-200">
                  {pickLang(lang, 'නිල ලිපි ආකෘතියක් තෝරන්න (Letter Template)', 'அதிகாரபூர்வ கடித வடிவம்', 'Official Letter Format Template')}
                </label>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={letterTemplateCode}
                    onChange={(e) => handleApplyLetterTemplate(e.target.value as OfficialLetterTemplateCode)}
                    className="flex-1 rounded-xl border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-indigo-700 dark:bg-violet-950 dark:text-white"
                  >
                    <option value="custom">සාමාන්‍ය නිල ලිපිය (Custom Letter)</option>
                    <option value="survey_requisition">මැනීමට කරනු ලබන ඉල්ලීම (Survey Requisition 01–13)</option>
                    <option value="order_38a_request">38(අ) ආඥාව ඉල්ලීමේ ලිපිය — අමාත්‍යාංශයට (01–09)</option>
                    <option value="court_deposit_d25">ඩී-25 | 33 වගන්තිය දිසා අධිකරණයේ වන්දි තැන්පත් අයදුම</option>
                    <option value="state_registration">රජයේ අයිතිය ලියාපදිංචිය සඳහා යවන ලිපිය + පළමුවන උපලේඛනය</option>
                    <option value="sec44_transfer">44 වගන්තිය යටතේ සංස්ථා / මණ්ඩල / දෙපාර්තමේන්තු ඉඩම් පැවරීමේ සහතිකය</option>
                  </select>
                  {letterTemplateCode !== 'custom' && (
                    <button
                      type="button"
                      onClick={() => handleApplyLetterTemplate(letterTemplateCode)}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {pickLang(lang, 'ආකෘතිය පුරවන්න', 'வடிவத்தை நிரப்பு', 'Fill Format')}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Statutory Notice / Sub-Section Notification / Gazette Picker & Auto-Generate */}
            {docKind === 'notice' && (
              <div className="space-y-2.5 rounded-xl border border-amber-300/80 bg-amber-50/70 p-3.5 dark:border-amber-500/30 dark:bg-amber-950/30">
                <label className="block text-xs font-bold text-amber-950 dark:text-amber-200">
                  {pickLang(
                    lang,
                    'දැන්වීම්, උප වගන්ති නිවේදන හා ගැසට් පත්‍ර වර්ගය තෝරන්න',
                    'அறிவிப்புகள், உப பிரிவு அறிவித்தல்கள் & வர்த்தமானி வகை',
                    'Select Statutory Notice, Sub-Section Notification or Gazette Format'
                  )}
                </label>
                <select
                  value={noticeSectionCode}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setNoticeSectionCode(nextCode);
                    handleApplyNoticeTemplate(nextCode);
                  }}
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-amber-600/50 dark:bg-violet-950 dark:text-white"
                >
                  <optgroup label={pickLang(lang, '1. ප්‍රධාන වගන්ති දැන්වීම් (Notices)', '1. முதன்மைப் பிரிவு அறிவிப்புகள்', '1. Main Statutory Section Notices')}>
                    {STATUTORY_NOTICE_SECTIONS.filter((s) => s.category === 'main_notice').map((sec) => (
                      <option key={sec.code} value={sec.code}>
                        {getNoticeOptionLabel(sec, docLang === 'trilingual' ? lang : docLang)}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={pickLang(lang, '2. උප වගන්ති අනුව නිවේදන (Notifications by Sub-Section)', '2. உப பிரிவு அறிவித்தல்கள்', '2. Sub-Section Notifications (උප වගන්ති)')}>
                    {STATUTORY_NOTICE_SECTIONS.filter((s) => s.category === 'sub_section').map((sec) => (
                      <option key={sec.code} value={sec.code}>
                        {getNoticeOptionLabel(sec, docLang === 'trilingual' ? lang : docLang)}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={pickLang(lang, '3. ගැසට් පත්‍ර නිකුත් කිරීම (Gazettes)', '3. வர்த்தமானி வெளியீடு', '3. Statutory Gazettes')}>
                    {STATUTORY_NOTICE_SECTIONS.filter((s) => s.category === 'gazette').map((sec) => (
                      <option key={sec.code} value={sec.code}>
                        {getNoticeOptionLabel(sec, docLang === 'trilingual' ? lang : docLang)}
                      </option>
                    ))}
                  </optgroup>
                </select>

                {noticeSectionCode === 'SUB_BI13' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-amber-950 dark:text-amber-200">
                      {pickLang(
                        lang,
                        'අදාළ බි-13 උප වගන්තිය / උප තත්ත්වය තෝරන්න:',
                        'படிவம் பி-13 துணைப்பிரிவு நிலையைத் தேர்ந்தெடுக்கவும்:',
                        'Select Form බි-13 Sub-Section Action:'
                      )}
                    </label>
                    <select
                      value={selectedBi13SubId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setSelectedBi13SubId(id);
                        const found = allBi13SubCatalog.find((s) => s.id === id);
                        handleApplyNoticeTemplate('SUB_BI13', docLang, found?.subStatusSi || '');
                      }}
                      className="w-full rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-amber-600/50 dark:bg-violet-950 dark:text-white"
                    >
                      {allBi13SubCatalog.map((item) => (
                        <option key={item.id} value={item.id}>
                          [පොදු {item.poduStatus}] {item.subStatusSi}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyNoticeTemplate()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 text-xs font-bold text-violet-950 shadow-xs hover:opacity-95"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {pickLang(
                      lang,
                      'තෝරාගත් ආකෘතිය ස්වයංක්‍රීයව සකසන්න',
                      'தேர்ந்தெடுத்த வடிவத்தை உருவாக்கு',
                      'Auto-Generate Selected Format'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNoticeSectionCode('SUB_10_1A');
                      handleApplyNoticeTemplate('SUB_10_1A');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400 bg-violet-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-violet-800"
                    title={pickLang(
                      lang,
                      'ව්‍යාපෘතිය, බිම් කොටස, හිමිකම්කරුවන්, ගැසට්, වන්දි සහ පොලී සියලු තොරතුරු ඇසුරෙන් 10(1) හිමිකම් තීරණය සකසන්න',
                      'அனைத்து தகவல்களின் அடிப்படையில் 10(1) உரிமைத் தீர்மானத்தை உருவாக்கு',
                      'Auto-generate editable Section 10(1) Title Decision from all parcel, claimant & valuation data'
                    )}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {pickLang(
                      lang,
                      'සියලු තොරතුරු අනුව හිමිකම් තීරණය (10(1)) සකසන්න',
                      'அனைத்து தரவின்படி உரிமைத் தீர்மானம் (10(1)) உருவாக்கு',
                      'Auto-Generate Editable 10(1) Title Decision'
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Header Metadata Fields: මගේ අංකය (mandatory), ඔබේ අංකය (Letter only), දිනය */}
            <div className={`grid grid-cols-1 gap-2.5 ${docKind === 'letter' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-violet-950 dark:text-amber-200">
                  මගේ අංකය (My No / ගොනු අංකය) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={myNo}
                  onChange={(e) => setMyNo(e.target.value)}
                  placeholder="මැ/ඉ/අත්පත්/..."
                  className="w-full rounded-xl border border-violet-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
              {docKind === 'letter' && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                    ඔබේ අංකය (ඇත්නම්)
                  </label>
                  <input
                    type="text"
                    value={yourNo}
                    onChange={(e) => setYourNo(e.target.value)}
                    placeholder="විකල්පයි"
                    className="w-full rounded-xl border border-violet-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                  දිනය (Date)
                </label>
                <input
                  type="date"
                  value={letterDate}
                  onChange={(e) => setLetterDate(e.target.value)}
                  className="w-full rounded-xl border border-violet-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
            </div>

            {docKind === 'notice' && (
              <div className="rounded-xl border border-sky-200 bg-sky-50/80 px-3 py-2 text-[11px] text-sky-950 dark:border-sky-700/50 dark:bg-sky-950/40 dark:text-sky-200">
                {pickLang(
                  lang,
                  'වගන්ති දැන්වීම්, උප වගන්ති නිවේදන හා ගැසට් පත්‍ර ලෙටර් හෙඩ් රහිතව අදාළ නිල ආකෘතියෙන් පමණක් මුද්‍රණය වේ. පහත කොටුවේ සියලු විස්තර අවශ්‍ය පරිදි සංශෝධනය (Edit) කළ හැක.',
                  'சட்டப்பிரிவு அறிவிப்புகள் மற்றும் வர்த்தமானிகள் கடிதத் தலைப்பின்றி உரிய அதிகாரபூர்வ வடிவத்தில் மட்டுமே அச்சிடப்படும்.',
                  'Statutory notices, sub-section notifications & gazettes print strictly in their official form without letterhead. All text below is directly editable.'
                )}
              </div>
            )}

            {/* Recipient Name & Address & Subject (Official Letterhead Mode Only) */}
            {docKind === 'letter' && (
              <div className="space-y-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                    ලිපිය ලබන්නාගේ නම (Recipient Name)
                  </label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="උදා: කේ. සුනිල් පෙරේරා / ඉඩම් අමාත්‍යාංශයේ ලේකම්"
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                    ලිපිනය (Recipient Address)
                  </label>
                  <textarea
                    rows={2}
                    value={recipientAddress}
                    onChange={(e) => setRecipientAddress(e.target.value)}
                    placeholder="අංකය, වීදිය, ග්‍රාමය / කොට්ඨාසය..."
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                    විෂය / සිරස්තලය (Subject)
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="ලිපියේ ප්‍රධාන සිරස්තලය..."
                    className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                  />
                </div>
              </div>
            )}

            {/* Body Content + Page Break & Detail Helpers */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-violet-950 dark:text-amber-200">
                  {docKind === 'notice'
                    ? pickLang(
                        lang,
                        'වගන්ති ආකෘතිය / දැන්වීමේ අන්තර්ගතය (සම්පූර්ණයෙන් Edit කළ හැක)',
                        'அறிவிப்பு வடிவ உள்ளடக்கம் (திருத்தக்கூடியது)',
                        'Statutory Form Content (Fully Editable)'
                      )
                    : pickLang(
                        lang,
                        'ලිපියේ අඩංගු වියයුතු කරුණු (Body Content)',
                        'கடித உள்ளடக்கம்',
                        'Letter Body Content (Editable)'
                      )}
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(selectedProject || selectedParcel || selectedPerson) && (
                    <button
                      type="button"
                      onClick={handleInsertParcelDetailsSnippet}
                      className="rounded-lg border border-violet-300 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-900 dark:text-amber-200"
                    >
                      + තෝරාගත් විස්තර එක් කරන්න
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBodyContent((prev) => `${prev.trimEnd()}\n[[PAGE_BREAK]]\n`)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-950 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200"
                    title="ඊළඟ පිටුවකට යන්න"
                  >
                    <Scissors className="h-3 w-3" />
                    + පිටු බෙදුම (Page Break)
                  </button>
                </div>
              </div>
              <textarea
                rows={docKind === 'notice' ? 13 : 9}
                value={bodyContent}
                onChange={(e) => setBodyContent(e.target.value)}
                placeholder={
                  docKind === 'notice'
                    ? 'ඉහතින් වගන්තිය තෝරා නිල ආකෘතිය ස්වයංක්‍රීයව ගෙන්වා අවශ්‍ය පරිදි සංශෝධනය (Edit) කරන්න...'
                    : 'මෙහි ලිපියේ අන්තර්ගතය ටයිප් කරන්න... මුල් පිටුවේ ඉඩ මදි වූ විට ඉතිරි කොටස ස්වයංක්‍රීයව ලෙටර් හෙඩ් නොමැති හිස් පිටුවකට යොමු කෙරේ.'
                }
                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                අත්සන් කරන නිලධාරියා / තනතුර (Signatory — භාෂාව අනුව ස්වයංක්‍රීයව පරිවර්තනය වේ)
              </label>
              <textarea
                rows={2}
                value={signatoryTitle}
                onChange={(e) => setSignatoryTitle(e.target.value)}
                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                <label className="text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                  පිටපත් / වෙනත් විශේෂ සටහන් (අත්සනට යටින් — විකල්පයි)
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCopiesNote((prev) =>
                        prev.trim() ? `${prev.trimEnd()}\nපිටපත් :-\n01. ` : 'පිටපත් :-\n01. '
                      )
                    }
                    className="rounded-md border border-violet-300 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-900 dark:text-amber-200"
                  >
                    + පිටපත් (CC)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCopiesNote((prev) =>
                        prev.trim() ? `${prev.trimEnd()}\nවිශේෂ සටහන :- ` : 'විශේෂ සටහන :- '
                      )
                    }
                    className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-950 hover:bg-amber-100 dark:border-amber-600/40 dark:bg-amber-950/50 dark:text-amber-200"
                  >
                    + විශේෂ සටහන
                  </button>
                </div>
              </div>
              <textarea
                rows={3}
                value={copiesNote}
                onChange={(e) => setCopiesNote(e.target.value)}
                placeholder={'උදා:\nපිටපත් :-\n01. දිස්ත්‍රික් ලේකම්, මාතර - දැනගැනීම පිණිස\n02. ගොනු පිටපත'}
                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
            </div>

            <div className="rounded-xl border border-emerald-300/80 bg-emerald-50/75 p-3 dark:border-emerald-700/50 dark:bg-emerald-950/30">
              <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-emerald-950 dark:text-emerald-200">
                <Send className="h-3.5 w-3.5" />
                {pickLang(
                  lang,
                  'ප්‍රාදේශීය ලේකම් / සහකාර ප්‍රා.ලේ. Digital අත්සනට යොමු කිරීම (අවශ්‍ය නම්)',
                  'DS / Asst. DS டிஜிட்டல் கையொப்பத்திற்கு அனுப்புதல் (விரும்பினால்)',
                  'Forward to DS / Asst. DS for Digital Signature (Optional)'
                )}
              </label>
              <select
                value={signatureTargetRole}
                onChange={(e) =>
                  setSignatureTargetRole(
                    e.target.value as
                      | 'none'
                      | 'either_ds_ads'
                      | 'divisional_secretary'
                      | 'assistant_divisional_secretary'
                  )
                }
                className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="none">
                  {pickLang(lang, 'යොමු නොකරන්න (මුද්‍රණයට පමණි)', 'அனுப்ப வேண்டாம்', 'Do Not Forward (Subject Officer Only)')}
                </option>
                <option value="either_ds_ads">
                  {pickLang(lang, 'ප්‍රාදේශීය ලේකම් හෝ සහකාර ප්‍රා.ලේ. Digital අත්සනට යොමු කරන්න', 'DS அல்லது Asst. DS கையொப்பத்திற்கு அனுப்புக', 'Forward to Divisional Secretary or Asst. DS')}
                </option>
                <option value="divisional_secretary">
                  {pickLang(lang, 'ප්‍රාදේශීය ලේකම් (DS) Digital අත්සනට පමණක් යොමු කරන්න', 'பிரதேச செயலாளர் (DS) கையொப்பத்திற்கு மட்டும்', 'Forward to Divisional Secretary Only')}
                </option>
                <option value="assistant_divisional_secretary">
                  {pickLang(lang, 'සහකාර ප්‍රාදේශීය ලේකම් (Asst. DS) Digital අත්සනට පමණක් යොමු කරන්න', 'உதவிப் பிரதேச செயலாளர் (Asst. DS) கையொப்பத்திற்கு மட்டும்', 'Forward to Assistant Divisional Secretary Only')}
                </option>
              </select>
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200">
                {formError}
              </div>
            )}
            {saveFeedback && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{saveFeedback}</span>
              </div>
            )}

            {/* Action Buttons: Save/Update, Download Word (.doc), Print PDF */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={busySaving}
                onClick={() => void handleSaveCurrentDocument()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-purple-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {editingDocId
                  ? pickLang(lang, 'සංශෝධනය සුරකින්න', 'மாற்றங்களைச் சேமி', 'Save Changes')
                  : pickLang(lang, 'පද්ධතියට සුරකින්න', 'ஆவணத்தை சேமி', 'Save Document')}
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadWordDocument()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
              >
                <Download className="h-3.5 w-3.5" />
                {pickLang(lang, 'Word (.doc) බාගන්න', 'Word (.doc) பதிவிறக்கு', 'Download Word (.doc)')}
              </button>

              <button
                type="button"
                onClick={() => void handlePrintPdfDocument()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-bold text-violet-950 shadow-sm hover:opacity-95"
              >
                <Printer className="h-3.5 w-3.5" />
                {pickLang(lang, 'PDF / මුද්‍රණය', 'PDF / அச்சிடு', 'Print / Save PDF')}
              </button>
            </div>
          </div>

          {/* Right Live Multi-Page A4 Preview Column */}
          <div className="space-y-4 xl:col-span-7">
            <div className="royal-glass flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
              <div className="font-bold text-violet-950 dark:text-amber-200">
                {docKind === 'letter'
                  ? pickLang(
                      lang,
                      `සජීවී A4 පෙරදසුන (නිල ලිපිය) — මුළු පිටු: ${previewPages.length} (පිටුව 1 ලෙටර් හෙඩ් සහිත · ඉතිරි පිටු හිස් A4)`,
                      `நேரடி A4 முன்னோட்டம் — மொத்த பக்கங்கள்: ${previewPages.length}`,
                      `Live A4 Preview (Official Letter) — ${previewPages.length} Page(s) (Page 1 Letterhead · Continuation Blank A4)`
                    )
                  : pickLang(
                      lang,
                      `සජීවී A4 පෙරදසුන (ලෙටර් හෙඩ් රහිත නිල ආකෘතිය) — මුළු පිටු: ${previewPages.length}`,
                      `நேரடி A4 முன்னோட்டம் (அறிவிப்பு வடிவம்) — ${previewPages.length} பக்கம்`,
                      `Live A4 Preview (Statutory Form — No Letterhead) — ${previewPages.length} Page(s)`
                    )}
              </div>
              <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
                {docKind === 'notice'
                  ? getNoticeOptionLabel(
                      STATUTORY_NOTICE_SECTIONS.find((s) => s.code === noticeSectionCode) ||
                        STATUTORY_NOTICE_SECTIONS[0],
                      docLang === 'trilingual' ? lang : docLang
                    )
                  : pickLang(lang, 'නිල ලිපි ශීර්ෂ ආකෘතිය', 'அலுவலக கடிதத் தலைப்பு', 'Official Letterhead')}
              </span>
            </div>

            <div className="max-h-[78vh] space-y-6 overflow-y-auto rounded-2xl border border-violet-200/70 bg-slate-200/70 p-4 dark:border-violet-800 dark:bg-slate-900/80">
              {previewPages.map((pageText, pageIdx) => {
                const isFirst = pageIdx === 0;
                const isLast = pageIdx === previewPages.length - 1;
                const isLetter = docKind === 'letter';
                const previewRecipientName = isLetter ? resolveLetterTextByLang(recipientName, docLang) : '';
                const previewRecipientAddr = isLetter ? resolveLetterTextByLang(recipientAddress, docLang) : '';
                const previewSubject = isLetter ? resolveLetterTextByLang(subject, docLang) : '';
                const previewSignatory =
                  docLang === 'trilingual'
                    ? getTranslatedSignatoryBlock(signatoryTitle, officeSettings, 'si')
                    : getTranslatedSignatoryBlock(signatoryTitle, officeSettings, docLang);
                const showLetterSignatory =
                  isLetter && isLast && !hasEmbeddedSignature(bodyContent) && docLang !== 'trilingual';

                return (
                  <div key={pageIdx} className="space-y-1.5">
                    <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      <span>
                        {isLetter
                          ? isFirst
                            ? `පිටුව 1 (${officeSettings.office_name_si} · නිල ලෙටර් හෙඩ් සහිත)`
                            : `පිටුව ${pageIdx + 1} (ලෙටර් හෙඩ් රහිත හිස් පිටුව)`
                          : `පිටුව ${pageIdx + 1} / ${previewPages.length} (ලෙටර් හෙඩ් රහිත නිල ආකෘතිය)`}
                      </span>
                      <span>A4 Portrait (210mm × 297mm)</span>
                    </div>

                    <div
                      className={`mx-auto flex flex-col bg-white text-slate-900 shadow-lg ${
                        isLetter && isFirst ? 'justify-between' : 'justify-start'
                      }`}
                      style={{
                        width: '100%',
                        maxWidth: '720px',
                        minHeight: '940px',
                        padding: isLetter ? '28px 36px' : '38px 42px',
                      }}
                    >
                      <div>
                        {isLetter && isFirst ? (
                          <>
                            {officeSettings.letterhead_mode === 'custom_text_emblem' ? (
                              <div className="flex items-center gap-3 border-b-2 border-black pb-2">
                                <img
                                  src="/assets/aistudio/images_7190501d.png"
                                  alt="State Emblem"
                                  className="h-14 w-auto shrink-0 object-contain"
                                />
                                <div className="flex-1 text-center leading-tight">
                                  <p className="text-sm font-bold text-slate-900">{officeSettings.office_name_si}</p>
                                  {officeSettings.office_name_ta && (
                                    <p className="text-[11px] font-semibold text-slate-800">{officeSettings.office_name_ta}</p>
                                  )}
                                  <p className="text-xs font-bold text-slate-900">{officeSettings.office_name_en}</p>
                                  <p className="mt-0.5 text-[9.5px] text-slate-600">
                                    {[
                                      officeSettings.phone ? `Tel: ${officeSettings.phone}` : '',
                                      officeSettings.fax ? `Fax: ${officeSettings.fax}` : '',
                                      officeSettings.email ? `Email: ${officeSettings.email}` : '',
                                      officeSettings.website ? `Web: ${officeSettings.website}` : '',
                                    ]
                                      .filter(Boolean)
                                      .join('  |  ')}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <img
                                src={
                                  officeSettings.letterhead_mode === 'custom_image' && officeSettings.letterhead_top_data_url
                                    ? officeSettings.letterhead_top_data_url
                                    : '/assets/letterhead_top.png'
                                }
                                alt={officeSettings.office_name_en}
                                className="block w-full"
                              />
                            )}
                            <div className="mt-1 flex items-center gap-3 border-b-2 border-black pb-1.5 pt-1">
                              {officeSettings.letterhead_mode === 'default_matara' && (
                                <img
                                  src="/assets/letterhead_dsmfg.png"
                                  alt="DSMFG"
                                  className="w-11 shrink-0"
                                />
                              )}
                              <div className="grid flex-1 grid-cols-3 gap-2 text-[10px] leading-snug text-slate-900">
                                <div>
                                  <div>
                                    මගේ අංකය : <strong className="font-mono">{myNo || '—'}</strong>
                                  </div>
                                  <div className="text-slate-600">எனது இல. / My No</div>
                                </div>
                                <div>
                                  <div>
                                    ඔබේ අංකය : <strong className="font-mono">{yourNo || '—'}</strong>
                                  </div>
                                  <div className="text-slate-600">உமது இல. / Your No</div>
                                </div>
                                <div>
                                  <div>
                                    දිනය / திகதி : <strong className="font-mono">{letterDate || '—'}</strong>
                                  </div>
                                  <div className="text-slate-600">Date</div>
                                </div>
                              </div>
                            </div>

                            {(previewRecipientName || previewRecipientAddr) && (
                              <div className="mt-4 text-xs leading-relaxed text-slate-900">
                                {previewRecipientName && <p className="font-bold">{previewRecipientName},</p>}
                                {previewRecipientAddr && (
                                  <p className="whitespace-pre-line">{previewRecipientAddr}</p>
                                )}
                              </div>
                            )}

                            {previewSubject && (
                              <p className="mt-3 text-xs font-bold underline decoration-slate-800 underline-offset-4">
                                {previewSubject}
                              </p>
                            )}
                          </>
                        ) : isLetter ? (
                          <div className="mb-4 flex items-center justify-between border-b border-dashed border-slate-200 pb-2 text-[10px] text-slate-500">
                            <span>{myNo ? `මගේ අංකය: ${myNo}` : ''}</span>
                            <span>පිටුව {pageIdx + 1} / {previewPages.length} (හිස් පිටුව)</span>
                          </div>
                        ) : null}

                        <div className={`${isLetter ? 'mt-3' : 'mt-0'} whitespace-pre-wrap text-xs leading-relaxed text-slate-900`}>
                          {pageText ||
                            (isFirst
                              ? isLetter
                                ? 'ලිපියේ අන්තර්ගතය මෙහි දිස්වේ...'
                                : 'ඉහතින් වගන්තිය තෝරා නිල ආකෘතිය ස්වයංක්‍රීයව සකසන්න...'
                              : '')}
                        </div>

                        {showLetterSignatory ? (
                          <div className="mt-8 w-64 text-xs text-slate-900">
                            <p className="mb-6">
                              {docLang === 'ta'
                                ? 'தங்கள் உண்மையுள்ள,'
                                : docLang === 'en'
                                  ? 'Yours faithfully,'
                                  : 'මෙයට විශ්වාසී,'}
                            </p>
                            <div className="whitespace-pre-line border-t border-dotted border-slate-500 pt-1.5 font-bold">
                              {previewSignatory}
                            </div>
                          </div>
                        ) : isLetter && !isLast ? (
                          <p className="mt-4 text-right text-[10px] italic text-slate-500">
                            {docLang === 'ta'
                              ? '(அடுத்த பக்கத்தில் தொடர்கிறது...)'
                              : docLang === 'en'
                                ? '(Continued on next blank page...)'
                                : '(ඉතිරිය ඊළඟ හිස් පිටුවේ...)'}
                          </p>
                        ) : null}

                        {isLast && copiesNote.trim() && (
                          <div className="mt-5 whitespace-pre-line text-[11.5px] leading-relaxed text-slate-900">
                            {docLang === 'ta' || docLang === 'en'
                              ? translateDynamicField(copiesNote, docLang)
                              : copiesNote.trim()}
                          </div>
                        )}
                      </div>

                      {isLetter && isFirst && (
                        <div className="mt-6 pt-2">
                          {officeSettings.letterhead_mode === 'custom_text_emblem' ? (
                            <div className="border-t border-slate-300 pt-2 text-center text-[9.5px] text-slate-600">
                              <p>{officeSettings.office_address || officeSettings.office_name_si}</p>
                              <p>
                                {[
                                  officeSettings.phone ? `Tel: ${officeSettings.phone}` : '',
                                  officeSettings.fax ? `Fax: ${officeSettings.fax}` : '',
                                  officeSettings.email ? `Email: ${officeSettings.email}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                          ) : officeSettings.letterhead_mode === 'custom_image' ? (
                            officeSettings.letterhead_footer_data_url ? (
                              <img
                                src={officeSettings.letterhead_footer_data_url}
                                alt="Office Footer"
                                className="block w-full"
                              />
                            ) : null
                          ) : (
                            <img
                              src="/assets/letterhead_footer.png"
                              alt="Divisional Secretariat Contact Footer"
                              className="block w-full"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: VIEW, SEARCH, RE-EDIT, PRINT & DOWNLOAD ALL ISSUED DOCS   */}
      {/* ===================================================================== */}
      {subTab === 'view' && (
        <div className="royal-glass space-y-4 rounded-2xl p-5">
          <div className="space-y-3 border-b border-violet-200/70 pb-3 dark:border-violet-800">
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-4">
              <div className="relative md:col-span-2">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-violet-400" />
                <input
                  type="text"
                  value={viewSearch}
                  onChange={(e) => setViewSearch(e.target.value)}
                  placeholder={pickLang(
                    lang,
                    'මගේ අංකය, විෂය, හිමිකරු, NIC, පිඹුරු අංකය මගින් සොයන්න...',
                    'எனது இல., பொருள், நபர், NIC மூலம் தேடுக...',
                    'Search ref no, subject, person, NIC, plan no...'
                  )}
                  className="w-full rounded-xl border border-violet-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
              <select
                value={viewProjectId}
                onChange={(e) => {
                  setViewProjectId(e.target.value);
                  setViewParcelId('');
                }}
                className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="">{pickLang(lang, 'සියලු ව්‍යාපෘති (Project අනුව)', 'அனைத்து திட்டங்களும்', 'Filter by Project (All)')}</option>
                {dataset.Land_projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_code} · {p.project_name}
                  </option>
                ))}
              </select>
              <select
                value={viewParcelId}
                onChange={(e) => setViewParcelId(e.target.value)}
                className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="">{pickLang(lang, 'සියලු බිම් කොටස් (Lot අනුව)', 'அனைத்து காணிகளும்', 'Filter by Land Parcel (All)')}</option>
                {dataset.land_parcel
                  .filter((pcl) => !viewProjectId || pcl.project_id === viewProjectId)
                  .map((pcl) => (
                    <option key={pcl.id} value={pcl.id}>
                      {pcl.parcel_number || pcl.id} {pcl.land_name ? `(${pcl.land_name})` : ''}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'letter', 'notice', 'revisions', 'pending_sign'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setViewKindFilter(kind)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    viewKindFilter === kind
                      ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white'
                      : 'border border-violet-200 bg-white/80 text-violet-900 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-200'
                  }`}
                >
                  {kind === 'all'
                    ? pickLang(lang, 'සියල්ල', 'அனைத்தும்', 'All')
                    : kind === 'letter'
                      ? pickLang(lang, 'ලිපි පමණක්', 'கடிதங்கள்', 'Letters')
                      : kind === 'notice'
                        ? pickLang(lang, 'නිවේදන පමණක්', 'அறிவிப்புகள்', 'Notices')
                        : kind === 'revisions'
                          ? pickLang(lang, 'අවලංගු හා සංශෝධිත', 'ரத்து & திருத்தப்பட்டவை', 'Cancelled & Amended')
                          : pickLang(
                              lang,
                              `Digital අත්සනට (${pendingSignatureCount})`,
                              `டிஜிட்டல் கையொப்பம் (${pendingSignatureCount})`,
                              `Pending Digital Sign (${pendingSignatureCount})`
                            )}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-violet-200/70 bg-violet-100/50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-amber-200">
                  <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'වර්ගය / වගන්තිය / තත්ත්වය', 'வகை / பிரிவு', 'Kind / Section / Status')}</th>
                  <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'මගේ අංකය හා දිනය', 'எனது இல. & திகதி', 'My No & Date')}</th>
                  <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'ව්‍යාපෘතිය', 'திட்டம்', 'Project')}</th>
                  <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'බිම් කොටස / පිඹුරු අංකය', 'காணி / வரைபட இல.', 'Parcel & Plan No')}</th>
                  <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'පුද්ගලයා / NIC', 'நபர் / NIC', 'Person / NIC')}</th>
                  <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'විෂය', 'பொருள்', 'Subject')}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்கள்', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                {filteredIssuedDocs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-violet-500">
                      {pickLang(
                        lang,
                        'සෙවුමට ගැළපෙන ලිපි හෝ දැන්වීම් හමු නොවීය.',
                        'பொருந்தும் ஆவணங்கள் இல்லை.',
                        'No issued letters or notices match the search criteria.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredIssuedDocs.map((doc) => {
                    const targetRole = doc.signature_target_role || '';
                    const isCancelled = doc.revision_status === 'cancelled';
                    const isAmended = doc.revision_status === 'amended';
                    const canCurrentDsSign =
                      !isCancelled &&
                      isDsOrAds &&
                      Boolean(onSignDocument) &&
                      doc.signature_status !== 'digitally_signed' &&
                      (targetRole === '' ||
                        targetRole === 'either_ds_ads' ||
                        targetRole === currentUser?.role);
                    return (
                      <tr
                        key={doc.id}
                        className={
                          isCancelled
                            ? 'bg-rose-50/45 opacity-80 dark:bg-rose-950/20'
                            : 'hover:bg-violet-50/50 dark:hover:bg-violet-900/25'
                        }
                      >
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                doc.doc_kind === 'notice'
                                  ? 'bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-200'
                                  : 'bg-violet-100 text-violet-900 dark:bg-violet-800 dark:text-violet-100'
                              }`}
                            >
                              {doc.doc_kind === 'notice'
                                ? doc.notice_section_label || doc.notice_section_code || 'දැන්වීම'
                                : 'නිල ලිපිය'}
                            </span>
                            {isCancelled && (
                              <span className="rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                අවලංගු කළ (Cancelled)
                              </span>
                            )}
                            {isAmended && (
                              <span className="rounded-md bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                සංශෝධිත #{doc.revision_no || 2}
                              </span>
                            )}
                          </div>
                          {doc.cancellation_reason && (
                            <p className="mt-0.5 text-[10px] text-rose-700 dark:text-rose-300">
                              හේතුව: {doc.cancellation_reason}
                            </p>
                          )}
                          <div className="mt-1">
                            {doc.signature_status === 'digitally_signed' ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
                                <ShieldCheck className="h-3 w-3" />
                                Digital අත්සන තබා ඇත · {doc.signed_by}
                              </span>
                            ) : doc.signature_status === 'pending_ds_sign' ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                                <PenTool className="h-3 w-3" />
                                {formatSignatoryRoleLabel(doc.signature_target_role)} අත්සනට යොමු කර ඇත
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500 dark:text-violet-400">
                                Digital අත්සනට යොමු නොකළ
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          <p className={`font-bold text-violet-950 dark:text-amber-200 ${isCancelled ? 'line-through' : ''}`}>{doc.my_no}</p>
                          <p className="text-[11px] text-violet-600 dark:text-violet-300">{doc.letter_date}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-violet-950 dark:text-white">{doc.project_name || '—'}</p>
                          {doc.project_code && <p className="font-mono text-[10px] text-violet-600 dark:text-violet-300">{doc.project_code}</p>}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          <p className="font-semibold text-violet-950 dark:text-white">{doc.parcel_number || doc.parcel_id || '—'}</p>
                          {doc.preliminary_plan_no && (
                            <p className="text-[10px] text-emerald-700 dark:text-emerald-300">{doc.preliminary_plan_no}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-violet-950 dark:text-white">
                            {doc.person_name || doc.recipient_name || '—'}
                          </p>
                          {doc.person_nic && (
                            <p className="font-mono text-[10px] text-amber-700 dark:text-amber-300">NIC: {doc.person_nic}</p>
                          )}
                        </td>
                        <td className="max-w-[220px] px-3 py-2.5">
                          <p className={`line-clamp-2 font-medium text-violet-900 dark:text-violet-100 ${isCancelled ? 'line-through' : ''}`}>
                            {doc.subject || '—'}
                          </p>
                          <p className="text-[10px] text-violet-500 dark:text-violet-400">
                            {doc.created_by}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="rounded-lg border border-violet-300 p-1.5 text-violet-800 hover:bg-violet-100 dark:border-violet-700 dark:text-violet-200"
                              title={pickLang(lang, 'පෙරදසුන / බලන්න', 'பார்க்க', 'Preview / Inspect')}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {canCurrentDsSign && (
                              <button
                                type="button"
                                disabled={busySigning}
                                onClick={() => setPreviewDoc(doc)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                title={pickLang(lang, 'Digital අත්සන යොදන්න', 'டிஜிட்டல் கையொப்பம்', 'Digitally Sign')}
                              >
                                <PenTool className="h-3 w-3" />
                                {pickLang(lang, 'Digital අත්සන', 'கையொப்பம்', 'Sign')}
                              </button>
                            )}
                            {isSubjectOfficer && (
                              <>
                                {!isCancelled && doc.doc_kind === 'notice' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCancellingDocTarget(doc);
                                      setCancelReasonInput('');
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-200"
                                    title={pickLang(lang, 'නිවේදනය අවලංගු කර සංශෝධිත නිවේදනයක් නිකුත් කරන්න', 'ரத்து செய்து திருத்து', 'Cancel & Re-issue Amended Notice')}
                                  >
                                    <XCircle className="h-3 w-3" />
                                    {pickLang(lang, 'අවලංගු කර සංශෝධන', 'ரத்து & திருத்தம்', 'Cancel & Amend')}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => loadDocIntoComposer(doc)}
                                  className="rounded-lg border border-amber-300 p-1.5 text-amber-800 hover:bg-amber-50 dark:border-amber-600/40 dark:text-amber-300"
                                  title={pickLang(lang, 'සංශෝධනය', 'திருத்து', 'Edit Document')}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDownloadWordDocument(doc)}
                                  className="rounded-lg border border-sky-300 p-1.5 text-sky-800 hover:bg-sky-50 dark:border-sky-600/40 dark:text-sky-300"
                                  title="Word (.doc)"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handlePrintPdfDocument(doc)}
                                  className="rounded-lg border border-emerald-300 p-1.5 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-600/40 dark:text-emerald-300"
                                  title="PDF Print"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                </button>
                                {onDeleteDocument && (
                                  <button
                                    type="button"
                                    onClick={() => void onDeleteDocument(doc.id)}
                                    className="rounded-lg border border-rose-300 p-1.5 text-rose-700 hover:bg-rose-50 dark:border-rose-600/40 dark:text-rose-400"
                                    title={pickLang(lang, 'මකන්න', 'நீக்கு', 'Delete')}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: 7 GAZETTE TYPES ARCHIVE, UPLOAD, AMEND & PRINT             */}
      {/* ===================================================================== */}
      {subTab === 'gazettes' && (
        <div className="space-y-4">
          {isSubjectOfficer && (
            <div className="royal-glass rounded-2xl p-4">
              <p className="mb-2.5 text-xs font-bold text-violet-950 dark:text-amber-200">
                {pickLang(
                  lang,
                  'ව්‍යාපෘතියට ගැසට් පත්‍ර වර්ග 7 උඩුගත කරන්න (Upload Gazette by Project & Category)',
                  '7 வகையான வர்த்தமானி பதிவேற்றம்',
                  'Upload Gazette by Project & Category'
                )}
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                <select
                  value={uploadGazProjId}
                  onChange={(e) => setUploadGazProjId(e.target.value)}
                  className="sm:col-span-2 rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                >
                  {dataset.Land_projects.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.project_code} · {pr.project_name}
                    </option>
                  ))}
                </select>
                <select
                  value={uploadGazType}
                  onChange={(e) => setUploadGazType(e.target.value as GazetteCategoryCode)}
                  className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                >
                  {GAZETTE_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {pickLang(lang, opt.si, opt.ta, opt.en)}
                    </option>
                  ))}
                </select>
                <input
                  value={uploadGazNo}
                  onChange={(e) => setUploadGazNo(e.target.value)}
                  placeholder={pickLang(lang, 'ගැසට් අංකය', 'வர்த்தமானி எண்', 'Gazette No')}
                  className="rounded-xl border border-violet-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{busyGazUpload ? 'Uploading...' : pickLang(lang, 'ගැසට් Upload', 'பதிவேற்று', 'Upload Gazette')}</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    disabled={busyGazUpload}
                    onChange={(e) => void handleGazetteTabUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="royal-glass space-y-4 rounded-2xl p-5">
            <div className="grid grid-cols-1 gap-2.5 border-b border-violet-200/70 pb-3 md:grid-cols-4 dark:border-violet-800">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-violet-400" />
                <input
                  type="text"
                  value={gazetteSearch}
                  onChange={(e) => setGazetteSearch(e.target.value)}
                  placeholder={pickLang(lang, 'ගැසට් අංකය / ගොනු නම...', 'தேடுக...', 'Search gazette no / filename...')}
                  className="w-full rounded-xl border border-violet-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
                />
              </div>
              <select
                value={gazetteFilterProjectId}
                onChange={(e) => {
                  setGazetteFilterProjectId(e.target.value);
                  setGazetteFilterParcelId('');
                }}
                className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="">{pickLang(lang, 'සියලු ව්‍යාපෘති (Project අනුව)', 'அனைத்து திட்டங்களும்', 'All Projects')}</option>
                {dataset.Land_projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_code} · {p.project_name}
                  </option>
                ))}
              </select>
              <select
                value={gazetteFilterParcelId}
                onChange={(e) => setGazetteFilterParcelId(e.target.value)}
                className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="">{pickLang(lang, 'බිම් කොටස අනුව (All Lots)', 'காணித் துண்டு மூலம்', 'Filter by Land Parcel')}</option>
                {dataset.land_parcel.map((pcl) => (
                  <option key={pcl.id} value={pcl.id}>
                    {pcl.parcel_number || pcl.id} {pcl.land_name ? `(${pcl.land_name})` : ''}
                  </option>
                ))}
              </select>
              <select
                value={gazetteFilterType}
                onChange={(e) => setGazetteFilterType(e.target.value)}
                className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                <option value="all">{pickLang(lang, 'ගැසට් වර්ග 7 ම (All Types)', 'அனைத்து வகைகளும்', 'All 7 Gazette Types')}</option>
                {GAZETTE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {pickLang(lang, opt.si, opt.ta, opt.en)}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-violet-200/70 bg-violet-100/50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-amber-200">
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'ගැසට් වර්ගය', 'வர்த்தமானி வகை', 'Gazette Category')}</th>
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'ව්‍යාපෘතිය', 'திட்டம்', 'Project')}</th>
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'ගැසට් අංකය / දිනය', 'எண் & திகதி', 'Gazette No / Date')}</th>
                    <th className="px-3 py-2.5 font-semibold">{pickLang(lang, 'ගොනුව / සංශෝධන', 'கோப்பு', 'File / Amendments')}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{pickLang(lang, 'ක්‍රියා', 'செயல்கள்', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-100 dark:divide-violet-800/60">
                  {filteredGazetteItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-violet-500">
                        {pickLang(lang, 'උඩුගත කළ ගැසට් පත්‍ර හමු නොවීය.', 'வர்த்தமானிகள் இல்லை.', 'No uploaded gazettes match your filter.')}
                      </td>
                    </tr>
                  ) : (
                    filteredGazetteItems.map(({ project, gazette }) => {
                      const catMeta = GAZETTE_CATEGORY_OPTIONS.find((c) => c.code === gazette.gazette_type);
                      return (
                        <tr key={`${project.id}-${gazette.id}`} className="hover:bg-violet-50/50 dark:hover:bg-violet-900/25">
                          <td className="px-3 py-2.5">
                            <span className="inline-block rounded-md bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-900 dark:bg-violet-800 dark:text-amber-200">
                              {catMeta ? pickLang(lang, catMeta.si, catMeta.ta, catMeta.en) : pickLang(lang, 'වෙනත් / සාමාන්‍ය ගැසට්', 'பொது', 'General Gazette')}
                            </span>
                            {gazette.is_amended && (
                              <span className="ml-1 inline-block rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                සංශෝධිත
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-violet-950 dark:text-white">{project.project_name}</p>
                            <p className="font-mono text-[10px] text-violet-600 dark:text-violet-300">{project.project_code}</p>
                          </td>
                          <td className="px-3 py-2.5 font-mono">
                            <p className="font-bold text-violet-950 dark:text-amber-200">{gazette.gazette_no || project.gazette_number || '—'}</p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">{gazette.gazette_date || gazette.uploadedAt?.slice(0, 10) || '—'}</p>
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-violet-950 dark:text-white">{gazette.name}</p>
                            {gazette.amendment_note && (
                              <p className="text-[10px] text-amber-700 dark:text-amber-300">සංශෝධන: {gazette.amendment_note}</p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => printGazetteDirect(project, gazette)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                <Printer className="h-3 w-3" />
                                {pickLang(lang, 'බලන්න / මුද්‍රණය', 'பார் / அச்சு', 'View / Print')}
                              </button>
                              {isSubjectOfficer && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAmendGazTarget({ project, gazette });
                                      setAmendGazType((gazette.gazette_type || '38a_proviso') as GazetteCategoryCode);
                                      setAmendGazNo(gazette.gazette_no || '');
                                      setAmendGazDate(gazette.gazette_date || new Date().toISOString().slice(0, 10));
                                      setAmendGazNote(gazette.amendment_note || '');
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    {pickLang(lang, 'සංශෝධනය', 'திருத்து', 'Amend')}
                                  </button>
                                  {onUpdateProjectGazettes && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void onUpdateProjectGazettes(
                                          project,
                                          (project.gazette_files || []).filter((x) => x.id !== gazette.id)
                                        )
                                      }
                                      className="rounded-lg border border-rose-300 p-1.5 text-rose-700 hover:bg-rose-50 dark:text-rose-400"
                                      title="Delete Gazette"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Amend Gazette Modal */}
      {amendGazTarget && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-violet-950/75 p-4 backdrop-blur-sm">
          <div className="royal-glass w-full max-w-lg space-y-3 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-violet-200 pb-2 dark:border-violet-800">
              <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                {pickLang(lang, 'ගැසට් පත්‍රය සංශෝධනය කිරීම', 'வர்த்தமானி திருத்தம்', 'Amend Gazette Details')}
              </h3>
              <button type="button" onClick={() => setAmendGazTarget(null)} className="rounded-lg p-1 text-violet-700 dark:text-violet-200">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              {amendGazTarget.project.project_code} · {amendGazTarget.gazette.name}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={amendGazType}
                onChange={(e) => setAmendGazType(e.target.value as GazetteCategoryCode)}
                className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              >
                {GAZETTE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {pickLang(lang, opt.si, opt.ta, opt.en)}
                  </option>
                ))}
              </select>
              <input
                value={amendGazNo}
                onChange={(e) => setAmendGazNo(e.target.value)}
                placeholder="ගැසට් අංකය"
                className="rounded-xl border border-violet-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
              />
            </div>
            <input
              value={amendGazNote}
              onChange={(e) => setAmendGazNote(e.target.value)}
              placeholder="සංශෝධනයට හේතුව / සටහන..."
              className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-violet-700 px-3 py-2 text-xs font-bold text-white hover:bg-violet-800">
                <Upload className="h-3.5 w-3.5" />
                <span>{pickLang(lang, 'නව PDF/රූප ගොනුවක් මගින් ප්‍රතිස්ථාපනය කරන්න', 'கோப்பை மாற்று', 'Replace File')}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => void handleGazetteTabUpload(e, amendGazTarget)}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={async () => {
                  if (!onUpdateProjectGazettes) return;
                  const nextList = (amendGazTarget.project.gazette_files || []).map((x) =>
                    x.id === amendGazTarget.gazette.id
                      ? {
                          ...x,
                          gazette_type: amendGazType,
                          gazette_no: amendGazNo.trim(),
                          gazette_date: amendGazDate,
                          is_amended: true,
                          amendment_note: amendGazNote.trim() || 'සංශෝධනය කරන ලදී',
                          amended_at: new Date().toISOString().slice(0, 10),
                          amended_by: currentUser?.full_name || '',
                        }
                      : x
                  );
                  await onUpdateProjectGazettes(amendGazTarget.project, nextList);
                  setAmendGazTarget(null);
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-violet-950 hover:bg-amber-600"
              >
                {pickLang(lang, 'සංශෝධන සුරකින්න', 'சேமி', 'Save Amendment')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel & Re-issue 10(1) Notice Modal */}
      {cancellingDocTarget && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-violet-950/75 p-4 backdrop-blur-sm">
          <div className="royal-glass w-full max-w-md space-y-3 rounded-2xl p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-rose-800 dark:text-rose-200">
              {pickLang(
                lang,
                'නිවේදනය අවලංගු කර සංශෝධිත නිවේදනයක් නිකුත් කිරීම',
                'அறிவிப்பை ரத்து செய்து திருத்தப்பட்டதை வெளியிடுக',
                'Cancel Notice & Issue Amended Replacement'
              )}
            </h3>
            <p className="text-xs text-violet-800 dark:text-violet-200">
              <strong>{cancellingDocTarget.my_no}</strong> · {cancellingDocTarget.subject}
            </p>
            <textarea
              rows={3}
              value={cancelReasonInput}
              onChange={(e) => setCancelReasonInput(e.target.value)}
              placeholder={pickLang(lang, 'අවලංගු කිරීමට / සංශෝධනයට හේතුව සඳහන් කරන්න...', 'காரணம்...', 'Enter reason for cancellation / amendment...')}
              className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-rose-700 dark:bg-violet-950 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancellingDocTarget(null)}
                className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:text-violet-200"
              >
                {pickLang(lang, 'අවලංගු කරන්න', 'ரத்து', 'Back')}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancelAndAmendNotice()}
                className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                {pickLang(lang, 'අවලංගු කර නව සංශෝධිත නිවේදනය අරඹන්න', 'ரத்து செய்து புதியதைத் திற', 'Cancel & Compose Amended Notice')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal from View Tab */}
      {previewDoc && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-violet-950/75 p-4 backdrop-blur-sm"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="royal-glass flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 pb-3 dark:border-amber-400/20">
              <div>
                <h3 className="text-sm font-bold text-violet-950 dark:text-white">
                  {previewDoc.my_no} · {previewDoc.subject || previewDoc.notice_section_label}
                </h3>
                <p className="text-[11px] text-violet-700 dark:text-violet-300">
                  {previewDoc.project_name} {previewDoc.parcel_number ? `· ${previewDoc.parcel_number}` : ''}{' '}
                  {previewDoc.preliminary_plan_no ? `· ${previewDoc.preliminary_plan_no}` : ''}{' '}
                  {previewDoc.person_name ? `· ${previewDoc.person_name}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isSubjectOfficer && (
                  <>
                    {previewDoc.revision_status !== 'cancelled' && previewDoc.doc_kind === 'notice' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancellingDocTarget(previewDoc);
                          setCancelReasonInput('');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-400 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        {pickLang(lang, 'අවලංගු කර සංශෝධන', 'ரத்து & திருத்தம்', 'Cancel & Amend')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const target = previewDoc;
                        setPreviewDoc(null);
                        loadDocIntoComposer(target);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950 dark:bg-amber-500/20 dark:text-amber-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {pickLang(lang, 'සංශෝධනය කරන්න', 'திருத்து', 'Edit in Composer')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadWordDocument(previewDoc)}
                      className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Word (.doc)
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePrintPdfDocument(previewDoc)}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-violet-950"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print PDF
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:text-violet-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {isDsOrAds &&
              onSignDocument &&
              previewDoc.signature_status !== 'digitally_signed' &&
              (!previewDoc.signature_target_role ||
                previewDoc.signature_target_role === 'either_ds_ads' ||
                previewDoc.signature_target_role === currentUser?.role) && (
                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-400/70 bg-emerald-50/90 p-3 text-xs dark:border-emerald-700 dark:bg-emerald-950/60">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                  <input
                    type="text"
                    value={signNote}
                    onChange={(e) => setSignNote(e.target.value)}
                    placeholder={pickLang(
                      lang,
                      'Digital අත්සන් සටහන (විකල්පයි)...',
                      'டிஜிட்டல் கையொப்பக் குறிப்பு (விருப்பம்)...',
                      'Optional digital signature remark...'
                    )}
                    className="min-w-[200px] flex-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-emerald-700 dark:bg-violet-950 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busySigning}
                    onClick={() => void handleApplyDigitalSignature(previewDoc)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    {pickLang(
                      lang,
                      'Digital අත්සන යොදන්න (Digitally Sign)',
                      'டிஜிட்டல் கையொப்பமிடுக',
                      'Apply Digital Signature'
                    )}
                  </button>
                </div>
              )}

            <div className="flex-1 space-y-4 overflow-y-auto rounded-xl bg-slate-200/80 p-4 dark:bg-slate-900">
              {splitLetterBodyIntoPages(
                previewDoc.body_content,
                previewDoc.doc_kind === 'letter',
                Boolean(previewDoc.recipient_name || previewDoc.recipient_address),
                Boolean(previewDoc.subject),
                previewDoc.copies_note?.trim() ? Math.min(8, previewDoc.copies_note.trim().split('\n').length + 1) : 0
              ).map((pgText, idx, arr) => {
                const isFirst = idx === 0;
                const isLast = idx === arr.length - 1;
                const isPreviewLetter = previewDoc.doc_kind === 'letter';
                const showPreviewSignatory =
                  isPreviewLetter && isLast && !hasEmbeddedSignature(previewDoc.body_content);

                return (
                  <div
                    key={idx}
                    className={`mx-auto flex flex-col bg-white text-slate-900 shadow ${
                      isPreviewLetter && isFirst ? 'justify-between p-7' : 'justify-start p-9'
                    }`}
                    style={{ maxWidth: '680px', minHeight: '880px' }}
                  >
                    <div>
                      {isPreviewLetter && isFirst && (
                        <>
                          {officeSettings.letterhead_mode === 'custom_text_emblem' ? (
                            <div className="flex items-center gap-3 border-b-2 border-black pb-2">
                              <img
                                src="/assets/aistudio/images_7190501d.png"
                                alt="State Emblem"
                                className="h-14 w-auto shrink-0 object-contain"
                              />
                              <div className="flex-1 text-center leading-tight">
                                <p className="text-sm font-bold text-slate-900">{officeSettings.office_name_si}</p>
                                {officeSettings.office_name_ta && (
                                  <p className="text-[11px] font-semibold text-slate-800">{officeSettings.office_name_ta}</p>
                                )}
                                <p className="text-xs font-bold text-slate-900">{officeSettings.office_name_en}</p>
                              </div>
                            </div>
                          ) : (
                            <img
                              src={
                                officeSettings.letterhead_mode === 'custom_image' && officeSettings.letterhead_top_data_url
                                  ? officeSettings.letterhead_top_data_url
                                  : '/assets/letterhead_top.png'
                              }
                              alt="Letterhead"
                              className="block w-full"
                            />
                          )}
                          <div className="mt-1 flex items-center gap-3 border-b-2 border-black pb-1.5 pt-1">
                            {officeSettings.letterhead_mode === 'default_matara' && (
                              <img src="/assets/letterhead_dsmfg.png" alt="DSMFG" className="w-11 shrink-0" />
                            )}
                            <div className="grid flex-1 grid-cols-3 gap-2 text-[10px]">
                              <div>මගේ අංකය : <strong>{previewDoc.my_no || '—'}</strong></div>
                              <div>ඔබේ අංකය : <strong>{previewDoc.your_no || '—'}</strong></div>
                              <div>දිනය : <strong>{previewDoc.letter_date || '—'}</strong></div>
                            </div>
                          </div>
                          {(previewDoc.recipient_name || previewDoc.recipient_address) && (
                            <div className="mt-4 text-xs">
                              {previewDoc.recipient_name && <p className="font-bold">{previewDoc.recipient_name},</p>}
                              {previewDoc.recipient_address && (
                                <p className="whitespace-pre-line">{previewDoc.recipient_address}</p>
                              )}
                            </div>
                          )}
                          {previewDoc.subject && (
                            <p className="mt-3 text-xs font-bold underline">{previewDoc.subject}</p>
                          )}
                        </>
                      )}
                      {isPreviewLetter && !isFirst && (
                        <div className="mb-3 flex justify-between border-b border-dashed border-slate-200 pb-1 text-[10px] text-slate-500">
                          <span>{previewDoc.my_no}</span>
                          <span>පිටුව {idx + 1} / {arr.length} (හිස් පිටුව)</span>
                        </div>
                      )}
                      <div className={`${isPreviewLetter ? 'mt-3' : 'mt-0'} whitespace-pre-wrap text-xs leading-relaxed`}>
                        {pgText}
                      </div>
                      {isLast && (
                        <div className="mt-6 space-y-3 text-xs">
                          {previewDoc.signature_status === 'digitally_signed' && (
                            <div className="w-72 rounded-lg border border-emerald-600 bg-emerald-50/90 p-2.5 text-[10.5px] text-emerald-950">
                              <p className="font-bold text-emerald-800">
                                ✔ DIGITALLY SIGNED / ඩිජිටල් අත්සනින් තහවුරු කළ ලේඛනයකි
                              </p>
                              <p className="mt-0.5">
                                <strong>නිලධාරි:</strong> {previewDoc.signed_by}
                              </p>
                              <p>
                                <strong>තනතුර:</strong> {formatSignatoryRoleLabel(previewDoc.signed_role)}
                              </p>
                              <p>
                                <strong>දිනය:</strong> {(previewDoc.signed_at || '').slice(0, 19).replace('T', ' ')}
                              </p>
                              <p className="font-mono font-bold">
                                <strong>Code:</strong> {previewDoc.digital_signature_hash}
                              </p>
                              {previewDoc.digital_signature_note && (
                                <p className="mt-0.5 italic">{previewDoc.digital_signature_note}</p>
                              )}
                            </div>
                          )}
                          {showPreviewSignatory && (
                            <div className="w-56">
                              <p className={previewDoc.signature_status === 'digitally_signed' ? 'mb-2' : 'mb-6'}>
                                මෙයට විශ්වාසී,
                              </p>
                              <div className="whitespace-pre-line border-t border-dotted border-slate-500 pt-1.5 font-bold">
                                {previewDoc.signatory_title || officeSettings.signatory_default_title}
                              </div>
                            </div>
                          )}
                          {previewDoc.copies_note?.trim() && (
                            <div className="mt-4 whitespace-pre-line text-[11.5px] leading-relaxed text-slate-900">
                              {previewDoc.copies_note.trim()}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {isPreviewLetter && isFirst && (
                      officeSettings.letterhead_mode === 'custom_text_emblem' ? (
                        <div className="mt-6 border-t border-slate-300 pt-2 text-center text-[9.5px] text-slate-600">
                          {officeSettings.office_address || officeSettings.office_name_si}
                        </div>
                      ) : officeSettings.letterhead_mode === 'custom_image' ? (
                        officeSettings.letterhead_footer_data_url ? (
                          <img src={officeSettings.letterhead_footer_data_url} alt="Footer" className="mt-6 block w-full" />
                        ) : null
                      ) : (
                        <img src="/assets/letterhead_footer.png" alt="Footer" className="mt-6 block w-full" />
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
