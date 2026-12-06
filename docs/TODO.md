# Halftone: build to-do

All nine launcher ideas are in the app as browser simulations with sample data. The real Tizen build needs live data and TV platform APIs for each.

## Done

- [x] Pure logic split into `app/core.js` with unit tests
- [x] Browser tests that drive the launcher with remote keys, plus site checks
- [x] Tailwind compiled at build time (no CDN on the TV)
- [x] Tizen `config.xml` and icon, so the app folder can be packaged as a `.wgt`
- [x] GitHub Pages site with install guide, user guide and live demo
- [x] CI for tests and Pages deployment
- [x] Halftone's own permissions (application.launch, application.info, tv.inputdevice, internet)
- [x] Release workflow: `Halftone.wgt` attached to each `v*` tag

## Feature to-dos

| Feature | In the mock-up | To do for the real build |
| --- | --- | --- |
| Paper that follows the day | "Follows the day" theme: Riso 5 am, Sea glass 9 am, Kraft 4 pm, Night paper 7 pm, with an e-ink flash | Use real sunrise and sunset for the TV's location; let people choose the theme for each part of the day |
| Weather in the wallpaper | "Weather" pattern: sun → halftone, partly cloudy → crosshatch, fog → stipple, rain → slanted lines | Drive it from live weather; transitions on change; night variants |
| Morning edition | Edition number, word of the day (8 words), sample sunset | Bigger word or quote source; real sunset; optional calendar line |
| Weather card | Sample data for 4 cities | Live weather API with caching and offline state; location; API key storage |
| Ambient mode | After 1, 5 or 15 idle minutes or yellow button; clock moves a few pixels each minute | Hook into TV idle and screensaver events; verify burn-in benefit; dim panel if possible |
| Coloured remote buttons | Red theme, green pattern, yellow ambient, blue profiles (keys 1–4 stand in) | Register colour keys; test on the real remote; allow remapping |
| Gentle wind-down | "Time for a break?" after 2 h; paper warms and dims 10 pm–5 am | Make threshold and quiet hours settings; define a session |
| Continue watching | 4 invented shows with generated duotone posters | Find a real data source (most streaming apps don't share watch history); fall back to recent apps or deep links |
| Profiles | You, Guest, Kids with separate settings; optional "Who's watching?" | Editable names and avatars; optional PIN to leave Kids |
| Rearranging tiles | Hold OK or M, move with left/right, down to hide; restore in settings. Tiles open the matching installed app by name | Build the app row from the installed apps list (icons, add/remove) |
| Settings and themes | 7 themes, 8 patterns, per-profile settings in localStorage | App storage instead of localStorage; import/export |

## Platform groundwork

- [ ] Try the install guide end to end on the S90H: Developer Mode, Samsung certificate, signed build ([quick-start](https://developer.samsung.com/smarttv/develop/getting-started/quick-start-guide.html), [first TV app](https://docs.tizen.org/application/web/get-started/tv/first-samsung-tv-app))
- [ ] Split `app/index.html` further into modules: wallpaper, home rows, settings, overlays, navigation, storage
- [ ] Test Back and colour keys on the real remote (registration is in place)
- [ ] Check app launching on the S90H (tiles match installed apps by name)
- [ ] Switch HDMI/USB inputs from the Inputs row (needs a TV source API and permission)
- [ ] Signed `.wgt` for TVs older than Tizen 7, where installers don't re-sign ([App Manager sample](https://docs.tizen.org/development/sample/web/Application/App_Manager))
- [ ] Test wallpaper performance on the TV GPU; fall back to canvas or pre-rendered wallpaper if needed
- [ ] Keep the 1920×1080 layout scaled to 4K; check text sharpness
- [ ] Move settings into app storage
- [ ] Bundle the two typefaces with the app so it works without internet

## Open questions and risks

- **Can it be the real home screen?** Samsung TVs open Smart Hub as home; a sideloaded app may only launch from the apps list. Check early on the S90H.
- **Continue watching data.** Streaming apps rarely share progress; this row may become recent apps or deep links.
- **Weather provider.** Choose one, check free tier and terms, decide where the key lives.
- **Store or sideload.** Store needs a seller account and review; Developer Mode is enough for personal use.
- **Burn-in.** Ambient mode shifts the clock; consider shifting the whole layout a few pixels over time during normal use too.
