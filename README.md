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

* **One chance** – hit anything (head-on or clipping a flank) and the run is over; only a **Shield** power-up can absorb a hit. The chaser and his dog follow your own recent path (they change lanes, jump and slide where you did) and creep closer the longer you survive. When you're caught he runs up, raises his pistol and fires (muzzle flash, bang, bloodless – the runner simply falls) before the **CAUGHT!** screen appears.
* **Obstacles** – wooden crates, oil drums, barbed-wire barricades, hand-carts, log piles and painted hurdles (jump), overhead hanging-plank gates and swinging logs (slide), tool lockers, stacked crates, barrel pyramids and barbed-wire fence walls (lane change), long wooden sheds of 1–3 sections and a sack-laden wagon rolling toward you (lane change).
* **Coins** – straight lines, curves, staircases, zig-zags, arcs above low obstacles (jump to collect), lines under overhead gates.
* **Power-ups** – **Coin Magnet** (8 s) and **Shield** (absorbs one hit). Indicators appear in the HUD.
* **Difficulty** – speed grows from 19 to 46 m/s with distance and ramps up quickly; patterns appear earlier and are denser and more complex (double blockers, rapid gauntlets, mixed slide/jump/dodge rows, fence-wall pairs, zig-zags, two sheds, moving wagons, jump→slide combos). The pattern generator guarantees a survivable path (see *Testing*).
* **Score** = distance (m) + 10 per coin. Best score, total coins and the sound setting are saved in `localStorage`.

## Features

* Procedural low-poly 3D world: a muddy road with wheel ruts, pebbles and sky-reflecting puddles (one long seamless texture sliced across the segment ring), double barbed-wire fences on wooden posts, gooseneck lamps, weathered plank barracks with rusty corrugated roofs (stove pipes, steps, gutters), watchtowers, a water tower, a brick factory with smoking chimneys, dead trees, drums, log piles and hand-carts, plus a hazy horizon with distant huts, towers, drifting smoke and a painted cloudy sky.
* Endless streaming: 9 recycled world segments, 6 pre-built decor variants per side, pooled obstacles / coins / particles – nothing is allocated or leaked during play.
* **Graphics** – always the highest quality: pixel ratio up to 2x, 4096 soft shadow maps, anti-aliasing, high geometry tessellation of characters/coins and bump maps. There are no lower presets and no automatic resolution drop (`src/game/Quality.js`).
* **PBR look** – `MeshStandardMaterial` everywhere with image-based light taken from the overcast sky, rain-glossy puddles (roughness map), rusty metallic roofing and bump-mapped planks/crates, soft shadows, contact-shadow blobs under characters and obstacles, bevelled gold coins with an embossed star.
* Fully procedural, articulated characters (hero modelled after the reference images in `public/Characters/Main Character`, the chaser modelled after `public/Characters/Chaser` (`src/characters/Villain.js`), and the dog) with run / jump / land / slide / stumble / fall animations, frame-rate independent.
* **Character collection** – a CHARACTERS button on the main menu opens a shop page with six cosmetic versions of Zew (Simple Zew free; Upgraded 10,000; Mega 30,000; Ultra 100,000; Super 271,000; Champion 6,000,000 coins). Each shows its four supplied views (front/right/back/left), is bought with the existing coin balance, and the equipped one is the runner you actually play (a matching 3D outfit built in `src/characters/MainCharacter.js`). Cosmetic only: identical speed, hitbox and abilities. Code: `src/characters/CharacterConfig.js` (names, prices, image paths), `src/systems/CharacterShop.js` (purchase/equip/save rules), `src/ui/CharacterScreen.js` + `characters.css` (page).
* Third-person chase camera with speed-based FOV, bob, jump lift, impact shake, a cinematic swing from the menu shot into the gameplay shot, and a pulled-back framing for portrait phones.
* Particles (coin sparkles, dust, debris, shield pop), speed lines, damage vignette.
* Sound effects are synthesised with the Web Audio API. The music is the supplied `public/Audio/Game-Theme.mpeg`, played unmodified in an endless loop: loud on the menu, a little quieter during play, and restarted from the beginning each time you return to the menu. Audio only starts after the first click/key/touch (browser autoplay rules); the game works with sound off.
* **Menu & collection UI** – the main menu and the character page are styled after the reference screenshots in `public/Characters/Map/` (`Main-Menu.jpeg`, `Characters-page.jpeg`): gold-rimmed navy panels, a two-tone ZEW RUNNER logo, a glossy PLAY button and a spotlight stage for the character preview (`src/ui/menu.css`, `src/ui/characters.css`). Only working options are on the menu: PLAY, CHARACTERS, MISSIONS, HOW TO PLAY, the Settings gear and the profile card.
* **Settings** – separate Music and Sound Effects switches (saved), the real keyboard / swipe controls, and Reset progress behind a confirmation (clears coins, unlocked characters, best score and missions; keeps your audio settings and player name).
* **How to play** – four cards (move, jump, slide, coins) plus the chaser warning, matching the real controls.
* **Missions** – three cumulative missions (collect 500 coins → 500, run 1,000 m → 750, jump 20 obstacles → 1,000). Progress is added when a run ends, is saved, and each reward can be claimed once into the normal coin balance (`src/systems/Missions.js`; jumps are counted by `src/systems/JumpTracker.js`).
* **Profile popup** – the profile card opens a small popup with the equipped character's face, an editable player name (1–16 characters, saved), best score, lifetime coins collected and characters unlocked. Pages: `src/ui/pages/`, `src/ui/pages.css`.
* Menus: start screen, HUD, pause menu, "CAUGHT!" game-over screen, all HTML/CSS overlays. Desktop + mobile (portrait and landscape).
* Game states `MENU → PLAYING ⇄ PAUSED → GAME_OVER → PLAYING/MENU` enforced by a small state machine; a single `requestAnimationFrame` loop with clamped delta time; auto-pause when the tab is hidden; adaptive resolution if the device can't hold ~40 fps.

## Project structure

```
index.html            markup for all HUD / menu overlays
src/main.js           entry point (WebGL check, creates Game)
src/style.css         all UI styling
src/game/             Game (orchestrator), GameConfig (tuning), GameState, GameLoop
src/world/            World (segment recycling, horizon), Track (road + fences + lamps), Buildings (hut geometry), Environment (decor variants),
                      Obstacles (models + hitboxes), WorldGenerator (patterns), Textures (canvas textures)
src/characters/       Humanoid rig builder, MainCharacter, Villain (chaser), Player, PlayerAnimator, Guard, Dog
src/systems/          Input, Collision, ObstacleManager, CoinManager, PowerUpManager,
                      ChaseManager, ScoreManager, AudioManager, ParticleManager
src/camera/           CameraController
src/ui/               UIManager, hud, menu (+menu.css), CharacterScreen (+characters.css), pages/ (Settings, HowToPlay, Missions, ProfilePopup), gameOver
src/utils/            math, helpers (storage), GeoBuilder (merged vertex-colour geometry)
```

Most gameplay numbers (lane positions, speeds, jump height, chase tuning, camera) live in `src/game/GameConfig.js`.

## Testing notes

Open the page with `?debug` (or use `npm run dev`) to expose the running game as `window.__game` for automated tests / the console.

The project was verified with headless Chrome (software GL) and Node scripts: menu → play, lane clamping & smoothing, jump, slide, key auto-repeat, head-on/side/shield collisions, jump-over and slide-under, coin pickup and magnet, pause freezing everything, resume, sound toggle persistence, game over, best-score persistence, play again, return to menu, touch swipes, Escape, auto-pause on hidden tab, a multi-minute bot soak at maximum speed (bounded object counts, no console errors), and an offline fairness check that ~2,400 generated patterns always leave a survivable path. `npm run build` succeeds.

## Known limitations

* Sheds and wagons cannot be run on top of; any contact with one counts as a collision.
* Characters, props and sounds are all procedural – stylised and cohesive, but not hand-modelled/recorded assets.
* Performance was verified for logic cost and draw-call/triangle budgets (~300 draw calls, ~60k triangles per frame), but frame rate on real integrated GPUs could only be estimated, not measured, in the test environment. Shadows (`GameConfig`/`Game._initScene`) and pixel ratio are the first things to lower if needed.
* When the runner is caught, the supplied `public/Audio/Caught.mpeg` plays (unmodified, theme ducked) and the chaser fires only once it has finished. The theme keeps playing through pause and game over; the sound button mutes it.
* No gamepad support and no online leaderboard (by design: no backend).
See ASSET_CREDITS.md for asset sources/licences (none are third-party).
