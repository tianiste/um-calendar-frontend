// Reads every published timetable and reports names the app cannot interpret. The app still shows
// those in full; this only tells us that the naming changed. Run with: npm run check:timetables
import { createJiti } from 'jiti'
import { fileURLToPath } from 'node:url'

const jiti = createJiti(import.meta.url, {
  alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) },
})
const load = (path) => jiti.import(`../src/services/${path}.ts`)
const { DEFAULT_API_ORIGIN } = await load('apiConfig')
const { programmeInfo } = await load('programmeLabel')
const { parseICS } = await load('calendarParser')
const { classTitles } = await load('classSelection')
const { classInfo } = await load('classSubject')

const api = process.env.VITE_API_URL || DEFAULT_API_ORIGIN
async function get(path) {
  const response = await fetch(api + path, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  return response
}

const names = await (await get('/data/names')).json()
const problems = []
const unpublished = []
const classes = new Set()
if (!names.length) problems.push('The API returned no programmes')
for (const name of names) {
  if (!programmeInfo(name)) problems.push(`Unfamiliar programme name: ${name}`)
  try {
    const titles = classTitles(
      parseICS(await (await get(`/data/cal/${encodeURIComponent(name)}`)).text()),
    )
    if (!titles.length) unpublished.push(name)
    for (const title of titles) classes.add(title)
  } catch (error) {
    problems.push(`Could not read ${name}: ${error.message}`)
  }
  // The API allows 50 requests per 10 seconds.
  await new Promise((resolve) => setTimeout(resolve, 300))
}
for (const title of classes) {
  const { kind, subject } = classInfo(title)
  if (kind === 'other' || /skupina|\b(redni|izredni)\b/i.test(subject))
    problems.push(`Unfamiliar class name: ${title}`)
}
console.log(`${names.length} programmes, ${classes.size} different classes`)
console.log(`${unpublished.length} without classes yet:`, unpublished)
if (problems.length) {
  console.error(`\n${problems.length} problems:\n- ${problems.join('\n- ')}`)
  process.exitCode = 1
} else console.log('Every name was recognised.')
