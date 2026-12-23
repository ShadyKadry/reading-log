# Changelog

## 1.3.2 (2026-12-23)
- Fix: when a second device joins sync, the synced copy now always wins the first time. Before, a nearly empty device with a recent change could overwrite the real data. A copy of what the device had is kept in the browser.

## 1.3.1 (2026-12-20)
- Import backup: the file picker no longer greys out files on Android phones, which often save them without a file type. Files the app can't read are still rejected with a message.

## 1.3.0 (2026-12-20)

- Add a book by ISBN: tap Look up and title, author and page count come from Open Library (free, no account). Fill in by hand if it isn't found.

## 1.2.0 (2026-12-19)
- **Daily page goal** (default 10, in Settings) with a progress bar at the top of Now, and ✓ on the days you hit it.
- **Streak freezes**: every 7 days in a row earns one (hold 2); a missed day uses it, so a rough shift week doesn't break the streak.
- **Reading timer**: “Read for 10 min” (or 5 / 20). It buzzes when the time is up and jumps to “Now on page”.
- Small celebrations: first pages of the day, daily goal done, streak milestones, finished books.

## 1.1.1 (2026-12-13)
- **Home button** in the top bar: one tap back to [Home](https://shadykadry.github.io/), the page with all your apps.

## 1.1.0 (2026-12-13)
- **Sync through Shift Rhythm**: when Shift Rhythm’s sync is on in the same browser, your books sync in the same secret, passphrase-encrypted gist as `reading-log.json`, so they are on all your devices and in the home server’s nightly backup. Nothing to set up. ([#1](https://github.com/ShadyKadry/reading-log/issues/1))
- Shows up on [Home](https://shadykadry.github.io/): current book, page and finish estimate.

## 1.0.0 (2026-12-12)
- First release: books with status, "now on page" logging with +10/+25, finish estimate, streak, yearly goal, pages per month, ratings and notes, JSON backup, dark/light theme, offline PWA, `?demo` sample data.
