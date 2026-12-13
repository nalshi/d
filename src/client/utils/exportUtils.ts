import writeXlsxFile, { type Row } from 'write-excel-file/browser';
import type { AdminRegistrationItem } from '../types';
import { formatDateTimeAr, formatGender, getStatusMeta } from './formatters';

function csvEscape(val: string | number | null | undefined): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRegistrationsToCsv(rows: AdminRegistrationItem[], filenamePrefix = 'registrations'): void {
  const headers = [
    '#',
    'رقم الطلب',
    'اسم المشارك',
    'الجامعة',
    'الجنس',
    'التخصص',
    'مجال التدريب',
    'رقم الهاتف',
    'البريد الإلكتروني',
    'حالة الطلب',
    'تاريخ التسجيل',
    'الوصف التعريفي',
  ];

  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((row, idx) =>
      [
        idx + 1,
        row.request_number,
        row.full_name,
        row.university,
        formatGender(row.gender),
        row.major,
        row.training_field_name,
        row.phone,
        row.email || '',
        getStatusMeta(row.status).label,
        formatDateTimeAr(row.created_at),
        row.bio || '',
      ]
        .map(csvEscape)
        .join(',')
    ),
  ];

  // UTF-8 BOM ensures Microsoft Excel renders Arabic text cleanly
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportRegistrationsToExcel(
  rows: AdminRegistrationItem[],
  filenamePrefix = 'registrations'
): Promise<void> {
  const headerRow: Row = [
    { value: '#', fontWeight: 'bold' },
    { value: 'رقم الطلب', fontWeight: 'bold' },
    { value: 'اسم المشارك', fontWeight: 'bold' },
    { value: 'الجامعة', fontWeight: 'bold' },
    { value: 'الجنس', fontWeight: 'bold' },
    { value: 'التخصص', fontWeight: 'bold' },
    { value: 'مجال التدريب', fontWeight: 'bold' },
    { value: 'رقم الهاتف', fontWeight: 'bold' },
    { value: 'البريد الإلكتروني', fontWeight: 'bold' },
    { value: 'حالة الطلب', fontWeight: 'bold' },
    { value: 'تاريخ التسجيل', fontWeight: 'bold' },
    { value: 'الوصف التعريفي', fontWeight: 'bold' },
  ];

  const dataRows: Row[] = rows.map((row, idx) => [
    { type: Number, value: idx + 1 },
    { type: String, value: row.request_number },
    { type: String, value: row.full_name },
    { type: String, value: row.university },
    { type: String, value: formatGender(row.gender) },
    { type: String, value: row.major },
    { type: String, value: row.training_field_name },
    { type: String, value: row.phone },
    { type: String, value: row.email || '' },
    { type: String, value: getStatusMeta(row.status).label },
    { type: String, value: formatDateTimeAr(row.created_at) },
    { type: String, value: row.bio || '' },
  ]);

  const stamp = new Date().toISOString().slice(0, 10);
  await writeXlsxFile([headerRow, ...dataRows], {
    sheet: 'المسجلون',
    rightToLeft: true,
  }).toFile(`${filenamePrefix}-${stamp}.xlsx`);
}
