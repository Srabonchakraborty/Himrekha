# Himrekha (হিমরেখা)

A 3D alpine skiing game that runs in the browser. Pick a mountain, a ride and a time of day, then race five rivals through the gates to the frozen lake.

[**[Play it now](https://srabonchakraborty.github.io/Himrekha/)** · [Live multiplayer version](https://claude.ai/artifact/PPZDuVLKQYBh8CUxNe9iBk) · [Android app](download) · [বাংলায় পড়ুন](README.bn.md)](README.bn.md) · [Play the live multiplayer version](https://claude.ai/artifact/PPZDuVLKQYBh8CUxNe9iBk) · [Android app](download)

![The summit of Fuji with a skier, a snowmobile and a husky](docs/home.jpg)

| | |
|---|---|
| ![Everest by day](docs/everest.jpg) | ![Matterhorn by day](docs/matterhorn.jpg) |
| ![Fuji in low sunlight](docs/fuji.jpg) | ![Himrekha at night with neon gates](docs/night.jpg) |

## What is in it

- Four mountains: Himrekha, Everest, Matterhorn and Fuji. They are modelled on the real shapes, not on survey data.
- Five rides that handle differently: skis, snowboard, snow bike, wooden sled and snowmobile.
- Three kinds of light: Sunlight, Day and a neon Night.
- A skier you shape yourself, or build from a photo. The photo is read on the device and never uploaded.
- A profile each player makes for themselves, outfits, pets, awards, crystals and best times for every mountain.
- Works without internet once it is installed.

## Play it on your computer

You need Python 3. On Windows, double-click `start.bat`. On macOS or Linux, run `./start.sh`. Then open <http://localhost:8000>.

Opening `game/index.html` directly will not work, because browsers do not load game files from a plain folder.

## Put it online

1. Push this folder to a GitHub repository, on the branch `main`.
2. Open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Open the **Actions** tab, choose **Website** and press **Run workflow**. The address appears on that page when it finishes.

After that, every push to `main` that changes `game/` updates the site. On an iPhone, open the address in Safari and tap **Share > Add to Home Screen**. On Android, use **Install** in the game's settings or in the Chrome menu. It then opens full screen and works offline.

The game needs a browser with WebGL 2 and import maps: Chrome or Edge 89, Firefox 108, Safari 16.4, or later.

## The Android app

`Himrekha.apk`, in the [`download`](download) folder, installs on Android 7 or later. To build it again on Ubuntu 24.04:

```bash
sudo apt install openjdk-21-jdk-headless aapt apksigner zipalign dalvik-exchange libandroid-23-java
VC=3 VN=1.0.2 ./android/build.sh
```

`VC` must go up by one for each release. The app is signed with `android/key/signing.pem`. Git ignores that file on purpose: anyone who has it can sign updates in your name, and without it you cannot update an app that people have already installed. Keep a copy somewhere safe.

The **Android app** workflow in the Actions tab builds it on GitHub instead. Save the text of `signing.pem` as a repository secret named `SIGNING_PEM` first.

## Controls

| Key | On a phone | What it does |
|---|---|---|
| ← → | Pad on the left | Steer. In the air with Space: spin |
| ↑ | Automatic | Tuck for speed |
| ↓ | Brake | Brake |
| Space | Jump | Hold and release to jump. Hold in the air for a grab, add ↑ ↓ to flip |
| Shift | Flow | Burst of speed |
| C, M, G | | Camera, motion blur, colour grade |
| Esc | Back button | Pause |

## What is where

| Folder | What it holds |
|---|---|
| `game/` | The whole game. This folder is the website |
| `game/js/` | The code: `main.js` menus, `game.js` racing, `world.js` scenery, `post.js` picture, `body.js` and `head.js` the skier, `rides.js`, `places.js`, `terrain.js` |
| `game/data/`, `game/music/` | Mountains, textures, face model, soundtrack |
| `game/lib/` | Libraries and fonts made by others |
| `website/` | A Game Zone page for a Next.js site, with [setup steps in Bangla](website/README.bn.md) |
| `android/` | The Android app around the game, and its build script |
| `tools/` | The scripts that made the mountains, textures, music and button pictures |
| `tests/` | A play-through and an offline check |
| `licenses/` | Licence texts for everything in `game/lib/` and the borrowed data |

The generated files are already in the repository, so you only need `tools/` to change them. See [tools/README.md](tools/README.md).

## Live play

Racing friends, chat and shared rankings need a server. The [live version](https://claude.ai/artifact/PPZDuVLKQYBh8CUxNe9iBk) uses the one built into Claude artifacts, through `game/js/net.js`. This standalone edition turns those parts off with `self.APP = 1` in `game/index.html`. To bring them back on your own site, provide a `window.claude.use()` that returns `room`, `user` and `db` objects with the same calls, or rewrite `net.js` for a service of your choice.

## Tests

```bash
pip install playwright && playwright install chromium
python tests/smoke.py     # a new player's first race on every mountain and ride
python tests/offline.py   # the website with its server gone
```

They pass in Chromium. The game has not been tested on an iPhone, and the two GitHub workflows have not been run yet.

## Credits and licence

See [CREDITS.md](CREDITS.md) for every library, font, dataset and tool. The parts made by others keep their own licences. No licence has been chosen for the game itself yet, so for now others may read the code but not reuse it. Add a `LICENSE` file to change that.
