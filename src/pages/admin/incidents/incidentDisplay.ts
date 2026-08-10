/** Badge palettes shared by the incident list and detail screens. */
export const severityStyles: Record<string, string> = {
  low: 'bg-gray-100 text-gray-600 border-gray-200',
  medium: 'bg-amber-50 text-amber-600 border-amber-200',
  high: 'bg-orange-50 text-orange-600 border-orange-200',
  critical: 'bg-red-50 text-red-600 border-red-200',
};

export const incidentStatusStyles: Record<string, string> = {
  submitted: 'bg-blue-50 text-blue-600 border-blue-200',
  'under-review': 'bg-amber-50 text-amber-600 border-amber-200',
  resolved: 'bg-green-50 text-green-600 border-green-200',
};

export const incidentStatusLabels: Record<string, string> = {
  submitted: 'Submitted',
  'under-review': 'Under Review',
  resolved: 'Resolved',
};
