import { DayStatus } from './attendanceRules.js';

const round2 = (v) => Number(Number(v || 0).toFixed(2));

/** Half-day rate auto-derived from daily wage (dailyWage / 2). */
export function halfDayRate(dailyWage) {
  return round2(Number(dailyWage || 0) / 2);
}

/** Per-hour / overtime rate auto-derived from daily wage (dailyWage / 8). */
export function hourlyRate(dailyWage) {
  return round2(Number(dailyWage || 0) / 8);
}

export function hasWageRates(user) {
  return Number(user?.dailyWage || 0) > 0;
}

/** Calculates day pay from DayEvaluation + employee dailyWage. */
export function calculateDayWage(evalResult, employee) {
  const daily = Number(employee?.dailyWage || 0);
  switch (evalResult?.status) {
    case DayStatus.present:
    case DayStatus.late:
    case DayStatus.inProgress: {
      const otMin = evalResult.overtimeMinutes || 0;
      const otPay = round2((otMin / 60) * (daily / 8));
      return { basePay: daily, overtimePay: otPay, overtimeMinutes: otMin, totalPay: round2(daily + otPay) };
    }
    case DayStatus.halfDay: {
      const base = daily / 2;
      return { basePay: round2(base), overtimePay: 0, overtimeMinutes: 0, totalPay: round2(base) };
    }
    default:
      return { basePay: 0, overtimePay: 0, overtimeMinutes: 0, totalPay: 0 };
  }
}

const inrFormat = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrDecimalFormat = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats an INR amount, showing decimals only when non-zero (or requested). */
export function formatCurrency(amount, { showDecimals = false } = {}) {
  const num = Number(amount || 0);
  const hasFraction = Math.abs(num - Math.trunc(num)) > 0.005;
  return showDecimals || hasFraction ? inrDecimalFormat.format(num) : inrFormat.format(num);
}

/** Compact INR label for tight KPI tiles (e.g. ₹12.5K, ₹1.5L, ₹1.2Cr). */
export function formatCompactCurrency(amount) {
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const prefix = num < 0 ? '-₹' : '₹';
  if (abs >= 10000000) return `${prefix}${(abs / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${prefix}${(abs / 100000).toFixed(1)}L`;
  if (abs >= 10000) return `${prefix}${(abs / 1000).toFixed(1)}K`;
  return formatCurrency(num);
}
