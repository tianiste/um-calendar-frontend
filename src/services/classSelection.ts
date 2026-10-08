import type { CalendarEvent } from '@/types/calendar'

export type ClassSelections = Record<string, string[]>

export function classTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ')
}

export function classTitles(events: CalendarEvent[]): string[] {
  return [...new Set(events.map((event) => classTitle(event.title)))].sort((a, b) =>
    a.localeCompare(b),
  )
}

export function isClassSelections(value: unknown): value is ClassSelections {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every(
      (titles) => Array.isArray(titles) && titles.every((title) => typeof title === 'string'),
    )
  )
}

export function classVisible(event: CalendarEvent, selections: ClassSelections): boolean {
  const titles = selections[event.programme || '']
  return titles === undefined || titles.includes(classTitle(event.title))
}
