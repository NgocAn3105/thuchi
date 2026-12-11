import { Trash2 } from 'lucide-react';
import { getCategoryMeta } from '../constants';
import type { Transaction } from '../types';
import { formatCurrency } from '../utils/format';

interface TransactionRowProps {
  transaction: Transaction;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

export function TransactionRow({ transaction, onEdit, onDelete }: TransactionRowProps) {
  const meta = getCategoryMeta(transaction.type, transaction.category);
  const isExpense = transaction.type === 'expense';

  return (
    <div
      className="tx-row"
      onClick={() => onEdit(transaction)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onEdit(transaction);
        }
      }}
    >
      <div
        className="tx-icon"
        style={{ backgroundColor: `${meta.color}20` }}
      >
        <span>{meta.emoji}</span>
      </div>

      <div className="tx-info">
        <div className="tx-title">{transaction.title}</div>
        <div className="tx-sub">
          {meta.label} · {transaction.time}
          {transaction.note ? ` · ${transaction.note}` : ''}
        </div>
      </div>

      <div className="tx-right">
        <span className={`tx-amount tabular ${transaction.type}`}>
          {isExpense ? '-' : '+'}
          {formatCurrency(transaction.amount)}
        </span>
        <button
          type="button"
          className="tx-delete-btn"
          aria-label={`Xóa ${transaction.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(transaction.id);
          }}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
