import { dateOnly, parseHm } from './dates.js';

export const DayStatus = Object.freeze({
  present: 'present',
  late: 'late',
  halfDay: 'halfDay',
  absent: 'absent',
  weeklyOff: 'weeklyOff',
  inProgress: 'inProgress',
});

export const DayStatusLabels = Object.freeze({
  [DayStatus.present]: 'Present',
  [DayStatus.late]: 'Late',
  [DayStatus.halfDay]: 'Half day',
  [DayStatus.absent]: 'Absent',
  [DayStatus.weeklyOff]: 'Weekly off',
  [DayStatus.inProgress]: 'Checked in',
});

export function isAttended(status) {
  return (
    status === DayStatus.present ||
    status === DayStatus.late ||
    status === DayStatus.halfDay ||
    status === DayStatus.inProgress
  );
}

export const FlagReasonLabels = Object.freeze({
  face_mismatch: 'Face did not match',
  face_not_verified: 'Face could not be verified',
  low_gps_accuracy: 'Weak GPS signal',
});

export function flagReasonLabel(code) {
  return FlagReasonLabels[code] ?? code;
}

/** ISO weekday (1 = Monday ... 7 = Sunday). */
export function isoWeekday(d) {
  const day = d.getDay();
  return day === 0 ? 7 : day;
}

export function isShiftWorkDay(shift, d) {
  return Boolean(shift?.workDays?.includes(isoWeekday(d)));
}

/** Scheduled shift duration in minutes (defaults to 8h if end <= start). */
export function shiftStandardMinutes(shift) {
  if (!shift) return 8 * 60;
  const start = parseHm(shift.start ?? '09:00');
  const end = parseHm(shift.end ?? '18:00');
  return end > start ? end - start : 8 * 60;
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Derives status, late minutes, worked minutes and overtime minutes from
 * stored server timestamps and shift rules. Matches Flutter's AttendanceRules.
 */
export function evaluateDay(record, shift, { day, now = new Date() } = {}) {
  const targetDay = day instanceof Date ? day : new Date(day);
  if (!record || record.reviewDecision === 'rejected') {
    if (shift && !isShiftWorkDay(shift, targetDay)) {
      return { status: DayStatus.weeklyOff, lateMinutes: 0, workedMinutes: 0, overtimeMinutes: 0 };
    }
    return { status: DayStatus.absent, lateMinutes: 0, workedMinutes: 0, overtimeMinutes: 0 };
  }

  const checkIn = new Date(record.checkIn.time);
  const checkOut = record.checkOut ? new Date(record.checkOut.time) : null;
  const workedMinutes = checkOut
    ? Math.max(0, Math.min(24 * 60, Math.floor((checkOut.getTime() - checkIn.getTime()) / 60000)))
    : 0;

  if (!shift) {
    const overtimeMinutes = checkOut && workedMinutes > 8 * 60 ? workedMinutes - 8 * 60 : 0;
    return {
      status: !checkOut && isSameDay(targetDay, now) ? DayStatus.inProgress : DayStatus.present,
      lateMinutes: 0,
      workedMinutes,
      overtimeMinutes,
    };
  }

  const startMinutes = parseHm(shift.start ?? '09:00');
  const graceMinutes = shift.graceMinutes ?? 10;
  const halfDayAfterMinutes = shift.halfDayAfterMinutes ?? 120;
  const minFullDayMinutes = shift.minFullDayMinutes ?? 360;

  const shiftStart = new Date(dateOnly(targetDay).getTime() + startMinutes * 60000);
  const late = Math.floor((checkIn.getTime() - shiftStart.getTime()) / 60000);
  const lateMinutes = late > graceMinutes ? late : 0;

  let status;
  if (late > halfDayAfterMinutes) {
    status = DayStatus.halfDay;
  } else if (late > graceMinutes) {
    status = DayStatus.late;
  } else {
    status = DayStatus.present;
  }

  if (checkOut) {
    if (workedMinutes < minFullDayMinutes) status = DayStatus.halfDay;
  } else if (isSameDay(targetDay, now) && status !== DayStatus.halfDay) {
    if (status === DayStatus.present) status = DayStatus.inProgress;
  }

  const stdMinutes = shiftStandardMinutes(shift);
  const overtimeMinutes =
    checkOut && status !== DayStatus.halfDay && workedMinutes > stdMinutes
      ? workedMinutes - stdMinutes
      : 0;

  return { status, lateMinutes, workedMinutes, overtimeMinutes };
}
