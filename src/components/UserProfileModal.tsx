import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import type { UserProfile } from '../types';
import { summarizeTransactions } from '../utils/analytics';
import { formatCurrency } from '../utils/format';
import { loadUserTransactions } from '../utils/storage';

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
          <h3 className="sheet-title">Chuyển tài khoản & Đổi tên</h3>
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
          Mỗi tài khoản có sổ thu chi, thống kê và lịch sử hoàn toàn riêng biệt. Chạm để chuyển tài khoản hoặc bấm biểu tượng bút để đổi tên.
        </p>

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
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      background: `${user.color}22`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 22,
                      flexShrink: 0,
                    }}
                  >
                    {user.avatar}
                  </div>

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
                      title="Đổi tên người dùng"
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                </div>

                {isEditing && (
                  <div style={{ marginTop: 10 }}>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        marginBottom: 6,
                        fontWeight: 600,
                      }}
                    >
                      Chọn biểu tượng:
                    </div>
                    <div className="chips-scroll">
                      {AVATAR_OPTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          className={`chip ${user.avatar === emoji ? 'active-blue' : ''}`}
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
