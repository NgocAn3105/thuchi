import { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  History,
  Settings2,
} from 'lucide-react';
import { BackupModal } from './components/BackupModal';
import { CompareTab } from './components/CompareTab';
import { DailyLedgerTab } from './components/DailyLedgerTab';
import { EditTransactionModal } from './components/EditTransactionModal';
import { HistoryTab } from './components/HistoryTab';
import type { TabKey, Transaction, TransactionType } from './types';
import { getCurrentTimeStr, getTodayDateStr } from './utils/date';
import { createTransactionId, loadTransactions, saveTransactions } from './utils/storage';

const TAB_TITLES: Record<TabKey, { title: string; subtitle: string }> = {
  expense: {
    title: 'Chi tiêu',
    subtitle: 'Tự động lưu & cộng tổng theo ngày',
  },
  income: {
    title: 'Thu nhập hôm nay',
    subtitle: 'Ghi nhận nguồn thu & tính tổng ngày',
  },
  compare: {
    title: 'So sánh Thu - Chi',
    subtitle: 'Thống kê theo Ngày, Tuần, Tháng',
  },
  history: {
    title: 'Lịch sử thu chi',
    subtitle: 'Tra cứu & chỉnh sửa toàn bộ giao dịch',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('expense');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateStr());
  const [transactions, setTransactions] = useState<Transaction[]>(() => loadTransactions());
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string) => setToast(message);

  const handleAddTransaction = (payload: {
    type: TransactionType;
    title: string;
    amount: number;
    category: string;
    date: string;
    note?: string;
  }) => {
    const newTx: Transaction = {
      id: createTransactionId(),
      type: payload.type,
      title: payload.title,
      amount: payload.amount,
      category: payload.category,
      date: payload.date,
      time: getCurrentTimeStr(),
      note: payload.note,
      createdAt: Date.now(),
    };

    setTransactions((prev) => [newTx, ...prev]);
    showToast(
      payload.type === 'expense'
        ? `Đã lưu khoản chi "${payload.title}"`
        : `Đã lưu thu nhập "${payload.title}"`
    );
  };

  const handleUpdateTransaction = (updated: Transaction) => {
    setTransactions((prev) =>
      prev.map((tx) => (tx.id === updated.id ? updated : tx))
    );
    setEditingTx(null);
    showToast('Đã cập nhật giao dịch');
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    if (editingTx?.id === id) setEditingTx(null);
    showToast('Đã xóa giao dịch');
  };

  const handleImportTransactions = (imported: Transaction[]) => {
    setTransactions(imported);
    showToast(`Đã khôi phục ${imported.length} giao dịch`);
  };

  const handleClearAll = () => {
    setTransactions([]);
    showToast('Đã xóa toàn bộ dữ liệu');
  };

  const header = TAB_TITLES[activeTab];

  return (
    <div className="app-shell">
      {/* Top iOS Navigation Bar */}
      <header className="ios-navbar">
        <div>
          <h1 className="ios-navbar-title">{header.title}</h1>
          <div className="ios-navbar-subtitle">{header.subtitle}</div>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setShowBackupModal(true)}
          aria-label="Cài đặt và sao lưu"
        >
          <Settings2 size={18} />
        </button>
      </header>

      {/* Active Tab Content */}
      <main className="app-content">
        {activeTab === 'expense' && (
          <DailyLedgerTab
            mode="expense"
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            transactions={transactions}
            onAdd={handleAddTransaction}
            onEdit={setEditingTx}
            onDelete={handleDeleteTransaction}
          />
        )}

        {activeTab === 'income' && (
          <DailyLedgerTab
            mode="income"
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            transactions={transactions}
            onAdd={handleAddTransaction}
            onEdit={setEditingTx}
            onDelete={handleDeleteTransaction}
          />
        )}

        {activeTab === 'compare' && <CompareTab transactions={transactions} />}

        {activeTab === 'history' && (
          <HistoryTab
            transactions={transactions}
            onEdit={setEditingTx}
            onDelete={handleDeleteTransaction}
          />
        )}
      </main>

      {/* Bottom iOS Tab Bar */}
      <nav className="ios-tabbar" aria-label="Điều hướng chính">
        <button
          type="button"
          className={`ios-tab-item ${activeTab === 'expense' ? 'active' : ''}`}
          onClick={() => setActiveTab('expense')}
        >
          <ArrowUpCircle size={22} />
          <span>Chi tiêu</span>
        </button>

        <button
          type="button"
          className={`ios-tab-item ${activeTab === 'income' ? 'active' : ''}`}
          onClick={() => setActiveTab('income')}
        >
          <ArrowDownCircle size={22} />
          <span>Thu nhập</span>
        </button>

        <button
          type="button"
          className={`ios-tab-item ${activeTab === 'compare' ? 'active' : ''}`}
          onClick={() => setActiveTab('compare')}
        >
          <BarChart3 size={22} />
          <span>So sánh</span>
        </button>

        <button
          type="button"
          className={`ios-tab-item ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={22} />
          <span>Lịch sử</span>
        </button>
      </nav>

      {/* Modals */}
      {editingTx && (
        <EditTransactionModal
          transaction={editingTx}
          onClose={() => setEditingTx(null)}
          onSave={handleUpdateTransaction}
          onDelete={handleDeleteTransaction}
        />
      )}

      {showBackupModal && (
        <BackupModal
          transactions={transactions}
          onClose={() => setShowBackupModal(false)}
          onImport={handleImportTransactions}
          onClearAll={handleClearAll}
        />
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
