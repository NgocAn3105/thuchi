import type { Transaction, TransactionType } from '../types';
import { getMonthBounds } from './date';

export interface PeriodSummary {
  expenseTotal: number;
  incomeTotal: number;
  net: number;
  expenseCount: number;
  incomeCount: number;
  savingsRate: number | null;
}

export interface SeriesPoint {
  key: string;
  label: string;
  subLabel?: string;
  expense: number;
  income: number;
  net: number;
}

export interface CategoryBreakdownItem {
  category: string;
  total: number;
  percentage: number;
  count: number;
}

export interface DayGroup {
  date: string;
  expenseTotal: number;
  incomeTotal: number;
  net: number;
  items: Transaction[];
}

export function summarizeTransactions(items: Transaction[]): PeriodSummary {
  let expenseTotal = 0;
  let incomeTotal = 0;
  let expenseCount = 0;
  let incomeCount = 0;

  for (const tx of items) {
    if (tx.type === 'expense') {
      expenseTotal += tx.amount;
      expenseCount += 1;
    } else {
      incomeTotal += tx.amount;
      incomeCount += 1;
    }
  }

  const net = incomeTotal - expenseTotal;
  const savingsRate =
    incomeTotal > 0 ? Math.round(((incomeTotal - expenseTotal) / incomeTotal) * 100) : null;

  return {
    expenseTotal,
    incomeTotal,
    net,
    expenseCount,
    incomeCount,
    savingsRate,
  };
}

export function summarizeDay(transactions: Transaction[], dateStr: string): PeriodSummary {
  const dayItems = transactions.filter((tx) => tx.date === dateStr);
  return summarizeTransactions(dayItems);
}

export function summarizeRange(
  transactions: Transaction[],
  startDate: string,
  endDate: string
): PeriodSummary {
  const filtered = transactions.filter(
    (tx) => tx.date >= startDate && tx.date <= endDate
  );
  return summarizeTransactions(filtered);
}

export function getDailySeries(
  transactions: Transaction[],
  days: string[],
  labelFormatter: (dateStr: string) => string
): SeriesPoint[] {
  const byDate = new Map<string, { expense: number; income: number }>();
  for (const day of days) {
    byDate.set(day, { expense: 0, income: 0 });
  }

  for (const tx of transactions) {
    const bucket = byDate.get(tx.date);
    if (!bucket) continue;
    if (tx.type === 'expense') bucket.expense += tx.amount;
    else bucket.income += tx.amount;
  }

  return days.map((day) => {
    const bucket = byDate.get(day) ?? { expense: 0, income: 0 };
    return {
      key: day,
      label: labelFormatter(day),
      expense: bucket.expense,
      income: bucket.income,
      net: bucket.income - bucket.expense,
    };
  });
}

export function getMonthWeekSeries(
  transactions: Transaction[],
  monthKey: string
): SeriesPoint[] {
  const { daysCount } = getMonthBounds(monthKey);
  const buckets = [
    { label: 'Tuần 1', start: 1, end: 7, expense: 0, income: 0 },
    { label: 'Tuần 2', start: 8, end: 14, expense: 0, income: 0 },
    { label: 'Tuần 3', start: 15, end: 21, expense: 0, income: 0 },
    { label: 'Tuần 4', start: 22, end: daysCount, expense: 0, income: 0 },
  ];

  for (const tx of transactions) {
    if (!tx.date.startsWith(`${monthKey}-`)) continue;
    const dayOfMonth = Number(tx.date.slice(8, 10));
    const bucket = buckets.find((b) => dayOfMonth >= b.start && dayOfMonth <= b.end);
    if (!bucket) continue;
    if (tx.type === 'expense') bucket.expense += tx.amount;
    else bucket.income += tx.amount;
  }

  return buckets.map((b) => ({
    key: `${monthKey}-${b.label}`,
    label: b.label,
    subLabel: `${b.start}-${b.end}`,
    expense: b.expense,
    income: b.income,
    net: b.income - b.expense,
  }));
}

export function getCategoryBreakdown(
  transactions: Transaction[],
  type: TransactionType
): CategoryBreakdownItem[] {
  const filtered = transactions.filter((tx) => tx.type === type);
  const totalAll = filtered.reduce((sum, tx) => sum + tx.amount, 0);
  const map = new Map<string, { total: number; count: number }>();

  for (const tx of filtered) {
    const prev = map.get(tx.category) ?? { total: 0, count: 0 };
    map.set(tx.category, {
      total: prev.total + tx.amount,
      count: prev.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([category, data]) => ({
      category,
      total: data.total,
      count: data.count,
      percentage: totalAll > 0 ? Math.round((data.total / totalAll) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function groupTransactionsByDate(transactions: Transaction[]): DayGroup[] {
  const map = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    const list = map.get(tx.date);
    if (list) list.push(tx);
    else map.set(tx.date, [tx]);
  }

  const dates = Array.from(map.keys()).sort((a, b) => b.localeCompare(a));

  return dates.map((date) => {
    const items = (map.get(date) ?? []).slice().sort((a, b) => {
      if (a.time !== b.time) return b.time.localeCompare(a.time);
      return b.createdAt - a.createdAt;
    });
    const summary = summarizeTransactions(items);
    return {
      date,
      expenseTotal: summary.expenseTotal,
      incomeTotal: summary.incomeTotal,
      net: summary.net,
      items,
    };
  });
}
