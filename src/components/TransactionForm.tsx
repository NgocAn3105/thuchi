import { useState } from 'react';
import { PlusCircle } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  QUICK_AMOUNTS,
  getCategoryMeta,
} from '../constants';
import type { TransactionType } from '../types';
import { formatCompactCurrency, formatNumberInput, parseAmountInput } from '../utils/format';

interface TransactionFormProps {
  type: TransactionType;
  date: string;
  onAdd: (payload: {
    type: TransactionType;
    title: string;
    amount: number;
    category: string;
    date: string;
    note?: string;
  }) => void;
}

export function TransactionForm({ type, date, onAdd }: TransactionFormProps) {
  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const [category, setCategory] = useState<string>(categories[0].id);
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);

  const selectedMeta = getCategoryMeta(type, category);
  const parsedAmount = parseAmountInput(amountInput);
  const isExpense = type === 'expense';

  const handleQuickAmount = (delta: number) => {
    const next = parsedAmount + delta;
    setAmountInput(formatNumberInput(String(next)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) return;

    const cleanTitle = title.trim() || selectedMeta.label;
    onAdd({
      type,
      title: cleanTitle,
      amount: parsedAmount,
      category: selectedMeta.id,
      date,
      note: note.trim() || undefined,
    });

    setTitle('');
    setAmountInput('');
    setNote('');
    setShowNote(false);
  };

  return (
    <form className="ios-card" onSubmit={handleSubmit}>
      <h2 className="section-title">
        {isExpense ? 'Nhập khoản chi mới' : 'Nhập khoản thu mới'}
      </h2>

      {/* Category Chips */}
      <div className="field-group">
        <span className="field-label">Danh mục</span>
        <div className="chips-scroll">
          {categories.map((cat) => {
            const active = cat.id === selectedMeta.id;
            const activeClass = active
              ? isExpense
                ? 'active-expense'
                : 'active-income'
              : '';
            return (
              <button
                key={cat.id}
                type="button"
                className={`chip ${activeClass}`}
                onClick={() => setCategory(cat.id)}
              >
                <span>{cat.emoji}</span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Title Input + Suggestions */}
      <div className="field-group">
        <label className="field-label" htmlFor={`tx-title-${type}`}>
          {isExpense ? 'Thông tin chi' : 'Thông tin thu nhập'}
        </label>
        <input
          id={`tx-title-${type}`}
          type="text"
          className="ios-input"
          placeholder={
            isExpense ? 'VD: Ăn sáng, Đổ xăng, Mua đồ...' : 'VD: Lương tháng, Thưởng, Bán hàng...'
          }
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="chips-scroll" style={{ marginTop: 2 }}>
          {selectedMeta.suggestions.map((sug) => (
            <button
              key={sug}
              type="button"
              className="chip"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => setTitle(sug)}
            >
              {sug}
            </button>
          ))}
        </div>
      </div>

      {/* Amount Input + Quick Presets */}
      <div className="field-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label className="field-label" htmlFor={`tx-amount-${type}`}>
            Giá tiền (VNĐ)
          </label>
          {amountInput && (
            <button
              type="button"
              onClick={() => setAmountInput('')}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--ios-blue)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Xóa số
            </button>
          )}
        </div>
        <div className="amount-input-wrap">
          <input
            id={`tx-amount-${type}`}
            type="text"
            inputMode="numeric"
            className="ios-input amount-input tabular"
            placeholder="0"
            value={amountInput}
            onChange={(e) => setAmountInput(formatNumberInput(e.target.value))}
          />
          <span className="amount-suffix">₫</span>
        </div>

        <div className="chips-scroll" style={{ marginTop: 2 }}>
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              className="chip tabular"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => handleQuickAmount(amt)}
            >
              +{formatCompactCurrency(amt)}
            </button>
          ))}
        </div>
      </div>

      {/* Optional Note */}
      {showNote ? (
        <div className="field-group">
          <label className="field-label" htmlFor={`tx-note-${type}`}>
            Ghi chú thêm
          </label>
          <input
            id={`tx-note-${type}`}
            type="text"
            className="ios-input"
            placeholder="Ghi chú chi tiết (không bắt buộc)..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      ) : (
        <div style={{ marginBottom: 12 }}>
          <button
            type="button"
            onClick={() => setShowNote(true)}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--ios-blue)',
              fontSize: 13,
              fontWeight: 600,
              padding: 0,
              cursor: 'pointer',
            }}
          >
            + Thêm ghi chú
          </button>
        </div>
      )}

      <button
        type="submit"
        className={`primary-btn ${type}`}
        disabled={parsedAmount <= 0}
      >
        <PlusCircle size={18} />
        <span>
          {isExpense ? 'Lưu khoản chi' : 'Lưu thu nhập'}
        </span>
      </button>
    </form>
  );
}
