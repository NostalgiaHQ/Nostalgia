# Mode pictures

Each game mode has its own full-screen picture in `apps/server/src/assets/art/`. `classic` and `quake3` in this folder are old placeholders the owner turned down, and
they must not ship.

`war3`, `zombie`, `csdm` and `gungame` came first and set the style. `classic`, the four Quake III
Arena ones (`q3…`) and the Half-Life ones (`hl…`) were painted from the briefs below with Z-Image-Turbo, and the owner
picked each one.

## What the four final pictures share

- One dominant colour each, which is the mode's accent on the page: icy blue (`war3`), toxic green (`zombie`),
  red against blue on cream paper (`csdm`), sunset orange (`gungame`).
- Large, believable figures close to the camera at the left or right edge, and the story in the middle distance.
- Painted detail, cinematic light, one strong idea a picture.
- The bottom fifth sinks into near-black, because the page puts white text there.
- No text, logos or interface in the picture.

No two pictures may share a layout, a time of day or a palette.

## How to make one

Give the image model one of the final pictures as a style reference where it takes one, then the style line and the
picture's brief. Ask for 16:9, 1672×941 or larger. Save the result under this folder with the name in the heading
(`classic`, `q3ffa`, `q3tdm`, `q3duel`, `q3ctf`, `hlffa`, `hltdm`), in any format: it is converted to WebP under 500 KB when it goes
into `apps/server/src/assets/art/`.

**Style line, first in every prompt:**

> Painterly, highly detailed cinematic game key art, 16:9 widescreen. Dramatic light, rich texture, believable people
> and gear. One dominant colour for the whole picture. The bottom fifth of the picture fades into near-black shadow.
> No text, no letters, no numbers, no logos, no watermark, no user interface, no characters from existing games.

## `classic`: the defuse (warm sand, accent `#f0b35a`)

> A sun-bleached North African desert town at high noon: sandstone walls, a stone arch, tall weathered green wooden
> double doors, stacked wooden crates, a strip of hard cobalt-blue sky. Low camera, almost on the ground. In the
> foreground at the left, a counter-terrorist officer in navy gear and helmet kneels over an improvised bomb strapped
> to a crate, cutters in a gloved hand, a small red light on the device glowing on their visor. Behind them a second
> officer stands guard with a rifle raised towards the arch. Far off, small and sharp on a rooftop against the sky, a
> masked fighter in a headscarf takes aim. Hard white sunlight, crisp black shadows, dust hanging in the air. Dominant
> colour: warm sand and amber, with cobalt only in the sky.

## `q3ffa`: everyone for themselves (lava red, accent `#ff6b4a`)

> A vast gothic arena hall of black iron and carved stone, built over a lake of molten lava, with chains and broken
> walkways. Four gladiators of original design, each different (a scarred cyborg soldier, a skeletal knight in rusted
> plate, an armoured woman with a cropped mohawk, a hulking horned alien), all firing at one another at once from
> different heights. The cyborg is large in the foreground at the right, turning with a heavy rocket launcher; rocket
> trails and a plasma bolt cross the middle of the picture; one fighter is caught in mid-jump over the lava. No sky,
> no daylight. Dominant colour: lava red and ember orange against black.

## `q3tdm`: two teams (teal, accent `#3fd0c0`)

> A flooded industrial sci-fi station lit by teal reactor light, with wet steel floors, pipes, mist and a long bridge
> across a deep shaft. In the foreground at the left, three armoured soldiers of original design advance shoulder to
> shoulder as one squad, seen from a three-quarter back view, teal strips glowing on their armour, weapons levelled.
> On the far side of the bridge the rival squad of three stands as dark silhouettes in the mist with dim amber lights.
> The moment before both sides open fire. Dominant colour: teal and deep sea green, with a few small amber points.

## `q3duel`: one on one (gold, accent `#e6c14a`)

> A round stone duelling pit inside an ancient temple, ringed by burning braziers and tall statues, shafts of golden
> light falling through dust from openings high above. Seen over the shoulder of one duellist, who stands very large
> at the left edge with their back to us, in battered bronze armour, a long railgun lowered at their side. Across the
> empty sand of the pit, small and sharp in the centre under a golden gateway, the single opponent waits in dark
> armour, weapon lowered too. Nobody else in the picture. Stillness before the first shot. Dominant colour: gold and
> dark bronze.

## `q3ctf`: bring their flag home (violet, accent `#b48cff`)

> Two gothic fortresses floating in a violet void full of stars and nebula, joined by a narrow broken bridge. A
> runner of original design in light armour leaps a gap in the bridge straight towards the camera, body
> foreshortened, a long plain banner without any emblem streaming behind them from a pole on their back. Two thin
> energy beams from the far fortress just miss them; small pursuers are on the bridge far behind. At the right edge
> in the foreground, a teammate crouches with a weapon, covering the runner. Dominant colour: violet and indigo, with
> a little magenta in the beams.

## When a picture arrives

Add its name to `Picture` in `apps/server/src/games/game.ts`, put the WebP in `apps/server/src/assets/art/`, and set
`picture` on its mode in the game's `game.ts`. Then match the mode's accent in
`packages/theme/scss/glass/_tokens.scss` to the picture.

## `hlffa`: the canyon base (burnt amber, accent of the mode)

> A secret research base built into a red desert canyon at dusk: a concrete bunker with a huge half-open steel door, a
> rusted water tower, catwalks, amber warning lamps through the dust. A free-for-all firefight between survivors: large
> in the foreground at the left, seen from behind, a man in a worn orange-and-grey hazard suit swings a red steel tool;
> in the middle a scientist in a torn lab coat fires; a masked soldier shoots from a catwalk. An explosion lights the
> canyon rim. Dominant colour: burnt amber and rust orange against near-black.

## `hltdm`: the reactor (acid green, accent of the mode)

> Deep inside a ruined underground laboratory, lit by a tall glass reactor column of toxic green energy with arcs of
> green lightning. Two teams fight across a flooded test chamber: at the right, large and seen from behind, soldiers in
> black gas masks advance with rifles behind a barricade; at the left scientists in white lab coats fire back. Broken
> pipes, sparks, floating papers, shallow water. No daylight. Dominant colour: acid green and deep teal-black.

## `hlinstagib`: one beam across Xen (hot pink, accent `#ff74b8`)

> A strange alien borderworld at night: floating islands of dark rock in a deep rose and magenta nebula sky, glowing
> organic plants, thin waterfalls falling into nothing. Four fighters leap between the islands in low gravity. Very
> large in the foreground at the left, seen from behind and the side, a bearded scientist in a torn white lab coat and
> safety goggles braces an improvised experimental energy cannon at his hip: exposed copper coils, glass tubes, cables
> and a spinning brass rotor, glowing hot pink. One perfectly straight thin blinding beam crosses the whole picture and
> strikes a masked soldier in mid-leap between two islands, who bursts into a cloud of glowing magenta sparks. Far off a
> second straight thin beam crosses the first, fired by a small figure in an armoured hazard suit on a high island.
> Dominant colour: hot magenta and rose against near-black indigo.

## `hllms`: the last two in the tunnel (alarm red, accent `#ff5d73`)

> A vast flooded underground rail hall of a research base in total power failure, lit only by rotating deep crimson
> emergency lights through smoke. A long fight is over and one person is still standing. Very large in the
> foreground at the right, seen from behind and the side, a security guard in a torn blue-grey shirt and bulletproof
> vest without any emblem, helmet gone, holds a heavy revolver low, shoulders rising with breath. In front, ankle-
> deep black water reflects long crimson streaks, with floating helmets, gas masks and dropped rifles, no bodies. At
> the far end of the tunnel, small and sharp against a red lamp, the one last opponent steps out from behind a
> derelict tram. Dominant colour: deep crimson and wine red against near-black.

## `hlctf`: the theft before dawn (pale blue, accent `#8fd8ff`)

> Inside a dark concrete military bunker at the first blue light before dawn. The moment a flag is stolen. Very low
> camera beside the flag's stand: a military standard with a long plain crimson cloth banner, without any emblem, is
> planted in a round steel pedestal with a glowing pale blue ring. A woman with tied-back dark hair in a worn heavy
> grey-and-orange armoured hazard suit without any emblem lunges in through a breach in the wall, her gloved hand just
> closing around the pole. Behind her through the breach lies a misty blue desert valley, with the other team's bunker
> small and far away, a tiny light burning. At the right, the dark silhouette of a guard with a shotgun turns round, a
> second too late. The crimson banner is the only warm colour. Dominant colour: pale dawn blue and deep slate blue
> against near-black.

## `oaffa`: the penguin's leap (amber yellow, accent `#ffb51f`)

> A sunlit open-air fighting arena built of huge honey-coloured stone blocks, with wooden walkways, ramps and hanging
> vines, under a hazy golden afternoon sky. A wild free-for-all. Very large in the foreground at the right, seen from
> the front and slightly below, a grinning bearded man with glasses in a battered blue-and-white penguin costume, the
> open yellow beak as the hood round his face, leaps off a ledge firing a big chrome rocket launcher. In the middle
> distance three very different fighters shoot at one another from different heights: a green-scaled lizard warrior, a
> soldier in a teal helmet and armour, a pale woman in a round blue hat with a gold rim. A bright yellow explosion
> throws stone chips across the middle, smoke trails cross the sky. Playful and furious. All armour, clothes, walls
> and flags are plain, without any emblem, symbol or writing. Dominant colour: hot amber yellow and gold.

## `oaduel`: face to face over the pool (emerald green, accent `#35c474`)

> An overgrown circular ruin in a deep jungle at dawn, a shallow mirror-still pool of green water in the middle, giant
> ferns, mossy broken columns, thin mist and slanting emerald light. A duel of two, face to face, both seen exactly
> from the side. Very large at the left edge, in profile, a muscular lizard warrior with green pebbled scales, a pale
> yellow throat and plain leather straps bends forward, yellow eye fixed ahead, a long railgun held low in both claws.
> Far across the pool at the right, smaller but sharp, a tall human woman with short black hair in silver armour
> stands in profile with a crackling lightning gun lowered. Both are reflected in the water. Nobody else in the
> picture. One falling leaf between them. All armour, clothes, walls and flags are plain, without any emblem, symbol
> or writing. Dominant colour: deep emerald green.

## `oatdm`: the foundry bridge (burning orange, accent `#f7733f`)

> Inside a gigantic iron foundry at night, rivers of molten metal, chains, furnaces and showers of sparks, black
> girders overhead. Two teams crash into each other on a broad steel bridge, seen from a high diagonal angle. On the
> near side, very large in the lower left foreground and seen from behind, a huge horned gargoyle with leathery wings
> half open and burnt-orange skin charges with a heavy chaingun, two team-mates in rust-red armour running beside him,
> one of them a robot with a metal skull. From the far side at the upper right a team of three in steel-blue armour
> charges down at them, plasma bolts and tracers crossing in the middle, one blue fighter thrown into the air by a
> blast. All armour, clothes, walls and flags are plain, without any emblem, symbol or writing. Dominant colour:
> burning orange and vermilion against black iron.

## `oactf`: carrying the flag home (sapphire blue, accent `#5a9ff7`)

> A half-sunken marble fortress in a bright blue sea cave, waterfalls, wet stairs, shafts of sapphire daylight falling
> through a round opening far above. A stolen flag is being carried home. Centre of the picture, large, seen from the
> front and below, a blue-skinned merman warrior with red webbed fins on his head and wet scaled shoulders runs down a
> wide flooded staircase towards the camera, water bursting under his feet, one arm holding high a tall pole with a
> long plain bright red cloth flag streaming behind him. High behind him at the top of the stairs small red-armoured
> guards fire after him, rockets splashing into the water on both sides. At the lower right edge, in the foreground
> and dark, a team-mate in blue armour kneels and gives covering fire. The red flag is the only warm colour. All
> armour, clothes, walls and flags are plain, without any emblem, symbol or writing. Dominant colour: brilliant
> sapphire and ocean blue.

## `oaelim`: the last one on the roof (deep violet, accent `#a994ea`)

> The roof of a ruined gothic cathedral on a moonlit night, broken spires, purple storm clouds, thin rain and slow
> lightning far away. The last survivor of a team against three. In the foreground at the left, very large, seen from
> the side and close, a slender assassin in a grey-violet hooded cloak, the face lost in black shadow but for two pale
> glowing eyes, presses back against a stone chimney, holding a shotgun upright against the chest, listening. Beyond
> the chimney at the right, unaware, three armoured hunters come along the roof ridge side by side with small lamps on
> their weapons, their beams cutting through the rain. On the wet tiles between them lie dropped weapons and empty
> helmets, no bodies. Silence and tension. All armour, clothes, walls and flags are plain, without any emblem, symbol
> or writing. Dominant colour: deep violet and cold lavender moonlight against near-black.

## `td`: the tablet over the turret maze (rose pink, accent `#e79bd8`)

> Seen from high above and behind a stone wall at dusk: a maze of steel gun turrets and cannons on square stone
> pedestals fills a wide walled street, and a long line of monsters of original design winds through the maze in
> zigzags, lit by muzzle flashes, lightning from a coil tower and a flamethrower's jet. At the left edge, very large
> in the foreground, a soldier in dark navy tactical gear and helmet stands on the wall, seen from the side, holding a
> glowing tablet computer in one gloved hand and pointing at the street with the other. Far at the top of the picture
> a violet portal burns in a stone arch under a pink and purple storm sky. All armour, clothes, walls and flags are
> plain, without any emblem, symbol or writing. Dominant colour: rose pink and violet dusk.
