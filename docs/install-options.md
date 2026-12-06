# Install options for Halftone

Findings from 6 December 2026, from reading the TizenBrew and TizenBrew Installer source code.

Every route outside the Samsung store needs **Developer Mode** turned on once (Apps panel → type 12345 → On → your computer's IP → restart).

## 1. Install the .wgt with TizenBrew Installer (no Tizen Studio)

[TizenBrew Installer](https://github.com/reisxd/TizenBrewInstaller/releases/latest) runs on Windows, macOS and Linux.

- Its "install from GitHub" option takes `user/repo`, fetches the **latest release**, and installs the first `.wgt` or `.tpk` attached to it (`GitHubAPI.js`, `index.js` in the installer service).
- On **Tizen 7 or newer** it re-signs the package with your own Samsung certificate before installing. You sign in to your Samsung account once. On older TVs it installs the file as it is, so it must already be signed.
- So for newer TVs, installing Halftone becomes: turn on Developer Mode, open the installer, enter `Ranjandas/halftone`.

Our `Release` workflow publishes an unsigned `Halftone.wgt` on every `v*` tag, which works with this flow on Tizen 7+.

Other tools that install any `.wgt` the same way: [Samsung Jellyfin Installer / Apps2Samsung](https://github.com/Jellyfin2Samsung/Samsung-Jellyfin-Installer).

## 2. Run Halftone as a TizenBrew module

[TizenBrew](https://github.com/reisxd/TizenBrew) (GPL-3.0, Tizen 3.0+ / 2017+ TVs, last commit May 2026) is an app you install once. It then loads "modules" without reinstalling anything.

How modules work (`service-nextgen/service/utils/moduleLoader.js`):

- A module is named like `npm/<package>` or `gh/<user>/<repo>`. TizenBrew reads its `package.json` from jsDelivr (`https://cdn.jsdelivr.net/<module>/package.json`).
- An **app module** sets `"packageType": "app"`, `"appName"`, `"appPath"` (for example `app/index.html`) and `"keys"` (remote keys to register).
- Files are fetched from jsDelivr on demand and served to the TV by TizenBrew's local service at `127.0.0.1:8081`. Nothing is installed, so **updates arrive automatically**.
- The module runs inside TizenBrew's own window, so it gets TizenBrew's privileges, including `application.launch` (needed to open other apps) and `tv.inputdevice`.
- TizenBrew can **auto-launch one module** when TizenBrew starts.

What Halftone would need: add the four fields to the root `package.json`, then users add `gh/Ranjandas/halftone` in TizenBrew. No npm publishing is required.

Trade-offs:

| | .wgt via installer | TizenBrew module |
| --- | --- | --- |
| First install | Developer Mode + installer, enter `Ranjandas/halftone` | Developer Mode + installer to get TizenBrew, then add the module |
| Updates | Reinstall each release | Automatic (jsDelivr caches a branch for up to about 12 hours; tags are immediate) |
| Works offline | Yes, apart from web fonts | No, files come from jsDelivr each launch |
| Shows up as | Its own app, "Halftone" | Inside TizenBrew |
| Depends on | The installer, once | TizenBrew staying maintained |

## 3. Samsung store

The only true one-click route. It needs a Samsung seller account and Samsung's review. A launcher-style app may not be accepted. Not pursued yet.

## Open questions

- Neither route makes Halftone the TV's default home screen. TizenBrew can auto-launch Halftone, but TizenBrew itself still has to be opened.
- Older TVs (Tizen 6 and below) need a pre-signed `.wgt`. CI could sign it with a Tizen developer certificate if anyone needs that.
