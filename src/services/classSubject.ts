import { classTitle } from './classSelection'
import { eventGroup } from './eventDisplay'

export type ClassKind = 'lecture' | 'lab' | 'eLecture' | 'eLab' | 'consultation' | 'exam' | 'other'
export interface ClassInfo {
  /** Original title; the only value used for saving and matching selections. */
  title: string
  subject: string
  kind: ClassKind
  /** Group with its subgroup letter, such as "2" or "2.a". */
  group: string | null
  /** Anything else the title says, such as "vaje" or "tuji študenti". */
  note: string
}
export interface ClassSubject {
  name: string
  classes: ClassInfo[]
}

const kinds: [RegExp, ClassKind][] = [
  [/^e-P\s*-\s*/i, 'eLecture'],
  [/^e-V\s*-\s*/i, 'eLab'],
  [/^P\s*-\s*/i, 'lecture'],
  [/^V\s*-\s*/i, 'lab'],
  [/^Konzultacije\s*-\s*/i, 'consultation'],
]
const kindOrder: ClassKind[] = [
  'lecture',
  'eLecture',
  'lab',
  'eLab',
  'consultation',
  'exam',
  'other',
]

/**
 * Splits a published title such as "V-Baze podatkov-2. skupina-UNI-Redni". Unfamiliar parts are
 * kept in the subject, so a new naming style is shown in full instead of being hidden.
 */
export function classInfo(value: string): ClassInfo {
  const title = classTitle(value)
  // Programme level and attendance repeat what the surrounding programme already says.
  let rest = title.replace(/\s*-\s*[A-Z]{2,4}\s*-\s*(redni|izredni)$/i, '')
  let kind: ClassKind = /izpit|kolokvij|exam|midterm/i.test(title) ? 'exam' : 'other'
  for (const [prefix, match] of kinds) {
    if (!prefix.test(rest)) continue
    rest = rest.replace(prefix, '')
    if (kind === 'other') kind = match
    break
  }
  const groupMatch = rest.match(/\s*-\s*(\d+)\.\s*([a-z])?\s*skupina/i)
  const group = groupMatch
    ? groupMatch[1]! + (groupMatch[2] ? `.${groupMatch[2].toLowerCase()}` : '')
    : eventGroup(title)
  if (groupMatch) rest = rest.replace(groupMatch[0], '')
  const notes: string[] = []
  rest = rest.replace(/\s*\(([^()]*)\)\s*$/, (_, note: string) => {
    notes.unshift(note.trim())
    return ''
  })
  rest = rest.replace(/\s*-\s*(vaje|pred(?:avanj[ae])?)\.?\s*$/i, (_, note: string) => {
    notes.unshift(/^v/i.test(note) ? 'vaje' : 'predavanja')
    return ''
  })
  // Midterms are published as their own titles but belong with the subject's other classes.
  rest = rest.replace(/[\s-]+(\d+\.\s*kolokvij|kolokvij|izpit)\s*$/i, (_, note: string) => {
    notes.unshift(note)
    return ''
  })
  return { title, subject: rest.trim() || title, kind, group, note: notes.join(', ') }
}

export function classSubjects(titles: string[]): ClassSubject[] {
  const subjects = new Map<string, ClassSubject>()
  for (const title of titles) {
    const info = classInfo(title)
    const key = info.subject.toLocaleLowerCase('sl')
    const subject = subjects.get(key)
    if (subject) subject.classes.push(info)
    else subjects.set(key, { name: info.subject, classes: [info] })
  }
  for (const subject of subjects.values())
    subject.classes.sort(
      (a, b) =>
        kindOrder.indexOf(a.kind) - kindOrder.indexOf(b.kind) ||
        (a.group || '').localeCompare(b.group || '', 'sl', { numeric: true }) ||
        a.title.localeCompare(b.title, 'sl'),
    )
  return [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name, 'sl'))
}

const family = (kind: ClassKind) =>
  kind === 'eLecture' ? 'lecture' : kind === 'eLab' ? 'lab' : kind

/**
 * Newly published titles that clearly belong to what the visitor already chose: midterms of a
 * chosen subject, the rest of a fully chosen subject, or more of the same activity and group.
 * Everything else is left for the visitor to decide.
 */
export function followedClasses(chosen: string[], known: string[], published: string[]): string[] {
  const fresh = published.filter((title) => !known.includes(title))
  if (!fresh.length || !chosen.length) return []
  const infos = new Map(
    classSubjects([...new Set([...known, ...published])]).flatMap((subject) =>
      subject.classes.map((info) => [info.title, { info, subject }] as const),
    ),
  )
  return fresh.filter((title) => {
    const { info, subject } = infos.get(title)!
    const before = subject.classes.filter((item) => known.includes(item.title))
    const picked = before.filter((item) => chosen.includes(item.title))
    if (!picked.length) return false
    return (
      info.kind === 'exam' ||
      picked.length === before.length ||
      picked.some((item) => family(item.kind) === family(info.kind) && item.group === info.group)
    )
  })
}
