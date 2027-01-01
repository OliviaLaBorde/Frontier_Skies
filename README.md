# Frontier Skies

[Play Frontier Skies](https://olivialaborde.github.io/Frontier_Skies/) · [Play with WebGL 2](https://olivialaborde.github.io/Frontier_Skies/?renderer=webgl) · [Deployment status](https://github.com/OliviaLaBorde/Frontier_Skies/actions/workflows/pages.yml)

Explore the alien forests of **Aether Rift**, fly the Peregrine XV-7 beneath a floating island and build persistent outposts. You start beside your aircraft. [Kestrel Basin](http://127.0.0.1:5173/?world=kestrel) and its existing saves are available under **H → World**.

Use a desktop browser with hardware acceleration. Click the landscape to capture the mouse and press **H** for controls. Saves stay in the current browser profile and origin. Local development and GitHub Pages keep separate worlds.

[![Watch Frontier Skies gameplay set against the crystal islands at sunrise](public/showcase/preview.jpg)](https://olivialaborde.github.io/Frontier_Skies/showcase/index.html)

[Watch the 40-second gameplay film](https://olivialaborde.github.io/Frontier_Skies/showcase/index.html) · [Local player](http://127.0.0.1:5173/showcase/index.html)

Watch the sun rise over the lake, fly the Peregrine, place a furnished retreat and drill into a glowing cavern. The film combines in-game footage from Aether Rift and Kestrel Basin with their own environmental sounds.

## Run locally

Use a modern Windows desktop with hardware acceleration enabled. Tested with Node 24, npm 11 and desktop Chrome.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [Frontier Skies](http://127.0.0.1:5173/) on the same machine. Click **Click to explore** or click the landscape for mouse capture. If the browser refuses capture, drag on the scene to look around. All runtime resources are local. The development server listens on loopback only.

- [Force WebGL 2](http://127.0.0.1:5173/?renderer=webgl) for troubleshooting. WebGPU is preferred by default.
- [Try a different seed at sunrise](http://127.0.0.1:5173/?seed=1618&hour=7). The default seed is `71403`. Hours use decimal local scene time from 0 to 24. [Start at night](http://127.0.0.1:5173/?hour=22.5) or press **N** in the game.
- `npm.cmd run build` checks types and builds `dist/`. Run `npm.cmd run preview` for a local production preview. Serve from the site root over localhost or HTTPS. Opening the HTML file directly does not support the worker and module loading.

## Movement and camera

Open **H → Movement & camera**. Mouse sensitivity is separate for exploration and aircraft, including Relaxed steering. Adjust each from 25% to 200%, change head bob, or offset the vertical field of view from −8° to +14°. Hold **B** in flight for the calibrated landing view. Its angle stays fixed so the footprint remains accurate.

- **F** enters free camera. Tap **Backquote** (the key beside **1** on US keyboards) for slow travel. Use **WASD**, **E** up and **Q** down. The default is 1.5 m/s, adjustable from 0.25 to 4 m/s. Hold **Shift** for a burst of speed. Release to return to slow travel. Tap **Backquote** again to return to normal speed.
- **F** returns to walking. If a cave is too low, move to a taller spot first. **O** still toggles pass-through. Both slow travel and pass-through reset on return to walking.
- **Reduced motion** disables head bob, cockpit vibration, chase camera banking and speed zoom. It follows your system preference until you save a choice. Settings apply to all worlds in this browser. **Reset defaults** resets just this panel.
- **G** brakes and lands. Watch the approach change from descent to settling. Look for **Deck clear** over a suitable built surface and **On deck** after landing. Press **E** to step out. A slow manual descent with **Shift** also eases near the ground.

## Graphics and draw distance

Press **H → Tune graphics**. The simulation pauses while you preview the scene. Drag a slider and release to apply it. **Resume** returns to play, and **F3 → Copy stats** includes the selected graphics values.

- Try **Long views** first for flight. It extends the fine terrain band from 212 to 286 m and pushes out the two farther bands. It keeps Balanced trees, grass, shadows, water and your Balanced resolution preference.
- **Ultra at native** keeps Ultra geometry, including full 3D trees out to about 134 m on Aether Rift, with a 100% render scale. Stock **Ultra** supersamples at about 118% per axis, shading 38% more scene pixels. The meter compares the selected pixel budget with the browser viewport. The live dimensions above it show the actual scene buffer.
- **Custom** remembers the last adjustment or shortcut across worlds and reloads on this browser origin. Switching among stock presets preserves that slot. **Reset to Balanced** clears Custom and restores the adaptive default. Graphics preferences stay separate from world saves and exports.

On Aether Rift, full trees reach about 71 m on Economy, 99 m on Balanced and 134 m on Ultra. They keep a lighter 3D crown for another 26–60 m depending on height. Try [a clear night](http://127.0.0.1:5173/?world=aether&seed=71403&hour=22&weather=Clear) and fly low over the lantern trees along the western lakeshore. **F** switches to free camera. Turn back along the same route to see terrain return from the cache. **F3** shows the number and approximate size of cached terrain meshes.

[Lakeshore](screenshots/stage5c/grove.jpg) · [Lanterns at night](screenshots/stage5c/lanterns.jpg) · [Streaming measurements](PERFORMANCE.md#stage-5c--terrain-and-vegetation)

Crowded rooms now share geometry automatically. Use **B** to place repeated furniture and lights, **I** to adjust a fixture and **E** on foot to try a switch. Each copy remains editable. In an excavated room, turn away from the entrance and compare **F3** draw counts. Facing the opening brings the landscape back into the render list. [Outpost and cave measurements](PERFORMANCE.md#stage-5d--outposts-and-lighting).

| Control | What to look for |
| --- | --- |
| Terrain detail | Tile edges determine when slopes gain finer geometry. Distant island silhouettes stay visible. |
| Full 3D trees / Distant vegetation | The first moves the transition to lighter trees. The second fades the distant silhouettes at 400–3,200 m or keeps them to the horizon. Landmark trees stay visible. |
| Grass reach / density | Adjust meadow coverage from 20 to 65 m and blade density from 0 to 150%. Shrubs and collision remain in place. |
| Sun shadow reach / Shadow map | Spread the map over 36–140 m or increase resolution for sharper nearby edges. Only nearby 3D objects can cast detailed shadows. |
| Water reflections | Choose a 512, 896 or 1,280 px reflected view. **Sky only** keeps moving water and sky colour but omits terrain, trees and buildings in the reflection. |
| Outpost lighting / Atmosphere | Try 12 or 20 steady lights in a crowded build. High keeps 28. Light atmosphere reduces drifting particles and disables bloom while keeping luminous plants. |
| Render scale / Adaptive resolution | Set the maximum scene scale. Adaptive can step down during play in outposts and caves, or everywhere. The HUD stays sharp. |
| Frame limit | Choose 30, 45, 60, 90, 120 or 144 FPS, or leave it unlimited. Browser and display refresh still apply. |

[Graphics panel](screenshots/stage5b/graphics.jpg) · [Long views over the lake](screenshots/stage5b/long-views.jpg) · [Performance comparisons](PERFORMANCE.md#stage-5b--graphics-controls)

## Frame diagnostics

The simulation runs at 90 Hz. Short stalls can delay a view update while the world catches up. The game pauses on focus loss and clears held controls. Click back into the world and press the movement keys again to continue.

Open **F3** during play and leave it open while moving around. The left panel tracks the latest 240 gameplay frames. The sound mixer stays on the right. Press **F3** again to stop profiling. The normal HUD and quality presets are unchanged.

- **90 Hz** compares completed simulation seconds with elapsed seconds over those frames. **Owed** shows whole ticks still waiting, in milliseconds. **Skipped** sums time discarded by the safety limits. A difference of up to one tick (11.1 ms) is normal. These figures are included in **Copy stats**.
- The chart reads left to right. The lower line marks 16.7 ms (60 FPS) and the upper line 33.3 ms (30 FPS). Amber starts above 20 ms, red above 50 ms. The chart tops out at 66.7 ms. **Copy stats** includes the uncapped maximum.
- **1% low** uses the mean duration of the slowest 1% of frames. Wait for at least 100 frames. **p95** is the time that 95% of frames met or beat. The small FPS readout above the chart uses a shorter interval.
- **CPU** covers the game's work on the main thread. **GPU** uses delayed hardware timer samples when available. **WASD→draw** estimates the last movement keydown to completion of the CPU render call following a simulation tick. It excludes display latency. A dash means no recent key sample. Heap is an approximate browser reading, separate from GPU memory.
- To report a slowdown, stay near the problem for a few seconds, then use **Copy stats**. The text includes coordinates, seed, local game time, weather, workload and render dimensions. It copies to your clipboard only. For comparisons keep the camera and weather alike and close other GPU-heavy tabs if convenient.

See [the 5A measurements and repeatable tests](PERFORMANCE.md) for the baseline and limitations.

## Manage your worlds

Click **My Worlds** on the launch screen or use **H → My Worlds** during play. Search by name, region or seed and sort by recent activity, name or creation date. Switch between **Last view** and **Terrain map**. The gameplay image updates when you open My Worlds during play.

**Continue** reopens your last played world. The default start is beside the Peregrine at launch. To choose another starting point, park and disembark, then select **Resume here** on the current world. It remembers your position, viewing direction, walking or free camera mode, hour and parked ship until you use **Clear return point**. If the spot is blocked, the game starts at launch. A URL hour takes priority. Flight, seat and tool state stay out of the return point.

![My Worlds with a view of the Glasslands](screenshots/stage5f/library.jpg)

1. Choose **New world**, enter a name, select a terrain type and type a seed or roll a random one. Adjust fragmentation, ruggedness, vegetation, biome diversity and water coverage. Each slider starts at 50, which keeps the original 4.9D settings.
2. The north-up preview uses the generated terrain and vegetation. The gold marker is the launch site. Previewing creates no save. Choose **Create & explore** to start. Worlds with matching settings get identical starting terrain and independent saves.
3. Select any saved V2 or V3 world and choose **Use terrain** to start with its settings and no player edits. **Save as…** instead copies the existing buildings, journal, terrain work and clearing history, including from a classic world. **Rename** only changes the displayed name.
4. The library estimates outposts by grouping adjacent 32 m map cells containing building pieces. Nearby sites may count as one. The preview shows original geography. Use **U** in the game to see your work.

![Terrain controls and shaded relief preview](screenshots/stage49e/create.jpg)

### Favorite places

Open **U → ★ Places** on foot or in free camera. Name the current view and press **Enter** to save it. Each world holds up to 64 views. **Course** gives you directions. **Return** moves you into collision-enabled free camera at the saved heading and pitch, leaving your parked ship where it is. If you built across a view or filled a tunnel, you stay in place. **Rename** updates the linked course. **Remove** asks for confirmation. Use **F** to return to walking over a suitable floor.

[Field Atlas](screenshots/stage5f/places.jpg) · [Returning at dawn](screenshots/stage5f/arrival.jpg) · [After remodeling](screenshots/stage5f/obstructed.jpg)

### Back up and transfer

**Rolling backups** is optional per world. Turning it on takes a copy immediately. During a visible session it checks every ten minutes for edits, keeping the newest three automatic copies alongside any manual backups. Switching it off keeps those copies. All local snapshots include favorite places. **Export** omits them and any linked course unless you check **Include favorite places in export**. The return point and thumbnail stay local. Custom glow settings use V3 exports and require Stage 5H or newer. Worlds without custom glow settings still export as V2. Both V1 and V2 remain readable.

**Unsaved edits** means a write failed. Stay in the tab, free storage if necessary, then use **H → My Worlds → Retry saving**. A reload can recover only committed data. When a possible interruption is detected the game opens My Worlds so you can review backups. **Session only** means at least one save store could not be opened or read. Avoid making edits until storage is working. Startup errors offer Retry, WebGL 2 and a route back to My Worlds.

Wait until saving finishes. **Back up** creates a local snapshot. In **Backups**, choose **Restore as new world** to make a playable copy. Archived worlds can be returned to the list. To permanently delete an archived world or backup, type its full name. Direct terrain saves stay in place.

**Export** downloads a `.frontier.json` file. To move a save between localhost and GitHub Pages, different browser profiles or PCs, open **My Worlds → Import file** in a build with world management. Review the map and choose a name before importing. Import always creates a copy, even if a world already has that name. Portable files are limited to 64 MiB. The field kit, blueprints, favourites, hotbar and device preferences remain shared within their original browser profile and site.

**Copy link** shares just the starting terrain. A named world's address contains a local slot ID and only works in its browser profile and origin. Both regular saves and local backups can disappear if site data is cleared. Keep an exported file outside the browser for recovery.

## Generate an Aether Rift world

### Veyra · Stage 6C

Open **H → World → Aether Rift · V3 · Veyra**, enter a seed and choose **Open terrain**. For an adjustable preview choose **My Worlds → New world → Terrain → Veyra · V3**. [Try seed 71403 locally](http://127.0.0.1:5173/?world=aether-v3&type=veyra&seed=71403&hour=9.7&weather=Clear). Older worlds keep their terrain and edits.

On this seed, turn north from launch and follow the low pass to the lake. Look northeast for a broken strip of countryside across the gap. Explore the valley floor on foot to find building ground. Fragmentation changes the cuts, Ruggedness changes relief and Water coverage changes the lakes.

[Explore the ruins on GitHub Pages](https://olivialaborde.github.io/Frontier_Skies/?world=aether-v3&type=veyra&seed=71403&hour=9.7&weather=Clear). Press **U** and scroll down in **Field notes** to **Surface traces**. Choose **Severed road** and press **U** to follow the course. Stand between the yellow lines and look across the gap. Where else can you find the mark on the building?

Five sites support excavation. Choose **Paired drains** for the [Gardener’s Residence](screenshots/residence/README.md), **Two rails** for [Veyra Transit Station](screenshots/station/README.md), **Copper swallow** for the [photographer’s house](screenshots/photographer/README.md), **Split arch** for [North Ridge Observatory](screenshots/north-ridge/README.md) or **Broken frames** for the [greenhouse](screenshots/greenhouse/README.md). Press **8** and aim at the soil to switch to **Hand dig**. Click to clear one layer or hold and sweep. Work downhill to clear an entrance slope. **Ctrl Z** undoes a stroke and **T** puts the tool away.

On seed 71403, approach the house from the south and the greenhouse from the east. Look for two gold-edged tablets on the writing desks at home and three among the pots on the greenhouse benches. Put tools away with **T**, walk up to an exposed tablet and press **Q**. Turn toward the other bench to change the prompt. Revisit records in **U → Field notes**. Some include a course button. Following the lead from the greenhouse takes you to the buried observatory at North Ridge.

**Veyra Transit Station.** Follow **Two rails** directly or use the course in 01-A at the house. On seed 71403, start about 17 m north of the marker and face south. Look for two sleepers in the grass. Follow the rails down, clearing a walking slope on the right toward the Veyra sign. You can reach the ticket machines and walk through the waiting room to the maintenance desk while the other track is still buried. Use **L** for light. Try **Q** at the left machine, then look closely at the papers in the office.

**The photographer’s house.** On seed 71403, approach **Copper swallow** from the east, facing west. Start just in front of the weather vane and follow the coloured tiles when you reach them. Both wings have their own entrances. You can leave the roofs buried. Read the letter and examine the prints with **Q**. You can revisit both in **U → Field notes**.

**North Ridge Observatory.** Follow the lead on 03-B or PV-B, or select **U → Field notes → Split arch**. On seed 71403, approach from the south and face north. Clear the downhill side of the arch first. Look for a separate entrance to the right. Press **Q** on foot to investigate the instruments and personal belongings. Bring your torch. The tracking desk works at any hour. Your existing Veyra saves carry forward.

**Collectible decorations.** With tools put away, walk up to an exposed object and press **Q**. Choose **Record design** to leave it there or **Collect original** to take it with you. Either choice unlocks **B → Tab → Discoveries** in this world. Your first placement uses the original if you’re carrying it. Further placements and blueprint copies are replicas. Remove a displayed original to carry it again, then use **U → Field notes → Return to site** to put it back. Your design stays unlocked.

<details>
<summary>Where to find the seven decorations</summary>

Look on the right-hand bench near the greenhouse entrance for the Moonveil planter. Check beneath the pipe on the back wall for the garden tool rack. At the residence, look on the floor beside the bed for Lina’s toy engine. The planter and engine fit on floors or worktops. The engine also fits on a bookshelf. Mount the rack on a straight wall.

At the station, check the front of the canopy, the wall beside the office door and the end of the maintenance desk. The clock and regional map hang on walls. The railway lantern fits on a worktop. Inspect the framed map in Field notes to compare the former rail network with the surviving terrain.

At the photographer’s house, check the bench beneath the drying prints. Nera’s folding field camera fits on a worktop. Its role in the prototype is decorative.

</details>

**Repeat a dig.** Open **H → My Worlds → Reset world…** on the current world and type **RESET**. The game makes and checks a local backup, then restarts the same seed with all sites buried. This resets the whole world, including terrain, builds, discoveries, field notes, favorite places and the return point. Other saves, settings and blueprints stay intact. Use **My Worlds → Backups → Restore as new world** to recover the prior build and journal as a separate copy.

#### Discovery journal and Moonveil

Open **U → Journal** beside the region name. Locations gathers your finds by dig and can set a return course. People groups letters, records and belongings by the names you’ve encountered. Archive sorts the records by ID. Collection shows where the originals are and lets you check on a plant. Timeline follows your order of discovery. A **Compare** link appears when you have both pieces of evidence. **Esc** returns to the atlas and **U** resumes play.

The journal uses your current world. If you’ve already cleared the greenhouse, you can go straight back to **Broken frames**. No reset is needed.

<details>
<summary>Growing the first flower</summary>

1. Face into the greenhouse from its entrance. Check the back half of the left bench for a sealed green tin with a flower on it. Stand close with tools put away and press **Q**. Read 03-C for Mira’s growing notes.
2. Inspect the matching planter near the entrance on the opposite bench. Either **Record design** or **Collect original** works. If you already have the design, use any Moonveil planter you placed in this world.
3. Place the planter above ground under a roof using **B → Tab → Discoveries**. Leave build mode and approach on foot. Aim at the pot and press **Q** to sow. Press **Q** again to check conditions.
4. Shade or night gives the seed the darkness it needs for about 15 seconds of play. The shoot needs another 30 seconds of sheltered daylight. You can explore while it grows. Open air in direct sun pauses growth. A fully underground room is too dark for the shoot.
5. When the bud is ready, watch at night. **N** switches between daylight and night if you want to try it immediately. The first bloom adds a sketch to **Journal → Collection**. The petals close in daylight and reopen each night.

There’s one living specimen per world. Moving the planted pot keeps the plant with it. Removing the pot lets you replant with **Q** at another one. The plant keeps its progress. Copies of the planter start empty.

[See the journal and growth stages](screenshots/moonveil/README.md)

</details>

### V2 terrain types

**H → World → Aether Rift · V2** opens the terrain picker. Choose a type and seed and press **Open terrain**. Wait for any edits to finish saving before you switch. **Copy link** shares the generator version, terrain type and seed. Your buildings, edits and survey journal stay local to the browser and origin. A loopback link only works where the development server is running.

Try these variations of seed `71403`. The launch site and southbound exit stay familiar. Press **U** to see the new geography immediately.

| Local world | What to look for |
| --- | --- |
| [Archipelago](http://127.0.0.1:5173/?world=aether-v2&type=archipelago&seed=71403&hour=9.7&day=0&weather=Clear) | Small islands around several lakes, open flights between them |
| [Continental](http://127.0.0.1:5173/?world=aether-v2&type=continental&seed=71403) | Broad connected land, winding valleys and outlying shelves |
| [Fractured](http://127.0.0.1:5173/?world=aether-v2&type=fractured&seed=71403) | Split plateaus with channels to the underside |
| [Caldera](http://127.0.0.1:5173/?world=aether-v2&type=caldera&seed=71403) | A large lake enclosed by a broken volcanic ridge |
| [Highlands](http://127.0.0.1:5173/?world=aether-v2&type=highlands&seed=71403) | High spines and snowy passes |
| [Verdant](http://127.0.0.1:5173/?world=aether-v2&type=verdant&seed=71403) | Lake country with extensive forests and five Elders |
| [Mineral](http://127.0.0.1:5173/?world=aether-v2&type=mineral&seed=71403) | Terraced rock, sparse trees and two crystal gardens |

- **U → Survey** sets a course. **Landing A** and **Landing B** have level ground. **Wind Arch** has a through passage. Approach **Hollow Vault** from the south with **L** for light. You can dig or backfill both formations.
- To build a lookout, select an **Elder** in the atlas, use **F** to fly up the trunk and press **B**. In **Join** mode aim **Platform** or **Floor** at the trunk or a broad limb. When **Elder bough · Ready** appears, press **Enter** or click. Extend the deck from its edges as usual. Elder wood is protected.
- Text seeds are case-sensitive. V2 applies Unicode NFC, trims and collapses whitespace, keeps the first 64 Unicode code points and trims again. Blank means `71403`. Whole decimal numbers with optional sign lose redundant zeros and plus signs, so `+071403` opens the same world as `71403`. **F3** shows the active recipe.
- Bookmark the exact link to return. The root, `?seed=71403`, `?world=aether` and `?world=kestrel` keep their previous generators and saves. From V2, choosing either older generator in **H** returns to its default seed. Use your previous link for a custom legacy seed.

![Archipelago from above](screenshots/stage49d/overview.jpg)

## Fly to Prism Reach

On [Aether Rift](http://127.0.0.1:5173/), press **U** and choose **Prism Reach** in the field notes. The blue-grey islands on the chart are mineral shelves. The route below uses seed `71403`.

1. Close the chart with **U**, board with **E** and choose Relaxed flight with **M** if needed. Climb with **Space** to about 420 m above lake level. Turn southwest toward the waypoint, roughly 232°, and fly with **W**. Keep above the taller shards.
2. Brake with **X** as the range falls below 45 m. Use **Q** for precision flight. Descend with **Shift** over the open centre of the terrace. Ground elevation is 156 m at X −1120, Z −1792. Check the landing readout, press **G** and wait for touchdown before pressing **E**.
3. Use **0** to break a crystal fan or basalt cluster. **Ctrl + Z** restores it. Use **8** to excavate the shelf itself or **B** then **1** for a foundation. Leave clearance for your aircraft. The smaller shards have very little rock between the surface and open sky.
4. Try the [sunrise approach](http://127.0.0.1:5173/?hour=7&weather=Clear&day=0) and use **N** to compare night lighting. **L** toggles the torch. The **F** free camera and **F3** coordinates also work here.

![Prism Reach in early light](screenshots/stage49b/dawn.jpg)

## Listen to Aether Rift

Try [dawn on Aether Rift](http://127.0.0.1:5173/?world=aether&seed=71403&hour=6.45&day=0&weather=Clear) with stereo headphones. Click to start sound. **H → Ambience** controls weather, wind, water, habitats, landmarks and cave ambience. It starts at 80% and is remembered in this browser. **Sound level** is the master control and starts at 65%. **Footsteps** starts at 64%.

1. Open **U → Field notes → Luminous Marsh** and follow the pin. Face across the [lake at sunrise](screenshots/stage49f/dawn.jpg), then turn along the shore. Listen for the direction of the water. Walk inland to hear the leaves and seed pods take over. Compare Clear, Mist and Rain with **J**.
2. Set the time to 22:00 in **H**. Watch the [lantern grove](screenshots/stage49f/lantern.jpg) for airborne spores. Follow the wind through the crowns or look for rising particles on slopes facing into the wind. A built roof softens the outdoor sound and the air clears inside.
3. **R** returns you to the apron. **E** boards the aircraft. Use **Space** to lift just a few metres and **V** to compare the cockpit and chase views. Try [a low hover over water](screenshots/stage49f/spray.jpg). Cross the rim and descend in open sky to hear the lower resonance below the island. Wind gusts affect lateral drift according to flight assistance. Updrafts move the particles and leave altitude under pilot control.

For a quick free-camera tour press **F**, use **WASD**, **E / Q** and **Shift**, then check coordinates with **F3**. Try X −417, Y 6, Z −324 looking west for the shore, or X −490, Y 9, Z −366 looking north and up for the canopy. The Air line counts the new visible mote and mist candidates and reports windward lift or roof cover. **P** hides the interface.

### Play the flute

On Veyra, recover the [child’s flute](screenshots/music/flute.jpg) at North Ridge. Play it immediately, or return to **U → Journal → Collection → Child’s flute**. On foot with your tools put away, press **K** to take it out anywhere. Worlds without an observatory keep the listening preview.

| Key | A | S | D | F | G | H | J | K |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Note | C5 | D5 | E5 | F5 | G5 | A5 | B5 | C6 |

Hold a key or press a note on screen. Overlap two notes to change pitch in one breath. Release the newer one to return to the held note. **Esc** puts the flute away. In Luminous Marsh the pods keep a quiet pattern going. Taking out the flute brings them forward, with more frequent strikes and a stereo delay. Hold a note to hear them continue alongside the flute’s reverb. Put the flute away to hear the echoes fade back into the marsh. Gusts vary the force and brightness of the pods while the notes stay in C major, sharing the pitches of F Lydian.

Open [Sound check](screenshots/music/sound-check.jpg) to adjust the air in the flute. **Open audio…** plays a recording from this device. Choose **Once**, **Loop** or **Rest 30–90 s** between plays. Music continues when you put the flute away. Reopen the strip to pause it. The file stays local and is forgotten on reload. The music channel starts silent.

In **F3**, solo **Child’s flute** and Shift-click **S** on **Seed pods** or **Music** to combine them. Try a ten-second WAV take. Anything you play through Music is included in the recording unless muted.

### Isolate a sound with F3

Press **F3** during play to open the [live sound mixer](screenshots/stage49f/mixer.jpg) alongside diagnostics. The mouse unlocks and the game continues at its normal volume. Click the landscape to look around with the panel visible, then press **Esc** to release the mouse again. Press **F3** to close. The mix stays active while you walk or fly. A reminder appears if you leave a solo, mute or bypass active.

- **Find a noise.** Watch the green input meters. By the lake, try the **S** buttons beside **Wind**, **Leaves**, **Wave wash** and **Water laps** in turn. Solo plays the actual source at this location, including any natural silences. Shift-click **S** to add or remove a layer. Click **M** to mute a channel. **Clear S/M** returns all channels to the mix.
- **Adjust.** Drag a fader in 0.5 dB steps. The left stop cuts it completely. Click a channel name and lower **Low-pass** to soften the highs. Move it fully right to turn the extra filter off. A gold dot marks a filtered channel. Double-click either slider for its default. **Bypass edits** compares with the original levels and filters, keeping your solos and mutes.
- **Keep or undo.** Gains and filters are remembered in this browser across worlds. Reset and bypass use the shared listening mix below. Solo, mute and bypass clear on reload. **Reset channel** restores its fader and filter. Click **Reset** twice to clear all mixer edits. The main settings under **H** remain separate.
- **Capture.** **Copy mix** copies the channel changes, coordinates and conditions to your clipboard. **10 s WAV** records the next ten seconds from the game output, including your edits, and downloads a stereo 32-bit float WAV. No microphone or upload is involved. For a clean sample, wait for any old echoes to fade and keep the tab active. A soloed sound that isn't playing will record silence. Capture needs a browser supporting AudioWorklet on localhost or HTTPS.

The same starting mix applies to every biome, seed and world. Other channels start at 0 dB with the extra low-pass off.

| F3 channel | Gain | Low-pass |
| --- | ---: | ---: |
| Leaves | −17.5 dB | 2.34 kHz |
| Water laps | +6.0 dB | Off |
| Seed pods | −6.5 dB | Off |
| Rock resonance | +6.0 dB | Off |
| Raindrops | −4.5 dB | 1.70 kHz |
| Engine tones | −12.0 dB | Off |
| Rotor wash | −11.5 dB | Off |
| Footfalls | −10.0 dB | 2.41 kHz |

Listen to **Footfalls** with **Shoe scuff** for the whole boot sound. **Cave rumble** controls the low background layer. The echo follows each local sound, so soloing **Footfalls** inside a chamber also lets you hear its reflections.

## Tour the seven habitats

Open [Aether Rift at night](http://127.0.0.1:5173/?world=aether&seed=71403&hour=22&day=0&weather=Clear). Press **U**, choose a habitat under **Field notes**, then press **U** to return to the world. The atlas plots a course with an elevation, and the lower left HUD identifies the current region. Pins are viewpoints. Check the terrain and canopy before descending.

- Start with **Luminous Marsh**. Approach across the lake and look for ripples along the bright banks. Fly low to leave a wake. Land clear of the lantern trees and walk through the grass.
- Visit **Viridian Expanse** to watch star blooms open at night. Try **N** to compare lighting and **L** for the torch. Night halos are available on Balanced and Ultra. Economy retains the luminous plants and trails.
- Head to **Ember Fields** for copper Sail Trees, **Glasslands** for translucent sedges and **Violet Highlands** for braided Ironwoods. **Bleached Peaks** gives a view across the island.
- To reach **The Undergrowth**, fly south beyond the rim first. Descend in open air and follow the pin back underneath, watching for rock overhead. At the default seed aim for about −295 m and look up. The hanging groves are soft scenery. Use **F**, then **0** and aim directly at one to clear it. **Ctrl+Z** undoes the edit.

[Highlands](screenshots/stage49c/highlands.jpg) · [Star blooms](screenshots/stage49c/flowers.jpg) · [Marsh](screenshots/stage49c/wetlands.jpg) · [Inverted grove](screenshots/stage49c/roots.jpg)

## Explore the alien forests

[Start in clear afternoon light](http://127.0.0.1:5173/?day=0&hour=15.75&weather=Clear). Aether Rift is the default, including links with just a seed. A seed changes local terrain detail, planting and species mixes. The major peaks, lake and launch site still follow a shared layout.

Press **F** for free camera, **WASD** to travel, **E / Q** to climb or descend, **Shift** to boost and **F3** for coordinates. For seed `71403` try these views. **R** takes you back to the aircraft.

| Eye position X, Y, Z | Look for |
| --- | --- |
| −236, 78, −628 | Face northwest for [Crown Spires](screenshots/stage49a/wild.jpg), then turn north across the lake. Look down for [fan rosettes and copper grasses](screenshots/stage49a/meadow.jpg). |
| −490, 9, −366 | Look up into [Lantern Trees](screenshots/stage49a/lantern.jpg) with amber pods at the water's edge. |
| 161, 89, −1152 | Look north at a [Helix Pine](screenshots/stage49a/helix.jpg) among the trailing fronds of [Veil Trees](screenshots/stage49a/veil.jpg). |
| −476, 195, −947 | Look straight down at the [canopy](screenshots/stage49a/canopy.jpg). |

Press **0** and aim at a tree to identify it. Click to fell it, **Ctrl + Z** to restore it, then **T** to put the tool away. Clearing persists in the current world.

## Fly beneath Aether Rift

Open [Aether Rift locally](http://127.0.0.1:5173/?world=aether) or press **H → World → Aether Rift**. Changing worlds reloads the page. Wait for saves to finish first. To return to an older basin save, select **Kestrel Basin** and use the original seed, browser profile and site. Terrain, rock cuts, paint, removed objects, outposts and field notes are separate for each world and seed. The blueprint library and control preferences are shared.

![The Peregrine under Aether Rift](screenshots/stage49/flight.jpg)

1. Click the scene, **E** to board, **M** for Relaxed if needed. Lift with **Space**. Fly south using **W** past the rim, brake with **X** near Z −1540 and descend with **Shift**. Stop before the small satellite rocks. The dash on the radar altimeter indicates open sky below the skids.
2. At about −540 m ASL, turn north and fly under the island. Watch for low rock spires. Try **N** for the night view and **L** for the searchlight. The aircraft stops descending at −806 m. **R** outside editing resets you and the aircraft to the launch pad.
3. To build, press **R** then **F** for free camera. In **U → Hangar shelf**, select the shelf in the field notes and resume. Fly south beyond the rim, descend with **Q** and follow the marker from below. Use **Space** to rise near X −236, Y −244, Z −1350. **F3** shows coordinates. The shelf is about 21 m overhead there.
4. Aim straight up. Press **8** to excavate or **B → Tab** and search for **Peregrine hangar**. With **Join** selected, find a broad ceiling within 26 m. Look for **Suspended hangar · Roof anchors** and place with **Enter**. The roof hangs on four columns and the deck stays level. A new bay faces south at zero rotation.
5. Return in the aircraft from the south. Use **K** if the gate is shut, hold **Q** for precision, move over the deck, **G** to land and **E** to step out. Press **U** to set a waypoint on the hangar marker.

[Field atlas](screenshots/stage49/region.jpg) · [South rim](screenshots/stage49/rim.jpg) · [Mineral veins at night](screenshots/stage49/night.jpg) · [Shelf waypoint](screenshots/stage49/atlas.jpg) · [Approach](screenshots/stage49/arrival.jpg)

### Dense outposts

**H → Balanced resolution** defaults to Adaptive. Sustained slow frames near construction or in an active cave can lower the internal scene resolution to 87%, 76% or 68%. The HUD stays sharp. **F3** shows the actual render dimensions and any reduction. Select **Native** to keep full resolution. Economy and Ultra have their own fixed scales.

## GitHub Pages

Pushing to `main` starts [Publish Frontier Skies](.github/workflows/pages.yml). GitHub Actions installs the locked dependencies on Node 24, runs the tests, builds with the project path `/Frontier_Skies/` and deploys only `dist/`. In GitHub Desktop use **Push origin** after committing. A failed test or build keeps the previous deployment live. The original Stage 4.6C source is tagged `stage-4.6c`.

To check a release locally, run `npm.cmd run build:pages` then `npm.cmd run smoke:pages` with Chrome installed. Run `npm.cmd run smoke:pages -- --live` after deployment to check both renderers against the public URL. Use `npm.cmd run build` to return to a root-path preview. Development always runs at the root.

## Use an outpost

Choose **B → Tab → Assembly** and place a furnished retreat or observatory, or furnish an existing build. Exit build mode with **B**. Walk up to an object and aim at it until the **E** prompt appears.

| Object | Controls |
| --- | --- |
| Chair, sofa or stool | **E** sits facing out. Look around with the mouse. **E**, **Space** or a movement key returns you to where you stood. |
| Bed or bunk | **E** opens a choice of one hour, eight hours, the next 06:00 or the next 18:00. Confirm to advance time and weather. The last wake time applies on reload unless you specify `?hour=`. |
| Locker, crate, cupboard or luggage | **E** opens [storage](screenshots/stage48/storage.jpg). Click a mineral sample or named case to move it between the pack and this container. Case labels are for organizing your own cargo. Removing a container makes its contents accessible from the pack at another container. |
| Shutter window | **E** fully raises or lowers the blinds. **[** lowers and **]** raises in 25% increments. |
| Map, atlas or terrain table | **E** opens the field atlas. Close it with **U**. |
| Weather station or radar | **E** shows [wind, cloud cover, rain and the next front](screenshots/stage48/weather.jpg). |
| Workstation or monitor | **E** opens [operations](screenshots/stage48/terminal.jpg). Locate aircraft replaces your waypoint with its current position. Use the hangar control to operate a nearby gate. |

Press **Esc** to return from a panel. In the Peregrine press **K** for the nearest hangar gate within 160 m. Check the message before flying through. Move clear of the doorway before closing. This control leaves pedestrian and blast doors alone.

Under **H → Footsteps**, adjust the walking sound independently of the main mix. It starts at 64% and remembers the setting in this browser.

## Light an outpost

Try [Kestrel Basin at 22:00](http://127.0.0.1:5173/?world=kestrel&seed=71403&hour=22&day=0&weather=Clear) or press **N**. Use **B → Tab → Lighting** for all sixteen adjustable lights and the wall switch. Airfield and tunnel lamps also stay in their original categories.

1. Aim at the underside of a roof or a broad rock ceiling for overhead fixtures. **R** turns long strips. For a sconce, switch, red light, spotlight or indirect wash, aim at the desired side of a straight wall. Aim down at a desk, table or shelf for the task lamp. Use a deck or the ground for the tripod and ground light.
2. Aim at a placed light and press **I** on foot, in free camera or in build mode. Adjust white temperature (1,800–8,000 K), intensity (10–300%) and range (2–20 m). Pick a swatch or custom colour. Moving the temperature slider restores white light. **Only after dusk** follows the sun. Preview changes live and choose **Apply** to save. **Esc**, **I** or **×** cancels.
3. For one room, aim at its wall switch, press **I**, choose a circuit and check **Link unassigned within 10 m**. This is a one-time action that can reach through walls and floors. Assign individual fixtures in their own inspector for finer control. Groups 01–12 are shared across the whole saved world. Pick a different number for a separate outpost.
4. Exit construction with **B**. On foot, press **E** within 10 m to toggle the targeted lamp or switch. All switches on one circuit act together. Switching the group back on leaves manually disabled lamps off. Removing the last switch restores local control. **F3** shows active lighting slots and the powered fixture count.

![Adjusting a copper pendant above the lakeside lounge](screenshots/stage46e/panel.jpg)

Lights keep full brightness through 220 m of viewing distance and fade out by 320 m. **Range** controls how far a fixture shines onto nearby surfaces. In dense outposts, up to 28 lights contribute at once, with four extra slots for transitions.

For a warm lounge, start with a 2700 K pendant over a coffee table, add a tripod by the window and put a sconce beside the bed. Try a cool blue wall wash in a hangar with red markers near the entrance. The [test scenes](STATUS.md) use separate temporary saves.

## Build a mountain hangar

Start locally with a [clear afternoon](http://127.0.0.1:5173/?world=kestrel&seed=71403&weather=Clear&hour=15.75&day=0) or [night mist](http://127.0.0.1:5173/?world=kestrel&seed=71403&weather=Mist&hour=22&day=0). These links set the conditions. Build your own site in the game. The test captures use a separate browser profile.

**Try the surface kit first.** In a clearing, press **F** for the free camera and look down. Use **B → Tab → Assembly → Peregrine hangar**. Allow 14 m across and 26 m from the approach threshold to the back wall. The door faces south at 0°. Use **R** to turn, **+ / −** to adjust height and **Enter** to place. Clear trees and large rocks first with **0** outside build mode. One undo removes the whole assembly if the site is clear. Each piece can also be edited separately.

**Fly in.** The bay starts open. Approach along the arrows with about 1–2 m of skid clearance above the deck. Brake with **X** before entering. Hold **Q** in either control scheme for fine movement. Stop over the H, press **G** to land and **E** to exit. On foot, look toward a door or jamb and press **E** to operate it. To depart, open the shutter first, board with **E**, hold **Q** and tap **Space** to lift, then back out with **S**.

**Excavate first if building underground.** Leave the aircraft clear of the dig. Existing terrain protection also blocks excavation near built pieces. Use **8** and press **K** to cycle the three construction cuts. Presets start on the nearest cardinal heading. Press **Shift + K** to follow your view to the nearest degree, or again to return to cardinal alignment. The floor stays level on a half-metre height grid. The cut starts 1 m behind you. Tap **Enter** for one cut or hold the mouse button to extend. **G** or changing size returns to manual shaping. **T** puts the tools away.

| Cut | Dimensions | Matching assembly |
| --- | --- | --- |
| Hangar | 16 m wide, 9 m high, 16 m long | Peregrine hangar. Allow a second overlapping cut for the approach on a steep face. |
| Passage | 5 × 5 × 8 m | Service passage, two 4 m sections per 8 m |
| Bore | Radius 3.25 m, length 8 m | Bore passage with a curved liner and level deck |

In **Join** mode, aim at the floor near the centre of a recent matching cut. The preview follows the cut heading. Use **G** for Grid or Free instead. Connect the first passage to the rear blast door and aim near the far end of each walkway to extend it. A shaft needs headroom above the 3.2 m hatch. Open the hatch with **E**, face the ladder and use **W / S** to climb or descend.

**Customize.** The Airfield and Tunnels tabs contain 29 individual pieces. Aim pad markings at decking. Choose a numeral with **[ / ]**, then **X** to update an existing number. **C** changes a direction sign's destination and **R** turns it. **E** switches floodlights, warning beacons and emergency lanterns outside build mode. Windsocks respond to wind. Leave room for the fabric to swing.

[Airfield catalogue](screenshots/stage46d/catalogue.jpg) · [Night approach](screenshots/stage46d/approach.jpg) · [Touchdown](screenshots/stage46d/landed.jpg) · [Bore passage](screenshots/stage46d/tube.jpg) · [Exact test coordinates](STATUS.md#recreate-the-mountain-site)

## Explore the mountain slopes

Open the [default seed in clear afternoon light](http://127.0.0.1:5173/?world=kestrel&seed=71403&hour=15.75&day=0&weather=Clear). Press **F** on foot, **E / Q** to climb or descend, **WASD** to move and **Shift** to boost. Use **F3** for XYZ. Try flying east to **(1320, 95, −839)** and looking southeast over the forest, or approach **(−766, 355, 543)** looking west and slightly up at the crags. **R** returns to the overlook.

The [woodland](screenshots/stage48/forest.jpg) mixes full spruce, high pines, slender firs and tiered crowns. Trees thin on steep ground and exposed shoulders. Loose stones favour sheltered pockets beneath cliffs. Steepening a bank or cutting through the surface can hide unsupported objects. Undo or restore the terrain to bring them back. **0** still controls explicit clearing. Older seeds keep their terrain, buildings and edits, with fewer naturally generated objects on slopes. A previously cleared object that no longer qualifies for natural placement stays absent when restored.

To see the [shoreline](screenshots/stage48/shore.jpg), fly to **(181, 3, 790)** and look southeast along the beach. Press **N** to check the [lake at night](screenshots/stage48/night.jpg).

## Paint the ground and clear a site

**9** opens Paint and **0** opens Clear on foot or in the **F** camera. Both are also in the **T → Tab** terrain palette. When using a tool, **Tab** opens its controls and **T** puts it away.

1. Face a nearby tree and press **0**. Aim at the trunk and click when it turns amber. Try the same with a boulder. **Ctrl + Z** puts it back.
2. For a larger site, press **G** for area clearing. Use the wheel to set the radius and **C** to cycle All, Trees, Rocks, Shrubs and Grass. The highlight and count show what will be cleared. Drag to clear a strip. Right click restores the selected category.
3. Press **9**. Choose a finish with **C** or **Tab**. Aether offers Jade turf, Red ash, Pearl sand, Amethyst and Basalt. Kestrel keeps Meadow, Earth, Sand, Gravel and Granite. Drag to paint a trail, or press **G** and click both ends for a straight path. Repeat for more segments. Right click erases paint or cancels a pending path.
4. To make an outpost, clear a site, use **3** to flatten it, then **T → B** to build. Use **9** again to finish the approach. Ground paint follows elevation edits. It does not change the height or fill holes.

### Paint with bioluminescence

Open **9 → Tab** and select a brush under **Bioluminescence · 3D**. **C** cycles through the seven patterns and **Shift+C** switches between ground and glow paint. Aim directly at terrain, including walls, ceilings and the island underside. Starting Paint underground selects a glow brush automatically if you had a ground finish selected. Use **L** to switch off the torch and see the result.

| Pattern | Appearance |
| --- | --- |
| [Tide moss](screenshots/lumen/tide.jpg) | Turquoise moss with uneven clusters of luminous dew |
| [Star bloom](screenshots/lumen/star.jpg) | Violet colonies with sparse, bright pinpoints |
| Ember veins | Threads of molten amber |
| Rose coral | Pink coral ridges |
| [Spore lace](screenshots/lumen/lace.jpg) | Yellow-green fungal branches and pearl-like spores |
| [Rift glass](screenshots/lumen/glass.jpg) | Fractured cobalt facets with icy blue seams |
| [Veil nebula](screenshots/lumen/veil.jpg) | Blue and magenta clouds scattered with warm stars |

Try layering 3% Veil nebula, 2% Rift glass and 1% Spore lace on the same patch of stone. [See the mix](screenshots/lumen/subtle.jpg).

**Mix a finish in one pass.** Open **9 → Tab**, choose ground or glow, then drag the [Pigment mix](screenshots/stage5h/recipe.jpg) sliders. They set relative amounts. Strength controls total coverage. To try [Moonlit reef](screenshots/stage5h/reef.jpg), start with Tide moss, add Star bloom and Veil nebula in roughly a 47 / 30 / 23 split, then try 2× pattern size, 45% points and 160% glow. Start with 3% strength for a subtle wash. The pictured chamber uses a strong 60% coat. **Reset** returns to one pigment and normal glow settings.

- **Y** picks up the active layer's mix, local strength and luminous settings under the reticle. Use **Shift + C** to change layers. Sampling takes the result of all the strokes there, so feathered edges and faint paint can differ from the original recipe.
- **Pattern size** blends between half, normal and double size. **Point density** affects the lights in Tide moss, Star bloom, Spore lace and Veil nebula. **Glow intensity** controls emission and nearby reflected colour. Each setting applies across the mix. A zero glow stroke still occupies paint coverage.
- Give the brush a name and click **Save**. Select the name to recall it, or **×** and confirm to remove it. Recipes and excavation presets belong to this browser and site. Painted surfaces travel with your world. Custom luminous settings require Stage 5H or later to reopen. Those exports use V3. V1 and V2 remain readable.

- Drag to follow a curved wall. **G** connects two clicks in a straight line up to 48 m. A line across open space shows only where it intersects terrain. Use shorter segments on uneven walls.
- **Wheel** sets a 1–8 m glow radius. **Shift + wheel** adjusts strength in half-point steps up to 10% and five-point steps above it. The **9 → Tab** strength slider covers 0.5–100% in half-point steps for both ground and glow paint. **Alt + wheel** softens or hardens the edge. Select a glowing brush and right click to erase glow independently of ground paint. At full strength the eraser clears its whole footprint.
- Patterns emit in daylight and stand out in darkness. Nearby rock in caves picks up color. For illuminating a building, use the construction lights. Paint stays at its original 3D position if you later excavate or fill the rock.

[Glow palette](screenshots/lumen/menu.jpg) · [Painted chamber](screenshots/lumen/chamber.jpg) · [Seven-pattern gallery](screenshots/lumen/seven.jpg) · [Try Archipelago](http://127.0.0.1:5173/?seed=71403&world=aether-v2&type=archipelago&day=0&hour=12&weather=Clear). In the free camera use F3 and enter the cave near X 720, Y 206, Z −188 heading north. The screenshots show hand-painted test strokes. A fresh world starts unpainted.

![A painted trail in Kestrel Basin](screenshots/stage45c/path.jpg)

| Input | Paint · 9 | Clear · 0 |
| --- | --- | --- |
| Left mouse · Enter | Drag or stamp the selected material | Fell a tree, break a rock or remove a shrub. Drag in area mode |
| Right mouse | Blend back to the natural surface | Restore the nearest removed object within 2 m of the aim point, or restore an area |
| C or middle click | Cycle within the selected row | Cycle object filters |
| Shift + C | Switch between ground and bioluminescence | — |
| G | Free paint / two-click path | Single object / area |
| R | Round / square | — |
| Wheel or + / − | Ground 1–24 m · glow 1–8 m | Enter area mode and set radius 1–20 m |
| Shift + wheel · Alt + wheel | Strength · inner core hardness | — |
| Ctrl + Z / Y | Undo / redo | Same 64-stroke landscape history |
| Esc | Cancel an active stroke or pending path | Cancel an active area stroke |

Both tools reach 96 m along the aiming ray. Clearing works up to 40 m horizontally. Ground paths can span 200 m. Inside a tunnel use **9** for glow or **8** to excavate. Painting bare materials suppresses grass and flowers. Erasing paint reveals the underlying cover unless it was cleared separately. Clear removes generated trees, loose rocks and undergrowth. Mineral specimens, landmark formations and terrain itself remain in place.

Wait for **Saved locally** on release. Paint and clearing share one per-seed record, separate from height, excavation, outpost and survey saves. Restoration checks for the pilot, aircraft and buildings. Move clear or remove conflicting parts first. If one object blocks undo, right click in area mode to restore only the safe objects. **7 · Restore** affects elevation only.

[Material controls](screenshots/stage45c/materials.jpg) · [Tree selection](screenshots/stage45c/aim.jpg) · [Before clearing](screenshots/stage45c/before.jpg) · [After clearing](screenshots/stage45c/after.jpg) · [Finished cabin](screenshots/stage45c/aerial.jpg) · [Forest landing](screenshots/stage45c/landing.jpg)

## Dig a tunnel

Move away from the aircraft and find a steep hillside, or use **T → 2** to dig a pit first. Stand at its bottom and face a wall with several metres of rock above you. **Lower** moves the entire surface down. **8 · Excavate** cuts only the rock inside the brush.

1. Press **8** on foot or in the **F** camera. Turn on the torch with **L**.
2. For a walking tunnel, keep the default 2.5 m radius, aim straight ahead at eye height and press **G**. Hold left click. The first cut sets the elevation and leaves a flat floor under a rounded roof.
3. Walk forward with **W** as the face recedes. Turn to branch. If the face goes beyond 96 m, release, move closer and start another stroke. Tap **G** again to follow your aim for a slope, shaft or ceiling cut.
4. Increase the radius to open a chamber. Press **T** to put away the tool and **B** to place a foundation or path lights. Return to **8** whenever you want to resize the chamber.

![First-person view of a level bore through a pit wall](screenshots/stage45b/portal.jpg)

| With Drill selected in Excavate | Action |
| --- | --- |
| Tab | Open the tool palette and sliders |
| Wheel | Change radius from 1 to 8 m |
| Shift + wheel or + / − | Adjust depth into the wall per stamp in 0.25 m steps, up to three quarters of the radius |
| Left click or hold · Enter | Apply once or drill continuously with the mouse. Enter gives one stamp |
| Right click or hold · R | Use the opposite operation temporarily or switch between cut and backfill |
| G · C | Toggle level bore or set a new level on the next cut |
| Ctrl + Z / Y | Undo or redo up to 64 excavation strokes, separate from surface history |
| Esc · T | Cancel the current stroke if safe or leave the tool |
| F3 | Check excavation blocks, mesh updates, overhead cover, skylight and shelter near a cut |

**Resize a furnished tunnel.** Use **8** and aim at the rock. Scroll to adjust radius and click to widen the wall. For a higher roof, turn level mode off with **G** and aim up. **K** cuts also work through an existing build. [Before](screenshots/stage5e/floor-finished.jpg) · [After widening](screenshots/stage5e/tunnel-wider.jpg). Pieces stay in place even if you remove their supports. An inset floor can become visible as you remove the surrounding rock.

Backfill and finishing brushes skip rock additions close to placed objects. **Ctrl + Z / Y** can restore the original tunnel around existing pieces. Move a newer piece first if undo would bury it. The surface tools still reserve built footprints.

Backfill restores excavated material within the original or sculpted hillside. Step clear before filling or undoing a cut. Small bores can be too tight to enter. The free camera can inspect them. If you return to foot where there is too little headroom, you reappear on the upper surface. Lake level limits excavation in Kestrel Basin. In Aether Rift, you can also cut upward through the underside. Launch sites, landmarks and parked aircraft reserve their footprints even when digging below them.

Release to save. Wait for **Saved locally**, then use the same browser profile, host, port and seed when you return. The pilot resets on reload, so mark your entrance with an atlas pin or lights. **Restore** in the surface palette leaves excavation data alone.

### Smooth a wall or cut a room

Under a rock ceiling, **4** opens rock Smooth and **3** opens rock Flatten directly. On the surface those two tools in Terraform still edit the height field. Use **8 → Tab** for the six excavation brushes anywhere, including at the mouth of a tunnel. Pick a brush and return with **Tab**. **[ / ]** or middle click cycles brushes while excavating. **8** goes back to Drill.

| Brush | How to use it |
| --- | --- |
| Smooth | Aim at rough excavated rock. Hold left click and sweep across it. Roll the wheel for radius and Shift + wheel for strength. Start with a radius just wider than the imperfection. |
| Polish | Use light passes on small ridges. Right click or **R** switches between Smooth and Polish. These change the rock geometry and leave its mineral texture intact. |
| Flatten | Aim at a good reference patch. Press **C** to pin that plane across several strokes. Sweep the target over nearby irregularities. Mint shows rock to cut, amber shows hollows to fill. **C** or right click releases the pin. Without a pin, each held stroke keeps its starting plane. |
| Box | Wheel changes width, Alt + wheel changes height, Shift + wheel changes length. **Level** places the floor 1.73 m below eye height. Look straight ahead when starting a walkable corridor. |
| Cylinder | Wheel changes radius. Shift + wheel changes length. Use **Vertical** and look up or down for a round shaft. |

**G** cycles alignment for Box, Cylinder and Flatten. **Aim** follows your view, **Surface** follows the local rock normal, **Level** points horizontally for a passage or upright wall, and **Vertical** is useful for floors and ceilings. For a precise slope, choose **Custom** in the palette. Heading runs clockwise from north. Positive elevation points up.

On Flatten, **+ / −** or Alt + wheel moves the plane by 10 cm. Positive values cut deeper. Shift + wheel adjusts strength. Work in small steps on deep hollows or thin partitions. If one side of the brush has no air or the other has no backing rock, that part of the plane is skipped.

Box and Cylinder show the volume outline and the footprint on the rock. Click or press **Enter** once, or hold to extend a straight passage. Each segment overlaps the face by 0.5 m. Release to change direction. Right click backfills one segment. **R** reverses the primary action. Red means the cut is blocked. Step back before filling and finish the rock work before installing fixtures.

In free camera, use **E/Q** for vertical movement while excavating. Ctrl is reserved for history. All six brushes share excavation history and automatic local saving. **Ctrl + Z / Y** reverses or reapplies one stroke. **Esc** during a stroke cancels it when safe. A reload restores the shape and resets the active brush.

**X** alternates between the last cutting and finishing brushes. **Z** pins a manual brush to one spot while you move around to inspect the cut. Click to apply, then press **Z** to release it. This is separate from **C** on Flatten, which sets a working plane. Save and recall [named brush settings](screenshots/stage5h/rock-tools.jpg) in **8 → Tab**. Pins and world positions stay out of saved brushes. The HUD counts pending mesh sections during large edits.

![A rectangular passage with a cylindrical extension and daylight shaft](screenshots/stage45e/side.jpg)

[Brush controls](screenshots/stage45e/angles.jpg) · [Rough wall](screenshots/stage45e/rough.jpg) · [After smoothing and polishing](screenshots/stage45e/rounded.jpg) · [Plane preview](screenshots/stage45e/plane.jpg) · [Flattened wall](screenshots/stage45e/flat.jpg)

### Light and shelter underground

Try [fixed noon](http://127.0.0.1:5173/?world=kestrel&hour=12&day=0&weather=Clear) in a persistent **8** tunnel. Daylight falls away with distance from an opening. Switch **L** off and back on to see how much reaches the face. Listen for the change in footsteps and drill sounds as you walk from a narrow passage into a larger space.

- To make a skylight, clear an area away from buildings, leave **G** level mode, aim straight up and hold left click until the tool breaks through. Step aside and use **J** to choose Rain. Allow about six seconds for the weather to change. You should see drops inside the opening while the rest of the passage stays sheltered. Occasional drips from the rock can occur even in clear weather.
- To hang a light, finish digging, put the tool away with **T**, then choose **B → Tab → Ceiling light**. Use **G** in construction to select **Join**. Aim up at a broad area until the preview says **Rock ceiling**, then click. Rotate the bar with **R** if space is tight. Exit with **B**. On foot, aim at the lamp and press **E** within 10 m to switch it. Path lights mark the way back.
- Near excavations, **F3** shows the vertical distance from the local ceiling to the upper surface. The sky and shelter percentages estimate how much outdoor light and sound reach you. These values depend on the openings nearby. Lamp placement and switch state save with the outpost.

![Noon light entering a shaft beside the underground work area](screenshots/stage45d/sun.jpg)

[Rain through the shaft](screenshots/stage45d/shower.jpg) · [Torch](screenshots/stage45d/torch.jpg) · [Rock ceiling placement](screenshots/stage45d/mount.jpg) · [Lit survey desk](screenshots/stage45d/return.jpg)

## Shape the landscape

Press **T** on foot or in the **F** free camera. Move away from the parked aircraft and aim at nearby land. For a first project, raise a ridge, use **C** on its crest, then choose **3** and stamp a level pad. Choose **5**, click the pad and then click the valley floor to grade an approach. Exit with **T** to build or board. **T** still cycles Classic assistance when flying.

![Shaping a slope above the test meadow](screenshots/stage45a/earthworks.jpg)

| In Terraform mode | Action |
| --- | --- |
| Tab | Open the terrain palette, adjust sliders or visit the bore study |
| 1 through 7 | Raise, Lower, Flatten, Smooth, Grade, Terrace, Restore |
| Left click or hold · Enter | Apply a stroke or one stamp. Grade takes two clicks up to 120 m apart |
| Right click | Reverse Raise or Lower, cancel a pending grade, Restore while smoothing, or Smooth with other tools |
| Wheel · Shift + wheel · Alt + wheel | Radius from 2 to 32 m, strength, hardness of the inner core |
| R · G | Switch round or square footprint and toggle 4 m grid snapping. Grade always has rounded ends |
| C or middle click · + / − | Sample a level, then adjust by 0.5 m. Terrace uses + / − to adjust step height |
| Ctrl + Z / Y | Undo / redo up to 64 terrain strokes in this session |
| Esc · T | Cancel an active stroke or pending grade. T leaves terrain mode |

Flatten and Terrace remember a shared elevation. The first stamp takes a sample automatically if needed. The preview shows amber cuts and teal fills for Flatten and Grade. Red marks protected areas. The side panel estimates cut and fill in cubic metres. Restore blends toward the generated surface. Use full strength at the brush centre for an exact reset.

The surface saves automatically on release, separately from the journal and outposts. Wait for **Saved locally** before closing. Use the same browser, origin and seed. **Session only** or **Save failed** means changes may disappear on reload. Restoring every changed sample clears the saved terrain record. Trees and rocks follow ground elevation. They currently keep their original horizontal positions.

### Inspect the underground prototype

Choose **8 → Tab → Preview meadow** for a guided look. **I** cycles between the opening, shaft and chamber. Turn on **L** for the torch. Move slowly with WASD and E / Q, or hold Shift to speed up. **V** returns to your previous position. To study a different site, aim at a clearing above 21 m with gentle relief and press **V** in Terraform mode. The bore follows the nearest cardinal heading.

This temporary 32 × 32 m patch has an actual floor and ceiling. It is for free-camera inspection only. It disappears on exit, has no collision and never changes the saved surface. Use **8** for a persistent tunnel you can walk through. Use **9** and **0** for landscape edits after leaving the study.

## Chart the basin

1. Press **U** on foot or in flight to pause and open the field atlas. Click a question mark or any point on the map, then press **U** again. Follow the arrow under the compass. The readout gives a bearing from north and horizontal distance. Check the terrain along the way.
2. Fly low over the site or walk up to reveal its field notes. For a short first trip, try the signal on the south shore north-east of the overlook. The atlas also shows built decks, pads and your parked aircraft when you move away from it.
3. In the notes, select **Locate** next to a mineral. Land in a clear area, leave the aircraft and walk within about 5 m of the deposit. Press **Q** outside build mode to record a specimen. Each site has one optional sample. The deposit stays in the landscape and building remains free.
4. Drag the chart to pan and use the wheel or **+ / −** for zoom. Click the magnification to fit the basin or the target to centre on the pilot. Right-click or choose **Clear** to remove your pin. **Signals** hides undiscovered sites on the map. No objectives are required.

The journal, samples and single waypoint save automatically per origin and seed in IndexedDB. Use the same browser, host and port to revisit them. Check the atlas footer for save status. A reload resets the pilot, vehicle, weather and clock. Use **R** to recover the pilot and vehicle without clearing discoveries or builds.

[Atlas](screenshots/stage4/notes.jpg) · [Mineral seam](screenshots/stage4/seam.jpg) · [Greywater Arches](screenshots/stage4/arches.jpg)

## Time, wind and weather

A day takes 48 minutes by default. In **H**, pick 24 or 6 minutes for faster travel through the day, or **Fixed** to hold the light. The hour slider and **N** still work. Weather changes independently. **Auto** begins clear and brings new conditions every few minutes. **J** cycles weather choices. A manual change takes about six seconds after resuming. The HUD arrow shows where the wind blows relative to your heading. Direct flight allows more drift. Stabilized and Relaxed compensate strongly near hover, and **X** brakes against wind.

Try [a rainy flight](http://127.0.0.1:5173/?world=kestrel&weather=Rain&hour=16&day=6) or [a fixed sunrise](http://127.0.0.1:5173/?world=kestrel&hour=7&day=0&weather=Clear). URL values for `weather` are `Auto`, `Clear`, `Clouds`, `Rain` and `Mist`. Values for `day` are `48`, `24`, `6` and `0`. Shelter under a roof to hear the rain change. Look for a sweeping beacon near the eastern tarn at dusk.

[Storm cockpit](screenshots/stage4/rain-cockpit.jpg) · [Dawn](screenshots/stage4/sunrise.jpg) · [Skerry Light](screenshots/stage4/beacon.jpg)

## Build an outpost

1. Step away from the aircraft. Press **B** on foot, then **Tab** to open the field kit. Pick a finish and a part. **F** also lets you build from the survey camera. Stay close enough to aim at the ground.
2. For an instant base, choose **Survey cabin** and aim at a clearing. Teal means clear. Red shows the reason construction is blocked. **R** turns the entrance and **+** raises the foundation on a hillside. Click to build. The cabin is an assembly of individually editable parts.
3. For a connected outpost, place a **Landing pad** first in an open meadow. Leave 18 m clear on the cabin side. With **Survey cabin** selected in **Join**, aim at that pad edge with zero height offset. The preview adds a level walkway, railings and a door facing the pad. Aim the main entrance uphill for a shorter ramp. Raise the pad first if the cabin would be below ground.
4. Press **B** to leave construction. Walk up the ramp and press **E** to open the door. Look directly at a ceiling fixture or path light and press **E** to switch it. Try **N** at the outpost. For touchdown, hover over the centre of the H, check clearance with **B** in flight, then press **G**.

[Outpost](screenshots/stage3/outpost.jpg) · [Catalogue](screenshots/stage3/kit.jpg) · [Preview](screenshots/stage3/site-ghost.jpg) · [Interior](screenshots/stage3/inside.jpg) · [Night](screenshots/stage3/outpost-night.jpg)

### Architectural kit

**B → Tab** opens the [field kit](screenshots/stage46c/gpu-home.jpg). Browse categories or type a search, then click a thumbnail or press **Enter** for the first match. The kit includes 52 architectural components, 100 standard furnishings, seven discoverable decorations in Veyra and five assemblies. The first nine shortcuts are unchanged.

**Try the [lake house](screenshots/stage46b/gpu-exterior.jpg)** on a clear shore. Allow 12 × 12 m plus 4 m for the entry ramp. Rotate the terrace toward the view. The assembly places as one undoable edit. Its doors, decking, trusses, skylights and other components remain editable. For the pictured site use [seed 71403](http://127.0.0.1:5173/?world=kestrel&seed=71403&hour=9.3&day=0&weather=Clear), **F** and **F3**, aim straight down at X 180, Z 791 from about 17 m up, leave rotation at 0°, choose Ochre trim and press **+** three times. A fresh world starts without the house.

- **Finishes** — Choose Outside / Top, then Inside / Below for a second material. Choose clear or smoked glazing, a tint and trim. Selections carry over in the current session. Factory uses the part's original finish on that side. Reset clears all overrides. Only applicable surfaces change. Pad markings, hardware and lights keep their special finishes.
- **Remodel** — Choose a matching part and aim at the existing one. **X** applies the selected specification to that part, including defaults. For example, swap a wall for a shutter window with [fieldstone outside](screenshots/stage46b/gpu-stone.jpg) and [ceramic inside](screenshots/stage46b/gpu-ceramic.jpg). Look at the window on foot and press **E** to raise the shutters.
- **Profiles** — In Join, aim a diagonal wall at a triangular tile or a curved facade at a radius deck. A second triangle completes the square. Aim at a corner for wraparound glass. Stack quarter and half walls. Aim cladding or trim at a wall and use **R** twice to flip sides.
- **Roofs** — Place a pitched or alpine roof above a deck. Aim a gable at the near or far end of the roof to match its pitch. Target the same roof with a ridge cap, eaves or suspended ceiling. Join a raised floor to the deck below.
- **Roof access** — Aim a floor hatch at a full-height wall for an upper landing. Aim a ladder at the hatch frame to fit down to the next floor. **R** turns the climbing lane. Exit construction and press **E** to open the hatch. Face the rungs and hold **W** to climb, release to hold, or back down with **S** while facing the same way. Look down and press **E** from solid decking to close it.

**Try a curved bay** — Place two foundations side by side. Extend both front edges with Radius deck. Turn one arc until their straight sides meet in the middle, then join a Curved facade to each. Select Radius deck again and aim at each facade for a matching roof. See the [pavilion](screenshots/stage46b/gpu-round-east.jpg) and its [interior](screenshots/stage46b/gpu-round-view.jpg).

### Furnish a room

**Start with a complete building.** In **B → Tab → Assembly**, choose [Furnished retreat](screenshots/stage46c/gpu-retreat.jpg) (12 × 12 m), [Observatory](screenshots/stage46c/gpu-observatory.jpg) or [Workshop](screenshots/stage46c/gpu-workshop.jpg) (both 8 × 8 m). Each needs up to 4 m extra for the approach. Try the lake house site above with factory finishes. Rotate with **R**, place with a click, exit with **B** and open the door with **E**. A single undo removes the entire placement. Each item can be edited separately. New worlds start empty.

**Decorate your own space.** The second row in the catalogue has Home, Galley & bath, Research, Industrial, Personal and Decor. Hover for dimensions in metres (width × depth × height). Factory preserves the original fabrics and finishes. Try Primary, Secondary, Tint and Trim on compatible details. Select the same object and use **X** to refinish it.

- Aim at level ground or a floor. Put rugs down first, then add furniture on top. **G** switches between Join (5 cm spacing, 1 cm for small items), Grid (25 cm) and Free (1 cm). **R** turns a freestanding item by 90°. **0** clears any height offset.
- Try a Writing desk and an Enamel mug. Aim down at the desktop, or look between the boards of a Bookcase to place Reference books on a specific shelf. A red preview explains missing support or insufficient clearance.
- Aim a print, curtain or instrument panel at a straight wall or window. It faces you automatically. Move the reticle to set its height.
- Remove loose items before removing their support. Clear the lid before opening a hatch. Right-click or **Delete** removes the targeted part. **Ctrl + Z / Y** undo and redo. Wait for **Saved** before reloading. See [Use an outpost](#use-an-outpost) for working furniture and equipment.

### Edit a group

In **B**, aim at a workbench and press **Alt + V** to include its tools. **V** toggles one piece and **Shift + V** follows connected structures. Press **Tab** to [filter the selection](screenshots/stage5h/finish.jpg) by piece type. **Keep in selection** narrows the group. To replace finishes, tick only the surfaces to change, pick materials on the right and apply. **P** still repaints all channels. **Ctrl + Z** reverses a whole edit.

**M** moves a selection and **Ctrl + D** copies it. Point at a piece and press **X** during the preview to match its heading. In **Join**, aim near a matching square deck edge to connect a group at the same height. Furniture needs even support across its footprint. For a group of small props, aim down at a worktop big enough for all of them. **Z** holds the target while you adjust with arrows. **Shift + Enter** or **Shift + click** places a copy and keeps another ready. **Enter** places the last copy and **Esc** cancels the preview.

In [Blueprints](screenshots/stage5h/plans.jpg), search by name, piece or category, rename cards and star your favourites to bring them to the front. **Favourites only** filters the list.

### Copy a furnished outpost

1. Press **B** and **Tab**. In **Assembly** choose the Observatory. Use the free camera (**F**) to look down at an open site and place it with **Enter**.
2. Aim at the building and press **Shift + V**. Check the selection count and cyan corners. Connected parts include furnishings and nearby trim, so this can pick up a neighbouring structure. Use **V** to adjust the selection one piece at a time.
3. Press **Ctrl + S**, enter a unique name and press **Enter**. **Tab** returns to the world. Clear the selection with right-click. For an immediate copy without saving, use **Ctrl + D** instead.
4. At the new site choose **Tab → Blueprints** and click a card. **R** turns the assembly. Use **+ / −** to fit it to the ground. A red preview explains what blocks placement. Confirm a green preview with **Enter**. **Ctrl + Z** undoes the entire placement.

[Blueprints](screenshots/stage46f/library.jpg), favourites and hotbar assignments are shared by seeds within this browser and origin. Your built world is saved separately. Deleting a blueprint leaves placed copies intact. Multi-piece copies allocate unused circuits from the twelve available. A single duplicated fixture keeps its circuit. Terrain, vegetation and excavation stay at the original site. Check approach ramps after copying onto a different slope.

### Freeform construction in a cave

- **Fill to a curved rock wall.** In **B → Join**, aim just inside the last floor edge and extend it as usual. A Floor, Triangular floor, Radius deck or Raised floor can slide into the rock when part of its top is exposed in the excavation. The hidden section remains intact if you dig farther later. Fully buried floors and overlaps with other construction are still blocked.
- **Fit a door to an existing tunnel.** Press **B**, pick a door in **Tab** and tap **G** until the panel reads **Free**. Aim at the floor and press **Z** to pin the centre. Look along the passage and press **Shift + R**. The door now spans the passage. Use the brackets, arrows and height controls to fine-tune it, then press **Enter**. Clear rock around the frame if the preview stays red.
- **Lay flooring at an angle.** Place the first Floor in Free, then tap **G** once to return to Join. Keep Floor selected. Aim just inside an edge or at the bare ground where the next tile's centre should be. Join takes the existing tile's heading and height, including any lift you gave the first tile. No foundation is required. For walls and doors aim at the deck edge. Aim near the end of a wall to pivot the next panel at the joint.
- **Line a new bore.** Face the route, use **8** and cycle **K** to Bore. Choose **Heading** with **Shift + K** if needed. Check the displayed degrees, excavate with **Enter**, then exit with **T**. In **B → Join**, choose **Bore passage**. Stay at the entrance so the raised deck clears your feet. Aim at the floor near the middle of the cut. Build when you see **Excavation centre**. Extend from the deck ends. Cut guides last while the excavation is in the current undo history. The liner, its connections and the rock edits survive reload.

[Pinned preview at 37°](screenshots/stage5d1/pin.jpg) · [Cave room](screenshots/stage5d1/cavern.jpg) · [Hangar](screenshots/stage5d1/parked.jpg) · [Bore passage](screenshots/stage5d1/tube.jpg)

### Build controls

| Input | Action |
| --- | --- |
| B · Tab | Toggle building · open or close the catalogue |
| Wheel · 1–9 | Cycle parts · select a hotbar slot. In the catalogue hover a tile and press a digit to assign it |
| Catalogue | Filter by fit or category. Click the star or right-click to toggle a favourite |
| V · Shift + V | Toggle one target · add its connected assembly. With a selection, left click toggles a piece and Delete removes the selection |
| M · Ctrl + D | Move · duplicate the selection or aimed piece. Right-click or Esc cancels without removing originals |
| Y or middle click · P | Sample the target and its finishes · repaint the target or selection. For a group, adjust materials in Tab and return with Tab |
| Ctrl + S | Name and save the selection or target. Choose a saved design in Tab → Blueprints |
| Z · arrows · Shift | Pin or release the preview · nudge 5 cm relative to the camera, automatically pinning. Shift reduces nudge and + / − to 1 cm |
| [ / ] | Turn parts, prefabs, selected groups and blueprints 15° either way, or 1° with Shift. Mounted lights and wall art follow the wall. Brackets on individual number markings select digits |
| Shift + R | In Free or Grid, match the current view heading to the nearest degree. For groups, set the rotation relative to the captured layout |
| Left click / right click | Place preview / remove the piece under the reticle. Enter / Delete also work without mouse capture |
| R · C | Turn 90° · cycle Ember, Glacier, Ochre and Juniper trim |
| + / − · Shift + wheel · 0 | Adjust height in 20 cm steps · reset height, pin, nudges and fine angle with 0. Selecting a part resets height and rotation |
| G | Cycle Join, Grid (1 m) and Free (5 cm precision) for architecture. Furnishings use finer spacing as described above |
| I | Adjust the targeted light or switch. Use E on foot to operate it after leaving construction |
| X | Replace a compatible target or repaint it using the current finish. Select a wall, window, doorway, sliding door or rail to swap between those types |
| Ctrl + Z / Ctrl + Y | Undo / redo up to 100 construction edits this session. Ctrl + Shift + Z also redoes |

### Build by hand

Start with a foundation. In **Join**, aim a floor or platform at an edge to extend the 4 m deck. A wall, window, railing or entrance uses that same edge. Target the end of an existing panel to continue the row, then **R** pivots the next panel around that joint. A roof above a deck or wall leaves one 3.2 m storey. Aim a ceiling light at the deck or underside of the roof.

Aim a ramp at the entry edge to fit it down to terrain. For an upper landing, point stairs at another edge and place a floor by aiming at the stairs. Aim a column at a deck corner to support the next storey or press **R** to extend down to terrain or another deck. **Grid** and **Free** bypass connections for custom layouts. Creative mode allows cantilevers and unsupported spans. There are no resource costs or structural failures.

**Saving** happens automatically after edits, including changes to doors and lights. Watch the save indicator before closing the tab. Buildings live in this browser's IndexedDB for the same site origin, generation version, region and seed. Changing host, port, browser profile or seed shows a different world. Clearing site data removes builds. Use one tab per world. If storage is unavailable the kit shows **Session only**. Player and aircraft positions reset on reload. **R** outside the editing modes resets both without removing outposts.

## Relaxed flight and night exploration

Press **M** at any time or choose **Flight controls → Relaxed** in **H**. Classic is the initial default. Your browser remembers this choice. In Relaxed, the mouse turns the aircraft and tilts the view. **W/S** moves forward and backward relative to where you look. **A/D** slides sideways. Release the keys to slow to a hover. **Space/Shift** controls height independently of where you look. Holding height does not follow rising terrain.

**N** switches between your last daytime and nighttime settings, initially 15:45 and 22:30. **L** toggles your torch on foot or the steerable searchlight in either aircraft view. Hold **B** to point the light down and inspect the landing site. The reported grade is the approximate local slope in degrees. **G** settles the skids onto uneven terrain up to about 30° if the airframe has clearance. Approach slowly, especially around rocks. Significant obstacles, trees, cliffs and water still block touchdown.

[Moonlit flight](screenshots/stage2/night-flight.jpg) · [Cockpit](screenshots/stage2/night-cockpit.jpg) · [Hillside landing](screenshots/stage2/slope-day.jpg)

## First flight in Kestrel Basin

Select **H → World → Kestrel Basin** for this route.

1. Click the landscape and press **E** to board. Hold **Space** for about three seconds to clear the trees. Release to hover. **V** switches between the chase view and cockpit.
2. Hold **W** along the initial 066° heading. Look for the large golden meadow just beyond the forest, about 1.1 km from takeoff. Release **W** and hold **X** as you approach its near edge. Allow roughly 100 m to stop from full speed in Classic and 40 m in Relaxed.
3. Hold **B** to look straight down. Line up the ten-metre circle using short **W/S** and lateral inputs (**Z/C** in Classic, **A/D** in Relaxed). For a clear site, press **G** to brake and descend, or release the brake and hold **Shift** for manual descent. Check the surface again below 110 m. Trees, rock, steep slopes and water can block landing.
4. Once grounded press **E**. Walk away, explore, then return within 11.6 m to board again. Try the second meadow southwest of the original launch area at heading 245° from the overlook.

## Aircraft controls

| Input | Action |
| --- | --- |
| E | Board nearby or disembark after touchdown |
| K | Operate the nearest hangar gate within 160 m |
| Space / Shift | Vertical takeoff and climb / descend |
| W / S | Forward thrust / slow and reverse |
| M | Switch Classic / Relaxed |
| A / D · Z / C | Classic turns with A/D and strafes with Z/C. Relaxed strafes with A/D |
| ↑ / ↓ · ← / → | Classic only · nose down / up · roll left / right |
| Hold Q | Precision translation in either scheme, 4 m/s horizontal target and 1.4 m/s vertical target |
| X · G | Hold air brake · engage or cancel assisted landing |
| V · hold B | Switch cockpit / chase · downward landing camera |
| Mouse | Look around and recenter in Classic · steer and look in Relaxed |
| T | Cycle Classic flight assist |

Classic offers three assists. **Stabilized** slows to a hover after releasing thrust. **Sport** turns and accelerates faster with more glide. **Direct** preserves momentum and reduces lateral and vertical damping. All three retain attitude stabilization. Pitch changes the flight path at speed. Landing assist cancels on new movement or attitude input other than yaw, or if the site becomes unsafe. At the region boundary horizontal movement stops. Turn back to continue. R resets both pilot and aircraft.

The cockpit keeps a faint motor vibration and cushions the final settling motion on touchdown. Mouse look stays direct in both flight modes.

Speed is horizontal km/h. Radar altitude (AGL) measures skid clearance over terrain, supporting decks or water. ASL is height above lake level. Vertical speed is in m/s. The amber bar indicates motor demand.

## Exploration and shared controls

| Input | Action |
| --- | --- |
| Mouse · WASD | Look and move. Deep water switches to surface swimming |
| Shift · Space | Run or boost · jump |
| F | Toggle free camera. It slides along solid surfaces by default. Return in open space to stand on the floor below |
| Backquote in free camera | Toggle slow travel. Set speed under **H → Movement & camera** |
| O in free camera | Toggle pass-through for inspection. Move clear of solids before switching collision back on |
| E / Q | Ascend / descend in free camera. Space also ascends |
| R | Outside build and terrain modes, return pilot and aircraft to the starting overlook |
| H · Esc | Toggle settings and controls · release mouse or close settings |
| U · J | Open or close field atlas · cycle weather |
| E on foot | Use the object in view, or board the aircraft nearby |
| Q on foot | Collect a nearby sample outside build mode |
| N · L | Switch day / night · toggle torch or aircraft light |
| K on foot | [Play the flute](#play-the-flute) · A through K for notes · Esc to put away |
| F3 · P | Toggle diagnostics and the sound mixer · toggle normal HUD |

**H** pauses simulation and exposes sound level, flight assistance, time, weather and graphics presets. Choose **Explore** to recapture the mouse. Leaving the ±2,048 m bounds resets the explorer. Free camera is available on foot. Each **F** session starts with collision on. **O** allows inspection through rock or walls and shows *No clip* on the HUD. Leaving free camera or resetting clears this override. The temporary bore study uses unrestricted movement inside its separate preview mesh. Reloading starts a new session.

## Verification

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run smoke
npm.cmd run smoke:flight
npm.cmd run smoke:relaxed
npm.cmd run smoke:build
npm.cmd run smoke:platform
npm.cmd run smoke:living
npm.cmd run smoke:survey
npm.cmd run smoke:terrain
npm.cmd run smoke:excavate
npm.cmd run smoke:landscape
npm.cmd run smoke:lumen
npm.cmd run smoke:lumen -- --recipes
npm.cmd run smoke:landscape -- gpu --recipes
npm.cmd run smoke:underground
npm.cmd run smoke:refine
npm.cmd run smoke:botany
npm.cmd run smoke:ecology
npm.cmd run smoke:architecture
npm.cmd run smoke:furniture
npm.cmd run smoke:infrastructure
npm.cmd run smoke:infrastructure -- gpu freeform
npm.cmd run smoke:infrastructure -- angled
npm.cmd run smoke:lighting
npm.cmd run smoke:creative
npm.cmd run smoke:facilities
npm.cmd run smoke:island
npm.cmd run smoke:geology
npm.cmd run smoke:mixer
npm.cmd run smoke:mixer -- --flute
npm.cmd run smoke:immersion
npm.cmd run smoke:worlds
npm.cmd run smoke:worlds -- recovery
npm.cmd run smoke:generation
npm.cmd run smoke:generation -- --ridge
npm.cmd run smoke:habitats
npm.cmd run bench:dense
```

The island smoke test exercises both renderers. It accelerates fixed physics ticks for the long descent and stages a separate approach to a saved suspended hangar. The dense benchmark uses an isolated 2560 × 1440 WebGPU profile, 10 furnished assemblies, additional lamps and a carved room. Append `-- native` to compare fixed resolution. Record the actual buffer dimensions alongside each frame sample.

The lighting check places fixtures through the catalogue, previews and cancels a tint, links and reloads a circuit, operates the switch on foot and checks dawn and dusk. It compares lit and unlit hangar frames and samples the light reaching the far side of a door. Append `-- gpu` or `-- gl` to test a single renderer.

The mixer check verifies isolation at the master, gain and filter persistence, monitor reset, pointer lock and WAV downloads. The immersion check measures the browser audio graph, compares shelter, stereo direction, weather and flight, and samples frame intervals in both renderers. Append `-- gpu` or `-- gl` to select one.

The furniture check generates every object, places the three furnished buildings from the catalogue, tests history, reloads each outpost and walks through its entrance. It checks worktop, wall and shelf placement, captures eye-level views and samples 120 frame intervals in the retreat. Append `-- gpu` or `-- gl` to target one renderer.

The facilities smoke test uses isolated profiles on both renderers. It checks daytime and nighttime reflections, footstep levels, seating, rest, storage, navigation, blinds, terminal and cockpit gate commands, then reloads and samples frame intervals. Append `-- gpu` or `-- gl` to select one renderer.

The architecture check uses an isolated Vite server and fresh Chrome profiles. It imports legacy records, places the lake house, walks through its door, changes both sides of a wall, reloads the save, operates the shutters and climbs through a new roof hatch. It records 120 exterior frame intervals per renderer. Append `-- gpu` or `-- gl` to check just one.

The geology check visits the southern belt, captures three lighting conditions, samples moving and stationary frame times and checks clearing, a foundation and a rock cut after reload. It exercises the atlas and the Peregrine landing controls on both renderers. Add `-- gpu` or `-- gl` to test one.

The botany check starts on the default island, compares streamed vegetation, tests terrain edits and verifies tree identification, felling, undo, redo and a saved removal after reload. It captures ground and aerial views on both renderers. Use `npm.cmd run smoke:botany -- gpu` or `-- gl` to limit the run.

The world management check creates isolated saves on two local origins, including a Pages-style subpath. It exercises the preview, construction, terrain edits, journal, backup, Continue, legacy records, transfer, invalid files, simulated quota failure and deletion safeguards. Set `$env:SURVEY_TUNING="1"` before `npm.cmd test` in PowerShell for the 140-case terrain control sweep.

The generation check uses isolated Chrome profiles to open V2 from the settings panel, copy a link to a simulated clipboard, navigate the atlas, build on an Elder and a landing site, reload a cave edit, switch seeds, take off and land. It captures each terrain type on WebGPU and repeats the core route on WebGL 2. Use `$env:SURVEY_SEEDS="Nova,1,Dawn,Rimward,0,-314"` before `npm.cmd test` in PowerShell to extend the seed sweep.

The habitat check visits all seven regions on Aether Rift, exercises the atlas, clears and reloads a hanging grove, switches lighting quality, checks water and grass trails and times four 120-frame views. Run `npm.cmd run smoke:habitats -- gpu` or `-- gl` for a single renderer. Browser tests use isolated profiles.

The Kestrel ecology check visits seven fixed camera positions, measures a stationary view and a moving traverse, checks placement angles, streams objects at different detail levels and checks collision and selection after sculpting and undo. Use `npm.cmd run smoke:ecology -- gpu` or `-- gl` for one renderer.

With the development server running, `node tests/day-browser.mjs` runs a separate 3½-minute dusk-to-dawn check in a fresh browser profile, including a pre-existing outpost at a landmark site.

The platform check uses an isolated Vite test server to compare small camera movements at 40, 100 and 200 metres and measure the horizon after a deck landing. The terrain check uses another isolated server for exact terrain contacts and camera poses. It exercises surface edits, underground geometry, landing, construction, reload, seed isolation and unavailable storage. The excavation check cuts into a pit wall, walks through the bore, checks collision, tests backfill and history, builds a lit chamber and verifies reload and seed isolation. The landscape suite tests material blending, grass suppression, object collision and removal, a cabin built on cleared land, a shaft through a trail, storage failure and reload. The underground check measures the rain mix and reverb, mounts and switches a lamp, restores the lit outpost and drills and seals a skylight. The refinement check measures the same wall after each finishing pass, checks the opposite surface, holds Ctrl during undo, verifies a box room, a round extension and a skylight after reload, and builds on the new floor. Other smoke tests launch a local preview and headless installed Chrome. They write screenshots and frame samples to `tests/output/`. Append `-- gpu` or `-- gl` to a construction, weather, terrain, excavation, landscape, underground, refinement or survey smoke command to check one renderer. Set `BASE_URL` to the root URL of a running server to test it instead. Run `npm.cmd run format` to format TS, CSS, HTML and tests.

See [current results](STATUS.md), [architecture](ARCHITECTURE.md), [roadmap](ROADMAP.md) and [asset credits](ASSETS.md).
