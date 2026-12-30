import assert from 'node:assert/strict';
import { test, describe } from 'node:test';

import {
  DayStatus,
  attendanceDocId,
  buildRows,
  calculateDayWage,
  cosineSimilarity,
  dateKey,
  daysInRange,
  distanceMeters,
  evaluateDay,
  filterBySite,
  formatDuration,
  formatHm,
  halfDayRate,
  hourlyRate,
  l2Normalize,
  nearestSite,
  parseHm,
  summarizeBySite,
  summarizeEmployees,
} from '../src/index.js';

const dayShift = {
  id: 'day',
  name: 'Day',
  start: '09:00',
  end: '18:00',
  graceMinutes: 10,
  halfDayAfterMinutes: 120,
  minFullDayMinutes: 360,
  workDays: [1, 2, 3, 4, 5],
};

const monday = new Date(2026, 9, 12); // Mon 12 Oct 2026
const later = new Date(2026, 9, 20, 12);

const makeRecord = (uid, inTime, { outTime = null, decision = null, siteId = 's1', siteName = 'HQ', shiftId = 'day' } = {}) => ({
  id: attendanceDocId(uid, dateKey(inTime)),
  uid,
  employeeName: uid,
  date: dateKey(inTime),
  shiftId,
  checkIn: { time: inTime.toISOString(), lat: 0, lng: 0, accuracy: 5, siteId, siteName, distanceMeters: 10, photoUrl: '', photoPath: '', flagReasons: [] },
  checkOut: outTime ? { time: outTime.toISOString(), lat: 0, lng: 0, accuracy: 5, siteId, siteName, distanceMeters: 10, photoUrl: '', photoPath: '', flagReasons: [] } : null,
  flagged: false,
  reviewed: decision != null,
  reviewDecision: decision,
});

describe('geo', () => {
  test('haversine distance is accurate', () => {
    assert.ok(Math.abs(distanceMeters(0, 0, 1, 0) - 111195) < 50);
    assert.equal(distanceMeters(12.9716, 77.5946, 12.9716, 77.5946), 0);
  });

  test('nearestSite prefers inside site', () => {
    const big = { id: 'big', name: 'Big', lat: 0, lng: 0.002, radiusMeters: 500 };
    const small = { id: 'small', name: 'Small', lat: 0, lng: 0.0005, radiusMeters: 20 };
    const m = nearestSite(0, 0, [small, big]);
    assert.equal(m.site.id, 'big');
    assert.equal(m.inside, true);
  });
});

describe('faceMath', () => {
  test('cosineSimilarity and l2Normalize', () => {
    assert.ok(Math.abs(cosineSimilarity([1, 0], [1, 0]) - 1) < 1e-9);
    assert.equal(cosineSimilarity([1, 2], [1]), 0);
    const v = l2Normalize([3, 4]);
    assert.ok(Math.abs(v[0] - 0.6) < 1e-9);
    assert.ok(Math.abs(v[1] - 0.8) < 1e-9);
  });
});

describe('dates', () => {
  test('hm round trip and daysInRange', () => {
    assert.equal(parseHm('09:30'), 570);
    assert.equal(formatHm(570), '09:30');
    assert.equal(formatDuration(125), '2h 05m');
    assert.deepEqual(daysInRange(monday, new Date(2026, 9, 14, 23)).map(dateKey), [
      '2026-10-12',
      '2026-10-13',
      '2026-10-14',
    ]);
  });
});

describe('attendanceRules & wageCalculator', () => {
  test('evaluates on-time, late, half-day, absent, weekly-off and overtime', () => {
    const onTime = evaluateDay(makeRecord('a', new Date(2026, 9, 12, 9, 8), { outTime: new Date(2026, 9, 12, 18) }), dayShift, { day: monday, now: later });
    assert.equal(onTime.status, DayStatus.present);
    assert.equal(onTime.lateMinutes, 0);
    assert.equal(onTime.overtimeMinutes, 0);

    const ot = evaluateDay(makeRecord('a', new Date(2026, 9, 12, 9), { outTime: new Date(2026, 9, 12, 19, 30) }), dayShift, { day: monday, now: later });
    assert.equal(ot.overtimeMinutes, 90);

    const half = evaluateDay(makeRecord('a', new Date(2026, 9, 12, 9), { outTime: new Date(2026, 9, 12, 13) }), dayShift, { day: monday, now: later });
    assert.equal(half.status, DayStatus.halfDay);
    assert.equal(half.overtimeMinutes, 0);

    assert.equal(evaluateDay(null, dayShift, { day: monday, now: later }).status, DayStatus.absent);
    assert.equal(evaluateDay(null, dayShift, { day: new Date(2026, 9, 18), now: later }).status, DayStatus.weeklyOff);

    const worker = { uid: 'w1', dailyWage: 800 };
    assert.equal(halfDayRate(worker.dailyWage), 400);
    assert.equal(hourlyRate(worker.dailyWage), 100);
    assert.equal(calculateDayWage(ot, worker).totalPay, 950);
    assert.equal(calculateDayWage(half, worker).totalPay, 400);
    assert.equal(calculateDayWage({ status: DayStatus.absent, overtimeMinutes: 0 }, worker).totalPay, 0);
  });
});

describe('reportBuilder', () => {
  test('site filtering, employee summary and site summary', () => {
    const siteA = { id: 'sa', name: 'Site A', lat: 0, lng: 0, radiusMeters: 100 };
    const siteB = { id: 'sb', name: 'Site B', lat: 1, lng: 1, radiusMeters: 100 };
    const empA = { uid: 'ea', name: 'Asha', role: 'employee', active: true, shiftId: 'day', siteIds: ['sa'], dailyWage: 800 };
    const empB = { uid: 'eb', name: 'Ravi', role: 'employee', active: true, shiftId: 'day', siteIds: ['sb'], dailyWage: 600 };
    const boss = { uid: 'boss', name: 'Boss', role: 'admin', active: true, siteIds: [], dailyWage: 0 };

    const records = [
      makeRecord('ea', new Date(2026, 9, 12, 9), { outTime: new Date(2026, 9, 12, 20), siteId: 'sa', siteName: 'Site A' }),
      makeRecord('eb', new Date(2026, 9, 12, 9), { outTime: new Date(2026, 9, 12, 13), siteId: 'sb', siteName: 'Site B' }),
    ];
    const allRows = buildRows({
      employees: [empA, empB, boss],
      records,
      shifts: [dayShift],
      from: monday,
      to: new Date(2026, 9, 13),
      now: later,
    });
    assert.equal(allRows.length, 4);
    assert.equal(allRows.some((r) => r.employee.uid === 'boss'), false);

    const todayRows = allRows.filter((r) => r.dateKey === dateKey(monday));
    const bySite = summarizeBySite([siteA, siteB], todayRows, allRows);
    assert.equal(bySite[0].present, 1);
    assert.equal(bySite[0].todayOvertimeMinutes, 120);
    assert.equal(bySite[0].todayWage, 1000);
    assert.equal(bySite[1].halfDay, 1);
    assert.equal(bySite[1].todayWage, 300);

    const empSummaries = summarizeEmployees(allRows);
    const asha = empSummaries.find((s) => s.employee.uid === 'ea');
    assert.equal(asha.basePay, 800);
    assert.equal(asha.overtimePay, 200);
    assert.equal(asha.totalPay, 1000);

    assert.equal(filterBySite(allRows, 'sa').every((r) => r.employee.uid === 'ea'), true);
  });

  test('skips days before employee createdAt when no record exists', () => {
    const newEmp = {
      uid: 'new1',
      name: 'Kiran',
      role: 'employee',
      active: true,
      shiftId: 'day',
      siteIds: ['sa'],
      dailyWage: 500,
      createdAt: new Date(2026, 9, 14, 10, 0).toISOString(),
    };
    const oldEmp = {
      uid: 'old1',
      name: 'Meera',
      role: 'employee',
      active: true,
      shiftId: 'day',
      siteIds: ['sa'],
      dailyWage: 500,
      createdAt: new Date(2026, 9, 1, 9, 0).toISOString(),
    };
    const rows = buildRows({
      employees: [newEmp, oldEmp],
      records: [],
      shifts: [dayShift],
      from: monday,
      to: new Date(2026, 9, 14),
      now: later,
    });
    const newEmpRows = rows.filter((r) => r.employee.uid === 'new1');
    const oldEmpRows = rows.filter((r) => r.employee.uid === 'old1');
    assert.deepEqual(newEmpRows.map((r) => r.dateKey), ['2026-10-14']);
    assert.equal(oldEmpRows.length, 3);
    const summaries = summarizeEmployees(rows);
    assert.equal(summaries.find((s) => s.employee.uid === 'new1').absent, 1);
    assert.equal(summaries.find((s) => s.employee.uid === 'old1').absent, 3);
  });
});
