# Equipment Maintenance Manager

A complete, offline-first equipment/warranty/service tracker: Home, History,
Reminder, Report, and Settings — bottom-nav mobile app, maroon & cream
Material theme, Bengali/English switch, PIN lock, backup/restore, PDF/WhatsApp
report sharing, and a lightweight built-in dashboard (no chart library
needed).

## Try it right now
Open `index.html` in any browser (desktop or your phone's browser) — no
server, build step, or install required. All data is stored locally
(`localStorage`) so it works fully offline after the first load, and nothing
is lost between sessions.

## What's implemented
- **Home** — default categories (Water Filter, IPS Battery, AC, Washing
  Machine, Refrigerator, Other) + unlimited custom categories with icon
  picker; "Needs Attention" preview.
- **Equipment form** — every field you listed (name, brand, model, serial,
  location, barcode, QR, dates, price, warranty, service interval, photo,
  receipt), with warranty-expiry and next-service-date **auto-calculated**
  as you type. Scan button uses the device's native `BarcodeDetector` API
  when available (most Android WebViews) to read a barcode/QR from a photo
  straight into the Serial field.
- **History** — search + filter by category/brand/date.
- **Reminder** — warranty (90/30/7 day + expired) and service (due/overdue)
  alerts, color-coded, with a tab filter. Fires a real browser/Android
  notification for urgent items on load.
- **Report** — summary cards, Purchase and Service tables, Export PDF
  (print-to-PDF), Print, Share, and **Share via WhatsApp** (opens `wa.me`
  with a formatted report — pre-fills the number you type in).
- **Settings** — trial countdown (auto-decrements daily) with an Activate
  screen, EN/বাংলা instant language switch, PIN lock with a lock screen +
  keypad, fingerprint toggle, Auto Backup toggle, Backup Now (downloads a
  JSON file), Restore Backup (re-imports it), and the support block wired to
  `tel:01723500365` and WhatsApp.

## Two honest limitations to know about
1. **This isn't a compiled `.apk` file yet.** I don't have the Android SDK,
   Gradle, or network access in this sandbox, so I can't run the build
   myself. What you have is the real, finished app source — turning it into
   an installable APK is 3 commands on your own machine (below), or you can
   drop this folder into any free Capacitor/PWA-to-APK build service.
2. **Local storage vs. SQLite.** The app currently stores data in the
   browser's `localStorage`, structured exactly like SQLite tables, so it's
   already offline-first and durable. `js/db.js` is written as the single
   swap point — replace its `load()`/`save()` bodies with
   `@capacitor-community/sqlite` calls to move to a real on-device SQLite
   file without touching any other file. I included that package in
   `package.json` already.

## Turning this into a real APK
Requires Node.js and Android Studio installed on your computer (free).

```bash
cd equipment-manager
npm install
npx cap add android      # generates the native android/ project
npx cap sync android
npx cap open android     # opens Android Studio — click Run, or
                          # Build > Generate Signed Bundle/APK for a release build
```

That's it — Capacitor wraps this exact HTML/CSS/JS as the app's UI inside a
native Android shell, so everything you see in the browser preview behaves
identically in the APK, plus you gain access to native plugins already
listed in `package.json`:
- `@capacitor/local-notifications` — real scheduled Android notifications
  (swap into `maybeNotify()` in `js/app.js`)
- `@capacitor-community/sqlite` — real on-device SQLite (swap into
  `js/db.js`)
- `@aparajita/capacitor-biometric-auth` — real fingerplant/face unlock
  (swap into `tryFingerprintUnlock()` in `js/app.js`)

## Project structure
```
equipment-manager/
├── index.html          all 5 screens + modals
├── css/style.css        maroon/cream Material theme, 16-20px radius
├── js/i18n.js           English + Bengali dictionary
├── js/db.js             local data layer (localStorage today, SQLite-ready)
├── js/app.js             all app logic
├── capacitor.config.json
└── package.json
```

## Notes on the license/trial system
The trial counts down from install date automatically (stored locally) and
any 10+ character key unlocks it in this demo build — for production you'd
verify keys against your own license server rather than accepting any
string; happy to wire that up if you tell me what backend you're using.
