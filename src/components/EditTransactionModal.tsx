import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants';
import type { Transaction, TransactionType } from '../types';
import { formatNumberInput, parseAmountInput } from '../utils/format';

interface EditTransactionModalProps {
  transaction: Transaction;
  onClose: () => void;
  onSave: (updated: Transaction) => void;
  onDelete: (id: string) => void;
}

export function EditTransactionModal({
  transaction,
  onClose,
  onSave,
  onDelete,
}: EditTransactionModalProps) {
  const [type, setType] = useState<TransactionType>(transaction.type);
  const [category, setCategory] = useState(transaction.category);
  const [title, setTitle] = useState(transaction.title);
  const [amountInput, setAmountInput] = useState(
    formatNumberInput(String(transaction.amount))
  );
  const [date, setDate] = useState(transaction.date);
  const [time, setTime] = useState(transaction.time);
  const [note, setNote] = useState(transaction.note ?? '');

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const parsedAmount = parseAmountInput(amountInput);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const nextCats = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!nextCats.some((c) => c.id === category)) {
      setCategory(nextCats[0].id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) return;

    onSave({
      ...transaction,
      type,
      category,
      title: title.trim() || category,
      amount: parsedAmount,
      date,
      time,
      note: note.trim() || undefined,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 className="sheet-title">Chi tiết & Chỉnh sửa</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="ios-segmented" style={{ marginBottom: 14 }}>
            <button
              type="button"
              className={`ios-seg-btn ${type === 'expense' ? 'active' : ''}`}
              onClick={() => handleTypeSwitch('expense')}
            >
              Khoản Chi
            </button>
            <button
              type="button"
              className={`ios-seg-btn ${type === 'income' ? 'active' : ''}`}
              onClick={() => handleTypeSwitch('income')}
            >
              Thu nhập
            </button>
          </div>

          <div className="field-group">
            <span className="field-label">Danh mục</span>
            <div className="chips-scroll">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`chip ${
                    category === cat.id
                      ? type === 'expense'
                        ? 'active-expense'
                        : 'active-income'
                      : ''
                  }`}
                  onClick={() => setCategory(cat.id)}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">
              {type === 'expense' ? 'Thông tin chi' : 'Thông tin thu nhập'}
            </label>
            <input
              type="text"
              className="ios-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label">Giá tiền (VNĐ)</label>
            <div className="amount-input-wrap">
              <input
                type="text"
                inputMode="numeric"
                className="ios-input amount-input tabular"
                value={amountInput}
                onChange={(e) => setAmountInput(formatNumberInput(e.target.value))}
              />
              <span className="amount-suffix">₫</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field-group">
              <label className="field-label">Ngày</label>
              <input
                type="date"
                className="ios-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label">Giờ</label>
              <input
                type="time"
                className="ios-input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">Ghi chú</label>
            <input
              type="text"
              className="ios-input"
              placeholder="Không bắt buộc..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <button
              type="button"
              onClick={() => onDelete(transaction.id)}
              style={{
                border: 'none',
                borderRadius: 14,
                padding: '14px 16px',
                background: 'rgba(255, 59, 48, 0.12)',
                color: 'var(--ios-red)',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <Trash2 size={17} />
              Xóa
            </button>
            <button
              type="submit"
              className="primary-btn blue"
              disabled={parsedAmount <= 0}
              style={{ flex: 1 }}
            >
              Lưu thay đổi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
