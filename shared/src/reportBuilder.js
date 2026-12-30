import { DayStatus, evaluateDay } from './attendanceRules.js';
import { dateKey, daysInRange } from './dates.js';
import { calculateDayWage } from './wageCalculator.js';

export const attendanceDocId = (uid, key) => `${uid}_${key}`;

/**
 * Returns true when a row belongs to [siteId]. Uses actual punch site when
 * checked in, otherwise falls back to the employee's assigned sites.
 */
export function matchesSite(row, siteId) {
  if (row.record) return row.record.checkIn.siteId === siteId;
  return Boolean(row.employee.siteIds?.includes(siteId));
}

export function filterBySite(rows, siteId) {
  return rows.filter((r) => matchesSite(r, siteId));
}

/**
 * Joins employees, shifts and attendance records into per-employee per-day rows.
 * Admin accounts are excluded; inactive employees are included only on days
 * they have a record. Days after [now] are excluded.
 */
export function buildRows({
  employees = [],
  records = [],
  shifts = [],
  from,
  to,
  now = new Date(),
  employeeUid = null,
  siteId = null,
}) {
  const last = to > now ? now : to;
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const recordByKey = new Map(records.map((r) => [r.id, r]));

  const rows = [];
  for (const e of employees) {
    if (e.role === 'admin') continue;
    if (employeeUid && e.uid !== employeeUid) continue;
    const joinedKey = e.createdAt ? dateKey(new Date(e.createdAt)) : null;
    for (const day of daysInRange(from, last)) {
      const key = dateKey(day);
      const record = recordByKey.get(attendanceDocId(e.uid, key)) ?? null;
      if (joinedKey && key < joinedKey && !record) continue;
      if (!e.active && !record) continue;
      const shift = shiftById.get(record?.shiftId ?? e.shiftId) ?? shiftById.get(e.shiftId) ?? null;
      const evaluation = evaluateDay(record, shift, { day, now });
      const row = {
        employee: e,
        day,
        dateKey: key,
        record,
        shift,
        eval: evaluation,
        wage: calculateDayWage(evaluation, e),
      };
      if (siteId && !matchesSite(row, siteId)) continue;
      rows.push(row);
    }
  }

  rows.sort((a, b) => {
    const byDay = b.day.getTime() - a.day.getTime();
    return byDay !== 0 ? byDay : a.employee.name.localeCompare(b.employee.name);
  });
  return rows;
}

export function summarizeEmployees(rows) {
  const byUid = new Map();
  for (const row of rows) {
    let s = byUid.get(row.employee.uid);
    if (!s) {
      s = {
        employee: row.employee,
        present: 0,
        late: 0,
        halfDay: 0,
        absent: 0,
        weeklyOff: 0,
        workedMinutes: 0,
        lateMinutes: 0,
        overtimeMinutes: 0,
        basePay: 0,
        overtimePay: 0,
        flagged: 0,
        get attended() {
          return this.present + this.late + this.halfDay;
        },
        get totalPay() {
          return Number((this.basePay + this.overtimePay).toFixed(2));
        },
      };
      byUid.set(row.employee.uid, s);
    }
    switch (row.eval.status) {
      case DayStatus.present:
      case DayStatus.inProgress:
        s.present++;
        break;
      case DayStatus.late:
        s.late++;
        break;
      case DayStatus.halfDay:
        s.halfDay++;
        break;
      case DayStatus.absent:
        s.absent++;
        break;
      case DayStatus.weeklyOff:
        s.weeklyOff++;
        break;
    }
    s.workedMinutes += row.eval.workedMinutes;
    s.lateMinutes += row.eval.lateMinutes;
    s.overtimeMinutes += row.wage.overtimeMinutes;
    s.basePay += row.wage.basePay;
    s.overtimePay += row.wage.overtimePay;
    if (row.record?.flagged) s.flagged++;
  }
  return Array.from(byUid.values()).sort((a, b) => a.employee.name.localeCompare(b.employee.name));
}

export function summarizeBySite(sites, todayRows, rangeRows) {
  return sites.map((site) => {
    const s = {
      site,
      assignedCount: 0,
      present: 0,
      late: 0,
      halfDay: 0,
      absent: 0,
      pendingReview: 0,
      todayOvertimeMinutes: 0,
      todayWage: 0,
      rangeWage: 0,
      get attended() {
        return this.present + this.late + this.halfDay;
      },
      get scheduled() {
        return this.attended + this.absent;
      },
    };
    const todayForSite = filterBySite(todayRows, site.id);
    const rangeForSite = filterBySite(rangeRows, site.id);
    s.assignedCount = todayForSite.length;
    for (const row of todayForSite) {
      switch (row.eval.status) {
        case DayStatus.present:
        case DayStatus.inProgress:
          s.present++;
          break;
        case DayStatus.late:
          s.late++;
          break;
        case DayStatus.halfDay:
          s.halfDay++;
          break;
        case DayStatus.absent:
          s.absent++;
          break;
      }
      if (row.record?.flagged && !row.record?.reviewed) s.pendingReview++;
      s.todayOvertimeMinutes += row.wage.overtimeMinutes;
      s.todayWage += row.wage.totalPay;
    }
    for (const row of rangeForSite) {
      s.rangeWage += row.wage.totalPay;
    }
    s.todayWage = Number(s.todayWage.toFixed(2));
    s.rangeWage = Number(s.rangeWage.toFixed(2));
    return s;
  });
}
