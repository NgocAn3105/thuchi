import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Cloud,
  CloudOff,
  Download,
  FileJson,
  Image as ImageIcon,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ImportMode, SyncStatus, Transaction } from '../types';
import { summarizeTransactions } from '../utils/analytics';
import { formatCurrency } from '../utils/format';
import {
  exportBackupJson,
  mergeTransactions,
  parseImportJson,
} from '../utils/storage';
import { normalizeSyncCode } from '../utils/sync';

interface BackupTabProps {
  activeUserName: string;
  appPhoto: string;
  transactions: Transaction[];
  lastBackupAt: string | null;
  syncCode: string;
  syncStatus: SyncStatus;
  syncError: string;
  lastSyncAt: string | null;
  onOpenAppPhotoModal: () => void;
  onSaveSyncCode: (nextCode: string) => void;
  onSyncNow: () => void;
  onBackupCreated: (isoTimestamp: string) => void;
  onImport: (imported: Transaction[], mode: ImportMode) => void;
  onClearAll: () => void;
  onNotify: (message: string) => void;
}

const SAMPLE_JSON_TEMPLATE = `[
  {
    "type": "expense",
    "title": "Ăn trưa",
    "amount": 50000,
    "category": "Ăn uống",
    "date": "${new Date().toISOString().slice(0, 10)}",
    "time": "12:00"
  },
  {
    "type": "income",
    "title": "Thưởng dự án",
    "amount": 1000000,
    "category": "Thưởng",
    "date": "${new Date().toISOString().slice(0, 10)}",
    "time": "17:30"
  }
]`;

function formatBackupTimeVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function BackupTab({
  activeUserName,
  appPhoto,
  transactions,
  lastBackupAt,
  syncCode,
  syncStatus,
  syncError,
  lastSyncAt,
  onOpenAppPhotoModal,
  onSaveSyncCode,
  onSyncNow,
  onBackupCreated,
  onImport,
  onClearAll,
  onNotify,
}: BackupTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draftSyncCode, setDraftSyncCode] = useState(syncCode);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [jsonText, setJsonText] = useState('');
  const [fileError, setFileError] = useState('');
  const [pendingFileItems, setPendingFileItems] = useState<{
    fileName: string;
    items: Transaction[];
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const summary = useMemo(() => summarizeTransactions(transactions), [transactions]);

  const parsedPasted = useMemo(() => {
    const trimmed = jsonText.trim();
    if (!trimmed) return { valid: null as Transaction[] | null, error: '' };
    const parsed = parseImportJson(trimmed);
    if (!parsed) {
      return {
        valid: null,
        error: 'Nội dung JSON chưa đúng định dạng. Vui lòng kiểm tra lại dấu ngoặc hoặc trường dữ liệu.',
      };
    }
    if (parsed.length === 0) {
      return {
        valid: null,
        error: 'Không tìm thấy giao dịch hợp lệ nào (cần có type, title, amount > 0, date YYYY-MM-DD).',
      };
    }
    return { valid: parsed, error: '' };
  }, [jsonText]);

  const previewItems = pendingFileItems?.items ?? parsedPasted.valid;
  const mergePreview = useMemo(() => {
    if (!previewItems) return null;
    if (importMode === 'replace') {
      return { addedCount: previewItems.length, skippedCount: 0 };
    }
    return mergeTransactions(transactions, previewItems);
  }, [previewItems, importMode, transactions]);

  const markBackupDone = () => {
    onBackupCreated(new Date().toISOString());
  };

  const handleExportJson = () => {
    const content = exportBackupJson(transactions, activeUserName);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const safeName = activeUserName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'user';
    const a = document.createElement('a');
    a.href = url;
    a.download = `so-thu-chi-${safeName}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    markBackupDone();
    onNotify(`Đã tải file sao lưu JSON của ${activeUserName}`);
  };

  const handleCopyJson = async () => {
    const content = exportBackupJson(transactions, activeUserName);
    try {
      await navigator.clipboard.writeText(content);
      markBackupDone();
      onNotify('Đã sao chép mã JSON vào bộ nhớ tạm');
    } catch {
      setJsonText(content);
      onNotify('Đã hiển thị mã JSON ở ô bên dưới để bạn sao chép');
    }
  };

  const handleExportCsv = () => {
    const header = ['Ngày', 'Giờ', 'Loại', 'Danh mục', 'Thông tin', 'Số tiền (VNĐ)', 'Ghi chú'];
    const rows = transactions.map((tx) => [
      tx.date,
      tx.time,
      tx.type === 'expense' ? 'Chi' : 'Thu',
      tx.category,
      `"${tx.title.replace(/"/g, '""')}"`,
      String(tx.amount),
      `"${(tx.note ?? '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `so-thu-chi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Đã xuất file Excel (.CSV)');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    setPendingFileItems(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportJson(text);
      if (!parsed || parsed.length === 0) {
        setFileError('File JSON không hợp lệ hoặc không có giao dịch nào.');
        return;
      }
      setPendingFileItems({ fileName: file.name, items: parsed });
      setJsonText('');
    } catch {
      setFileError('Không thể đọc file này.');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyImport = () => {
    if (!previewItems || previewItems.length === 0) return;
    onImport(previewItems, importMode);
    setPendingFileItems(null);
    setJsonText('');
    setFileError('');
  };

  const normalizedDraft = normalizeSyncCode(draftSyncCode);

  const handleEnableSync = (e: React.FormEvent) => {
    e.preventDefault();
    if (normalizedDraft.length < 4) {
      onNotify('Mã đồng bộ cần ít nhất 4 ký tự (chữ hoặc số)');
      return;
    }
    setDraftSyncCode(normalizedDraft);
    onSaveSyncCode(normalizedDraft);
  };

  const handleGenerateSyncCode = () => {
    const randomPart = Math.random().toString(36).slice(2, 6);
    const suggested = `an-bee-${randomPart}`;
    setDraftSyncCode(suggested);
  };

  const syncStatusLabel: Record<SyncStatus, { text: string; color: string }> = {
    disabled: { text: 'Chưa bật đồng bộ', color: 'var(--text-tertiary)' },
    syncing: { text: 'Đang đồng bộ...', color: 'var(--ios-blue)' },
    synced: { text: 'Đã đồng bộ tự động', color: 'var(--ios-green)' },
    offline: { text: 'Đang ngoại tuyến (chờ có mạng)', color: 'var(--ios-orange)' },
    unconfigured: { text: 'Chưa kết nối Upstash Redis trên Vercel', color: 'var(--ios-orange)' },
    error: { text: 'Lỗi đồng bộ', color: 'var(--ios-red)' },
  };
  const currentSyncBadge = syncStatusLabel[syncStatus];

  return (
    <>
      {/* Cloud Auto-Sync Card */}
      <div className="ios-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {syncCode ? (
              <Cloud size={18} color={currentSyncBadge.color} />
            ) : (
              <CloudOff size={18} color="var(--text-tertiary)" />
            )}
            <h2 className="section-title" style={{ margin: 0 }}>
              Đồng bộ giữa các thiết bị
            </h2>
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: currentSyncBadge.color,
              textAlign: 'right',
            }}
          >
            {currentSyncBadge.text}
          </span>
        </div>

        <p
          style={{
            margin: '0 0 10px',
            fontSize: 13,
            color: 'var(--text-secondary)',
            lineHeight: 1.45,
          }}
        >
          Nhập cùng một <strong>Mã đồng bộ</strong> trên điện thoại của An, Bee và máy tính. Mọi khoản thu chi & tên tài khoản sẽ tự động đồng bộ qua lại theo thời gian thực.
        </p>

        <form onSubmit={handleEnableSync}>
          <div className="field-group" style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="field-label" htmlFor="sync-code-input">
                Mã đồng bộ dùng chung
              </label>
              <button
                type="button"
                onClick={handleGenerateSyncCode}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--ios-blue)',
                  fontSize: 12,
                  fontWeight: 600,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                Tạo mã ngẫu nhiên
              </button>
            </div>
            <input
              id="sync-code-input"
              type="text"
              className="ios-input"
              placeholder="VD: an-bee-2026 (tối thiểu 4 ký tự)"
              value={draftSyncCode}
              onChange={(e) => setDraftSyncCode(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button
              type="submit"
              className="primary-btn blue"
              disabled={normalizedDraft.length < 4}
              style={{ flex: 1, padding: '11px 12px', fontSize: 14 }}
            >
              <Cloud size={16} />
              <span>{syncCode ? 'Cập nhật mã & Đồng bộ' : 'Bật đồng bộ tự động'}</span>
            </button>

            {syncCode && (
              <button
                type="button"
                className="primary-btn"
                onClick={onSyncNow}
                disabled={syncStatus === 'syncing'}
                style={{
                  width: 'auto',
                  padding: '11px 12px',
                  fontSize: 14,
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                }}
                aria-label="Đồng bộ ngay"
              >
                <RefreshCw size={16} />
              </button>
            )}
          </div>
        </form>

        {syncCode && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginTop: 4,
            }}
          >
            <span>
              Mã đang dùng: <strong>{syncCode}</strong>
              {lastSyncAt ? ` · Lúc ${formatBackupTimeVi(lastSyncAt)}` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setDraftSyncCode('');
                onSaveSyncCode('');
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--ios-red)',
                fontSize: 12,
                fontWeight: 600,
                padding: 0,
                cursor: 'pointer',
              }}
            >
              Tắt đồng bộ
            </button>
          </div>
        )}

        {syncError && (
          <div
            style={{
              marginTop: 10,
              padding: 10,
              borderRadius: 12,
              background: 'rgba(255, 149, 0, 0.12)',
              fontSize: 12.5,
              lineHeight: 1.5,
              color: 'var(--text-primary)',
            }}
          >
            <strong style={{ color: 'var(--ios-orange)' }}>{syncError}</strong>
            {syncStatus === 'unconfigured' && (
              <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                <li>Mở trang dự án trên <strong>Vercel Dashboard</strong> → tab <strong>Storage</strong>.</li>
                <li>Chọn <strong>Create Database</strong> → <strong>Upstash</strong> (Redis) → kết nối vào project.</li>
                <li>Vào tab <strong>Deployments</strong> → <strong>Redeploy</strong> là xong!</li>
              </ol>
            )}
          </div>
        )}
      </div>

      {/* Status & Export Backup */}
      <div className="ios-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <h2 className="section-title" style={{ margin: 0 }}>
            Sao lưu dữ liệu · {activeUserName}
          </h2>
          <span
            className="tabular"
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--ios-blue)',
              background: 'rgba(0, 122, 255, 0.12)',
              padding: '4px 9px',
              borderRadius: 999,
            }}
          >
            {transactions.length} giao dịch
          </span>
        </div>

        <div
          style={{
            background: 'var(--bg-input)',
            borderRadius: 12,
            padding: '10px 12px',
            marginBottom: 12,
            fontSize: 13,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Tổng thu đã lưu:</span>
            <strong className="tabular" style={{ color: 'var(--ios-green)' }}>
              +{formatCurrency(summary.incomeTotal)}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Tổng chi đã lưu:</span>
            <strong className="tabular" style={{ color: 'var(--ios-red)' }}>
              -{formatCurrency(summary.expenseTotal)}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Sao lưu gần nhất:</span>
            <strong className="tabular">
              {lastBackupAt ? formatBackupTimeVi(lastBackupAt) : 'Chưa sao lưu'}
            </strong>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            className="primary-btn blue"
            onClick={handleExportJson}
            disabled={transactions.length === 0}
          >
            <Download size={17} />
            <span>Tải file sao lưu (.JSON)</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="primary-btn"
              onClick={handleCopyJson}
              disabled={transactions.length === 0}
              style={{
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontSize: 14,
                padding: '12px 10px',
              }}
            >
              <ClipboardCopy size={16} />
              <span>Copy mã JSON</span>
            </button>

            <button
              type="button"
              className="primary-btn"
              onClick={handleExportCsv}
              disabled={transactions.length === 0}
              style={{
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontSize: 14,
                padding: '12px 10px',
              }}
            >
              <Download size={16} />
              <span>Xuất Excel (.CSV)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Restore / Add Lost Data via JSON */}
      <div className="ios-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <FileJson size={18} color="var(--ios-blue)" />
          <h2 className="section-title" style={{ margin: 0 }}>
            Khôi phục / Thêm dữ liệu bằng JSON
          </h2>
        </div>
        <p
          style={{
            margin: '0 0 12px',
            fontSize: 13,
            color: 'var(--text-secondary)',
            lineHeight: 1.45,
          }}
        >
          Dùng khi lỡ xóa dữ liệu trình duyệt, chuyển sang iPhone mới, hoặc muốn thêm lại các khoản đã lưu từ file JSON.
        </p>

        {/* Import Mode Segmented Control */}
        <div className="field-group">
          <span className="field-label">Chế độ nhập dữ liệu</span>
          <div className="ios-segmented">
            <button
              type="button"
              className={`ios-seg-btn ${importMode === 'merge' ? 'active' : ''}`}
              onClick={() => setImportMode('merge')}
            >
              Gộp thêm (Giữ cũ)
            </button>
            <button
              type="button"
              className={`ios-seg-btn ${importMode === 'replace' ? 'active' : ''}`}
              onClick={() => setImportMode('replace')}
            >
              Thay thế toàn bộ
            </button>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
            {importMode === 'merge'
              ? 'Thêm các giao dịch chưa có vào sổ hiện tại, tự động bỏ qua giao dịch trùng ID.'
              : 'Thay thế toàn bộ dữ liệu hiện tại trên máy bằng dữ liệu trong JSON.'}
          </span>
        </div>

        {/* Option 1: Upload JSON file */}
        <div className="field-group">
          <span className="field-label">Cách 1: Chọn file sao lưu (.JSON)</span>
          <button
            type="button"
            className="primary-btn"
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: 'rgba(0, 122, 255, 0.12)',
              color: 'var(--ios-blue)',
            }}
          >
            <Upload size={17} />
            <span>Chọn file .JSON từ máy / iCloud</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json,text/plain"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          {fileError && (
            <p style={{ color: 'var(--ios-red)', fontSize: 13, margin: '4px 0 0' }}>
              {fileError}
            </p>
          )}
        </div>

        {/* Option 2: Paste JSON text */}
        <div className="field-group" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="field-label" htmlFor="json-paste-area">
              Cách 2: Dán trực tiếp mã JSON
            </label>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => {
                  setPendingFileItems(null);
                  setJsonText(SAMPLE_JSON_TEMPLATE);
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--ios-blue)',
                  fontSize: 12,
                  fontWeight: 600,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                Xem mẫu JSON
              </button>
              {(jsonText || pendingFileItems) && (
                <button
                  type="button"
                  onClick={() => {
                    setJsonText('');
                    setPendingFileItems(null);
                    setFileError('');
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--ios-red)',
                    fontSize: 12,
                    fontWeight: 600,
                    padding: 0,
                    cursor: 'pointer',
                  }}
                >
                  Xóa trắng
                </button>
              )}
            </div>
          </div>

          <textarea
            id="json-paste-area"
            className="ios-input ios-textarea"
            rows={5}
            placeholder='Dán nội dung file backup .json hoặc danh sách [{"type":"expense","title":"...","amount":50000,"date":"2026-12-11"}] tại đây...'
            value={jsonText}
            onChange={(e) => {
              setPendingFileItems(null);
              setFileError('');
              setJsonText(e.target.value);
            }}
          />
          {parsedPasted.error && (
            <p style={{ color: 'var(--ios-red)', fontSize: 13, margin: '4px 0 0' }}>
              {parsedPasted.error}
            </p>
          )}
        </div>

        {/* Preview & Apply Button */}
        {previewItems && mergePreview && (
          <div
            style={{
              background: 'rgba(52, 199, 89, 0.12)',
              borderRadius: 12,
              padding: 12,
              marginBottom: 10,
              fontSize: 13,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--ios-green)', marginBottom: 4 }}>
              <CheckCircle2 size={16} />
              <span>
                {pendingFileItems
                  ? `File "${pendingFileItems.fileName}" hợp lệ`
                  : 'Mã JSON hợp lệ'}
              </span>
            </div>
            <div style={{ color: 'var(--text-primary)', lineHeight: 1.5 }}>
              Tìm thấy <strong>{previewItems.length}</strong> giao dịch.{' '}
              {importMode === 'merge' ? (
                <>
                  Sẽ thêm mới <strong>{mergePreview.addedCount}</strong> khoản
                  {mergePreview.skippedCount > 0
                    ? ` (bỏ qua ${mergePreview.skippedCount} khoản đã có)`
                    : ''}
                  .
                </>
              ) : (
                <>Sẽ thay thế toàn bộ dữ liệu hiện tại bằng {previewItems.length} khoản này.</>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          className="primary-btn income"
          disabled={!previewItems || previewItems.length === 0 || (importMode === 'merge' && mergePreview?.addedCount === 0)}
          onClick={handleApplyImport}
        >
          <Upload size={17} />
          <span>
            {importMode === 'merge'
              ? 'Xác nhận thêm dữ liệu từ JSON'
              : 'Xác nhận khôi phục toàn bộ'}
          </span>
        </button>
      </div>

      {/* App Photo & Wallpaper Card */}
      <div className="ios-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img
            src={appPhoto}
            alt="Ảnh app hiện tại"
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              objectFit: 'cover',
              flexShrink: 0,
              border: '1px solid var(--separator)',
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 className="section-title" style={{ margin: '0 0 3px' }}>
              Ảnh chính & Ảnh nền app
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Đổi ảnh hiển thị ở đầu app & hình nền (tự động đồng bộ giữa các máy).
            </div>
          </div>
        </div>
        <button
          type="button"
          className="primary-btn"
          onClick={onOpenAppPhotoModal}
          style={{
            marginTop: 12,
            background: 'rgba(0, 122, 255, 0.12)',
            color: 'var(--ios-blue)',
            padding: '11px 12px',
            fontSize: 14,
          }}
        >
          <ImageIcon size={16} />
          <span>Thay đổi ảnh app</span>
        </button>
      </div>

      {/* iOS Home Screen Guide */}
      <div className="ios-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Smartphone size={18} color="var(--ios-blue)" />
          <h2 className="section-title" style={{ margin: 0 }}>
            Cài lên Màn hình chính iPhone
          </h2>
        </div>
        <ol
          style={{
            margin: 0,
            paddingLeft: 18,
            fontSize: 13,
            lineHeight: 1.6,
            color: 'var(--text-secondary)',
          }}
        >
          <li>Mở web app này bằng trình duyệt <strong>Safari</strong> trên iPhone.</li>
          <li>
            Bấm nút <strong>Chia sẻ (Share)</strong> hình ô vuông mũi tên lên ở thanh dưới.
          </li>
          <li>
            Chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong> → <strong>Thêm</strong>.
          </li>
        </ol>
      </div>

      {/* Danger Zone */}
      <div className="ios-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <ShieldAlert size={18} color="var(--ios-red)" />
          <h2 className="section-title" style={{ margin: 0, color: 'var(--ios-red)' }}>
            Quản lý dữ liệu
          </h2>
        </div>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            disabled={transactions.length === 0}
            style={{
              width: '100%',
              border: 'none',
              borderRadius: 12,
              padding: 12,
              background: 'rgba(255, 59, 48, 0.1)',
              color: 'var(--ios-red)',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              opacity: transactions.length === 0 ? 0.45 : 1,
            }}
          >
            <Trash2 size={16} />
            Xóa toàn bộ dữ liệu trên máy
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              style={{
                flex: 1,
                border: 'none',
                borderRadius: 12,
                padding: 12,
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                onClearAll();
                setConfirmClear(false);
              }}
              style={{
                flex: 1,
                border: 'none',
                borderRadius: 12,
                padding: 12,
                background: 'var(--ios-red)',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Xác nhận xóa hết
            </button>
          </div>
        )}
      </div>
    </>
  );
}
