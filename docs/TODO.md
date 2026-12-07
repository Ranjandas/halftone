# Halftone: roadmap

All nine launcher ideas are in the app as browser simulations with sample data. The real Tizen build needs live data and TV platform APIs for each.

Open work is tracked as [GitHub issues](https://github.com/Ranjandas/halftone/issues), grouped into [milestones](https://github.com/Ranjandas/halftone/milestones):

| Milestone | Goal |
| --- | --- |
| [v0.3 Solid on the TV](https://github.com/Ranjandas/halftone/milestone/1) | Everything the launcher already does works reliably on a real Samsung TV, with a quick dev loop |
| [v0.4 Live data](https://github.com/Ranjandas/halftone/milestone/2) | Live weather, sunrise and sunset, morning edition |
| [v0.5 Your launcher](https://github.com/Ranjandas/halftone/milestone/3) | Real installed apps, editable profiles, configurable wind-down and remote keys |
| [Later](https://github.com/Ranjandas/halftone/milestone/4) | Bigger questions and nice-to-haves |

## Done

- [x] Pure logic split into `app/core.js` with unit tests
- [x] Browser tests that drive the launcher with remote keys, plus site checks
- [x] Tailwind compiled at build time (no CDN on the TV)
- [x] Tizen `config.xml` and icon, so the app folder can be packaged as a `.wgt`
- [x] GitHub Pages site with install guide, user guide and live demo
- [x] CI for tests and Pages deployment
- [x] Halftone's own permissions (application.launch, application.info, tv.inputdevice, internet, filesystem.read and filesystem.write for USB backups)
- [x] Release workflow: `Halftone.wgt` attached to each `v*` tag
- [x] Installed end to end on the S90H: Developer Mode, Samsung certificate, signed build (v0.2.0)
- [x] Wallpaper performance on the TV GPU: a cheaper TV render path keeps Flowing motion at 60 fps (v0.2.0)
- [x] Stage scaling, settings previews and scrolling fixed on the TV (v0.2.0)
- [x] Literata and Figtree bundled in `app/fonts/`, so the TV needs no internet for type (#5)
- [x] `app/index.html` split into styles (`app/css/`) and one script per area (`app/js/`) (#11)
- [x] Settings saved as changes from the defaults, with a version and migration from v0.2 (#10)
- [x] Weather provider chosen: Open-Meteo, free and keyless ([docs/weather.md](weather.md)) (#12)
- [x] Live weather card: Open-Meteo forecast, place search or detect, 30-minute refresh, cached with a calm offline state (#13)
- [x] Weather wallpaper follows live conditions, with night variants and a gentle fade between them (#14)
- [x] Follows the day switches at the real sunrise and sunset, with a theme per part of the day (#15)
- [x] Morning edition: real sunset, 159 words, and an optional calendar line from a private iCal link (#16)
- [x] Wind-down quiet hours and break reminder are settings; a session is defined and restarts after ambient mode or sleep (#19)
- [x] Colour buttons can be remapped per profile, including to open an app (#20)
- [x] Editable profiles: rename, picture, colour, Kids on or off, add and remove, and an optional Kids PIN (#18)
- [x] Back up and restore all settings: USB drive on the TV, a file in a browser, or a web link (#22)
- [x] OLED care: the home screen shifts a few pixels every 3 minutes (#25)
- [x] `npm run deploy`: build or fetch a release, sign, install and launch on the TV in one command (#8)
- [x] Debugging on a retail TV documented, with a diagnostics server and script behind `--diag` ([docs/debugging-on-tv.md](debugging-on-tv.md)) (#9)
