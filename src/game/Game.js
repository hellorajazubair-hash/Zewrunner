import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { CONFIG, COLORS } from './GameConfig.js';
import { GameState, State } from './GameState.js';
import { GameLoop } from './GameLoop.js';
import { World } from '../world/World.js';
import { Banners } from '../world/Banners.js';
import { makeSkyTexture } from '../world/Textures.js';
import { Player } from '../characters/Player.js';
import { ChaseManager } from '../systems/ChaseManager.js';
import { ObstacleManager } from '../systems/ObstacleManager.js';
import { CoinManager } from '../systems/CoinManager.js';
import { PowerUpManager } from '../systems/PowerUpManager.js';
import { ParticleManager, SpeedLines } from '../systems/ParticleManager.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { ScoreManager } from '../systems/ScoreManager.js';
import { AudioManager } from '../systems/AudioManager.js';
import { InputManager } from '../systems/InputManager.js';
import { CameraController } from '../camera/CameraController.js';
import { UIManager } from '../ui/UIManager.js';
import { Save, isTouchDevice } from '../utils/helpers.js';
import { CharacterShop } from '../systems/CharacterShop.js';
import { getCharacter } from '../characters/CharacterConfig.js';
import { CharacterScreen } from '../ui/CharacterScreen.js';
import { SettingsPage } from '../ui/pages/SettingsPage.js';
import { HowToPlayPage } from '../ui/pages/HowToPlayPage.js';
import { MissionsPage } from '../ui/pages/MissionsPage.js';
import { ProfilePopup } from '../ui/pages/ProfilePopup.js';
import { JumpTracker } from '../systems/JumpTracker.js';
import { Stats, cleanName, DEFAULT_NAME } from '../systems/Stats.js';
import { Q } from './Quality.js';
import { Difficulty } from './Difficulty.js';
import { OBSTACLE_DEFS } from '../world/Obstacles.js';
import { clamp, damp, smoothstep } from '../utils/math.js';

const S = CONFIG.speed;
const CH = CONFIG.chase;

export class Game {
  constructor(canvas) {
    Save.load();
    this.canvas = canvas;
    this._initRenderer();
    this._initScene();

    this.state = new GameState();
    this.score = new ScoreManager();
    this.audio = new AudioManager();

    // world + actors
    Banners.prepare(this.renderer);
    this.world = new World(this.scene);
    this.player = new Player(this.scene);
    this.shop = new CharacterShop();
    this.player.setVariant(this.shop.equippedId); // cosmetic outfit chosen in the character collection
    Stats.migrate();
    if (!cleanName(Save.data.playerName)) Save.set('playerName', DEFAULT_NAME);
    this.chase = new ChaseManager(this.scene, this.player);
    this.coins = new CoinManager(this.scene, this.envMap);
    this.powerUps = new PowerUpManager(this.scene);
    this.obstacles = new ObstacleManager(this.scene, this.coins, this.powerUps);
    this.player.world = this.obstacles.active; // rooftops and ramps the runner can stand on
    this.chase.world = this.obstacles.active; // ...and the chaser, so he follows onto them
    this.particles = new ParticleManager(this.scene);
    this.speedLines = new SpeedLines(this.scene);
    this.cam = new CameraController(this.camera);

    // run state
    this.speed = 0;
    this.introT = 0;
    this.speedMul = 1;
    this.magnetT = 0;
    this.shieldOn = false;
    this.combo = 0;
    this.comboT = 0;
    this.overT = 0;
    this.overShown = false;
    this.result = null;
    this._pb = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
    this._errors = 0;

    this.player.onEvent = (type, v) => this._onPlayerEvent(type, v);
    this._onCollectCoin = (x, y, z) => this._collectCoin(x, y, z);
    this._onCollectPower = (kind, x, y, z) => this._collectPower(kind, x, y, z);

    // UI + input
    this.ui = new UIManager({
      play: () => this.play(),
      pause: () => this.pause(),
      resume: () => this.resume(),
      restart: () => this.restart(),
      menu: () => this.toMenu(),
      toggleSound: () => this.toggleSound(),
      characters: () => this.openCharacters(),
      openPage: (name) => this.openPage(name),
      openProfile: () => this.openProfile(),
      click: () => {
        this.audio.unlock();
        this.audio.click();
      },
    });
    this.charactersOpen = false;
    this.charScreen = new CharacterScreen({
      shop: this.shop,
      onBack: () => this.closeCharacters(),
      onEquip: (id) => this._applyOutfit(id),
      onChange: () => this.ui.menu.setStats(this.score.best, this.score.totalCoins),
      sfx: (kind) => this._charSfx(kind),
    });
    // settings / how to play / missions pages + the profile popup
    this.menuPage = null; // 'settings' | 'howto' | 'missions' | 'profile' while one is open over the menu
    const click = () => {
      this.audio.unlock();
      this.audio.click();
    };
    this.pages = {
      settings: new SettingsPage({ audio: this.audio, onBack: () => this.closePage(), onReset: () => this.resetProgress(), sfx: click }),
      howto: new HowToPlayPage({ onBack: () => this.closePage() }),
      missions: new MissionsPage({
        missions: this.score.missions,
        coins: () => this.score.totalCoins,
        onBack: () => this.closePage(),
        onClaim: () => {
          this.audio.unlock();
          this.audio.powerup();
        },
      }),
    };
    this.profile = new ProfilePopup({
      onClose: () => this.closeProfile(),
      onRename: (name) => {
        Save.set('playerName', name);
        this.ui.setName(name);
      },
      sfx: click,
    });
    this.ui.setName(Save.data.playerName);
    this.ui.setSound(this.audio.anySound);
    this._applyOutfit(this.shop.equippedId);
    this.ui.showMenu(this.score.best, this.score.totalCoins);
    if (!this.audio.isReady) {
      this.ui.menu.setLoading(true);
      this.audio.ready.then(() => this.ui.menu.setLoading(false));
    }

    this.input = new InputManager(document.getElementById('app'), (a) => this._onAction(a));

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 150));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state.is(State.PLAYING)) this.pause();
    });
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.state.is(State.PLAYING)) this.pause();
    });

    this.resize();
    this._prewarm();
    this.cam.setMode('menu', true);
    this.loop = new GameLoop((dt) => this._tick(dt));
    this.loop.start();
  }

  /* ------------------------------------------------------------ setup */
  _initRenderer() {
    const coarse = isTouchDevice();
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: Q.aa,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = Q.shadowType;
    this.shadowSize = Q.shadow;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    const sky = makeSkyTexture();
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(COLORS.fog, 50, 175);
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 420);

    const hemi = new THREE.HemisphereLight(0xdde5ec, 0x9a8a70, 1.25);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff3e0, 1.45);
    sun.position.set(-14, 26, 10);
    sun.target.position.set(0, 0, -16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.shadowSize, this.shadowSize);
    const sc = sun.shadow.camera;
    sc.left = -13;
    sc.right = 13;
    sc.top = 36;
    sc.bottom = -36;
    sc.near = 1;
    sc.far = 90;
    sun.shadow.radius = 3;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);

    // environment map for the metallic coins only
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    // image-based light for every PBR material: the overcast sky itself
    const skyEnv = new THREE.CanvasTexture(sky.image);
    skyEnv.colorSpace = THREE.SRGBColorSpace;
    skyEnv.mapping = THREE.EquirectangularReflectionMapping;
    this.scene.environment = pmrem.fromEquirectangular(skyEnv).texture;
    this.scene.environmentIntensity = Q.envI;
    skyEnv.dispose();
    pmrem.dispose();
  }

  /** Build + compile everything once so the first obstacles don't hitch. */
  _prewarm() {
    const om = this.obstacles;
    const types = Object.keys(OBSTACLE_DEFS);
    const tmp = [];
    for (const t of types) {
      const m = om._acquire(t, 0);
      m.position.set(0, 0, 50);
      tmp.push({ type: t, mesh: m });
    }
    this.powerUps.pool.magnet.forEach((m) => (m.visible = true));
    this.powerUps.pool.shield.forEach((m) => (m.visible = true));
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch (e) {
      console.warn('shader precompile skipped', e);
    }
    this.powerUps.pool.magnet.forEach((m) => (m.visible = false));
    this.powerUps.pool.shield.forEach((m) => (m.visible = false));
    for (const t of tmp) {
      t.mesh.visible = false;
      om.pools.get(t.mesh.userData.poolKey).push(t.mesh);
    }
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.cam.resize(w / h);
  }

  /* ------------------------------------------------------ state changes */
  _resetRun() {
    this.score.reset();
    this.player.reset();
    this.cam.baseY = 0;
    this.chase.reset();
    this.obstacles.reset();
    this.coins.clear();
    this.powerUps.clear();
    this.particles.clear();
    this.speed = 0;
    this.introT = 0;
    this.speedMul = 1;
    this.magnetT = 0;
    this.shieldOn = false;
    this.combo = 0;
    this.comboT = 0;
    this.overT = 0;
    this.overShown = false;
    this.result = null;
    this.tierIdx = 0;
  }

  play() {
    this.audio.unlock();
    if (!this.state.is(State.MENU) || this.pageOpen || !this.audio.isReady) return; // audio must be loaded first
    this._resetRun();
    this.state.set(State.PLAYING);
    this.ui.showHud(this.score.best);
    this.cam.setMode('follow');
    this.audio.setTheme('game');
  }

  restart() {
    this.audio.unlock();
    if (this.state.is(State.PLAYING) || this.state.is(State.MENU)) return;
    this.ui.curtain();
    this._resetRun();
    this.state.set(State.PLAYING);
    this.ui.showHud(this.score.best);
    this.cam.setMode('follow', true);
    this.audio.setTheme('game');
  }

  pause() {
    if (!this.state.set(State.PAUSED)) return;
    this.ui.showPause();
  }

  resume() {
    if (!this.state.set(State.PLAYING)) return;
    this.ui.hidePause();
  }

  toMenu() {
    const wasPlaying = !this.state.is(State.MENU);
    if (!wasPlaying) return;
    if (!this.state.set(State.MENU)) return;
    this.ui.curtain();
    this._resetRun();
    this.audio.setTheme('menu', true);
    this.cam.setMode('menu', true);
    this.ui.showMenu(this.score.best, this.score.totalCoins);
  }

  /* ------------------------------------------- character collection */
  openCharacters() {
    this.audio.unlock();
    if (!this.state.is(State.MENU) || this.pageOpen) return;
    this.charactersOpen = true; // gameplay input stays disabled behind the page
    this.charScreen.open();
    this.ui.showCharacters();
  }

  /** Equipped character -> 3D runner + menu portrait. */
  _applyOutfit(id) {
    this.player.setVariant(id);
    const c = getCharacter(id);
    if (c) {
      this.ui.setAvatar(c.images.front);
      if (this.profile) this.profile.setAvatar(c.images.front);
    }
  }

  /* ------------------------------------- settings / how to play / missions / profile */
  get pageOpen() {
    return this.charactersOpen || this.menuPage !== null;
  }

  openPage(name) {
    this.audio.unlock();
    const page = this.pages[name];
    if (!page || !this.state.is(State.MENU) || this.pageOpen) return;
    this.menuPage = name; // gameplay input stays disabled behind the page
    page.open();
    this.ui.showPage(name);
  }

  closePage() {
    const page = this.pages[this.menuPage];
    if (!page) return;
    this.menuPage = null;
    page.close();
    this.ui.showMenu(this.score.best, this.score.totalCoins);
  }

  openProfile() {
    this.audio.unlock();
    if (!this.state.is(State.MENU) || this.pageOpen) return;
    this.menuPage = 'profile';
    this.profile.open();
  }

  closeProfile() {
    if (this.menuPage !== 'profile') return;
    this.menuPage = null;
    this.profile.close();
  }

  /** Settings > Reset progress (already confirmed by the player). Settings and the name are kept. */
  resetProgress() {
    Save.resetProgress();
    this.shop.sanitize();
    this.score.missions.sanitize();
    this._applyOutfit(this.shop.equippedId);
    this.ui.menu.setStats(this.score.best, this.score.totalCoins);
  }

  closeCharacters() {
    if (!this.charactersOpen) return;
    this.charactersOpen = false;
    this.charScreen.close();
    this.ui.showMenu(this.score.best, this.score.totalCoins);
  }

  _charSfx(kind) {
    if (kind === 'buy') this.audio.powerup();
    else if (kind === 'equip') this.audio.coin(2);
    else if (kind === 'deny') this.audio.shieldBreak();
    else this.audio.lane();
  }

  toggleSound() {
    this.audio.unlock();
    const on = this.audio.toggleAll();
    this.ui.setSound(on);
    if (on) this.audio.click();
  }

  /**
   * One life: any unshielded collision ends the run. The runner stumbles, the
   * chaser runs up, aims and fires (see _fireShot); the result screen follows.
   */
  _gameOver() {
    if (!this.state.set(State.GAME_OVER)) return;
    this.chase.caught = true;
    this.player.stumble(1);
    this.result = this.score.finish();
    this.overT = 0;
    this.overShown = false;
    this.shotFired = false;
    this.shotAt = 0;
    this.audio.hit();
    // the supplied "Caught" clip plays first; the chaser fires once it has finished
    this.caughtLen = this.audio.caught();
    this.shotReady = false;
    this.cam.addShake(1.0);
    this.ui.damage();
  }

  _fireShot() {
    this.shotFired = true;
    this.shotAt = this.overT;
    const muzzle = this.chase.guard.fire();
    this.player.fall();
    this.audio.endCaught();
    this.audio.gunshot();
    this.audio.gameOver();
    this.cam.addShake(1.8);
    this.ui.damage();
    this.ui.shotFlash();
    this.particles.poof(muzzle.x, muzzle.y, muzzle.z, [0xffe9a8, 0xbdbdbd, 0x8a8a8a]);
  }

  /* --------------------------------------------------------------- input */
  _onAction(action) {
    if (action === 'pause') {
      if (this.state.is(State.PLAYING)) this.pause();
      else if (this.state.is(State.PAUSED)) this.resume();
      return;
    }
    if (this.pageOpen) return; // a menu page or the profile popup owns the keyboard / touch
    if (this.state.is(State.MENU) && action === 'jump') {
      this.play(); // Space / Up / W also start the game from the menu
      return;
    }
    if (!this.state.is(State.PLAYING)) return;
    this.audio.unlock();
    switch (action) {
      case 'left':
        this.player.moveLane(-1);
        break;
      case 'right':
        this.player.moveLane(1);
        break;
      case 'jump':
        this.player.jump();
        break;
      case 'slide':
        this.player.slide();
        break;
      default:
    }
  }

  _onPlayerEvent(type) {
    if (!this.state.is(State.PLAYING)) return;
    switch (type) {
      case 'jump':
        this.audio.jump();
        this.particles.dust(this.player.x, 0.2, this.player.groundY);
        break;
      case 'land':
        this.audio.land();
        this.particles.dust(this.player.x, 0.2, this.player.groundY);
        break;
      case 'slide':
        this.audio.slide();
        this.particles.dust(this.player.x, 0.4, this.player.groundY);
        break;
      case 'lane':
        this.audio.lane();
        break;
      case 'step':
        this.audio.footstep();
        break;
      default:
    }
  }

  /* ------------------------------------------------------------ pickups */
  _collectCoin(x, y, z) {
    this.score.addCoin();
    this.particles.sparkle(x, y, z);
    this.combo = this.comboT > 0 ? this.combo + 1 : 0;
    this.comboT = 0.4;
    this.audio.coin(this.combo);
  }

  _collectPower(kind, x, y, z) {
    this.audio.powerup();
    if (kind === 'magnet') {
      this.magnetT = CONFIG.powerUps.magnetTime;
      this.player.setMagnet(true);
      this.ui.toast('COIN MAGNET!', '#ff6b81');
      this.particles.poof(x, y, z, [0xff4d6d, 0xffb3c1, 0xffffff]);
    } else {
      this.shieldOn = true;
      this.player.setShield(true);
      this.ui.toast('SHIELD!', '#4fc3ff');
      this.particles.poof(x, y, z, [0x4fc3ff, 0xbfe8ff, 0xffffff]);
    }
  }

  /* ----------------------------------------------------------- collisions */
  _handleCollision(hit) {
    const p = this.player;
    const o = hit.obstacle;
    const dir = o.x >= p.x ? 1 : -1;

    if (this.shieldOn) {
      this.shieldOn = false;
      p.setShield(false);
      p.invulnerable = 0.9;
      this.obstacles.knockAway(o, dir);
      this.particles.poof(p.x, 1, 0);
      this.particles.debris(o.x, 1, o.z);
      this.audio.shieldBreak();
      this.cam.addShake(0.5);
      this.ui.toast('SHIELD BROKEN', '#4fc3ff');
      return;
    }

    this.audio.hit();
    this.ui.damage();
    this.combo = 0;
    // one chance: hitting anything (head-on or clipping a flank) is fatal
    if (!hit.side) {
      this.obstacles.knockAway(o, dir || 1);
      this.particles.debris(o.x, 1, o.z);
    }
    this.speedMul = 0.55;
    this._gameOver();
  }

  /* ---------------------------------------------------------------- loop */
  _tick(dt) {
    try {
      this._update(dt);
      this.renderer.render(this.scene, this.camera);
      this._errors = 0;
    } catch (err) {
      console.error('[Zewrunner] frame error', err);
      if (++this._errors > 20) {
        this.loop.stop();
        const el = document.getElementById('fatal');
        document.getElementById('fatal-msg').textContent = 'Something went wrong. Please reload the page.';
        el.classList.add('show');
      }
    }
  }

  _update(dt) {
    switch (this.state.current) {
      case State.MENU:
        this._updateMenu(dt);
        break;
      case State.PLAYING:
        this._updatePlaying(dt);
        break;
      case State.GAME_OVER:
        this._updateGameOver(dt);
        break;
      case State.PAUSED:
        // everything is frozen: no world, actor, timer or particle updates
        this.cam.update(dt, this.player, 0, true);
        break;
      default:
    }
  }

  _updateMenu(dt) {
    this.world.update(dt, S.menu);
    this.player.updateMenu(dt);
    this.chase.updateMenu(dt);
    this.speedLines.update(dt, 0, 0);
    this.cam.update(dt, this.player, 0);
  }

  /** Brief banner when the run crosses into HARD or EXTREME territory. */
  _announceTier() {
    const t = Difficulty.tierIndex(this.score.distance);
    if (t === this.tierIdx) return;
    this.tierIdx = t;
    if (t === 2) this.ui.toast('HARD', '#ffb020');
    else if (t === 3) this.ui.toast('EXTREME!', '#ff4d6d');
  }

  _targetSpeed() {
    return Difficulty.speedAt(this.score.distance);
  }

  _updatePlaying(dt) {
    this.introT += dt;
    const ramp = smoothstep(0, S.intro, this.introT);
    this.speedMul = damp(this.speedMul, 1, 1.6, dt);
    this.speed = this._targetSpeed() * (0.18 + 0.82 * ramp);
    const v = this.speed * this.speedMul;
    const speedFactor = clamp((v - S.start) / (S.max - S.start), 0, 1);

    this.score.addDistance(v * dt);
    this._announceTier();
    this.comboT -= dt;
    this.world.update(dt, v);
    this.obstacles.update(dt, v, this.score.distance, true);
    this.player.update(dt, v); // after the obstacles moved: the runner follows rooftops and ramps

    const pb = this.player.getBounds(this._pb);
    this.coins.update(dt, v, this.player, this.magnetT > 0, this._onCollectCoin, pb);
    this.powerUps.update(dt, v, this.player, pb, this._onCollectPower);

    if (this.player.invulnerable <= 0) {
      const hit = CollisionSystem.checkObstacles(this.player, this.obstacles.active);
      if (hit) this._handleCollision(hit);
    }
    if (this.state.is(State.PLAYING)) {
      const jumped = JumpTracker.update(this.player, this.obstacles.active, pb);
      if (jumped) this.score.addJumps(jumped);
    }

    if (this.state.is(State.PLAYING)) this.chase.update(dt, v);

    // power-up timers
    if (this.magnetT > 0) {
      this.magnetT -= dt;
      if (this.magnetT <= 0) {
        this.magnetT = 0;
        this.player.setMagnet(false);
      }
    }

    this.particles.update(dt, v);
    this.speedLines.update(dt, v, smoothstep(0.35, 1, speedFactor) * ramp);
    this.cam.update(dt, this.player, speedFactor);

    this.ui.updateHud({
      score: this.score.score,
      distance: this.score.distance,
      coins: this.score.coins,
      magnetLeft: this.magnetT,
      magnetMax: CONFIG.powerUps.magnetTime,
      shield: this.shieldOn,
    });
  }

  _updateGameOver(dt) {
    this.overT += dt;
    this.speed = damp(this.speed, 0, 3.2, dt);
    const v = this.speed * this.speedMul;
    this.world.update(dt, v);
    this.obstacles.update(dt, v, this.score.distance, false);
    this.player.update(dt, v);
    this.coins.update(dt, v, this.player, false, null, null);
    this.powerUps.update(dt, v, this.player, null, null);
    const fired = this.chase.updateCaught(dt, v);
    if (fired) this.shotReady = true;
    const hold = this.caughtLen || 0;
    if (!this.shotFired && ((this.shotReady && this.overT >= hold) || this.overT > Math.max(2.8, hold + 1.2))) this._fireShot();
    this.particles.update(dt, v);
    this.speedLines.update(dt, v, 0);
    this.cam.update(dt, this.player, 0);
    if (!this.overShown && this.shotFired && this.overT - this.shotAt > 1.4) {
      this.overShown = true;
      this.ui.showGameOver(this.result);
    }
  }
}
