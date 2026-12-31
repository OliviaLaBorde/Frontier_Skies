# Stage 5H · Creative tools

**Ready for review on `248eda5`.** [Run locally](http://127.0.0.1:5173/) · [Group controls](README.md#edit-a-group) · [Pigment mixing](README.md#paint-with-bioluminescence) · [Painted chamber](screenshots/stage5h/reef.jpg) · [After reload](screenshots/stage5h/reef-restored.jpg)

- **Construction.** Alt + V selected a workshop bench and its four tools in one action, replacing five individual selections. The test rotated the copy, checked player clearance, [pinned it](screenshots/stage5h/pinned.jpg), stepped back and [placed it](screenshots/stage5h/double.jpg). One undo removed all five and redo restored them. Reload kept the group. Shift + Enter keeps the next duplicate ready, with new identifiers. [Selection](screenshots/stage5h/finish.jpg) filters by kind and finish channel. [Blueprints](screenshots/stage5h/plans.jpg) support search, renaming and stars. Matching square decks dock along a rotated edge. Rigid furniture groups reject uneven support or a tabletop overhang.
- **Excavation.** In 8, X swaps cutting and finishing setups and Z pins a manual target. [Saved brushes](screenshots/stage5h/rock-tools.jpg) retain dimensions and settings. Pins and live references stay in session. The updated tunnel check applies the approved cave rules. Cutting and smoothing beside [five built parts](screenshots/stage5h/tunnel.jpg) and undoing both restored the original wall and kept the outpost. A separate test turned away from a pinned wall and verified the edit bounds on the original side.
- **Paint.** A single [Moonlit reef recipe](screenshots/stage5h/recipe.jpg) replaces three separate pigment passes. [Ground](screenshots/stage5h/ground.jpg) and glow have separate mixes. Y samples the current layer, including strength. Custom size, point density and gain follow luminous coverage through history and saves. Test coverage includes negative brick seams at 0.5% strength, partial erasure, exact legacy restoration and V2/V3 round trips.
- **Verification.** 202 Node tests, TypeScript, the production and Pages builds and the local Pages launch, worker, named world, catalogue, reset and film checks passed. Chrome 159 on Windows with GTX 1660 Ti passed construction and glow recipe checks under hardware WebGPU and WebGL 2. Additional WebGPU runs covered the 86-piece retreat with desk and mug, workshop, tunnel refinement, ground recipes and legacy glow layers. The 120-frame construction views at 1600 × 900 averaged 60 FPS with p95 intervals of 16.8 ms WebGPU and 16.7 ms WebGL 2. The painted cave measured 60 FPS at 17.4 ms p95 on WebGPU at 1600 × 900 and 17.2 ms on WebGL 2 at 1280 × 720. These short samples from isolated saves do not predict Ultra settings or performance in large worlds.
- **Limits.** Recipes and blueprint cards stay in this browser profile and origin. Portable worlds carry the resulting artwork. Worlds containing custom style data need this build or newer and use V3 exports. V1/V2 remain readable. Sampling returns the accumulated, quantized result, which may differ from the source recipe at thin edges. Density controls the four point-bearing patterns. Group docking covers square 4 m tiles. Other shapes can still use pin and nudge. No personal saves were opened. Await approval before 5I.

## Stage 5G · Movement and aircraft refinement

**Approved as `248eda5` on `e584bbd`.** [Launch locally](http://127.0.0.1:5173/) · [Controls](README.md#movement-and-camera) · [Movement panel](screenshots/stage5g/motion.jpg) · [Cockpit](screenshots/stage5g/cockpit.jpg) · [On deck](screenshots/stage5g/deck.jpg) · [Local film](http://127.0.0.1:5173/showcase/index.html)

- **H → Movement & camera** saves independent exploration and flight sensitivity, field of view, bob, slow speed and reduced motion. Head bob defaults to 75% of its old amplitude. Free camera starts at normal speed. Backquote toggles slow travel, Shift boosts, and F preserves the camera position when the rock ceiling is too low to stand. Walking absorbs stair height changes at the eye and cancels momentum into walls. Landings ease near level ground while retaining extra tolerance on slopes.
- **Verification.** 196 Node tests passed, including 32 rough landing sites, manual and assisted flat approaches, crawlspace refusal and sliding at a wall. With bob disabled the peak rise per 90 Hz tick on a test stair flight went from 20 cm at the physical support to 5.95 cm at the eye. TypeScript and both production builds passed. The local Pages preview passed the fresh and repeat launch, catalogue, free camera, reset and named world routes on WebGPU and WebGL 2.
- **Chrome 159 on Windows, GTX 1660 Ti.** Both renderers passed `smoke:relaxed` and `smoke:platform` including a deck landing, reboarding, survey, cockpit, settings round trip and level exit. Hardware WebGPU passed `smoke:flight -- gpu`, `smoke:furniture -- gpu retreat` and `smoke:infrastructure -- gpu rim`. At 1600 × 900 the 3.6 s chase and cockpit samples each averaged 60 FPS at 16.8 ms p95. The furnished retreat dining view also measured 60 FPS at 16.8 ms p95. These are short browser frame intervals in disposable Kestrel worlds. They do not establish Ultra performance, GPU costs or long-session pacing.
- **Underground.** `npm.cmd run smoke:excavate -- gpu` walked a fresh tunnel in both directions, placed two lights on a foundation, reloaded, returned from inspection to the deck, walked down and dug beside it. The test now selects Path light by name and checks the parts survive excavation and undo, matching the approved cave rules.
- **Film.** The clickable README poster leads to a standalone Pages player after deployment. Ten shots, 39.7 s, 1280 × 720 at 30 fps, 19.9 MB, H.264 and AAC. The final file decoded through all 1,191 frames. Local production playback and seeking passed in desktop Chrome at a 390 × 844 viewport. The game itself requested no film files. The public URL and physical phones remain untested. No external video host, deployment, new music or world migration.
- **Limits and next steps.** A free camera can fit through smaller openings than a pilot. The chase view can still shorten in a confined hangar. Reduced motion retains physical pitch and bank in the cockpit. Full remapping and controller support are planned for 5K. The Asset Workshop is planned for 5J.1.

## Stage 5F · Loading, world management and recovery

**Approved.** Built on `c23ffdd`, which commits both approved cave improvements. [Launch locally](http://127.0.0.1:5173/) · [World guide](README.md#manage-your-worlds) · [Loading](screenshots/stage5f/loading.jpg) · [Library](screenshots/stage5f/library.jpg) · [Field Atlas](screenshots/stage5f/places.jpg) · [Glasslands at dawn](screenshots/stage5f/arrival.jpg).

- **H → My Worlds** adds gameplay photos, map switching, search and ordering. **Resume here** records one explicit local start with the parked aircraft and hour. Clear it to return to launch. **U → ★ Places** keeps up to 64 named views per journal. Return checks terrain and construction before moving into free camera. [A blocked view](screenshots/stage5f/obstructed.jpg) leaves you in place.
- **Rolling backups** takes an immediate copy and checks for edits every ten minutes while visible. Three automatic copies per world, independent manual copies and restore-as-copy. [Retry saving](screenshots/stage5f/retry.jpg) keeps failed layers separate. [Interrupted save](screenshots/stage5f/interrupted.jpg) opens the manager on the last committed data. V2 file checksums and local backup checks detect accidental corruption. V1 imports still work. Exporting places is optional.
- All 191 Node tests, TypeScript, root and Pages builds passed. Chrome 159, Windows, GTX 1660 Ti, disposable contexts. Local production Pages preview at 1280 × 720 measured 5.04 s fresh and 6.20 s reload on WebGPU, 5.79 s and 3.19 s on WebGL 2. One navigation per condition, through the final ready draw. Browser and driver caches were not purged. Both renderers exercised the catalogue, movement, reset, preview worker and named world switch. Separate root preview probes recovered an unsupported link to My Worlds and exposed retry after blocking the entry script.
- `npm.cmd run smoke:worlds -- gpu` exercised legacy storage, two origins, save isolation, transfer, import rollback, archive and missing slot recovery. A 120-frame moving free camera sample at 1600 × 900 averaged 60 FPS with 18.4 ms p95 on hardware WebGPU. `npm.cmd run smoke:worlds -- recovery` passed on both renderers with real IndexedDB, injected abort and quota errors, an accelerated backup timer, a damaged backup copy, view controls, safe resume and a rebuilt floor blocking return. The filled cave case also passed in Node.
- **Limitations.** Edits waiting in memory cannot survive a closed tab. The interruption marker depends on localStorage. Do not edit the same world in two tabs. Local snapshots share browser storage with the original. Checksum work for very large saves can pause the main thread. Return probes use live terrain and construction plus available nearby contacts. Distant vegetation can still stream in after arrival. No personal saves were used or migrated.
- **Next pass.** Confirm the order of the remaining Stage 5 passes before starting work.

# Excavation around existing builds

**Approved · `c23ffdd`.** Press **8** to cut around player construction, including the ceiling above a deck. Pieces stay fixed and can appear unsupported. Fill, Smooth, Polish and Flatten preserve a small band around their collision boxes when adding rock. Parked aircraft, launch sites, landmarks and the surface sculpting rules retain their protections.

187 tests and the production build passed. In a fresh WebGPU world, `npm.cmd run smoke:infrastructure -- gpu rim` reloaded a nine-tile floor, drilled the side wall, undid and redid the cut, then widened the bore at 37°. A second reload confirmed the changed rock and identical construction records. [Original bore](screenshots/stage5e/floor-finished.jpg) · [Wider bore](screenshots/stage5e/tunnel-wider.jpg).

# Cave flooring follow-up

**Approved · `c23ffdd`.** [Green edge preview](screenshots/stage5e/floor-preview.jpg) · [Finished bore](screenshots/stage5e/floor-finished.jpg). Floor, Triangular floor, Radius deck and Raised floor can extend into excavated rock wherever a sampled part of the top remains exposed. The full tile persists behind the rock. A very thin sliver can miss the samples. Player, aircraft, built structures, trees and boulders keep their clearance rules.

All 184 tests and the production build passed. `npm.cmd run smoke:infrastructure -- gpu rim` placed nine tiles in a 37° bore, checked exposed deck height on both edges despite buried tile centres, undid and redid the last placement, and verified the saved count after reload.

# Stage 5E · Frame pacing and simulation

**Approved.** Committed as `95ac0f4` after Stage 5D.1 (`376e576`).

- [Play locally](http://127.0.0.1:5173/) · [Measurements and reproduction](PERFORMANCE.md) · [Aether Rift](screenshots/stage5e/approach.jpg) · [Cockpit](screenshots/stage5e/cockpit.jpg) · [F3 diagnostics](screenshots/stage5e/pacing.jpg).
- The 90 Hz clock retains unfinished steps and samples held movement at the matching time. Focus loss freezes play, mutes sound and clears inputs. Short taps still get a tick. Teleports bypass interpolation. F3 shows completed versus elapsed seconds, whole ticks owed in milliseconds and skipped time. Controls, save formats, quality choices and flight tuning are unchanged.
- A two-second free-camera run at 200 ms per frame recovered from 41.95 m to 84.00 m. A 250 ms interruption recovered from 77.93 m to 84.00 m. Slow rendering can still delay input feedback. Overload beyond the bounded backlog can still lose time. A callback gap of 750 ms or more intentionally skips ahead without replaying movement.
- The Peregrine uses a continuous 96 m collision window with near-detail triangles, no lighting normals and direct excavation lookups. The first two legs of the flight route took about half the total terrain synchronization time. Over all six legs, 5,134 frames on WebGPU at 1080p averaged about 60 FPS with 16.8 ms p95. JS heap settled near 77 MiB after forced collection. The run covered 85.51 s of measured flight, excluding between-leg checks.

- Adaptive resolution ignores one slow frame per window and waits longer before increasing resolution in a nearly stationary view. The 3200 × 1800 stress test held 76% scale for 18 s without a change after settling. The native 1440p cabin averaged 57.69 FPS in the final pass, with 1% lows around 30 FPS. High pixel cost and differences between runs remain.
- **Verification.** 183 Node tests passed, including identical timed Havok trajectories, all 32 uneven landing sites and reloading edited collision columns. TypeScript, root production build and Pages build passed. An initial Pages test caught a missing renderer label during startup. The first draw now publishes scene information before FPS is known. Local Pages retests passed WebGPU and WebGL 2, including preview workers and named saves. WebGPU production checks covered walking, jumping, running, the free camera, [copying F3 data](screenshots/stage5e/diagnostics.jpg), graphics changes, [flight over Kestrel Basin](screenshots/stage5e/lake.jpg), landing, exit, reboarding and water lockout. Tests used temporary browser contexts.

- **Flight regressions.** Relaxed night flight, hillside landing, reboarding, takeoff and the saved control preference passed. The WebGPU [37° hangar check](screenshots/stage5e/hangar.jpg) flew in, landed and exited onto the deck. Walking the connected passage after reload kept the expected floor height. The 120-frame approach check at 1600 × 900 averaged 53.6 FPS with an 18.5 ms p95.

# Stage 5D.1 · Freeform construction

**Approved.** Committed as `376e576` after Stage 5D (`e1bd98e`).

- [Play locally](http://127.0.0.1:5173/) · [Cave controls](README.md#freeform-construction-in-a-cave) · [Pinned foundation](screenshots/stage5d1/pin.jpg) · [Room](screenshots/stage5d1/cavern.jpg) · [Landed](screenshots/stage5d1/parked.jpg) · [Passage](screenshots/stage5d1/tube.jpg).
- Press **B**, cycle **G** to Free, then **Z** to pin. **Shift + R** matches your heading in Free or Grid. **R** turns 90°, brackets turn 15°, Shift with brackets turns 1°. Arrow keys move 5 cm or 1 cm with Shift. Return to Join to continue along the new axes. In **8 → K** construction cuts, **Shift + K** switches between cardinal and view heading.
- Angled collision boxes follow the visible structure for picking, walking, inspection flight, Havok, fit checks and lighting. Existing world and field kit formats are retained. New builds with angled structural parts should stay on this version or later.
- **Floor follow-up.** Keeping Floor selected used to stack the Free heading and height on top of the Join socket. The browser regression places a lifted 37° floor, switches straight to Join and completes a level 2 × 2 set from edges and bare ground. Free remains independent.
- **Rock shading.** Fine grain now colours exposed rock without driving the surface normal. Broader stone detail, bands and fractures still catch light, with a soft limit on extreme slopes. [Before](screenshots/stage5d1/stone-before.jpg) · [After](screenshots/stage5d1/stone-after.jpg) in the Glasslands at (−507, 265, −1670), facing west at 16:22. The separate deep cave relief and luminous paint are unchanged.
- Scripted Chrome 159 runs used fresh Kestrel Basin worlds, seed 71403. Both renderers excavated a 37° hangar, joined passages and doors, tested gate operation, flew in, landed and exited. The pilot walked through connected sections after reload. No personal worlds were opened.
- **Short approach sample** on GTX 1660 Ti, 1600 × 900, 120 headless animation frames after reload. WebGPU averaged 55.1 FPS (18.16 ms mean, 19.2 ms p95), WebGL 2 averaged 60.4 FPS (16.55 ms mean, 17.7 ms p95). These are single-route observations with scripted positions, separate from the matched 5D benchmark.
- **Verification.** All 176 Node tests, TypeScript, production and Pages builds passed. Local Pages preview verified workers and named saves on WebGPU and WebGL 2. WebGPU checks covered pinned nudges, matching the view, a closed and open door, undo/redo, reload, a [standalone Bore guide](screenshots/stage5d1/bore-guide.jpg), creative editing and fixture controls. At 37° a sampled floor patch had the same mean brightness with the lamp off and with the door closed (17.1), increasing to 104.5 when opened.
- **Limits.** Rotation is horizontal. Level cuts retain half-metre floor spacing. Guides expire with the excavation undo record or reload. Built sockets persist. Terrain protection still requires clearance, so cut the space before installing a liner. Curved surfaces and ramps retain segmented collision. Wall art and mounted fixtures follow their host. Brackets on individual number markings still choose the digit.

# Stage 5D · Construction, objects and lighting

**Approved.** Committed locally as `e1bd98e` after Stage 5C (`0e16162`).

- [Launch locally](http://127.0.0.1:5173/) and use **B** to build, **I** to inspect lighting, **E** on foot to toggle doors or switches, **F** to look around and **F3** to compare workload. Try turning away from an excavation entrance and back again. Controls, save formats, light selection distances and graphics budgets are unchanged.
- Static building surfaces, operable panels and repeated furnishings share local batches. Opening a slider no longer regenerates the room. Excavation visibility, directional shadow culling, static fixture shadow reuse and lighting shader shortcuts reduce concealed work. Edits and undo still operate on individual pieces.
- [Furnished retreat](screenshots/stage5d/lakeside.jpg) · [Hangar](screenshots/stage5d/hangar.jpg) · [Slider](screenshots/stage5d/slider-open.jpg) · [190 m tunnel](screenshots/stage5d/tunnel.jpg) · [Before and after](PERFORMANCE.md#stage-5d--outposts-and-lighting) · [40 measurements](tests/baselines/stage-5d.csv).
- On the GTX 1660 Ti, Balanced at 1080p averaged 60 FPS on all eight routes on hardware WebGPU and WebGL 2. At 1440p WebGPU the sealed room rose from 36.1 to 60 FPS, dropping from 226 to 14 draws. Seven Lights dropped from 122 to 25 draws. The night coast dropped from 228 to 161. Standard fixtures still fade between 220 and 320 m. Checks used disposable worlds and synthetic builds. No personal saves were opened.
- Passed 171 Node tests, production and Pages builds, and local Pages preview including named saves on both renderers. Chrome checks covered fixture selection, per-instance power, shadow changes behind doors, chair batching and undo, a new shaft and resealing, a lit tunnel, furniture placement and reload, underground parking, hangar controls, underflight, underside excavation and suspended landing.
- **Follow up in 5E.** The glass cabin on the matched 1440p route fell from 56.3 to 52.6 FPS. Investigate frame pacing there and around edits. One slider operation peaked at 18.4 ms of build work at 1080p. Batches may submit extra geometry, transparent surfaces still sort by group and a visible cave exit can require the whole landscape. Keep the open-air and enclosed cases separate.

# Stage 5C · Terrain, vegetation and streaming

**Approved and committed locally as `0e16162`.**

- [Launch locally](http://127.0.0.1:5173/) and try **F** along the western lakeshore. Turn back sharply, climb above the mountains and return to the marsh at night. **H → Tune graphics** adjusts draw distances. **F3** includes an estimate of cached terrain payload. Controls, world recipes and saves are unchanged.
- [Lakeshore](screenshots/stage5c/grove.jpg) · [High crossing](screenshots/stage5c/crossing.jpg) · [Night walk](screenshots/stage5c/marsh.jpg) · [Cockpit](screenshots/stage5c/cockpit.jpg) · [Measurements](PERFORMANCE.md#stage-5c--terrain-and-vegetation) · [CSV](tests/baselines/stage-5c.csv).
- Terrain now prioritizes travel direction, keeps recent levels and reuses stitched grids. Grass reuses packed blades and prepares cells ahead. Aether uses six intermediate crowns, per-tree view selection, separate shadow batches and water coverage checks. Full-tree radii and the 32 m far grid are unchanged.
- At native 1080p on the GTX 1660 Ti, Balanced averaged 60 FPS on all eight WebGPU and WebGL 2 routes. The low daylight reversal's maximum terrain plus plant time fell from 10.9 to 4.0 ms on WebGPU. At 1440p WebGPU the high routes held 60, low reversals averaged 51–52, and the night grove averaged 48. Results use clean Chrome profiles. No personal saves were opened.
- Passed 169 Node tests, both production builds and local Pages preview with named saves. Both renderers passed the streaming route, lantern row and distant-light checks, botany and tree persistence, underflight, underside digging, suspended hangar reload and landing, and F3 copy checks. WebGPU also passed the edited waterline and undo, graphics comparisons, night cockpit and Seven Lights paint undo. [Underside capture](screenshots/stage5c/underside.jpg).
- Limits include some branch and light displacement on the final switch to a flat silhouette, extra night grove geometry, and possible pauses on teleports, density changes or large edits. Directional priority is a soft budget. The far forest stays resident. Memory measurements cover sampled JS heap and estimated cache payload only. Dense construction and lights remain for 5D.

# Stage 5B · Graphics controls and draw distance

**Approved** and committed locally as `a518876` following 5A at `3cb74e3`.

- [Launch locally](http://127.0.0.1:5173/) and try **H → Tune graphics → Long views → Resume**. This keeps Balanced trees and extends the terrain bands to Ultra distances. Try **Ultra at native** for more detailed trees. The meter separates scene size from pixel cost. **F3 → Copy stats** includes graphics choices.
- [Controls](README.md#graphics-and-draw-distance) · [Panel](screenshots/stage5b/graphics.jpg) · [Long views](screenshots/stage5b/long-views.jpg) · [Measurements](PERFORMANCE.md#stage-5b--graphics-controls) · [38-run CSV](tests/baselines/stage-5b.csv).
- Balanced is still the default. Settings persist per browser origin, independent of saves. Switching presets keeps one Custom slot. Each edit or shortcut replaces it. Reset clears the slot and restores Balanced with adaptive scaling for construction and caves.
- Hardware WebGPU on the GTX 1660 Ti, 1440p grove pan, 150 frames each. Long views averaged 60 FPS, Ultra at native 53.9 and stock Ultra 42.5. At 1080p all three reached the 60 Hz ceiling. In the 735-part synthetic Kestrel cave the 1440p average went from 36 FPS at 28 steady lights to 42.1 at 12. This is a stress fixture. The player's own coastal world was not tested.
- Passed 165 Node tests, both production builds, local Pages preview including named saves, and Chrome graphics checks on hardware WebGPU and WebGL 2. Browser checks cover 720p panel scrolling, reflection and shadow targets, stationary contacts, zero density, Custom restoration, reload with 65 saved parts and reset. At a 30 FPS cap the two checks averaged 30.2 and 30.0 FPS with native scale retained. Under high load WebGPU at 1440p reduced a 125% ceiling to 95% and returned to 125% on disabling adaptive.
- At this checkpoint full trees still switched in batches. Other limits included a possible pause on density edits, a resident distant forest buffer and lower visual accuracy with Sky only.

# Stage 5A · Performance investigation and diagnostics

**Approved** and committed locally as `3cb74e3` following camera and roadmap checkpoint `61fd9cf`.

- [Open the local game](http://127.0.0.1:5173/) and press **F3** during play. The new chart shares the overlay with the mixer. **Copy stats** includes recent pacing, render sizes, GPU samples, scene counts and location. See [controls](README.md#frame-diagnostics), [the captured panel](screenshots/stage5a/diagnostics.jpg) and [the measurement report](PERFORMANCE.md).
- The profiler is opt-in. No change to gameplay, graphics defaults, lighting range, simulation frequency, audio mix or save data. The harness builds isolated synthetic outposts and uses a compressed Seven Lights review fixture.
- 161 Node tests, the normal and Pages builds, Chrome exploration on hardware WebGPU and WebGL 2, automatic fallback and focused F3 checks passed. F3 tests use a clipboard stub. The Windows host repeats cover 12 routes at 150 frames each for Balanced native, Adaptive and Ultra on WebGPU plus native WebGL 2. [CSV summaries](tests/baselines/stage-5a.csv) include separate grove controls and 1440p checks.
- Mixer checks passed on both renderers, including isolation, recording and reloading. Keep the two Babylon timer query modules in Vite's dependency list. Late discovery during the first mixer run invalidated in-flight module requests. The startup fix passed the rerun and both production builds.
- On the GTX 1660 Ti the 1080p native WebGPU lamp room averaged 56.6 FPS and fell to 35.7 FPS at 1440p. Adaptive at 1440p averaged 54.9 FPS at a 1945 × 1094 internal resolution. The 1% low remained around 30 FPS. On Ultra at 1080p the lamp room averaged 43.5 FPS. The day grove used 16.50 GPU ms on Ultra and 13.41 ms at the same detail with native scale.
- Early runs shared the GPU with a busy desktop Chrome process and produced extreme stalls. The later repeats in the CSV are the comparison set. The 1080p native WebGPU repeat began at 40% utilization and finished at 1%. All other comparison runs began at 2% and finished at 1%. Refresh limits, short samples and differing background load rule out a general 60 FPS guarantee. Test the player's own coastal layout separately. No personal browser sessions were changed.
- Recheck reflection submissions, terrain, foliage and shadow refreshes in 5C. Revisit input response and the 100 ms cap in 5E.

# Stage 4.9F · Environmental immersion

**Approved.** Built on 4.9E commit `bef4120`. [Launch Aether Rift at dawn](http://127.0.0.1:5173/?world=aether&seed=71403&day=0&hour=6.45&weather=Clear) · [Listening route and controls](README.md#listen-to-aether-rift) · [Implementation](ARCHITECTURE.md#local-wind-air-and-environmental-sound).

## Before Stage 5 · Camera comfort

The [5A–5L plan](ROADMAP.md#5--optimization-and-polish) and camera changes were committed in `61fd9cf`.

- **F** enters free camera with solid contacts and the original speeds. **O** allows temporary pass-through and switches it off in clear air. Leaving free camera or resetting restores the default. The temporary bore study stays unrestricted. Rock contact uses density probes, and objects use simplified shapes. An edit can still enclose the eye. Use **O** to move clear in that case.
- **V** in the Peregrine switches to the gentler cockpit. Motor displacement is reduced from 7 to 1.4 mm at full thrust. Touchdown easing is visual only. Review hover, turns and touchdown for comfort.
- 159 Node tests, normal and Pages builds, and the exploration and Relaxed flight browser routes passed. On hardware WebGPU and WebGL 2, the isolated Chrome Archipelago route measured about 0.63–0.64 mm peak eye movement relative to the cockpit during a short hover. With collision enabled, boosting at the cave floor, roof and both sides kept the camera in air. The WebGPU platform handoff test also passed. Sampled poses cannot establish comfort for every player.

## Bioluminescent paint · local follow-up

The original luminous paint is in `6e02cfc`. Half-percent brush control and cloudy horizon fixes are in `6cd041c`. Seven-pattern paint and the quieter aircraft mix complete this local follow-up.

- [Open Archipelago](http://127.0.0.1:5173/?seed=71403&world=aether-v2&type=archipelago&day=0&hour=12&weather=Clear) and try **9 → Tab**. **Shift+C** switches between five ground finishes and seven glow patterns. **C** cycles the selected group. See the [brush guide](README.md#paint-with-bioluminescence), [palette](screenshots/lumen/menu.jpg) and [test cave](screenshots/lumen/seven.jpg).
- Spore lace, Rift glass and Veil nebula blend with the original four patterns. Tide moss and Star bloom use separate clusters of varied lights. Old strokes retain their weights and positions, though their light distribution changes. Older builds cannot read saves that include the extra pigments.
- 154 automated tests passed along with production and Pages builds. The isolated Chrome paint test covers ceilings, walls, paths, erasure, history, low-strength mixes, local reload and archive export. The sample cave contains 167 glow bricks. Short 1600 × 900 stationary samples in the original chamber averaged 60 FPS on the GTX 1660 Ti with both WebGPU and WebGL 2.
- `npm.cmd run smoke:lumen` exports the test world to `tests/output/lumen-gpu-vault.frontier.json` and `tests/output/lumen-gl-vault.frontier.json`. Use **My Worlds → Import file** and follow the entrance waypoint north.
- The per-world limit is 8,192 glow bricks. Only terrain receives nearby tint. Walls thinner than the one-metre probes may leak some light. Profile larger painted networks and rapid edits in Stage 5.

## Review route

- Turn along the [shore at dawn](screenshots/stage49f/dawn.jpg). Moving inland changes the water and wind mix. Visit [Luminous Marsh](screenshots/stage49f/lantern.jpg) after dark to hear the hollow seed pods. Compare the [mist](screenshots/stage49f/mist.jpg), [night meadow](screenshots/stage49f/meadow.jpg) and [Undergrowth](screenshots/stage49f/roots.jpg).
- Hover within a few metres of [the lake](screenshots/stage49f/spray.jpg), switch to [the cockpit](screenshots/stage49f/pilot.jpg) and listen below the rim. Stand in the rain and step inside a [lodge](screenshots/stage49f/cabin.jpg). Adjust **H → Ambience** independently of the master level and footsteps.
- The same gust field moves leaves, airborne seeds and the aircraft's existing horizontal wind response. Windward lift is an environmental cue. Flight assistance, altitude control, terrain and save formats are unchanged.

## F3 listening pass

Open the [sound mixer](screenshots/stage49f/mixer.jpg) while playing at the lake. Try **S** on Wind, Leaves, Wave wash and Water laps in turn. Shift-click **S** to combine sounds. Muting the last solo leaves silence. Press F3 to move with the mix active. **Clear S/M** restores the other channels. See [mixer controls](README.md#isolate-a-sound-with-f3).

Eight of the 18 channels now use the [shared listening mix](README.md#isolate-a-sound-with-f3). Engine tones start at −12.0 dB and rotor wash at −11.5 dB, both with the mixer low-pass off. Gains and optional low-pass filters persist locally across worlds. Solo, mute and bypass clear on reload. Input meters show activity even when a channel is muted. They disconnect when the panel closes. Cave echoes may briefly carry over after a solo change. **10 s WAV** saves the game output locally as a stereo 32-bit float file without microphone input. **Copy mix** collects settings and location for a follow-up. The abrasive layer was **Leaves**. Its new default is −17.5 dB with a 2.34 kHz low-pass. The master, ambience and footsteps start at 65%, 80% and 64%. Saved edits take precedence without adding a second gain change.

### Footsteps and underground listening

Footfalls now use a short heel resonance, a lighter toe contact and quieter scuff. Walking and sprinting use longer audible strides. Cave rumble swells at lower frequencies and room size controls the blend of two stronger stereo reflections.

Local comparison clips in `tests/output/listen-{before,after}-{walk,cavern}.wav` are scripted 48 kHz Chrome Web Audio renders of the game graph with the same +26 dB preview gain. Raw levels for the isolated walk averaged −57.5 and −57.6 dBFS during seconds 1–3. The isolated cavern bed rose from −65 to −57 dBFS in that interval. A test footfall measured −68.9 and −61.9 dBFS 350–750 ms after contact in a large chamber. Real-time noise, placement and listener equipment vary. The WebGPU underground route verified rain occlusion and the drill tail in an excavated room.

## Earlier sound follow-up

The original capture made the water sound like steady hiss. In a replay of the route, the foam layer was the strongest noise by the lake. Leaf grains dominated in the grove. Wind continued through all three scenes. The revised mix reduces wind and rustle gains, lengthens the leaf grains, filters each noisy path separately and replaces the foam loop with sparse splashes and short water resonances. The same six habitat voices remain. Other sound paths and saved slider settings are unchanged.

Compare the original clip with `tests/output/Aether-Rift-4.9F-Remix.webm` locally. The new capture follows the same camera path with 93% master and 80% ambience. Stereo RMS in the lake section (0.5–6.5 s) went from −37.7 to −48.0 dBFS, with the 2 kHz high-pass measurement falling from −40.7 to −64.2 dBFS. The grove (7.5–13.5 s) was 6.1 dB quieter and the underside (14.5–19.5 s) 3.5 dB quieter overall. These are observations of two real-time passes. Wind timing and random noise vary between sessions.

## Verification

- `npm.cmd run smoke:mixer` checks the copied F3 preset, engine and rotor gains after boarding, and all 18 channel connections on WebGPU and WebGL 2. The master went silent for soloed rain on a clear morning and returned when wind was added. Both renderers saved 10-second stereo WAVs at 48 kHz. A local Pages preview also recorded a soloed wind track and verified that muting a lone solo silences the output on WebGPU.
- `npm.cmd test` passed 149 tests. Four new tests cover edited water and empty columns, seven habitat layers, contact removal, gust advection, slope exposure and rotor falloff.
- `npm.cmd run smoke:immersion` passed WebGPU and WebGL 2. Isolated Chrome profiles exercised walking, stereo reversal, muting and restoring ambience, time and weather, highlands, mineral fields, the rim, open sky, underside, lantern canopy, Economy, roof shelter, takeoff, low hover, cockpit, water spray, V2 Archipelago tunnel and world manager pause/resume.
- Before the sound follow-up, WebGPU master RMS sampled 0.0105 in rain and 0.0027 beneath a lodge roof. The V2 tunnel attenuated the outdoor bus to 0.053 and it recovered to 1 outside. The cockpit filter settled at 850 Hz. Muting ambience in a quiet spot measured zero to four decimal places. These checks measure the audio graph. Headphone balance still needs a listening pass.
- Both production builds and `smoke:pages` passed. The Pages preview checked 19 WebGPU and 15 WebGL 2 paths, a named save and the map worker. No personal saves used.
- Distant lanterns passed the stationary and moving 105–300 m checks on both renderers. WebGPU also passed the Kestrel weather, flight and excavation routes, including a landing, exit, reboarding, a lit room, rain attenuation and the drill reverb tail.
- Local review media in ignored `tests/output/Aether-Rift-4.9F.webm` records a guided free-camera tour from the game canvas and mixer with the master set to 93%. Chrome replay verified 20 seconds at 1440 × 810, approximately 30 FPS and signal on both channels.

## Observations and limits

Windows, Core i7-11700F, GeForce GTX 1660 Ti, headless Chrome 159.0.8154.113. Hardware WebGPU reported Turing. WebGL 2 reported NVIDIA ANGLE Direct3D 11. Native 1600 × 900, Balanced. The harness recorded 120 animation-frame intervals after settling at each location, separately from video capture.

| View | WebGPU FPS | p95 frame | WebGL 2 FPS | p95 frame |
| --- | ---: | ---: | ---: | ---: |
| Violet Highlands | 60 | 17.6 ms | 60 | 17.5 ms |
| The Undergrowth | 60 | 17.2 ms | 60 | 17.1 ms |
| Luminous Marsh, lanterns | 60 | 17.8 ms | 60 | 17.6 ms |
| Cockpit hover | 60 | 17.2 ms | 60 | 17.3 ms |

These are short, refresh-limited samples after loading. The initial Kestrel diagnostics included a 677 ms average frame during startup. They establish neither sustained flight performance nor Ultra headroom. Draw distances and preset resolutions were held constant. **Stage 5 priority** is to profile the reported Ultra slowdown, dense coastal builds and underground lights separately.

- Six reusable habitat voices replace the single altitude-only shore loop. Stereo positioning uses local samples and the view matrix. A roof within 12 m acts as acoustic cover even above an open porch. Small pools can fall between 6 m probes. No per-wall sound propagation.
- One depth-tested batch adds airborne particles and soft mist. The projected haze and wash area estimate is capped at 28% of the frame or 14% on Economy. Strips can intersect steep terrain. Inside rooms the outdoor field fades as a whole, including beyond windows. Tunnel dust and drips use the existing cave system.

<details>
<summary>Stage 4.9E · World management</summary>

## Stage 4.9E · World management

**Ready for review.** Local work on approved 4.9D commit `24ca173`. [Launch](http://127.0.0.1:5173/) · [World manager guide](README.md#manage-your-worlds) · [Try the test terrain](http://127.0.0.1:5173/?world=aether-v2&type=fractured&seed=Dawn&tune=100,50,40,50,60&weather=Clear&hour=15.75&day=0). No push or deployment. Stage 4.9F awaits authorization.

## Review route

- Choose **My Worlds** at launch or **H → My Worlds** during play. The [library](screenshots/stage49e/session.jpg) shows the selected terrain, seed, last visit and estimated outpost count. **Continue** opens the last played world at the usual launch site. Returning to the active world without a reload preserves your live position.
- Try [New world](screenshots/stage49e/create.jpg) with Fractured, seed `Dawn`, fragmentation 100, ruggedness 50, vegetation 40, biome diversity 50 and water coverage 60. Compare the survey with [the rendered terrain](screenshots/stage49e/flight.jpg). **Use terrain** starts a new creation form with the chosen V2 settings. **Save as…** carries over the selected world's changes, including from an old seed link.
- **Back up** preserves a local snapshot. [Restore](screenshots/stage49e/backups.jpg) and [file import](screenshots/stage49e/import.jpg) always produce independent copies. Use a downloaded `.frontier.json` file for protection against browser data loss. **Copy link** shares terrain only. Existing direct saves remain in their original databases.

## Verification

- `npm.cmd test` passed all 145 standard tests. With `$env:SURVEY_TUNING="1"`, all 283 tests passed including four slider extremes on five seeds across seven world types. The sweep checks aprons, landing and discovery sites, habitat targets, tree variety, cave clearance, water containment, terrain boundaries and excavation overlays. A separate before/after comparison matched all five sampled array checksums on seed `71403` across all seven types with neutral controls.
- `npm.cmd run smoke:worlds` exercises clean Chrome profiles, two distinct loopback origins and a `/Frontier_Skies/` base path. It places a foundation with the build controls and uses the production save functions for height, paint, rock, cargo, waypoint and rest time. Restored copies survive reload and edits stay separate. The test exercises Continue, shared terrain, invalid JSON, a simulated IndexedDB quota exception after partial staging, rollback and retry, name conflicts and guarded deletion. The WebGPU route additionally indexed a pre-manager Kestrel journal, made a named copy, renamed it, reopened the waypoint and recovered from a missing slot URL.
- Both `npm.cmd run build` and `npm.cmd run build:pages` succeeded. `npm.cmd run smoke:pages` checked the local production preview on both backends, including the catalogue, free camera, reset, preview worker and named world startup. It checked 19 WebGPU paths and 15 WebGL 2 paths. The existing port 5173 server responded with the new controls.

## Measurements and limits

Windows, Chrome 159.0.8154.113 headless, GeForce GTX 1660 Ti. WebGPU reported NVIDIA Turing. WebGL 2 used ANGLE D3D11. The final smoke route used Balanced at native 1600 × 900, moving 36 m over the Fractured test world at 890 m altitude. Preview time includes the input debounce.

| Renderer | Mean FPS | p95 frame | Draw calls | Approximate triangles | Map ready |
| --- | ---: | ---: | ---: | ---: | ---: |
| WebGPU | 60 | 18.3 ms | 427 | 1.215 M | 1.32 s |
| WebGL 2 | 60 | 17.7 ms | 428 | 1.216 M | 1.82 s |

The map runs in a worker on the CPU. Its time is a single observation per run and can vary with system load. The extended terrain sweep ran alongside part of the browser pass.

These are short 120-frame samples on a shared GPU. They do not establish sustained performance or behaviour around dense builds. Personal saves were left alone. Storage exhaustion was simulated. File transfer used two local origins on the same PC.

- The map represents the pristine region. Outposts group adjacent occupied 32 m cells. Empty or unplayed legacy records can lack a last-played timestamp. Pilot pose, in-flight state, history and shared field-kit data are outside the portable save.
- Portable files have a 64 MiB limit plus per-layer validation bounds. Avoid simultaneous edits to one world across tabs. Browser backups share the origin's storage quota and lifetime.
- Before changing generation or save formats, keep the existing recipes and add explicit compatibility paths. Repeat `smoke:worlds` and the local Pages preview before release.

</details>

<details>
<summary>Stage 4.9D · Procedural generation overhaul</summary>

## Stage 4.9D · Procedural generation overhaul

**Ready for review** on the local 4.9C commit `2bacdcc`. [Fly Archipelago at 09:42](http://127.0.0.1:5173/?world=aether-v2&type=archipelago&seed=71403&hour=9.7&day=0&weather=Clear) · [Try Caldera](http://127.0.0.1:5173/?world=aether-v2&type=caldera&seed=71403) · [Generator guide](README.md#generate-an-aether-rift-world). V2 is opt-in. Existing Aether and Kestrel URLs retain their original worlds. No deployment or work on 4.9E.

## Review route

- Press **U**. Compare Archipelago on [71403](screenshots/stage49d/atlas.jpg) and [Ghost Δ](screenshots/stage49d/other.jpg). **H → World → Aether Rift · V2** opens the [picker](screenshots/stage49d/settings.jpg). The type, seed and generator version identify each local world. Copy link shares the starting landscape only.
- Follow the survey pins for **Landing A/B**, [Wind Arch](screenshots/stage49d/arch.jpg) and **Hollow Vault**. Enter the cave from the south. Both tunnels are editable rock. Try a backfill, reload and excavate it again. **Mineral** adds [two crystal gardens](screenshots/stage49d/garden.jpg).
- Visit **Second Elder** on Archipelago. In free camera, aim **B → Platform** in Join mode at a broad section of trunk. Look for **Elder bough · Ready** and place an [observation deck](screenshots/stage49d/platform.jpg). It can be extended and removed like any other deck. The three to five Elders per world share one persistent instanced batch. Ordinary trees still switch detail at 71, 99 or 134 m depending on quality.
- The apron, path south to the underside, hangar shelf and Prism Reach stay in familiar positions. Coastlines, spines, lakes, faults, smaller reefs, climate, dominant trees and discovery sites vary. Compare [Caldera](screenshots/stage49d/caldera.jpg) and [Verdant](screenshots/stage49d/verdant.jpg).

## Verification

- All 208 tests passed with `SURVEY_SEEDS` set for `npm.cmd test`. This covered 77 V2 worlds from 11 inputs × seven types. Inputs were `71403`, `Nova`, `1`, `Dawn`, `Rimward`, `0`, `-314`, `Wyvern`, `1337`, `Eclipse` and `🌒`. Checks include distinct sampled height signatures, exact regeneration of a repeated recipe, both skins across a mixed detail edge, lake containment, takeoff clearance, landing flats, six facilities, habitat waypoints, tree diversity, tunnel clearance and mine overlays.
- `npm.cmd run build`, `npm.cmd run build:pages` and `npm.cmd run smoke:pages` passed. The Pages test served the build locally at `/Frontier_Skies/` and checked the original island, catalogue, free camera and reset on both renderers.
- `npm.cmd run smoke:generation` uses clean Chrome profiles. It checks the V2 form, mocked clipboard link, atlas pin, Elder platform, foundation and backfilled cave reload, seed isolation and return to Kestrel. It uses real controls for takeoff through the south gap. The aircraft is repositioned for the final approach to Landing B, then lands and disembarks using ordinary controls. All seven types were captured on WebGPU. The core Archipelago route also ran on WebGL 2. No personal browser saves were used.

## Performance and remaining checks

Headless Chrome 159.0.8154.113 on Windows, GeForce GTX 1660 Ti, native 1600 × 900, Balanced. WebGPU reported NVIDIA Turing and WebGL 2 used ANGLE D3D11. Each sample measures 120 browser frame intervals on Archipelago seed 71403. The overflight moves the free camera 36 m at 889 m elevation.

| Camera | WebGPU FPS / p95 | WebGL 2 FPS / p95 |
| --- | --- | --- |
| Outbound | 60 / 17.9 ms | 60 / 17.3 ms |
| Return | 60 / 17.7 ms | 60 / 17.3 ms |
| Second Elder | 60 / 17.8 ms | 60 / 17.2 ms |

The final outbound views reported approximately 470 draws and 1.24 M triangles. The Elder view reported 55 draws and 271 k triangles on WebGPU and 104 draws and 528 k on WebGL 2. The displayed workload can include a reflection pass.

The GPU was shared with other applications. One earlier WebGPU pass fell to 7.3 FPS with a 489 ms p95. Separate repeats measured 60.4 and 59.9 FPS. The outlier remains unexplained. These short runs do not establish sustained 60 FPS or performance around dense player builds. Leave the ordinary forest detail radius review for Stage 5.

Elder contact is approximated by segmented boxes. Some joins can have small gaps along curved bark. Cave mouths can show the half-metre sampling grid. There is one arch and one south-facing cave per V2 world. Save IDs use the full normalized string, while procedural choices use 32-bit streams. The sweep covers a sample of possible seeds. Review V2 before changing its generation order or moving saved builds. **4.9E · World management** awaits approval.

</details>

<details>
<summary>Stage 4.9C · Biomes and bioluminescence</summary>

## Stage 4.9C · Biomes and bioluminescence

**Ready for review.** The approved geology baseline is `01a5d78`. [Play at night](http://127.0.0.1:5173/?world=aether&seed=71403&day=0&hour=22&weather=Clear) · [Tour and controls](README.md#tour-the-seven-habitats) · [Field atlas](screenshots/stage49c/atlas.jpg). This checkpoint is local. No push, deployment or work on 4.9D.

## Lantern Tree flicker follow-up

The distant canopy shader now uses a flat per-instance species ID. Fractional IDs on swaying triangles caused the lantern test to switch off on individual pixels. The shader also preserves fractional amber pod coverage from filtered texture samples. Wind, near-tree pulses, draw distances and save data are unchanged.

Run `npm.cmd run smoke:habitats -- lanterns` for the isolated night regression. It checks seven trees at 105–300 m in wind, first stationary and then with lateral camera movement. On the GTX 1660 Ti the coefficient of variation of summed amber intensity at 150 m fell from 35.47% to 0.08% in the stationary WebGPU test. Both renderers passed with at most 1.66% stationary and 4.22% moving across the seven distances. The test uses a fresh profile and controlled trees.

## What to look for

- **U → Habitats** sets a course. The HUD names the region. All seven areas use the same underlying terrain and lake as 4.9B. Keep an eye on clearance as some forest crowns have grown.
- At **Violet Highlands**, fly 10–20 m above the pin and face northeast to see [braided Ironwoods and the peaks](screenshots/stage49c/highlands.jpg). Compare the [Ember Fields](screenshots/stage49c/ember.jpg), [translucent Glasslands sedges](screenshots/stage49c/sedge.jpg) and [Bleached Peaks](screenshots/stage49c/peaks.jpg).
- Use **N** to watch the [Viridian blooms](screenshots/stage49c/flowers.jpg) open above the [lake](screenshots/stage49c/meadow.jpg). At the [Luminous Marsh](screenshots/stage49c/wetlands.jpg), try the shallows, nearby grass and lantern canopy. Look down with **B** while flying low over water to see the [wake](screenshots/stage49c/wash.jpg).
- Approach [The Undergrowth](screenshots/stage49c/roots.jpg) from below the southern rim. Hanging groves have no blocking collision and are excluded near the hangar shelf and launch descent. Clear them with the Shrubs filter. Undo, redo and saves track removal. The material glow, airborne spores and brief trails add no work lights or persistent world data.

## Verification

- Windows, Node 24.14, headless Chrome 159.0.8154.113, NVIDIA GTX 1660 Ti. All 129 tests passed. A separate sweep of 17 seeds checked the seven waypoints against the sampled habitats.
- `smoke:habitats` passed on WebGPU and WebGL 2. It checks all seven atlas buttons, region labels, sedge targeting, hanging-grove removal, undo, redo and reload, halo switching, walking, free camera, reset, boarding and low-flight trail samples. Positions were staged for repeatable views. Captures were inspected separately.
- The standard and Pages builds passed. Local `smoke:pages` verified the catalogue, free camera, reset and subpath resource loading on both backends. `smoke:island` passed on both, covering underside flight, mining and building, a saved suspended hangar, landing and Kestrel isolation.
- `smoke:botany`, `smoke:ecology` and `smoke:geology` passed on both renderers. Tree targeting, felling and restoration still work with six species. The earlier shelf, mineral face and cliff performance routes measured 59.9–60 FPS this time. Personal browser sessions and saves were left alone.

## Performance

Balanced at native 1600 × 900, 120 animation-frame intervals per view, automatic resolution disabled. WebGPU reported NVIDIA Turing and WebGL 2 used ANGLE D3D11. These are short browser timings with a 60 Hz ceiling. They cannot measure uncapped GPU cost, sustained performance or a heavily developed personal save.

| View | WebGPU FPS / p95 | WebGL 2 FPS / p95 |
| --- | ---: | ---: |
| Undergrowth at night | 60 / 17.1 ms | 60 / 17.0 ms |
| Marsh canopy at noon | 60 / 17.9 ms | 60 / 17.5 ms |
| Same canopy at night | 60 / 17.9 ms | 60 / 17.5 ms |
| Moving through Viridian at night | 60 / 17.5 ms | 60 / 17.3 ms |

Frame times in the moving view peaked at 28.4 ms on WebGPU and 25.7 ms on WebGL 2. Check streaming spikes again at higher resolution and near large illuminated builds. Economy omits the four halo passes while retaining material glow.

## Limits and next review

The habitat map follows the original topography, so sculpting a hill changes plant support and local material exposure but does not move an entire habitat. The atlas samples dominant habitat weights. Survey points can be on uneven ground. Glows do not cast physical light onto other objects. Transparent sedges share one batch, so overlapping leaves approximate the order of transmission. Branches and decorative roots can pass through builds. Check an existing outpost for canopy overlap before the next stage.

The next proposed checkpoint is **4.9D · Procedural generation overhaul**, pending approval. Keep larger landmark organisms and new world layouts behind that checkpoint.

</details>

<details>
<summary>Stage 4.9B · Alien geology</summary>

## Stage 4.9B · Alien geology

**Ready for review.** Stage 4.9A is preserved at `c447e87`. No push, deployment or work on 4.9C. [Launch locally](http://127.0.0.1:5173/) and use **U → Prism Reach**. The [flight guide](README.md#fly-to-prism-reach) covers the 637 m route. Clear the highest fragments before turning southwest.

## What to look for

- The default seed adds 169 detached bodies, including stepped landing terraces and a belt of smaller fragments. They have top and bottom surfaces with open sky between them. Prism Reach is at X −1120, Z −1792 with a level centre at 156 m. Try a foundation near X −1132, a cut near X −1104 and a landing in the middle.
- Mineral layers carry through from cliffs to freshly excavated walls and lower faces. The chart distinguishes the new shelves. Crystal fans and basalt columns have separate collision and removal targets. **0** breaks a cluster, **8** excavates the host rock and **Ctrl + Z** undoes the last edit in the active tool.
- [Launch](screenshots/stage49b/start.jpg) · [Field atlas](screenshots/stage49b/atlas.jpg) · [Belt](screenshots/stage49b/belt.jpg) · [Sunrise](screenshots/stage49b/dawn.jpg) · [Noon](screenshots/stage49b/noon.jpg) · [Night](screenshots/stage49b/night.jpg) · [Cliffs](screenshots/stage49b/peak.jpg) · [Below the rim](screenshots/stage49b/rim.jpg) · [Excavation](screenshots/stage49b/cut.jpg) · [Crystal fans](screenshots/stage49b/quartz.jpg) · [Terrace](screenshots/stage49b/shelf.jpg) · [Final approach](screenshots/stage49b/approach.jpg)

## Verification

- Windows, Node 24.14, headless Chrome 159.0.8154.113 on an NVIDIA GTX 1660 Ti. 124 tests passed. Both builds and the local GitHub Pages subpath check passed.
- `smoke:geology` on WebGPU and WebGL 2 checked the atlas, crystal recognition, rock contacts, clearing, undo/redo, a foundation, an excavation crossing a patch boundary and persistence across reload. The floor near X −1104 dropped from 156 to 153.01 m. The test flew the Peregrine from the starting apron with normal controls, fixed ticks accelerated between captures and Havok enabled. It came within 0.45 m of the waypoint, landed, disembarked at 157.73 m eye height and reboarded on both renderers.
- `smoke:botany` and `smoke:island` passed on both renderers during development, covering the existing forest, open southbound launch, underside mining, suspended bay construction, landing and Kestrel save isolation. These checks use fresh profiles. A separate sweep over ten seeds found 151–183 new fragments per seed and no unsupported outcrop centres after adding a thickness check. The sweep used the island rim generator on a flat test interior.
- Visual review covered the apron, surface, underside, cut, crystal faces and multiple hours of day. No new external assets or runtime hotlinks.

## Performance

The final 1600 × 900 run used a GTX 1660 Ti with Chrome WebGPU (NVIDIA Turing) and WebGL 2 (ANGLE D3D11). Each sample covers 120 browser frames on Balanced. The results vary substantially. During this run Windows showed the GPU at 100% and, in one sample, another Chrome process started hours earlier accounted for 80% utilization while the test browser accounted for 16%. I left it running. Overall GPU utilization still read 91% after the test browsers closed. The measurements below include that contention. They cannot establish standalone performance or a sustained 60 FPS.

| View | WebGPU FPS / p95 frame time | WebGL 2 FPS / p95 frame time |
| --- | ---: | ---: |
| Moving across the belt | 54.1 / 32.4 ms | 54.9 / 31.4 ms |
| Beside the crystal fan | 12.9 / 178.0 ms | 60.0 / 18.1 ms |
| Moving along cliffs | 10.6 / 123.5 ms | 27.9 / 63.8 ms |

Before the distant mesh optimization the same three WebGPU samples averaged 60 FPS with p95 frame times of 17.5–18.4 ms. WebGL 2 ranged from 36.7 to 60 FPS. The belt counters dropped from about 545k to 313k triangles in exchange for four additional draws. A separate final WebGPU forest traverse averaged 59.3 FPS on the outbound pass, 60.0 returning and 48.1 on a repeat. Recheck both renderers with an idle GPU before comparing them. For profiling, inspect moving views, full-detail shelf tile costs and contact refreshes at cell boundaries.

## Limits

The belt uses static, separated shells. It cannot stack two bodies at one X/Z coordinate. Existing solid terrain and forest roots are preserved. A pre-existing player-built bridge reaching far out into previously empty sky could intersect a new fragment. I did not test the personal browser save. Large outcrops use approximate contact envelopes. Clear a whole cluster to free its site. Smooth or excavate the terrain separately. Travel corridors vary across seeds. Keep a little room between the rotors and pointed formations.

Review shelf approaches, exposure of pale crust in midday light, night contrast and cliff pacing. The next checkpoint is **4.9C · Biomes and bioluminescence**, pending authorization.

</details>

<details>
<summary>Stage 4.9A · Alien ecology</summary>

## Stage 4.9A · Alien ecology

**Ready for review.** [Aether Rift](http://127.0.0.1:5173/) now opens by default. The floating island baseline is `7bfb38e`. Use **H → World → Kestrel Basin** or the [legacy link](http://127.0.0.1:5173/?world=kestrel) with the original seed and browser origin to reach existing basin saves. No migration, push or deployment.

## Try it

The [field guide](README.md#explore-the-alien-forests) has directions from the aircraft. Use **F** and **F3** to visit the coordinates. At X −236, Y 78, Z −628 turn from the lake to the northwest. Use **0** to identify and fell a tree and **Ctrl + Z** to undo.

[Launch](screenshots/stage49a/start.jpg) · [Meadow](screenshots/stage49a/meadow.jpg) · [Crown Spires](screenshots/stage49a/wild.jpg) · [Veil Trees](screenshots/stage49a/veil.jpg) · [Helix Pine](screenshots/stage49a/helix.jpg) · [Lantern grove](screenshots/stage49a/lantern.jpg) · [Shore](screenshots/stage49a/lagoon.jpg) · [Canopy](screenshots/stage49a/canopy.jpg) · [Lake](screenshots/stage49a/overlook.jpg)

## Verification

- Windows, Node 24.14.0, Chrome 159.0.8154.113, GTX 1660 Ti. All 118 Node tests passed. Production and Pages builds passed with type checking. Local Pages subpath checks verified resources, catalogue, free camera and reset on WebGPU and WebGL 2.
- `smoke:botany` and `smoke:ecology` passed in fresh profiles on both renderers. Verified placement grades, streaming and quality changes, reprojection, selection and contact changes after sculpting and undo. In Aether the test targeted a named Crown Spire, felled it, checked contacts, undid, redid and verified its removal after reload.
- `smoke:island` passed on both renderers. It exercises takeoff, underflight, excavation, suspended hangar construction, reload, an instrumented landing approach, disembarkation and switching back to a separate Kestrel save. A separate visit to the running root URL confirmed default Aether and XV-7 boarding.
- Inspected the WebGPU and WebGL views. A one-off WebGPU check held the animation clock fixed and varied the shader inputs at the same rosette. [Still air](screenshots/stage49a/rosette.jpg), [crosswind](screenshots/stage49a/wind.jpg) and [rotor wash](screenshots/stage49a/wash.jpg) show displacement and recovery when inputs return to zero. This isolates the response from piloting.

### Forest frame pacing

Headless Chrome on Windows at 1600 × 900, default settings, seed 71403, clear 15:45. Each cell shows average FPS and 95th percentile frame time over 120 requestAnimationFrame intervals. Chrome reported NVIDIA Turing with fallback disabled for WebGPU and ANGLE D3D11 on the GTX 1660 Ti for WebGL 2.

| View | WebGPU | WebGL 2 |
| --- | ---: | ---: |
| Helix Pine | 60.0 / 18.3 ms | 60.0 / 18.3 ms |
| Lantern grove | 60.0 / 17.5 ms | 60.0 / 17.8 ms |
| Forest traverse, 192 m | 59.8 / 22.3 ms | 59.8 / 22.8 ms |
| Lakeside overlook | 60.0 / 18.0 ms | 60.0 / 17.9 ms |

These short runs approach the browser's 60 Hz cadence. The moving view had frames as long as 25.6 ms on WebGPU. Dense player-built outposts and the existing personal save were outside this benchmark.

## Limits and next review

- The island retains its original terrain, placement and seed scheme. Habitat rules approximate exposure and moisture. Changing seeds still preserves the broad layout. The distant canopy blends two projections and can change silhouette when detailed geometry takes over. Collision uses trunk proxies, so branches and leaves can overlap buildings.
- Lantern pods reflect daylight. Night emission and full habitats are planned for 4.9C. Review the forests from flight altitude, shoreline color and clearance around existing builds before authorizing [4.9B, alien geology](ROADMAP.md#49b--alien-geology). Stage 5 and wildlife remain on hold.

</details>

<details>
<summary>Floating island checkpoint</summary>

## Aether Rift checkpoint · Floating island

Stage 4.8 is preserved in local commit `428d257`. Aether Rift is an optional world in the same build. Kestrel Basin stays the default and keeps its original save keys. Stage 5 and the deferred wildlife pass remain on hold. No push or deployment.

## Try the island

Open [Aether Rift](http://127.0.0.1:5173/?world=aether) or select it under **H → World**. The [field guide](README.md#fly-beneath-aether-rift) covers the flight path, downward limits and building from below. Use **U → Hangar shelf** to mark the underside near X −236, Z −1350. Aim up from Y −244 in free camera. Try **8** for a rock cut or **B → Tab → Peregrine hangar** in Join mode. The shelf is a location, so your first visit starts with bare rock.

[Launch](screenshots/stage49/start.jpg) · [Flight beneath the island](screenshots/stage49/flight.jpg) · [Night sky](screenshots/stage49/night.jpg) · [Suspended bay](screenshots/stage49/hangar.jpg) · [Landing approach](screenshots/stage49/arrival.jpg) · [On deck](screenshots/stage49/parked.jpg)

## Verification

- Node 24 on Windows. All 115 tests pass, including repeated world generation, matching tile edges at all four LODs, fall recovery, an open shaft through a thin slab, save/load of negative layers and resolution hysteresis. Both production builds and the local Pages preview pass.
- Chrome 159 with a GeForce GTX 1660 Ti. The WebGPU and WebGL 2 island checks board and launch using keys, accelerate real fixed simulation ticks down the south channel and back beneath the rim, then sample a hover. Both measured 60 FPS with 16.8 ms p95 over 120 frames at 1600 × 900. These are brief refresh-limited samples.
- The browser check uses free-camera poses for the atlas, upward excavation and construction. It loads the resulting local save, stages the aircraft 26 m from the bay, flies in using precision controls, lands, exits and reboards. Switching to Kestrel via settings confirms an independent construction and excavation save. The test uses fresh browser profiles.
- Facilities checks pass on both backends, including daytime and nighttime mirror probes, interaction, storage and reload. The separate WebGPU lighting check passed after adding the Babylon frustum module to the Vite startup dependencies. All 16 lights stayed active on a turn. Mean brightness behind a closed door matched the dark reference at 10.8 and rose to 70.3 with the door open.

## Dense outposts

Run `npm.cmd run bench:dense -- native` and `npm.cmd run bench:dense` separately. The fixture places ten furnished buildings and 65 additional lamps near the lake, then adds 35 lamps in an enclosed excavation. There are 700 pieces and 105 powered fixtures at the lake, 735 pieces and 140 powered fixtures in total. The synthetic load deliberately bypasses placement constraints. These results do not measure the player's personal save. Each row uses 150 browser frame intervals at 2560 × 1440 in WebGPU Balanced.

| View | Fixed native FPS | Adaptive FPS | Adaptive buffer | Adaptive p95 |
| --- | ---: | ---: | --- | ---: |
| Inside retreat, panning | 56.2 | 56.2 | 2560 × 1440 | 33.3 ms |
| Cave, first pan | 36.6 | 56.2 | 1945 × 1094 | 33.3 ms |
| Cave, second pan | 38.1 | 58.4 | 1945 × 1094 | 16.8 ms |

Earlier in development the stationary interior measured 39 FPS, and the unoptimized cave measured about 29 FPS. One intermediate run also showed severe multi-frame stalls that did not consistently reproduce. Renderer scheduling, scene content, GPU load and display refresh can all affect these short samples. The measurements exclude input latency.

## Limits and next review

- The island has a finite flight perimeter and a lower flight stop at −806 m. The cloud deck is visual. The upper terrain still uses familiar plants and facilities. The ringed planet and emissive fissures are procedural visuals. There is no simulation of planetary orbits, flowing water or mineral extraction.
- The deck remains horizontal under normal gravity. Hanging bays need a broad roof with four anchors and a clear approach. Terrain edits still protect the full horizontal footprint of an outpost. Backfill restores the original shell. Partial cuts, through shafts and steep cliff seams warrant additional user testing.
- The adaptive option lowers internal resolution during sustained load. Try the same crowded save on its original browser origin with **F3**, switching **H → Balanced resolution** between Native and Adaptive. The next targeted investigation is frame pacing on that exact layout, particularly while walking between lit structures and entering or leaving caves. Continue to hold Stage 5 for approval.

</details>

<details>
<summary>Stage 4.8 · Interactive facilities</summary>

Stage 4.6F was already committed as `9b56084`. Stage 4.8 is a separate local checkpoint awaiting review. No push or live deployment was performed in this pass. See [deployment and verification](README.md#github-pages). Wildlife is [deferred](ROADMAP.md#47--wildlife-and-environmental-detail--deferred) until the theme is chosen. The mountains and world bounds remain unchanged. Stage 5 has not started.

## Try the changes

- Open [Kestrel Basin](http://127.0.0.1:5173/?seed=71403). Try **B → Tab → Assembly → Furnished retreat** on a cleared site. Exit build mode, aim at the sofa and press **E** for a [seated view](screenshots/stage48/seated.jpg). Stand with **Space**. Use a bed to [rest](screenshots/stage48/rest.jpg), a wardrobe to store cargo, or a shutter window with **[** and **]** to adjust the blinds.
- Try a [weather station](screenshots/stage48/weather.jpg), a map or a [workstation](screenshots/stage48/terminal.jpg). **K** from the aircraft operates the nearest hangar gate within 160 m. See [controls and storage](README.md#use-an-outpost).
- Compare the [shore](screenshots/stage48/shore.jpg) and [night](screenshots/stage48/night.jpg) near X 181, Z 790. Four conifer profiles break up the [forest](screenshots/stage48/forest.jpg). Seed 71403 drops from 79,184 to 57,191 trees before landmark exclusions, about 28% fewer. The existing terrain, build coordinates and retained tree IDs are stable.
- **H → Footsteps** originally defaulted to 35%. The 4.9F listening pass raises this to 64% with a separate −10 dB footfall trim. Pitch, gain, scuff and decay vary, with timbre influenced by deck support, lake level and shelter. The sound test checks gain variation, muting and reload. Judge the perceived balance on your own speakers.

## Verification

- `npm.cmd test` passed 111 tests, including legacy sample recovery, moving and removing containers, rest, blinds and gate safety for pedestrians and approaching aircraft.
- `npm.cmd run smoke:facilities` passed in isolated Chrome profiles on WebGPU and WebGL 2. It sets up a test platform and positions the camera, then drives regular controls. Both renderers passed seating, standing, forecast, terminal, atlas, waypoint, transfer, rest, pilot handoff and remote gates. Reload restored the wake hour, cargo, a half-open shutter, gate state and footstep preference.
- At 15:00 and 22:00 on both renderers a fully submerged test boulder produced zero changed channels above tolerance in the lake reflection target. Raising the same boulder above the surface changed over 34,000 channels in each case. This checks the detached dark silhouettes seen in the reference. Shallow tint samples the 4 m base grid and may differ from fine edits. The lake has no flow or tidal simulation.
- WebGPU regressions passed for an excavated hangar flight, landing, exit, door use and reload (`smoke:infrastructure -- gpu`), plus seating, bed controls, support checks and reload in an 86-part furnished retreat (`smoke:furniture -- gpu retreat`).
- Both builds passed. The local Pages preview checked 18 WebGPU and 14 WebGL 2 asset paths plus the catalogue, free camera and reset. The root build is in `dist/`.

## Short performance sample

Production preview, Windows, headless Chrome 159, GeForce GTX 1660 Ti (WebGPU reports Turing, WebGL 2 reports the model), 1600 × 900, Balanced. Seed 71403, clear sky and stopped clock. After entering free camera and settling for 1.4 s, measure 240 animation frame intervals at the overlook, then 240 holding **Shift + E**. Each renderer ran alone.

| Renderer | Overlook at 78 m | Climb to about 770 m |
| --- | --- | --- |
| WebGPU | 49.8 FPS, 33.4 ms p95 | 58.8 FPS, 16.9 ms p95 |
| WebGL 2 | 60.0 FPS, 16.8 ms p95 | 60.0 FPS, 16.8 ms p95 |

These are short browser frame intervals. Sustained 60 FPS across the region remains unverified. The separate facility samples were 51.1 FPS WebGPU and 60.0 FPS WebGL 2. The furnished retreat measured 48.6 FPS WebGPU. Those runs overlapped other checks and should be repeated in isolation before drawing performance conclusions.

## Limits and review

Seating is a temporary camera pose. Rest skips climate time while physics stays parked. Only the last explicit wake hour is retained across sessions. The atlas and panels pause the simulation. [Storage](screenshots/stage48/storage.jpg) accepts collected samples and named case labels. It does not consume building supplies. Gate clearance assumes constant aircraft velocity during travel. Before the next stage, review the shore near any custom terrain edits, the cabin interactions and the new step mix.

</details>

<details>
<summary>Approved checkpoint · 4.6F creative tools and blueprints</summary>

The original 4.6C baseline is tagged [stage-4.6c](https://github.com/OliviaLaBorde/Frontier_Skies/tree/stage-4.6c). Infrastructure and lighting are in `b3b7edc`.

## Try the creative tools

Open [Kestrel Basin](http://127.0.0.1:5173/?seed=71403&hour=17.8&day=0&weather=Clear). Press **B → Tab** for the [field kit](screenshots/stage46f/kit.jpg). Try the tabletop filter, star a mug and hover it while pressing **9**. **Y** samples a placed part and its finishes. **P** paints the target or selection. Pin with **Z**, nudge with arrows and turn loose objects with brackets. Hold **Shift** for 1 cm or 1° steps.

Use **Shift + V** on a building for [connected selection](screenshots/stage46f/selection.jpg). **M** moves, **Ctrl + D** copies and **Ctrl + S** saves a named blueprint. Pick a card from [Blueprints](screenshots/stage46f/library.jpg), rotate the [preview](screenshots/stage46f/ghost.jpg) with **R**, adjust height and press **Enter**. Check the [controls](README.md#copy-a-furnished-outpost) and [architecture](ARCHITECTURE.md#creative-editing).

## Verification

- Run `npm.cmd test` for 105 tests, including independent circuits, rotation, connected selection, support changes, rotated worktops, undo and shelter invalidation.
- `npm.cmd run smoke:creative` uses isolated headless Chrome profiles and an instrumented Vite server. The test positions the camera and operates the normal controls. The [test sites](screenshots/stage46f/sites.jpg) are at X 180 and 208, with the observatories at Z 791 and pads at Z 773. Each observatory contains 43 pieces. Each pad includes four inset lights. These builds stay in the test profiles.
- WebGPU and WebGL 2 passed two-site placement, quarter-turn copies, one-step undo/redo, reload of 96 pieces, favourites, slot assignment, 16° mug rotation, 1 cm nudge, sampling, repainting, duplicate, blocked and successful moves, group undo and confirmed blueprint deletion. Both also reloaded the fine rotation and opened the retained library in seed 1618 with an empty construction save. The WebGPU lighting regression passed after synchronizing the camera setup with rendered frames.
- Both production builds passed. The local Pages smoke test checked 18 WebGPU and 14 WebGL 2 paths, catalogue, free camera and reset. The root build is in `dist/`.
- Headless Chrome 159 on Windows with a GeForce GTX 1660 Ti at 1600 × 900, Balanced. Both hardware renderers averaged approximately 60 FPS with 16.8 ms p95 frame intervals in a stationary 120-frame sample overlooking the reloaded sites. This short display-paced sample excludes loading and construction edits. Large selections and long sessions remain unprofiled.

## Limits and next review

- Free turns are available for loose furniture, decor and compatible lights. Structural pieces and wall mounts keep their socket orientation. Conservative collision boxes can need extra room around rotated furniture.
- Connected selection uses a 24 cm tolerance. Check the count before an edit near adjacent structures. The deck follows local terrain while ramps keep their captured relative geometry. Transferring a layout to a different slope can require adjusting an approach.
- The library belongs to this browser and origin. Browser storage limits apply. Multi-piece copies need free circuit numbers. A single fixture retains its circuit.

</details>

<details>
<summary>Approved checkpoint · 4.6E lighting and atmosphere</summary>

## Review the lighting

Open [Kestrel Basin at night](http://127.0.0.1:5173/?seed=71403&hour=22&day=0&weather=Clear). Select **B → Tab → Lighting**. Aim at a placed lamp or wall switch and press **I**. Use **E** on foot outside construction to toggle it. Press **N** to test dusk mode. See [lighting controls](README.md#light-an-outpost).

- The catalogue has 202 entries. The [lighting filter](screenshots/stage46e/catalogue.jpg) includes eleven new lights, a wall switch and the five previous light types. Existing outposts receive default profiles on load. No save migration or new dependencies are required.
- The [inspector](screenshots/stage46e/panel.jpg) previews white temperature, custom tints, range, intensity, power and dusk activation. A [wall switch](screenshots/stage46e/switch.jpg) can link nearby independent fixtures in one action. Switches share one of twelve persistent circuits per world. A linked fixture can still be turned off individually.
- Structural visibility, directional lighting, long diffusers, highlights and coloured haze share a fixed budget. **F3** reports shading slots in use and powered lights. See [technical notes](ARCHITECTURE.md#outpost-lighting).

## Reproduce the captures

Use a fresh browser profile for a separate world. The automation used temporary profiles, so the buildings in the screenshots are absent from a new game.

1. For the [lake house](screenshots/stage46e/shore.jpg), follow the [furnished building guide](README.md#furnish-a-room) at X 180, Z 791, zero rotation, raised by 0.6 m. Replace the lounge light by deleting it and hanging a copper pendant above the coffee table. Set 2700 K, 155%, 8 m and dusk activation. Add the tripod at the window, a bedside sconce, task lamp on the dining table and a switch by the wardrobe. Link nearby fixtures to Circuit 03. The [furnished interior](screenshots/stage46e/retreat.jpg) has 90 parts.
2. Separately, place a [hangar](screenshots/stage46e/hangar.jpg) on that site with a 1 m lift. Add a fluorescent, LED, recessed spot, two ground uplights, exterior spotlight, red emergency lamp and blue indirect light, plus a wall switch. The [approach](screenshots/stage46e/approach.jpg) has 31 parts and 16 powered fixtures. The [aircraft view](screenshots/stage46e/peregrine.jpg) uses a test hook to park the Peregrine for inspection.

## Verification

- The 100 Node tests cover old and new part records, validation, supports, switches, local overrides, history, group writes, directional shadows, light selection, fades, dusk and preview cancellation.
- `npm.cmd run smoke:lighting` uses Vite test hooks for camera poses, engine instrumentation and isolated comparison scenes. It drives the construction catalogue, placement, inspector, native controls, reload, on-foot switch and day/night keys. The test samples 120 animation frame intervals from a fixed viewpoint per power state and turns the camera through 360° over 100 frames.
- The lighting route passed on WebGPU and WebGL 2 with no reported browser, shader or GPU validation errors. It placed every new piece through the catalogue, linked five fixtures, reloaded the 90-part save, switched the circuit twice and verified that the dusk lamp dropped out in daylight and returned at night. Comparing the same 90 × 30 pixels of decking on the far side of a door, mean RGB values on both renderers were 10.8/255 with the lamp off, 10.8 with it on behind a closed door and 70.3 with the door open.
- `npm.cmd run smoke:underground` passed on both renderers. It exercised mounting and toggling a ceiling light on excavated rock, saving and reloading the [underground workstation](screenshots/stage46e/underground.jpg), torch lighting and opening and sealing a skylight.
- The infrastructure test passed on both renderers during development, including floodlight operation and the mountain hangar flight route.
- `npm.cmd run build` and `npm.cmd run build:pages` passed. The local `smoke:pages` check loaded the project path on both renderers, verified 18 WebGPU and 14 WebGL paths, opened the catalogue, moved the free camera and reset. The final root-path build is in `dist/`.

### Follow-up · Approach lighting

- The old camera fade started at 95 m and ended at 120 m. Full output now lasts to 220 m with a smooth fade to 320 m. The moving cave volume blends rock occlusion separately from emitted power. The lighting selector now leaves room for different areas ahead and the shader rejects groups of four fixtures outside their combined reach.
- The new automated check holds all sixteen hangar fixtures from [180 m](screenshots/stage46e/distance-180.jpg) through [90 m](screenshots/stage46e/distance-90.jpg), 45 m and 20 m. WebGPU and WebGL 2 passed this check and retained the full set through the 360° turn. A unit test puts 36 lamps in front of a more distant room and verifies its light at 200, 270 and 330 m.
- On the same hardware and 120-frame test described below, the first expanded run averaged 52.7 FPS on WebGPU and 59.7 FPS on WebGL 2. Skipping the scattering loop in clear air brought a WebGPU hangar retest to 60.2 FPS lit and 60.2 FPS unlit, with 18.4 and 18.7 ms at the 95th percentile. The WebGL 2 figure predates the clear-air optimization. The tests measure short-term frame pacing. The maximum 28-light load and long-distance underground approaches still need profiling.

### Hangar performance before the distance adjustment

Headless Chrome 159.0.8154.113 on Windows at 1600 × 900, Balanced quality, seed 71403, clear 22:00. The WebGPU adapter reported NVIDIA Turing with fallback disabled. WebGL 2 identified the GeForce GTX 1660 Ti through ANGLE D3D11. Measurements were taken with the hangar empty.

| Renderer | Powered fixtures | Average FPS | Mean frame interval | 95th percentile |
| --- | ---: | ---: | ---: | ---: |
| WebGPU | 16 | 60.2 | 16.61 ms | 17.5 ms |
| WebGPU | 0 | 60.3 | 16.58 ms | 17.5 ms |
| WebGL 2 | 16 | 60.2 | 16.61 ms | 17.4 ms |
| WebGL 2 | 0 | 60.0 | 16.66 ms | 17.4 ms |

Both renderers held one selection throughout the 120 lit frames, then used 10–11 slots across the turn. The samples appear limited by display pacing. They cannot establish GPU cost, sustained performance, or the absence of flicker at every camera angle.

## Limits and next review

- Up to 28 lamps illuminate surfaces at once with four more slots available for fades. The distance fade runs from 220 to 320 m. The individual range control still sets the size of a light’s pool. Other powered lenses remain visible. In dense builds the balance can change while moving. Very large installations and long sessions remain unprofiled.
- Shadowing uses simplified structure shapes, a small per-light depth map and the existing cave field. Small props and fine trim do not cast local shadows. Very close corners and openings can show leaks or hard edges. Light from the indirect wash is approximate. Warning beacons deliberately pulse.
- Circuit numbers span the entire saved region. Linking within 10 m reaches through walls and floors. Each fixture belongs to one group. Power and inspector edits save immediately on toggle or Apply, outside placement undo history. Use Cancel before applying to discard a preview.

</details>

<details>
<summary>Approved checkpoint · 4.6D aircraft and underground infrastructure</summary>

## What changed

- The catalogue now has 190 entries. [Airfield](screenshots/stage46d/catalogue.jpg) has 17 parts, Tunnels has 12, and Assembly has four new editable layouts. A 22-piece hangar includes a 12 × 6 m shutter, marked approach, parking deck, maintenance area, work lights and a blast door at the rear.
- Use **8 → K** for level excavation presets. Join can centre a matching layout in a recent cut. Concrete and vaulted passage kits connect at a shared height. An access shaft adds a ladder, hatch and four supports. See the [controls and dimensions](README.md#build-a-mountain-hangar).
- Hold **Q** for precision manoeuvring in either flight scheme. Both external cameras retract under obstructions. Disembarking checks the deck and local rock clearance even when a mountain is overhead.

## Recreate the mountain site

The screenshots show a temporary test profile. The examples are not prebuilt in player saves. Use a separate browser profile for a fresh test world.

1. Open [seed 71403 in mist at 22:00](http://127.0.0.1:5173/?seed=71403&hour=22&day=0&weather=Mist). Use **F** and **F3**. Head to X −1636 and Z −815. Face north along +Z. The test eye height was 206.73 m, giving a 205 m excavation floor. Keep this height and X while moving forward.
2. Use **8 → K** and tap **Enter** for Hangar cuts at Z −815 and −803. Press **K** for Passage cuts at −789 and −782, then **K** for a Bore at −775. Let the meshes finish. **T** closes terrain tools. Make all cuts before building.
3. Look down near X −1636, Z −796 from inside the cavity. **B → Tab → Assembly → Peregrine hangar** in Join mode should read “Bay centred in cut”. Place with **Enter**. The deck is at Y 205.32. Join two service passages to the rear and three bore passages beyond them. The test adds an arch and a second blast door. The completed complex contains 54 parts.
4. [Approach from the south](screenshots/stage46d/approach.jpg). The test starts the aircraft 27 m south of centre at Y 208.05 and heading 0°. Hold **Q + W**, release W about 1.3 m before the centre, brake if needed and press **G** when stationary. [Touch down](screenshots/stage46d/landed.jpg), exit with **E**, open the rear door and [walk into the passage](screenshots/stage46d/tube.jpg).
5. For an easier review, try the [lakeside site](screenshots/stage46d/daylight.jpg) in clear daylight. In free camera look down at X 180, Z 791 from Y 24. Select the hangar at 0° and raise it by 1 m with five taps of **+** before placing it over the boulder.

## Verification and performance

- `npm.cmd test` passed 93 tests. Coverage includes all four headings, per-piece fit, closed-door Havok contact, opening and closing guards, precision entry, touchdown, reboarding, Relaxed takeoff and reversing out, access stairs, ladders, cut history, camera clearance and supported pad markings.
- `npm.cmd run smoke:infrastructure` uses Chrome and temporary Vite instrumentation to position the free camera and start the aircraft already aligned in a hover. It drives the real terrain tools, catalogue, flight controls, landing, exit, door interactions and foot movement. A reload preserves five cuts, 54 parts and the open rear door. The test moves the explorer back to the site and walks from the bay through both liner profiles. The outdoor site is built separately in the same world.
- Both WebGPU and WebGL 2 passed the route, tower placement, pad number replacement, windsock motion and floodlight toggle. No browser or shader errors were reported on the final run. Additional views show the [shutter](screenshots/stage46d/shutter.jpg), [cockpit](screenshots/stage46d/cockpit.jpg), [parked aircraft](screenshots/stage46d/parked.jpg) and [rectangular passage](screenshots/stage46d/passage.jpg).
- `npm.cmd run build` and `npm.cmd run build:pages` passed. `npm.cmd run smoke:pages` passed locally under `/Frontier_Skies/` on both renderers, including paths, WASM, catalogue, free camera and reset. The final build in `dist/` uses the local root path.

Headless Chrome 159.0.8154.113 on Windows, Balanced, 1600 × 900, 120 animation frame intervals per renderer. The camera was stationary outside the reloaded 54-piece site in Mist at 22:00, with the aircraft reset at spawn. Frame intervals reflect browser pacing and display limits. This short view does not measure sustained flight, editing spikes or GPU headroom.

| Renderer | Adapter | Mean interval | 95th percentile | Observed FPS |
| --- | --- | ---: | ---: | ---: |
| WebGPU | NVIDIA Turing, non-fallback | 16.66 ms | 17.4 ms | 60.0 |
| WebGL 2 | GTX 1660 Ti via ANGLE D3D11 | 16.61 ms | 17.1 ms | 60.2 |

## Known limits and review

- Release the brake before moving. Q sets speed targets, so slow down before the threshold. The shutter and blast doors switch collision at interaction and animate to their new state. Operate them on foot. The fuel skid is decorative. Moving passenger and freight lifts and remote controls remain separate work. See the [lift assessment](ROADMAP.md#d--aircraft-and-underground-infrastructure).
- Cut guides follow the current excavation history. After reload use grid placement or snap to a built part. The existing protection around outposts limits excavation near completed pieces. Walk and vehicle collisions approximate curves with boxes. The windsock sleeve can intersect nearby objects. Only the mast has collision.
- Only six nearby fixtures illuminate surfaces at once. Emissive markers stay visible farther away. A reload returns pilot and aircraft to the original launch area. It does not restore a parked vehicle. Check the feel of Q, the threshold camera and switching between areas on your own hardware before 4.6E.

</details>

<details>
<summary>Approved checkpoint · 4.6C furniture and decoration</summary>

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

</details>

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
