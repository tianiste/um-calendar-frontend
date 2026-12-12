# Decisions

Why things are the way they are. Newest first.

## 2026-12-12: opening a shared link never changes your own timetable

- **Context:** the first version only offered to replace the visitor's timetable.
- **Chosen by the owner:** viewing is the main action, then adding, with replacing as the last option.
- **Consequences:** while viewing, the calendar store sets the visitor's timetable aside and
  `savePreference` writes nothing. New saved preferences in that store must use it too.

## 2026-12-12: share choices in the link itself

- **Context:** sharing a timetable without accounts, stored data or API changes.
- **Chosen:** references after `#` (`src/services/shareLink.ts`), with a format version. Programmes match
  by name, then by code, like saved preferences; classes match by a fingerprint of their title.
- **Consequences:** links stay short and current, but a renamed class can no longer be matched. Changing
  the format needs a new version number and must keep reading old links.

## 2026-12-12: one "My timetable" screen

- **Context:** choosing programmes, groups, visibility and single classes were four separate controls,
  and choosing only some classes of your own programme was hard to find.
- **Chosen by the owner:** one card per programme in a "My timetable" sheet, on phones and desktop.
- **Consequences:** selections are still saved as full class titles, so older preferences keep working.
  Subjects are derived from titles at display time. Titles already offered are remembered per
  programme, which is how later additions are recognised.
- New visitors see only their own group; earlier visitors keep the dimmed default.

## 2026-12-12: keep view, date and open sheets in the URL

- **Context:** Back left the app, and reloading always returned to the week view.
- **Options:** query parameters through the existing router; in-memory history state only.
- **Chosen:** query parameters. They survive a reload and allow home-screen shortcuts, without a
  new dependency. View changes and sheets add history entries; date changes replace the current one.
- **Consequences:** today is stored as "no date", so an old tab reopens on the current day.

## 2026-12-12: keep stored themes for existing visitors

- **Context:** earlier versions saved "dark" automatically, so it cannot be told apart from a choice.
- **Chosen:** keep any stored value. Only visitors without one follow the device setting. The same
  applies to the language.
