import type { IncidentRecord } from '../types';
import { CATEGORY_META } from './constants';

function escapeCsvCell(val: string | number | undefined): string {
  const s = String(val ?? '');
  if (s.includes('"') || s.includes(',') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportIncidentsCsv(incidents: IncidentRecord[], filename = 'crimespot-incidentmap-2026.csv'): void {
  const headers = [
    'ID',
    'Date',
    'DayIndex',
    'Division',
    'District_BN',
    'District_EN',
    'Location',
    'PrimaryCategory',
    'CategoryLabel_BN',
    'Severity',
    'Latitude',
    'Longitude',
    'Origin',
    'Summary',
    'Details',
    'SourceURL',
  ];

  const rows = incidents.map((ev) => [
    ev.id,
    ev.dateLabel,
    ev.startDayIndex,
    ev.division,
    ev.district,
    ev.districtEn,
    ev.location,
    ev.primaryCategory,
    CATEGORY_META[ev.primaryCategory]?.labelBn ?? ev.primaryCategory,
    ev.severity,
    ev.lat,
    ev.lng,
    ev.origin,
    ev.summary,
    ev.details,
    ev.sourceUrl ?? '',
  ]);

  // UTF-8 BOM guarantees proper Bangla rendering in Microsoft Excel
  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
