import type { CSSProperties } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Cloud,
  CloudOff,
  History,
  Pencil,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { AppPhotoModal } from './components/AppPhotoModal';
import { AvatarBadge } from './components/AvatarBadge';
import { BackupTab } from './components/BackupTab';
import { CompareTab } from './components/CompareTab';
import { DailyLedgerTab } from './components/DailyLedgerTab';
import { EditTransactionModal } from './components/EditTransactionModal';
import { HistoryTab } from './components/HistoryTab';
import { UserProfileModal } from './components/UserProfileModal';
import type {
  CloudWorkspaceState,
  ImportMode,
  SyncStatus,
  TabKey,
  Transaction,
  TransactionType,
  UserProfile,
} from './types';
import { getCurrentTimeStr, getTodayDateStr } from './utils/date';
import {
  DEFAULT_APP_ICON,
  DEFAULT_APP_PHOTO,
  applyCloudWorkspaceState,
  buildCloudWorkspaceState,
  createTransactionId,
  loadActiveUserId,
  loadAppIcon,
  loadAppPhoto,
  loadAppPhotoUpdatedAt,
  loadDeletedIds,
  loadLastSyncAt,
  loadSyncCode,
  loadUserLastBackupAt,
  loadUserTransactions,
  loadUsers,
  mergeTransactions,
  saveActiveUserId,
  saveAppIcon,
  saveAppPhoto,
  saveAppPhotoUpdatedAt,
  saveDeletedIds,
  saveLastSyncAt,
  saveSyncCode,
  saveUserLastBackupAt,
  saveUserTransactions,
  saveUsers,
  saveUsersUpdatedAt,
} from './utils/storage';
import { normalizeSyncCode } from './utils/sync';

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
    title: 'Đồng bộ & Sao lưu',
    subtitle: 'Tự động đồng bộ thiết bị & sao lưu JSON',
  },
};

function getInitialSyncCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeSyncCode(params.get('sync') ?? '');
    if (fromUrl.length >= 4) {
      saveSyncCode(fromUrl);
      return fromUrl;
    }
  } catch {
    // Ignore URL query parse issues
  }
  return loadSyncCode();
}

export default function App() {
  const [users, setUsers] = useState<UserProfile[]>(() => loadUsers());
  const [appPhoto, setAppPhoto] = useState<string>(() => loadAppPhoto());
  const [appIcon, setAppIcon] = useState<string>(() => loadAppIcon());
  const [appPhotoUpdatedAt, setAppPhotoUpdatedAt] = useState<number>(() =>
    loadAppPhotoUpdatedAt()
  );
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
  const [syncCode, setSyncCode] = useState<string>(() => getInitialSyncCode());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    getInitialSyncCode() ? 'syncing' : 'disabled'
  );
  const [syncError, setSyncError] = useState('');
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(() => loadLastSyncAt());
  const [localChangeTick, setLocalChangeTick] = useState(0);

  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const activeUser = users.find((u) => u.id === activeUserId) ?? users[0];

  // Keep refs fresh for async sync callbacks without re-creating timers
  const usersRef = useRef(users);
  const activeUserIdRef = useRef(activeUserId);
  const transactionsRef = useRef(transactions);
  const syncCodeRef = useRef(syncCode);
  const syncingRef = useRef(false);

  usersRef.current = users;
  activeUserIdRef.current = activeUserId;
  transactionsRef.current = transactions;
  syncCodeRef.current = syncCode;

  useEffect(() => {
    saveUsers(users);
  }, [users]);

  useEffect(() => {
    saveAppPhoto(appPhoto);
    saveAppIcon(appIcon);

    const hasCustomIcon = appPhoto !== DEFAULT_APP_PHOTO && appIcon !== DEFAULT_APP_ICON;
    const versionTag = appPhotoUpdatedAt || Date.now();

    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      iconLink.href = hasCustomIcon ? appIcon : '/icon-192.png?v=3';
    }

    const appleTouchLink = document.querySelector<HTMLLinkElement>(
      'link[rel="apple-touch-icon"]'
    );
    if (appleTouchLink) {
      if (!hasCustomIcon) {
        appleTouchLink.href = '/apple-touch-icon.png?v=3';
      } else if (syncCode.length >= 4) {
        appleTouchLink.href = `/api/icon?code=${encodeURIComponent(syncCode)}&v=${versionTag}&size=180`;
      } else {
        appleTouchLink.href = appIcon;
      }
    }

    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifestLink) {
      manifestLink.href =
        syncCode.length >= 4
          ? `/api/manifest?code=${encodeURIComponent(syncCode)}&v=${versionTag}`
          : '/manifest.webmanifest';
    }
  }, [appPhoto, appIcon, appPhotoUpdatedAt, syncCode]);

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

  const performSync = useCallback(async (notifyOnSuccess = false) => {
    const code = syncCodeRef.current;
    if (!code || code.length < 4) {
      setSyncStatus('disabled');
      setSyncError('');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      setSyncError('Thiết bị đang ngoại tuyến. Dữ liệu sẽ tự đồng bộ khi có mạng.');
      return;
    }

    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncStatus('syncing');

    try {
      // Flush current active user's latest transactions before building cloud payload
      saveUserTransactions(activeUserIdRef.current, transactionsRef.current);
      const localState = buildCloudWorkspaceState(usersRef.current);

      const response = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, state: localState }),
      });

      const rawText = await response.text();
      let payload: {
        ok?: boolean;
        configured?: boolean;
        state?: CloudWorkspaceState;
        error?: string;
      } = {};
      try {
        payload = JSON.parse(rawText) as typeof payload;
      } catch {
        payload = {
          ok: false,
          error: `Máy chủ trả về mã ${response.status} (không phải JSON). Hãy kiểm tra Logs trên Vercel.`,
        };
      }

      if (!response.ok || !payload.ok || !payload.state) {
        if (payload.configured === false || response.status === 503) {
          setSyncStatus('unconfigured');
          setSyncError(
            payload.error || 'Chưa kết nối Upstash Redis trong Vercel Storage.'
          );
        } else {
          setSyncStatus('error');
          setSyncError(payload.error || 'Không thể đồng bộ lúc này.');
        }
        return;
      }

      applyCloudWorkspaceState(payload.state);
      setUsers(payload.state.users);
      if (payload.state.appPhoto) {
        setAppPhoto(payload.state.appPhoto);
      }
      if (payload.state.appIcon) {
        setAppIcon(payload.state.appIcon);
      }
      if (typeof payload.state.appPhotoUpdatedAt === 'number') {
        setAppPhotoUpdatedAt(payload.state.appPhotoUpdatedAt);
      }
      const mergedActiveTxs =
        payload.state.transactionsByUser?.[activeUserIdRef.current] ?? [];
      setTransactions(mergedActiveTxs);

      const nowIso = new Date().toISOString();
      setLastSyncAt(nowIso);
      saveLastSyncAt(nowIso);
      setSyncStatus('synced');
      setSyncError('');

      if (notifyOnSuccess) {
        showToast('Đã đồng bộ dữ liệu giữa các thiết bị');
      }
    } catch {
      setSyncStatus(
        typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error'
      );
      setSyncError('Không kết nối được tới máy chủ đồng bộ (/api/sync).');
    } finally {
      syncingRef.current = false;
    }
  }, []);

  // Immediate sync on mount / syncCode change + 15s polling + focus/online wakeups
  useEffect(() => {
    if (!syncCode || syncCode.length < 4) {
      setSyncStatus('disabled');
      setSyncError('');
      return;
    }

    void performSync(false);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void performSync(false);
      }
    }, 15000);

    const handleWakeup = () => {
      if (document.visibilityState === 'visible') {
        void performSync(false);
      }
    };

    window.addEventListener('focus', handleWakeup);
    window.addEventListener('online', handleWakeup);
    document.addEventListener('visibilitychange', handleWakeup);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleWakeup);
      window.removeEventListener('online', handleWakeup);
      document.removeEventListener('visibilitychange', handleWakeup);
    };
  }, [syncCode, performSync]);

  // Debounced auto-push whenever local data changes
  useEffect(() => {
    if (localChangeTick === 0) return;
    if (!syncCode || syncCode.length < 4) return;

    const timer = window.setTimeout(() => {
      void performSync(false);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [localChangeTick, syncCode, performSync]);

  const markLocalChanged = () => {
    setLocalChangeTick((t) => t + 1);
  };

  const handleSaveSyncCode = (nextCode: string) => {
    saveSyncCode(nextCode);
    setSyncCode(nextCode);
    if (!nextCode) {
      setSyncStatus('disabled');
      setSyncError('');
      showToast('Đã tắt đồng bộ đám mây');
    } else {
      showToast(`Đã bật đồng bộ với mã "${nextCode}"`);
    }
  };

  const handleSwitchUser = (nextUserId: string) => {
    if (nextUserId === activeUserId) return;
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
    saveUsersUpdatedAt(Date.now());
    setUsers(updatedUsers);
    markLocalChanged();
    showToast('Đã cập nhật tài khoản');
  };

  const handleChangeAppPhoto = (nextPhotoUrl: string, nextIconUrl: string) => {
    const now = Date.now();
    saveAppPhotoUpdatedAt(now);
    setAppPhotoUpdatedAt(now);
    setAppPhoto(nextPhotoUrl);
    setAppIcon(nextIconUrl);
    markLocalChanged();
    showToast('Đã cập nhật ảnh chính, ảnh nền & icon app');
  };

  const handleResetAppPhoto = () => {
    const now = Date.now();
    saveAppPhotoUpdatedAt(now);
    setAppPhotoUpdatedAt(now);
    setAppPhoto(DEFAULT_APP_PHOTO);
    setAppIcon(DEFAULT_APP_ICON);
    markLocalChanged();
    showToast('Đã khôi phục ảnh & icon mặc định');
  };

  const handleAddTransaction = (payload: {
    type: TransactionType;
    title: string;
    amount: number;
    category: string;
    date: string;
    note?: string;
  }) => {
    const now = Date.now();
    const newTx: Transaction = {
      id: createTransactionId(),
      type: payload.type,
      title: payload.title,
      amount: payload.amount,
      category: payload.category,
      date: payload.date,
      time: getCurrentTimeStr(),
      note: payload.note,
      createdAt: now,
      updatedAt: now,
    };

    setTransactions((prev) => [newTx, ...prev]);
    markLocalChanged();
    showToast(
      payload.type === 'expense'
        ? `Đã lưu khoản chi "${payload.title}" (${activeUser.name})`
        : `Đã lưu thu nhập "${payload.title}" (${activeUser.name})`
    );
  };

  const handleUpdateTransaction = (updated: Transaction) => {
    const stamped: Transaction = { ...updated, updatedAt: Date.now() };
    setTransactions((prev) =>
      prev.map((tx) => (tx.id === stamped.id ? stamped : tx))
    );
    setEditingTx(null);
    markLocalChanged();
    showToast('Đã cập nhật giao dịch');
  };

  const handleDeleteTransaction = (id: string) => {
    const deleted = loadDeletedIds();
    deleted[id] = Date.now();
    saveDeletedIds(deleted);

    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    if (editingTx?.id === id) setEditingTx(null);
    markLocalChanged();
    showToast('Đã xóa giao dịch');
  };

  const handleImportTransactions = (imported: Transaction[], mode: ImportMode) => {
    const now = Date.now();
    const stampedImported = imported.map((tx) => ({
      ...tx,
      updatedAt: Math.max(tx.updatedAt ?? tx.createdAt, now),
    }));

    if (mode === 'replace') {
      const deleted = loadDeletedIds();
      const incomingIds = new Set(stampedImported.map((tx) => tx.id));
      for (const oldTx of transactions) {
        if (!incomingIds.has(oldTx.id)) {
          deleted[oldTx.id] = now;
        }
      }
      saveDeletedIds(deleted);
      setTransactions(stampedImported);
      markLocalChanged();
      showToast(`Đã khôi phục ${stampedImported.length} giao dịch cho ${activeUser.name}`);
      return;
    }

    const result = mergeTransactions(transactions, stampedImported);
    setTransactions(result.merged);
    markLocalChanged();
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
    const now = Date.now();
    const deleted = loadDeletedIds();
    for (const tx of transactions) {
      deleted[tx.id] = now;
    }
    saveDeletedIds(deleted);
    setTransactions([]);
    markLocalChanged();
    showToast(`Đã xóa dữ liệu của ${activeUser.name}`);
  };

  const header = TAB_TITLES[activeTab];

  const syncChipMeta = (() => {
    if (syncStatus === 'synced') return { label: 'Đã đồng bộ', color: 'var(--ios-green)' };
    if (syncStatus === 'syncing') return { label: 'Đang đồng bộ', color: 'var(--ios-blue)' };
    if (syncStatus === 'offline') return { label: 'Ngoại tuyến', color: 'var(--ios-orange)' };
    if (syncStatus === 'unconfigured') return { label: 'Cài Redis', color: 'var(--ios-orange)' };
    if (syncStatus === 'error') return { label: 'Lỗi sync', color: 'var(--ios-red)' };
    return { label: 'Đồng bộ', color: 'var(--text-secondary)' };
  })();

  return (
    <div
      className="app-shell"
      style={{ '--app-wallpaper': `url("${appPhoto}")` } as CSSProperties}
    >
      {/* Top iOS Navigation Bar + User Switcher */}
      <header className="ios-navbar">
        <div className="ios-navbar-top">
          <div className="app-brand-wrap">
            <button
              type="button"
              className="app-brand-thumb-btn"
              onClick={() => setShowPhotoModal(true)}
              aria-label="Xem hoặc đổi ảnh chính của ứng dụng"
            >
              <img src={appPhoto} alt="Ảnh chính" className="app-brand-thumb" />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="ios-navbar-title">
                {header.title} · {activeUser.name}
              </h1>
              <div className="ios-navbar-subtitle">{header.subtitle}</div>
            </div>
          </div>

          <button
            type="button"
            className="user-edit-chip"
            onClick={() => {
              if (activeTab === 'backup' && syncCode) {
                void performSync(true);
              } else {
                setActiveTab('backup');
              }
            }}
            style={{ color: syncChipMeta.color }}
            aria-label="Trạng thái đồng bộ và sao lưu"
          >
            {syncStatus === 'syncing' ? (
              <RefreshCw size={14} />
            ) : syncCode ? (
              <Cloud size={14} />
            ) : (
              <CloudOff size={14} />
            )}
            <span>{syncChipMeta.label}</span>
          </button>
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
                  <AvatarBadge avatar={user.avatar} name={user.name} size={20} radius={999} />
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
            appPhoto={appPhoto}
            transactions={transactions}
            lastBackupAt={lastBackupAt}
            syncCode={syncCode}
            syncStatus={syncStatus}
            syncError={syncError}
            lastSyncAt={lastSyncAt}
            onOpenAppPhotoModal={() => setShowPhotoModal(true)}
            onSaveSyncCode={handleSaveSyncCode}
            onSyncNow={() => void performSync(true)}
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
          <span>Đồng bộ</span>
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

      {showPhotoModal && (
        <AppPhotoModal
          appPhoto={appPhoto}
          onChangePhoto={handleChangeAppPhoto}
          onResetPhoto={handleResetAppPhoto}
          onClose={() => setShowPhotoModal(false)}
        />
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
