# Where things stand

## Stages to 1.0

Each stage ends with a version that can be downloaded and played from the Releases page. Order and content can change along the way. Every version also takes at least one small detail or 3D model and makes it look better, in Blender first where that suits it.

**Stage 1: Play and lead (0.17), done**

**Stage 2: A world to look at for hours (0.18), done**
- Another pass over water, clouds, smoke, weather and light.
- Walking, working and talking animations made smoother and more varied.
- More detail inside buildings and vehicles, age by age.

**Stage 3: A living world (0.19), done**
- Trains, boats and railway lines between towns.
- Orders for every town under your flag.
- Longer play: goals to choose from, and more to do in the Present Day and the Future.

**Stage 4: Sound and music (0.21), done**
- Original music in place of, or next to, the composed music.
- Fuller sounds for people, work, animals and weather.

**Stage 5: Choose your nation (0.22), done**
- Pick a nation before a new game. It decides the flag, clothes, homes, places of worship, monuments and the land you start in. Other towns in the world get nations of their own.
- Real flags, drawn as pictures instead of one plain colour, on flagpoles, in the hands of soldiers and on the map.
- **Sri Lanka** first, in full:
  - Flag: the golden lion with its sword on maroon, a bo leaf in each corner, and the green and orange stripes.
  - Land: palm coast, rice terraces, tea hills, jungle, and great rocks standing out of the plain.
  - Homes: wattle and daub with a thatched roof and a front verandah, then clay tiled roofs in two slopes and manor houses round an open courtyard.
  - Worship: white stupas, round relic houses with rings of stone pillars, moonstones and guard stones at the steps, bo trees with a wall round them, and temples raised on stone pillars.
  - Monuments: a great stupa, a palace on a rock, a temple beside a lake.
  - Clothes: cloth and jacket, sarong, and the Kandyan sari and court dress. The Present Day and the Future may mix in modern clothes.
  - Animals and music of the island: elephants, peacocks, and hand drums.
- Then more nations, one at a time, with the same care. Old saves keep the look they have.

**Stage 6: A new interface (0.23)**
- One look that belongs to the world: carved wood, stone, paper and cloth, drawn for the game, changing gently with the age and the nation.
- The world stays in view. A slim bar on top for people, food, wood, stone and time; one toolbar at the bottom; everything else opens only when it is needed.
- Pictures before words: an icon for every building, job, resource and tool, with a small turning model of a building before it is placed.
- Click a person, building, animal or town and its actions appear beside it, instead of in a far corner.
- Buttons that feel good: they press, move and sound like the material they are made of, and always show what they cost and why they cannot be used.
- Clearer play: a ghost of the building with good and bad ground marked, lines for orders, and alerts that take you to the place.
- New title screen, nation picker, journal, world map, research tree, people list and settings in the same style.
- First steps taught by doing, one small thing at a time.
- Fits every window size down to a small laptop or handheld, with larger text and controller play planned in from the start.

**A cinematic, painted look (after the new people)**
- A colour grade for every time of day, season and kind of land: deep coloured shade, warm light, rich but not harsh colour.
- A soft glow on fire, lamps, water and the sky, and light around the edges of people and animals so they stand out.
- Coloured mist in layers, and shafts of light that are easier to see at dawn, at dusk and in forests.
- More painted colour in the ground, leaves, roofs and cloth: darker at the foot, lighter at the top.
- A switch between Natural and Cinematic, and it has to run as fast as now.

**Stage 7: Ready for everyone (0.24 to 0.29)**
- Several save slots.
- Speed measured on weaker computers, with settings that suit them.
- Other key bindings, and controller support finished and tried.
- Long full runs from the Stone Age to the Future without trouble, and fixes from people who try it.
- Game icon, final name checked, signed installer.

**Stage 8: Release (1.0)**
- The finished game on the Releases page, then on the website and on Steam.

## Ideas from looking around

Found while researching how other games and web engines do things. Each goes into a coming version if it proves worth it.

- **Graphics:** three.js now has a WebGPU renderer with bounced light and better smoothing over time. It is not faster everywhere, so it must be measured on weak and strong computers before a switch.
- **Physics:** cloth that really hangs and flaps, for flags, washing lines and sails.
- **Play:** more small surprises. Players of calm building games love detail that appears by itself around what they place, and creatures that answer when they are touched.
- **Speed:** thin out far grass evenly, and work out sway only where it can be seen.

## New in 0.23.2

- Fixed: a town could stay in the same year for ever. Its great building was sometimes placed where the builders could not find the way, so it was given up and started again. Builders now share one long route to a far site, and great buildings go where people can walk to them. Saves that were stuck carry on.
- The short pause each morning, when a whole town woke and chose its work at once, is gone.

## New in 0.23.1

- The game opens much faster. The menu is there almost at once, and the land fades in behind it. Textures are painted by background workers and shaders are made ready without a freeze.
- The desktop window shows straight away.

## New in 0.23.0

- New people. Men, women, boys, girls and babies have real bodies, faces and hands. They blink, smile and move their mouths when they talk.
- A natural walk, after measurements of real walkers: heel first, a knee that gives, toes that push off, arms that follow late.
- Skin, hair and faces to suit each of the seven nations, and grey hair in old age.
- Clothes for every nation in six times, from the Stone Age to the future, with patterns, sashes, capes and hats. Uniforms, armies and court livery are dyed from the same clothes. Some of the costumes are a reconstruction.
- Babies are carried on a hip, at the chest or tied on the back while a parent works. Prams come with the Industrial Age. A baby is set down to crawl only when it is quiet, dry and warm.

## New in 0.22.1

- Palaces and castles. A town led by a chief, a king, a queen or an emperor can now have a palace: a Kandyan palace with a cloud wall and moat, a castle with four towers, a great hall in the north, a domed citadel, a round royal enclosure, a great house under thatch, or a tiered castle keep. Each nation's palace changes with the ages. The ruler's family lives there.
- A throne room inside, with a throne on a red carpet, a table for guests and a high bed. Most days the ruler sits there and hears people out.
- A royal household: guards at the gate, a steward, a parasol bearer, musicians, a cook, maids and a gardener, with names and livery of their own in each nation.
- Royal dress: crowns, capes, the striped headcloth of Egypt, feather crowns and the tall black court cap of Japan.
- Royal days: coronations, weddings, naming days and days of mourning when they happen, and three yearly traditions for each nation. Among them are the Royal Perahera with a dressed elephant and torches, Royal Maundy, Yule toasts, the Sed festival, Festa do Divino and Niiname-sai.
- The People panel shows the palace and the next royal day. In a town of your own you can order a royal feast.
- If the town becomes a republic, the family moves out and the household is let go.
- Models improved this time, all made in Blender: the throne, the crown, the state parasol and the plumed fan.
- The traditions are simplified for a tiny town, and some are based on general knowledge more than on close study.

## New in 0.22.0

- Seven nations to choose from: Sri Lanka, England, Norway, Egypt, Kenya, Brazil and Japan, each with a picture flag that waves on the flagpole and is carried by its soldiers. Other towns in a new world have nations of their own.
- Sri Lanka in full: palm coast, lagoons, rice terraces, tea hills and great rocks; its own homes, temples, halls, fields and nine great works; clothes that change through the centuries; elephants, buffalo, leopards, peacocks and more; and hand drums in the music. The clothes of the earliest ages are partly a reconstruction.
- The nation picker is a first look at the new interface.
- Models improved this time: the flagpole and the coconut palm, both made in Blender. Backpack straps and shirt hems no longer sink into people.
- The other six nations use the homes and clothes of the matching homeland for now. They can get the same care as Sri Lanka, one at a time.

## New in 0.21.0

- **Original music.** Nineteen written pieces: one for each age, others for night, winter, feasts, battles and the title, and some that can turn up at any time. Older pieces come back in later ages, played by the instruments of the day, and homelands of the early ages have instruments of their own. Quiet stretches lie between pieces.
- **New instruments**, from bone flute, lyre and lute to violin, piano, clarinet, guitar and synthesizer, all made by the game itself.
- **You hear what you see.** Hammers, axes, picks, saws and hoes sound on the blow, feet sound like grass, stone, sand, snow or puddles, and people murmur, laugh, cheer and yawn. Sounds come from the side they are on. High above the town they melt into a murmur and the wind.
- **Animals and birds** have their own voices. Birdsong depends on the land and season and is richest at dawn. Crickets and owls take over at night, cicadas on hot days.
- **Weather and water:** rain on leaves and on roofs, gusts, streams, waves on wide water, waterfalls and rolling thunder.
- **Towns:** engines, hoofbeats, sirens, workshops, and a bell at morning, noon and evening, from a conch in the Stone Age to chimes in the Future. Inside a building the street goes quiet, and the clock ticks.
- **Grass and flowers bend** round people, animals and cars, and rise again behind them.
- **Stroke an animal** by clicking it.
- Settings has separate volumes for music, nature and people, shows which piece is playing, and can play another.

## New in 0.20.1

- **People keep out of each other's way.** They step aside when they meet, spread out where they stop, and no longer walk through buildings. If something is built across their way, they find another.
- **Goods lorries and wagons drive on the streets.** In a town they keep to the right-hand lane, turn at junctions, wait at the lights and in the queue, and park at a kerb while the traders do business on the pavement. In the country they follow the road and go round trees and new buildings.
- **Traffic and people share the road.** Drivers brake for anyone in front of them. People look before they cross, step around standing cars, and leave a gap when a driver has waited a while.
- **Carts of the early ages** stop for people and for each other, and turn back instead of pushing through.
- Lorries already on their way in an older save move over to the streets.

## New in 0.20.0

- **People sleep at night.** Everybody has a bedtime: children first, then the old, then the rest. Whoever has far to walk sets out earlier. Homes hold a bed or a mattress for everyone, windows go dark one by one, and anyone without a roof lies down on a bedroll by the fire. In the morning they stretch and yawn at the door.
- **Some work while the rest sleep.** Half of the watch, the fire crew, the healers and the street crew work nights and sleep by day. Later on, a few people keep the workshops and power stations running.
- **Town departments:** the watch, healers, fire crew, street crew and letter carriers. They grow with the ages, from a night watch and a healer to police, hospitals, a fire department and couriers, each with their own clothes. Firefighters put fires out faster, healers visit the sick, lamplighters light the lamps, and the watch catches the odd thief at the store.
- **Three new buildings:** the town hall (an elders' lodge at first), the hospital and the police station, each with rooms to look into.
- **Fire engines, police cars, ambulances and sweepers** drive in modern towns, and hurry with flashing lights to where they are needed.
- **A society with a shape:** a leader, a council of elders or nobles, crews and scholars, working people, and children. In the early ages the council meets in the morning, elders teach the children, people bow to their chief, and evenings are for stories, drums and dancing round the fire. The People panel shows who is who and who works nights.
- **New movements:** sweeping, lighting lamps, hosing, patrolling with a lantern, saluting, delivering letters, tending the sick, drumming, storytelling, listening, bowing, sneaking and yawning.

## New in 0.19.0

- **Railways:** towns that know railways and trade with each other lay track, with cuttings, banks, bridges and tunnels. Trains change with the age, from steam to electric to a train that floats. People wait on the platform, get in at the doors and sit inside.
- **Boats:** towns by the water have a pier and fishing boats, and ships sail between towns where open water joins them.
- **Flying:** towns that know motor cars lay out airfields, with a runway, terminal, control tower and hangar, and lights at night. Propeller airliners give way to jets and then sky liners, while airships, helicopters and hover shuttles fly the short hops. Passengers wait, walk out and climb the steps. Balloons, gliders and a stunt pilot fly for the joy of it.
- **Military planes:** from the age of motor cars, both sides send fighters and bombers over a battle, from propeller planes to jets to future strike craft. Planes can be shot down, and the pilot floats home under a parachute. Call three bombers once in each battle, and watch patrols pass over your towns.
- **Aircraft blur:** aircraft streak with their own speed, and go soft when they pass close to the camera. The motion blur setting still turns the streaks off.
- **Lead every town under your flag:** switch between your towns from the panel below or the World panel, and give each one its own buildings, studies, work and armies. Order railways, ferries and flights from the World panel.
- **Goals:** choose one of ten to follow. A goal reached fills the stores and gives the town a day off.
- **Great works for the last two ages:** bring back the wild, launch a satellite, build a home on the moon, and send the first starship. The rocket grows on its launch pad as goods arrive, and you can watch it leave.

## New in 0.18.1

- **People no longer vanish and reappear.** They walk in and out through front doors, and the doors swing open for them.
- One person who could not find the way no longer makes a whole street disappear for the night.
- Traders and messengers go in at a door when a journey ends, truck crews climb in and out at the truck, and soldiers walk home from where they stand.
- Newcomers and people at the edge of the visible land come and go gradually, and nobody is left out of the picture in a large crowd.

## New in 0.18.0

- **Water:** sunlight ripples over the bed, foam gathers in patches and threads, reflections are soft, and a low sun lays a path of light on the water.
- **Sky:** banks of cloud stand all around the land and drift below it, clouds are lit from beneath at sunrise and sunset, and there are shooting stars and northern lights on clear winter nights.
- **Smoke:** chimney smoke rises longer and thinner, and smoke over a fire glows from below.
- **Weather:** roofs drip, wind carries snow along the ground, feet leave marks in snow, and mist lies on the water at dawn.
- **People:** they lean into bends, starts and stops, look around as they walk, pause at work to wipe a brow or stretch, and have more habits and gestures. Builders hammer, saw and lay blocks.
- **Rooms:** clocks that tell the time, hanging herbs and pans, cats and dogs, coats by the door, toys, steam from the pots and more, each in its own age.
- **Vehicles:** wipers, mirrors, indicators, belts and dashboards in cars, straps, notices and a route sign in buses, screens in pods, and a lantern on every wagon.
- The town's flag no longer hangs in the way when a building near it is opened.

## New in 0.17.0

- **Traders, messengers and settlers can be played**: walk with them, lead the way yourself, trade or speak at the end of the road, or begin a new town.
- **Work in third person**: farming, studying and fighting fires go on until they are done. People who follow you also help to dig and farm. Worn-out quarries still give stone.
- **Battles** last a little longer. Better weapons help without deciding everything, rifles are worth having, and every battle has some fortune in it. Your own soldier is strong, no longer unstoppable.
- **First steps**: a short guide for leading, for the god, and for playing on foot. Settings can bring it back.

## New in 0.16.0

- **Everyone can be played** in third person: children, rulers, soldiers, and the people of every other town. Works in the god game as well.
- **People** panel: everyone alive, town by town, with Play and Command.
- **Orders on foot**: right-click a person, then choose their work or right-click where they should go. The same goes for people who follow you.
- **Fight as a soldier**: move freely, strike or shoot, have the army follow you, send it off, charge, hold or fall back.
- Trees between the camera and the person being played are cut out of the view.

## New in 0.15.0

- **Top view** (T): look straight down on the village, in the strategy game and in the god game.
- **Third person** (V): play as any one of your people. Walk and run, cut trees, dig, farm, fish, build, put out fires, study, talk, and go into buildings. Tab moves to the next person.
- **Come with me** (F): up to six people nearby follow, and help with whatever you build or cut.

## New in 0.14.0

- **Lead your people**, a strategy game. You place every building, line up research, decide how many people do each kind of work, and can let the council help.
- Choose one person or drag a frame around many, then right-click: cut these trees, build this, work that field, fish here, stand there. They keep to it until released.
- Raise up to three armies. They camp with tents and a fire, march where they are sent, chase enemy columns, defend the village and attack towns. Charge, hold the line or fall back during a battle.
- Wars you lead end on your terms: take the town, take tribute, or ask for nothing. Enemies answer with attacks of their own.
- Aims to play for, in the World panel.
- **Play as the god** is now the calm game. New worlds begin without wars; Settings can switch them on.
- Walking among them is gone. Saves from that mode open in the strategy game.

## New in 0.13.0

- Cinematic motion blur when the camera pans, turns or zooms. Near things streak more than far ones, whoever the camera follows stays sharp, and it looks the same at any frame rate. Settings has Off, Soft, Cinematic and Strong.

## New in 0.12.0

- Real streets. From the coach age, towns lay out proper streets: two lanes, kerbs, pavements and lamps. Cars bring asphalt, lane lines, zebra crossings and traffic lights. Older saves get their streets on loading.
- Cars, vans, buses, hover vehicles, trucks and tanks are their true size beside people.
- Traffic keeps to its own lane, takes turns at junctions, slows for bends, keeps its distance and stops for anyone on the road or about to cross. Drivers get out and walk round to the pavement.
- People walk on pavements and footpaths and cross at the crossings. Animals keep off the streets.
- Parks, from the village common to the sky meadow: ponds, flower beds, benches, swings and slides. People sit, stroll, picnic and play there, and parks lift health and mood.
- Towns pull down old buildings to make way for streets and for better buildings. A replacement for a home in the way goes up first, so nobody is left without a roof.

## New in 0.11.0

- Water is a real moving surface. Rings spread, cross each other and bounce off the banks; swimmers, rafts and falling drops leave wakes and ripples. Wind raises waves with sharp crests, small breakers roll in at the shore, and foam breaks into lace.
- Clouds grow, melt and change shape as they drift. Their tops lean with the wind and their edges fold and fray.
- Smoke leaves a chimney hot and quick, then cools, spreads, curls and bends with the gusts. Workshops of the machine ages smoke dark, later ones let off white steam, and not every home has a fire lit at once.
- Everyone has their own walk: stride, arm swing, sway and posture. Feet land heel first and push off from the toes. The old may use a stick, some children skip, and people stroll when they are off to talk.
- People standing about shift their weight, fold their arms, stretch or look around. Farmers sow, hoe, water and reap with the right tools.
- Real conversations. People meet, wave or shake hands, take turns to speak while the others look at them and nod, laugh, and say goodbye. What they say depends on the weather, the age, the work in hand and who they are.

## New in 0.10.0

- Look inside any home, store, workshop, school, shop, tower or power station: click it, or zoom right in. The roof and near walls lift away, and tall buildings can be seen floor by floor.
- Every room is furnished for its age and its work, from a hearth and straw beds to kitchens, sofas, classrooms, steam engines, laboratories and robots.
- People really use them. They sleep, cook, eat, read, weave, hammer, teach, study and type, and climb the stairs. By day some now work indoors or go home for a bite.
- Cars, vans, buses and hover vehicles have see-through glass, seats, dashboards, steering wheels, drivers and passengers. Wagons have a driver on the box.
- Cars pull up, the door swings open and the driver gets out. Bus doors slide and let someone off. Hover canopies lift. Traffic behind waits.

## New in 0.9.0

- No more block look. The land is one smooth surface with real slopes, cliffs and shores, and the world ends in a clean round cut.
- Buildings have real roofs, eaves, beams, chimneys, awnings, domes and columns. Modern towers have smooth walls and sheets of reflecting glass.
- Animals are sculpted: muzzles, ears, horns, manes, hooves, wool, and coats with spots, stripes and patches.
- Cars, vans, buses, hover vehicles, tanks and planes have shaped bodies. Wheels roll and steer, bodies sway on springs and lean in bends.
- Physics: rubble, logs and stones hit each other, stack and settle. A broken roof comes down in slabs and beams.

## New in 0.8.0

- A fuller world: six peoples to begin with, and room for fourteen towns. Older saves gain new neighbours too.
- Nobody is left behind: friends share what they know, and help more the further behind a town is. From the Industrial Age, messages by wire reach everybody.
- Roads join friendly towns: a path, then paving, then a telegraph line beside it, then a fast road.
- Towns expand. Crowded ones send settlers to found another town under the same flag, and neighbours may dispute the land. The player can send settlers from the World panel.
- A town can change flags after a lost war, or declare independence when it is unhappy. The player's first village is never taken.
- Fixed: neighbours could run out of trees and stay in one age for good.

## New in 0.7.0

- Air: corner shading, sunbeams through trees, mist that lies low and drifts, warm light and cool shade.
- Particles: lit, billowing smoke; real flames; sparks, drops and glows. Fires light the ground and the people around them.
- Water: you see the bed bend through it, deep water swallows light, softer cloud reflections, damp sand and sun glitter.
- Sky: fuller clouds with bright rims and dark storm bases, a sun disc, moon, milky way, twinkling stars and high wisps.
- Weather: rain and snow in gusts, forked lightning that lights the land, wet ground that shines, snow that glitters.

## New in 0.6.0

- People are sculpted: real proportions, faces that blink and speak, hands, hair, folded cloth, and dress by age and land. Birds have feathered wings, tails and beaks in 24 kinds, and peck, perch and burst into flight. Animals have fuller bodies and legs.
- Politics: every village has a leader with a character and a policy, and a kind of rule that changes with the ages, from a council of elders to parliaments and open assemblies. There are elections, protests, revolutions, and moments from history.
- Neighbours: envoys, gifts, trade wagons, shared inventions, alliances, quarrels, summits. A World panel shows it all and lets the player answer.
- Wars: real villagers march, fight in formation and come home. Eighteen weapons, two for every age, from flint spears to walking guardians. No blood; most of the fallen get up again.
- Inventions are tried out in public first. Some fail, harmlessly, and are tried again.
- Settings: how often wars happen (never, now and then, often), and whether your own people may start one.

## New in 0.5.0

- Water: rolling waves and fine ripples, depth you can see into, mirrored trees and hills, sun glitter, foam that breathes along the shore, whitecaps in a gale, raindrop rings, wakes behind swimmers, and falls that break into white strands and spray.
- Clouds: a layer of soft, sunlit billows that drift on the wind, cast moving shadows and show in the water.
- Trees fall: they lean, creak, topple away from the axe, crash, bounce and shed their leaves, then lie as logs beside the stump.
- Loose pieces are rigid bodies: rubble tumbles and settles, stone sinks, wood floats.

## New in 0.4.0
- Every homeland has its own year: snow in the pines, long rains on the savanna, a monsoon in the rainforest, a short bloom in the desert.
- Thirteen kinds of weather, from mist and drizzle to thundershowers, dusty wind and snowfall. Snow piles up and melts, rain leaves puddles, rainbows follow showers.
- People live by it: they store food and firewood in autumn, study in winter, fish, rest in the shade, carry umbrellas, wear winter coats. Children build snowmen, fly kites, splash and kick leaves.
- A feast in the middle of every season, with lanterns and dancing.
- Days are short in winter and long in summer. Geese migrate, some animals sleep through the cold, spring brings more young.
- A Weather tab for the god. Birds and clouds now stay in the world when the camera moves.

## New in 0.3.0
- Everything is drawn from much finer pieces: smooth ground in quarter blocks, real leaves, blades of grass, round trunks, and surfaces for brick, boards, roof tiles, stone, thatch and more.
- People have jointed bodies: they walk with planted feet, swing tools with their weight, and carry loads in their arms. Animals have shoulders, knees, manes and a proper gait.
- Six homelands to choose on the title screen, each with its own climate, houses, clothes and animals. Neighbour villages follow the land they stand on.
- Towns no longer get stuck when there is no flat place for a wonder, and people replant when the woods thin out.

## New in 0.2.0
Twelve landscapes, waterfalls (one near every home), 50 kinds of animals in herds, a journal of finds, composed calm music, a folder for your own tracks (`src/music`), separate music and nature volume. Random disasters are now off unless switched on in Settings. Saves from 0.1.0 keep their old land and old disaster setting.

## Working in 0.1.0
Endless world, nine ages, 34 inventions, nine wonders, neighbour villages, families, seven disasters, seasons, god mode, walking mode, watch mode, saving, optional OpenRouter mind, Windows packaging.

## Known limits
- One save slot.
- Armies cross rivers on rafts; there are no sea battles.
- Away from the third person view, only the first village takes orders. Other towns under your flag still run themselves.
- The OpenRouter mind has not been tried with a real key yet.
- The installer is not signed, so Windows shows an "unknown publisher" warning.
