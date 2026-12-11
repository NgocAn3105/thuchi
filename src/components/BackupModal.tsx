import { useRef, useState } from 'react';
import { Download, Smartphone, Trash2, Upload, X } from 'lucide-react';
import type { Transaction } from '../types';
import { exportBackupJson, parseImportJson } from '../utils/storage';

interface BackupModalProps {
  transactions: Transaction[];
  onClose: () => void;
  onImport: (imported: Transaction[]) => void;
  onClearAll: () => void;
}

export function BackupModal({
  transactions,
  onClose,
  onImport,
  onClearAll,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleExportJson = () => {
    const content = exportBackupJson(transactions);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `so-thu-chi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportJson(text);
      if (!parsed) {
        setErrorMsg('File sao lưu không hợp lệ.');
        return;
      }
      onImport(parsed);
      onClose();
    } catch {
      setErrorMsg('Không thể đọc file này.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 className="sheet-title">Cài đặt iPhone & Sao lưu</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        {/* iOS Install Guide */}
        <div
          style={{
            background: 'rgba(0, 122, 255, 0.09)',
            borderRadius: 14,
            padding: 14,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Smartphone size={18} color="var(--ios-blue)" />
            <strong style={{ fontSize: 14, color: 'var(--ios-blue)' }}>
              Cài ra Màn hình chính iPhone (iOS)
            </strong>
          </div>
          <ol
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13,
              lineHeight: 1.55,
              color: 'var(--text-primary)',
            }}
          >
            <li>Mở ứng dụng này bằng trình duyệt <strong>Safari</strong> trên iPhone.</li>
            <li>
              Bấm nút <strong>Chia sẻ (Share)</strong> hình ô vuông mũi tên lên ở thanh dưới.
            </li>
            <li>
              Chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong> → <strong>Thêm</strong>.
            </li>
          </ol>
        </div>

        {/* Backup & Restore */}
        <div className="field-group">
          <span className="field-label">
            Dữ liệu hiện có: {transactions.length} giao dịch (tự động lưu trên máy)
          </span>

          <button
            type="button"
            className="primary-btn blue"
            onClick={handleExportJson}
            disabled={transactions.length === 0}
            style={{ marginBottom: 8 }}
          >
            <Download size={17} />
            <span>Tải file sao lưu (.JSON)</span>
          </button>

          <button
            type="button"
            className="primary-btn"
            onClick={handleExportCsv}
            disabled={transactions.length === 0}
            style={{
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              marginBottom: 8,
            }}
          >
            <Download size={17} />
            <span>Xuất bảng tính Excel (.CSV)</span>
          </button>

          <button
            type="button"
            className="primary-btn"
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
            }}
          >
            <Upload size={17} />
            <span>Khôi phục từ file (.JSON)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          {errorMsg && (
            <p style={{ color: 'var(--ios-red)', fontSize: 13, margin: '6px 0 0' }}>
              {errorMsg}
            </p>
          )}
        </div>

        {/* Danger zone */}
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '0.5px solid var(--separator)' }}>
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
              Xóa toàn bộ dữ liệu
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
                  onClose();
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
      </div>
    </div>
  );
}
