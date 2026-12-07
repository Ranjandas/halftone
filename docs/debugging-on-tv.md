# Debugging on a retail Samsung TV

A retail TV in Developer Mode installs and runs your build, but that is about all it lets you do. `sdb shell` is refused, `sdb capture` (screenshots) is refused, and the web inspector that Tizen Studio offers for emulators and developer TVs is blocked. When something works in Chrome and not on the TV, you need another way to see inside.

What worked while fixing the v0.2.0 frame rate and stage scaling on an S90H:

1. **A quick dev loop:** one command to build, sign, install and launch (`npm run deploy`).
2. **A diagnostics script** in the build that reports to a small server on your laptop: frame rate, key latency, errors and computed styles.
3. **Synthetic remote presses** from the laptop, so you can drive the UI and read the numbers without picking up the remote.

## 1. The dev loop

One-time setup (see the [install guide](https://ranjandas.github.io/halftone/install.html) for details):

- Turn on Developer Mode on the TV with your laptop's IP address, then **switch the TV fully off and on at the wall or with a long press of power**. The developer port (26101) only opens after a real power cycle, not after standby.
- Install Tizen Studio with the TV extensions, and create a Samsung certificate profile with the Certificate Manager. Its name is the security profile (we use `halftone`).

Then, from the repository:

```sh
export TV_HOST=192.168.1.50          # the TV's address
export TIZEN_PROFILE=halftone        # your certificate profile (default: halftone)
npm run deploy                       # build CSS, sign, install, launch
npm run deploy -- --release v0.2.0   # or re-sign and install a GitHub release
npm run deploy -- --dry-run          # print the commands only
```

`TIZEN_HOME` points at Tizen Studio if it isn't in `~/tizen-studio`. The script does what used to be three commands and a rename:

- `tizen package` names the `.wgt` after the app's display name, and a filename with spaces breaks `tizen install`, so the script renames it to `Halftone.wgt`.
- A release `.wgt` is unsigned. The TV only installs packages signed with a certificate that lists its DUID, so `--release` unzips the release and signs it with your profile first.

## 2. Diagnostics

Start the server on your laptop, then deploy a build that reports to it:

```sh
npm run diag                                              # listens on port 8787
DIAG_URL=http://192.168.1.20:8787 npm run deploy -- --diag   # your laptop's address
```

The TV must be able to reach the laptop on that port, so allow it through the laptop's firewall. `--diag` adds `scripts/tv-diag.js` to the staged copy of the app only. Release packages (`npm run package` and the release workflow) never include it.

The server prints one line per report and appends every report to `build/diag.log` as JSON lines. For example:

```
hello Mozilla/5.0 (SMART-TV; LINUX; Tizen 10.0) ... Chrome/130 TV Safari/537.36
  screen 1920,1080 dpr 1 viewport 1920,1080 inner 2400,1350
fps 58.9  dots  #e4eae2
key ArrowDown: 34 ms to screen
ERROR Cannot read properties of null (reading 'focus') (file:///.../overlays.js:12)
```

| Report | What it tells you |
| --- | --- |
| `hello` | User agent, screen size, device pixel ratio, and both viewport measures. On the S90H `innerWidth` read 2400 while the screen is 1920, which is why the stage now scales by `clientWidth`. |
| `fps` | Frames drawn per second, every 5 seconds, with the theme's paper colour and the wallpaper look. Below about 50 on Flowing motion, something on the wallpaper is being re-rasterised every frame. |
| `key` | Time from a key press to the second frame after it: roughly what you feel as remote lag. |
| `error` | Uncaught errors, with file and line. |
| `styles` | Computed `transform`, `filter`, `mask-image`, `mix-blend-mode`, `will-change`, animation and size of an element, on request. Use it to confirm the TV render path (`.tv`) is really in effect. |

Type `probe` into the server to get a read-only survey of what the TV's platform offers a sideloaded app: the installed apps (ids, names, icons), the remote keys it can register, recent-app history, TV inputs, and which `tizen` and `webapis` modules exist. Each call that the TV refuses is reported with its error, which is the answer for features that depend on it.

## 3. Driving the TV from the laptop

Type into the server's terminal:

```
key ArrowDown          one remote press (arrows, Enter, Escape, and 1-4 for red, green, yellow and blue)
keys 2 2 2 2           several presses, one a second (here: step through four wallpaper patterns)
styles #inks           computed styles of the first element matching a selector
```

A typical check is `keys 1 1 1 1 1 1 1` to step through every theme while watching the `fps` lines, then `styles #scr` to confirm the dot screen is a still layer.

## What we learned on the S90H

- **The GPU is fill-rate bound.** Anything masked, filtered or blended over the moving ink blobs re-rasterises the whole 2.7k sheet every frame (about 6 fps). The TV path draws the dot screen as a still layer with holes laid over the inks, bakes the paper fibre into it, and drops blur and saturation. That gives 58–60 fps. Keep new effects to `opacity` and `transform`/`translate` on already composited layers.
- **Viewport sizes lie.** Use `document.documentElement.clientWidth/Height` to fit the stage.
- **Keys:** register the colour keys with `tizen.tvinputdevice.registerKeyBatch`, and read Back as key code 10009. The on-screen keyboard's Done key is 65376.
- **Background apps (still to confirm):** the session timer assumes Halftone's timers keep running, slowly, while another app is in front, and stop while the TV sleeps. That is how it tells "watching Netflix" from "TV was off". Check it with `fps` and `key` reports before and after opening an app and after standby.
