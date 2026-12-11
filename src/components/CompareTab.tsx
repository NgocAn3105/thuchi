import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getCategoryMeta } from '../constants';
import type { ComparePeriod, Transaction, TransactionType } from '../types';
import {
  getCategoryBreakdown,
  getDailySeries,
  getMonthWeekSeries,
  summarizeRange,
  type SeriesPoint,
} from '../utils/analytics';
import {
  addDays,
  addMonths,
  formatDateLabelVi,
  formatMonthVi,
  formatShortDateVi,
  formatWeekRangeVi,
  formatWeekdayShortVi,
  getMonthBounds,
  getMonthKey,
  getTodayDateStr,
  getWeekBounds,
} from '../utils/date';
import { formatCompactCurrency, formatCurrency } from '../utils/format';

interface CompareTabProps {
  transactions: Transaction[];
}

export function CompareTab({ transactions }: CompareTabProps) {
  const today = getTodayDateStr();
  const [period, setPeriod] = useState<ComparePeriod>('day');
  const [anchorDate, setAnchorDate] = useState<string>(today);
  const [anchorMonth, setAnchorMonth] = useState<string>(getMonthKey(today));
  const [breakdownType, setBreakdownType] = useState<TransactionType>('expense');

  // Compute period bounds, previous period bounds, and chart series
  let periodTitle = '';
  let start = today;
  let end = today;
  let prevStart = today;
  let prevEnd = today;
  let prevLabel = '';
  let seriesTitle = '';
  let series: SeriesPoint[] = [];

  if (period === 'day') {
    periodTitle = formatDateLabelVi(anchorDate, today);
    start = anchorDate;
    end = anchorDate;
    prevStart = addDays(anchorDate, -1);
    prevEnd = prevStart;
    prevLabel = 'so với hôm trước';
    seriesTitle = 'Biểu đồ 7 ngày gần nhất';
    const last7Days: string[] = [];
    for (let i = -6; i <= 0; i += 1) {
      last7Days.push(addDays(anchorDate, i));
    }
    series = getDailySeries(transactions, last7Days, (d) => formatShortDateVi(d));
  } else if (period === 'week') {
    const bounds = getWeekBounds(anchorDate);
    const prevBounds = getWeekBounds(addDays(anchorDate, -7));
    start = bounds.start;
    end = bounds.end;
    prevStart = prevBounds.start;
    prevEnd = prevBounds.end;
    periodTitle = `Tuần ${formatWeekRangeVi(start, end)}`;
    prevLabel = 'so với tuần trước';
    seriesTitle = 'Thu chi từng ngày trong tuần';
    series = getDailySeries(transactions, bounds.days, (d) => formatWeekdayShortVi(d));
  } else {
    const bounds = getMonthBounds(anchorMonth);
    const prevMonthKey = addMonths(anchorMonth, -1);
    const prevBounds = getMonthBounds(prevMonthKey);
    start = bounds.start;
    end = bounds.end;
    prevStart = prevBounds.start;
    prevEnd = prevBounds.end;
    periodTitle = formatMonthVi(anchorMonth);
    prevLabel = 'so với tháng trước';
    seriesTitle = `Thu chi theo tuần (${formatMonthVi(anchorMonth)})`;
    series = getMonthWeekSeries(transactions, anchorMonth);
  }

  const currentSummary = summarizeRange(transactions, start, end);
  const prevSummary = summarizeRange(transactions, prevStart, prevEnd);
  const periodTransactions = transactions.filter((tx) => tx.date >= start && tx.date <= end);
  const breakdown = getCategoryBreakdown(periodTransactions, breakdownType);

  const maxBarValue = Math.max(
    1,
    ...series.map((p) => Math.max(p.income, p.expense))
  );

  const handleStep = (delta: number) => {
    if (period === 'day') {
      setAnchorDate((d) => addDays(d, delta));
    } else if (period === 'week') {
      setAnchorDate((d) => addDays(d, delta * 7));
    } else {
      setAnchorMonth((m) => addMonths(m, delta));
    }
  };

  const expenseDiff = currentSummary.expenseTotal - prevSummary.expenseTotal;
  const incomeDiff = currentSummary.incomeTotal - prevSummary.incomeTotal;

  return (
    <>
      {/* Period Switcher */}
      <div className="ios-segmented" role="tablist" aria-label="Chế độ so sánh">
        <button
          type="button"
          role="tab"
          aria-selected={period === 'day'}
          className={`ios-seg-btn ${period === 'day' ? 'active' : ''}`}
          onClick={() => setPeriod('day')}
        >
          Theo Ngày
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={period === 'week'}
          className={`ios-seg-btn ${period === 'week' ? 'active' : ''}`}
          onClick={() => setPeriod('week')}
        >
          Theo Tuần
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={period === 'month'}
          className={`ios-seg-btn ${period === 'month' ? 'active' : ''}`}
          onClick={() => setPeriod('month')}
        >
          Theo Tháng
        </button>
      </div>

      {/* Period Navigator */}
      <div className="date-nav">
        <button
          type="button"
          className="date-nav-btn"
          onClick={() => handleStep(-1)}
          aria-label="Kỳ trước"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="date-nav-center">
          <span style={{ fontSize: 14, fontWeight: 700 }}>{periodTitle}</span>
          {((period !== 'month' && anchorDate !== today) ||
            (period === 'month' && anchorMonth !== getMonthKey(today))) && (
            <button
              type="button"
              className="today-jump-btn"
              onClick={() => {
                setAnchorDate(today);
                setAnchorMonth(getMonthKey(today));
              }}
            >
              Hiện tại
            </button>
          )}
        </div>

        <button
          type="button"
          className="date-nav-btn"
          onClick={() => handleStep(1)}
          aria-label="Kỳ sau"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* 3 Mini Stat Cards */}
      <div className="summary-grid-3">
        <div className="stat-mini-card">
          <span className="stat-mini-label">Tổng Thu</span>
          <span className="stat-mini-value tabular" style={{ color: 'var(--ios-green)' }}>
            +{formatCurrency(currentSummary.incomeTotal)}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
            {currentSummary.incomeCount} khoản
          </span>
        </div>

        <div className="stat-mini-card">
          <span className="stat-mini-label">Tổng Chi</span>
          <span className="stat-mini-value tabular" style={{ color: 'var(--ios-red)' }}>
            -{formatCurrency(currentSummary.expenseTotal)}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
            {currentSummary.expenseCount} khoản
          </span>
        </div>

        <div className="stat-mini-card">
          <span className="stat-mini-label">Chênh lệch</span>
          <span
            className="stat-mini-value tabular"
            style={{
              color: currentSummary.net >= 0 ? 'var(--ios-blue)' : 'var(--ios-orange)',
            }}
          >
            {currentSummary.net >= 0 ? '+' : ''}
            {formatCurrency(currentSummary.net)}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
            {currentSummary.savingsRate !== null
              ? `Tiết kiệm ${currentSummary.savingsRate}%`
              : 'Chưa có thu'}
          </span>
        </div>
      </div>

      {/* Comparison Insight vs Previous Period */}
      <div className="ios-card" style={{ padding: '12px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
          <span style={{ color: 'var(--text-secondary)' }}>Chi {prevLabel}:</span>
          <strong
            className="tabular"
            style={{ color: expenseDiff <= 0 ? 'var(--ios-green)' : 'var(--ios-red)' }}
          >
            {expenseDiff > 0 ? `+${formatCurrency(expenseDiff)} (tăng)` : expenseDiff < 0 ? `${formatCurrency(expenseDiff)} (giảm)` : 'Không đổi'}
          </strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
          <span style={{ color: 'var(--text-secondary)' }}>Thu {prevLabel}:</span>
          <strong
            className="tabular"
            style={{ color: incomeDiff >= 0 ? 'var(--ios-green)' : 'var(--ios-orange)' }}
          >
            {incomeDiff > 0 ? `+${formatCurrency(incomeDiff)} (tăng)` : incomeDiff < 0 ? `${formatCurrency(incomeDiff)} (giảm)` : 'Không đổi'}
          </strong>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="ios-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
          }}
        >
          <h2 className="section-title" style={{ margin: 0 }}>
            {seriesTitle}
          </h2>
          <div style={{ display: 'flex', gap: 10, fontSize: 11, fontWeight: 600 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  background: 'var(--ios-green)',
                  display: 'inline-block',
                }}
              />
              Thu
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  background: 'var(--ios-red)',
                  display: 'inline-block',
                }}
              />
              Chi
            </span>
          </div>
        </div>

        <div className="chart-bars-wrap">
          {series.map((pt) => {
            const incomeH = pt.income > 0 ? Math.max(8, Math.round((pt.income / maxBarValue) * 100)) : 2;
            const expenseH = pt.expense > 0 ? Math.max(8, Math.round((pt.expense / maxBarValue) * 100)) : 2;
            return (
              <div key={pt.key} className="chart-col">
                <div className="chart-pair">
                  <div className="chart-bar-col">
                    {pt.income > 0 && (
                      <span className="chart-bar-val tabular">
                        {formatCompactCurrency(pt.income)}
                      </span>
                    )}
                    <div
                      className="chart-bar income"
                      style={{ height: `${incomeH}%`, opacity: pt.income > 0 ? 1 : 0.2 }}
                      title={`Thu: ${formatCurrency(pt.income)}`}
                    />
                  </div>
                  <div className="chart-bar-col">
                    {pt.expense > 0 && (
                      <span className="chart-bar-val tabular">
                        {formatCompactCurrency(pt.expense)}
                      </span>
                    )}
                    <div
                      className="chart-bar expense"
                      style={{ height: `${expenseH}%`, opacity: pt.expense > 0 ? 1 : 0.2 }}
                      title={`Chi: ${formatCurrency(pt.expense)}`}
                    />
                  </div>
                </div>
                <span className="chart-label">{pt.label}</span>
                {pt.subLabel && <span className="chart-sublabel">{pt.subLabel}</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="ios-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
            gap: 8,
          }}
        >
          <h2 className="section-title" style={{ margin: 0 }}>
            Tỷ trọng danh mục
          </h2>
          <div className="ios-segmented" style={{ width: 150 }}>
            <button
              type="button"
              className={`ios-seg-btn ${breakdownType === 'expense' ? 'active' : ''}`}
              onClick={() => setBreakdownType('expense')}
              style={{ padding: '4px 6px', fontSize: 12 }}
            >
              Chi
            </button>
            <button
              type="button"
              className={`ios-seg-btn ${breakdownType === 'income' ? 'active' : ''}`}
              onClick={() => setBreakdownType('income')}
              style={{ padding: '4px 6px', fontSize: 12 }}
            >
              Thu
            </button>
          </div>
        </div>

        {breakdown.length === 0 ? (
          <div className="empty-state" style={{ padding: '14px 8px' }}>
            Chưa có dữ liệu {breakdownType === 'expense' ? 'chi tiêu' : 'thu nhập'} trong kỳ này.
          </div>
        ) : (
          <div>
            {breakdown.map((item) => {
              const meta = getCategoryMeta(breakdownType, item.category);
              return (
                <div key={item.category} className="breakdown-row">
                  <div className="breakdown-head">
                    <span>
                      {meta.emoji} {meta.label}{' '}
                      <span style={{ color: 'var(--text-tertiary)', fontWeight: 500 }}>
                        ({item.count})
                      </span>
                    </span>
                    <span className="tabular">
                      {formatCurrency(item.total)}{' '}
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                        · {item.percentage}%
                      </span>
                    </span>
                  </div>
                  <div className="breakdown-track">
                    <div
                      className="breakdown-fill"
                      style={{
                        width: `${Math.max(4, item.percentage)}%`,
                        backgroundColor: meta.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
