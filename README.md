# UM Calendar

![UM Calendar demo](brag-output/um-calendar-mobile.gif)

# [Link to page](https://um-calendar-frontend.pages.dev/)
A calendar viewer for University of Maribor class schedules. Browse your lectures, exams, and other events in an easy-to-use interface.

## Features

### Phone layout

Below 700px the app uses a compact layout. Desktop keeps the expanded setup controls.

- The date bar stays pinned under the header, so previous/next and Today are always in reach.
- **My timetable** in the header opens a sheet with your programmes and the settings. Close it with
  **Done**, Escape, the system Back gesture, or by dragging its header down.
- The next or current class is a compact card with its day, time and room; tap it for details.
- Swipe anywhere on the schedule, including day rows and month cells, to change dates. The page
  follows your finger and a tap still works normally. Swipe the bottom navigation to change view.
- Reduced-motion preferences disable the animations.

### Navigation and history

The view and date are kept in the URL (`/?view=day&date=2026-12-16`). Changing view adds a browser
history entry, so Back returns to the previous view and scroll position; changing date does not.
Reloading keeps both, and a new visit opens the last used view on today.

The week view opens every day with classes, except days that have already passed. A page left open
overnight moves on to the new day, and a timetable older than 15 minutes refreshes when the app is
reopened. New visitors get their device's language (English or Slovenian) and light/dark theme.

### Existing capabilities

- Month, week and day views
- Dark mode support
- Responsive design that works on phones and desktops
- Color-coded event types (lectures, exams, exercises, e-learning)
- Quick navigation between dates
- Next class for your selected group, with room and start countdown
- Optional hiding of other groups across day, week, and month views
- Horizontal swipe navigation
- Saved timetable and programme list for offline use
- Multiple selected programmes with labelled events and independent group filters
- Cross-programme overlap warnings with expandable conflict details
- Refresh change highlights with previous/current times and rooms
- Daily summaries with overlap-aware class time and breaks
- Date picker in every calendar view
- Remembered programme visibility without losing selection or group settings

## Getting Started

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

The frontend defaults to the Cloudflare API at `https://api.umcalendar.com`. During development, Vite
proxies `/api/*` requests to that API so localhost is not blocked by its CORS
policy. No guest token is required by the current API.

To use another backend, set `VITE_API_URL` in `.env.local` to its origin
(for example, `http://localhost:8080`), then restart Vite. See `.env.example`.
Production requests go directly to this origin; the backend must allow the
frontend's deployed origin in its CORS configuration.

## Offline and mobile use

After a successful calendar load, the app saves that programme's timetable and
update time on the device. Each programme is cached separately. If a refresh fails,
its saved timetable remains available with a visible stale-data notice. Selected
programmes refresh automatically when the browser reports that connectivity has
returned. A programme needs a successful online load before it is available offline.

Production builds include a service worker that caches the complete app shell,
allowing the page to reopen offline after the first online visit. Test this with
`npm run build` followed by `npm run preview`; Vite development mode intentionally
does not install a service worker. Offline reopening requires HTTPS or localhost
and browser storage support. Page navigation tries the network first, then falls back
to the saved shell while offline. Saved responses are reconstructed without redirect
metadata because Cloudflare redirects `/index.html` to `/`. Cache-storage errors do
not block online browsing. Worker updates activate immediately and retain previous
shell caches for already-open tabs; programme and group preferences are unchanged.

## Install on a phone

On Android, use the browser's **Install app** / **Add to Home screen** option.
On iPhone, open the site in Safari and use **Share → Add to Home Screen**.
The manifest provides a stable root identity, name, standalone launch mode, theme
colours and matching 192/512px PNG icons. Android has a separate padded maskable icon;
iOS has an opaque 180px touch icon. Orientation is unrestricted. Existing safe-area
padding keeps navigation clear of the notch and home indicator.

These assets follow [web app manifest guidance](https://web.dev/learn/pwa/web-app-manifest)
and [maskable icon guidance](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Define_app_icons).
Install availability and splash-screen presentation depend on the browser/OS and
HTTPS deployment. Existing home-screen installs may cache their old icon; removing
and adding the shortcut again may be needed after deployment. A real-device iOS and
Android installation check remains part of the release checklist.

**My timetable** offers **Install** where the browser supports it and shows the Share-menu steps on
iPhone. Long-pressing the installed Android icon offers **Today** and **This week** shortcuts.

Vertical scrolling, pinch zoom, screen-edge gestures and touches starting on inputs never change the
date. The hide-groups preference is remembered, and shared lectures and ungrouped events remain visible.

## Combining programmes

On the first visit, choose a programme (narrow the list by year, level and attendance, or search),
then a group, then **Whole timetable** or **Only some classes**. **My timetable** shows one card per
programme with its group, classes, visibility and **Remove** (with undo); **Add a programme** repeats
the same steps. Each event has a coloured badge with its programme name. Selections persist between
visits, and preferences from earlier versions are kept.

Classes from different programmes are shown as separate cards, even when their
times coincide. An expandable overlap warning lists the conflicting events, times,
and programmes. Month cells mark days containing conflicts with an exclamation mark;
select the date for the labelled events. Events that end exactly when another begins
are not conflicts. Other groups' dimmed/hidden exercises are excluded from conflict
warnings according to each programme's independent group selection.

Removing a programme removes its events immediately. Failed programmes have their
own retry control and do not prevent successfully loaded programmes from displaying.

Use **Hide programme** on a selected programme to temporarily hide its events without
removing it or changing its group. Visibility is remembered on this device and applies
to all views, next/current classes, summaries and overlap warnings. Hidden programmes
still refresh. **Show all programmes** is available when everything is hidden.

Tap the date heading in any view to choose a date. The day view includes total class
time, finishing time and expandable breaks. Summaries exclude other groups' dimmed
events, merge overlapping/touching intervals, and clip overnight classes to that day.

After a successful refresh, changes are compared with the previous successful load
(including a saved offline snapshot). Added, updated and removed events appear in an
expandable per-programme log; affected current cards also have badges. A failed load
never generates removal notices, and a first load without a baseline shows no changes.
The latest non-empty change batch remains until dismissed, replaced by a newer batch,
or the page is reloaded. These are on-device comparisons, not background notifications
or confirmation that a removed class was cancelled.

## Choosing only some classes

Press **Edit** on a programme's card and choose **Only some classes**. Classes are grouped by subject;
expand a subject to choose lectures, labs or groups separately.

Timetables change during the year, so a partial selection is kept up to date after each refresh:

- midterms of a chosen subject, anything in a fully chosen subject, and more of the same activity and
  group are included automatically;
- other new classes are marked **new** on the card and in the list, and left for you to decide.

The programme list, filter buttons and groups come from the published data, so new ones appear without
a code change. Programmes without classes yet say so and fill in once their timetable is published.

## Sharing a timetable

**Share my timetable** in My timetable opens the phone's share menu, or copies a link where there is
none. The link holds the visible programmes, groups and chosen classes as short codes after `#`, which
browsers do not send to the server; class times are always read from the current timetable. Anyone with
the link can see those choices.

Opening a link shows its contents first. Visitors without a timetable can use it as their own. Everyone
else can:

- **View timetable:** shows it under a "Viewing a shared timetable" header until **Back to mine** or a
  reload. Nothing is saved while viewing.
- **Add to mine:** adds the programmes they do not have yet; their own groups and classes stay as they are.
- **Replace my timetable:** can be undone from My timetable, also after closing the app.

Damaged links and programmes or classes that are no longer published are explained.

## Checking the published names

Grouping depends on titles such as `V-Baze podatkov-2. skupina-UNI-Redni`. Unfamiliar names are shown
in full. `npm run check:timetables` reads every published timetable and fails if a name is not
recognised; the **Check timetables** GitHub workflow runs it every Monday. GitHub only starts
scheduled workflows from the default branch (`main`).
