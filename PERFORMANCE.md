# Stage 5E · Frame pacing and simulation

[Timed inputs](tests/baselines/stage-5e.csv) · [Route driver](tests/timing-browser.mjs) · [F3 in the test cabin](screenshots/stage5e/pacing.jpg) · [Flight](screenshots/stage5e/approach.jpg)

Windows, i7-11700F, GeForce GTX 1660 Ti, headless Chrome 159.0.8154.113, Balanced, seed 71403, fresh browser contexts. Run these individually. The Vite test server gates game callbacks only in the timing route. It leaves the browser clock, physics and camera running on the game code. The `before` flag labels results and relaxes assertions. It does not change the source revision.

```powershell
npm.cmd run bench:profile -- timing 1440 photos
npm.cmd run bench:profile -- timing 1440 adaptive photos
npm.cmd run bench:profile -- timing 1800 adaptive
npm.cmd run bench:profile -- timing fast quick
npm.cmd run bench:profile -- timing gl
npm.cmd run bench:profile -- flightPass photos
```

## Timed travel

Kestrel Basin at 690 m. Press W in free camera for about 2 s at 42 m/s, release and turn with a synthetic mouse event, then let movement decay for 0.9 s. Release lands on the first available browser callback after 2 s. The CSV records actual hold times. These WebGPU runs use the same 2560 × 1440 viewport at native resolution. Camera observations are made just after a game frame. Draw ends on the CPU. The compositor and monitor add further latency.

| Callback schedule | 5D.1 travel | 5E travel | 5E simulated / elapsed | First motion | Mouse turn |
|---|---:|---:|---:|---:|---:|
| ~60 Hz | 84.00 m | 84.47 m | 2.933 / 2.934 s | 16.9 ms | 16.7 ms |
| ~30 Hz | 84.00 m | 84.00 m | 2.922 / 2.917 s | 33.9 ms | 33.1 ms |
| One 250 ms stall | 77.93 m | 84.00 m | 2.911 / 2.917 s | 17.0 ms | 16.7 ms |
| ~5 Hz | 41.95 m | 84.00 m | 2.911 / 2.917 s | 201.4 ms | 201.2 ms |

At 5 Hz the previous cap allowed nine ticks per frame. The new run processed up to 18. Travel recovered even though a new view could still take 200 ms. The 60 Hz run held W for 2.016 s. Separate Playwright W, A, S and D events each moved the camera in the expected direction and reached CPU draw in 12.0, 5.1, 12.0 and 19.2 ms respectively. At 1280 × 720 with Chrome's frame limiter disabled, 614 game frames in 2.904 s yielded 84.46 m and first movement at 6 ms. This measures callback throughput only. Fixed input timestamps in Node produced identical 450-step Havok paths at 5, 30, 60, 120 and 144 Hz.

Opening H for 400 ms and dispatching blur for 350 ms each advanced zero simulation time. The previous blur advanced 344 ms. The first focus frame resumed without held keys. Across a 1.1 s callback gap and the following frame, simulation advanced 22 ms versus 111 ms previously. Under severe sustained overload, the 24-step ceiling and 8 ms catch-up budget can still leave debt. At 500 ms pending the clock drops excess time. A gap of at least 750 ms is treated as an interruption.

## Peregrine revisits

WebGPU at native 1920 × 1080. Fly at 680 m over Aether Rift, reversing heading between x = −620 and −20, alternating chase and cockpit views. Input remains held across turns. Each leg measures net displacement along x. Explicit Chrome garbage collection and optional screenshots occur between samples.

The first two legs compare the new clock with the original 192 m collision mesh against the same clock with the final 96 m mesh. A test-only probe records terrain synchronization calls above 0.25 ms. Over about 1,205 m in 26.09 s these went from 19 to 40, median **14.8 → 3.4 ms**, maximum **21.2 → 5.3 ms**, total **293.4 → 141.1 ms**. A trial splitting the window into nine meshes failed the first uneven-slope takeoff. The continuous patch passed all 32 landing and relaunch cases.

| Leg | Frames | Wall / sim (s) | Worst frame (ms) | Peak sim (ms) | JS heap after GC (MiB) | Backing storage (MiB) |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 673 | 11.21 / 11.22 | 16.9 | 5.6 | 75.53 | 77.60 |
| 2 | 894 | 14.88 / 14.89 | 16.9 | 4.6 | 76.18 | 77.94 |
| 3 | 893 | 14.88 / 14.89 | 16.9 | 4.8 | 76.96 | 77.80 |
| 4 | 892 | 14.86 / 14.87 | 16.9 | 5.0 | 76.78 | 77.80 |
| 5 | 889 | 14.81 / 14.81 | 16.9 | 4.4 | 77.05 | 77.80 |
| 6 | 893 | 14.87 / 14.88 | 17.0 | 4.8 | 76.86 | 77.80 |

5,134 frames over 85.51 s, p95 16.8 ms on each leg. Mesh count stayed at 322. Terrain cache peaked at 118 entries and 7.82 MiB. There was no continued rise on the last four visits. This short, high-altitude test cannot establish long-session or GPU memory stability.

## Furnished cabin and coast

Kestrel Basin, 700 pieces, 105 powered fixtures, 150 frames per pan. The same camera path runs through the glass cabin and a separate rainy waterfront view. These are short runs with a moving camera and a scripted light stress fixture. The number of lights contributing during selection fades can differ slightly. The final native 1440p cabin had 29 versus 28 in the baseline. GPU times are asynchronous timer samples.

| Renderer and mode | Cabin FPS | p95 ms | 1% low FPS | CPU / GPU ms | Rain coast FPS |
|---|---:|---:|---:|---:|---:|
| WebGPU 1440p native 5D.1 | 49.45 | 33.3 | 29.94 | 3.46 / 20.11 | 60.00 |
| WebGPU 1440p native 5E | 57.69 | 16.8 | 29.90 | 3.63 / 17.20 | 59.60 |
| WebGPU 1440p Auto 5E | 57.32 | 16.9 | 29.94 | 3.53 / 17.24 | 60.00 |
| WebGL 2 1080p native 5E | 60.00 | 16.8 | 59.17 | 3.01 / 11.29 | 59.60 |

The glass view remains GPU-limited on this card. An earlier 5E run at native 1440p averaged 49.72 FPS and an earlier Auto run settled at 87%. The final 1440p Auto sample and 18 s stationary hold stayed at native resolution. The variation makes it unsafe to attribute the FPS difference to scheduling. WebGL 2 used NVIDIA D3D11 via ANGLE at a different resolution.

At a 3200 × 1800 viewport, Auto dropped from 87% to 76% during the pan (52.63 FPS, 33.4 ms p95). In the first stationary test it briefly raised width from 2432 to 2784 at 10.91 s and returned at 13.87 s. After extending the steady-view recovery delay, the next 18 s hold stayed at 2432 × 1368. Moving to the coast allowed 2784 × 1566 again (54.55 FPS). The higher delay trades some time at reduced resolution for fewer changes while standing still. Longer holds can still trigger recovery attempts.

# Stage 5D · Outposts and lighting

[All 40 rows](tests/baselines/stage-5d.csv) · [Fixture setup](tests/dense-fixture.mjs) · [Route and edit checks](tests/sites-browser.mjs)

The clearest win was inside rock. At 1440p the lamp room went from **36.1 to 60 FPS**. Repeating the pan after switching all lights off and on gave the same result. A furnished cabin looking out over the lake still has a high pixel cost. Its 1440p result slipped from 56.3 to 52.6 FPS in this comparison.

## Hardware WebGPU

Windows, i7-11700F, GTX 1660 Ti, headless Chrome 159.0.8154.113 with an observed 60 Hz ceiling. The GPU was at 2–5% before the WebGPU runs. Each pair compares 150 measured frames on approved 5C (`0e16162`) and 150 on 5D, Balanced, native resolution, adaptive off, seed 71403. Start and end poses and render settings matched. Use these as short scripted runs in disposable worlds. The fixture bypasses placement checks and does not reproduce a personal save.

| View | Mean draws, 5C → 5D | 1080p mean GPU ms | 1440p mean GPU ms | 1440p mean frame ms | 1440p p95 frame ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Approach | 240 → 157 | 7.85 → 7.91 | 12.58 → 12.06 | 16.67 → 16.67 | 16.8 → 16.8 |
| Coast at 20:00 | 228 → 161 | 8.73 → 8.74 | 14.02 → 13.30 | 16.67 → 16.67 | 16.8 → 16.8 |
| Through cabin glass | 318 → 315 | 10.92 → 11.78 | 17.84 → 19.19 | 17.78 → 19.00 | 33.2 → 33.3 |
| Excavation, powered | 226 → 14 | 17.26 → 6.60 | 27.50 → 10.93 | 27.67 → 16.67 | 50.1 → 16.8 |
| Same meshes, power off | 226 → 14 | 8.75 → 3.51 | 15.48 → 5.18 | 16.67 → 16.67 | 16.8 → 16.8 |
| Power restored | 226 → 14 | 17.20 → 6.61 | 27.69 → 10.96 | 27.67 → 16.67 | 50.0 → 16.8 |
| Hollow Vault without paint | 122 → 25 | 7.21 → 4.91 | 11.99 → 6.59 | 16.67 → 16.67 | 16.8 → 16.8 |
| Seven Lights paint | 122 → 25 | 8.74 → 5.42 | 14.96 → 8.67 | 16.67 → 16.67 | 16.8 → 16.8 |

Draws are rounded across passes. GPU timers are asynchronous, returning 21–150 samples per WebGPU row. Frame intervals include all 150 frames. Small differences in one run can reflect timing noise. At 1080p, all 5D rows averaged 16.67 ms on both hardware WebGPU and WebGL 2 (ANGLE D3D11). Only WebGPU has a matched 5C comparison here.

## What changed

- **Kestrel Basin.** Ten furnished prefabs and 65 extra lamps total 700 parts and 105 powered fixtures. The approach travels 180 m. The night view includes lake reflections. The cabin looks through glazing into a heavily lit field. At 1080p the coast's mean CPU work fell from 3.09 to 2.60 ms, while submitted geometry rose from 2.11 to 2.14 million triangles. Larger batches sometimes include extra offscreen geometry. In the cabin the build section fell from 0.33 to 0.13 ms, but the transparent and outdoor passes still cost GPU time.
- **Excavation.** Adding 35 tripod lights brings the world to 735 parts and 140 powered fixtures. At 1080p the pan dropped from 1.53 million to 84 thousand triangles and 2.99 to 1.10 ms CPU. The dark control isolates the impact of hiding the exterior. At 1440p the additional cost with power on fell from about 12.0 to 5.8 ms GPU. An entrance in view can bring back the full outdoor scene.
- **Selection and shadows.** The 1080p run through the second lit pan recorded 130 selection passes, 65 page builds, 98 reuses and 26 atlas uploads, including warm-up and travel. The off/on sequence added no page builds or uploads. All 28 selected cave lights had clear structural pages. The rock test remained active. The automated edit check changes local walls and doors, verifies a distant edit keeps the atlas, then checks identical shadow bytes on restoration. These counters measure cumulative work per world, separate from the measured frames.
- **Range.** The standard 28 steady lights plus four transition slots, full strength through 220 m and fade to 320 m are unchanged. The selection probes returned 28, 28 and 0 active lights at 190, 260 and 330 m. These probes can cross solid rock. A separate tunnel test gives a direct view at 190 m. At the very end of a pan one or two lights may still be transitioning.
- **Aether Rift, Archipelago v2.** Hollow Vault uses zero powered fixtures. Loading only the Seven Lights paint added about 0.51 ms GPU at 1080p and 2.08 ms at 1440p on 5D. The paint shader and spill model are unchanged.

## Cabin and edit follow-up

Three isolated 1440p pans with the same 5D geometry submitted about 315 draws and 2.20 million triangles each. With a direct move into the cabin, mean GPU time ranged from 16.63 to 16.84 ms using 5D shading and 19.70 to 19.90 ms swapping back to the 5C lighting and outpost shaders. This separate test skipped the coastal approach and used different browser launches. Selection history and GPU clocks can affect the comparison. It does not explain away the slower result on the matched route. Revisit this view during frame pacing work.

Opening the [sliding glass door](screenshots/stage5d/slider-open.jpg) moved the outer edge 0.96 m and replaced zero static outpost meshes. The peak build section during this edit was 18.4 ms at 1080p WebGPU. The main thread still rebuilds the local moving group and checks nearby shadow inputs. The steady pans exclude those edit spikes.

## Matched 1080p captures

| View | 5C | 5D | Control |
| --- | --- | --- | --- |
| Coast | [Before](screenshots/stage5d/before-coast.jpg) | [After](screenshots/stage5d/after-coast.jpg) | Night reflection |
| Cabin | [Before](screenshots/stage5d/before-interior.jpg) | [After](screenshots/stage5d/after-interior.jpg) | Moving glass and transparent surfaces |
| Lamp room | [Before](screenshots/stage5d/before-repeat.jpg) | [After](screenshots/stage5d/after-repeat.jpg) | [Power off](screenshots/stage5d/unlit.jpg) |
| Hollow Vault | [Before](screenshots/stage5d/before-seven.jpg) | [After](screenshots/stage5d/after-seven.jpg) | [Without paint](screenshots/stage5d/bare.jpg) |

Also inspect the [190 m tunnel](screenshots/stage5d/tunnel.jpg) with [power off](screenshots/stage5d/tunnel-dark.jpg), and the [new opening](screenshots/stage5d/opening.jpg) beside its [undo](screenshots/stage5d/closed.jpg). Captures follow timing, so moving water, particles and the HUD can differ.

Run `npm.cmd run bench:profile -- host sites paintCost photos audit` on a quiet GPU. Add `1440` or `gl` for the other configurations. The optional audit runs after the site measurements. The `before` flag only labels results. To recreate the baseline, use the same harness with 5C game sources and omit `audit`.

# Stage 5C · Terrain and vegetation

[32 measurements](tests/baselines/stage-5c.csv) · [Daylight grove](screenshots/stage5c/grove.jpg) · [Night marsh](screenshots/stage5c/lanterns.jpg) · [Crossing](screenshots/stage5c/crossing.jpg) · [Underside](screenshots/stage5c/underside.jpg)

**Fast travel left more room in the frame.** At 1080p both versions averaged 60 FPS on every route, with a worst frame interval of 16.9 ms. The change is easiest to see in CPU time spent streaming terrain and vegetation, especially during sharp turns. The 1440p night grove remains GPU limited.

## Matched 1080p WebGPU runs

Windows, i7-11700F, GTX 1660 Ti, Chrome 159.0.8154.113 headless, hardware WebGPU, observed 60 Hz ceiling. Aether Rift seed 71403, Balanced, native resolution, adaptive off, clear weather. Each row compares 150 measured frames at the approved 5B commit `a518876` and 150 at 5C. GPU utilization before each browser launch was 2–3%. Timings in ms.

| Route | Streaming p95 | Streaming max | Total CPU max | Mean GPU | Estimated M triangles/frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lake pan | 0.1 → 0.2 | 0.2 → 0.3 | 4.1 → 5.7 | 9.54 → 9.32 | 3.08 → 1.55 |
| Pan with shadows refreshed each frame | 0.1 → 0.2 | 0.2 → 0.2 | 5.6 → 4.0 | 10.03 → 9.59 | 4.22 → 2.20 |
| 1,350 m crossing | 3.3 → 1.3 | 8.5 → 2.2 | 10.8 → 5.1 | 9.41 → 8.99 | 0.75 → 0.74 |
| Out and back | 4.4 → 1.4 | 8.2 → 2.0 | 10.5 → 8.9 | 9.26 → 8.48 | 0.82 → 0.76 |
| Repeat out and back | 4.6 → 1.5 | 8.0 → 2.1 | 10.0 → 5.2 | 9.27 → 8.45 | 0.82 → 0.76 |
| Low daylight reversal | 9.1 → 3.3 | 10.9 → 4.0 | 14.1 → 7.6 | 12.39 → 10.30 | 5.67 → 2.69 |
| Lantern pan | 0.1 → 0.2 | 0.1 → 0.2 | 3.3 → 3.3 | 12.72 → 12.70 | 1.88 → 2.08 |
| Low night reversal | 8.7 → 3.5 | 10.0 → 4.3 | 12.1 → 7.9 | 13.01 → 10.76 | 5.67 → 2.69 |

The streaming column sums terrain and vegetation on each frame, including the new per-view forest selection. The GPU column averages available timestamp samples. CPU section times exclude workers and presentation. The low runs travel 280 m out and 280 m back at y = 55 m, with an immediate 180° turn and aircraft-style shadow updates. These are accelerated camera tests. The high reversals travel 2,700 m each. Matched routes produced the same number of terrain level changes. In 5C that count includes cache hits.

## Where the work went

- The lake pan still needs a full reflection. Draws averaged 258 → 256. Frustum selection reduced unnecessary trees in both passes. The additional shadow pass went from about 1.14 M to 0.65 M triangles. On the low day turn, average draws fell from 209 to 192. A separate nine-frame turn check recorded three moving mirror renders facing water, zero facing away, and three immediately on return.
- The added crown band costs some work in a dense grove. The night pan added about 205,000 triangles and ten draws. The GPU timing difference was negligible. Full-tree counts now describe roots needed by either view, with middle and shadow batches reported separately. The global distant buffer remains resident.
- A separate graphics check faced inland at the end of the lake. Extending the full-tree setting from 100% to 135% increased full trees from 166 to 211. Facing water at the end of the short pan, the same change left 22 full trees in view and added 17 intermediate crowns. Long views retained Balanced's tree counts in that comparison.
- End-of-route JS heap snapshots ranged from 173–299 MiB before and 193–230 MiB after. Garbage collection affects these readings and they exclude GPU memory. The 5C sequence ended with 793 cache hits, 117 retained geometries and 7.87 MiB of estimated cached payload. The 8 MiB limit covers detached vertex and index payload only. The vegetation fringe held 72 cells in addition to 97 active cells.
- Doubling the far grid spacing to 64 m on 95 intact tiles cut upper-surface triangles from 38,760 to 28,120. Comparing each triangle centroid with the original field, p95 vertical error rose from 8.1 to 13.0 m and worst error from 53.4 to 117.5 m. The game keeps the 32 m grid.
- The isolated six-species row tests the camera crossing both bands at night. The first intermediate prototype more than doubled the amber signal at the last switch. Preserving pod geometry and matching the far glow brought that change to roughly 4% in a 1080p sample. This measures one tree and angle. The final change to a camera-facing silhouette can still shift individual branches and lights.

## Other resolutions and reproduction

5C WebGPU at 2560 × 1440 held 60 FPS in the lake pans and high crossings. Low day and night reversals averaged 52.3 and 50.9 FPS. The night pan averaged 47.9 FPS with 21.0 ms mean GPU time from 22 timestamp samples and a 33.4 ms p95 interval. The longest observed interval across these runs was 33.5 ms. Hardware WebGL 2 via ANGLE D3D11 averaged 60 FPS on each 1080p route. These measurements use isolated browser profiles, without any player-built outpost.

```powershell
npm.cmd run bench:profile -- host stream photos study edits
npm.cmd run bench:profile -- host stream 1440 photos
npm.cmd run bench:profile -- host gl stream photos
npm.cmd run bench:profile -- host canopies photos
npm.cmd run smoke:habitats -- lanterns
```

The comparison harness was introduced for this stage and run first against the 5B application. To reproduce the baseline use the same harness with the 5B game source and the additional `before` flag. Reports and captures go under `tests/output/`. The separate canopies route isolates a synthetic tree row in its test server. The optional `edits` check runs after timing. It flattens a dry patch to −2 m and undoes it, verifying the terrain vertices and the extra water patch on arrival of the worker response. In the 45-frame WebGPU check, water indices went from 1,536 to 1,542 and back to 1,536 at a site originally 4.71 m above the lake.

# Stage 5B · Graphics controls

**Try Long views first.** At 1440p on this machine, it held 60 FPS in the grove with all 73 Ultra fine terrain tiles, 318 full trees and Balanced ground cover. Ultra at native kept all 450 Ultra trees and reached 53.9 FPS. Balanced remains the default to leave room for construction, weather and movement.

## Matched grove pans

Chrome 159.0.8154.113, Windows, hardware WebGPU on a GTX 1660 Ti with an i7-11700F. Headless Chrome, 60 Hz observed ceiling, seed 71403, Aether Rift, clear 15:45, camera at (−244, 82, −632). Same initial yaw, pitch and 0.002 radian turn per frame as 5A. The harness selects each setting through the menu and resumes before sampling 150 frames per pan. Adaptive resolution is off for the comparisons. Screenshots come after each measurement.

| Profile | 1080p scene size | 1080p GPU ms | 1440p scene size | 1440p GPU ms | 1440p FPS | 1440p p95 ms |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| Economy | 1422 × 800 | 5.44 | 1896 × 1066 | 7.55 | 60.0 | 16.9 |
| Balanced | 1920 × 1080 | 9.72 | 2560 × 1440 | 15.38 | 60.0 | 16.8 |
| Long views | 1920 × 1080 | 10.18 | 2560 × 1440 | 15.71 | 60.0 | 16.8 |
| Ultra at native | 1920 × 1080 | 12.96 | 2560 × 1440 | 18.83 | 53.9 | 33.3 |
| Ultra | 2258 × 1270 | 16.37 | 3011 × 1694 | 23.21 | 42.5 | 33.4 |

All five 1080p pans averaged 60 FPS. The Balanced repeats measured 9.77 and 15.16 GPU ms at 1080p and 1440p respectively. These are short, settled views. The test excludes slider-release costs and travel across streaming boundaries. Small differences within a few tenths of a millisecond can be noise. GPU timers are asynchronous and returned 22–150 samples per run. Host GPU load was 2% before both suites, 1% after 1080p and 26% after 1440p.

## Individual controls

Each row starts with Balanced at 1080p. Compare shadow rows with the forced refresh row, and the night pair with each other.

| Change | GPU ms | Visible or measured difference |
| --- | ---: | --- |
| Terrain 212 → 286 m | 10.18 | 69 → 73 fine tiles. Farther ridges keep their shape longer. |
| Full trees 99 → 134 m | 9.89 | 318 → 450 full tree instances, with about 655k more submitted triangles. |
| Distant vegetation 400 m | 9.05 | Fewer silhouettes across the lake. The vertex fade leaves the global card count unchanged. |
| Grass reach 25 m | 9.15 | 29,687 → 12,889 instances on the shared herbs material. |
| Grass density 50% | 9.26 | 15,065 instances on that material, retaining the 53 m reach. |
| Sky only | 7.34 | About 258 → 134 draws. Compare [scene reflections](screenshots/stage5b/long-views.jpg) and [sky colour](screenshots/stage5b/sky.jpg). The example with scene reflections uses Long views. |
| Force shadow refresh | 10.20 | 76 m radius, 1536² map. |
| Force refresh at 120 m | 10.06 | Wider, softer coverage with the same number of texels. |
| Force refresh at 2048² | 10.40 | Denser samples over the original 76 m. |
| Night marsh, Full / Light | 10.75 / 10.62 | Light removes bloom and thins the drifting particles. Little measurable difference here. |

The separate Kestrel lamp room uses the 5A fixture of 735 pieces and 140 powered fixtures. High, Medium and Low allowed 28, 20 and 12 steady lights. At 1080p they averaged **57.3, 60 and 60 FPS** (17.25, 16.13 and 14.50 GPU ms). At 1440p they reached **36.0, 38.1 and 42.1 FPS** (27.70, 26.12 and 23.88 GPU ms). The high repeat was 35.7 FPS at 1440p. A pan may show up to four fading lights above budget. Each settled count was checked. Lower lighting helps, but native 1440p still strains this scene. Keep adaptive resolution available.

In separate graphics checks the 30 FPS limit averaged 30.2 FPS on WebGPU at 1440p and 30.0 on WebGL 2 at 1080p. Neither intentionally limited run triggered downscaling. At maximum distance and 125% scene scale, adaptive resolution on Everywhere reached 95% on WebGPU at 1440p. Turning adaptive off restored the requested 125%. The WebGL 2 check remained at 125% in its smaller viewport.

[38 recorded runs](tests/baselines/stage-5b.csv) · [Graphics panel](screenshots/stage5b/graphics.jpg) · [Player controls](README.md#graphics-and-draw-distance)

Run one command at a time. The 1440p suite now also includes the two night atmosphere pans added during the 1080p repeat. Only the 1080p set includes those two rows in this baseline. The graphics checks use their own temporary saves.

```powershell
npm.cmd run bench:profile -- host views lightLevels photos
npm.cmd run bench:profile -- host views lightLevels 1440 photos
npm.cmd run bench:profile -- graphics 1440 photos
npm.cmd run bench:profile -- gl graphics photos
```

# Stage 5A · Frame pacing baseline

These numbers describe a specific desktop and test profile. Use repeated runs at matching buffer sizes before accepting a performance change. The game retains the original lighting, streaming budgets, simulation and quality defaults.

## How to repeat

Use Node 24 and installed desktop Chrome. Run one command at a time from the project root after `npm.cmd ci`. Each command starts a private loopback Vite server and headless browser with fresh storage. The fixture worlds are disposable.

```powershell
npm.cmd run bench:profile -- dense rift vault control
npm.cmd run bench:profile -- gl dense rift vault control
npm.cmd run bench:profile -- adaptive dense rift vault
npm.cmd run bench:profile -- ultra dense rift vault
npm.cmd run bench:profile -- isolate
npm.cmd run bench:profile -- 1440 dense control
npm.cmd run bench:profile -- 1440 adaptive dense
```

- By default the runner requires WebGPU and Balanced at a fixed 1920 × 1080. `gl` forces WebGL 2. `1440` selects a 2560 × 1440 window. Confirm the actual adapter and buffer sizes in the output. Separate software adapters from hardware results.
- The `host` argument only adds a filename suffix to distinguish host runs. The optional `control` repeats the dense cave pan without collection and once again with collection. `photos` captures selected views outside the timed blocks. Leave it off for timing comparisons. `quick` reduces 150 frames to 45 to check a route, too few to characterize the slowest 1%.
- The script writes a summary and raw frame data to `tests/output/5a-*/`. Save a copy before repeating the same configuration. The report includes navigation-to-ready time, browser, renderer, CPU, seed, time, weather, start and end camera poses, quality, buffers, workload, sampled JS heap and simulation time. Where available, NVIDIA utilization before and after the run gives an indication of competing work. These spot checks cannot attribute load during a run.
- Separate the first launch from subsequent visits. Allow terrain LOD to finish after each teleport, require 12 quiet frames, then wait 650 ms (4.7 seconds for Adaptive). This is a warmed gameplay test. Streaming **during** the route counts. No video recorder or visible diagnostics during timed passes. Look for near-16.7 ms intervals on a 60 Hz run before inferring spare capacity from average FPS.
- Table pacing uses browser animation timestamps. F3 uses elapsed game frame start times. Each measures a different point in the same loop. The 1% low in a 150-frame run depends on the slowest two intervals. GPU timer readbacks are sparse, asynchronous and can include scheduling delays. Never subtract the CPU column from the GPU column. CPU covers work on the main thread through the end of the audio update.

## Fixed routes

All use seed `71403` with the day clock stopped. Pans advance 0.002 radians per frame. Positions are metres. Local gusts and simulation continue, so a walking route can travel farther on a slower run.

| World | Route | Purpose |
| --- | --- | --- |
| Kestrel | Approach 180 m from (180, 6, 590), then pan inside a retreat | Ten furnished prefabs and 65 extra lamps. 700 pieces, 105 powered fixtures |
| Kestrel | Pan at (−646, 39.73, −821) | Enclosed excavation, 35 additional lamps. 735 pieces, 140 powered fixtures in the world. Also sample six A/D keydowns separately |
| Aether | Cross 1,350 m at 690 m elevation with two rapid sweeps | Terrain rebuilds and vegetation updates under travel |
| Aether | Rain over water at (−417, 6, −324), 16:00 | Wet surfaces, transparency, reflections |
| Aether | Descend below the rim, place and pan beneath a suspended hangar | Transition to underside geology and structures |
| Aether | Walk in Luminous Marsh, then hover in the Peregrine at 22:00 | Lantern foliage, night lighting and cockpit |
| Archipelago v2 | Drift 48 m into Seven Lights at dusk, pan at 22:00, apply and undo 2% Star bloom | Load 167 luminous paint bricks from the test archive. Confirm the redo entry |
| Aether | Daylight grove at (−244, 82, −632) | Compare cached and refreshed shadows, mirror refresh, terrain, tree and herb batches, Ultra with and without supersampling |

The stress camera follows scripted poses that can cross solids. These routes measure rendering cost. Use normal exploration tests for collision and landing. The dense fixture bypasses placement checks and is separate from the player's coastal save. The grove controls run only on the test server. Removing geometry also alters occlusion and the pixels shaded behind it, so differences are directional and cannot be added together.

## Desktop baseline

Windows, Intel Core i7-11700F, NVIDIA GeForce GTX 1660 Ti with 6 GB, driver 610.88, Chrome 159.0.8154.113 headless, hardware WebGPU (NVIDIA Turing) and WebGL 2 (ANGLE D3D11). Tests ran in sequence without screenshots or video in the timing runs. The development server used private test hooks. Production builds were smoke-tested separately. See [the full sample summaries](tests/baselines/stage-5a.csv) for counts, timing breakdowns, camera poses and exact render sizes.

The 1080p native WebGPU repeat began with 40% utilization and finished at 1%. The other six runs began at 2% and finished at 1%. The utilization samples are of the whole GPU. They cannot exclude another process between checks.

### Matched 1080p runs

Each row covers 150 animation intervals. The FPS columns use the browser clock. The two GPU columns show mean asynchronous GPU milliseconds at native Balanced and stock Ultra. Native is 1920 × 1080 and Ultra is 2258 × 1270. Where Adaptive changed scale the CSV includes every buffer used. Near 60 FPS these tests often measure the display cadence.

| Route | Native FPS | Adaptive FPS | Ultra FPS | WebGL 2 native FPS | GPU ms native | GPU ms Ultra | 1% low native | 1% low Ultra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| approach | 60.0 | 60.0 | 60.0 | 60.0 | 8.12 | 11.95 | 59.17 | 59.17 |
| interior | 60.0 | 60.0 | 59.2 | 60.0 | 11.11 | 16.75 | 59.52 | 29.99 |
| cave | 56.6 | 57.3 | 43.5 | 60.0 | 17.59 | 22.98 | 29.94 | 29.85 |
| crossing | 60.0 | 60.0 | 57.7 | 60.0 | 9.56 | 17.19 | 59.17 | 29.94 |
| storm | 60.0 | 60.0 | 46.6 | 60.0 | 11.89 | 21.34 | 59.17 | 29.9 |
| rim | 60.0 | 60.0 | 60.0 | 60.0 | 6.23 | 8.8 | 59.35 | 59.17 |
| hangar | 60.0 | 60.0 | 60.0 | 60.0 | 4.79 | 5.43 | 59.17 | 59.52 |
| marsh | 60.0 | 60.0 | 54.5 | 60.0 | 11.34 | 18.79 | 59.17 | 29.9 |
| cockpit | 60.0 | 60.0 | 60.0 | 60.0 | 8.52 | 14.08 | 59.52 | 59.17 |
| vault-entry | 60.0 | 60.0 | 60.0 | 60.0 | 9.52 | 14.47 | 59.17 | 59.17 |
| seven | 60.0 | 60.0 | 60.0 | 60.0 | 10.06 | 16.11 | 59.35 | 59.35 |
| paint-undo | 60.0 | 60.0 | 60.0 | 60.0 | 10.97 | 15.56 | 59.17 | 59.52 |

The Balanced runs stayed at 1920 × 1080 throughout. The illuminated excavation was the only native WebGPU route with a 1% low below 45 FPS. With Ultra, the cave, rain and marsh each averaged below 55 FPS. On this desktop the most expensive scene was the enclosed lamp room. The 1,350 m crossing rebuilt 176 tiles and refreshed vegetation 85 times in 150 native frames. Mean CPU time for both streaming sections together was 1.12 ms. Look at the tails before changing scheduling.

### Dense outposts at 1440p

| Route | Native FPS | Native low | Native p95 ms | Adaptive FPS | Adaptive low | Adaptive p95 ms | Adaptive buffer |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| approach | 60.0 | 59.17 | 16.8 | 60.0 | 59.17 | 16.9 | 2560x1440 |
| interior | 56.3 | 29.94 | 33.3 | 55.9 | 29.9 | 33.2 | 2560x1440 |
| cave | 35.7 | 19.94 | 33.5 | 54.9 | 29.9 | 33.3 | 1945x1094 |

The three 1440p native cave pans with data collection on, off and on again all averaged 35.71 FPS. This puts the cost below what the mean FPS distinguished here. The chart and mixer stayed hidden. The cave moved from 27.82 ms of sampled GPU time at native resolution to 18.05 ms at 1945 × 1094. Adaptive improved the average while the 1% low remained below the 45 FPS goal. The interior stayed at full scale.

Six A/D inputs per run measured 10.8–20.3 ms to the CPU render call completing in the native 1080p WebGPU cave, 8.2–39.2 ms at native 1440p and 10.6–14.7 ms at adaptive 1440p. A 1440p graphics setting can affect response even when the physics cost barely changes. The input probe cannot tell when pixels reached the monitor. Navigation to ready across the Windows repeats took 4.2–5.8 s in the private Vite harness. JS heap readings ranged from about 160 to 369 MiB. Heap size excludes GPU memory and is approximate.

## Separating geometry from pixel cost

The isolated 1080p grove run began at 2% background GPU utilization and ended at 1%. At the 60 Hz ceiling, use sampled GPU milliseconds to see how much of the 16.7 ms budget each view consumed. This estimate includes scheduling effects. Numbers from the test-only switches overlap and do not predict additive savings.

| Daylight grove | Mean draws | M triangles | CPU render ms | GPU ms | GPU samples |
| --- | ---: | ---: | ---: | ---: | ---: |
| grove | 258.1 | 3.07 | 2.55 | 9.75 | 138 |
| refresh-shadows | 283.1 | 4.21 | 2.72 | 10.19 | 121 |
| skip-specular-lake | 133.7 | 1.68 | 1.62 | 7.30 | 150 |
| skip-terrain | 38.4 | 2.59 | 1.06 | 5.13 | 150 |
| skip-trees | 244.1 | 1.27 | 2.39 | 8.12 | 150 |
| skip-grass | 254.1 | 2.77 | 2.47 | 8.67 | 149 |
| grove-repeat | 258.1 | 3.07 | 2.51 | 9.81 | 146 |
| ultra | 258.2 | 3.93 | 2.67 | 16.50 | 60 |
| ultra-native | 258.2 | 3.93 | 2.70 | 13.41 | 75 |

**Where to start**

1. **5B · Pixel cost.** Ultra raised the grove's triangle estimate by 28% and render pixels by 38%. Keeping the same Ultra geometry but rendering at native resolution reduced sampled GPU time from 16.50 to 13.41 ms. Separate distance from supersampling. Preserve the choice of a high-resolution image.
2. **5C · Terrain and the mirror.** Omitting the terrain tiles cut about 220 draw submissions and 4.6 GPU ms in this view. Skipping reflection refresh alone cut about 124 draws, 1.39 million triangles and 2.45 GPU ms. Look for unnecessary reflected work before reducing visible detail.
3. **5C · Foliage and shadows.** Tree batches accounted for about 1.80 million estimated triangles across passes. Removing them changed sampled GPU time by 1.63 ms. Removing the herbs changed it by 1.08 ms. An aircraft-style shadow refresh added 1.14 million estimated triangles but only about 0.44 ms here. Check movement and night silhouettes before trading detail for performance.
4. **5D · Enclosed construction.** The 1080p native lamp room averaged about 2.5 ms on the main thread and 17.6 ms on the GPU with no terrain rebuilds. The retreat submitted more draws but took less GPU time. Profile light coverage and concealed surfaces independently before assigning a cost per light.
5. **5E · Long frames.** Look at both input latency and lost simulation time. The main loop caps accumulated time at 100 ms per frame to bound recovery after stalls. At a steady 29 FPS the cap alone would not explain sluggishness.

[Frame chart and mixer](screenshots/stage5a/diagnostics.jpg) · [Synthetic lamp room](screenshots/stage5a/cave.jpg) · [Night marsh](screenshots/stage5a/marsh.jpg)

## What happens under contention

An earlier sandbox pass saw background activity increase from 55% before Chrome launched to 100% after it closed. Windows later attributed about 96% to an existing desktop Chrome process. The separate WebGL 2 run went from 56% to 77%. Both suites ran 150 intervals per route. Those runs used the original painting strength and went directly to the Seven Lights chamber. WebGPU screenshots were captured **between** blocks.

- In the WebGPU lamp room the on/off/on sequence returned 23.94, 23.87 and 23.75 FPS. The late marsh and cockpit tests dropped to 2.26 and 1.73 FPS despite mean CPU work under 5 ms. Do not use these figures to rank renderer backends or set quality defaults.
- WebGL 2 advanced 8.21 simulated seconds during 16.02 seconds of animation intervals in the rain test. This is consistent with the 100 ms accumulation cap. Capture both elapsed time and completed simulation ticks in 5E.
- The pre-instrumentation 1440p dense test saw 22.1 FPS inside and 18.1 and 21.0 FPS on two cave pans. [Older numbers](STATUS.md#dense-outposts) also differ. Use the same-session control passes for overhead comparisons. A visible F3 panel also draws the chart and runs the mixer meters.

## Limits

These short, seeded runs leave sustained performance unverified. The two slowest intervals can move the 1% low considerably. Timer samples are not synchronized to individual CPU rows, and neither event timing nor headless automation measures physical display latency. The camera and flight checks cover selected views. They cannot establish personal comfort, memory stability over a long session, or performance in an untested personal save. Revisit the same quiet routes and preserve their scale, lighting and atmosphere while optimizing.
