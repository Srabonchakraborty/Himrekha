# Credits

Everything here that was not made for this game, and every tool that helped make it.

## Inside the game

| What | Version | Used for | Licence |
|---|---|---|---|
| [three.js](https://threejs.org) | 0.170.0 | Drawing 3D with WebGL | [MIT](licenses/three.js-MIT.txt) |
| [face-api](https://github.com/vladmandic/face-api) by Vladimir Mandic, with its face detector and landmark weights (`data/facenet.json`) | 1.7.15 | Finding the face in a player's photo, on the device | [MIT](licenses/face-api-MIT.txt) |
| [MediaPipe canonical face model](https://github.com/google-ai-edge/mediapipe) by Google | | Base shape of the head (`data/face.json`). Changed: repacked as JSON, with eye openings listed separately | [Apache 2.0](licenses/Apache-2.0.txt) |
| [@pmndrs/assets](https://github.com/pmndrs/assets) normal maps | 1.7.0 | Eleven of the twelve surface textures (`tools/normals/`, packed into `data/surf.jpg`) | [CC0 1.0](licenses/pmndrs-assets-CC0.txt) |
| Marcellus by Astigmatic | | Headings | [OFL 1.1](licenses/font-marcellus-OFL.txt) |
| Hind Siliguri by Indian Type Foundry | | Text, English and Bangla | [OFL 1.1](licenses/font-hind-siliguri-OFL.txt) |
| Barlow Condensed by The Barlow Project Authors | | Numbers | [OFL 1.1](licenses/font-barlow-condensed-OFL.txt) |

The fonts come from the [Fontsource](https://fontsource.org) packages.

## Made for this game

The mountains, trees, buildings, skier, clothes, pets, rides, icon, sounds and all four pieces of music are produced by the code in this repository. No recordings, 3D models or pictures from other games are used.

## Tools

| Tool | Used for |
|---|---|
| [Claude](https://claude.ai) by Anthropic | Writing the code, the generators and the tests |
| Python 3 with NumPy, SciPy, OpenCV and Pillow | Mountains, textures and music |
| C, compiled with GCC | Erosion and baked light |
| [cairocffi](https://pypi.org/project/cairocffi/) | App icon |
| [FFmpeg](https://ffmpeg.org) with LAME | Music to MP3 |
| [Playwright](https://playwright.dev) with Chromium | Play-throughs and pictures |
| [Next.js](https://nextjs.org) with React | The Game Zone page in `website/`. The game itself does not use them |
| OpenJDK 21, aapt, dx, zipalign and apksigner from Ubuntu | Android app |
| Node.js | Checking the code |
| GitHub Actions and Pages | Website and app builds |

## Inspiration

The look aims for the painterly realism of *Where Winds Meet*. Nothing from that game is included, and this project has no connection with its makers.
