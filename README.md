# Watershed terrain generator

**[Launch the interactive generator](https://ginozampol.github.io/watershed/)** · [Alpine basin](https://ginozampol.github.io/watershed/#scene=alps) · [Winter gorge](https://ginozampol.github.io/watershed/#scene=winter) · [Tropical cove](https://ginozampol.github.io/watershed/#scene=cove) · [Sunset islands](https://ginozampol.github.io/watershed/#scene=dusk)

This fork ports [Leonxlnx’s Watershed](https://github.com/Leonxlnx/watershed) terrain equations to WebGL 2. Your browser computes elevations on your GPU and builds a 3D world from them. It needs hardware acceleration and floating-point render targets. Try a 513 × 513 grid on smaller devices.

1. Choose a landscape for the overall shape. Use the shuffle button beside **Seed** to regenerate, or type a seed and press **Generate terrain**. The seed varies detail within each landscape. In the alpine basin, try 0 and 24 erosion passes at the same seed.
2. Drag to orbit, scroll to zoom, double-click to focus, or fly with **W A S D** and **Q E**. **T** looks down, **R** resets the camera and **H** hides the panel.
3. Switch between **Terrain**, **Height** and **Mesh**. Use **Export → Copy scene link** to share the generator settings. To preserve exact elevations across GPUs, keep the exported grid.

### Export to a game

Save **Height grid** and **Settings** together from the same generation. The RAW file stores little-endian float32 elevations in metres, starting in the northwest corner. Columns run east and rows run south. JSON includes spacing, bounds and the water level. The 16-bit grayscale PNG decodes as `height = offset + pixel * metresPerCode` using the JSON values under `png`. The grid includes both endpoints. Water, trees and sky are separate from the ground.

PNG and RAW retain the full grid up to 2,049 × 2,049. The largest grid skips alternate vertices in the live preview to save memory. OBJ exports ground geometry up to 513 × 513 vertices with Y up.

### Modify the browser generator

Run this from the repository root and open [localhost:8000](http://localhost:8000/). The page loads Three.js r180 from jsDelivr. No Python packages or bundling step are needed for the browser version.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

- [docs/index.html](docs/index.html) contains the editor, keyboard guide, styling and module imports.
- [docs/generator.js](docs/generator.js) contains the editable web implementation. Search for `presets` to change the scale, camera and environment, or `inputs` to adjust the controls. The sections named `ground`, `water`, `vegetation` and `export` each handle one part of the scene.
- The `GLSL` block inside `terrainCore` embeds seven files from [src/glsl](src/glsl). Edit that block for the browser. The original Python renderer reads the separate files in `src/glsl`. The browser converts compute invocations to floating-point fragment passes. The alpine basin runs height, five scales of uplift, runoff and erosion, then rock fractures. The other landscapes have their own height functions.
- The browser uses smaller terrain domains and real-time water, vegetation and lighting. The original offline renderer and its build notes remain below. GitHub Pages serves the `docs` folder on `main`.

---

## Original Watershed project

A 40-second flight from a snowbound river to a chain of islands at sunset. Eight shots in native 4K at 60 fps, rendered on a laptop with integrated graphics.

[![Sunlight on an alpine ridge above a glacial lake](docs/03-basin.jpg)](https://github.com/Leonxlnx/watershed/releases/tag/v1.0.0)

**[Download the film in 4K · 987 MB](https://github.com/Leonxlnx/watershed/releases/download/v1.0.0/Watershed.mp4)** · [Full HD · 202 MB](https://github.com/Leonxlnx/watershed/releases/download/v1.0.0/Watershed-HD.mp4)

[Eight frames](docs/frames.md) · [Render times and verification](docs/production.md) · [Build instructions](#rebuilding) · [Music credit](#soundtrack)

## The idea

What would it take to film four places that only exist in code? I started with four landscape references and used Codex to build a 3D renderer in Python, ModernGL and GLSL. The references guided the composition and light. Every frame comes from a camera moving through geometry. The renderer uses no image or video generation models, stock footage, downloaded models or texture packs.

Water connects the cuts. Watch the river between the trees, the reflection in the glacial lake, then the line of foam breaking over the reef. Around 33 seconds a flock crosses the evening sky.

| Snowmelt | Breakers |
| --- | --- |
| [![Snowy firs around a river](docs/01-rapids.jpg)](docs/01-rapids.jpg) | [![Surf meeting a forested headland](docs/05-breakers.jpg)](docs/05-breakers.jpg) |
| **Shallows** | **Last light** |
| [![Overhead view of clear water and wet sand](docs/06-reef.jpg)](docs/06-reef.jpg) | [![A sunset over a chain of islands](docs/08-last-light.jpg)](docs/08-last-light.jpg) |

## Soundtrack

The film uses a 40-second excerpt of **Vastness** by Andrew Ev, available on [Mixkit's cinematic music page](https://mixkit.co/free-stock-music/tag/cinematic/). The [Mixkit Stock Music Free License](https://mixkit.co/license/modal/musicFree/) covers online video, including YouTube and social posts. It excludes television and radio broadcasts, games, CDs and DVDs. The recording belongs to its creator. Do not register it as your music or in a rights management service.

The excerpt starts at 91.537 seconds into the recording, with a short opening fade and an eased end under the last chord. The seven picture edits follow the 118 BPM pulse. The soundtrack contains only the recorded music. The source archive omits the MP3. The score script fetches the published recording when needed and checks its SHA-256 digest.

## Shot order

| Start in seconds | First frame | Camera move |
| ---: | ---: | --- |
| 0.000 | 0 | Descend along a gorge of snow-laden firs |
| 6.100 | 366 | Bank along the crest towards the summit |
| 12.200 | 732 | Circle over the glacial basin |
| 16.267 | 976 | Sweep down towards the lake |
| 20.333 | 1220 | Clear the headland and follow the breakers |
| 24.400 | 1464 | Look down through the shallows |
| 30.517 | 1831 | Lift the camera from the shoreline to the evening sky |
| 34.583 | 2075 | Climb over the islands as the last chord resolves |

## Inside the scene

The editable version has 3,503 lines of Python and 3,325 lines of shader code, including comments and blank lines. The production snapshots in [takes](takes) preserve the exact versions used for the film. They are excluded from those counts.

- The terrain solver combines large ridges, drainage, talus deposition and small fractures. The shader deforms the exposed rock faces in three dimensions.
- The winter river carries foam around the boulders. A survey of the submerged rock faces locates the edge of the surf. Three wind-wave spectra evolve over time, and refracted rays concentrate sunlight on the reef. Spray leaves both the rocks and the moving crests.
- The lake shots render a second, reflected camera. At dusk, the flight of each bird is driven by the rotations of the shoulder, elbow and wrist. Their flock enters the frame as the camera tilts up.
- The botanical models build the branching structure, fronds, leaf sprays, needles and snow cover. A seeded scatter keeps their roots in the same places throughout the flight.
- The lens integrates moving subframes in linear light and applies an optical bloom, colour response and fine grain. For the last three shots, the sampling pattern is tuned to the camera movement over the terrain. Full-size frames pass through a 10-bit 4:4:4 staging format before delivery.

## Rebuilding

The project uses Python 3.13, an OpenGL 4.5 driver with compute shader support, FFmpeg with libx264 and zscale, and ffprobe. The example commands below are for PowerShell from the extracted source directory. Use a fresh directory for a new build.

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe build.py check
.\.venv\Scripts\python.exe build.py stills --shots 0 1 4 7
```

The stills go to `proof`. The following command makes a lower-resolution edit with the soundtrack.

```powershell
.\.venv\Scripts\python.exe build.py pilot
```

A complete render takes many hours and uses tens of gigabytes of working space. The following command runs the shots in sequence, saves checkpoints under `cache/master`, then creates the films under `release`. Repeating it reuses matching finished segments. A smaller value for `--duty` leaves more idle time between draws.

```powershell
.\.venv\Scripts\python.exe build.py all --duty 0.66 --threads 3
```

To rebuild individual shots, use `build.py frames --shots 1 2 3`. Once every shot is present, `build.py finish` does the sound and picture export. The production plan lives in `takes.json`. The folders under `takes` preserve the production revisions. Both coastal shots use the same geography. The overhead shot uses a different subpixel pattern to resolve the sunlit water. Graphics drivers can differ slightly in floating-point results.

After the film is rendered, `build.py gallery` exports a full-resolution PNG from each shot into `release/Stills`. To inspect the final timing, colour tags, beat markers, audio level and frame continuity, run `.\.venv\Scripts\python.exe src/verify.py --delivery release/Watershed.mp4 release/Watershed-HD.mp4`.

For experiments, edit `src`. The camera path is in `shots.py`, the beat grid is in `score.py` and the shader source lives under `glsl`. Still previews use that editable version. Use `build.py all --live` for a new full render of the editable files. Use a fresh cache folder for each creative revision.
