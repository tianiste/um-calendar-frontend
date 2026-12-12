export interface ProgrammeInfo {
  title: string
  year: string
  degree: string
  fullTime: boolean
}

/** Null when a programme is published under an unfamiliar name; it is then shown as it is. */
export function programmeInfo(filename: string): ProgrammeInfo | null {
  const match = plainName(filename).match(/^(\d+)-letnik-([a-z]+)-(.+)-(redni|izredni)$/i)
  if (!match) return null
  const [, year, degree, subject, attendance] = match
  return {
    title: subject!.replace(/-+/g, ' ').trim(),
    year: year!,
    degree: degree!.toUpperCase(),
    fullTime: attendance!.toLowerCase() === 'redni',
  }
}
function plainName(filename: string): string {
  return filename
    .trim()
    .replace(/\.ics$/i, '')
    .replace(/^\d+---/, '')
}

/** Title and details separately, for places with room for two lines. */
export function programmeParts(filename: string, language: 'en' | 'sl' = 'sl') {
  const info = programmeInfo(filename)
  if (!info)
    return {
      title: plainName(filename).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim(),
      details: '',
    }
  const year = language === 'sl' ? `${info.year}. letnik` : `Year ${info.year}`
  return {
    title: info.title,
    details: [year, info.degree, attendanceLabel(info.fullTime, language)].join(' · '),
  }
}
export function attendanceLabel(fullTime: boolean, language: 'en' | 'sl'): string {
  if (language === 'sl') return fullTime ? 'Redni' : 'Izredni'
  return fullTime ? 'Full-time' : 'Part-time'
}

/** Presentation only: the original filename remains the calendar identifier. */
export function programmeLabel(filename: string, language: 'en' | 'sl' = 'sl'): string {
  const { title, details } = programmeParts(filename, language)
  return details ? `${title} · ${details}` : title
}
