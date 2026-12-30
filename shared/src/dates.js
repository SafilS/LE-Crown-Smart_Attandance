const pad = (n) => String(n).padStart(2, '0');

/** Local calendar midnight for a Date or date-string. */
export function dateOnly(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

/** Local calendar date key: yyyy-MM-dd. */
export function dateKey(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

/** Parses yyyy-MM-dd into a local midnight Date. */
export function parseDateKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Parses "HH:mm" into minutes since midnight. */
export function parseHm(hm) {
  const [h, m] = String(hm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Formats minutes since midnight into "HH:mm". */
export function formatHm(totalMinutes) {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(clamped / 60))}:${pad(clamped % 60)}`;
}

/** Formats a minute count like "2h 05m". */
export function formatDuration(totalMinutes) {
  const m = Math.max(0, Math.round(totalMinutes || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${pad(rem)}m`;
}

/** Inclusive list of local midnight Dates from [from] through [to]. */
export function daysInRange(from, to) {
  const start = dateOnly(from);
  const end = dateOnly(to);
  const result = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    result.push(new Date(d));
  }
  return result;
}

const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const time24Formatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const dayFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const shortDateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatTime(isoOrDate) {
  if (!isoOrDate) return '--:--';
  return timeFormatter.format(isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate));
}

export function formatTime24(isoOrDate) {
  if (!isoOrDate) return '';
  return time24Formatter.format(isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate));
}

export function formatDay(d) {
  return dayFormatter.format(d instanceof Date ? d : parseDateKey(d));
}

export function formatShortDate(d) {
  return shortDateFormatter.format(d instanceof Date ? d : parseDateKey(d));
}
