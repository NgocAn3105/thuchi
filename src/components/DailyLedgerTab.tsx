import { getCategoryMeta } from '../constants';
import type { Transaction, TransactionType } from '../types';
import { summarizeDay } from '../utils/analytics';
import { formatFullDateVi } from '../utils/date';
import { formatCurrency } from '../utils/format';
import { DateNavigator } from './DateNavigator';
import { TransactionForm } from './TransactionForm';
import { TransactionRow } from './TransactionRow';

interface DailyLedgerTabProps {
  mode: TransactionType;
  selectedDate: string;
  onDateChange: (date: string) => void;
  transactions: Transaction[];
  onAdd: (payload: {
    type: TransactionType;
    title: string;
    amount: number;
    category: string;
    date: string;
    note?: string;
  }) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

export function DailyLedgerTab({
  mode,
  selectedDate,
  onDateChange,
  transactions,
  onAdd,
  onEdit,
  onDelete,
}: DailyLedgerTabProps) {
  const isExpense = mode === 'expense';
  const summary = summarizeDay(transactions, selectedDate);
  const dayItems = transactions
    .filter((tx) => tx.date === selectedDate && tx.type === mode)
    .sort((a, b) => {
      if (a.time !== b.time) return b.time.localeCompare(a.time);
      return b.createdAt - a.createdAt;
    });

  const primaryTotal = isExpense ? summary.expenseTotal : summary.incomeTotal;
  const primaryCount = isExpense ? summary.expenseCount : summary.incomeCount;

  // Compute top category for quick insight
  const categoryTotals = new Map<string, number>();
  for (const item of dayItems) {
    categoryTotals.set(item.category, (categoryTotals.get(item.category) ?? 0) + item.amount);
  }
  const topCategoryEntry = Array.from(categoryTotals.entries()).sort((a, b) => b[1] - a[1])[0];
  const topCategoryMeta = topCategoryEntry
    ? getCategoryMeta(mode, topCategoryEntry[0])
    : null;

  return (
    <>
      <DateNavigator date={selectedDate} onChange={onDateChange} />

      {/* Hero Summary Card */}
      <div className={`hero-card ${mode}`}>
        <div className="hero-label">
          <span>
            {isExpense ? 'Tổng chi tiêu trong ngày' : 'Tổng thu nhập trong ngày'}
          </span>
          <span>{formatFullDateVi(selectedDate)}</span>
        </div>
        <div className="hero-amount tabular">{formatCurrency(primaryTotal)}</div>
        <div className="hero-meta-row">
          <span className="hero-pill tabular">{primaryCount} khoản</span>
          {isExpense ? (
            <span className="hero-pill tabular">
              Thu hôm nay: +{formatCurrency(summary.incomeTotal)}
            </span>
          ) : (
            <span className="hero-pill tabular">
              Chi hôm nay: -{formatCurrency(summary.expenseTotal)}
            </span>
          )}
          <span className="hero-pill tabular">
            Cân đối: {summary.net >= 0 ? '+' : ''}
            {formatCurrency(summary.net)}
          </span>
        </div>
      </div>

      {/* Add Form */}
      <TransactionForm type={mode} date={selectedDate} onAdd={onAdd} />

      {/* Daily List + Day Total */}
      <div className="ios-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 6,
          }}
        >
          <h2 className="section-title" style={{ margin: 0 }}>
            {isExpense ? 'Chi tiết đã chi' : 'Chi tiết thu nhập'} ({dayItems.length})
          </h2>
          {topCategoryMeta && (
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
              Nhiều nhất: {topCategoryMeta.emoji} {topCategoryMeta.label}
            </span>
          )}
        </div>

        {dayItems.length === 0 ? (
          <div className="empty-state">
            {isExpense
              ? 'Chưa có khoản chi nào trong ngày này. Nhập khoản chi đầu tiên ở trên nhé!'
              : 'Chưa có khoản thu nhập nào trong ngày này.'}
          </div>
        ) : (
          <>
            <div className="tx-list">
              {dayItems.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  transaction={tx}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>

            <div className="list-footer-total">
              <span>
                {isExpense ? 'Tổng tiền sử dụng trong ngày' : 'Tổng thu nhập trong ngày'}
              </span>
              <span
                className="tabular"
                style={{ color: isExpense ? 'var(--ios-red)' : 'var(--ios-green)' }}
              >
                {formatCurrency(primaryTotal)}
              </span>
            </div>
          </>
        )}
      </div>
    </>
  );
}
