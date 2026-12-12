import { sameDay } from './eventDisplay'

export type CalendarView = 'day' | 'week' | 'month'
export const calendarViews: CalendarView[] = ['day', 'week', 'month']

export function weekStart(value: Date): Date {
  return new Date(
    value.getFullYear(),
    value.getMonth(),
    value.getDate() - ((value.getDay() + 6) % 7),
  )
}

/** Whether the day, week or month being shown contains `now`. */
export function showsNow(view: CalendarView, date: Date, now: Date): boolean {
  if (view === 'day') return sameDay(date, now)
  if (view === 'week') return sameDay(weekStart(date), weekStart(now))
  return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
}

/** Complete Monday-first weeks covering the month. */
export function monthDays(value: Date): Date[] {
  const year = value.getFullYear()
  const month = value.getMonth()
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  const count = Math.ceil((offset + new Date(year, month + 1, 0).getDate()) / 7) * 7
  return Array.from({ length: count }, (_, i) => new Date(year, month, i - offset + 1))
}

export function dateKey(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}
