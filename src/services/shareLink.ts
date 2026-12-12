import { classSubjects } from './classSubject'

/** One programme in a shared link, still to be matched with what is published now. */
export interface SharedProgramme {
  code: string
  nameHash: string
  group: string | null
  /** Null means the whole timetable. */
  classes: { subjects: string[]; titles: string[] } | null
}
export interface ShareInput {
  name: string
  group: string | null
  classes: string[] | null
  published: string[]
}

const VERSION = '1'
const PARAMETER = 't'
// Every field is filled in: chat apps drop punctuation from the end of a link.
const NO_CLASSES = 'none'

/** Short fingerprint (FNV-1a), so links carry a few characters instead of whole class titles. */
export function fingerprint(value: string): string {
  let hash = 0x811c9dc5
  for (const char of value.normalize('NFC')) {
    hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193) >>> 0
  }
  return hash.toString(36)
}
const subjectKey = (name: string) => fingerprint(name.toLocaleLowerCase('sl'))
function programmeCode(name: string): string {
  return name.match(/^(\w+)---/)?.[1] ?? ''
}

/**
 * Builds a link such as https://umcalendar.com/#t=1_07-1x2y3z-2-s4k2j1. Choices sit after "#",
 * which browsers do not send to the server. They are references, so class times stay current.
 */
export function shareUrl(origin: string, programmes: ShareInput[]): string {
  const parts = programmes.map(({ name, group, classes, published }) => {
    const fields = [programmeCode(name), fingerprint(name), group ?? '0']
    if (classes) {
      const references: string[] = []
      const remaining = new Set(classes)
      for (const subject of classSubjects(published)) {
        if (!subject.classes.every(({ title }) => remaining.has(title))) continue
        references.push('s' + subjectKey(subject.name))
        for (const { title } of subject.classes) remaining.delete(title)
      }
      for (const title of remaining) references.push('t' + fingerprint(title))
      fields.push(references.join('.') || NO_CLASSES)
    }
    return fields.join('-')
  })
  return `${origin}/#${PARAMETER}=${[VERSION, ...parts].join('_')}`
}

export function isShareHash(hash: string): boolean {
  return hash.startsWith(`#${PARAMETER}=`)
}

/** Null when the link is damaged or comes from a newer, unknown format. */
export function parseShareHash(hash: string): SharedProgramme[] | null {
  if (!isShareHash(hash)) return null
  const [version, ...parts] = hash.slice(PARAMETER.length + 2).split('_')
  if (version !== VERSION || !parts.length || parts.length > 20) return null
  const programmes: SharedProgramme[] = []
  for (const part of parts) {
    const match = part.match(
      /^(\w*)-([0-9a-z]+)-(\d+)(?:-(none|[st][0-9a-z]+(?:\.[st][0-9a-z]+)*))?$/,
    )
    if (!match) return null
    const references = match[4]?.split('.')
    programmes.push({
      code: match[1]!,
      nameHash: match[2]!,
      group: match[3] === '0' ? null : match[3]!,
      classes: references
        ? {
            subjects: references.filter((item) => item[0] === 's').map((item) => item.slice(1)),
            titles: references.filter((item) => item[0] === 't').map((item) => item.slice(1)),
          }
        : null,
    })
  }
  return programmes
}

/** The exact name first; a renamed programme keeps its code, as with saved preferences. */
export function matchProgramme(shared: SharedProgramme, available: string[]): string | null {
  return (
    available.find((name) => fingerprint(name) === shared.nameHash) ??
    available.find((name) => !!shared.code && programmeCode(name) === shared.code) ??
    null
  )
}

/** Titles the references stand for, and how many references no longer match anything. */
export function matchClasses(
  classes: NonNullable<SharedProgramme['classes']>,
  published: string[],
): { titles: string[]; missing: number } {
  const subjects = new Map(
    classSubjects(published).map((subject) => [
      subjectKey(subject.name),
      subject.classes.map(({ title }) => title),
    ]),
  )
  const titles = new Map(published.map((title) => [fingerprint(title), title]))
  const found = new Set<string>()
  let missing = 0
  for (const key of classes.subjects) {
    const match = subjects.get(key)
    if (match) match.forEach((title) => found.add(title))
    else missing++
  }
  for (const key of classes.titles) {
    const match = titles.get(key)
    if (match) found.add(match)
    else missing++
  }
  return { titles: [...found], missing }
}
