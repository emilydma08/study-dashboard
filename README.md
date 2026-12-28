# Study dashboard

A timer, music, tasks, goals and stats for studying. It's built with React, Vite and Tailwind.

## Run it

```sh
npm install     # the first time, and whenever package.json changes
npm run dev
```

Then open http://localhost:5173. Opening `index.html` as a file doesn't work, because YouTube won't play there.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run build` | Makes a static copy of the app in `dist` |
| `npm run preview` | Shows that copy in the browser |

## Add playlists

Either choose **Add a playlist** under the video, or list them in `src/config/playlists.js`:

```js
export const playlists = [
  { name: 'Rain sounds', url: 'https://www.youtube.com/playlist?list=...' },
];
```

Playlists must be public or unlisted. Ones from the file can only be renamed or removed in the file.

## Log in and sync

Open **Settings**, enter a username and a passcode of at least 6 characters, and choose **Create account**. On another device, choose **Log in** instead. Without an account, everything stays in that one browser.

- Changes made offline are sent when you're back online.
- The running timer, the video size and the volume stay on each device.
- Logging out empties that browser. The data stays in your account.
- There's no "forgot passcode" email, so keep the passcode somewhere safe.

### Firebase setup, once

In the [Firebase console](https://console.firebase.google.com):

1. **Authentication → Sign-in method:** turn on **Email/Password**. The app turns a username into a made-up email address, because Firebase needs one.
2. **Firestore → Rules:** paste in all of `firestore.rules` and publish. Do this again whenever that file changes. The rules keep each account's data private, so review them before you share the app with others.

To use another Firebase project, change `src/config/firebase.js`.

## Back up your data

In **Log → Back up or restore**:

- **Export to a file** saves everything as a JSON file.
- **Import a file** checks the file, asks you first, and then replaces what's there. If you're logged in, that includes your account.

The backup doesn't include a session that's still running, or playlists from `playlists.js`.

## How the files are organized

| Where | What |
| --- | --- |
| `src/config` | Playlists and the Firebase project |
| `src/index.css` | Colors, fonts and spacing are at the top |
| `src/screens` | Study, Goals, Stats and Log |
| `src/components` | The parts of the screens |
| `src/state` | What the screens share. `actions.js` has every change to the data |
| `src/lib` | Rules without any screen: timer math, stats, ratings, dates, backups |
| `src/lib/storage.js` | Saves to the browser. To change the shape of the data, raise its version and add a migration there |
| `src/lib/cloud.js` | Everything that talks to Firebase |
| `firestore.rules` | Who can read and write what in the database |
| `tests` | Tests for `src/lib` and `actions.js` |

Totals, streaks and goal results are always worked out from the saved sessions, never stored.
