import type { BulkSettings, BulkStudentRow } from '../types';

export const BULK_TEMPLATE_CSV = [
  'Name,Class,Section,ID,School,Subject,Phone,Year,Extra,Copies',
  'Maya Patel,Grade 3,A,14,Greenfield International School,,+1 555-0194,2027,Blue House,2',
  'Arjun Nair,Grade 3,A,15,Greenfield International School,,+1 555-0195,2027,Red House,2',
  'Sofia Garcia,Grade 3,B,04,Greenfield International School,,+1 555-0196,2027,Green House,2',
  'Liam O\'Connor,Grade 3,B,09,Greenfield International School,,+1 555-0197,2027,Yellow House,2',
  'Amina Hassan,Grade 4,A,22,Greenfield International School,,+1 555-0198,2027,Blue House,2',
  'Kenji Sato,Grade 4,C,11,Greenfield International School,,+1 555-0199,2027,Green House,2',
].join('\n');

export const SAMPLE_BULK_ROWS: BulkStudentRow[] = [
  { id: 'r1', name: 'Maya Patel', className: 'Grade 3', section: 'A', rollNo: '14', school: 'Greenfield International School', subject: '', phone: '', year: '2027', extra: 'Blue House', copies: 2 },
  { id: 'r2', name: 'Arjun Nair', className: 'Grade 3', section: 'A', rollNo: '15', school: 'Greenfield International School', subject: '', phone: '', year: '2027', extra: 'Red House', copies: 2 },
  { id: 'r3', name: 'Sofia Garcia', className: 'Grade 3', section: 'B', rollNo: '04', school: 'Greenfield International School', subject: '', phone: '', year: '2027', extra: 'Green House', copies: 2 },
  { id: 'r4', name: 'Liam O’Connor', className: 'Grade 3', section: 'B', rollNo: '09', school: 'Greenfield International School', subject: '', phone: '', year: '2027', extra: 'Yellow House', copies: 2 },
  { id: 'r5', name: 'Amina Hassan', className: 'Grade 4', section: 'A', rollNo: '22', school: 'Greenfield International School', subject: '', phone: '', year: '2027', extra: 'Blue House', copies: 2 },
  { id: 'r6', name: 'Kenji Sato', className: 'Grade 4', section: 'C', rollNo: '11', school: 'Greenfield International School', subject: '', phone: '', year: '2027', extra: 'Green House', copies: 2 },
  { id: 'r7', name: 'Noah Brooks', className: 'Grade 5', section: 'A', rollNo: '03', school: 'Greenfield International School', subject: '', phone: '', year: '2027', extra: 'Red House', copies: 2 },
  { id: 'r8', name: 'Priya Menon', className: 'Grade 5', section: 'B', rollNo: '18', school: 'Greenfield International School', subject: '', phone: '', year: '2027', extra: 'Yellow House', copies: 2 },
];

export const DEFAULT_BULK_SETTINGS: BulkSettings = {
  rows: SAMPLE_BULK_ROWS,
  defaultCopies: 2,
  multiplyBySubjects: false,
  subjectList: 'Mathematics, English, Science, History',
  useGlobalSchool: true,
  globalSchool: 'Greenfield International School',
  useGlobalYear: true,
  globalYear: '2027',
  rowSeparator: false,
};

export function downloadBulkTemplateCsv(): void {
  // Prepend UTF-8 BOM so Microsoft Excel preserves international accents & scripts cleanly
  const blob = new Blob([`\uFEFF${BULK_TEMPLATE_CSV}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'slipcraft-school-roster-template.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportBulkRosterCsv(rows: BulkStudentRow[]): void {
  const header = 'Name,Class,Section,ID,School,Subject,Phone,Year,Extra,Copies';
  const lines = rows.map((r) =>
    [
      r.name,
      r.className,
      r.section,
      r.rollNo,
      r.school,
      r.subject,
      r.phone,
      r.year,
      r.extra,
      r.copies,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  const blob = new Blob([`\uFEFF${[header, ...lines].join('\n')}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `slipcraft-roster-${rows.length}-students.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// RFC-4180 aware delimiter-safe CSV/TSV line splitter
function splitDelimitedRows(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return [];
  const firstLine = text.split('\n')[0] || '';
  const delim = firstLine.includes('\t') ? '\t' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const COLUMN_ALIASES: Record<keyof Omit<BulkStudentRow, 'id'>, string[]> = {
  name: ['name', 'studentname', 'fullname', 'student', 'childname', 'kidname'],
  className: ['class', 'grade', 'yeargroup', 'std', 'standard', 'form', 'level', 'classname'],
  section: ['section', 'sec', 'div', 'division', 'room', 'batch', 'stream', 'group'],
  rollNo: ['id', 'idno', 'studentid', 'roll', 'rollno', 'rollnumber', 'admno', 'admissionno', 'regno', 'no'],
  school: ['school', 'schoolname', 'academy', 'institution', 'campus'],
  subject: ['subject', 'sub', 'book', 'course', 'notebook'],
  phone: ['phone', 'tel', 'telephone', 'mobile', 'mob', 'contact', 'emergency', 'ice'],
  year: ['year', 'academicyear', 'session', 'term'],
  extra: ['extra', 'house', 'bus', 'teacher', 'bloodgroup', 'info', 'custom', 'notes'],
  copies: ['copies', 'qty', 'quantity', 'count', 'slips'],
};

export interface ParseRosterResult {
  rows: BulkStudentRow[];
  warnings: string[];
}

export function parseRosterText(raw: string, fallbackCopies = 1): ParseRosterResult {
  const table = splitDelimitedRows(raw);
  const warnings: string[] = [];
  if (table.length === 0) return { rows: [], warnings: ['The uploaded file appears to be empty.'] };

  const headers = table[0].map(normalizeHeader);
  const colIndex: Partial<Record<keyof Omit<BulkStudentRow, 'id'>, number>> = {};

  (Object.keys(COLUMN_ALIASES) as (keyof Omit<BulkStudentRow, 'id'>)[]).forEach((field) => {
    const idx = headers.findIndex((h) => COLUMN_ALIASES[field].includes(h));
    if (idx !== -1) colIndex[field] = idx;
  });

  // Detect whether row 0 is actually a header or raw data pasted directly without headers
  const hasHeader = Object.keys(colIndex).length >= 1;
  const startRow = hasHeader ? 1 : 0;

  if (!hasHeader) {
    colIndex.name = 0;
    colIndex.className = 1;
    colIndex.section = 2;
    colIndex.rollNo = 3;
    colIndex.school = 4;
    colIndex.subject = 5;
    warnings.push('No header row detected — mapped columns automatically as Name, Class, Section, ID, School, Subject.');
  }

  const parsed: BulkStudentRow[] = [];
  for (let i = startRow; i < table.length; i++) {
    const r = table[i];
    const get = (field: keyof Omit<BulkStudentRow, 'id'>) => {
      const idx = colIndex[field];
      return idx !== undefined && idx < r.length ? r[idx] : '';
    };
    const name = get('name');
    if (!name) continue;
    const rawCopies = parseInt(get('copies'), 10);
    const copies = Number.isFinite(rawCopies) && rawCopies >= 1 ? Math.min(200, rawCopies) : fallbackCopies;

    parsed.push({
      id: `bulk-${Date.now()}-${i}`,
      name,
      className: get('className'),
      section: get('section'),
      rollNo: get('rollNo'),
      school: get('school'),
      subject: get('subject'),
      phone: get('phone'),
      year: get('year'),
      extra: get('extra'),
      copies,
    });
  }

  if (parsed.length === 0) {
    warnings.push('No valid student rows found. Make sure the Name column is filled.');
  }

  return { rows: parsed, warnings };
}

export interface ExpandedBulkSlip {
  row: BulkStudentRow;
  subjectText: string;
}

export function expandBulkSlips(bulk: BulkSettings): ExpandedBulkSlip[] {
  const subjects = bulk.multiplyBySubjects
    ? bulk.subjectList
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const out: ExpandedBulkSlip[] = [];
  for (const row of bulk.rows) {
    if (!row.name.trim()) continue;
    const qty = Math.max(1, Math.min(200, row.copies || bulk.defaultCopies || 1));
    if (subjects.length > 0) {
      for (const sub of subjects) {
        for (let c = 0; c < qty; c++) {
          out.push({ row, subjectText: sub });
        }
      }
    } else {
      for (let c = 0; c < qty; c++) {
        out.push({ row, subjectText: row.subject || '' });
      }
    }
  }
  return out;
}
