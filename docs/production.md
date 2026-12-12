# Rendering Watershed

[Film and source](../README.md) · [Frame gallery](frames.md) · [Timing data](render-times.csv) · [File checksums](SHA256SUMS)

A single AMD Radeon 780M integrated GPU rendered the final film. The renderer submitted one shot at a time and paused between draws to keep the laptop responsive. Python constructed each scene and scheduled OpenGL compute and raster passes. FFmpeg assembled the shots as they finished.

## How long it took

| Milestone | Elapsed from the brief |
| --- | ---: |
| First complete draft sequence at 20 fps | 2h 40m |
| First 4K production job started | 3h 01m |
| All 2,400 frames saved | 18h 05m |
| Both final MP4s ready, including display metadata | 18h 10m |
| Full playback checks complete | 18h 15m |

The 4K jobs spanned **15h 04m 53s** from the first launch to the last saved checkpoint. Adding the 59 completed segment timers gives **13h 21m 25s**, or **20.04 seconds per output frame**. That is about 20 minutes of rendering per second of film.

Each timer includes the pacing pauses, picture rendering, intermediate encoding and segment validation. The sum excludes work between segments, test renders and discarded attempts. The timers measure elapsed time for finished segments. GPU utilization was not separately metered. Development continued on later shots as the early ones rendered, so an exact coding-only duration cannot be derived by subtracting these numbers.

## Shot breakdown

| Shot | Frames | Samples per frame | Segment time | Seconds per frame |
| --- | ---: | ---: | ---: | ---: |
| 1 · Rapids | 366 | 28 | 1h 53m 43s | 18.64 |
| 2 · Ascent | 366 | 27 | 2h 06m 33s | 20.75 |
| 3 · Basin | 244 | 24 | 2h 23m 17s | 35.23 |
| 4 · Descent | 244 | 30 | 1h 16m 54s | 18.91 |
| 5 · Breakers | 244 | 30 | 2h 15m 41s | 33.36 |
| 6 · Reef | 367 | 36, 8 | 2h 02m 32s | 20.03 |
| 7 · Flight | 244 | 15, 9 | 0h 36m 26s | 8.96 |
| 8 · Last Light | 325 | 9 | 0h 46m 18s | 8.55 |
| **Film** | **2,400** | **8 to 36** | **13h 21m 25s** | **20.04** |

The table aggregates [render-times.csv](render-times.csv). Frame indices there start at zero and both endpoints are inclusive. Rows are rounded independently. The final film uses 54,443 full-frame sampling passes. The camera, shutter and subpixel offsets change within an exposure, and the renderer combines samples in linear light.

To finish sooner, the sampling budget dropped from 36 to 8 at frame 1,644 (27.4 seconds) and from 15 to 9 at frame 1,951. The final shot also used 9. Fine detail can show more aliasing with fewer samples. Resolution and delivery cadence remain 3840 × 2160 at 60 fps throughout. Every frame was rendered individually.

## Detail at scale

- The evening scene places over 2.28 million fir and broadleaf tree instances across its main forest layers. The camera sees a changing subset of them.
- The coast has 4,403 basalt instances and 1,974 contact points for spray. Three evolving wave spectra drive water motion.
- The production intermediates occupied 28.48 GB in 10-bit 4:4:4. The 4K delivery contains 19,906,560,000 image pixels across the timeline.

## Verification

Both H.264 exports decoded to 2,400 frames in 40 seconds. Frame comparison found zero exact duplicates and no unexpected discontinuities. The seven largest changes land at frames 366, 732, 976, 1220, 1464, 1831 and 2075. The final two images approach black during the closing fade.

The stereo AAC track is 48 kHz, with integrated loudness of −15.2 LUFS, a true peak of −2.2 dBTP and zero starting offset. The picture has a 1:1 pixel aspect ratio and BT.709 tags. [SHA256SUMS](SHA256SUMS) contains the digests of the two release files.

## Production costs

The picture rendered locally. Paid image/video generation API calls and cloud rendering charges were both zero. The [music](../README.md#soundtrack) is available at no charge for social video under the Mixkit license. Codex usage and electricity were not metered per project, so there is no verified all-in dollar figure.
