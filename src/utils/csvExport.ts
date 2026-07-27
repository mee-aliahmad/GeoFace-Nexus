import { CSV_EXPORT_DELIMITER } from '@/constants';

interface ColumnDef { key: string; label: string; }

function escapeCSV(value: string): string {
  if (value.includes(CSV_EXPORT_DELIMITER) || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportToCSV(data: Record<string, unknown>[], filename: string, columns: ColumnDef[]): void {
  const header = columns.map((c) => escapeCSV(c.label)).join(CSV_EXPORT_DELIMITER);
  const rows = data.map((row) => columns.map((c) => escapeCSV(String(row[c.key] ?? ''))).join(CSV_EXPORT_DELIMITER));
  const csv = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
