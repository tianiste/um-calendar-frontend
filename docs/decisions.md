# Decisions

Why things are the way they are. Newest first.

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
