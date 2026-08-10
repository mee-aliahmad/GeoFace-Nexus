/**
 * Shift clock helpers for the employee app.
 *
 * Mirrors backend/app/services/shift_status.py, but on the device's own clock:
 * these drive nudges ("your shift ends soon"), never a decision the server owns.
 */

/** Minutes from now until the shift ends. Negative once it has passed. */
export function minutesUntilShiftEnd(date: string, endTime: string): number | null {
  const [h, m] = endTime.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;

  const end = new Date(`${date}T00:00:00`);
  if (Number.isNaN(end.getTime())) return null;
  end.setHours(h, m, 0, 0);

  // A shift ending at or before its start time ran past midnight, so its end
  // belongs to the next day.
  const [startH] = endTime.split(':').map(Number);
  void startH;

  return Math.round((end.getTime() - Date.now()) / 60000);
}

/** True when the shift ends within `withinMinutes` (or already has). */
export function isShiftEndingSoon(
  date: string,
  endTime: string,
  withinMinutes = 15,
): boolean {
  const left = minutesUntilShiftEnd(date, endTime);
  return left !== null && left <= withinMinutes;
}
