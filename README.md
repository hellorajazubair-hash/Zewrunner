# Zewrunner

**Run Fast. Dodge Everything. Collect It All.**

A complete 3D endless runner for the browser, built with **Three.js** and **Vite** (plain ES modules – no React, no backend, no external assets). You run down a muddy, puddled yard lined with barbed-wire fences, weathered wooden barracks, watchtowers and smokestacks under an overcast sky (modelled on the reference picture in `public/Characters/Map/`), chased by a uniformed pursuer and his dog, switching between three lanes, jumping, sliding, dodging obstacles and collecting coins.

## Run it

```bash
npm install
npm run dev        # development server  -> http://localhost:5173
npm run build      # production build    -> dist/
npm run preview    # serve the production build -> http://localhost:4173
```

Requires Node 18+ and a browser with WebGL.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move left / right | `←` `→` or `A` `D` | Swipe left / right |
| Jump | `↑`, `W` or `Space` | Swipe up |
| Slide | `↓` or `S` | Swipe down |
| Pause / resume | `Esc` (or `P`) | Pause button |

Tips: pressing *down* while airborne drops you fast and slides on landing. A jump pressed just before landing is buffered. Holding Space does not auto-repeat jumps. Each touch gesture triggers exactly one action.

## Gameplay

* **One chance** – hit anything (head-on or clipping a flank) and the run is over; only a **Shield** power-up can absorb a hit. The chaser and his dog follow your own recent path (they change lanes, jump and slide where you did) and stand on whatever you stand on: they climb ramps, run along rooftops, hop the gaps between houses and, when you are caught on a roof, he reaches that same roof before he fires (`ChaseManager` asks the same `Surfaces` system as the runner) and creep closer the longer you survive. When you're caught he runs up, raises his pistol and fires (muzzle flash, bang, bloodless – the runner simply falls) before the **CAUGHT!** screen appears.
* **Obstacles** – the originals (wooden crates, oil drums, barbed-wire barricades, hand-carts, log piles, painted hurdles, hanging-plank gates, swinging logs, lockers, stacked crates, barrel pyramids, fence walls, long wooden sheds, the sack wagon) plus 20 new props. Every one of them can appear from the very first metres; distance only changes how often (see *Difficulty by distance*):
  * *jump over*: Jersey barriers, striped roadblock booms, anti-tank hedgehogs, sandbag machine-gun nests, cable drums, traffic-cone rows, concrete pipe stacks, generators, field guns;
  * *slide under*: scaffolds with netting, crane beams, overhead pipe bridges;
  * *change lane*: shipping containers (4 colours, single or stacked two high), excavators, bulldozers, howitzers, flak guns, steel barricade plates, fuel tanks.
  All gun-shaped props are scenery only: nothing fires.
* **Moving vehicles** – armoured vehicles and trucks drive toward you faster than the scenery, like trains in a runner: tanks, armoured personnel carriers, military canvas trucks, tankers and container trucks (plus the original wagon). They are obstacles only (you cannot ride them), have spinning wheels, and always leave a lane to swerve into. They can show up in the first few hundred metres – slow and mostly alone at first (about 55% of their later speed); side-by-side pairs, mixed rows and convoys get steadily likelier, faster and larger as you go.
* **Rooftops** – small flat-roofed houses (one lane wide, 2.0 or 2.8 m high, 6–72 m long) you can run onto: climb a ramp from the street, run across the roof, jump the gaps to the next house and leave by a ramp or by dropping off the end. Roofs carry their own objects (AC units, vents, barriers, chimneys to jump; washing lines to slide under; water tanks to sidestep in two-lane routes) and coins, including coin arcs over every gap. You can also hop up onto a low roof directly with a well-timed jump, step off the side, or ignore the roofs and stay on the street. The camera rises with you.
* **Coins** – straight lines, curves, staircases, zig-zags, arcs above low obstacles (jump to collect), lines under overhead gates.
* **Power-ups** – **Coin Magnet** (8 s) and **Shield** (absorbs one hit). Indicators appear in the HUD.
* **Difficulty by distance** (`src/game/Difficulty.js`) – speed and density rise smoothly along fixed anchor points, and four tiers set the speed and the *odds* of each feature. Nothing is locked behind a distance: tanks, trucks, artillery props, houses, rooftop objects, rooftop jumps and ramps can all appear in the first 500 m, just rarely, slowly and forgivingly (for example a typical start sees one or two vehicles and a roof within its first few hundred metres):

  | Distance | Tier | Speed | What changes |
  |---|---|---|---|
  | 0 – 2,000 m | EASY | 19 → 30 m/s | features present from metre 0 but sparse and forgiving: slow single vehicles, wide one-/two-house roofs with a short easy jump, simple obstacle mixes, wide gaps |
  | 2,000 – 4,000 m | MEDIUM | 30 → 39 m/s | more frequent and a little harder: vehicles ~80% of full speed, pairs and mixed rows, 2–3 house rooftop routes |
  | 4,000 – 7,000 m | HARD | 39 → 47 m/s | regular, complex: vehicles at full speed, convoys, mixed height routes (2.0 / 2.8 m houses), water tanks and washing lines on roofs, shorter reaction gaps (banner "HARD") |
  | 7,000 m + | EXTREME | 47 → 58 m/s | dense patterns, the most frequent and fastest vehicles (about 10% above normal speed), 5–7 row gauntlets, 4–6 piece rooftop routes with the tightest jumpable gaps (banner "EXTREME!") |

  Gaps between patterns shrink from 1.2 s to 0.62 s of travel. The generator never produces an unavoidable layout (see *Testing*): every row keeps a free lane, vehicles are released so they reach you when the same layout of static props would, and every rooftop gap is derived from the real jump arc.
* **Score** = distance (m) + 10 per coin. Best score, total coins and the sound setting are saved in `localStorage`.

## Features

* Procedural low-poly 3D world: a muddy road with wheel ruts, pebbles and sky-reflecting puddles (one long seamless texture sliced across the segment ring), double barbed-wire fences on wooden posts, gooseneck lamps, weathered plank barracks with rusty corrugated roofs (stove pipes, steps, gutters), watchtowers, a water tower, a brick factory with smoking chimneys, dead trees, drums, log piles and hand-carts, plus a hazy horizon with distant huts, towers, drifting smoke and a painted cloudy sky.
* Endless streaming: 9 recycled world segments, 6 pre-built decor variants per side, pooled obstacles / coins / particles – nothing is allocated or leaked during play.
* **Graphics** – always the highest quality: pixel ratio up to 2x, 4096 soft shadow maps, anti-aliasing, high geometry tessellation of characters/coins and bump maps. There are no lower presets and no automatic resolution drop (`src/game/Quality.js`).
* **PBR look** – `MeshStandardMaterial` everywhere with image-based light taken from the overcast sky, rain-glossy puddles (roughness map), rusty metallic roofing and bump-mapped planks/crates, soft shadows, contact-shadow blobs under characters and obstacles, bevelled gold coins with an embossed star.
* Fully procedural, articulated characters (hero modelled after the reference images in `public/Characters/Main Character`, the chaser modelled after `public/Characters/Chaser` (`src/characters/Villain.js`), and the dog) with run / jump / land / slide / stumble / fall animations, frame-rate independent.
* **Character collection** – a CHARACTERS button on the main menu opens a shop page with six cosmetic versions of Zew (Simple Zew free; Upgraded 10,000; Mega 30,000; Ultra 100,000; Super 271,000; Champion 6,000,000 coins). Each shows its four supplied views (front/right/back/left), is bought with the existing coin balance, and the equipped one is the runner you actually play (a matching 3D outfit built in `src/characters/MainCharacter.js`). Cosmetic only: identical speed, hitbox and abilities. On phones and portrait tablets the page is one screen: preview, name and UNLOCK / EQUIP button, then all six characters as a compact grid you can tap to preview. Code: `src/characters/CharacterConfig.js` (names, prices, image paths), `src/systems/CharacterShop.js` (purchase/equip/save rules), `src/ui/CharacterScreen.js` + `characters.css` (page).
* Third-person chase camera with speed-based FOV, bob, jump lift, impact shake, a cinematic swing from the menu shot into the gameplay shot, and a pulled-back framing for portrait phones.
* Particles (coin sparkles, dust, debris, shield pop), speed lines, damage vignette.
* Sound effects are synthesised with the Web Audio API. The music is the supplied `public/Audio/Game-Theme.mpeg`, played unmodified in an endless loop: loud on the menu, a little quieter during play, and restarted from the beginning each time you return to the menu. All audio is fetched and decoded while the page loads (the theme, the caught clip and the shared noise buffer used by the effects); the PLAY button reads LOADING… until it is ready (a 12 s safety timeout lets you play without a file that fails to load). The AudioContext is created on the first click/key/touch, as browser autoplay rules require, so the music starts on that very press of PLAY with no fetch or decode left to do, and effects play at once. Exactly one music source ever exists, so restarts and menu navigation never double it. The game works with sound off.
* **Menu & collection UI** – the main menu and the character page are styled after the reference screenshots in `public/Characters/Map/` (`Main-Menu.jpeg`, `Characters-page.jpeg`): gold-rimmed navy panels, a two-tone ZEW RUNNER logo, a glossy PLAY button and a spotlight stage for the character preview (`src/ui/menu.css`, `src/ui/characters.css`). Only working options are on the menu: PLAY, CHARACTERS, MISSIONS, HOW TO PLAY, the Settings gear and the profile card.
* **Settings** – separate Music and Sound Effects switches (saved), the real keyboard / swipe controls, and Reset progress behind a confirmation (clears coins, unlocked characters, best score and missions; keeps your audio settings and player name).
* **How to play** – four cards (move, jump, slide, coins) plus the chaser warning, matching the real controls.
* **Missions** – three cumulative missions (collect 500 coins → 500, run 1,000 m → 750, jump 20 obstacles → 1,000). Progress is added when a run ends, is saved, and each reward can be claimed once into the normal coin balance (`src/systems/Missions.js`; jumps are counted by `src/systems/JumpTracker.js`).
* **Profile popup** – the profile card opens a small popup with the equipped character's face, an editable player name (1–16 characters, saved), best score, lifetime coins collected and characters unlocked. Pages: `src/ui/pages/`, `src/ui/pages.css`.
* Menus: start screen, HUD, pause menu, "CAUGHT!" game-over screen, all HTML/CSS overlays. Desktop + mobile (portrait and landscape).
* Game states `MENU → PLAYING ⇄ PAUSED → GAME_OVER → PLAYING/MENU` enforced by a small state machine; a single `requestAnimationFrame` loop with clamped delta time; auto-pause when the tab is hidden; adaptive resolution if the device can't hold ~40 fps.

## Environmental banners

Three user-supplied images (`public/Characters/Banners/`) are hung, unmodified and in their own 16:9 aspect, as repeating banners: along the top of both fences, on the road-facing walls of the right-side houses and factory, and on the front faces of some containers, wood walls, barricades and sheds. They rotate in sequence (no identical neighbours) and are drawn with one shared texture and material per image and instanced meshes per segment, so they recycle with the world and add roughly 3 draw calls per segment. They have no collision and never affect gameplay.

Tune or extend them in `CONFIG.banners` (`src/game/GameConfig.js`): `files` (append a file name to add a banner), `fenceGap` (spacing between fence banners), `wallGap`, `obstacleChance`, `glow`, `enabled`. Code lives in `src/world/Banners.js`.

## Project structure

```
index.html            markup for all HUD / menu overlays
src/main.js           entry point (WebGL check, creates Game)
src/style.css         all UI styling
src/game/             Game (orchestrator), GameConfig (tuning), Difficulty (distance tiers, speed curve), JumpPhysics (jump arc maths for gap placement), GameState, GameLoop
src/world/            World (segment recycling, horizon), Track (road + fences + lamps), Buildings (hut geometry), Environment (decor variants),
                      Obstacles (original models + the shared definition table), Props (20 new static props and rooftop objects), Vehicles (driving
                      vehicles with wheels), Rooftops (houses and ramps), propKit (shared model helpers), WorldGenerator (patterns, tiers, rooftop routes), Textures
src/characters/       Humanoid rig builder, MainCharacter, Villain (chaser), Player, PlayerAnimator, Guard, Dog
src/systems/          Input, Collision, Surfaces (street / rooftop / ramp support), ObstacleManager, CoinManager, PowerUpManager,
                      ChaseManager, ScoreManager, AudioManager, ParticleManager
src/camera/           CameraController
src/ui/               UIManager, hud, menu (+menu.css), CharacterScreen (+characters.css), pages/ (Settings, HowToPlay, Missions, ProfilePopup), gameOver
src/utils/            math, helpers (storage), GeoBuilder (merged vertex-colour geometry)
```

Most gameplay numbers (lane positions, speeds, jump height, chase tuning, camera) live in `src/game/GameConfig.js`.

## Testing notes

Open the page with `?debug` (or use `npm run dev`) to expose the running game as `window.__game` for automated tests / the console.

The project was verified with headless Chrome (software GL) and Node scripts: menu → play, lane clamping & smoothing, jump, slide, key auto-repeat, head-on/side/shield collisions, jump-over and slide-under, coin pickup and magnet, pause freezing everything, resume, sound toggle persistence, game over, best-score persistence, play again, return to menu, touch swipes, Escape, auto-pause on hidden tab, a multi-minute bot soak at maximum speed (bounded object counts, no console errors), and an offline fairness check that thousands of generated patterns always leave a survivable path. The gameplay expansion added: every new obstacle hit and cleared with the matching action in the running game (and failed with the wrong one), every vehicle's speed, wheel spin, collision and arrival timing, and rooftop routes (ramps, roofs, gaps, drops, landing, coyote time, jumping on a ramp, stepping off a side, hitting a wall) in the running game and in an offline simulation that reuses the real surface and collision code at 30, 60 and 120 frames per second with take-offs from 0.05 s late to almost the earliest possible. `npm run build` succeeds.

## Known limitations

* Sheds, vehicles and the larger props cannot be run on top of; any contact with one counts as a collision. Only the generated houses and ramps are walkable.
* Characters, props, vehicles, buildings and sounds are all procedural – stylised and cohesive, but not hand-modelled/recorded assets (no downloaded or licensed models were used, so tanks, trucks and guns are simple low-poly shapes with no skeletal animation; only the wheels spin).
* Performance was verified for logic cost and draw-call/triangle budgets (~300 draw calls, ~60k triangles per frame), but frame rate on real integrated GPUs could only be estimated, not measured, in the test environment. Shadows (`GameConfig`/`Game._initScene`) and pixel ratio are the first things to lower if needed.
* When the runner is caught, the supplied `public/Audio/Caught.mpeg` plays (unmodified, theme ducked) and the chaser fires only once it has finished. The theme keeps playing through pause and game over; the sound button mutes it.
* No gamepad support and no online leaderboard (by design: no backend).
See ASSET_CREDITS.md for asset sources/licences (none are third-party).
