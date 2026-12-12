import { useRef, useState } from 'react';
import { Camera, Check, Pencil, X } from 'lucide-react';
import type { UserProfile } from '../types';
import { summarizeTransactions } from '../utils/analytics';
import { formatCurrency } from '../utils/format';
import { compressImageFile, isImageValue } from '../utils/image';
import { loadUserTransactions } from '../utils/storage';
import { AvatarBadge } from './AvatarBadge';

interface UserProfileModalProps {
  users: UserProfile[];
  activeUserId: string;
  onSelectUser: (userId: string) => void;
  onUpdateUsers: (updated: UserProfile[]) => void;
  onClose: () => void;
}

const AVATAR_OPTIONS = ['🧑🏻', '🐝', '🦊', '🐱', '🐼', '🐰', '🌟', '💎'];

export function UserProfileModal({
  users,
  activeUserId,
  onSelectUser,
  onUpdateUsers,
  onClose,
}: UserProfileModalProps) {
  const [draftUsers, setDraftUsers] = useState<UserProfile[]>(users);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [photoTargetId, setPhotoTargetId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleNameChange = (id: string, nextName: string) => {
    setDraftUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, name: nextName } : u))
    );
  };

  const handleAvatarChange = (id: string, avatar: string) => {
    const updated = draftUsers.map((u) => (u.id === id ? { ...u, avatar } : u));
    setDraftUsers(updated);
    onUpdateUsers(updated);
  };

  const handlePickPhoto = (userId: string) => {
    setUploadError('');
    setPhotoTargetId(userId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = photoTargetId;
    e.target.value = '';
    if (!file || !targetId) return;

    try {
      const dataUrl = await compressImageFile(file, {
        maxSize: 220,
        quality: 0.85,
        squareCrop: true,
      });
      handleAvatarChange(targetId, dataUrl);
    } catch {
      setUploadError('Không thể tải ảnh đại diện này. Vui lòng chọn ảnh khác.');
    }
  };

  const commitUserEdits = () => {
    const cleaned = draftUsers.map((u, idx) => ({
      ...u,
      name: u.name.trim() || (idx === 0 ? 'An' : 'Bee'),
    }));
    setDraftUsers(cleaned);
    onUpdateUsers(cleaned);
    setEditingId(null);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 className="sheet-title">Tài khoản · Đổi tên & Ảnh đại diện</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <p
          style={{
            margin: '0 0 12px',
            fontSize: 13,
            color: 'var(--text-secondary)',
            lineHeight: 1.45,
          }}
        >
          Chạm vào tài khoản để chuyển sổ thu chi, hoặc bấm biểu tượng bút để đổi tên và chọn ảnh đại diện mới.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {uploadError && (
          <p style={{ color: 'var(--ios-red)', fontSize: 13, margin: '0 0 10px' }}>
            {uploadError}
          </p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {draftUsers.map((user) => {
            const isActive = user.id === activeUserId;
            const isEditing = editingId === user.id;
            const txs = loadUserTransactions(user.id);
            const summary = summarizeTransactions(txs);

            return (
              <div
                key={user.id}
                style={{
                  borderRadius: 16,
                  padding: 14,
                  background: isActive ? 'rgba(0, 122, 255, 0.08)' : 'var(--bg-input)',
                  border: isActive
                    ? '1.5px solid var(--ios-blue)'
                    : '1.5px solid transparent',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handlePickPhoto(user.id)}
                    aria-label={`Đổi ảnh đại diện của ${user.name}`}
                    title="Chạm để chọn ảnh đại diện"
                    style={{
                      position: 'relative',
                      padding: 0,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <AvatarBadge
                      avatar={user.avatar}
                      name={user.name}
                      size={46}
                      radius={14}
                      background={`${user.color}22`}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        right: -4,
                        bottom: -4,
                        width: 20,
                        height: 20,
                        borderRadius: 999,
                        background: 'var(--ios-blue)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '2px solid var(--bg-card)',
                      }}
                    >
                      <Camera size={10} />
                    </span>
                  </button>

                  <div
                    style={{ flex: 1, minWidth: 0, cursor: isEditing ? 'default' : 'pointer' }}
                    onClick={() => {
                      if (!isEditing) {
                        onSelectUser(user.id);
                        onClose();
                      }
                    }}
                  >
                    {isEditing ? (
                      <input
                        type="text"
                        className="ios-input"
                        value={user.name}
                        maxLength={24}
                        autoFocus
                        placeholder="Nhập tên người dùng..."
                        style={{ padding: '8px 10px', fontSize: 15, fontWeight: 700 }}
                        onChange={(e) => handleNameChange(user.id, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitUserEdits();
                          }
                        }}
                      />
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 16 }}>{user.name}</strong>
                          {isActive && (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: 'var(--ios-blue)',
                                background: 'rgba(0, 122, 255, 0.14)',
                                padding: '2px 7px',
                                borderRadius: 999,
                              }}
                            >
                              Đang xem
                            </span>
                          )}
                        </div>
                        <div
                          className="tabular"
                          style={{
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                            marginTop: 2,
                          }}
                        >
                          {txs.length} giao dịch · Chi: {formatCurrency(summary.expenseTotal)} · Thu:{' '}
                          {formatCurrency(summary.incomeTotal)}
                        </div>
                      </>
                    )}
                  </div>

                  {isEditing ? (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={commitUserEdits}
                      aria-label="Lưu tên"
                      style={{ background: 'var(--ios-green)', color: '#fff' }}
                    >
                      <Check size={17} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setEditingId(user.id)}
                      aria-label={`Đổi tên ${user.name}`}
                      title="Đổi tên và ảnh đại diện"
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                </div>

                {isEditing && (
                  <div style={{ marginTop: 10 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 8,
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          color: 'var(--text-secondary)',
                          fontWeight: 600,
                        }}
                      >
                        Chọn ảnh hoặc biểu tượng:
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePickPhoto(user.id)}
                        className="chip active-blue"
                        style={{ fontSize: 12, padding: '5px 10px' }}
                      >
                        <Camera size={13} />
                        <span>Chọn ảnh từ máy</span>
                      </button>
                    </div>
                    <div className="chips-scroll">
                      {AVATAR_OPTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          className={`chip ${
                            !isImageValue(user.avatar) && user.avatar === emoji
                              ? 'active-blue'
                              : ''
                          }`}
                          style={{ fontSize: 16, padding: '5px 10px' }}
                          onClick={() => handleAvatarChange(user.id, emoji)}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!isEditing && !isActive && (
                  <button
                    type="button"
                    className="primary-btn blue"
                    style={{ marginTop: 10, padding: '10px 12px', fontSize: 14 }}
                    onClick={() => {
                      onSelectUser(user.id);
                      onClose();
                    }}
                  >
                    Chuyển sang xem chi tiêu của {user.name}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
