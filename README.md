# Shift Roster

Free 24/7 shift roster generator: website, admin page and Android app.

- Website: https://shiftroster.customercareone.com
- Admin page: https://shiftroster.customercareone.com/perunna

| Path | What it is |
| --- | --- |
| `content/` | Everything the admin page changes: `site.json` (settings, adverts, questions), `home.md`, `pages/` |
| `src/app.js`, `src/tool.html`, `src/app.css` | The roster tool, shared by the website and the app |
| `src/admin/` | The admin page |
| `src/native.js` | Android features: sharing files, back button, AdMob banner |
| `build.mjs` | Builds the website (`dist/`) and the app's web files (`www/`) |
| `android/` | Android project |
| `docs/` | Going live, Google Play release, store listing, data safety answers |

```bash
npm ci
npm run build && npm test
npm run sync && cd android && ./gradlew assembleDebug
```

What people type into the tool stays on their device. Never add real names to this repository: it is public.
