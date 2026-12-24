# fitness-tracker

Personal fitness PWA. GitHub Pages serves the front end; `Code.gs` is the Google Apps Script
that syncs to Google Sheets. There is no build step: the files below are served as they are.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page markup, tab panels, Settings, overlays |
| `styles.css` | All styling |
| `app.js` | All logic: rendering, logging, sync, timers, settings |
| `data-exercises.js` | The training program: weekly sessions, reserve moves, warm-ups, setup text, muscle maps |
| `data-figures.js` | Exercise figure drawings (animated SVG), captions, setup pictures |
| `data-food.js` | Recipe Library and nutrition tip lists |
| `data-yoga.js` | Yoga pose library, pose drawings, preset flows |
| `service-worker.js` | Offline cache |
| `Code.gs` | Apps Script backend (deployed separately in Google) |

The `data-*.js` files are plain tables loaded before `app.js`. To change an exercise, recipe or
pose, edit the data file; `app.js` has a one-line pointer where each table used to sit.

## Gym sessions

`data-exercises.js` holds the gym plan: `DS_GYM_PLAN` (Upper and Lower: moves, sets, reps), `DS_GYM_MOVES`
(machine version of each home move) and `DS_GYM_BACKUPS` / `DS_GYM_ALTS` (busy-machine swaps). A backup copies its
muscle credit from the move it stands in for. Gym ids start with `gym-` or `egym-`; their loads are plain pounds.

## Private Google Sheets sync

The GitHub Pages app uses Google sign-in and calls an Apps Script API executable. Your existing web app deployment can be set to **Only myself** or archived. An API executable is a separate deployment and also needs **Only myself** access.

1. Set the existing web app's access to **Only myself** or archive it. Check for older public deployments under **Deploy → Manage deployments**.
2. In the spreadsheet's bound Apps Script project, replace the old script with `Code.gs`. Save and run `configureFitnessSheet` once in the editor. This stores the bound spreadsheet ID for API calls, which do not have an active sheet.
3. Link the Apps Script project to a [standard Google Cloud project](https://developers.google.com/apps-script/guides/cloud-platform-projects) and enable the **Google Apps Script API** there. In that same Cloud project, configure the OAuth consent screen and create a **Web application** OAuth client. Add the origin of your GitHub Pages site under **Authorized JavaScript origins**, for example `https://your-account.github.io`. If the consent screen uses External testing, add the deploying account as a test user. The app requests the Google Sheets read/write scope. Check **Project OAuth Scopes** in Apps Script if your project contains any additional code.
4. In Apps Script, choose **Deploy → New deployment → API executable**, select **Only myself**, deploy, and copy its **deployment ID** from **Manage deployments**. For later releases, edit the existing API executable deployment to use the new script version.
5. Publish the updated frontend files to the same GitHub Pages site. In **Settings → Google Sheets & Security**, enter the API executable deployment ID and web OAuth client ID, then **Sign in to sync with Google Sheets** using the deploying Google account. The frontend only needs the client ID. Keep the client secret out of the frontend.
6. Add or edit an entry, use **Backup Now**, then check that the exact change appears in the spreadsheet.

The app uses an in-memory Google access token. Sign in again after a full reload or token expiry. The existing device log remains in browser storage and pending changes can sync after reconnecting. A cloud backup is confirmed only after the write calls succeed.

[Google Apps Script API setup](https://developers.google.com/apps-script/api/how-tos/execute) · [Google browser OAuth setup](https://developers.google.com/identity/oauth2/web/guides/use-token-model)

## Releasing a build

Bump the same number in three places, every time:

1. `APP_BUILD` in `app.js`
2. every `?v=` in `index.html` (stylesheet and all five scripts share one number)
3. `CACHE_VERSION` in `service-worker.js`

Then run `node --check` on `app.js` and each `data-*.js`.

## Error handling

A `catch` must not swallow an error silently. Call `ftCaught(e,'functionName')`; it records the
error on the device (Settings → Sync & Backup → "Caught errors") and in the console.
Leave a catch empty only for best-effort device calls: vibrate, audio, wake lock, focus, scroll.
Do not wrap calls in `typeof fn==='function'` checks for functions defined in this repo.
