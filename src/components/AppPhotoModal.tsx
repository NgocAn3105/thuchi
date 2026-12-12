import { useRef, useState } from 'react';
import { ImagePlus, RotateCcw, X } from 'lucide-react';
import { compressImageFile } from '../utils/image';
import { DEFAULT_APP_PHOTO } from '../utils/storage';

interface AppPhotoModalProps {
  appPhoto: string;
  onChangePhoto: (nextPhotoUrl: string) => void;
  onResetPhoto: () => void;
  onClose: () => void;
}

export function AppPhotoModal({
  appPhoto,
  onChangePhoto,
  onResetPhoto,
  onClose,
}: AppPhotoModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const isCustom = appPhoto !== DEFAULT_APP_PHOTO;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLoading(true);
    try {
      const dataUrl = await compressImageFile(file, {
        maxSize: 960,
        quality: 0.82,
      });
      onChangePhoto(dataUrl);
      onClose();
    } catch {
      setErrorMsg('Không thể xử lý ảnh này. Vui lòng thử ảnh khác.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ paddingBottom: 'calc(24px + var(--safe-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 className="sheet-title">Ảnh chính & Ảnh nền app</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <img
          src={appPhoto}
          alt="Ảnh chính Sổ Thu Chi"
          style={{
            width: '100%',
            maxHeight: '55dvh',
            objectFit: 'contain',
            borderRadius: 20,
            display: 'block',
            margin: '0 auto 14px',
            background: 'var(--bg-input)',
          }}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {errorMsg && (
          <p style={{ color: 'var(--ios-red)', fontSize: 13, margin: '0 0 10px' }}>
            {errorMsg}
          </p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            className="primary-btn blue"
            disabled={loading}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus size={18} />
            <span>{loading ? 'Đang xử lý ảnh...' : 'Chọn ảnh mới từ máy / iPhone'}</span>
          </button>

          {isCustom && (
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onResetPhoto();
                onClose();
              }}
              style={{
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
              }}
            >
              <RotateCcw size={17} />
              <span>Khôi phục ảnh mặc định</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
