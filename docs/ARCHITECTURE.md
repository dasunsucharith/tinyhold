# How it fits together

| Part | Files | Job |
| --- | --- | --- |
| World | `src/world/` | Endless seeded terrain in 32x32 column chunks, 96 high. Only changed chunks are saved. |
| Simulation | `src/sim/` | Time, weather, disasters, villages. Fixed 0.1 s steps. No graphics code, so it also runs in Node. |
| Drawing | `src/render/` | Terrain streaming, shaders, lighting, lens, and every moving thing. |
| Third person | `src/sim/embody.js` | Playing as one person: walking, what can be done nearby, people who come along. |
| Command | `src/sim/command.js` | Strategy mode: placing, research queue, work shares, orders to people, led armies, aims. |
| App | `src/main.js`, `src/ui/` | Modes, camera, input, interface. |
| Desktop | `electron/` | Window and the encrypted OpenRouter key. |

## Why it stays fast
- **The visible circle.** Only chunks that touch the circle around the camera are generated, meshed and drawn. The cut edge is a thin wall of quads rebuilt when the circle moves.
- **Background meshing.** Workers turn blocks into geometry. Faces with the same material and shading merge into larger rectangles.
- **Seasons, snow and night are shader values**, so they cost no rebuilding.
- **People, animals, cars, clouds and particles** are rounded shapes in a few instanced batches.
- **Material and leaf textures are painted once at start-up** (`src/render/bake.js`) from seeded noise, so the shader only looks them up.
- **Half detail from afar.** When the camera pulls back, chunks are rebuilt with half as many pieces.

## Fine drawing on a coarse grid
The simulation, saves and building plans still use whole blocks. Only drawing hides them. `src/world/mesher.worker.js` lays one smooth height field over the ground, turns leaves into cards, logs into round trunks, stepped roofs into slopes and window blocks into windows. `src/world/surface.js` reads the same height field, so feet and wheels touch what is drawn.

- `src/world/arch.js` draws whole building parts. A plan calls `p.shape(kind, data, () => place blocks)`: the blocks stay in the world for building, damage and saves, while the mesher hides them and draws the real shape. Wrapping blocks in `shape` must never change which blocks are placed.
- `terrain.js` watches how much of each shape still stands. It redraws a part when that changes, and reports a roof that breaks to the physics (`onfall`).
- `src/render/sculpt.js` holds the sculpted parts of animals and vehicles and paints coats. `src/render/physics.js` moves rubble, logs and falling trees.
- `src/render/ripples.js` runs the waves around the camera on the graphics card: a 384 x 384 grid of height, speed and foam over 96 cells, with banks as walls. `drop()` pushes the surface; `physics.js` `ring`, `wake` and `splash` all go through it. `waves()` in `materials.js` adds the wind waves.
- `src/sim/talk.js` holds conversations. They live outside the save, in a list per village, and only change what people look like, say and how long they stay.
- `src/render/rooms.js` furnishes the one building that stands open and seats the people who are in it (`p.hidden` at home, or `p.in` while a task runs indoors). Building plans carry `room` (walls, floor height, floors, door). The cut itself is `opened()` in `materials.js`, shared by the picture and the shadows. `src/render/cabins.js` does the same for vehicles.

- `src/sim/streets.js` plans and lays each town's streets. `v.streets` (grid lines and edges) is saved; `W.way` (tile kind: carriageway, pavement, crossing) and `W.plot` (tiles kept free) are rebuilt from it by `chart`. `modernise` gives older saves their streets on loading.
- `src/render/traffic.js` turns the streets into lanes and drives on them: right-hand traffic, one vehicle at a time in a junction, braking for `v.feet` (people on or about to step on the road). It also draws paint, kerbs, signals and park furniture (`plan.props`). Traffic is only for show and is not saved.
- `src/render/motion.js` blurs by camera movement, worked out from depth and the last frame's view. It switches itself off while the camera rests and on sudden jumps.
- `src/render/rig.js`: joints and rounded shapes. `people.js`: poses, clothes by land and age. `animals.js`: species and gaits. Stride follows the distance really travelled, so feet do not slide.
- `src/sim/lands.js`: the six homelands, their climate and building styles. `blueprint(role, age, seed, rot, land)` uses them.

## Politics and war
- `src/sim/history.js` is data: governments, characters, weapons, reasons to quarrel, moments, first failures.
- `src/sim/realm.js` holds relations between villages, groups on the road (`bands`) and `battles`. It is saved with the game; older saves get a fresh one. Leaders, unrest, arms and invention trials live in `village.js`. It also spreads knowledge (`lore`, `lag`), founds and loses towns (`settlers`, `found`, `loyal`, `conquer`; `village.flag` is the id of the owner) and lays roads (`link`). Politics handles one village per turn, so the work never lands in a single frame.
- Soldiers are real villagers. While `p.band` is set, the village does not give them work or draw them. If a save has a soldier without a band, they are sent home on loading.
- `src/render/war.js` draws bands, machines, shots, flags and prototypes. The simulation only sends events such as `shot` and `fire`; what hits is already decided.
- `src/render/body.js` holds the sculpted shapes for people, birds and animals, with plainer copies for a distant camera.

## Ideas worth keeping
- A building is a list of blocks. Building, repairing and upgrading are the same task: place whatever differs from the plan.
- The council always chooses from a list of valid options (`Village.options`). The built-in council and a language model use the same list, so a model can choose badly but cannot break the rules.
- Disasters leave `scars`, which make related inventions cheaper. That is how a village learns.
- Builders only pick sites that a road can reach, and abandon a site that nobody has worked on for four days. Without this a village could stall forever.

## Land, animals and music
- `src/sim/sky.js` holds the seasons and weather as tables per homeland: which spells are likely, crop yield, how work shifts, firewood, feasts. `Game.stepWeather` eases `weather` towards the current spell and keeps lying snow and wet ground. Drawing only reads those values. Hot lands never show winter colours; `main.js` blends by the climate under the camera.
- `World.gen` is the land recipe. Saves store it, so changing the recipe means adding a new number, never editing an old one. New blocks go last in `blocks.js` for the same reason.
- Waterfalls are placed at most one per 160-block cell, wholly inside it. `node tools/landcheck.mjs` checks that none leak.
- Animals are data in `src/render/animals.js`. They are drawn around the camera and are not part of the simulation or the save; only the journal is saved.
- Music is written in `src/sound/tunes.js` and played by `src/sound/score.js`, unless there are fitting files in `src/music`.

## Water, clouds and falling things

- `waterMaterial` layers three moving samples of one baked ripple texture. `Stage.reflect` draws the land from below the surface into a small target every other frame; low quality skips it.
- `cloudCov` is the single map of the clouds. The cloud layer, its shadows and its reflections all read it, so they always agree. The layer is marched in 18 steps inside the visible disc.
- `src/render/physics.js` is for show only and never feeds back into the simulation. Bodies are capped at 460 and sleep once still; ten trees can fall at once. A falling tree is built by the same mesh worker as the standing one, and turned by its own matrix while its colours stay put.

## How a frame is drawn (0.7.0)

`render/air.js` draws the scene in stages, using camera layers:

1. Layer 0, everything solid, with depth kept.
2. Half size: corner shading and a march through the air (mist and sunbeams, using the shadow map), smoothed, then laid over the solid scene.
3. Layer 1: water, rain, snow and particles. These read the solid scene's depth and colour (`U.uDepth`, `U.uScene`) for soft edges and refraction.
4. Layer 2: clouds, at half size.

The `low` setting skips stage 2 and all depth reads (`U.uDeep` is 0). Anything new and see-through must go on layer 1.

`render/fx.js` holds every particle as one batch of camera-facing cards. Call `actors.puff()`; the look follows from how it moves, or pass `k`. Call `actors.lamp()` each frame for firelight; only the three strongest are lit.

## Lines, great works and several towns (0.19.0)

- `sim/lines.js` surveys, lays and runs railways and ships. A survey reads the shape of the land without generating chunks, bends the route like a steel ruler held at both stations, and keeps every slope under 0.16. `render/lines.js` draws them.
- `sim/air.js` finds level ground for an airfield, paves it, and plans each flight from stand to stand above the land and the rooftops. One route serves both directions, and a route is planned again when the towns below have grown. `render/flight.js` draws airports, aircraft and the balloons, gliders and stunt planes.
- `sim/sorties.js` flies the planes over a battle and decides what their bombs and guns hit. `render/airforce.js` draws them, the patrols and the parachutes. Anything quick in the air is handed to `render/motion.js`, which blurs it by its own movement and by how close it is to the camera.
- `sim/works.js` holds the great works and the chosen goal; `render/works.js` draws the launch pad and the launch.
- `game.home` is always the first village. `game.seat` is the town the player gives orders to: any village with the same flag. `game.lead()` marks all of them as led. Wars belong to `home`; `realm.cause()` lets an army from a sister town fight them.

## Sleep, crews and rank (0.20.0)

- `sim/society.js` decides when each person sleeps (`bed`, `rest`), hands out crews, night shifts and council seats (`allot`), and holds what crews do (`serve`), the customs of the early ages (`custom`) and the odd theft (`nights`). `sim/ranks.js` has the names for every age.
- A person in a crew has `dept` and the job `serve`, and is left out of `allocate()`. `shift` is `'night'` for anyone who works while the rest sleep. `tier` runs from 0 (the leader) to 4 (children). `asleep` is set by the simulation; the rooms, the bedrolls and the panels only read it.
- `render/rooms.js` lays a mattress where there is most room when every bed is taken. `U.uLate` puts the windows out late in the evening.
- Service vehicles are ordinary cars with `svc` and, when they are needed somewhere, a `goal`. They pick the lane that brings them closer and stop beside it.

## Keeping clear of each other (0.20.1)

- `sim/crowd.js` runs once per town and step. `mingle` pushes people apart, makes them pass on the right and moves them out from under wheels. `open` and `redo` find a new way when a tile on the path has been built on, `out` leads people out of solid tiles, `coming` is the look before crossing, and `force` is the last resort when there is no path.
- `sim/haul.js` drives caravans, settlers and (out of their own town) armies. `trip` joins lanes in town to the country road, `park` picks a kerb, `clear` goes round obstacles, `pace` sets the speed. `findPath` has `wheels` (keep off pavements and away from walls) and `any` (blocked tiles at a price).
- `v.trucks` (from the sim) and `v.autos` and `v.hold` (from the renderer) let lorries, cars and people see each other. They are not needed for the sim to run; without a renderer there are simply no cars.

## Sound (0.21.0)

- `src/sound/synth.js` makes every instrument and effect from scratch, without an audio context, so it runs in two workers and in Node. `bank.js` asks for a sound the first time it is needed and drops instruments that have been silent for a few pieces. `node tools/soundcheck.mjs` checks every sound: volume, tuning, clean loops.
- `src/sound/tunes.js` holds the pieces as short text: melody and chords in scale steps. `score.js` chooses a piece for the moment, hands the parts to the instruments of the age, and schedules one bar at a time. `node tools/tunecheck.mjs` checks bars and strong beats.
- `src/sound/world.js` listens to what `actors` draws. `WORK` repeats the timing of the poses in `people.js`, so a changed pose needs the same change there. `ear()` turns a place into loudness and side; single sounds are capped, and everything lasting (engines, crowd, rain) is one loop each.
- `src/audio.js` is the mixing desk. Outdoor sound runs through one filter that closes when a building is entered.
- Grass: `actors.tread()` passes the 24 nearest walkers, with where they were a moment ago, to the land shader (`uTread`, `uTrail`).

## Nations (0.22.0)

- `src/sim/nations.js` lists the nations: land, wild biomes, town names, people's names. A village keeps `nation` and `land`; villages from old saves have no nation and keep a plain team flag.
- `src/sim/lanka.js` plans the Sri Lankan buildings and great works. `src/world/isle.js` draws the shapes only they use (stupa, Kandyan roof, courtyard, rock, viaduct, lotus).
- `src/render/flags.js` paints each flag once on a canvas and draws all of them as one waving cloth.
- `src/models/palm.json` is read by the world mesher, which puts a crown on every palm trunk. The leaf cells stay in the world for felling and saves, but are not drawn.

## Royal courts (0.22.1)

- `src/sim/castles.js` plans the palaces (role `court`): a gate in front, an open yard, the hall behind. The plan also gives `yard`, `posts` and `inner`, so only the hall and the walls block the way.
- `src/sim/royal.js` holds the household, the audiences and the royal days. `reign()` runs once a second and notices a new ruler, a partner or a birth by comparing with `v.reign`. `v.rite` is the day being kept; `v.march` is a procession on its way and is not saved.
- In a procession the sim places people straight on the line (`marching()`); carts stop for them.
- `src/world/royal.js` draws the shapes only palaces use. `src/render/regalia.js` holds royal dress, livery and what people carry.

## People (0.23.0)

- Bodies are made by `tools/blender`: `human.py` (body, from MakeHuman's CC0 base), `people.py` (hair, face, joints, the walk), `costume.py` (`WEAR`: what each nation wears in each time), `carry.py` (babies and pram) and `wear.py`, which thins them, bakes the cloth into a small picture and writes `public/people/<nation><time>.bin`. Remake one set with `-- japan 1`, the babies with `-- baby`.
- Times are 0 ancient, 1 middle ages, 2 about 1900, 3 today, 4 stone age, 5 the future. `TIME` in `src/render/folk.js` says which age of the world uses which.
- `src/render/folk.js` loads a set when a land and age first need it and draws everybody who shares a body in one call. The joints of all people go to the graphics card in one table, a row each. There is a near and a far version of each body.
- `people.js` still decides the pose. Joint offsets come from the body itself, and the size of a stride is measured from its own legs, so feet do not slide. `body.fit` brings gear cut for the old doll (helmets, belts, armour) to the new sizes.
- Each surface has a role (`PART` and `role()` in `wear.py`): skin, hair, top, lower, hat, cape, sash. Skin and hair are tinted per person, uniforms dye the top and lower, and a hat or cape can be left off.
- `src/sim/babies.js`: a child under two days old (`BABY`) belongs to a carer. `p.held` means carried and drawn by the carer (`carer.babe`); `p.crawl` means set down. `src/render/nursery.js` draws both, and the pram.

## Models from Blender (0.22.0)

- Each model is a script in `tools/blender`, so it can be made again and changed step by step. `common.py` turns profiles into shapes, shades the nooks, and writes a small file to `src/models`. `src/render/models.js` loads those files, and `actors.kit.put(name, ...)` draws them.
- To make one: `"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python tools/blender/flagpole.py`. Add `-- --preview <path>` for pictures and a file in `art` to open in Blender.
