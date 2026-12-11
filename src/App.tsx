import { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  History,
  ShieldCheck,
} from 'lucide-react';
import { BackupTab } from './components/BackupTab';
import { CompareTab } from './components/CompareTab';
import { DailyLedgerTab } from './components/DailyLedgerTab';
import { EditTransactionModal } from './components/EditTransactionModal';
import { HistoryTab } from './components/HistoryTab';
import type { ImportMode, TabKey, Transaction, TransactionType } from './types';
import { getCurrentTimeStr, getTodayDateStr } from './utils/date';
import {
  createTransactionId,
  loadLastBackupAt,
  loadTransactions,
  mergeTransactions,
  saveLastBackupAt,
  saveTransactions,
} from './utils/storage';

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
  backup: {
    title: 'Sao lưu & Khôi phục',
    subtitle: 'Xuất file JSON & khôi phục khi mất dữ liệu',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('expense');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateStr());
  const [transactions, setTransactions] = useState<Transaction[]>(() => loadTransactions());
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => loadLastBackupAt());
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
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

  const handleImportTransactions = (imported: Transaction[], mode: ImportMode) => {
    if (mode === 'replace') {
      setTransactions(imported);
      showToast(`Đã khôi phục toàn bộ ${imported.length} giao dịch`);
      return;
    }

    const result = mergeTransactions(transactions, imported);
    setTransactions(result.merged);
    showToast(
      result.skippedCount > 0
        ? `Đã thêm ${result.addedCount} giao dịch mới (bỏ qua ${result.skippedCount} trùng)`
        : `Đã thêm ${result.addedCount} giao dịch từ JSON`
    );
  };

  const handleBackupCreated = (isoTimestamp: string) => {
    setLastBackupAt(isoTimestamp);
    saveLastBackupAt(isoTimestamp);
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
        {activeTab !== 'backup' && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => setActiveTab('backup')}
            aria-label="Mở sao lưu và khôi phục JSON"
            title="Sao lưu & Khôi phục JSON"
          >
            <ShieldCheck size={18} color="var(--ios-blue)" />
          </button>
        )}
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

        {activeTab === 'backup' && (
          <BackupTab
            transactions={transactions}
            lastBackupAt={lastBackupAt}
            onBackupCreated={handleBackupCreated}
            onImport={handleImportTransactions}
            onClearAll={handleClearAll}
            onNotify={showToast}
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
          <ArrowUpCircle size={21} />
          <span>Chi tiêu</span>
        </button>

        <button
          type="button"
          className={`ios-tab-item ${activeTab === 'income' ? 'active' : ''}`}
          onClick={() => setActiveTab('income')}
        >
          <ArrowDownCircle size={21} />
          <span>Thu nhập</span>
        </button>

        <button
          type="button"
          className={`ios-tab-item ${activeTab === 'compare' ? 'active' : ''}`}
          onClick={() => setActiveTab('compare')}
        >
          <BarChart3 size={21} />
          <span>So sánh</span>
        </button>

        <button
          type="button"
          className={`ios-tab-item ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={21} />
          <span>Lịch sử</span>
        </button>

        <button
          type="button"
          className={`ios-tab-item ${activeTab === 'backup' ? 'active' : ''}`}
          onClick={() => setActiveTab('backup')}
        >
          <ShieldCheck size={21} />
          <span>Sao lưu</span>
        </button>
      </nav>

      {/* Edit Modal */}
      {editingTx && (
        <EditTransactionModal
          transaction={editingTx}
          onClose={() => setEditingTx(null)}
          onSave={handleUpdateTransaction}
          onDelete={handleDeleteTransaction}
        />
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
