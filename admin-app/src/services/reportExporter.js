import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DayStatusLabels, formatTime24 } from '@shared';

export const detailHeader = [
  'Date',
  'Employee',
  'Code',
  'Status',
  'Check in',
  'Check out',
  'Worked (h)',
  'OT (h)',
  'Late (min)',
  'Wage (INR)',
  'Site',
  'Flagged',
];

export const summaryHeader = [
  'Employee',
  'Code',
  'Present',
  'Late',
  'Half day',
  'Absent',
  'Weekly off',
  'Worked (h)',
  'OT (h)',
  'Late (min)',
  'Base pay (INR)',
  'OT pay (INR)',
  'Total pay (INR)',
  'Flagged',
];

export function detailRow(r) {
  return [
    r.dateKey,
    r.employee.name,
    r.employee.employeeCode || '',
    DayStatusLabels[r.eval.status] || r.eval.status,
    r.record ? formatTime24(r.record.checkIn.time) : '',
    r.record?.checkOut ? formatTime24(r.record.checkOut.time) : '',
    (r.eval.workedMinutes / 60).toFixed(2),
    (r.wage.overtimeMinutes / 60).toFixed(2),
    r.eval.lateMinutes,
    r.wage.totalPay.toFixed(2),
    r.record?.checkIn.siteName || '',
    r.record?.flagged ? 'Yes' : '',
  ];
}

export function summaryRow(s) {
  return [
    s.employee.name,
    s.employee.employeeCode || '',
    s.present,
    s.late,
    s.halfDay,
    s.absent,
    s.weeklyOff,
    (s.workedMinutes / 60).toFixed(2),
    (s.overtimeMinutes / 60).toFixed(2),
    s.lateMinutes,
    s.basePay.toFixed(2),
    s.overtimePay.toFixed(2),
    s.totalPay.toFixed(2),
    s.flagged,
  ];
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvEscape(val) {
  const str = String(val ?? '');
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function exportCsv(rows, baseName) {
  const lines = [detailHeader, ...rows.map(detailRow)].map((line) => line.map(csvEscape).join(','));
  // BOM so Excel opens UTF-8 names cleanly.
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${baseName}.csv`);
}

export function exportExcel(rows, summary, baseName) {
  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet([summaryHeader, ...summary.map(summaryRow)]);
  const wsDaily = XLSX.utils.aoa_to_sheet([detailHeader, ...rows.map(detailRow)]);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');
  XLSX.utils.book_append_sheet(wb, wsDaily, 'Daily');
  XLSX.writeFile(wb, `${baseName}.xlsx`);
}

export function exportPdf(rows, summary, { baseName, title }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(14);
  doc.text(title, 32, 36);

  doc.setFontSize(11);
  doc.text('Summary', 32, 58);
  autoTable(doc, {
    startY: 66,
    head: [summaryHeader],
    body: summary.map(summaryRow),
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [30, 41, 59] },
    margin: { left: 32, right: 32 },
  });

  const nextY = (doc.lastAutoTable?.finalY ?? 120) + 22;
  doc.setFontSize(11);
  doc.text('Daily detail', 32, nextY);
  autoTable(doc, {
    startY: nextY + 8,
    head: [detailHeader],
    body: rows.map(detailRow),
    styles: { fontSize: 7, cellPadding: 3.5 },
    headStyles: { fillColor: [15, 118, 110] },
    margin: { left: 32, right: 32 },
  });

  doc.save(`${baseName}.pdf`);
}
