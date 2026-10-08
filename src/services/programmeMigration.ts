export function migrateProgrammePreferences(
  selected: string[],
  groups: Record<string, string | null>,
  hidden: string[],
  available: string[],
  classes: Record<string, string[]> = {},
) {
  function resolve(name: string): string {
    if (available.includes(name)) return name
    const separator = name.indexOf('---')
    const code = separator > 0 ? name.slice(0, separator).trim() : ''
    return code
      ? available.find((candidate) => candidate.split('---')[0]?.trim() === code) || name
      : name
  }
  const migratedGroups = { ...groups }
  const migratedClasses = { ...classes }
  for (const [name, titles] of Object.entries(classes)) {
    const replacement = resolve(name)
    if (!(replacement in migratedClasses)) migratedClasses[replacement] = titles
  }
  for (const [name, group] of Object.entries(groups)) {
    const replacement = resolve(name)
    if (!(replacement in migratedGroups)) migratedGroups[replacement] = group
  }
  return {
    selected: [...new Set(selected.map(resolve))],
    groups: migratedGroups,
    classes: migratedClasses,
    hidden: [...new Set(hidden.map(resolve))],
  }
}
