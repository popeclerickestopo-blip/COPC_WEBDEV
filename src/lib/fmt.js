const TZ = 'Asia/Manila';
const dayFmt = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: TZ });
const dayYearFmt = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ });

const toDate = (v) => new Date(String(v).length === 10 ? `${v}T12:00:00+08:00` : v);

export const fmtDate = (v) => (v ? dayFmt.format(toDate(v)) : '—');
export const fmtDateYear = (v) => (v ? dayYearFmt.format(toDate(v)) : '—');
export const fmtDateTime = (v) => (v ? timeFmt.format(toDate(v)) : '—');

export function fmtSize(bytes) {
  if (!bytes || bytes <= 1) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function daysLate(due, today) {
  if (!due || !today) return 0;
  return Math.round((toDate(today) - toDate(due)) / 86400000);
}

export const ROLE_LABEL = { faculty: 'Faculty Member', head: 'Program Head', coordinator: 'COPC Coordinator' };
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
