import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatDateLabelVi, getTodayDateStr } from '../utils/date';

interface DateNavigatorProps {
  date: string;
  onChange: (nextDate: string) => void;
}

export function DateNavigator({ date, onChange }: DateNavigatorProps) {
  const today = getTodayDateStr();
  const isToday = date === today;

  return (
    <div className="date-nav" aria-label="Chọn ngày">
      <button
        type="button"
        className="date-nav-btn"
        onClick={() => onChange(addDays(date, -1))}
        aria-label="Ngày trước"
      >
        <ChevronLeft size={18} />
      </button>

      <div className="date-nav-center">
        <div className="date-picker-trigger">
          <Calendar size={15} color="var(--ios-blue)" />
          <span>{formatDateLabelVi(date, today)}</span>
          <input
            type="date"
            className="date-picker-native"
            value={date}
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value);
            }}
            aria-label="Chọn ngày cụ thể"
          />
        </div>
        {!isToday && (
          <button
            type="button"
            className="today-jump-btn"
            onClick={() => onChange(today)}
          >
            Hôm nay
          </button>
        )}
      </div>

      <button
        type="button"
        className="date-nav-btn"
        onClick={() => onChange(addDays(date, 1))}
        aria-label="Ngày sau"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
