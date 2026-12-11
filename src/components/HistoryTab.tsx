import { useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Transaction, TransactionType } from '../types';
import { groupTransactionsByDate, summarizeTransactions } from '../utils/analytics';
import {
  formatDateLabelVi,
  getMonthBounds,
  getMonthKey,
  getTodayDateStr,
  getWeekBounds,
} from '../utils/date';
import { formatCurrency } from '../utils/format';
import { TransactionRow } from './TransactionRow';

interface HistoryTabProps {
  transactions: Transaction[];
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

type TypeFilter = 'all' | TransactionType;
type TimeFilter = 'all' | 'today' | 'week' | 'month' | 'custom';

export function HistoryTab({ transactions, onEdit, onDelete }: HistoryTabProps) {
  const today = getTodayDateStr();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [customDate, setCustomDate] = useState(today);

  const weekBounds = getWeekBounds(today);
  const monthBounds = getMonthBounds(getMonthKey(today));

  const filtered = transactions.filter((tx) => {
    if (typeFilter !== 'all' && tx.type !== typeFilter) return false;

    if (timeFilter === 'today' && tx.date !== today) return false;
    if (
      timeFilter === 'week' &&
      (tx.date < weekBounds.start || tx.date > weekBounds.end)
    ) {
      return false;
    }
    if (
      timeFilter === 'month' &&
      (tx.date < monthBounds.start || tx.date > monthBounds.end)
    ) {
      return false;
    }
    if (timeFilter === 'custom' && tx.date !== customDate) return false;

    const q = query.trim().toLowerCase();
    if (q) {
      const hay = `${tx.title} ${tx.category} ${tx.note ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  const summary = summarizeTransactions(filtered);
  const groups = groupTransactionsByDate(filtered);

  return (
    <>
      {/* Search & Filters */}
      <div className="ios-card" style={{ padding: 12 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--bg-input)',
            borderRadius: 12,
            padding: '8px 12px',
            marginBottom: 10,
          }}
        >
          <Search size={16} color="var(--text-tertiary)" />
          <input
            type="text"
            placeholder="Tìm theo tên khoản, danh mục, ghi chú..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              color: 'var(--text-primary)',
              fontSize: 14,
              outline: 'none',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-tertiary)',
                padding: 0,
                display: 'inline-flex',
                cursor: 'pointer',
              }}
              aria-label="Xóa tìm kiếm"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Type Filter */}
        <div className="ios-segmented" style={{ marginBottom: 10 }}>
          <button
            type="button"
            className={`ios-seg-btn ${typeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setTypeFilter('all')}
          >
            Tất cả
          </button>
          <button
            type="button"
            className={`ios-seg-btn ${typeFilter === 'expense' ? 'active' : ''}`}
            onClick={() => setTypeFilter('expense')}
          >
            Chỉ Chi
          </button>
          <button
            type="button"
            className={`ios-seg-btn ${typeFilter === 'income' ? 'active' : ''}`}
            onClick={() => setTypeFilter('income')}
          >
            Chỉ Thu
          </button>
        </div>

        {/* Time Filter Chips */}
        <div className="chips-scroll">
          {(
            [
              ['all', 'Tất cả'],
              ['today', 'Hôm nay'],
              ['week', 'Tuần này'],
              ['month', 'Tháng này'],
              ['custom', 'Chọn ngày'],
            ] as [TimeFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip ${timeFilter === key ? 'active-blue' : ''}`}
              style={{ fontSize: 12, padding: '6px 11px' }}
              onClick={() => setTimeFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {timeFilter === 'custom' && (
          <div style={{ marginTop: 10 }}>
            <input
              type="date"
              className="ios-input"
              value={customDate}
              onChange={(e) => {
                if (e.target.value) setCustomDate(e.target.value);
              }}
              style={{ padding: '9px 12px', fontSize: 14 }}
            />
          </div>
        )}
      </div>

      {/* Filtered Totals Bar */}
      <div className="summary-grid-3">
        <div className="stat-mini-card">
          <span className="stat-mini-label">Thu ({summary.incomeCount})</span>
          <span className="stat-mini-value tabular" style={{ color: 'var(--ios-green)' }}>
            +{formatCurrency(summary.incomeTotal)}
          </span>
        </div>
        <div className="stat-mini-card">
          <span className="stat-mini-label">Chi ({summary.expenseCount})</span>
          <span className="stat-mini-value tabular" style={{ color: 'var(--ios-red)' }}>
            -{formatCurrency(summary.expenseTotal)}
          </span>
        </div>
        <div className="stat-mini-card">
          <span className="stat-mini-label">Cân đối</span>
          <span
            className="stat-mini-value tabular"
            style={{
              color: summary.net >= 0 ? 'var(--ios-blue)' : 'var(--ios-orange)',
            }}
          >
            {summary.net >= 0 ? '+' : ''}
            {formatCurrency(summary.net)}
          </span>
        </div>
      </div>

      {/* Grouped History List */}
      {groups.length === 0 ? (
        <div className="ios-card empty-state">
          Không tìm thấy giao dịch thu chi nào phù hợp với bộ lọc hiện tại.
        </div>
      ) : (
        groups.map((group) => (
          <div key={group.date} className="ios-card" style={{ padding: '12px 16px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 6,
                paddingBottom: 8,
                borderBottom: '0.5px solid var(--separator)',
                marginBottom: 4,
              }}
            >
              <strong style={{ fontSize: 14 }}>
                {formatDateLabelVi(group.date, today)}
              </strong>
              <div style={{ display: 'flex', gap: 10, fontSize: 12, fontWeight: 700 }}>
                {group.incomeTotal > 0 && (
                  <span className="tabular" style={{ color: 'var(--ios-green)' }}>
                    +{formatCurrency(group.incomeTotal)}
                  </span>
                )}
                {group.expenseTotal > 0 && (
                  <span className="tabular" style={{ color: 'var(--ios-red)' }}>
                    -{formatCurrency(group.expenseTotal)}
                  </span>
                )}
              </div>
            </div>

            <div className="tx-list">
              {group.items.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  transaction={tx}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          </div>
        ))
      )}
    </>
  );
}
