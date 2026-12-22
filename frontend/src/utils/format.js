const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  const num = Number(amount);
  return inrFormatter.format(Number.isFinite(num) ? num : 0);
}

export function toDateInputValue(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

export function formatDateRange(startValue, endValue) {
  const start = toDateInputValue(startValue);
  const end = toDateInputValue(endValue);
  if (!start || !end) return '';

  const opts = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
  const s = new Date(`${start}T00:00:00Z`).toLocaleDateString('en-IN', opts);
  const e = new Date(`${end}T00:00:00Z`).toLocaleDateString('en-IN', opts);
  return start === end ? s : `${s} – ${e}`;
}

export function getTripDaysCount(startStr, endStr) {
  if (!startStr || !endStr) return 0;
  const start = new Date(`${startStr.slice(0, 10)}T00:00:00Z`).getTime();
  const end = new Date(`${endStr.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.floor((end - start) / 86400000) + 1;
}

export function parseTagsInput(raw) {
  return [...new Set(String(raw || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 10);
}

export function calculateLocalDaysTotal(days = []) {
  return days.reduce((sum, day) => {
    const acts = Array.isArray(day.activities) ? day.activities : [];
    return (
      sum +
      acts.reduce((daySum, act) => {
        const val = Number(act.estimatedCostINR);
        return Number.isFinite(val) && val > 0 ? daySum + val : daySum;
      }, 0)
    );
  }, 0);
}