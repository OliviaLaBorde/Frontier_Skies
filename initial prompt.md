# FRONTIER SKIES
## Autonomous Browser Game Development Experiment

We are building an original, visually ambitious, single-player 3D open-world exploration, flight and construction sandbox called **Frontier Skies**.

This project is an experiment in determining how far we can push modern browser-based game development using agent-driven engineering. Do not approach this as a conventional lightweight browser game or a disposable technical demonstration. Approach it as the foundation of a legitimate modern 3D game.

## Creative vision

The player explores an expansive wilderness using a small futuristic VTOL aircraft. They can fly through mountain ranges, across forests and lakes, land in remote locations, disembark, explore on foot and construct persistent outposts throughout the world.

The experience should emphasize:

- Freedom of movement and exploration.
- Beautiful, immersive natural environments.
- Satisfying flight and physical interactions.
- Modular construction and customization.
- Emergent sandbox gameplay.
- Atmospheric realism and a sense of isolation.
- Exploration without mandatory combat, survival mechanics or missions.

The aesthetic should be grounded, cinematic, atmospheric and subtly futuristic. Think plausible near-future technology situated in a vast natural wilderness.

Avoid cartoonish, low-poly or visibly primitive geometry as the primary aesthetic.

## Technical stack

Preferred stack:

- Babylon.js using WebGPU as the primary renderer.
- WebGL 2 fallback where practical.
- Havok WebAssembly physics.
- TypeScript with strict typing.
- Vite for development and bundling.
- Native HTML and CSS for menus and overlays.
- Web Workers where appropriate.
- IndexedDB for persistent world and player state.
- glTF/GLB for external 3D assets.

Do not introduce React, a backend, authentication, multiplayer or unnecessary enterprise infrastructure.

You may modify these technical decisions if you identify a compelling reason, but document your reasoning.

The initial target is modern desktop browsers on a gaming-capable Windows PC. Mobile gameplay support is not currently required.

## Architecture

Establish a modular, extensible architecture with clear separation between:

- Engine initialization and lifecycle.
- Rendering and graphics configuration.
- Simulation and physics.
- Terrain and procedural world generation.
- World streaming and entity management.
- Environmental systems.
- Input and camera management.
- Player movement.
- Aircraft simulation.
- Construction systems.
- Asset management.
- Audio.
- Persistence.
- UI.

Use deterministic procedural generation with configurable world seeds. Persistent modifications must eventually be stored separately from procedurally generated base world data.

Use fixed-timestep simulation where appropriate and decouple simulation from rendering.

Avoid unnecessary abstraction, but do not place the entire game in a single monolithic file.

## Visual quality

Visual quality is a primary objective of this experiment, not something to be deferred until the end.

Explore appropriate modern rendering techniques, including:

- Physically based materials.
- HDR environment lighting.
- Atmospheric scattering.
- Distance fog and aerial perspective.
- Dynamic shadows.
- Ambient occlusion.
- Tone mapping and color grading.
- Realistic terrain material blending.
- Reflective and animated water.
- Dense, instanced vegetation.
- Procedural environmental variation.
- Distance-based level of detail.
- Cloud rendering.

Implement these techniques pragmatically based on their visual contribution and performance cost.

Use high-quality, legally available external models and textures where beneficial. Prefer CC0 or similarly permissive assets. Maintain an asset attribution and license manifest. Do not rely on unauthorized proprietary game assets, paid assets or unreliable runtime hotlinks.

Procedurally generate assets where doing so produces convincing results.

## Autonomous execution workflow

I will frequently be controlling Codex remotely from my phone and will not be available to interactively test small changes on my desktop.

Therefore:

- Work autonomously within the currently authorized stage.
- Make reasonable technical and creative decisions independently.
- Do not stop for minor decisions or routine confirmations.
- Use automated tests, browser automation, screenshots, diagnostics and performance measurements wherever available.
- Visually inspect rendered output yourself where tooling permits.
- Do not consider a successful TypeScript compilation sufficient evidence that the game functions correctly.
- Clearly distinguish verified behavior from assumptions.
- Do not claim WebGPU performance based on tests performed using software rendering or WebGL fallback.
- Do not spend excessive time building elaborate test frameworks at the expense of producing a playable experience.
- Do not create git commits or push to remote repositories.

Each stage is a substantial, independently reviewable development pass.

Aim to complete each authorized stage within approximately 45–60 minutes. Treat this as a soft execution budget, not an obligation to consume the entire time. If the stage is growing beyond that budget, prioritize a coherent, working implementation, document unfinished work and stop.

Do not begin the next stage without my explicit authorization.

## STAGE 1 — World and rendering foundation

Establish the game architecture and create an impressive, explorable 3D environment.

### World generation

Create an initial approximately 4 km × 4 km region containing:

- Mountain ranges.
- Valleys and rolling hills.
- Dense forests.
- Open meadows.
- Rocky terrain.
- At least one substantial lake.
- Traversable areas suitable for future construction and aircraft landing.

Use layered noise, biome rules and terrain shaping to produce coherent natural geography rather than undifferentiated noise-generated hills.

Implement terrain chunking, distance-based detail management and deterministic regeneration.

Design the world architecture to support expansion beyond the initial region.

### Environmental rendering

Implement:

- Terrain materials with convincing grass, soil, rock and sand transitions.
- Vegetation distribution based on terrain and biome characteristics.
- Trees, shrubs, grass and rocks.
- Water rendering.
- Atmospheric sky and distant haze.
- Directional sunlight and shadows.
- Configurable time of day.
- Appropriate post-processing.

Prioritize a cohesive and attractive environment over the number of rendering effects.

### Exploration

Provide:

- A controllable first-person player.
- Ground collision and gravity.
- Walking, running and jumping.
- Mouse-look and standard WASD controls.
- A temporary unrestricted aerial exploration camera to inspect the world from altitude.
- A mechanism to reset the player if they become stuck or fall outside the world.

The aerial exploration camera is a development tool, not the eventual aircraft implementation.

### Diagnostics

Provide a toggleable development overlay showing:

- FPS and frame time.
- Active renderer.
- Player coordinates.
- Loaded terrain chunks.
- Approximate rendering workload.
- World seed.

Provide basic graphical quality settings.

Target 60 FPS on a reasonably capable desktop GPU, but report actual observed performance and testing limitations rather than assuming the target has been achieved.

### Stage 1 completion criteria

- The project launches and builds successfully.
- The player can explore the environment on foot and from the air.
- The world is visually cohesive and demonstrates meaningful elevation, vegetation and atmospheric variation.
- Terrain generation is deterministic.
- Chunk management functions without obvious terrain gaps.
- The architecture provides a reasonable foundation for the aircraft and construction systems.
- No known fatal runtime errors remain.

## STAGE 2 — Aircraft and flight

Implement a fictional near-future VTOL aircraft.

Features:

- Vertical takeoff, hovering and landing.
- Forward flight with believable acceleration, inertia and drag.
- Pitch, yaw and roll.
- Responsive controls with configurable flight assistance.
- First-person cockpit and third-person chase cameras.
- Aircraft collision and ground contact.
- Player entry and exit.
- Seamless transition between aircraft control and on-foot exploration.
- Basic flight instrumentation.
- Aircraft engine and environmental audio.

Prioritize satisfying flight over strict aerospace simulation.

Design the aircraft system to support additional vehicles and independently configurable flight characteristics in the future.

The player must be able to fly across the world, identify a suitable landing area, land, leave the aircraft, walk around and return to it.

## STAGE 3 — Modular construction

Implement a substantial creative-mode construction system.

Initial building pieces:

- Foundations.
- Floors.
- Walls.
- Windows.
- Doorways and functional doors.
- Flat and sloped roofs.
- Stairs and ramps.
- Support columns.
- Platforms.
- Landing pads.
- Railings.
- Interior and exterior lights.

Construction functionality:

- First-person placement mode.
- Transparent placement previews.
- Valid and invalid placement indicators.
- Grid and connection-point snapping.
- Rotation and vertical adjustment.
- Terrain-aware foundation placement.
- Collision validation.
- Removal and replacement.
- Walkable building interiors.
- Undo and redo where practical.
- Persistent construction data.

Support both functional outposts and creative architectural experimentation.

Avoid restricting construction to a handful of predetermined locations. The player should be able to build throughout the world wherever terrain and placement rules permit.

Resource costs are not required initially.

## STAGE 4 — Living environment

Expand the world simulation and exploration experience.

Implement appropriate combinations of:

- Dynamic day/night cycles.
- Changing weather.
- Atmospheric clouds.
- Rain and fog.
- Wind affecting vegetation and aircraft.
- Positional environmental audio.
- Discoverable ruins and remote facilities.
- Interesting natural landmarks.
- Resource deposits.
- Optional collection mechanics.
- World navigation tools.
- Map and waypoint systems.
- Persistent discovery state.

Create environmental variety without cluttering the world with repetitive markers or mandatory objectives.

## STAGE 5 — Optimization and polish

Refine the experience into a cohesive playable sandbox.

Focus on:

- CPU and GPU profiling.
- Terrain streaming and memory management.
- Draw-call reduction.
- Vegetation and mesh LOD.
- Elimination of avoidable frame-time spikes.
- Loading experience.
- Graphics quality presets.
- Gamepad support.
- Input customization.
- Save/load management.
- Flight and movement refinement.
- Construction usability.
- Cohesive, minimal game UI.
- Environmental visual polish.

Identify remaining technical limitations and opportunities for future development.

## Project continuity

Maintain concise project documentation in the repository:

- `README.md` — setup, launch instructions and controls.
- `ARCHITECTURE.md` — architecture and important technical decisions.
- `ROADMAP.md` — stage objectives and current progress.
- `ASSETS.md` — external asset sources and licenses.
- `STATUS.md` — current implementation state, known issues and recommended next actions.

Update these at the conclusion of each stage so future agent sessions can resume efficiently.

## Stage completion report

At the end of each authorized stage, provide:

1. A concise summary of what was implemented.
2. Screenshots of actual rendered gameplay where possible.
3. Launch instructions and controls.
4. Automated verification results.
5. Observed performance and testing environment.
6. Known issues and unfinished objectives.
7. Important architectural decisions or deviations.
8. Readiness to proceed to the next stage.

Keep the development server running if practical.

## Initial authorization

You are authorized to plan the overall project and implement **Stage 1 only**.

Use your creative and technical judgment. Produce the most visually convincing and robust environment achievable within the execution budget.

Begin now. Stop at the Stage 1 completion checkpoint and await my authorization before implementing Stage 2.