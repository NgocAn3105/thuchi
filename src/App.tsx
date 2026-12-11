import { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  History,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import { BackupTab } from './components/BackupTab';
import { CompareTab } from './components/CompareTab';
import { DailyLedgerTab } from './components/DailyLedgerTab';
import { EditTransactionModal } from './components/EditTransactionModal';
import { HistoryTab } from './components/HistoryTab';
import { UserProfileModal } from './components/UserProfileModal';
import type {
  ImportMode,
  TabKey,
  Transaction,
  TransactionType,
  UserProfile,
} from './types';
import { getCurrentTimeStr, getTodayDateStr } from './utils/date';
import {
  createTransactionId,
  loadActiveUserId,
  loadUserLastBackupAt,
  loadUserTransactions,
  loadUsers,
  mergeTransactions,
  saveActiveUserId,
  saveUserLastBackupAt,
  saveUserTransactions,
  saveUsers,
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
  const [users, setUsers] = useState<UserProfile[]>(() => loadUsers());
  const [activeUserId, setActiveUserId] = useState<string>(() =>
    loadActiveUserId(loadUsers())
  );
  const [activeTab, setActiveTab] = useState<TabKey>('expense');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateStr());
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadUserTransactions(loadActiveUserId(loadUsers()))
  );
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() =>
    loadUserLastBackupAt(loadActiveUserId(loadUsers()))
  );
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const activeUser = users.find((u) => u.id === activeUserId) ?? users[0];

  useEffect(() => {
    saveUsers(users);
  }, [users]);

  useEffect(() => {
    saveActiveUserId(activeUserId);
  }, [activeUserId]);

  useEffect(() => {
    saveUserTransactions(activeUserId, transactions);
  }, [activeUserId, transactions]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string) => setToast(message);

  const handleSwitchUser = (nextUserId: string) => {
    if (nextUserId === activeUserId) return;
    // Persist current user's data before loading next user
    saveUserTransactions(activeUserId, transactions);
    const nextUser = users.find((u) => u.id === nextUserId);
    setActiveUserId(nextUserId);
    setTransactions(loadUserTransactions(nextUserId));
    setLastBackupAt(loadUserLastBackupAt(nextUserId));
    setEditingTx(null);
    if (nextUser) {
      showToast(`Đã chuyển sang sổ của ${nextUser.name}`);
    }
  };

  const handleUpdateUsers = (updatedUsers: UserProfile[]) => {
    setUsers(updatedUsers);
    showToast('Đã cập nhật tên tài khoản');
  };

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
        ? `Đã lưu khoản chi "${payload.title}" (${activeUser.name})`
        : `Đã lưu thu nhập "${payload.title}" (${activeUser.name})`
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
      showToast(`Đã khôi phục ${imported.length} giao dịch cho ${activeUser.name}`);
      return;
    }

    const result = mergeTransactions(transactions, imported);
    setTransactions(result.merged);
    showToast(
      result.skippedCount > 0
        ? `Đã thêm ${result.addedCount} giao dịch mới cho ${activeUser.name} (bỏ qua ${result.skippedCount} trùng)`
        : `Đã thêm ${result.addedCount} giao dịch từ JSON cho ${activeUser.name}`
    );
  };

  const handleBackupCreated = (isoTimestamp: string) => {
    setLastBackupAt(isoTimestamp);
    saveUserLastBackupAt(activeUserId, isoTimestamp);
  };

  const handleClearAll = () => {
    setTransactions([]);
    showToast(`Đã xóa dữ liệu của ${activeUser.name}`);
  };

  const header = TAB_TITLES[activeTab];

  return (
    <div className="app-shell">
      {/* Top iOS Navigation Bar + User Switcher */}
      <header className="ios-navbar">
        <div className="ios-navbar-top">
          <div>
            <h1 className="ios-navbar-title">
              {header.title} · {activeUser.name}
            </h1>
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
        </div>

        {/* 1-Tap Switcher between An & Bee + Rename */}
        <div className="user-switcher-bar">
          <div className="user-pills-seg" role="tablist" aria-label="Chọn người dùng">
            {users.map((user) => {
              const isActive = user.id === activeUser.id;
              return (
                <button
                  key={user.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`user-pill-btn ${isActive ? 'active' : ''}`}
                  onClick={() => handleSwitchUser(user.id)}
                >
                  <span>{user.avatar}</span>
                  <span className="user-pill-name">{user.name}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="user-edit-chip"
            onClick={() => setShowUserModal(true)}
            aria-label="Đổi tên người dùng"
          >
            <Pencil size={13} />
            <span>Đổi tên</span>
          </button>
        </div>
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
            activeUserName={activeUser.name}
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

      {/* Modals */}
      {editingTx && (
        <EditTransactionModal
          transaction={editingTx}
          onClose={() => setEditingTx(null)}
          onSave={handleUpdateTransaction}
          onDelete={handleDeleteTransaction}
        />
      )}

      {showUserModal && (
        <UserProfileModal
          users={users}
          activeUserId={activeUser.id}
          onSelectUser={handleSwitchUser}
          onUpdateUsers={handleUpdateUsers}
          onClose={() => setShowUserModal(false)}
        />
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
