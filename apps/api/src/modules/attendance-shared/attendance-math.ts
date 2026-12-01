export const MIN_ATTENDANCE_PERCENT = 75;

export function attendancePercentage(attended: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((attended * 10000) / total) / 100;
}

export function isBelowAttendanceMinimum(attended: number, total: number): boolean {
  if (total <= 0) return false;
  return (attended * 100) / total < MIN_ATTENDANCE_PERCENT;
}
