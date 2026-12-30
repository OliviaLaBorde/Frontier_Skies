# Stage 4.6C checkpoint · Furniture and decoration

## Repository and hosting

The local 4.6C baseline is tagged [stage-4.6c](https://github.com/OliviaLaBorde/Frontier_Skies/tree/stage-4.6c). The [hosted game](https://olivialaborde.github.io/Frontier_Skies/) uses the same code as the local game with a different Vite base path. See [deployment and verification](README.md#github-pages). This hosting checkpoint adds no 4.6D features.

Stage 4.6B is approved. Stage 4.6C is ready for review. Stage 4.6D requires separate authorization.

## Try a furnished building

Open [Kestrel Basin](http://127.0.0.1:5173/?seed=71403&hour=9.3&day=0&weather=Clear) and use **B → Tab → Assembly**. For the captured views use **F** and **F3**, place one assembly at a time at X 180, Z 791 from about 17 m up, look straight down, keep 0° and factory finishes, and tap **+** three times. Allow a clear approach. Exit construction with **B** and open doors on foot with **E**. Test profiles are isolated. No examples are injected into player saves.

| Building | Footprint | Parts at this site | Gameplay captures |
| --- | --- | ---: | --- |
| Furnished retreat | 12 × 12 m | 86 | [Lounge and bedroom](screenshots/stage46c/gpu-retreat.jpg) · [Dining view](screenshots/stage46c/gpu-bay.jpg) · [WebGL galley](screenshots/stage46c/gl-galley.jpg) |
| Observatory | 8 × 8 m | 43 | [Telescope](screenshots/stage46c/gpu-scope.jpg) · [Lab](screenshots/stage46c/gpu-observatory.jpg) · [Instruments](screenshots/stage46c/gpu-desk.jpg) |
| Workshop | 8 × 8 m | 50 | [Workshop](screenshots/stage46c/gpu-workshop.jpg) · [Bench detail](screenshots/stage46c/gpu-tools.jpg) |

## Implemented

- 100 objects across six new categories. See [Home](screenshots/stage46c/gpu-home.jpg), [Research](screenshots/stage46c/gpu-research.jpg) and the [placement guide](README.md#furnish-a-room). The searchable catalogue has 157 entries including five assemblies.
- Place small items on surfaces or individual rack levels. Hang prints, instruments and curtains on either face of straight walls. Add furniture over rugs. Supports are protected during removal and covered hatches stay closed. Returning to walking over a raised ramp now finds the tread under the camera.
- All three new buildings expand into individually editable pieces, retain a single undo step for placement and use the existing seed-specific save format. Original models share the material library, label atlas, thumbnails and construction batches. See [architecture](ARCHITECTURE.md#furniture-and-decoration) and [credits](ASSETS.md#furniture-and-decoration).

## Verification

- `npm.cmd run build` passed. `npm.cmd test` passed all 87 tests, including 26 construction tests. Checks include four headings, fitting each assembly piece by piece, old record validation, both wall faces, rug overlap, round edges, shelf clearance, deck seams and raised access. Prettier passed on the changed TypeScript, CSS and tests.
- `npm.cmd run smoke:furniture` passed in both renderers. Generated all 100 meshes with 89,160 vertices in total and checked finite data, indices, attribute lengths and extents. Placed all three buildings through the catalogue, undid and redid each, reloaded IndexedDB, opened the doors and walked in. Test-only Vite hooks positioned the camera and read state. Checked a desk and mug, protected removal, history and a second reload, a wall clock and a helmet on the bottom shelf of a rotated storage rack. No page or shader validation errors in the final run.
- Reran `npm.cmd run smoke:architecture` separately with `-- gpu` and `-- gl`. Both passed legacy save import, two-sided material replacement and reload, shutters, hatch and ladder access.
- A separate production preview at 1280 × 720 on seed 1618 passed launch, the 157-entry count, exact name search for Valley sofa, free camera ascent and reset in both renderers.

## Frame pacing

Headless Chrome 159.0.8154.113 on Windows, NVIDIA GeForce GTX 1660 Ti, Balanced at 1600 × 900. The full walkthrough sampled 120 browser frame intervals at the stationary dining view, with the door open. WebGPU reported Turing. WebGL 2 used ANGLE D3D11.

| Renderer | FPS | Mean ms | p95 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: |
| WebGPU | 8.1 | 124.17 | 283.3 | 283.5 |
| WebGL 2 | 60.0 | 16.67 | 16.8 | 16.9 |

A separate WebGPU comparison at the same camera with the door closed alternated furnished and empty interiors over three 40-frame blocks per condition. Both averaged 60.0 FPS with 16.8 ms p95. The 45 furnishings increased static construction triangles from 6,630 to 36,948 across the same five cell meshes. System GPU utilization also reached 100% between test runs. The cause of the long stalls remains unresolved. These short measurements cannot establish sustained 60 FPS or a renderer ranking.

## Limits and follow-up

- Furniture, machinery, charts and screens are decorative. Sitting, sleeping, storage access and live displays are on the 4.8 roadmap. Use a straight wall or window for wall pieces. Placement uses quarter turns. Manual height offsets can intentionally leave objects above a surface.
- Collision uses boxes, so tight fits may feel wider than the visible model. Some handles and trim extend up to 5 cm beyond the nominal dimensions. Soft contact shading approximates indoor surfaces and fades with distance.
- Review small item placement and camera movement on a furnished site. Repeat frame pacing measurements under controlled GPU load before drawing performance conclusions. The next planned pass is [4.6D aircraft and underground infrastructure](ROADMAP.md#d--aircraft-and-underground-infrastructure).

<details>
<summary>Approved checkpoint · 4.6B architectural pieces and material library</summary>

## Try the new kit

Open [Kestrel Basin](http://127.0.0.1:5173/?seed=71403&hour=9.3&day=0&weather=Clear). Press **B → Tab**, search for **Lake house** and use **R** to point the terrace toward the water. The [build guide](README.md#architectural-kit) gives the exact site and controls. The pictured house belongs to the isolated test world. Launching the game preserves your own outposts.

[Lake house](screenshots/stage46b/gpu-exterior.jpg) · [Terrace view](screenshots/stage46b/gpu-view.jpg) · [Evening](screenshots/stage46b/gpu-evening.jpg) · [WebGL interior](screenshots/stage46b/gl-inside.jpg) · [Catalogue](screenshots/stage46b/gpu-kit.jpg) · [Filtered kit at 720p](screenshots/stage46b/gpu-small.jpg) · [Stone outside](screenshots/stage46b/gpu-stone.jpg) · [Tile inside](screenshots/stage46b/gpu-ceramic.jpg) · [Hatch](screenshots/stage46b/gpu-hatch.jpg)

A second test built an [overwater pavilion](screenshots/stage46b/gpu-round-east.jpg) with a [semicircular view](screenshots/stage46b/gpu-round-view.jpg). This layout used a script to place 31 individually validated pieces. It is an example of the kit, separate from the two ready-made assemblies. A geometry check generated all 52 components in both active states and checked positions, attribute lengths and indices.

## Implemented

- The searchable catalogue has 52 components and two assemblies. It adds 35 individual parts and the lake house. The house at the review site contains 42 editable parts including the approach ramp. Thumbnails are generated from the same geometry that appears in the world.
- Twelve opaque finishes, clear and smoked glazing, six tint choices including Natural, and four trim colours. Main panels, decks and roof skins support separate faces. Components use their existing ID and trim field. The new fields are optional and save with the piece. The browser profile, origin and seed still identify the world.
- Quarter-turn placement, collision, shelter and selection cover partial and curved decks, glazed walls, roof pitches and trim. New access pieces use animated leaves. Fit a ladder to a hatch for a walkable upper deck. Cabin ramps now check the threshold for hollows. An existing frame no longer blocks operating a door while standing close to its jamb.
- [Implementation notes](ARCHITECTURE.md#modular-construction) · [Asset manifest](ASSETS.md#construction-kit) · [Roadmap](ROADMAP.md)

## Verification

- `npm.cmd run build` passed. `npm.cmd test` passed 80/80, including 19 construction tests. Cases include every tool in each quarter turn, round deck seams, pitched roof assemblies, wall finish replacement, descending and climbing, old save validation, protected door operation, and the former hillside access failure.
- `npm.cmd run smoke:architecture` passed on WebGPU and WebGL 2 in separate Chrome profiles. The test created legacy foundation and survey desk records, placed the lake house through the UI, undid and redid it, walked through the double slider and verified a two-sided replacement across history and IndexedDB reload. It raised the shutters, replaced a skylight with a floor hatch, joined a ladder, climbed and closed the hatch. Camera setup and state inspection use test-only Vite hooks. No page errors or GPU validation errors were reported.

- A separate production preview on seed 1618 at 1280 × 720 passed launch, exact-name catalogue selection with Enter, free-camera ascent and reset in both renderers.
- `npm.cmd run smoke:build -- gpu` passed against the production build. It checked survey cabin access, lights, history and reload, the pad walkway, VTOL landing and exit, two-storey construction, seed isolation and session-only storage. The test now raises the pad enough for the uphill cabin, aligns to the doorway on foot and accounts for the simulation catch-up limit during flight. This longer test remains sensitive to frame stalls. Its WebGPU samples averaged 32.2 FPS in the walkway preview and 55.6 FPS at the landed outpost.

Headless Chrome 159.0.8154.113 on Windows with a GeForce GTX 1660 Ti, Balanced, 1600 × 900. Each sample covers 120 requestAnimationFrame intervals at the same stationary exterior view. Chrome reported Turing on WebGPU and NVIDIA D3D11 via ANGLE on WebGL 2.

| Renderer | Final FPS | Mean ms | p95 ms | Worst ms | Earlier samples, FPS |
| --- | ---: | ---: | ---: | ---: | ---: |
| WebGPU | 26.9 | 37.22 | 166.7 | 183.4 | 60.0, 9.6, 60.0 |
| WebGL 2 | 46.4 | 21.53 | 33.4 | 149.9 | 11.4, 60.0 |

System GPU use also reached 100% between runs with test Chrome closed. The cause was not established. These timings measure browser pacing for a short view. Sustained 60 FPS and performance at large outposts remain unverified.

## Limitations and next review

- Curved and diagonal collision uses a series of boxes. Tight edges can feel stepped. The grating pattern is a solid walkable surface. The current trim and glazing options apply to compatible details, and special fixtures and landing marks retain dedicated finishes. Thumbnails show approximate colours.
- Door collision switches immediately to the destination pose. Intermediate swing arcs are visual. The ladder grips from its front with the pilot facing the rungs. A clear landing is needed at the top.
</details>

<details>
<summary>Approved checkpoint · 4.6A mountain ecology</summary>

## Inspect Kestrel Basin

Open [seed 71403 in the afternoon](http://127.0.0.1:5173/?seed=71403&day=0&hour=15.75&weather=Clear). Use **F** on foot, **WASD**, **Shift** for speed, **E/Q** for height and **F3** for coordinates. **R** resets the explorer and aircraft. See the [run guide](README.md), [implementation notes](ARCHITECTURE.md) and [credits](ASSETS.md).

| View | Camera XYZ | Before | Current |
| --- | --- | --- | --- |
| Western crags | −766, 355, 543 | [Loose boulders](screenshots/stage46a/before-crag.jpg) | [Exposed cliff](screenshots/stage46a/gpu-crag.jpg) |
| Eastern slope | 1440, 159, −353 | [Original forest](screenshots/stage46a/before-slope.jpg) | [Thinned shoulder](screenshots/stage46a/gpu-slope.jpg) |
| Forest pockets | −623, 172, −1041 | | [Valley](screenshots/stage46a/gpu-forest.jpg) |
| Eastern ridges | 1320, 95, −839 | | [Treeline](screenshots/stage46a/gpu-ledge.jpg) |
| Northern summit | 206, 765, 1278 | | [WebGL 2 summit](screenshots/stage46a/gl-peak.jpg) |
| Launch | −236, 79, −628 | | [Overlook](screenshots/stage46a/gpu-overlook.jpg) |

The generator checks the supporting triangle, the surrounding slope and the footprint at the final position. Trees thin from 17° to 35°. Loose rock stops at 40°, shrubs at 38° and grass at 29°. Elevation and local relief favour shorter, paler trees on exposed shoulders and more rubble below steep faces. Rock layers, gravel, weathering and snow retention use the existing surface geometry.

## Verification

- TypeScript and Vite built successfully. All 70 Node tests passed. New coverage includes triangle slopes, root support, ledges, holes, ridge and debris weights, vegetation limits, saved edits, undo and every generated tree in the default seed.
- Compared the previous production worker with the new generator. All 1,050,625 heights per seed matched exactly on 71403, 1618 and 42. Every retained tree matched an existing feature ID. Tree counts before landmark clearance went from 149,791 to 79,184, 142,614 to 73,250 and 146,345 to 76,786 respectively. Maximum measured tree grades were 34.45°, 34.61° and 34.43°.
- `npm.cmd run smoke:ecology` passed on WebGPU and WebGL 2. Seven scripted camera poses, slope checks on loaded features, regeneration across detail settings, plus tree and rock picking and collision after a local terrain cut and undo. At the western crag the number of streamed loose rocks on inclines over 45° fell from 1,416 to zero. The eastern slope went from 756 to zero. These are local object counts, including objects outside the camera view.
- The WebGPU landscape regression covered painting, felling, breaking a rock, area clearing, undo/redo, cabin placement, protected restoration, excavation, save reload, seed isolation and unavailable storage. This ran before the final colour and exclusion-circle adjustments. Production preview on both renderers loaded seed 1618 at 1280 × 720, climbed above 210 m in free camera and reset without reported browser or shader errors. Tests used isolated profiles.

### Frame pacing

Windows, headless Chrome 159.0.8154.113, NVIDIA GeForce GTX 1660 Ti, non-fallback Turing WebGPU adapter and ANGLE D3D11 WebGL 2. Balanced at 1600 × 900. Final run, 120 browser frame intervals per sample. Each entry gives FPS, mean ms, p95 ms and worst ms.

| Camera | WebGPU | WebGL 2 |
| --- | --- | --- |
| Eastern slope, stationary | 60.0 / 16.66 / 17.6 / 18.6 | 60.0 / 16.66 / 17.6 / 18.1 |
| Forest, 192 m scripted traverse | 59.8 / 16.71 / 21.6 / 25.3 | 59.8 / 16.71 / 21.7 / 23.0 |

An earlier run measured 5.7 and 18.2 FPS respectively on WebGPU and 23.0 and 59.8 on WebGL 2. System GPU utilization was still 100% after Chrome closed. The source of that load was not established. With the new placement rules held constant, a separate short WebGPU slope comparison measured 60.5 FPS with the prior terrain shader and 60.2 with the new one. These samples measure browser pacing. Sustained performance under contention remains unverified.

## Limits and next review

- Existing saves need no migration. Terrain edits, excavations, outposts and clearing records are separate from generation. Natural cover changes on reload. Restoring an old removal cannot force a now-ineligible feature to grow. Support checks can hide objects and undo can reveal them. A newly flattened cliff does not generate a fresh forest.
- Exposed bedrock detail uses shading. It adds no physical ledges. Peak silhouettes still follow the existing heightfield and can look angular. Eight support probes approximate an object's footprint. The far forest continues to use camera-facing cutouts.
</details>

<details>
<summary>Previous checkpoint · 4.5E excavation refinement</summary>

[Run and controls](README.md) · [Architecture](ARCHITECTURE.md) · [Roadmap](ROADMAP.md) · [Assets](ASSETS.md)

## Try it in a tunnel

1. Return to an existing excavation or face a pit wall away from buildings. Press **8 → Tab** to see the brushes. Choose **Box → Level** and return with **Tab**. Hold left click to extend a passage and **T** to put the tool away. Walk in with **W**, and press **L** for your torch.
2. Under a rock ceiling, press **4** for Smooth. Sweep across an uneven wall. Adjust radius with the wheel and strength with Shift + wheel. Right click switches between Smooth and the gentler Polish. Look along the wall to judge the silhouette.
3. Press **3** for Flatten. Choose a good part of the wall and press **C** to pin it. Paint over the uneven area. **+ / −** shifts the reference by 10 cm. Use **C** again to release it. **G** cycles orientation. Level makes an upright wall and Vertical makes a floor or ceiling. Use Custom for an exact heading and elevation.
4. Use **8 → Tab → Cylinder → Vertical**, aim up and cut a skylight. Try **Ctrl + Z / Y**. Finish shaping before building an outpost. Mark the site on the atlas, wait for the save confirmation and return using the same origin, profile and seed.
5. **8** also returns to Drill. **[ / ]** and middle click cycle the excavation brushes. **E/Q** control vertical travel in free camera. Ctrl is reserved for history while excavating. The separate **V** bore study remains temporary.

[Palette](screenshots/stage45e/angles.jpg) · [Box](screenshots/stage45e/box.jpg) · [Gallery](screenshots/stage45e/gallery.jpg) · [Rough wall](screenshots/stage45e/rough.jpg) · [Smoothed and polished](screenshots/stage45e/rounded.jpg) · [Plane](screenshots/stage45e/plane.jpg) · [Flat wall](screenshots/stage45e/flat.jpg) · [Cylinder](screenshots/stage45e/cylinder.jpg) · [Shaft](screenshots/stage45e/shaft.jpg) · [Reload](screenshots/stage45e/side.jpg) · [Workshop](screenshots/stage45e/workshop.jpg) · [On foot](screenshots/stage45e/desk.jpg)

## Verification

- TypeScript and Vite built successfully. All 64 Node tests passed, including nine new tests for dimensions, arbitrary orientations, the effect of strength, protection of opposite faces, fitting a plane across uneven rock, continuous sweeps, blocked edits and byte-exact history and reload.
- The 1280 × 720 production preview opened the palette, selected every brush, drilled a shaft and checked history and restored data using browser input on both renderers. Startup to the captured scene took approximately 7.0 s on WebGPU and 4.2 s on WebGL 2 in that run.
- `smoke:refine` drove browser input in isolated profiles using scripted poses, including a walk through a 6 m wide, 4 m high box cut. In both runs the measured wall recess fell from 0.999 m to 0.438 m after a brief hold of Smooth and to 0.417 m after one Polish pass. Flatten matched the target within 0.005 m. The opposite wall and floor did not move at the measured points.
- Both renderers restored the room, circular passage and vertical skylight from IndexedDB with the original triangle count. The test refused a box backfill through the player, then placed a foundation, ceiling light, desk and two path lights. The character stood on the deck and the tool refused to smooth through the outpost.
- The free camera originally descended during a Ctrl + Z chord. Reserving the modifier while excavating resolved that. The test holds Ctrl for 180 ms and checks that camera height and the restored wall both match.
- A supplemental browser run cut five recesses and swept the tool along a roughly 10 m stretch. The peak-to-peak depth range over 45 rays fell from 98.2 cm to 18.8 cm on WebGPU and 19.9 cm on WebGL 2. A pinned Flatten sweep removed the remaining variation at those sample points. Escape, undo and redo restored the expected measurements exactly.
- Seven browser suites passed on both renderers. These covered refinement, excavation, the underground environment, surface terrain, landscaping, construction and general exploration. Flight, platform camera, survey and broader climate suites were last verified at the 4.5D checkpoint. Screenshots show actual gameplay at scripted camera positions.

## Performance and smoothing measurements

Windows, headless Chrome 159.0.8154.113, Balanced at 1600 × 900. WebGPU reported NVIDIA Turing and a non-fallback adapter. WebGL 2 used ANGLE on a GTX 1660 Ti with Direct3D 11. The table gives average FPS, 95th percentile and worst frame intervals in milliseconds over 99 browser animation frames per sample.

| Scene | WebGPU | WebGL 2 |
| --- | --- | --- |
| Standing in the rectangular gallery | 60.1 / 17.4 / 17.8 | 60.1 / 17.2 / 17.5 |
| Drilling a level passage | 60.5 / 28.7 / 36.0 | 60.9 / 29.5 / 31.5 |
| Active Smooth sweep on a pitted wall | 60.4 / 27.3 / 29.4 | 60.3 / 27.0 / 28.3 |

Initial gallery samples ranged from about 25 to 57 FPS. GPU utilization remained around 50–64% after the test browser closed during that period. The cause of the competing load was not isolated. The final run was smoother. These are short measurements of browser frame pacing. GPU time, long-term performance and large-world scaling remain unverified.

I also measured relief on a synthetic rock wall with 825 parallel rays over an 8 × 6 m patch. The starting standard deviation in wall depth was 40.2 cm. At full strength with an 8 m radius, Smooth reduced it to 22.0 cm in one pass and 3.3 cm in four. Polish left 36.2 cm and 26.2 cm respectively. Flatten aligned the central patch to within 4 mm of the target plane. Accuracy varies with alignment, brush position and surrounding rock. This is a Node geometry check on a known test shape.

## Limits and follow-up

- The underlying half-metre density lattice is unchanged. Small features can soften and box edges may bevel. Brush dimensions describe the whole volume. The first half metre overlaps the target face. Very steep entry slopes may need an extra cut.
- Smooth and Polish affect the geometry and retain the existing rock material. Repeated smoothing can change the shape and volume. Flatten needs local backing rock and an excavated air side. The rim blends into surrounding rock. Extreme hollows may take several passes or some backfill first.
- A held cut checks the centre line for a breakthrough. Partial openings can still be enlarged along their edges. Use a single click or Enter near a thin partition. Lake level remains bedrock. Protected footprints extend vertically. Free camera can still travel through solid rock.
- The existing per-seed save format and shared 64-step excavation history remain in use. Brush settings, pins, undo history and player position reset on reload. Mesh work runs asynchronously. Very large projects still need memory and long-session profiling.
- Review the feel of **4** on a hand-dug tunnel and the **3 → C** workflow across a long wall.

</details>
