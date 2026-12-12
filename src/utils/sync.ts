import type { CloudWorkspaceState, Transaction, UserProfile } from '../types.js';

function getTxTimestamp(tx: Transaction): number {
  return tx.updatedAt ?? tx.createdAt;
}

export function normalizeSyncCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '');
}

export function mergeCloudStates(
  base: CloudWorkspaceState | null,
  incoming: CloudWorkspaceState
): CloudWorkspaceState {
  if (!base) {
    return {
      version: 1,
      updatedAt: Math.max(incoming.updatedAt, Date.now()),
      users: incoming.users,
      userUpdatedAt: incoming.userUpdatedAt,
      appPhoto: incoming.appPhoto,
      appIcon: incoming.appIcon,
      appPhotoUpdatedAt: incoming.appPhotoUpdatedAt,
      transactionsByUser: incoming.transactionsByUser,
      deletedIds: incoming.deletedIds ?? {},
    };
  }

  // Merge deletion tombstones (keep latest deletion timestamp per tx ID)
  const deletedIds: Record<string, number> = { ...(base.deletedIds ?? {}) };
  for (const [txId, delAt] of Object.entries(incoming.deletedIds ?? {})) {
    if (typeof delAt === 'number' && delAt > (deletedIds[txId] ?? 0)) {
      deletedIds[txId] = delAt;
    }
  }

  // Choose newest user profile set
  const useIncomingUsers = incoming.userUpdatedAt >= base.userUpdatedAt;
  const users: UserProfile[] = useIncomingUsers ? incoming.users : base.users;
  const userUpdatedAt = Math.max(base.userUpdatedAt, incoming.userUpdatedAt);

  // Merge transactions per user ID
  const userIds = new Set<string>([
    ...users.map((u) => u.id),
    ...Object.keys(base.transactionsByUser ?? {}),
    ...Object.keys(incoming.transactionsByUser ?? {}),
  ]);

  const transactionsByUser: Record<string, Transaction[]> = {};

  for (const userId of userIds) {
    const byId = new Map<string, Transaction>();
    const combined = [
      ...(base.transactionsByUser?.[userId] ?? []),
      ...(incoming.transactionsByUser?.[userId] ?? []),
    ];

    for (const tx of combined) {
      const txTs = getTxTimestamp(tx);
      const deletedAt = deletedIds[tx.id];
      if (deletedAt !== undefined && deletedAt >= txTs) {
        continue;
      }

      const existing = byId.get(tx.id);
      if (!existing || txTs > getTxTimestamp(existing)) {
        byId.set(tx.id, tx);
      }
    }

    transactionsByUser[userId] = Array.from(byId.values()).sort(
      (a, b) => b.createdAt - a.createdAt
    );
  }

  // Choose newest app photo & square icon
  const basePhotoAt = base.appPhotoUpdatedAt ?? 0;
  const incomingPhotoAt = incoming.appPhotoUpdatedAt ?? 0;
  const useIncomingPhoto = incomingPhotoAt >= basePhotoAt;
  const appPhoto = useIncomingPhoto
    ? incoming.appPhoto ?? base.appPhoto
    : base.appPhoto ?? incoming.appPhoto;
  const appIcon = useIncomingPhoto
    ? incoming.appIcon ?? base.appIcon
    : base.appIcon ?? incoming.appIcon;
  const appPhotoUpdatedAt = Math.max(basePhotoAt, incomingPhotoAt);

  return {
    version: 1,
    updatedAt: Math.max(base.updatedAt, incoming.updatedAt, Date.now()),
    users,
    userUpdatedAt,
    appPhoto,
    appIcon,
    appPhotoUpdatedAt,
    transactionsByUser,
    deletedIds,
  };
}
