import type { CategoryMeta } from './types';

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  {
    id: 'Ăn uống',
    label: 'Ăn uống',
    color: '#FF9500',
    emoji: '🍜',
    suggestions: ['Ăn sáng', 'Cơm trưa', 'Cà phê', 'Ăn tối', 'Trà sữa'],
  },
  {
    id: 'Di chuyển',
    label: 'Di chuyển',
    color: '#007AFF',
    emoji: '🛵',
    suggestions: ['Đổ xăng', 'Grab / Taxi', 'Gửi xe', 'Vé xe'],
  },
  {
    id: 'Mua sắm',
    label: 'Mua sắm',
    color: '#AF52DE',
    emoji: '🛍️',
    suggestions: ['Đi chợ / Siêu thị', 'Quần áo', 'Đồ gia dụng', 'Mua online'],
  },
  {
    id: 'Hóa đơn',
    label: 'Hóa đơn',
    color: '#FF3B30',
    emoji: '🧾',
    suggestions: ['Tiền điện', 'Tiền nước', 'Internet / 4G', 'Tiền nhà'],
  },
  {
    id: 'Giải trí',
    label: 'Giải trí',
    color: '#FF2D55',
    emoji: '🎬',
    suggestions: ['Xem phim', 'Du lịch', 'Thể thao', 'Tụ tập bạn bè'],
  },
  {
    id: 'Sức khỏe',
    label: 'Sức khỏe',
    color: '#34C759',
    emoji: '💊',
    suggestions: ['Mua thuốc', 'Khám bệnh', 'Chăm sóc cá nhân'],
  },
  {
    id: 'Khác',
    label: 'Khác',
    color: '#8E8E93',
    emoji: '📦',
    suggestions: ['Hiếu hỉ', 'Quà tặng', 'Chi khác'],
  },
];

export const INCOME_CATEGORIES: CategoryMeta[] = [
  {
    id: 'Lương',
    label: 'Lương',
    color: '#34C759',
    emoji: '💼',
    suggestions: ['Lương tháng', 'Lương làm thêm', 'Tạm ứng lương'],
  },
  {
    id: 'Thưởng',
    label: 'Thưởng',
    color: '#30B0C7',
    emoji: '🎁',
    suggestions: ['Thưởng dự án', 'Hoa hồng', 'Thưởng nóng'],
  },
  {
    id: 'Kinh doanh',
    label: 'Kinh doanh',
    color: '#007AFF',
    emoji: '🏪',
    suggestions: ['Bán hàng', 'Khách chuyển khoản', 'Thu dịch vụ'],
  },
  {
    id: 'Đầu tư',
    label: 'Đầu tư',
    color: '#5856D6',
    emoji: '📈',
    suggestions: ['Lãi tiết kiệm', 'Cổ tức', 'Lợi nhuận đầu tư'],
  },
  {
    id: 'Được tặng',
    label: 'Được tặng',
    color: '#FF9500',
    emoji: '🧧',
    suggestions: ['Gia đình cho', 'Tiền mừng', 'Hoàn tiền'],
  },
  {
    id: 'Khác',
    label: 'Khác',
    color: '#8E8E93',
    emoji: '💰',
    suggestions: ['Thu khác', 'Bán đồ cũ'],
  },
];

export const QUICK_AMOUNTS = [10000, 20000, 50000, 100000, 200000, 500000];

export function getCategoryMeta(type: 'expense' | 'income', categoryId: string): CategoryMeta {
  const list = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  return list.find((c) => c.id === categoryId) ?? list[list.length - 1];
}
