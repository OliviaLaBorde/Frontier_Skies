# Frontier Skies roadmap

**Current plan** · [Browser prototype and Godot direction](#browser-prototype-and-godot-direction) · [Music and the child’s flute](#a-shared-musical-language) · [Finding the next fragment](#finding-the-next-fragment)

| Stage | Objective | Status |
| --- | --- | --- |
| 1 · World and rendering | Deterministic wilderness, LOD terrain, trees and ground cover, lake, lighting, walking, free camera and diagnostics | Approved |
| 2 · Aircraft and flight | Peregrine XV-7, Classic and Relaxed controls, sloped landings, three cameras, pilot handoff, instruments, sound and manual night lighting | Approved |
| 3 · Modular construction | 17 parts, editable cabin, pad walkways, collision, lights, door controls, undo/redo and per-seed IndexedDB saves | Approved |
| 4 · Living environment | Day cycle, weather, wind, spatial sound, six landmarks, minerals, field atlas and persistent journal | Approved |
| 4.5A · Terrain tools | Persistent surface sculpting, local mesh refinement and a temporary volumetric bore study | Approved |
| 4.5B · Interactive volumetric excavation | Persistent 3D cuts and backfill, level bores, walkable chambers and underground construction | Approved |
| 4.5C · Materials and objects | Five paint finishes, paths, persistent tree and rock removal, filtered area clearing and restoration | Approved |
| 4.5D · Underground environment | Daylight through excavations, rock-mounted lights, rain shelter, dust, drips and spatial sound | Approved |
| 4.5E · Excavation refinement | Smooth, Polish, pinned planes, rectangular rooms and cylindrical cuts | Approved |
| 4.6A · Mountain ecology | Slope, support, treeline, scree and exposed rock | Approved |
| 4.6B · Architecture | 52 components, two editable assemblies, material library and searchable catalogue | Approved |
| 4.6C · Furnishing | 100 objects, surface placement and three editable furnished buildings | Approved |
| 4.6D · Infrastructure | VTOL hangars, landing aids and underground architecture | Approved |
| 4.6E · Lighting | Fixtures, local controls, switches and groups | Approved |
| 4.6F · Creative tools | Precise placement, selection and reusable blueprints | Approved |
| 4.8 · Interactive facilities | Functional interiors, instruments, remote controls, forest and shoreline detail | Committed locally |
| Aether Rift · Floating island | Separate playable world, underside flight and excavation, suspended hangars, dense outpost performance | Committed locally |
| 4.9A · Alien ecology | Default island, tree families, shrubs, grasses, ground cover and foliage materials | Approved · `c447e87` |
| 4.9B · Alien geology | Formations, mineral surfaces and suspended debris | Approved · `01a5d78` |
| 4.9C · Biomes and bioluminescence | Habitat transitions and nocturnal ecology | Approved |
| 4.9D · Procedural generation overhaul | Seven V2 terrain types, versioned seed links, natural tunnels and buildable Elders | Approved |
| 4.9E · World management | Continue, named saves, adjustable worlds, relief previews, backups and file transfer | Approved |
| 4.9F · Environmental immersion | Soundscapes, atmospheric detail, wind and downwash | Approved · `eef4b8d` |
| Before 5 · Creative follow-ups | Seven glow patterns, quieter aircraft, cockpit comfort and free-camera collision | Approved |
| 5A · Performance investigation | Frame diagnostics, controlled routes and hardware baselines | Approved |
| 5B · Graphics controls and draw distance | Independent Custom settings, Long views, Ultra at native and matched comparisons | Approved |
| 5C · Terrain, vegetation and streaming | Directional terrain updates, cached surfaces, intermediate crowns, shadows and visible water | Approved · `0e16162` |
| 5D · Construction, objects and lighting | Local batches, repeated furnishings, cave visibility and fixture shadows | Approved |
| 5D.1 · Freeform construction | Fine rotation, angled connections, cave cuts and aligned collision | Approved · `376e576` |
| 5E · Frame pacing and simulation | Timed input, bounded recovery, flight collision costs and adaptive resolution | Approved · `95ac0f4` |
| 5F · Loading, world management and recovery | Startup milestones, world photos, safe returns, backup rotation and favorite places | Approved · `e584bbd` |
| 5G · Movement and aircraft refinement | Gentle motion, fine free camera, landing and view transitions | Approved |
| 5H · Creative tools | Construction, terrain brushes and mixed paints | Ready for review |
| 5I · Interface and accessibility | Menus, readability, focus and quiet HUD | Planned |
| 5J · Environment and audio | Atmosphere, time and weather holds, adaptive audio | Planned |
| 5J.1 · Asset Workshop | Blender workflow, local GLB library and placement authoring | Planned |
| 5K · Controls and gamepad | Remapping, controller support and input hints | Planned |
| 5L · Stability and release candidate | Regression routes, performance and packaging | Planned |
| [6A · Veyra terrain](#6a--planetary-terrain) | Opt-in V3 world, lowlands, range, fracture faces and detached land | Approved |
| [6B · Historical geography](#6b--historical-geography-and-surface-evidence) | District placement, surface clues and a road across a fracture | First pass ready for review |
| [6C · Buried structures](#6c--buried-structures-and-protection) | Greenhouse, Gardener’s Residence, two tablets, three collectible designs and world reset | Playable |
| [6D–6G · Archaeology](#6--the-meridian-archives) | Sediment, precision tools, survey and archives | Planned |
| [6H–6J · The Meridian Archives](#the-twelve-sites-and-their-tablets) | [Collectible decorations](#collectible-decorations), horticulture, the remaining sites and ATLAS | First finds playable · full arc planned for Godot |

Free camera supports everyday exploration and an optional pass-through mode for inspection. Keep a separate authorization checkpoint after every stage.

## Creative direction

An independent explorer digs up a home and learns who lived there. Much later, on another fragment, they recognize the name on a recording because they remember the room. That moment of recognition is a design goal. Leave room for a player to spend an evening building a terrace, listening to the landscape or playing a flute they found in the ruins.

Build toward three player-made places in the same world. A warm timber and glass lakeside cabin should feel lived in. A remote summit observatory should work in snow and poor visibility. A concealed mountainside hangar should let the player fly in, park, walk through a furnished workshop and look back over the valley from the quarters above. Keep exploration voluntary, with no mandatory missions, combat, survival timers or resource grind.

For each pass, check the existing saves, terrain edits, flight and walking interactions it touches. Record fixed-seed gameplay screenshots, renderer, hardware and frame times. Profile furnished scenes and light counts as the catalogue grows. Keep assets local, track sources and licenses in ASSETS.md and preserve stable identifiers across additions. Large collections may need multiple review passes.

## Browser prototype and Godot direction

Use one island to find out which experiences hold up over repeated visits. The browser prototype is also a place for the creator to compose and listen in the world. Music, timbre and the space between sounds belong in the playtest from the start. The scope below takes priority over the longer feature lists in this roadmap.

### Before the playtest pause

The residence, greenhouse, two household tablets, collectible decorations and reset already work. Aim for roughly two to four hours of voluntary exploration. Let curiosity determine the pace. Stop adding sites when these questions can be tested.

| Next work | What the player can do | What we want to learn |
| --- | --- | --- |
| 1 · Finish the greenhouse | Find 03-A through 03-C, connect Mira’s research to the house and follow her lead toward the observatory. | Do the upward roots and floating leaf make a player curious about gravity? |
| 2 · Listen in Luminous Marsh | Try the tuned pods against the creator’s first music and an early playable flute sound. Give the other biomes their own sparse responses using the same synthesis tools. | Does it feel good to stay and listen? Can the player hear a place change with their eyes closed? |
| 3 · Veyra Transit Station | Follow the tracks through a wider dig, read 02-A and 02-B, compare the regional map with the broken landscape and find a trace of Tomas’s planned trip. | Does a long, shallow excavation feel different from entering a house? Does anyone remember the binoculars? |
| 4 · A second home | Excavate a different floor plan. Infer the resident’s work, hobbies and connection to someone familiar from a few ordinary possessions and a letter. | Can a room introduce a person before the player reads their name? |
| 5 · Journal and Moonveil | Revisit evidence under Locations, People, Archive, Collection and Timeline. Grow one recovered Moonveil in the decorated planter and see it flower after dark. | Do players connect records on their own and bring something home because it matters to them? |
| 6 · North Ridge Observatory | Uncover the child’s flute, play along with the world, restore the telescope, glimpse HELIOS and recover the next fragment’s coordinates. | Does the player want to linger at the summit and also know what lies beyond it? |

Keep the second home a small supporting site outside the twelve numbered locations. A photographer, teacher or retired railway engineer are possible residents. Choose one during story work. Let the journal show only recovered evidence, including when sites are explored out of order. The browser gardening experiment needs just one species, shelter, light and time. No upkeep penalty.

### When to pause

Play the five digs several times, including a fresh run without directions. Watch where digging becomes cleanup, which names people recall without prompts, what they choose to display and whether they seek out another lead after the observatory. Spend a quiet session playing the flute, then another just listening. If players hurry past a room or mute a sound, find out why before making more of it.

Then pause feature development. Write the residents’ lives, relationships and ordinary routines. Track each clue against who left it, when, where it can be found and what a player could reasonably infer. Revisit the story after playing in a different order. Keep the full explanation of the Ascension and the fate of ATLAS beyond the browser ending.

### Moving to Godot

Once the team is comfortable with the prototype, reproduce one complete dig in Godot first. Use the browser as a reference for the feel of hand digging, the sound of a pod, flute response time and the quiet after a discovery. Keep stable IDs for residents, sites, evidence and finds. Preserve terrain recipes, excavation examples, model sources, synthesis settings, composer recordings and listening references separately from browser controls and rendering. Check each system in Godot before assuming it transfers unchanged.

Expand from there to travel between planet fragments, whole buried neighborhoods, larger facilities and stories that span generations. A trinket in one house might identify a voice in recovered audio or a face in a home video several islands later. Leave room for ordinary lives outside the Meridian project. Save full inter-island flight, recorded performances, extensive horticulture, the underground settlement and the ATLAS conclusion for that expansion. Defer broad asset reworks while the prototype is answering these questions.

## 4.6 · World detail and creative expansion

### A · Mountain ecology and natural object placement

- Aim for lush cover through 15°, thinning forests at 15–25°, sparse smaller trees up to 35°, then sheltered scrub and fractured rock through 45°. Prefer bedrock on 45–60° cliffs and bare geology above 60°. Blend by elevation, exposure and terrain shape to avoid contour stripes.
- Check the actual root and boulder footprints for support, including ledges and excavated edges. Favour scree at the foot of cliffs, integrate rock faces with the terrain and break up exposed ridges with weathering, strata and slope-sensitive snow.
- Compare identical mountain, summit and valley views. Check that distant stands, shadows, collisions, clearing, restoration and edited ground agree. Preserve the base heights, seed sequence and saved removals.

### B · Architectural pieces and materials

The [lake house](screenshots/stage46b/gpu-exterior.jpg) is the review build. Place it from Assembly and try a different wall finish on each side. The [field kit](screenshots/stage46b/gpu-kit.jpg) keeps the original part order and shortcuts. See [STATUS.md](STATUS.md) for verification and limitations.

- Separate shape, finish, tint and trim. Support different faces for the interior and exterior. Give surfaces distinct texture scale, roughness and reflectivity. Preserve older part IDs and accent colours. Introduce searchable categories and rendered thumbnails early.
- Materials include brushed aluminium, painted steel, corrugated metal, structural and architectural concrete, natural and dark timber, stone, composite panels, grating, clear and smoked glass, rubber flooring and ceramic tile.
- Add half and quarter walls, gables, angled and curved sections, corner and strip windows, full-height glazing, partitions and shutters. Include triangular and curved decks, triangular foundations, roof pitches, glass roofs, skylights, ridge caps, eaves, suspended ceilings and raised floors.
- Include hinged, double sliding and glass doors, shutters, hatches and ladders. Add beams, braces, trusses, retaining walls, cable and glass railings, cladding and trim. Check roof joints, walkability and independent indoor and outdoor finishes on a lakeside cabin.

### C · Furniture and decoration

Target roughly 80–120 placeable objects across coherent collections. Use original models and well-licensed GLB assets with consistent real-world scale, pivots, texture budgets, sensible collision and placement on supporting surfaces.

- Residential — beds and bunks, sofas, armchairs, dining sets, coffee tables, cabinets, wardrobes, shelving, rugs, blinds, curtains, kitchen counters, appliances, bathroom fixtures and planters.
- Research — workstations, wall screens, terrain tables, server racks, communications gear, weather instruments, science equipment, control panels, dishes and antennas.
- Industrial — benches, tools, lockers, racks, crates, containers, tanks, generators, machinery, ventilation, pipework and cable trays.
- Personal — mugs, books, maps, packs, helmets, toolboxes, bottles, cases, framed artwork, photos, small plants and loose tools. Verify a furnished cabin, observatory and workshop at human eye level and after reload.

The [field kit](screenshots/stage46c/gpu-home.jpg) now includes 20 Home, 12 Galley & bath, 18 Research, 20 Industrial, 18 Personal and 12 Decor objects. The [retreat](screenshots/stage46c/gpu-retreat.jpg), [observatory](screenshots/stage46c/gpu-observatory.jpg) and [workshop](screenshots/stage46c/gpu-workshop.jpg) are available under Assembly. The objects use original procedural meshes with shared finishes. Straight wall and worktop placement are available now. The editing tools are described under 4.6F. See [interactive facilities](README.md#use-an-outpost) for objects with controls.

### D · Aircraft and underground infrastructure

- Size a functional retractable door and approach lane against the Peregrine with nacelle clearance. Add modular pad markings, numbers, guidance strips, runway edges, windsocks driven by local wind, maintenance platforms, refuelling props, floodlights, towers and warning beacons.
- Match tunnel liners, reinforced arches, supports and concrete sections to Box and Cylinder cuts. Add blast doors, bulkheads, ducts, overhead pipes, conduits, emergency fixtures, directional signs, grated walkways and vertical access. Evaluate passenger and freight lifts as a separate mechanical task.
- Verify a night approach in fog, opening and closing collision, parking and disembarking inside a mountain, then walking into lined tunnels after reloading the site.

The [hangar](screenshots/stage46d/landed.jpg) uses a 12 × 6 m opening, a 14 m deck and a 12 m approach lane. Hold Q for precision flight. The construction kit includes 17 Airfield parts, 12 Tunnels parts and four editable assemblies. [Construction cuts](README.md#build-a-mountain-hangar) line up with the bay and both passage profiles. The current vertical route is a hatch and ladder.

**Lift assessment** — schedule moving platforms separately if approved. A passenger lift needs a swept collision test, rider motion, protected door zones and recovery when a stop is obstructed or unloaded. A freight lift adds payload attachment, independent clearance, Havok contacts and save recovery. Test both at multiple elevations, including mid-travel reload, before allowing transport of vehicles. No lift or remote control is included in 4.6D.

### E · Lighting and atmosphere

- Recessed spots, LED strips, sconces, pendants, desk and floor lamps, fluorescent fixtures, exterior spots, ground lights, warning beacons, emergency red and indirect light.
- Adjust colour, temperature, intensity and range. Add individual power, dusk activation, persistent groups and wall switches. Budget active lights by visibility and distance. Test a warm cabin beside a dark lake and a large illuminated hangar for flicker, light leaks and frame cost.

The [Lighting kit](README.md#light-an-outpost) adds eleven fixtures and a switch. The five earlier lamps use the same inspector. Twelve circuits, local power and dusk settings persist with the outpost. See [the cabin](screenshots/stage46e/retreat.jpg), [the hangar](screenshots/stage46e/hangar.jpg) and [verification notes](STATUS.md). The lighting budget supports 28 fixtures with four spare slots for transitions.

### F · Construction usability and blueprints

- Extend the catalogue with filters, favourites, a custom hotbar and an eyedropper that copies the selected part and finish. Support duplication, moving placed objects, fine positioning, free rotation, surface snapping to furniture, walls and ceilings, and repainting installed parts.
- Add multi-selection and named local blueprints. Capture transforms relative to an anchor, contents, finishes and light groups. Preview, rotate, validate and undo a whole placement, remapping IDs on each copy. Test a furnished research module and illuminated landing pad at two sites.

[Creative controls](README.md#copy-a-furnished-outpost) now include a nine-slot hotbar, placement filters, favourite pieces, sampling, repainting, pinned nudges, 1° turns on loose objects and connected selection. [Blueprint cards](screenshots/stage46f/library.jpg) reuse the actual construction meshes. The [two-site test](screenshots/stage46f/sites.jpg) places two furnished observatories and two illuminated pads with independent IDs and lighting groups. Structural assemblies keep quarter-turn alignment.

## 4.8 · Interactive objects and facilities

Support sitting, advancing time by sleeping, opening storage, adjusting blinds and using terminals. Connect weather stations and wall maps to existing simulation and journal data. Allow the pilot to operate a compatible hangar door remotely, with clearance checks and feedback. Verify persistence and safe return to walking or flight.

The [field guide](README.md#use-an-outpost) covers seats, beds, stowage, adjustable shutters, weather instruments, maps and terminals. Pilots can control the nearest hangar from 160 m. The [verification notes](STATUS.md) include reload and clearance checks.

This pass also thins dense forests, adds four conifer profiles, varies and softens footsteps, excludes submerged rocks from reflections and blends the lake bed into a wet, moving shoreline. The mountain boundary is unchanged.

## Aether Rift · Floating island

- Provide a separate seeded world with a traversable rim, smaller satellite islands, a ringed planet, an animated cloud deck and mineral veins visible at night. Preserve Kestrel Basin and existing save keys.
- Support real flight past the cliff and beneath the surface, flight clearance, downward recovery, two-sided excavation, suspended hangars and a field atlas waypoint for a broad overhang. Verify a landing, disembarkation and reload.
- Reproduce dense outpost slowdowns with a repeatable test scene. Improve opaque drawing order, reflection cost and light scattering. Add optional adaptive resolution without changing the simulation clock.
- Review the [flight route](README.md#fly-beneath-aether-rift), underside construction and dense-scene responsiveness before authorizing Stage 5.

## 4.9 · Life on Aether Rift

Keep human engineering familiar and the biosphere unfamiliar. Use coherent growth patterns, restrained mineral colors, plausible materials and strong silhouettes at flight distance. Give each stage its own review. Keep wildlife deferred until the planet has an established visual identity.

### 4.9A · Alien ecology

[Field guide](README.md#explore-the-alien-forests) · [Test results and limits](STATUS.md) · [Forest overlook](screenshots/stage49a/overlook.jpg)

- Make Aether Rift the default for a fresh launch and numeric seed links. Retain explicit Kestrel access, existing world keys, cleared vegetation, structures, landing clearances and deterministic terrain.
- Introduce the first tree families. Crown Spires carry broad umbrella canopies. Veil Trees trail translucent foliage in sheltered groves. Helix Pines spiral up high slopes. Lantern Trees carry pendulous seed pods near water. Vary color, height, habit and distribution by site. Keep cliffs and exposed peaks sparse.
- Build a lower layer of iridescent leaves, curled fronds, feathery grasses, bulb clusters and moss. Compare detailed and distant crowns on foot, from above and in reflections. Verify shadows, wind, rotor response, collisions, clearing, undo, reload and both renderers.
- Reserve additional habitat specialists for 4.9C. Giant 80–150 m landmark organisms need space for approach and construction, stable identities, trunk and branch collision and dedicated distant silhouettes. Place these with the new geography in 4.9D.

### 4.9B · Alien geology

[Prism Reach flight guide](README.md#fly-to-prism-reach) · [Verification and limits](STATUS.md) · [First light](screenshots/stage49b/dawn.jpg)

- The default seed has 169 new fragments. Existing solid terrain and tree placements remain in place. Use the field atlas to mark the first shelf. Break outcrops with Clear, sculpt the upper surface or mine through to the underside.
- Establish a geological material library with layered pigments, pale mineral crusts, dark volcanic substrate, columnar basalt, exposed veins, jagged crystal clusters and mineral terraces. Blend new rock into natural and freshly cut faces, including the underside.
- Prototype fractured shelves and suspended debris fields at varied scales. Provide readable safe flight corridors, physical landing and building surfaces on substantial fragments, and test excavation and support checks at seams. Preserve existing outposts. Plan natural arches, narrow gorges and large detached cave systems with 4.9D.
- Evaluate formations at sunrise, overhead light and night. Measure repeated mesh costs, streaming at speed and collision near cliffs.

### 4.9C · Biomes and bioluminescence

[Habitat tour](README.md#tour-the-seven-habitats) · [Verification and limits](STATUS.md) · [Night in the marsh](screenshots/stage49c/wetlands.jpg)

Implemented for Aether Rift. The field atlas plots seven courses. The habitat field drives foliage pigments, ground materials, grass density, species and light. Ironwoods reach up to 39 m, with the much larger landmark organisms reserved for the future geography pass. Contact bends grass, and brief trails follow explorers and low aircraft. Night halos use a quality-dependent screen effect. No additional local lights or saved simulation state.

- Blend habitats with continuous moisture, altitude, exposure, geology and proximity to water. Viridian Expanse has teal forests and silver grasses. Ember Fields mix copper foliage and volcanic soils. Glasslands have pale mineral flats with sparse translucent plants. Violet Highlands carry twisted trees and low mats. Luminous Marsh has wet banks and lantern plants. Bleached Peaks remain mostly bare. The Undergrowth hangs beneath cliff shelves.
- Add charcoal Ironwood giants at old-growth sites, asymmetrical wind-shaped Sail Trees, inverted groves, trailing roots and shelf fungi. Keep overhead passages and landing zones readable. Evaluate limited reactive foliage.
- Let the night reveal illuminated veins, opening blooms, luminous moss, mineral pulses, spores and rippling shallows. Test brief trails through grass and wakes from low flight. Prefer material emission with limited real lights. Keep dark areas for torch exploration and measure dense illuminated scenes.

### 4.9D · Procedural generation overhaul

Implemented locally on the approved 4.9C baseline `2bacdcc`. [Tour the seven terrain types](README.md#generate-an-aether-rift-world) and compare the [numeric seed](screenshots/stage49d/atlas.jpg) with a [text seed](screenshots/stage49d/other.jpg). V2 is selectable in Field settings. Existing links and save keys keep their original worlds. The apron, south exit, Prism Reach and hangar shelf stay familiar. Navigation, construction and fully editable rock volumes use the generated survey. Regular tree LOD changes remain deferred to Stage 5.

- Keep the existing island and basin generator versions available for their saves. Derive independent deterministic streams for geography, geology, ecology, climate and landmarks. Support text and numeric seeds with documented normalization, stable identifiers and shareable versioned settings.
- Vary island count, shape, orientation, fragmentation, lake number and placement, mountain spines, connected valleys and canyons, natural arches, cave entrances, floating debris, deposits, atmosphere, water tint, vegetation palette and dominant species. Include ancient trees visible kilometres away with room to build observation platforms.
- Offer Continental, Archipelago, Fractured, Caldera, Highlands, Verdant and Mineral world types. Ensure a viable spawn, aircraft apron, landing sites, discovery locations and paths to the underside across seeds. Verify distinct region maps, repeated generation, mixed detail boundaries, clearance and persistence in a representative seed sweep.

### 4.9E · World management

Implemented on the approved 4.9D baseline `24ca173`. [My Worlds](README.md#manage-your-worlds) opens from launch and Field settings. Direct worlds retain their keys. Save as, restore and import allocate new independent saves. The last world reopens at its launch site. Pilot pose and airborne flight state are outside this checkpoint.

- Provide Continue and My Worlds with name, seed, last played, preview, outpost count and direct access to legacy worlds. Create named worlds with a random or entered seed, world type, island fragmentation, ruggedness, vegetation density, biome diversity and water coverage.
- Preview a deterministic map before generation. Keep multiple worlds using the same seed independent. Separate reusable blueprints from per-world state. Support export and validated import with version metadata, migration, backups and explicit overwrite protection. Verify recovery after reload, malformed files, quota failures and transfers across origins.

### 4.9F · Environmental immersion

Approved on completion of the audio listening pass. Built on 4.9E commit `bef4120`. [Listen to Aether Rift](README.md#listen-to-aether-rift) covers the seven habitat mixes, local air currents, cockpit and cabin transitions and VTOL spray. The new effects use a fixed audio graph and one bounded transparent batch. No new save format.

- Added a live [F3 sound mixer](README.md#isolate-a-sound-with-f3) for listening tests. Use solo, mute, gain, filtering and stereo WAV capture to identify abrasive layers before adjusting shared defaults.
- Applied the listening pass across all worlds, including the softer canopy, revised water, rock and rain balance, paired boot impacts and deeper cave rumble with longer stereo reflections.
- Give each habitat positional sound, distance falloff, weather and time variations. Include wind moving through canopies, resonant rock, hollow seed pods, shoreline ambience, cave occlusion and transitions through the rim.
- Add drifting pollen, airborne spores, fine mist, localized wind and updraft cues. Coordinate canopy waves, leaf movement and aircraft downwash with the existing wind field. Test quiet exploration on foot, in a cabin, under the island and in the cockpit. Budget particle overdraw and audio voices, then review readiness for Stage 5.

### Follow-up · Bioluminescent paint

- Added an Aether ground palette and [seven luminous patterns](README.md#paint-with-bioluminescence). Paint terrain in three dimensions, including cave walls and ceilings. Keep surface cover, volumetric paint and excavated rock independent.
- Added Spore lace, Rift glass and Veil nebula. Tide moss and Star bloom have independent patches of varied lights. Both glow and ground paint support 0.5% strokes.
- Carry glow through landscape history and portable saves. Approximate local color spill with the existing cave probes. Include a densely painted cave in future profiling.

## 5 · Optimization and polish

**5A through 5G and both cave follow-ups approved. 5H is the current pass.** Keep each pass as an independent review and commit checkpoint. Aim for 45–60 minutes per pass. Report actual gameplay captures, tests, before/after measurements, controls, limitations and follow-ups. Stop for review before starting the next letter.

**A peaceful creative world to spend time in.** Protect the freedom to sit out a rainstorm, drift through a glowing cave, fly with no destination or spend an evening arranging a room. Keep goals voluntary. Avoid urgency, compulsory tutorials, repeated prompts, rewards for staying online or new resource chores. Preserve quiet stretches in the soundscape, true darkness, low-strength pigments and the sense of scale. Prefer steady motion, readable interfaces that recede and reversible actions. Keep creation tools deep without requiring the player to learn every control to enjoy a first flight.

Alongside the stress routes, repeat a quiet visit at each relevant checkpoint. Watch dusk from the lakeside cabin, take off in the Peregrine, approach the mountain hangar, drift through Seven Lights with the torch off and mix two faint paints. Check for camera kicks, visible streaming, sudden volume or exposure changes, unwanted prompts and lost work. Revisit the summit observatory in poor visibility. Keep a short listening and comfort review for the player where automation cannot judge feel.

### Phase 1 · Performance and rendering

**Targets to measure, not guarantees.** On the reference desktop (i7-11700F, GTX 1660 Ti), aim for Balanced 60 FPS at 1080p and where practical 1440p, typical frames near 16.7 ms, 1% lows of 45 FPS or better and 50–60 FPS in dense settlements. Track hitch frequency and duration alongside averages. Preserve simulation speed and input response. Report Ultra separately and record actual pixel dimensions whenever resolution changes.

#### 5A · Performance investigation and diagnostics

[Baseline, test commands and limitations](PERFORMANCE.md) · [F3 and Copy stats](README.md#frame-diagnostics). Repeat the same routes under low background GPU load before using the shared desktop results to tune defaults. Profile a copy of the personal coastal save separately if available.

- Establish the baseline before changing quality or performance behavior. Extend F3 with a frame-time graph, 1% lows, draw submissions, triangle and active object counts, streaming work, memory and allocation indicators where available. Measure CPU work by subsystem, GPU time when supported and input response during drops. Separate startup, warm-up, stationary and moving samples. Keep diagnostic overhead measurable and optional.
- Record fixed seeds, saves, routes, time, weather, renderer, adapter, browser, display resolution, render buffer, settings and capture conditions. Run hardware WebGPU and WebGL 2 separately. Label software or unavailable timings. Repeat without recording and distinguish refresh-capped measurements from spare capacity.
- Compare Balanced native, Balanced adaptive and Ultra on identical paths. Isolate supersampling, shadow maps, reflections, terrain, trees and grass. Use isolated copies of saves. The existing synthetic coastal build has 735 pieces and 140 powered fixtures including the underground room. Distinguish it from a personal save.

| Repeatable route | Main question |
| --- | --- |
| Coastal settlement, interior pan and fast approach | Cost of furniture, walls, many lights, reflections and input delay |
| Illuminated excavation, entrance to enclosed room | Light selection, occlusion, frame spikes and adaptive resolution |
| Seven Lights, paint and undo in a dense chamber | Seven pigments, local spill, edited surfaces and upload cost |
| Luminous Marsh, walking then cockpit at night | Foliage detail transitions and distant lantern stability |
| High-altitude crossing and rapid turns | Streaming queues, draw distance and memory pressure |
| Rim to underside and suspended hangar | Geology, haze, cloud deck, landing clearance and visibility |
| Storm above water | Reflection passes, rain, particles and transparent surfaces |

**Checkpoint** — Publish comparable measurements, rank the demonstrated bottlenecks, identify gaps in coverage and use these results to prioritize later passes.

#### 5B · Graphics controls and draw distance

[Controls](README.md#graphics-and-draw-distance) · [Measured results](PERFORMANCE.md#stage-5b--graphics-controls). Balanced remains the default. Long views extends terrain and Ultra at native removes supersampling. Both shortcuts populate Custom. The 1440p grove comparison favours Long views for exploration.

- Keep Economy, Balanced and Ultra. Add Custom with persistent independent terrain range, vegetation range, full-detail tree distance, grass range and density, shadow range and resolution, water reflections, lighting quality, render scale, adaptive resolution and frame limit.
- Make the cost of supersampling visible. The current Ultra scale of 0.85 renders roughly 38% more pixels than native. Allow longer sightlines at native or adaptive resolution. Preserve a simple reset and test transitions without losing the current world.

**Checkpoint** — Compare Balanced with Ultra terrain range against stock presets on the same route. Confirm settings survive restart and show the cost and visible effect of each major control.

#### 5C · Terrain, vegetation and streaming

[Measurements and tradeoffs](PERFORMANCE.md#stage-5c--terrain-and-vegetation) · [Implementation](ARCHITECTURE.md#terrain-and-vegetation-streaming). Aether now keeps a 26–60 m band of lighter 3D crowns beyond the existing full-detail settings. Terrain keeps the 32 m distant grid. Reversals can reuse cached geometry. Aether skips lake refreshes when no water patches are in view. Remaining tests for final polish include dense nighttime vegetation at 1440p and the last silhouette change at the edge of the 3D band.

The 5A grove mirror refresh accounted for roughly 125 of 259 average draw submissions. An aircraft-style shadow refresh added about 1.14 million triangles per frame. Check visibility, caching and the cost of drawing terrain and canopy again in those passes. Preserve the night silhouettes and inspect moving reflections before accepting a change.

- Start from the existing Aether full-detail tree radii of 71 / 99 / 134 m. Test intermediate 3D canopies that keep each alien silhouette recognizable. Doubling a radius can roughly quadruple the detailed tree count. Inspect night lanterns and ground-to-cockpit transitions before extending range.
- Prioritize nearby terrain and the direction of travel, re-prioritize on turns, spread expensive generation, mesh updates and uploads across frames, reuse buffers, and test culling, instancing and simpler distant terrain. Preserve accurate collision, excavation seams, painted surfaces and deterministic regeneration.

**Checkpoint** — Repeat fast crossings and reversals. Compare worst frames, memory and visible popping. Check for gaps, missing trees and flickering lights.

#### 5D · Construction, objects and lighting

[Measurements and captures](PERFORMANCE.md#stage-5d--outposts-and-lighting) · [Implementation](ARCHITECTURE.md#outpost-rendering-and-cave-visibility). Static surfaces and animated panels batch by cell. Matching decorations and powered fittings share geometry. Excavations can exclude the exterior when every exit is out of view. Light selection and static shadow reuse preserve the existing coverage and active budgets.

- Batch compatible static geometry by area and material, instance repeated decorations, and cull concealed work where safe, including mirror passes. Retain individual editing, doors, glass, circuits, switches and accurate shadows.
- Profile light selection, coverage, static shadow reuse and invalidation after edits. Test from outside and inside, including cave lights seen from a distance. Profile luminous paint separately from powered fixtures.

**Checkpoint** — Compare coastal, underground and Seven Lights routes at equal resolution. Report draw calls and frame times alongside matching captures. Avoid gains from silently shortening light range.

#### 5D.1 · Freeform construction

- Preserve Join, Grid, Free and 90° turns. Add 15° and 1° yaw to architecture, infrastructure, prefabs, moves and blueprints. Support matching a sightline and adjusting a pinned preview in centimetres.
- Extend decks and walls in their local frame. Carry the heading through doors, mounts, ladders, collision, lighting, rain cover and saved layouts. Keep clearance checks and existing saves.
- Allow level Hangar, Passage and Bore cuts to follow a cave heading. Bind the first assembly to its excavation guide and subsequent modules to built sockets.

**Checkpoint** — [Fit a door and line a bore](README.md#freeform-construction-in-a-cave), verify undo, reload and player clearance, then land in an angled hangar and walk through its connected tunnel on both renderers.

#### 5E · Frame pacing and simulation

**Approved.** The [measurement report](PERFORMANCE.md) covers the 100 ms cap reproduction, held-key travel, high-rate callbacks, the furnished cabin and repeated flights. Check **F3 → 90 Hz** for elapsed time, pending ticks and skipped time.

- Reproduce the loss of simulated time on long frames. Compare elapsed time with completed 90 Hz steps and the existing 100 ms accumulator cap. Preserve bounded recovery after focus changes. Check the WASD event-to-render probe alongside actual travel distance and camera response.

- Trace input through the fixed tick and rendered camera at 30, 60 and 120+ FPS where available. Test short stalls, sustained load, pause, focus changes and return to play. Separate input delay from simulation slowdown.
- Refine interpolation, physics scheduling, memory reuse and adaptive resolution response. Avoid visible oscillation in sharpness. Run extended flights and repeated visits to find leaks and recurring hitches.

**Checkpoint** — Report real-time travel, camera response, long frames and memory trends under load. Compare identical timed inputs across frame rates.

### Phase 2 · Player experience

#### 5F · Loading, world management and recovery

Approved as `e584bbd` on `c23ffdd`. [My Worlds](README.md#manage-your-worlds) adds gameplay thumbnails, filters, rolling backups and an explicit parked return point. [Places](README.md#favorite-places) lives in the per-world journal. New exports include an integrity check and exclude personal views by default. Automated checks use fresh Chrome profiles and simulated storage failures. See [the checkpoint](STATUS.md) before 5G.

- Improve startup with calm transitions, meaningful loading progress, shader preparation and clear feedback on errors. Add gameplay thumbnails and better world organization to My Worlds.
- Extend existing backup, restore-as-copy and file transfer workflows with integrity checks, optional bounded rolling backups, recovery after interruption and clearer saving state. Explore safe resume of player, aircraft, orientation and time with a fallback if the saved location is obstructed.
- **Favorite places.** Save a named view in the current world's field notes with position, heading and pitch. Let the player rename it, remove it or set a course without adding permanent HUD markers. Offer an explicit return in free camera after checking clearance against current construction and terrain. If a tunnel has been filled, keep the player in place and offer directions. Test world isolation, backup and a return after remodeling. Keep personal views optional in shared exports.

**Checkpoint** — Cold and warm launches, switching, interrupted saves, low storage, recovery and earlier world formats all get a documented test. Use disposable copies.

#### 5G · Movement and aircraft refinement

Approved as `248eda5`. Review the [movement controls](README.md#movement-and-camera), [gameplay film](public/showcase/frontier-skies.mp4) and [verification notes](STATUS.md). Walking now follows resolved movement, slow flight is opt-in per free camera session, and blocked cave exits keep their position. The Peregrine eases onto the skids and distinguishes a clear deck from natural terrain.

- Add independent explorer and flight mouse sensitivity, keeping current defaults. Reserve full remapping and controller integration for 5K.
- Smooth steps, ramps, uneven rock and movement around furniture. Check transitions between walking, free camera, cockpit, chase and survey. Preserve responsive aiming and gentle cockpit motion.
- **Slow exploration.** Give the free camera an adjustable low speed for tracing a cave wall, lining up a shelf or filming a slow pass through lantern trees. Keep normal travel and Shift boost easy to reach, sliding collision on by default and the temporary collision override available. Check fine movement in every direction, prompt stops on release and transitions back to full speed in tight spaces.
- Refine touchdown assistance and feedback, platform landings, cockpit visibility, field of view, adjustable bob and reduced motion. Evaluate subtle acceleration cues only with a way to turn them off. Revisit movement and aircraft sound with the existing mix.

**Checkpoint** — Fly, land on rough ground and built pads, walk indoors and underground, then return to the aircraft without a camera jump, snag or disorienting handoff.

#### 5H · Creative tools

Ready for review on `248eda5`. [Selection and copying](README.md#edit-a-group) now support contents, filtering, selective finishes, group docking and repeat placement. The blueprint shelf supports search, renaming and favourites. Pin an excavation target, switch between cut and finish, and save local brush setups. [Paint recipes](README.md#paint-with-bioluminescence) combine swatches with sampled weights and optional glow controls. [Verification and limits](STATUS.md) cover legacy artwork and portable V3 files.

- Improve selection and manipulation, multi-select, moving and duplicating groups, alignment feedback, irregular terrain placement, material replacement, blueprint organization, search and favourites. Keep previews honest and group edits reversible.
- Improve brush targeting on uneven cave surfaces, undo/redo feedback, progress on pending edits, saved presets and switching between excavation and smoothing.
- Explore sampling mixed pigments, saved paint recipes, independent pattern scale, point density, glow intensity and easier mixing. Define how new parameters persist, blend and undo before changing the save format. Preserve faint existing artwork.

**Checkpoint** — Furnish a cabin, duplicate part of a workshop, reshape a tunnel and recreate a mixed luminous finish. Compare repeated actions, verify undo and reload, and test older artwork.

### Phase 3 · Presentation and finishing

#### 5I · Interface and accessibility

- Unify the main menu, settings, build catalogue and terrain tools with consistent typography, spacing, icons and focus behavior. Prepare focus order for 5K, improve readable contrast, contextual help, scaling and reduced motion.
- Keep the landscape dominant. Offer configurable HUD visibility, gentle fading of idle hints and quick recovery of controls. Preserve clean view, F3 diagnostics and the mixer.
- **Sitting quietly.** After a short rest in a chair, gently fade the compass, status labels and interaction prompts. Let the player look around and listen to the rain. Bring controls back on deliberate input and always allow standing up directly. Respect explicit HUD preferences, reduced motion and active menus. Check for repeated hint flashes. Recheck controller drift in 5K.

**Checkpoint** — Test compact and high-resolution desktop windows, keyboard focus, readable text in bright snow and dark caves and a quiet view from a seat.

#### 5J · Environment and audio

- Spend measured headroom on haze and cloud depth, stable shadows, reflections and shoreline detail, wind, nighttime color and controlled bloom. Trial gradual cave exposure with a user control. Keep the torch useful and faint paintings visible.
- **Linger in a moment.** Extend the time and weather controls so either can be held and resumed independently. Keep a long sunset while fronts pass, or stay in mist as night falls. Keep wind, foliage, water, simulation and sound moving. Show the holds in settings, resume smoothly and make the interaction with sleeping explicit. Explore saving the pair with a favorite view and applying it by choice.

##### A shared musical language

**The creator will compose the score.** Frontier Skies began as a world to write music for. Keep the score minimalist, sparse, calm and easy to live with over a long session. Aim for uplift and mystery. A single exposed voice against the wind can be enough. Leave long stretches for the landscape and the player to carry the music.

**The score is in F Lydian.** F is home, and B natural gives it the characteristic raised fourth. The synthesized seed pods, other pitched habitat sounds and playable flute share the seven natural notes of C major. The common pitches let the player join in by ear. Keep the sense of F in the composition. Listen for clashes against sustained harmonies and for voices masking one another even when all the notes belong to the scale.

**Three independent voices.** The composer controls the recorded music and its silences. Each biome contributes a recognizable synthesized sound shaped by local conditions. The player controls every flute note. A gap in the music might expose a few pods across the water. The player can answer them, hold a note through a gust or simply listen. Vary the spacing and strength of environmental replies so the same passage can feel different on each visit. Leave some phrases unanswered. Keep the flute and habitat sounds available when music is off.

1. **Listen in Luminous Marsh first.** Solo Seed pods in F3 at night and save a reference of their current timbre. In [habitats.ts](src/audio/habitats.ts), the pods currently repeat a 19-second synthesized buffer with free pitches. Habitat and gusts change its playback speed. Schedule individual tuned strikes instead. Let the composer audition the register, note selection and balance against the flute and score.
2. **Give the wind room to play.** Keep pitch independent of gusts and habitat blending. Vary the likelihood, brightness, strength, spacing, decay and position of each response. Try leaving extra space during a sustained flute or recorded phrase and letting a pod occasionally answer in the gap. Keep the player’s timing intact. Leave rain, footsteps, engines and leaf noise recognizable.
3. **Carry the theme across habitats.** Use the existing habitat weights to crossfade timbre and event density continuously, including the descent below the island. Share a limit on simultaneous voices, let tails decay and leave space while the lead is playing. Keep distance, shelter and cave acoustics audible. Try these colors with the composer before settling on instruments.

| Place or activity | Listening experiment |
| --- | --- |
| Viridian Expanse | Soft hollow pod sounds, with a second voice occasionally answering across the canopy |
| Ember Fields | A warmer, shorter attack in small groups separated by long rests |
| Glasslands | A clear glassy overtone that dies away into the wind |
| Violet Highlands | Air around a sustained voice, with an occasional gently unsettled interval |
| Luminous Marsh | Rounded lantern blips of unequal strength and spacing, especially at dusk |
| Bleached Peaks | A thin, distant breath with the most space between events |
| The Undergrowth | Low, resonant responses from the roots, leaving room for the cave rumble |
| Build mode | A soft wooden pulse that gradually settles as the player pauses to look |
| Terrain mode | A slower mineral resonance that opens up while shaping or painting a surface |

4. **Blend creative modes.** Ease the Build and Terrain colors over the current habitat. Keep the local wind and the musical phrase intact. Avoid a note on every click, a fresh cue on every tool change or a jump in level when switching rapidly. Return gently to the habitat when tools close.
5. **Bring in the composer's recordings when available.** Provide independent music volume, frequency and off controls alongside F3 isolation for the synthesized layers. Leave the music channel silent without supplied recordings. Allow long, irregular rests between cues. Crossfade compatible timbres through boundaries and let a phrase finish when a blend would interrupt it. Keep the environmental voices audible with music off.

**Checkpoint** — Review paired day and night captures, weather transitions, recordings and performance changes on baseline routes. Check dark adaptation without flashes. Sit through a storm, walk a biome boundary in both directions, fly into shelter and switch between building and painting underground. Listen for tuning drift, obvious repetition, abrupt tails and level spikes, first in isolation and then in the full mix. Review the synthesized landscape on its own if recordings are pending.

##### The child’s flute

**Playable in the browser prototype once implemented.** Excavate the small instrument in the sleeping quarters at [North Ridge Observatory](#04--north-ridge-observatory). Give it a personal detail worth recognizing later, perhaps worn finger holes and a hand-carved mark echoed in a drawing. Leave the child’s identity open for the story pass. The flute is a portable keepsake. Carry it away from the observatory and play it anywhere on foot, including at home and beside the seed pods.

- **Enter Play mode.** Inspect the exposed flute with **Q** and try it immediately. After recovery, offer **Play flute** in its Field notes entry. Keep the world visible, the weather moving and the current music uninterrupted. Close the atlas and give the instrument keyboard focus. Prevent movement, building, digging and other shortcuts from firing while playing.
- **Show the player the instrument.** Display a small keyboard strip with both key labels and note names. Highlight the sounding note and show **Esc · Put away**. The following one-octave mapping is a first listening test. Let the composer choose the final register and tone.

| Keyboard | A | S | D | F | G | H | J | K |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Flute | C | D | E | F | G | A | B | High C |

- **Play by ear.** Only C-major notes are available. Press for an immediate attack, hold to sustain and release for a natural breath ending. Try one note at a time with smooth transitions between overlapping keys. Ignore keyboard repeat. Release all sounding notes on blur, pause or exit and restore normal controls. No timing grid, score, required melody or wrong-note feedback.
- **Listen for the child-sized instrument.** Start with a synthesized, intimate flute voice. Audition a little air before the tone, a soft edge on repeated attacks, a steady pitched centre and a release that leaves room for the landscape. Give the flute, pods and music independent level and solo controls for listening tests. The composer should be able to adjust the timbre while hearing it in context.
- **Test the silence too.** Play at the summit, in the marsh at dusk and inside a sheltered home. Compare short taps, held notes, overlapping fingers and a minute with hands off the keys. Check responsiveness, tiring upper tones, pitch stability through gusts, audible repetition and stuck notes after switching windows. Repeat with the score muted. A player who never plays a note can still discover the next fragment.

#### 5J.1 · Asset Workshop

- Start with a single catalogue item, separated from world batching. Export an editable GLB in metres with the original pivot, named mesh groups, material slots and a reference scale. Provide a Blender round-trip guide. Identify which procedural shader effects need baked previews or in-game material assignments.
- Preview local GLB imports with size, triangle, texture and material budgets, checks for unsupported features and a clear error path. Keep assets self-contained. Allow rotation, scale, origin correction and replacing finishes with game materials.
- Author simple collision boxes, walkable faces and snap points independently of the visible mesh. Test a rotated chair, a wall lamp and a modular doorway. Keep door motion, light behavior and other interactions in the game definitions. Preserve original catalogue entries and support new alien furniture and architectural variants.
- Give custom assets stable IDs and revisions. Plan local storage, source and licence notes, missing-asset placeholders, backups and optional transfer of redistributable models. Avoid breaking older worlds or silently changing already placed objects. Measure repeated meshes in a dense build.

**Checkpoint** — Export a piece, edit it in Blender, reimport as an independent variant, place it in a cave outpost, verify collision, snapping, undo and reload, then test transfer with and without the model. Distinguish scripted glTF checks from hands-on Blender verification.

#### 5K · Controls and gamepad

- Remap keyboard controls with conflict detection and reset. Preserve 5G sensitivity preferences, add inversion, dead zones, response curves, adjustable assistance, device-aware hints and menu navigation.
- Preserve Classic and Relaxed flight, mouse look, creative shortcuts and free camera. Handle connection changes, lost focus and switching devices without stuck inputs. Check quiet HUD behavior for stick drift.

**Checkpoint** — Complete exploration, takeoff, landing, exit, reboarding and menu use on each supported input path. Separate simulated input tests from physical controller verification.

#### 5L · Stability and release candidate

- Run long sessions and regression routes across Kestrel, original Aether and generated worlds. Test older saves, import/export, recovery, flight, construction, excavation and mixed paint. Revisit the lakeside cabin, summit observatory and hidden hangar.
- Verify both renderer paths and a local production preview using the GitHub Pages base path. Update setup, controls, architecture, asset licences, version notes and known limits. Compare directly with 5A, including the cost of new effects.

**Checkpoint** — Present a versioned release candidate for review, explicitly recording regressions, unverified hardware and remaining limits. Publication requires separate authorization.

## 6 · The Meridian Archives

**Design record, including spoilers.** The independent explorer has no connection to the disaster, special destiny or orders. Arrive beside the Peregrine as usual. Let the player discover a manufactured edge, follow it to a home and decide whether to investigate. Keep the surface peaceful, construction free and the planet below mysterious. No introductory explanation, combat, hostile survivors, countdown, compulsory research, collection quotas or forced ending. A museum is one possible creative project. Discovering, excavating, understanding and restoring the world are the main activities.

### 6A · Planetary terrain

Create Veyra as a separate Aether Rift V3 recipe. Keep default Aether, Kestrel, V2 links, saves and terrain identities intact. The land once extended for hundreds of kilometres. Shape the countryside first, then break it apart. Leave a few dramatic peaks along one dominant range, connected lowlands, rolling farm country, lake margins, dry valleys, woodland and open, buildable grassland all the way to abrupt cliff edges. Cut across the terrain irrespective of height. Preserve exposed strata, irregular scarps, a deep underside for ATLAS and smaller related fragments. Keep the familiar departure corridor, underside access and landing clearances.

Initial art targets by predominant landscape are 25% plains and meadow, 25% rolling country, 15% wooded lowlands, 15% mountain, 10% lakes and wetlands, 10% fractured ground. These are tuning guides. Measure useful contiguous dry ground separately. On seed 71403, among aligned 32 m squares with all 4 m grid vertices above lake level, only 2.39% in original Aether, 1.12% in V2 Continental, 1.49% in Continental at minimum Ruggedness and 1.86% in Verdant had ≤4 m relief. Check the same measure across seeds, including larger 64 m plots. Inspect low approaches, shore containment, fragments, mixed terrain detail, tree cover, cave lighting and the terrain preview. Test seed links, world creation, saves, export and return to older generators.

**6A review.** Open [Veyra 71403 locally](http://127.0.0.1:5173/?world=aether-v3&type=veyra&seed=71403&hour=9.7&weather=Clear). Of 7,289 dry 32 m squares, 1,748 (23.98%) met the ≤4 m relief threshold. The largest connected group contains 962 squares (0.985 km²). At 64 m and ≤8 m relief, 409 of 1,680 qualify. These measure terrain, before subtracting trees, objects or building clearances. The original landmarks and ground crystals remain until 6B.

[Pass](screenshots/stage6a/v3-gpu-valley.jpg) · [Lowlands](screenshots/stage6a/v3-gpu-meadow.jpg) · [Fracture](screenshots/stage6a/v3-gpu-fracture.jpg) · [Field atlas](screenshots/stage6a/v3-gl-atlas.jpg)

Run `npm.cmd run smoke:generation -- --veyra` for both renderers. Chrome 159, GeForce GTX 1660 Ti, 1600 × 900, 120-frame overflight at seed 71403. WebGPU and WebGL 2 each averaged 60 fps with respective p95 frame intervals of 18.8 ms and 17.7 ms. Short local checks only. With `SURVEY_TUNING=1`, run `node --test --test-name-pattern=Veyra tests/generation.test.mjs` to sweep five seeds and four tuning combinations.

### 6B · Historical geography and surface evidence

Plan the inhabited district on the unbroken terrain. Connect defensible footprints using gentle grades and water access. Apply the Ascension fracture to that infrastructure and then place erosion, slumps, rubble, sediment, roots and regrowth. Prototype a road and maintenance building severed across a gap with matching remains on a reachable fragment. Fit directions, distances, diagrams and tablet references to each seed. Check the whole footprint, entrance, access path, roof and underside thickness. Reserve fallback sites and alternate leads. Hand-check the main story seed.

Replace most prominent ground crystals in this world with weathered pipes, ceramics, bolts, paired rails, hatches, foundation corners, rebar, vents, collapsed depressions, exposed bones and unnatural straight ridges. Mix with basalt, ordinary strata, metallic seams, vitrified stone and shattered or hovering rock. Avoid a universal marker. Leave some natural clues ambiguous. Preserve the legacy geology in older worlds.

**6B review.** [Play Veyra 71403](https://olivialaborde.github.io/Frontier_Skies/?world=aether-v3&type=veyra&seed=71403&hour=9.7&weather=Clear). Open **U → Field notes**, scroll to **Surface traces** and set a course for **Severed road**. The line runs east from X 1144 to 1416 at Z −592. Look along the broken slabs before flying across. See whether the matching bays, pipes and markings suggest a single place split in two. Try finding the same district number at the rails.

[Road](screenshots/stage6b/road.jpg) · [Across the fracture](screenshots/stage6b/crossing.jpg) · [Far side](screenshots/stage6b/across.jpg) · [Garden](screenshots/stage6b/home.jpg) · [Transit](screenshots/stage6b/rail.jpg) · [Glasshouse](screenshots/stage6b/glasshouse.jpg) · [Observatory](screenshots/stage6b/observatory.jpg)

The survey compares the surviving surface to the pre-fracture terrain. It checks dry ground and rock thickness over 32 m plots and scores likely routes, slope and distance to water. The twelve sites have exterior evidence, including one station on the underside. Only four leads appear in the atlas. Old builds and excavated anchors can suppress individual traces. Veyra replaces scattered crystal outcrops with basalt and keeps the dedicated mineral sites. Run `npm.cmd run smoke:generation -- --traces` to check the courses and capture both renderers. The generation tests also check site depth and road alignment across open sky.

**Still to do.** Validate approaches against the remaining room layouts, add fallback leads for conflicts, and tie diagrams and written references to the generated geography. Most sites should be buried with only a small clue visible. Keep a few exposed landmarks such as the broken road and reserve completely hidden sites for later leads.

### 6C · Buried structures and protection

**[Gardener’s Residence](screenshots/residence/README.md).** Follow **Paired drains**. Only the chimney and two drainpipes show at first. Soil fills the entrance to the kitchen. The bedroom and cultivation room share a preserved air pocket. The Solen family’s two records can be read in either order with **Q** on foot. Field notes save each record once and offer routes to the transit line and greenhouse for the current seed. The pots, toy engine and panorama are scenery. Artifact recovery, planting and restoration remain future work.

Run `npm.cmd run smoke:generation -- --home` to check the dig, walk in and out, read the tablets, follow both courses and reload. Use `--dig` for the greenhouse. Both use the same hand tool, with individual footprints and soil profiles.

**[Greenhouse prototype and excavation gallery](screenshots/greenhouse/README.md).** Use **Broken frames** on Veyra. Two roof ribs emerge from the meadow. The downhill bay is filled with earth and the uphill benches survive in an air pocket. On seed 71403, clearing the eastern approach lets the player walk in and out before clearing the entire roof. Try retaining some cover over the back of the room.

This first pass uses the existing 50 cm mine grid. **8** switches to Hand dig on site with a 1–2 m radius and up to 0.9 m per downward pass. The floor and approach limit the cut. Large terrain operations and backfill are blocked across the footprint. Fine sediment, movable finds, seeds, tablets and repair interactions are still planned. Run `npm.cmd run smoke:generation -- --dig` to capture the stages and check undo, redo, walking access and reload in both renderers.

- Generate authored structural assemblies, intact air spaces and collision against pristine terrain, drawing on the existing generated vaults. Homes were buried by soil, floods and collapses. Deep facilities were built underground. Accept entry from a window, exposed underside, roof, broken wall or service passage.
- Give each site broad bounds, structural protection, irregular sediment deposits, interior air and interaction regions. Heavy edits clip against protected material over their entire swept volume, even from behind, beneath or beyond a wall. Keep cutting ordinary ground around it. Cover surface lowering, grading, terraces, smoothing, restore, box cuts, cylindrical bores, construction tools, backfill and history. Current build protection for rock additions alone cannot do this.
- Prevent stranded artifacts, floating sediment cubes, duplicated finds or lost evidence after extraction, undo, save, backup and reload. Keep ordinary outpost remodelling available. Allow preservation in place, responsible recovery or clearing a surveyed site without destroying unique records. Support renovating the surviving rooms.

### 6D · Sediment and compact excavation

Keep ordinary sparse 50 cm excavation. Trial 10–20 cm localized sediment grids for doorways, rubble and finds. A 3 × 3 × 2 m block at 10 cm is 18,000 cells before mesh and index overhead. Rebuild dirty sections locally, stream nearby deposits, persist edits and profile memory, transitions, collision seams and saves. Keep the 1–8 m drill for ordinary earth. A distinct impact, dust and exposed texture signal resistance. Let the compact tool take 30–75 cm radius bites continuously. Use cosmetic crumbling, dust, clods, pebbles and material-specific audio.

Keep most interiors navigable. Initial sediment coverage ranges are 0–10% for preserved labs, 10–25% for sealed homes, 25–45% for collapsed homes, 35–60% for greenhouse ruins and 60–85% for foundations. Expose an entrance and enter immediately. Change the view, sound, clue or available action every few seconds. Allow fast clearing of surveyed spoil. Never require emptying a room, removing the last grain, managing tool durability or recharging.

### 6E · Precision and brushing

Trial a 5–20 cm contour-following tool and 3–15 cm continuous brush. Small detail lives on the object. Paint away sediment with a persistent coverage mask to reveal controls, scratches, inscriptions, fossils and drawings. A 512² single-channel mask costs 256 KiB raw, so keep detailed masks local. Test recognition around 30% exposure and recovery around 60%, or as soon as the relevant feature is clear. Full cleaning is optional. Verify free camera and large tools cannot spoil an undiscovered record.

### 6F · Survey

Use faint aircraft anomalies, directional handheld estimates and visible evidence. Report depth, cavities and material classes such as soil, compressed sediment, stone, composites, metal or organic remains. Preserve uncertainty about contents and layout. Keep flight, walking and unassisted discovery viable.

### 6G · Tablets and the field atlas

Use physical, weathered ceramic, dark glass and metal tablets. Clean and activate legible examples on site. Let the workstation recover damaged records. Also include photographs, letters, recordings, children's drawings, illustrated manuals, ordinary books, recipes, maps and marginal notes. Give the atlas locations, archives, people, botany, fossils, personal annotations, unresolved references and a timeline built only from recovered evidence. Cross-reference HELIOS without explaining it prematurely. Ensure multiple paths to key facts. Support out-of-order discovery and no permanently missable evidence.

### 6H · First complete excavation

Test a rolling valley, one range, severed infrastructure, a shallow residence, a research chamber, a tablet and a fossil. Playtest the Gardener’s Residence first. Aim for noticing a pipe in minute one, following it to a window by minute two, exposing a doorway and seeing a chair by torchlight by minute four, entering by minute six and brushing the desk tablet by minute nine. At ten minutes, leave with a clue or keep exploring. These are pacing observations, never timers. Watch for voluntary investigation, repeated blind drilling or prolonged cleanup. Compare frame times and save sizes before scaling up.

#### Collectible decorations

**Playable at sites 01 and 03.** Give each major site at least one distinctive object to find alongside its tablets. A player might go looking for an explanation of the disaster and come home with a new idea for their garden. Let the object tell a small part of the story through its shape, wear and placement.

**Current playtest.** The Moonveil planter sits among plain pots on the near greenhouse bench. The tool rack hangs below the rear irrigation pipe. At the residence, Lina’s toy engine lies beside the bed. Inspect any exposed find with **Q** on foot. All three work in existing excavations. **H → My Worlds → Reset world…** backs up the current world before restarting the seed for repeat digs.

**Later.** Try a partly collapsed bench if the planter is too easy to spot. Keep tablet 03-C independent of both greenhouse finds. In 6I, let players grow Moonveil in the planters.

**Collection rules**

- Expose the object and inspect it on foot. Offer **Collect original** or **Record design** to leave it in place. Both add the design to **Build → Discoveries** and record where it came from in Field notes. Reading a nearby tablet never collects the object for you.
- Keep one original with its wear and history. Let the player display it, move it or return it to its site. Allow unlimited decorative copies of the learned design in that world. Duplicating a build copies the decoration without duplicating the original.
- Keep the ordinary building catalogue available from the start. Make collection optional, with no clearance percentage, set bonus or requirement to finish the mystery. Hide undiscovered designs and their locations to avoid spoilers.
- Reuse the same models for excavation and placement. Place a carried original first, then replicas. Removing a display returns the original to the collection. Use **U → Field notes → Return to site** to put it back and keep the design.

**Candidate finds by site** — working ideas for playtesting. Keep essential equipment and story evidence in place.

| Site | Find | Where a player might use it |
| --- | --- | --- |
| 01 · Gardener’s Residence | Lina’s painted toy engine | A bookshelf or bedside table |
| 02 · Veyra Transit Station | Enamel platform clock, railway lantern and framed regional map | A hangar entrance or planning room |
| 03 · Botanical Institute | Moonveil planter and gardening tool rack | A terrace and greenhouse wall |
| 04 · North Ridge Observatory | [Playable child’s flute](#the-childs-flute) · brass star globe remains a later decoration idea | Carry the flute and play wherever you stop |
| 05 · Geological Survey Station 7 | Labelled rock core tray | A workshop shelf |
| 06 · Meridian Research Annex | Scale model of the demonstration array | A research bench |
| 07 · Emergency Shelter 04 | Folding bunk lantern | A cabin wall |
| 08 · Lower Monitoring Station | Cloud observation chart | A lookout room |
| 09 · Preservation Vault | Ceramic seed drawers | A potting bench |
| 10 · Underground Settlement | A classroom painting of the ocean | A living room wall |
| 11 · Meridian Control Centre | Retired bank of analogue gauges | A cockpit or workshop |
| 12 · ATLAS | A breakfast service for four | A dining table, echoing Aren’s last years |

Keep the pot labelled *Lina’s garden* in Aren’s room undisturbed. A player who has already brought the Moonveil pattern home may recognize it before turning the pot over.

### 6I · The Preservation Initiative

For the browser, recover Moonveil seeds and use the instructions in 03-C to raise a flower in the decorated planter. Let the first bloom after nightfall reward the player for following Mira’s research home.

In Godot, explore two more species, terrain planting, three growth stages and luminous pollinators. Test cave sky access, shelter, moisture and artificial light. Advance growth on return without simulating every plant while away. No withering penalty. Try skylights, dark germination chambers, an underside garden, propagation and a restored greenhouse. Consider living variants from preserved samples, independently displayed fossil casts and exhibits with provenance. Keep restoration voluntary and available before reaching ATLAS.

### 6J · The full mystery

In Godot, expand to all twelve sites and 15–20 smaller reusable finds. Include a stranded maintenance vehicle, emergency container, foundations, collapsed greenhouse, borehole, campsite, fossil bed, nest, fallen mast, buried workshop, survey drone, refuge, freight tunnel, weather station and maintenance shaft. Place some ordinary belongings with no plot function. Test partial exploration and alternate entrances. Travel between fragments should deepen the mystery of the planet below.

### Finding the next fragment

Give each island a local mystery. The explorer first finds pieces of evidence scattered among its homes, workplaces and ruins. Together they reveal where to look for the next planet fragment. On Veyra those clues converge at North Ridge Observatory. Keep exploration free. Players can reach the summit early and return when they understand what the instruments are showing them.

**Proposed first trail for playtesting**

1. At the residence, Tomas’s letter points to the railway and Mira’s Moonveil notes point to the institute. Follow either lead first.
2. At the station, align an old regional map with the lake and ridge. Identify a district beyond the end of the broken line. The map tells us where it used to be.
3. At the institute, Mira’s correspondence and a damaged observatory chart connect the strange growth to a monitoring request. Recover a reference that identifies which observations to look up. Let another record in the second home corroborate a missing clue.
4. At North Ridge, compare the old district with the tracking record. Restore the instrument, glimpse HELIOS and recover the **current coordinates of the next fragment**. Distinguish the distant orbital installation from the piece of inhabited land being tracked. Save the destination in the atlas so the player can leave and come back.

Test whether players can make the connection in either order. Provide alternate evidence for essential facts. Leave optional keepsakes, the flute and Moonveil outside the travel requirements. Avoid a percentage-cleared gate or a requirement to collect every tablet.

**Browser ending.** Let the player see the coordinates and keep playing on Veyra. The summit is a good place to sit and play the flute while the sun comes up. **Godot continuation.** Make the coordinates a reachable destination. Carry the journal, musical keepsakes and unresolved personal stories across fragments. Preserve reasons to return home. Keep the route to the next island distinct from the longer investigation into Meridian and ATLAS.

### The history of Veyra

**Author knowledge.** Aether Rift is the explorer’s name for a fragment of Veyra District. This remote farming and research region belonged to a populous world of dense atmosphere, strong gravity, oceans, gardens, mountain ranges and cities. The inhabitants used gravity control for lifting, transport, agriculture and eventually elevated settlements. Their technology destroyed their civilization. No antagonist is necessary.

The island was torn from the planet below during the Ascension. Its mass and the surrounding fragments remain suspended between the planet’s gravity and the pull of HELIOS, with ATLAS continually adjusting the local balance. The explorer can learn why the island floats. Whether anyone still lives below the clouds remains unanswered.

Meridian was the attempt to suspend entire geological regions. HELIOS is the orbital installation producing a second attraction. The field couples preferentially to altered geological material, so people, plants, liquid water and aircraft still experience ordinary local gravity. ATLAS, the autonomous underground facility, regulates local coupling and life support, monitors geology and maintains the orbital link. Automatic compensation across interconnected systems drove an instability. Stopping the original experiment could no longer stop the network. Slabs and smaller fragments rose, fell or settled into suspension. HELIOS and local stabilizers remain indispensable. ATLAS is a machine faithfully doing its job. Avoid a talking guide.

| Time relative to the Ascension | Internal chronology |
| --- | --- |
| −86 / −63 years | First experiments, then commercial adoption. |
| −41 / −24 / −19 | HELIOS construction starts. Veyra selected for Meridian. Work on ATLAS begins. |
| −8 / −3 / −1 | Successful local trials. Fractures, rising markers, misplaced groundwater, hovering stones and inverted roots. Researchers urge delay. |
| Day 0, 06:14 | Full activation, network feedback, fracture and ascent. Communications, transport and energy networks collapse. |
| Day 3 / 12 / 43 | Emergency settlements, surviving population estimate, then a brief view below the clouds. Surface conditions remain unconfirmed. |
| +2 / +7 / +18 years | Last reliable surface communication, Preservation Initiative founded, permanent underground habitation. |
| +36 / +71 | Regional links grow unreliable. Final generation born. |
| +103 / +118 | Settlement abandoned for ATLAS. Last recorded operator transfers control. |
| +3,960 | Independent explorer arrives after 3,842 years of silence. Forests, slumps, sediment and erosion have hidden the district. |

**Recurring voices.** Dr. Elara Venn, gravitational physicist, moved from advocate to dissenter and studied the failure after surviving it. Tomas Renn maintained transport, left practical drawings and knew the Solen family. Dr. Mira Solen noticed the earliest botanical anomalies and founded the Preservation Initiative. Lina Solen was seven on Day 0 and grew up to continue her mother's work. Aren Solen, Keeper 17, a descendant born into the last generation, knew the planet only through inherited stories. Connect their lives through recurring names, drawings and matching flowerpots.

### The twelve sites and their tablets

The following is the intended order of understanding, never a mandatory route. A house leads to transit and botany. Transit leads to survey. Botany leads to the observatory and the vault. Survey and observatory converge on the annex, then the shelter. From there follow the monitoring branch or the settlement branch to control and ATLAS. The vault also leads to the settlement. Let physical evidence corroborate each important tablet.

#### 01 · The Gardener’s Residence

Starting meadow at the foot of a wooded slope, 0.5–3 m of burial. Follow parallel drainpipes, a terrace and a wall corner to a kitchen, sleeping area and cultivation room. Roots enter the roof. Recover a toy, a family photo, a child's panorama, a transit map, dormant seeds and a cracked painted pot. First evidence of ordinary lives and a journey impossible on today's island.

> **01-A · Tomas, household correspondence**
>
> The western line should be operating again by the weekend. We replaced the damaged section beyond the reservoir yesterday. If you can get Lina ready before the morning service, we should reach the coast before sunset. Tell her I've remembered the binoculars this time.

> **01-B · Mira, botanical notes**
>
> The Moonveil specimens have finally flowered. Apparently I've spent six months giving them considerably more light than they actually require. I'll transfer the remaining samples to the institute tomorrow. Lina has already decided we're keeping one.

#### 02 · Veyra Transit Station

Valley or pass, 1–4 m. Follow rails to a waiting area, ticket terminals, service corridor, maintenance office, damaged carriage and freight siding. The track ends at a fracture. Orient an old regional map by the surviving lake and ridges. The island covers only a small part of the network.

**Personal thread to try.** Leave unused tickets for the coast in the maintenance office. Let a player who remembers Tomas’s message in 01-A wonder whether Lina ever got to use those binoculars. Keep the original map readable after its design has been recorded.

> **02-A · Veyra Regional Transit**
>
> Morning departures. Eastport — 42 minutes. Halden — 1 hour 16 minutes. Southern Capital — 3 hours 40 minutes. Coastal services operating normally.

> **02-B · T. Renn, maintenance**
>
> We've realigned the northern platform three times this month. The survey office claims our foundations have shifted. Our own measurements indicate the foundations are exactly where they were installed. Somebody needs to establish which set of instruments we're supposed to believe.

#### 03 · The Botanical Institute

Sheltered lakeshore, 1–5 m. Follow broken glazing and drainage channels into sunlit regrowth, a dark chamber and sealed equipment. Recover seeds, cultivation gear, an illustrated archive and a damaged observatory map. The plants noticed first.

> **03-A · M. Solen, growth anomaly**
>
> Root orientation has changed in twelve of the eighteen specimens received from the eastern nursery. Several have begun growing vertically upward through the soil. Light exposure, moisture and nutrient composition remain unchanged. I have requested access to the regional environmental monitoring data.

> **03-B · Personal correspondence**
>
> Elara, I appreciate that your department has more pressing concerns, but yesterday I watched a detached leaf remain suspended above my desk for nearly forty seconds. Please stop telling me this is a ventilation problem.

> **03-C · Moonveil**
>
> Germination requires prolonged darkness. Mature specimens respond favourably to indirect sunlight and sheltered environments. Flowering occurs after nightfall. Direct exposure to intense sunlight inhibits flowering.

#### 04 · North Ridge Observatory

Summit, exposed to 2 m. A curved metal lip marks a collapsed dome, tracking room, communications equipment and sleeping compartment. Excavate the [child’s flute](#the-childs-flute) among the personal belongings. Let its owner remain a question. A matching mark, drawing or recording on a later fragment could make the answer personal.

Restore the telescope to glimpse part of a vast orbital silhouette before dawn. Use the [evidence gathered across Veyra](#finding-the-next-fragment) at the tracking desk to identify the next fragment and recover its coordinates. Keep the desk usable in daylight. Missing the dawn view should never cost the player a lead.

> **04-A · Tracking assignment**
>
> Effective immediately, Observatory Three will suspend civilian astronomical observations. Primary tracking equipment has been allocated to the HELIOS installation. Continuous positional verification is required throughout the upcoming activation period.

> **04-B · Technician's notes**
>
> The installation is visible shortly before dawn under clear conditions. Even knowing its dimensions, I wasn't prepared for how large it would appear through the primary instrument. They really have built another horizon up there.

#### 05 · Geological Survey Station 7

Exposed ridge, 3–8 m into bedrock. Look for rods, markers, cores and a fractured mast. Measurements undermine the official explanation and point to the annex.

> **05-A · Regional elevation verification**
>
> Day 01 — 842.16 m. Day 04 — 842.18 m. Day 07 — 842.41 m. Day 10 — 842.93 m. Day 14 — 844.00 m. All measurements independently verified. Reference equipment remains within calibration tolerance.

> **05-B · Internal correspondence**
>
> Elara, we've confirmed the displacement extends well beyond the experimental perimeter. I sent the complete survey yesterday. If your people are still planning to activate the full array on Friday, someone needs to explain to me why the mountain has already started moving.

#### 06 · Meridian Research Annex

Remote mountain, 10–25 m. Coordinates, a broken vent or durable composite reveal observation rooms, workshops and test chambers. Rocks remain suspended inside one chamber. The promise and the ignored warning belong together.

> **06-A · Project introduction**
>
> The permanent establishment of elevated habitation represents the next significant development in planetary infrastructure. Successful activation will permit entire geological formations to be maintained at controlled atmospheric elevations. The Veyra demonstration will establish the viability of regional-scale deployment.

> **06-B · Dr. Elara Venn**
>
> The local array is no longer behaving as an isolated system. Compensation requests are propagating through adjacent installations. Every correction produces a secondary correction elsewhere in the network. We have no reliable model for this behaviour at full activation. I formally recommend postponement.

> **06-C · Administrative response**
>
> Your recommendation has been reviewed. The observed discrepancies remain within the revised operational tolerance. Activation will proceed as scheduled.

#### 07 · Emergency Shelter 04

Below housing, 4–10 m. Luggage, bunks, medical supplies, improvised beds and children's drawings show who survived. Branch to the lower monitoring station or the settlement.

> **07-A · Emergency broadcast**
>
> Residents of Veyra District are instructed to proceed immediately to their nearest designated shelter. Do not approach exposed geological fractures. All transportation services have been suspended. Remain indoors until further instructions are received.

> **07-B · Lina's recording**
>
> Mum says the shaking has stopped. We were allowed outside this morning. There are clouds underneath the garden now. I asked Mum how we're supposed to get to school. She said I don't have to go today.

> **07-C · Day 12**
>
> We have established contact with three additional shelters. Estimated surviving regional population is 2,814. Requests for external assistance remain unanswered. The lower atmosphere continues to obstruct visual confirmation of our position.

#### 08 · The Lower Monitoring Station

An underside window and maintenance platform can be seen in flight. Provide another route using diagrams from above. Sensors and long-range imaging look down into shifting cloud. Distant forms remain ambiguous.

> **08-A · Day 43**
>
> The clouds cleared beneath us this morning. For the first time since the event, we could see the surface. I had spent the last six weeks trying to convince everyone that the emergency services would eventually reach us. I don't think I will be telling them that again.

> **08-B · Final planetary transmission**
>
> Source location unresolved. “…remaining population…” “…northern atmospheric systems…” “…unable to maintain…” “…do not attempt descent…” Signal lost.

#### 09 · The Preservation Vault

Stable formation, 15–35 m. Seed banks, failed containers, a few active preservation units, specimen archives, skeletons, a garden and labs. Recover viable varieties and specialized growing instructions. Recognize the child from the shelter as an adult researcher.

> **09-A · Mira Solen**
>
> We have identified 417 native plant species that are no longer present in the surviving region. Viable genetic material remains available for 163. Whatever happens to us, I would like to believe that someone will see these forests again.

> **09-B · Lina Solen, 27 years later**
>
> Mother never managed to flower the silver canopy specimens underground. I discovered last winter that they respond to the colour of the light more strongly than its intensity. The first one opened this morning. I wish she could have seen it.

#### 10 · The Underground Settlement

Plateau or mountain, 20–50 m. Connect homes, gardens, classroom, workshop and gathering space with partly collapsed corridors. Allow restoration. Convey decline through empty rooms and ordinary records.

> **10-A · Describe the ocean**
>
> The ocean was very large and made of water. You couldn't see the other side. There were animals living inside it that were bigger than our entire residential chamber. Grandmother says she saw one when she was little. I think she might be making that part up.

> **10-B · Population register**
>
> Year 18 — 1,406. Year 31 — 918. Year 47 — 504. Year 62 — 213. Year 84 — 71. Year 97 — 19.

> **10-C · Relocation notice**
>
> Remaining residents will be transferred to the ATLAS residential wing. Heating and atmospheric circulation within the western district will be discontinued following evacuation. Personal belongings may be recovered at a later date.

#### 11 · Meridian Control Centre

Under the demonstration site, 40–80 m where thickness permits. A damaged operations floor, projection equipment, access corridors and isolation switches preserve the event. Confirm the feedback mechanism and why shutting down HELIOS would endanger every surviving region.

> **11-A · Activation record**
>
> 06:14:00 HELIOS connection verified · :02 primary array online · :06 regional synchronization · :09 suspension threshold reached · :11 compensation request · :12 14 external arrays responding · :13 206 · :14 1,892 · :15 emergency isolation requested · :16 isolation failed · :17 geological reference lost.

> **11-B · Elara's final research**
>
> We believed the orbital installation would establish a controlled point of gravitational attraction. Instead, we created a feedback network capable of drawing geological material toward it across the entire planet. Every installation attempting to correct the imbalance increased it. By the time we understood what was happening, the original experiment had been inactive for nearly eleven minutes. The process was continuing without us.

> **11-C · Final warning**
>
> HELIOS cannot simply be deactivated. The surviving regions are now dependent upon its continued operation. ATLAS must remain functional for as long as there is land above the clouds.

#### 12 · ATLAS

Deep central mass, 40–80+ m. Beyond a buried entrance the lights, ventilation and door respond. Use vertical machinery, distant moving parts, residential rooms, air processing, HELIOS communications, stabilization and operations. In Aren’s room leave a matching painted pot with a dried flower and a handwritten label underneath, *Lina’s garden*. No explanatory notification.

> **12-A · Aren Solen**
>
> There hasn't been anyone else here for sixteen years. The residential systems continue preparing breakfast for four people every morning. I've tried changing the occupancy settings twice. I've decided I rather like the company.

> **12-B · Last personal entry**
>
> I planted the last of Grandmother's Moonveil seeds in the eastern cultivation chamber. One of them opened last night. I understand now why she kept drawing them in the margins of her research notes. The archive is complete. Everything I know how to preserve is here.

> **12-C · Final maintenance instruction**
>
> Regional stabilization is operating within acceptable limits. HELIOS remains responsive. Automated maintenance should continue for the foreseeable future. I have transferred all remaining operational authority to ATLAS. No further manual intervention is anticipated.

The first live regional terminal reads **ATLAS · Autonomous Territorial Life and Atmospheric Stabilization**. VEYRA-07 · Stable · Field variance 0.004% · HELIOS connected · Last operator 3,842 years ago · Registered residents 0 · Active regions 1,247 · Habitation unknown · Unregistered visitor detected. Show the network against an obscured planet. The count measures active systems, leaving survival unresolved.

> Regional botanical archive available.
>
> Preservation Initiative incomplete.
>
> Would you like to resume?

Allow refusal, return and free building. Leave the player beside a functioning machine in a world they may choose to tend.

## Further ideas · Unscheduled

- Additional aircraft, vehicle customization, architectural collections, luminous patterns, world types and sharing worlds and blueprint libraries.
- Gardens and farming — explore optional alien planting beds and detailed greenhouse furnishings. Let a garden thrive while the player is away. Try growing lantern pods whose quiet responses to wind take on the surrounding biome's timbre. Keep this free of chores, penalties and progression gates.
- Water — terrain-following rivers and streams, waterfalls, larger waves, docks, floating platforms, swimming and underwater exploration. Resolve how excavations, dams and terrain edits affect flow first.
- Regional diversity — expand beyond Kestrel Basin with snowfields, autumn woods, temperate rainforest, rocky coasts, dry canyons, volcanic regions and wetlands, keeping existing seeds intact.
- Photography — hide HUD, compose with free camera, field of view, depth of field and exposure, preview weather and time, capture high-resolution images and restore the original play state.
- Flight boundaries — explore larger flight margins, atmospheric turn-back cues and a separate ocean-island option for a future coastal world.

### 4.7 · Wildlife and environmental detail · Deferred

Wait for the world theme before selecting species. Keep habitat, movement, time-of-day behaviour and reactions independent of models so fictional species could fill the same roles. The original Earth concepts were circling alpine birds, flocks startled by approaching aircraft, meadow deer, shallow-water fish, butterflies, insects and nighttime fireflies. Stream activity near observers, keep density restrained and test reactions from the cockpit and on foot.
