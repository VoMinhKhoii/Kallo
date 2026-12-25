import type { Regional } from './regional';

type DayInput = string | Date;

interface CalendarDay {
  year: number;
  month: number;
  day: number;
  weekday: number;
}

const EN_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const VI_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

function calendarDay(input: DayInput): CalendarDay | null {
  const date =
    typeof input === 'string' ? new Date(`${input}T00:00:00`) : input;
  if (Number.isNaN(date.getTime())) return null;
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    weekday: date.getDay(),
  };
}

const enMonth = (d: CalendarDay) => EN_MONTHS[d.month - 1];
const enMonthShort = (d: CalendarDay) => enMonth(d).slice(0, 3);

function enDay(r: Regional, month: string, day: number, year?: number) {
  if (r.monthFirst) {
    return year ? `${month} ${day}, ${year}` : `${month} ${day}`;
  }
  return year ? `${day} ${month} ${year}` : `${day} ${month}`;
}

const viDay = (d: CalendarDay, year?: number) =>
  year ? `${d.day}/${d.month}/${year}` : `${d.day}/${d.month}`;

const viWeekday = (d: CalendarDay) =>
  d.weekday === 0 ? 'CN' : `Thứ ${d.weekday + 1}`;

function shortDay(r: Regional, d: CalendarDay, year?: number) {
  return r.language === 'vi'
    ? viDay(d, year)
    : enDay(r, enMonthShort(d), d.day, year);
}

const otherYear = (d: CalendarDay, now: Date) =>
  d.year === now.getFullYear() ? undefined : d.year;

export function formatFullDay(
  r: Regional,
  input: DayInput,
  now: Date = new Date()
): string {
  const d = calendarDay(input);
  if (!d) return '';
  const year = otherYear(d, now);
  if (r.language === 'vi') {
    const day = `${VI_WEEKDAYS[d.weekday]}, ${d.day} tháng ${d.month}`;
    return year ? `${day}, ${year}` : day;
  }
  return `${EN_WEEKDAYS[d.weekday]}, ${enDay(r, enMonth(d), d.day, year)}`;
}

export function formatDay(
  r: Regional,
  input: DayInput,
  now: Date = new Date()
): string {
  const d = calendarDay(input);
  if (!d) return '';
  const weekday =
    r.language === 'vi' ? viWeekday(d) : EN_WEEKDAYS[d.weekday].slice(0, 3);
  return `${weekday}, ${shortDay(r, d, otherYear(d, now))}`;
}

export function formatShortDay(
  r: Regional,
  input: DayInput,
  now: Date = new Date()
): string {
  const d = calendarDay(input);
  return d ? shortDay(r, d, otherYear(d, now)) : '';
}

export function formatAxisDay(r: Regional, input: DayInput): string {
  const d = calendarDay(input);
  return d ? shortDay(r, d) : '';
}

export function formatDatedDay(r: Regional, input: DayInput): string {
  const d = calendarDay(input);
  return d ? shortDay(r, d, d.year) : '';
}

export function formatMonth(r: Regional, input: DayInput): string {
  const d = calendarDay(input);
  if (!d) return '';
  return r.language === 'vi'
    ? `${d.month}/${d.year}`
    : `${enMonthShort(d)} ${d.year}`;
}

export function formatMonthName(r: Regional, month: number): string {
  return r.language === 'vi' ? `Th${month}` : EN_MONTHS[month - 1].slice(0, 3);
}

export function formatMonthSpan(
  r: Regional,
  startInput: DayInput,
  endInput: DayInput
): string {
  const start = calendarDay(startInput);
  const end = calendarDay(endInput);
  if (!start || !end) return '';
  if (start.year !== end.year) {
    return `${formatMonth(r, startInput)} – ${formatMonth(r, endInput)}`;
  }
  if (start.month === end.month) return formatMonth(r, endInput);
  const first = r.language === 'vi' ? `${start.month}` : enMonthShort(start);
  return `${first} – ${formatMonth(r, endInput)}`;
}

export function formatRange(
  r: Regional,
  startInput: DayInput,
  endInput: DayInput,
  now: Date = new Date()
): string {
  const start = calendarDay(startInput);
  if (!start) return '';
  const end = calendarDay(endInput);
  const isOneDay =
    end?.year === start.year &&
    end.month === start.month &&
    end.day === start.day;
  if (!end || isOneDay) return shortDay(r, start, otherYear(start, now));
  if (start.year !== end.year) {
    return `${shortDay(r, start, start.year)} – ${shortDay(r, end, end.year)}`;
  }
  const year = otherYear(end, now);
  if (r.language === 'vi' || start.month !== end.month) {
    return `${shortDay(r, start)} – ${shortDay(r, end, year)}`;
  }
  if (r.monthFirst) {
    const days = `${enMonthShort(end)} ${start.day} – ${end.day}`;
    return year ? `${days}, ${year}` : days;
  }
  return `${start.day} – ${shortDay(r, end, year)}`;
}

export function formatWeekday(r: Regional, input: DayInput): string {
  const d = calendarDay(input);
  if (!d) return '';
  if (r.language === 'vi') return d.weekday === 0 ? 'CN' : `T${d.weekday + 1}`;
  return EN_WEEKDAYS[d.weekday].slice(0, 3);
}

export function formatWeekdayInitial(r: Regional, input: DayInput): string {
  const name = formatWeekday(r, input);
  return r.language === 'vi' ? name : name.slice(0, 1);
}

export function formatClock(r: Regional, minuteOfDay: number): string {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = String(minuteOfDay % 60).padStart(2, '0');
  if (!r.clock12) return `${String(hour).padStart(2, '0')}:${minute}`;
  const [am, pm] = r.language === 'vi' ? ['SA', 'CH'] : ['AM', 'PM'];
  return `${hour % 12 || 12}:${minute}\u00a0${hour < 12 ? am : pm}`;
}

export function formatTime(r: Regional, input: Date | string | number): string {
  const at = new Date(input);
  return Number.isNaN(at.getTime())
    ? ''
    : formatClock(r, at.getHours() * 60 + at.getMinutes());
}
