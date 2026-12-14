import type { LandAcquisitionDataset } from '../types/landAcquisition';

type CellValue = string | number | boolean | null | undefined;

interface SheetInput {
  name: string;
  headers: string[];
  rows: CellValue[][];
}

// CRC32 table for valid uncompressed ZIP archive generation
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(index: number): string {
  let col = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

function buildWorksheetXml(sheet: SheetInput): string {
  const allRows: CellValue[][] = [sheet.headers, ...sheet.rows];
  const rowXmls: string[] = [];

  for (let r = 0; r < allRows.length; r++) {
    const row = allRows[r];
    const rowNum = r + 1;
    const isHeader = r === 0;
    const cellsXml: string[] = [];

    for (let c = 0; c < row.length; c++) {
      const val = row[c];
      if (val === null || val === undefined || val === '') continue;
      const ref = `${colLetter(c)}${rowNum}`;
      if (typeof val === 'number' && Number.isFinite(val)) {
        cellsXml.push(`<c r="${ref}"${isHeader ? ' s="1"' : ''}><v>${val}</v></c>`);
      } else if (typeof val === 'boolean') {
        cellsXml.push(`<c r="${ref}" t="inlineStr"${isHeader ? ' s="1"' : ''}><is><t>${val ? 'TRUE' : 'FALSE'}</t></is></c>`);
      } else {
        cellsXml.push(
          `<c r="${ref}" t="inlineStr"${isHeader ? ' s="1"' : ''}><is><t>${escapeXml(String(val))}</t></is></c>`
        );
      }
    }
    rowXmls.push(`<row r="${rowNum}">${cellsXml.join('')}</row>`);
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXmls.join('')}</sheetData>
</worksheet>`;
}

function createZipUint8Array(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const crc = crc32(file.data);
    const size = file.data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, file.data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

export function buildZipBlob(files: { name: string; data: Uint8Array }[]): Blob {
  const bytes = createZipUint8Array(files);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
}

export function buildXlsxBytes(sheets: SheetInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const safeSheets = sheets.map((s, idx) => ({
    ...s,
    safeName: s.name.replace(/[\\/?*[\]:]/g, '_').slice(0, 31) || `Sheet${idx + 1}`,
  }));

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${safeSheets
    .map(
      (_s, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${safeSheets
      .map((s, i) => `<sheet name="${escapeXml(s.safeName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('\n    ')}
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${safeSheets
    .map(
      (_s, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`;

  const zipFiles: { name: string; data: Uint8Array }[] = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypes) },
    { name: '_rels/.rels', data: encoder.encode(rootRels) },
    { name: 'xl/workbook.xml', data: encoder.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRels) },
    { name: 'xl/styles.xml', data: encoder.encode(stylesXml) },
  ];

  safeSheets.forEach((sheet, i) => {
    zipFiles.push({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: encoder.encode(buildWorksheetXml(sheet)),
    });
  });

  return createZipUint8Array(zipFiles);
}

function objectsToSheet<T extends object>(name: string, items: T[], columns: (keyof T)[]): SheetInput {
  return {
    name,
    headers: columns.map(String),
    rows: items.map((item) => columns.map((col) => item[col] as CellValue)),
  };
}

export function buildFullDatasetWorkbook(dataset: LandAcquisitionDataset): Blob {
  const sheets: SheetInput[] = [
    objectsToSheet('land-projects', dataset.Land_projects, [
      'project_code',
      'project_name',
      'project_type',
      'location',
      'start_date',
      'status',
      'created_at',
      'project_description',
      'divisional_secretariat',
      'gn_division',
      'gazette_number',
      'remarks',
      'total_land_extent',
      'requesting_institution',
      'ministry_reference_number',
      'applicant_institution_ref',
      'acquisition_ref',
    ]),
    objectsToSheet('land_parcel', dataset.land_parcel, [
      'parcel_id',
      'parcel_number',
      'project_code',
      'lotNo',
      'block',
      'surveyPlan',
      'village',
      'GnDivision',
      'land_extent',
      'location',
      'acquisition_reference',
      'current_status',
      'status_date',
      'created_at',
      'gazette_reference_no',
      'preliminary_plan_no',
      'provisions_received_date',
      'ds_deposited_date',
      'receipt_number',
      'boundary_north',
      'boundary_east',
      'boundary_south',
      'boundary_west',
      'podu_status',
      'allowed_days',
      'period_label',
    ]),
    objectsToSheet('land_person', dataset.Land_person, [
      'project_code',
      'project_name',
      'parcel_id',
      'personal_id',
      'person_name',
      'nic_number',
      'address',
      'contact_number',
      'current_status',
      'status_date',
      'created_at',
      'ownership_type',
      'ownership_share',
    ]),
    objectsToSheet('land_compensation', dataset.land_compensation, [
      'project_code',
      'project_name',
      'parcel_id',
      'personal_id',
      'person_id',
      'compensation_amount',
      'current_status',
      'status_date',
      'voucher_number',
      'payment_date',
      'notes',
      'created_at',
      'valuation_date',
      'land_value',
      'building_value',
      'crop_value',
      'other_approved',
    ]),
    objectsToSheet('land-interest', dataset.land_interest, [
      'project_code',
      'project_name',
      'parcel_id',
      'personal_id',
      'person_id',
      'compensation_amount',
      'interest_amount',
      'withholding_tax_rate',
      'withholding_tax_amount',
      'net_interest_amount',
      'current_status',
      'status_date',
      'voucher_number',
      'payment_date',
      'notes',
      'created_at',
      'valuation_date',
      'land_value',
      'building_value',
      'crop_value',
      'other_approved',
    ]),
    objectsToSheet('land_payments', dataset.land_payments, [
      'id',
      'payment_reference',
      'parcel_id',
      'person_id',
      'payment_type',
      'payment_date',
      'amount',
      'payment_method',
      'bank_reference',
      'receipt_number',
      'voucher_number',
      'entered_by',
      'status',
      'notes',
      'created_at',
    ]),
    objectsToSheet('status_workflow_alerts', dataset.status_workflow_alerts, [
      'id',
      'workflow_code',
      'project_id',
      'parcel_id',
      'person_id',
      'compensation_id',
      'interest_id',
      'latest_status',
      'next_status',
      'allowed_days',
      'entered_date',
      'due_date',
      'is_completed',
      'completed_by',
      'completed_at',
      'created_at',
      'updated_at',
      'sub_status',
      'podu_status',
      'period_label',
      'status_note',
    ]),
    objectsToSheet('notifications', dataset.notifications, [
      'id',
      'notification_type',
      'record_id',
      'status_id',
      'status_occurrence_id',
      'is_dismissed',
      'dismissed_by',
      'dismissed_at',
      'created_at',
      'updated_at',
    ]),
    objectsToSheet('land_status_history', dataset.land_status_history, [
      'id',
      'parcel_id',
      'previous_status',
      'new_status',
      'status_date',
      'action_note',
      'created_at',
    ]),
    objectsToSheet('land_parcel_person_stages', dataset.land_parcel_person_stages, [
      'id',
      'parcel_id',
      'person_id',
      'current_status',
      'status_date',
      'created_at',
      'updated_at',
    ]),
    objectsToSheet('land_interest_status_history', dataset.land_interest_status_history, [
      'id',
      'interest_id',
      'status_id',
      'status_date',
      'created_at',
    ]),
    objectsToSheet('Parcels_persons_deadlines', dataset.Parcels_persons_deadlines, [
      'id',
      'parcel_id',
      'person_id',
      'deadline_description',
      'deadline_date',
      'is_acknowledged',
      'acknowledged_by',
      'acknowledged_at',
      'created_at',
      'updated_at',
    ]),
    objectsToSheet('audit_logs', dataset.audit_log, [
      'id',
      'user_id',
      'username',
      'action',
      'module',
      'record_id',
      'project_code',
      'parcel_id',
      'person_id',
      'previous_value',
      'new_value',
      'created_at',
    ]),
  ];

  const bytes = buildXlsxBytes(sheets);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buildSingleTableWorkbook(name: string, headers: string[], rows: CellValue[][]): Blob {
  const bytes = buildXlsxBytes([{ name, headers, rows }]);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buildQuarterlyMatrixWorkbook(
  title: string,
  headers: string[],
  rows: CellValue[][]
): Blob {
  const sheets: SheetInput[] = [
    {
      name: 'Quarterly_Progress',
      headers: [title],
      rows: [headers, ...rows],
    },
  ];
  const bytes = buildXlsxBytes(sheets);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function buildAllReportsCombinedWorkbook(sheets: SheetInput[]): Blob {
  const usedNames = new Set<string>();
  const sanitized: SheetInput[] = sheets.map((s, idx) => {
    let base = String(s.name || `Report_${idx + 1}`)
      .replace(/[\\/?*[\]:]/g, ' ')
      .trim()
      .slice(0, 28);
    if (!base) base = `Report_${idx + 1}`;
    let candidate = base;
    let counter = 2;
    while (usedNames.has(candidate)) {
      candidate = `${base.slice(0, 25)}_${counter++}`;
    }
    usedNames.add(candidate);
    return { ...s, name: candidate };
  });
  const bytes = buildXlsxBytes(sanitized);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadWordHtmlDoc(filename: string, title: string, htmlBody: string): void {
  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: 'Iskoola Pota', 'Nirmala UI', 'Calibri', sans-serif; font-size: 11pt; color: #1e1b4b; line-height: 1.45; margin: 24px; }
  h1 { font-size: 15pt; margin: 0 0 4px 0; color: #3b0764; }
  h2 { font-size: 12pt; margin: 16px 0 6px 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; color: #4c1d95; }
  p { margin: 3px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; margin-bottom: 12px; font-size: 10pt; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; vertical-align: top; }
  th { background-color: #f3e8ff; font-weight: bold; }
  .num { text-align: right; font-family: Consolas, monospace; }
  .header-box { text-align: center; border-bottom: 2px solid #4c1d95; padding-bottom: 10px; margin-bottom: 14px; }
</style>
</head>
<body>
${htmlBody}
</body>
</html>`;
  const blob = new Blob(['\uFEFF', docHtml], { type: 'application/msword;charset=utf-8' });
  downloadBlob(blob, filename.endsWith('.doc') ? filename : `${filename}.doc`);
}

