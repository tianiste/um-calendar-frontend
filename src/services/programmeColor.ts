/** Stable colour per programme, shared by its badge and its card. */
export function programmeColor(name: string): string {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return `hsl(${hash % 360} 65% 65%)`
}
