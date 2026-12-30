# Reading Log

Log the page you're on and it works out the rest: pages read, a streak, when you'll finish the book, and whether you're on track for your yearly goal. Works offline and installs on your phone.

**Live app:** https://shadykadry.github.io/reading-log/ · **[Try it with sample data](https://shadykadry.github.io/reading-log/?demo)**

## Read every day
- **Daily page goal** (10 by default, change it in Settings) with a progress bar on the Now screen and ✓ on the days you hit it.
- **Streak with freezes**: every 7 days in a row earns a freeze (hold 2); a missed day uses one, so a rough shift week doesn't break it.
- **Reading timer**: tap “Read for 10 min” (or 5 / 20), put the phone down, and when it buzzes, log your page.
- [Home](https://shadykadry.github.io/) shows your reading streak and today's pages, and the evening reminder mentions it if you haven't read yet.

## Why it exists

[Shift Rhythm](https://github.com/ShadyKadry/shift-rhythm) already has a Reading habit with a daily page target per shift type. That covers *reading every day*. This covers the books themselves: what you're reading, how far you are, and what you finished this year. Goodreads and StoryGraph do this too, but they're social networks with accounts. This is a private log that lives on your phone.

## What it does

| Screen | What you get |
|--------|--------------|
| **Reading** | Every book you're reading with a progress bar. Type the page you're on (or tap +10 / +25), and it records how many pages you read. It estimates when you'll finish at your recent pace. Streak, pages in the last 7 days, and books this year against your goal. |
| **Books** | Add books (title, author, pages, or type the ISBN and tap *Look up* to fill them in from [Open Library](https://openlibrary.org/), free and without an account), filter by Reading / Want to read / Finished / Dropped, rate them, add notes. Reaching the last page marks a book finished. |
| **Stats** | Pages per month for any year (with a table view), books finished with how long each took, average rating. |
| **Settings** | Yearly goal, theme, backup and restore, delete everything. |

A few rules worth knowing:
- **Streak:** days in a row with any reading. Today doesn't break it until the day is over.
- **Finish estimate:** pages read in that book over the last 14 days, per day. A book you started recently is averaged over the days since you started (at least 3, so one long first session doesn't promise too much).
- **Yearly goal:** counts from the day you added your first book, so starting in December doesn't put you 11 books behind.

## Install on your phone

Open the live app in Chrome on Android → menu → **Add to Home screen**. It works offline after the first visit.

## Your data

Stored in your browser (`localStorage`). No account and no tracking. **Settings → Export backup** saves everything as JSON; **Import backup** restores it on any device.

**Sync (optional, nothing to set up here):** if [Shift Rhythm](https://github.com/ShadyKadry/shift-rhythm)’s sync is on in the same browser, Reading Log uses the same secret GitHub gist, token and passphrase (the apps share the site, so they share that setting) and keeps its data in its own file, `reading-log.json`, encrypted the same way. Newest copy wins; a device with the wrong passphrase never uploads. [Home](https://shadykadry.github.io/) shows your current book next to the other apps.

## Run it locally

No build step, no dependencies. Node 20+ is only needed for the dev server and tests.

```
npm start      # http://localhost:5173
npm test       # logic tests (node --test)
npm run icons  # regenerate the PNG icons
```

## How it's built

Plain HTML, CSS and JavaScript modules. `js/reading.js` holds all the logic (pure functions, tested in `tests/`). Each screen is a module in `js/views/`. The app opens from files stored on the device, so it starts at once even offline; a new version downloads in the background (`sw.js`, `js/updates.js`). GitHub Actions runs the tests and deploys to GitHub Pages on every push to `main`.

## License

MIT
