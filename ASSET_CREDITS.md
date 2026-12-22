# Asset credits

Zewrunner uses **no third-party 3D models, textures, sounds or fonts**.

| Asset | Source | Licence |
|---|---|---|
| Hero character | Procedurally built in code (`src/characters/MainCharacter.js`), modelled after the reference images in `public/Characters/Main Character/` supplied by the project owner | Project owner's reference material |
| Chaser character | Procedurally built in code (`src/characters/Villain.js`), modelled after the reference images in `public/Characters/Chaser/` supplied by the project owner | Project owner's reference material |
| Character-page images | Background-removed WebP copies (`public/Characters/Main Character/<Name> Zew/cutout/*.webp`) generated from the supplied views; the originals are used as a fallback | Project owner's artwork |
| Menu / collection UI layout | Styled after `public/Characters/Map/Main-Menu.jpeg` and `Characters-page.jpeg` supplied by the project owner; icons are inline SVG | Project owner's reference material |
| Obstacles, driving vehicles, houses and ramps | Procedurally built in code (`src/world/Props.js`, `Vehicles.js`, `Rooftops.js`, `Obstacles.js`) from merged vertex-coloured primitives; no third-party or downloaded models. Gun-shaped props are inert scenery | Original |
| Dog | Procedurally built in code (`src/characters/Dog.js`) | Original |
| Environment | Procedurally built in code (`src/world/*`), modelled after the reference picture in `public/Characters/Map/` supplied by the project owner | Project owner's reference material |
| Game icon / favicon / app icon | `public/Characters/Icon/Icon.jpeg` supplied by the project owner; resized copies in `public/icons/` | Project owner's artwork |
| Textures (mud, planks, roofing, sky, wood, armband, coin) | Drawn at start-up on canvases (`src/world/Textures.js`) | Original |
| Sound effects | Synthesised with the Web Audio API (`src/systems/AudioManager.js`) | Original |
| "Caught" sound | `public/Audio/Caught.mpeg`, supplied by the project owner, used unmodified | Owner-supplied |
| Game theme music | `public/Audio/Game-Theme.mpeg`, supplied by the project owner, used unmodified | Owner-supplied |
| Environmental banners | `public/Characters/Banners/Banner (1..3).jpeg`, supplied by the project owner, used unmodified | Owner-supplied |
| Engine / tooling | [three.js](https://threejs.org) (MIT), [Vite](https://vitejs.dev) (MIT) | MIT |

## About GLB/GLTF models
The upgrade brief suggested downloaded rigged GLB characters (Mixamo, Sketchfab, …).
Those sources need accounts/log-ins and could not be fetched here, and the project owner
chose to keep the characters and map built from their own reference images, which no
free generic asset matches. The characters therefore stay procedural (smoothed with
higher tessellation, PBR materials and image-based lighting) rather than silently
pretending a downloaded model was used. No Subway Surfers assets are used.
