# Assets and licensing

## Workshop materials · Pass A.1

`public/textures/workshop.webp` is an original 1024 × 1024 material atlas. Run `node tools/workshop-atlas.mjs` with the project's Playwright and local Chrome to bake the seeded grain, wear, tool contact shading and metal finishes. Red and blue store normal slopes, green stores the tone multiplier and alpha stores roughness. The labels and stamped tool markings come from `src/build/furniture/workshopPrints.ts`. No external artwork or new dependencies.

## Stage 5H

The [creative tools captures](screenshots/stage5h/) are original in-engine images from isolated test worlds. Moonlit reef layers existing procedural pigments. This pass adds no external textures, models, sounds, fonts or dependencies.

## Stage 5G

`screenshots/stage5g/`, `public/showcase/rift.jpg` and the film in `public/showcase/frontier-skies.mp4` are captures of this game. The preview and closing title use the existing Frontier Skies mark. The film combines scripted camera passes, time changes and gameplay actions in disposable Aether Rift and Kestrel Basin worlds, including a painted Luminous Vault. Its stereo sound comes from the game's own Web Audio mix with level adjustments and crossfades. No new third-party art, music or sound samples. The existing game asset credits below apply.

Chrome captured VP9 and Opus. FFmpeg 7.1 encoded the 1280 × 720, 30 fps H.264/AAC delivery copy. Capture tools and intermediate movies are excluded from the build and repository.

## Stage 5F

The loading screen uses original CSS scenery and the existing mountain mark. My Worlds generates local JPEG thumbnails from the game canvas. The images in `screenshots/stage5f/` are local Chrome captures on Aether Rift, seed 71403. No new external assets.

## Stage 5E

`screenshots/stage5e/` contains local Chrome captures from Aether Rift and Kestrel Basin, seed 71403. These use the existing game assets. No new dependencies or external content.

## Stage 5D.1

`screenshots/stage5d1/` contains local Chrome gameplay captures from Kestrel Basin and the Glasslands rock comparison from Aether Rift, both seed 71403. The structures use the existing game models, materials and lettering. No additional external assets or dependencies.

## Stage 5D

The images in `screenshots/stage5d/` are local game captures of the Kestrel Basin retreat, hangar, synthetic outpost and excavation, and the existing Seven Lights paint fixture on Aether Rift. Repeated items use the original construction models and materials. No new third-party assets or dependencies.

## Stage 5C

The six intermediate crowns use the existing seeded tree generator and local materials. The images in `screenshots/stage5c/` are original game captures on Aether Rift, seed 71403. No new external assets, licences or dependencies.

## Stage 5B

The graphics panel and lake views in `screenshots/stage5b/` are original in-game Chrome captures on the seeded Aether Rift. The lightweight sky reflection reuses the game's existing procedural sky colours and noise. No new external assets or licences.

## Stage 5A

`tests/fixtures/seven-lights.frontier.json.gz` is a compressed, original test world from the seven-pattern painting route in `tests/landscape-browser.mjs`. It contains the Archipelago recipe, a viewpoint and luminous paint. The images in `screenshots/stage5a/` are original browser captures. No personal save or third-party assets were added.

## Aether Rift

The seven bioluminescent paint patterns, cave spill and palette accents (including the SVG swatches in `src/terraform/`) are original procedural effects. The five Aether surfaces reuse the local grass, ground, gravel and cliff textures below. Images in `screenshots/lumen/` are browser captures from an isolated Archipelago save. No new external assets or licenses.

The F3 mixer and WAV capture use native Web Audio. Heel and forefoot bursts, scuffs, cave rumble and stereo reflections are synthesized at runtime in `src/audio/sound.ts` and `src/audio/stone.ts`. They require no external recordings. The [mixer screenshot](screenshots/stage49f/mixer.jpg) shows the live game with Wave wash isolated.

Stage 4.9F synthesizes original seed-pod impacts, leaf grains, water and resonances locally with Web Audio in `src/audio/habitats.ts`. The animated motes, mist and rotor spray in `src/render/drift.ts` use procedural geometry and shaders. No samples, third-party assets, dependencies or licenses were added. `screenshots/stage49f/` contains captures of the running game.

Stage 4.9E draws original shaded-relief maps, contour lines, launch markers and thumbnails from the generated region in `src/worlds/chart.ts`. The menu uses system fonts, CSS and inline SVG. No new external assets or licenses. `screenshots/stage49e/` contains captures from the running game.

Stage 4.9D adds locally generated landforms, lakes and half-metre rock volumes in `src/world/formation.ts` and `vaults.ts`. The Elders reuse the original Ironwood mesh. Mineral gardens reuse the game's crystal and basalt geometry. The survey, atmospheric colour variations and observation deck attachments use existing project assets. No new third-party assets or runtime downloads. `screenshots/stage49d/` contains in-game captures.

Stage 4.9C adds original, locally generated Ironwood and Sail Tree geometry, translucent glass sedges, star blooms, inverted roots, bracket fungi and spore particles. See `src/render/specimens.ts`, `colonies.ts` and `botanicalAtlas.ts`. The habitat map, field atlas tint, material emission, wake and halo effects are generated in code. The existing texture licenses below still apply. No new external assets. `screenshots/stage49c/` contains in-game captures.

Stage 4.9B adds original folded rock strata, mineral inclusions, pale crusts and exposed veins in `src/render/geology.glsl` and the land and foliage shaders. The basalt bundles, crystal fans and distant variants in `src/render/minerals.ts` are original procedural meshes. They reuse the existing licensed cliff and gravel textures below. The detached terrain and scatter are generated locally. No new downloads or third-party licenses. `screenshots/stage49b/` contains captures of the running game.

Stage 4.9A adds original procedural Crown Spire, Veil Tree, Helix Pine, Lantern Tree and fan rosette meshes in `src/render/specimens.ts`. Frond veins, foliage colors, seeded grass, flowers, curled shoots and both distant tree views are generated locally by `src/render/botanicalAtlas.ts`. The trunk shader reuses the bark texture listed below. Amber pod patterns use procedural shader detail. No additional third-party files, licenses or runtime services. The images in `screenshots/stage49a/` are local Chrome captures of the running game.

The ringed planet, cloud deck, luminous fractures, satellite terrain and underside are original procedural effects and geometry. The suspended bay reuses the existing Peregrine hangar and structural kit. Rock detail uses the terrain textures below. No additional downloads or third-party licenses.

## Terrain and bark

All six local files in `public/textures/` are 1K diffuse JPEGs from Poly Haven, released under [CC0 1.0](https://polyhaven.com/license). The game applies its own tint, scale, layering and lighting. It makes no runtime requests to Poly Haven.

| File | Source | Use |
| --- | --- | --- |
| `grass_path_2.jpg` | [Grass Path 2](https://polyhaven.com/a/grass_path_2) | Grass and path detail |
| `aerial_grass_rock.jpg` | [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) | Broad turf and alpine breakup |
| `forest_ground_04.jpg` | [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) | Forest soil and exposed earth |
| `rock_face_03.jpg` | [Rock Face 03](https://polyhaven.com/a/rock_face_03) | Cliffs and boulders |
| `sandy_gravel.jpg` | [Sandy Gravel](https://polyhaven.com/a/sandy_gravel) | Beaches |
| `bark_willow_02.jpg` | [Bark Willow 02](https://polyhaven.com/a/bark_willow_02) | Stylized bark detail on trunks |

The landscape, foliage atlas, tree and stone meshes, cloud and water shaders, mountain mark and HUD icons were created for this project. Screenshots in `screenshots/` are game captures. Fonts use the system stack. No external models, music or sounds are included.

## Peregrine XV-7

The airframe, cabin, lift assemblies, skids, markings and instrument graphics are original procedural assets in `src/flight/`. The screens and decals share a local canvas texture. The game creates motor, fan, wind, water and contact sounds in `src/audio/sound.ts` with Web Audio. The moon, star field and light beams use original shaders with no extra textures. There are no sample downloads or recorded tracks.

## Construction kit

All buildings, desk instruments, moving door leaves, landing marks and fixtures use original geometry in `src/build/models.ts` and `src/render/geometry.ts`. Markings and terminal displays are drawn in `src/build/view.ts`. Mechanical sounds use filtered Web Audio noise.

Stage 4.6B adds original parametric models in `src/build/architecture.ts` and `plate.ts`, the lake house layout in `lodge.ts` and catalogue images rendered directly from these models in `thumbnails.ts`. The material swatches and procedural finishes use CSS and `outpost.frag`, including the existing local cliff and noise textures. Images under `screenshots/stage46b/` are in-game captures. No new external models, textures, fonts, packages or licences were added.

## Furniture and decoration

Stage 4.6C adds 100 original procedural models in `src/build/furniture/` and three layouts built from the local kit. The fabric treatment, patterned rugs, plants, instrument faces, framed landscape and charts are original. `prints.ts` draws eight 512 × 256 panels in the existing site atlas at runtime, using local system fonts. The catalogue renders the in-game geometry. Images in `screenshots/stage46c/` are actual gameplay captures. No third-party GLBs, images, fonts or dependencies were added.

## Living environment

Stage 4 uses original local assets. `src/living/landmarks.ts` builds the aqueduct, relay dish, refinery, tower, alpine rock formations and mineral seams. Their materials reuse the construction shaders and the CC0 rock texture above. `src/living/chart.ts` draws the atlas directly from terrain and vegetation data. Its symbols and field notebook illustration are original canvas drawings and inline SVG.

Rain ribbons, canopy beads, fog, sky and the Skerry Light beam are procedural shaders in `src/render/`. `src/audio/wilderness.ts` generates stereo rainfall and positional ambience with Web Audio noise, filters and panners. No recordings, map tiles, fonts, dependencies or other external assets were added for this stage.

## Terrain tools and bore study

The tool icons, overlay, scalar field, tunnel and chamber geometry are original procedural work. The study uses the existing terrain textures, torch and shaders. Marching tetrahedra uses a locally written six-tetrahedron decomposition without external lookup tables. Stage 4.5A adds no external assets or dependencies.

## Interactive excavation

Stage 4.5B generates tunnel geometry, the brush outline and falling rock chips locally. The walls reuse the existing cliff texture and terrain shader. Digging and backfill sounds use synthesized noise and filters in `src/audio/sound.ts`. No new external assets, recordings or dependencies were added.

## Ground materials and object management

Stage 4.5C reuses the local CC0 terrain maps credited above. Meadow mixes grass_path_2 and aerial_grass_rock, Earth uses forest_ground_04, Sand uses sandy_gravel, Gravel mixes sandy_gravel and rock_face_03, and Granite uses the existing cliff projection. The palette thumbnails use the same local JPGs. The brush icons, selection lighting, falling spruce transforms and fragment bursts are original. Tree and rock sounds use Web Audio noise envelopes. This stage adds no external assets or dependencies.

## Underground environment

Stage 4.5D reuses the local CC0 rock_face_03 texture for fractured and damp surfaces. Mineral bands, relief, light scattering, dust, water droplets and splash particles are original procedural effects. The ceiling fixture, desk and path lights use the existing construction kit. The reverb impulses, filtered air and water impacts are synthesized locally with Web Audio. No new external assets, samples or dependencies were added.

## Excavation refinement

Stage 4.5E uses original distance-field operations, inline SVG brush icons, projected wire guides and shader overlays. The tools reuse the rock materials, debris and procedural drill and packing sounds. No external files, licenses or runtime dependencies were added.

Stage 4.6A reuses the existing local cliff, alpine gravel, foliage and noise textures. Placement, rock strata, shading, frost and high-elevation foliage colour are original procedural work. The comparison images in `screenshots/stage46a/` are gameplay captures. No external asset or package was added.

## Runtime dependencies

- [Babylon.js](https://github.com/BabylonJS/Babylon.js) core 9.40.0, Apache-2.0. Vite copies the bundled glslang and twgsl compilers and Babylon license from the installed package into `public/compiler/` and the build. Keep those files paired with the locked engine version.
- `@babylonjs/havok` 1.3.14, MIT per its packaged LICENSE. Vite bundles HavokPhysics.wasm from the installed package and copies the notice to `public/compiler/Havok-LICENSE.txt` and the build.

Exact tooling and transitive dependency versions are in `package-lock.json`.

## Airfield and underground kit

Stage 4.6D adds original procedural meshes in `src/build/infrastructure/`, eight original sign panels drawn with system fonts and shader-based deck markings. The hangar reuses the project’s existing ceiling lights, locker, trolley, materials and interaction sounds. All images in `screenshots/stage46d/` are actual Chrome game captures from the automated test world. No new fonts, external models, texture downloads, audio files or dependencies are required.

## Lighting and atmosphere

Stage 4.6E adds original procedural luminaire and wall switch geometry in `src/build/lighting/model.ts`. Catalogue thumbnails use those meshes. The fixture palette and visibility textures are generated in memory. Switching reuses the existing synthesized cue. Images in `screenshots/stage46e/` are in-game Chrome captures of temporary test saves. No new external assets, fonts or runtime dependencies were added.

## Creative tools

Blueprint cards reuse the catalogue mesh rasterizer and the player's chosen finishes. Selection corners are generated from collision bounds. The images in `screenshots/stage46f/` are gameplay captures of an isolated local test world. Stage 4.6F adds no external art, fonts, sound or dependencies.

## Interactive facilities, forest and shore

The instrument dials, storage and rest panels, conifer profiles, canopy tints, foam and wet shoreline are original procedural work. The shallows reuse the existing sand texture listed above. Footfalls use filtered Web Audio noise with varied contact and scuff envelopes. No new models, textures, recordings or third-party libraries were added. The supplied gameplay clip served as a visual bug reference only. Stage 4.8 screenshots are local game captures.
