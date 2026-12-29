# Tools

These scripts made the files in `game/data` and `game/music`. The results are already in the repository, so run them only to change something.

```bash
pip install -r tools/requirements.txt
```

| Script | Makes | Also needs |
|---|---|---|
| `terrain_himrekha.py` | The first mountain | A C compiler |
| `terrain_maps.py` | Everest, Matterhorn and Fuji. Add a name to make one | A C compiler |
| `textures.py` | `data/surf.jpg` from `normals/` | |
| `music.py` | The four pieces of music | FFmpeg |
| `thumbnails.py` | Pictures on the map buttons | `playwright install chromium` |
| `../android/icon.py` | App and website icons | |

Set `OUT` to write somewhere else and compare first:

```bash
OUT=/tmp/try python tools/terrain_maps.py fuji
```

The scripts reproduce the shipped mountains, textures and music byte for byte on the machine that made them. On another processor the erosion rounds differently, so a mountain comes out slightly different: replace all its files together, never one by one.

`game/data/face.json` and `game/data/facenet.json` were converted from the MediaPipe and face-api files listed in [CREDITS.md](../CREDITS.md).
