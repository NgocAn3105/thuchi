const WEEKDAY_NAMES_VI = [
  'Chủ nhật',
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
];

const SHORT_WEEKDAY_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function toDateStr(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayDateStr(now: Date = new Date()): string {
  return toDateStr(now);
}

export function getCurrentTimeStr(now: Date = new Date()): string {
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(dateStr: string, delta: number): string {
  const date = parseDateStr(dateStr);
  date.setDate(date.getDate() + delta);
  return toDateStr(date);
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function addMonths(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1 + delta, 1);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function getWeekBounds(dateStr: string): {
  start: string;
  end: string;
  days: string[];
} {
  const date = parseDateStr(dateStr);
  const dayOfWeek = date.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);

  const days: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const current = new Date(monday);
    current.setDate(monday.getDate() + i);
    days.push(toDateStr(current));
  }

  return {
    start: days[0],
    end: days[6],
    days,
  };
}

export function getMonthBounds(monthKey: string): {
  start: string;
  end: string;
  daysCount: number;
} {
  const [y, m] = monthKey.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${monthKey}-01`,
    end: `${monthKey}-${pad2(lastDay)}`,
    daysCount: lastDay,
  };
}

export function formatShortDateVi(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function formatFullDateVi(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatWeekdayShortVi(dateStr: string): string {
  const date = parseDateStr(dateStr);
  return SHORT_WEEKDAY_VI[date.getDay()];
}

export function formatDateLabelVi(dateStr: string, todayStr: string = getTodayDateStr()): string {
  const yesterdayStr = addDays(todayStr, -1);
  const tomorrowStr = addDays(todayStr, 1);
  const formatted = formatFullDateVi(dateStr);

  if (dateStr === todayStr) return `Hôm nay · ${formatted}`;
  if (dateStr === yesterdayStr) return `Hôm qua · ${formatted}`;
  if (dateStr === tomorrowStr) return `Ngày mai · ${formatted}`;

  const date = parseDateStr(dateStr);
  return `${WEEKDAY_NAMES_VI[date.getDay()]} · ${formatted}`;
}

export function formatWeekRangeVi(start: string, end: string): string {
  return `${formatShortDateVi(start)} - ${formatShortDateVi(end)}`;
}

export function formatMonthVi(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  return `Tháng ${Number(m)}/${y}`;
}
