/** Badge palettes shared by the attendance list and detail screens. */
export const attendanceStatusStyles: Record<string, string> = {
  present: 'bg-green-50 text-green-600 border-green-200',
  completed: 'bg-green-50 text-green-600 border-green-200',
  late: 'bg-amber-50 text-amber-600 border-amber-200',
  absent: 'bg-gray-100 text-gray-500 border-gray-200',
  failed: 'bg-red-50 text-red-500 border-red-200',
  'on-leave': 'bg-blue-50 text-blue-600 border-blue-200',
};

/** One of the Location / Face / Liveness cells.
 *  Tri-state: null means the check never ran (an absent employee has no
 *  verification rows), which is not the same as failing it. */
export function VerifBadge({
  value, failLabel,
}: { value: boolean | null | undefined; failLabel: string }) {
  if (value === null || value === undefined) {
    return <span className="text-gray-300 text-xs">—</span>;
  }
  return value ? (
    <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-green-50 text-green-600">Verified</span>
  ) : (
    <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-red-50 text-red-500">{failLabel}</span>
  );
}
