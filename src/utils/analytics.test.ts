import { describe, expect, it } from 'vitest';
import type { CloudWorkspaceState, Transaction } from '../types';
import {
  getCategoryBreakdown,
  getDailySeries,
  getMonthWeekSeries,
  groupTransactionsByDate,
  summarizeDay,
  summarizeRange,
} from './analytics';
import {
  addDays,
  addMonths,
  formatDateLabelVi,
  formatShortDateVi,
  getMonthBounds,
  getWeekBounds,
} from './date';
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumberInput,
  parseAmountInput,
} from './format';
import { isImageValue } from './image';
import {
  DEFAULT_APP_ICON,
  DEFAULT_APP_PHOTO,
  DEFAULT_USERS,
  applyCloudWorkspaceState,
  buildCloudWorkspaceState,
  exportBackupJson,
  loadActiveUserId,
  loadAppIcon,
  loadAppPhoto,
  loadTransactions,
  loadUserLastBackupAt,
  loadUserTransactions,
  loadUsers,
  mergeTransactions,
  parseImportJson,
  saveActiveUserId,
  saveAppIcon,
  saveAppPhoto,
  saveTransactions,
  saveUserLastBackupAt,
  saveUserTransactions,
  saveUsers,
} from './storage';
import { mergeCloudStates, normalizeSyncCode } from './sync';

const SAMPLE_TXS: Transaction[] = [
  {
    id: '1',
    type: 'expense',
    title: 'Ăn sáng phở',
    amount: 55000,
    category: 'Ăn uống',
    date: '2026-12-11',
    time: '07:30',
    createdAt: 1000,
  },
  {
    id: '2',
    type: 'expense',
    title: 'Đổ xăng',
    amount: 95000,
    category: 'Di chuyển',
    date: '2026-12-11',
    time: '08:15',
    createdAt: 2000,
  },
  {
    id: '3',
    type: 'income',
    title: 'Lương tháng 12',
    amount: 15000000,
    category: 'Lương',
    date: '2026-12-11',
    time: '09:00',
    createdAt: 3000,
  },
  {
    id: '4',
    type: 'expense',
    title: 'Đi siêu thị',
    amount: 320000,
    category: 'Mua sắm',
    date: '2026-12-09',
    time: '18:45',
    createdAt: 4000,
  },
  {
    id: '5',
    type: 'income',
    title: 'Bán đồ cũ',
    amount: 500000,
    category: 'Khác',
    date: '2026-12-23',
    time: '14:00',
    createdAt: 5000,
  },
];

describe('date utilities', () => {
  it('computes Monday-to-Sunday week bounds correctly including Sunday', () => {
    // 2026-12-11 is Friday -> Mon 2026-12-07 to Sun 2026-12-13
    const fri = getWeekBounds('2026-12-11');
    expect(fri.start).toBe('2026-12-07');
    expect(fri.end).toBe('2026-12-13');
    expect(fri.days).toHaveLength(7);

    // 2026-12-13 is Sunday -> same week
    const sun = getWeekBounds('2026-12-13');
    expect(sun.start).toBe('2026-12-07');
    expect(sun.end).toBe('2026-12-13');
  });

  it('computes month bounds and leap-year February length', () => {
    expect(getMonthBounds('2026-12')).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
      daysCount: 31,
    });
    expect(getMonthBounds('2024-02').daysCount).toBe(29);
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('formats Vietnamese date labels', () => {
    expect(formatDateLabelVi('2026-12-11', '2026-12-11')).toBe('Hôm nay · 11/12/2026');
    expect(formatDateLabelVi('2026-12-10', '2026-12-11')).toBe('Hôm qua · 10/12/2026');
  });
});

describe('currency formatting and input parsing', () => {
  it('formats and parses Vietnamese currency input', () => {
    expect(formatNumberInput('150000')).toBe('150.000');
    expect(formatNumberInput('abc12.500đ')).toBe('12.500');
    expect(parseAmountInput('150.000')).toBe(150000);
    expect(parseAmountInput('')).toBe(0);
    expect(formatCurrency(250000)).toBe('250.000 ₫');
    expect(formatCompactCurrency(1500000)).toBe('1,5tr');
    expect(formatCompactCurrency(50000)).toBe('50k');
  });
});

describe('analytics summaries and grouping', () => {
  it('calculates daily expense, income, and net totals', () => {
    const summary = summarizeDay(SAMPLE_TXS, '2026-12-11');
    expect(summary.expenseTotal).toBe(150000);
    expect(summary.incomeTotal).toBe(15000000);
    expect(summary.net).toBe(14850000);
    expect(summary.expenseCount).toBe(2);
    expect(summary.incomeCount).toBe(1);
    expect(summary.savingsRate).toBe(99);
  });

  it('calculates weekly and monthly range summaries and series', () => {
    const weekBounds = getWeekBounds('2026-12-11');
    const weekSummary = summarizeRange(SAMPLE_TXS, weekBounds.start, weekBounds.end);
    expect(weekSummary.expenseTotal).toBe(470000);
    expect(weekSummary.incomeTotal).toBe(15000000);

    const dailySeries = getDailySeries(SAMPLE_TXS, weekBounds.days, formatShortDateVi);
    expect(dailySeries).toHaveLength(7);
    const dec11Point = dailySeries.find((p) => p.key === '2026-12-11');
    expect(dec11Point?.expense).toBe(150000);
    expect(dec11Point?.income).toBe(15000000);

    const monthWeeks = getMonthWeekSeries(SAMPLE_TXS, '2026-12');
    expect(monthWeeks).toHaveLength(4);
    expect(monthWeeks[1].expense).toBe(470000); // Dec 9 & Dec 11 fall in days 8-14
    expect(monthWeeks[3].income).toBe(500000); // Dec 23 falls in days 22-31
  });

  it('breaks down categories and groups history by descending date', () => {
    const breakdown = getCategoryBreakdown(SAMPLE_TXS, 'expense');
    expect(breakdown[0].category).toBe('Mua sắm');
    expect(breakdown[0].total).toBe(320000);

    const groups = groupTransactionsByDate(SAMPLE_TXS);
    expect(groups.map((g) => g.date)).toEqual(['2026-12-23', '2026-12-11', '2026-12-09']);
    expect(groups[1].items.map((tx) => tx.id)).toEqual(['3', '2', '1']);
  });
});

describe('storage and backup serialization', () => {
  it('saves, loads, exports, and imports valid transactions', () => {
    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };

    expect(saveTransactions(SAMPLE_TXS, fakeStorage)).toBe(true);
    expect(loadTransactions(fakeStorage)).toEqual(SAMPLE_TXS);

    const json = exportBackupJson(SAMPLE_TXS);
    const imported = parseImportJson(json);
    expect(imported).toEqual(SAMPLE_TXS);
    expect(parseImportJson('{invalid json')).toBeNull();
  });

  it('merges imported JSON without duplicating existing IDs and normalizes simplified JSON', () => {
    const simplified = JSON.stringify([
      {
        type: 'expense',
        title: 'Cà phê sáng',
        amount: 35000,
        date: '2026-12-11',
      },
      {
        id: '1',
        type: 'expense',
        title: 'Ăn sáng phở',
        amount: 55000,
        category: 'Ăn uống',
        date: '2026-12-11',
        time: '07:30',
        createdAt: 1000,
      },
    ]);

    const parsed = parseImportJson(simplified);
    expect(parsed).not.toBeNull();
    expect(parsed).toHaveLength(2);
    expect(parsed![0].category).toBe('Khác');
    expect(parsed![0].time).toBe('00:00');
    expect(parsed![0].id).toBeTruthy();

    const result = mergeTransactions(SAMPLE_TXS, parsed!);
    expect(result.addedCount).toBe(1);
    expect(result.skippedCount).toBe(1);
    expect(result.merged).toHaveLength(SAMPLE_TXS.length + 1);
  });

  it('persists last backup timestamp', () => {
    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };
    expect(loadUserLastBackupAt('an', fakeStorage)).toBeNull();
    saveUserLastBackupAt('an', '2026-12-11T07:45:00.000Z', fakeStorage);
    expect(loadUserLastBackupAt('an', fakeStorage)).toBe('2026-12-11T07:45:00.000Z');
    expect(loadUserLastBackupAt('bee', fakeStorage)).toBeNull();
  });

  it('isolates transactions per user, migrates legacy data to An, and allows renaming', () => {
    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };

    // Default users: An & Bee
    const initialUsers = loadUsers(fakeStorage);
    expect(initialUsers.map((u) => u.name)).toEqual(['An', 'Bee']);
    expect(loadActiveUserId(initialUsers, fakeStorage)).toBe('an');

    // Legacy single-user data migrates into 'an' while 'bee' stays empty
    saveTransactions([SAMPLE_TXS[0]], fakeStorage);
    expect(loadUserTransactions('an', fakeStorage)).toEqual([SAMPLE_TXS[0]]);
    expect(loadUserTransactions('bee', fakeStorage)).toEqual([]);

    // Saving for 'bee' does not overwrite 'an'
    saveUserTransactions('bee', [SAMPLE_TXS[4]], fakeStorage);
    expect(loadUserTransactions('an', fakeStorage)).toEqual([SAMPLE_TXS[0]]);
    expect(loadUserTransactions('bee', fakeStorage)).toEqual([SAMPLE_TXS[4]]);

    // Renaming users and switching active user persists
    const renamed = DEFAULT_USERS.map((u) =>
      u.id === 'bee' ? { ...u, name: 'Bé Ong' } : u
    );
    saveUsers(renamed, fakeStorage);
    saveActiveUserId('bee', fakeStorage);
    const loadedUsers = loadUsers(fakeStorage);
    expect(loadedUsers[1].name).toBe('Bé Ong');
    expect(loadActiveUserId(loadedUsers, fakeStorage)).toBe('bee');
  });
});

describe('multi-device cloud sync', () => {
  it('normalizes sync codes safely', () => {
    expect(normalizeSyncCode('  An Bee 2026! ')).toBe('an-bee-2026');
  });

  it('merges concurrent adds, newer edits, deletions, and renamed users across devices', () => {
    const cloudState: CloudWorkspaceState = {
      version: 1,
      updatedAt: 2000,
      users: DEFAULT_USERS,
      userUpdatedAt: 1000,
      transactionsByUser: {
        an: [
          { ...SAMPLE_TXS[0], amount: 55000, updatedAt: 1000 },
          { ...SAMPLE_TXS[1], updatedAt: 1000 },
        ],
        bee: [{ ...SAMPLE_TXS[4], updatedAt: 1500 }],
      },
      deletedIds: {},
    };

    // Device B renames Bee -> Bé Ong, edits tx '1' to 60000, deletes tx '2', and adds tx '3'
    const deviceBState: CloudWorkspaceState = {
      version: 1,
      updatedAt: 3000,
      users: [
        DEFAULT_USERS[0],
        { ...DEFAULT_USERS[1], name: 'Bé Ong' },
      ],
      userUpdatedAt: 2500,
      transactionsByUser: {
        an: [
          { ...SAMPLE_TXS[0], amount: 60000, updatedAt: 2800 },
          { ...SAMPLE_TXS[2], updatedAt: 2900 },
        ],
        bee: [],
      },
      deletedIds: { '2': 2600 },
    };

    const merged = mergeCloudStates(cloudState, deviceBState);

    expect(merged.users[1].name).toBe('Bé Ong');
    // tx '1' updated to 60000, tx '2' deleted by tombstone, tx '3' added
    expect(merged.transactionsByUser.an.map((t) => t.id)).toEqual(['3', '1']);
    expect(merged.transactionsByUser.an.find((t) => t.id === '1')?.amount).toBe(60000);
    // Bee's tx '5' from cloud is preserved even when Device B hadn't pulled it yet
    expect(merged.transactionsByUser.bee.map((t) => t.id)).toEqual(['5']);

    // Verify storage round-trip
    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };
    applyCloudWorkspaceState(merged, fakeStorage);
    const rebuilt = buildCloudWorkspaceState(loadUsers(fakeStorage), fakeStorage);
    expect(rebuilt.users[1].name).toBe('Bé Ong');
    expect(rebuilt.transactionsByUser.an).toHaveLength(2);
    expect(rebuilt.transactionsByUser.bee).toHaveLength(1);
  });

  it('syncs custom appPhoto and detects image avatar values', () => {
    expect(isImageValue('data:image/jpeg;base64,abc')).toBe(true);
    expect(isImageValue('/anhnen.png')).toBe(true);
    expect(isImageValue('🐝')).toBe(false);

    const cloud: CloudWorkspaceState = {
      version: 1,
      updatedAt: 2000,
      users: DEFAULT_USERS,
      userUpdatedAt: 1000,
      appPhoto: '/anhnen.png',
      appPhotoUpdatedAt: 1000,
      transactionsByUser: { an: [], bee: [] },
      deletedIds: {},
    };

    const customPhotoUrl = 'data:image/jpeg;base64,customPhoto';
    const customIconUrl = 'data:image/png;base64,customIcon';
    const local: CloudWorkspaceState = {
      ...cloud,
      updatedAt: 3000,
      appPhoto: customPhotoUrl,
      appIcon: customIconUrl,
      appPhotoUpdatedAt: 2500,
    };

    const merged = mergeCloudStates(cloud, local);
    expect(merged.appPhoto).toBe(customPhotoUrl);
    expect(merged.appIcon).toBe(customIconUrl);
    expect(merged.appPhotoUpdatedAt).toBe(2500);

    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };
    expect(loadAppPhoto(fakeStorage)).toBe(DEFAULT_APP_PHOTO);
    expect(loadAppIcon(fakeStorage)).toBe(DEFAULT_APP_ICON);
    saveAppPhoto(customPhotoUrl, fakeStorage);
    saveAppIcon(customIconUrl, fakeStorage);
    expect(loadAppPhoto(fakeStorage)).toBe(customPhotoUrl);
    expect(loadAppIcon(fakeStorage)).toBe(customIconUrl);
  });
});
