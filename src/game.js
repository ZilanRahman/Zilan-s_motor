import * as THREE from 'three';
import { HighwayWorld, LANE_CENTERS, ROAD_BOUND_X } from './world.js';
import { PlayerBike, createTrafficVehicle, createPickup, CrashBurst } from './entities.js';
import { SoundEngine } from './audio.js';

const STORAGE_BEST_KEY = 'moto_rush_3d_best_score';

const STATE = {
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  GAMEOVER: 'gameover'
};

class MotoRushGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 400);
    this.camera.position.set(0, 2.7, 5.5);
    this.camera.lookAt(0, 1.0, -14);

    this.world = new HighwayWorld(this.scene);
    this.bike = new PlayerBike('#ff2e54');
    this.scene.add(this.bike.group);
    this.crashBurst = new CrashBurst(this.scene);
    this.audio = new SoundEngine();

    this.state = STATE.MENU;
    this.bestScore = Number(localStorage.getItem(STORAGE_BEST_KEY) || 0);

    // Input state
    this.keys = {};
    this.touch = { left: false, right: false, gas: false, brake: false, nitro: false };

    // Dynamic game entities
    this.traffic = [];
    this.pickups = [];

    // Gameplay metrics
    this.resetMetrics();

    this._cacheDOM();
    this._bindEvents();
    this._syncBestUI();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  resetMetrics() {
    this.playerX = 0;
    this.lateralVel = 0;
    this.speed = 24; // m/s (~91 km/h)
    this.topSpeedKmh = 0;
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.nearMisses = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.nitro = 100;
    this.nitroActive = false;
    this.spawnTimer = 0.6;
    this.pickupTimer = 1.5;
    this.shakeTime = 0;
    this.shakeIntensity = 0;

    this.bike.group.position.set(0, 0, 0);
    this.bike.group.rotation.set(0, 0, 0);
    this.bike.group.visible = true;
    this.crashBurst.clear();

    for (const v of this.traffic) this.scene.remove(v.mesh);
    this.traffic = [];

    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.pickups = [];
  }

  _cacheDOM() {
    this.hudEl = document.getElementById('hud');
    this.startScreen = document.getElementById('start-screen');
    this.pauseScreen = document.getElementById('pause-screen');
    this.gameoverScreen = document.getElementById('gameover-screen');

    this.hudScore = document.getElementById('hud-score');
    this.hudDistance = document.getElementById('hud-distance');
    this.hudBest = document.getElementById('hud-best');
    this.hudCombo = document.getElementById('hud-combo');
    this.comboBadge = document.getElementById('combo-badge');
    this.hudCoins = document.getElementById('hud-coins');
    this.hudSpeed = document.getElementById('hud-speed');
    this.speedBarFill = document.getElementById('speed-bar-fill');
    this.nitroBarFill = document.getElementById('nitro-bar-fill');
    this.nitroPct = document.getElementById('nitro-pct');
    this.alertFeed = document.getElementById('alert-feed');

    this.startBest = document.getElementById('start-best');
    this.btnMute = document.getElementById('btn-mute');
    this.btnPause = document.getElementById('btn-pause');
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.state === STATE.PLAYING) this.pauseGame();
        else if (this.state === STATE.PAUSED) this.resumeGame();
      }
      if (e.code === 'KeyM') {
        this.toggleMute();
      }
      if (e.code === 'Enter' && this.state === STATE.MENU) {
        this.startGame();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Color swatches
    document.querySelectorAll('.color-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.color-swatch').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.bike.setColor(btn.dataset.color);
      });
    });

    document.getElementById('btn-start').addEventListener('click', () => this.startGame());
    document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
    document.getElementById('btn-restart').addEventListener('click', () => this.startGame());
    document.getElementById('btn-restart-pause').addEventListener('click', () => this.startGame());
    this.btnPause.addEventListener('click', () => {
      if (this.state === STATE.PLAYING) this.pauseGame();
    });
    this.btnMute.addEventListener('click', () => this.toggleMute());

    // Touch controls
    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const setOn = (e) => {
        e.preventDefault();
        this.touch[key] = true;
      };
      const setOff = (e) => {
        e.preventDefault();
        this.touch[key] = false;
      };
      el.addEventListener('touchstart', setOn, { passive: false });
      el.addEventListener('touchend', setOff, { passive: false });
      el.addEventListener('touchcancel', setOff, { passive: false });
      el.addEventListener('mousedown', setOn);
      el.addEventListener('mouseup', setOff);
      el.addEventListener('mouseleave', setOff);
    };

    bindHold('touch-steer-left', 'left');
    bindHold('touch-steer-right', 'right');
    bindHold('touch-gas', 'gas');
    bindHold('touch-brake', 'brake');
    bindHold('touch-nitro', 'nitro');
  }

  _syncBestUI() {
    const formatted = Math.floor(this.bestScore).toLocaleString();
    this.startBest.textContent = formatted;
    this.hudBest.textContent = formatted;
  }

  toggleMute() {
    const next = !this.audio.muted;
    this.audio.setMuted(next);
    this.btnMute.textContent = next ? '🔇' : '🔊';
  }

  startGame() {
    this.audio.init();
    this.resetMetrics();
    this.alertFeed.innerHTML = '';
    this.state = STATE.PLAYING;

    this.startScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.gameoverScreen.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
  }

  pauseGame() {
    if (this.state !== STATE.PLAYING) return;
    this.state = STATE.PAUSED;
    this.audio.updateEngine(0, false, false);
    this.pauseScreen.classList.remove('hidden');
  }

  resumeGame() {
    if (this.state !== STATE.PAUSED) return;
    this.state = STATE.PLAYING;
    this.pauseScreen.classList.add('hidden');
    this.lastTime = performance.now();
  }

  triggerGameOver() {
    this.state = STATE.GAMEOVER;
    this.audio.updateEngine(0, false, false);
    this.audio.playCrash();

    this.shakeTime = 0.5;
    this.shakeIntensity = 0.45;
    this.crashBurst.spawn(this.bike.group.position);
    this.bike.group.visible = false;

    const finalScore = Math.floor(this.score);
    const isNewRecord = finalScore > this.bestScore;
    if (isNewRecord) {
      this.bestScore = finalScore;
      localStorage.setItem(STORAGE_BEST_KEY, String(finalScore));
      this._syncBestUI();
    }

    document.getElementById('final-score').textContent = finalScore.toLocaleString();
    document.getElementById('final-distance').textContent = `${Math.floor(this.distance)} m`;
    document.getElementById('final-speed').textContent = `${this.topSpeedKmh} km/h`;
    document.getElementById('final-nearmiss').textContent = String(this.nearMisses);
    document.getElementById('final-coins').textContent = String(this.coins);
    document.getElementById('final-best').textContent = Math.floor(this.bestScore).toLocaleString();
    document.getElementById('new-record-badge').classList.toggle('hidden', !isNewRecord);

    setTimeout(() => {
      if (this.state === STATE.GAMEOVER) {
        this.hudEl.classList.add('hidden');
        this.gameoverScreen.classList.remove('hidden');
      }
    }, 650);
  }

  showAlert(text, className) {
    const pill = document.createElement('div');
    pill.className = `alert-pill ${className}`;
    pill.textContent = text;
    this.alertFeed.appendChild(pill);
    setTimeout(() => pill.remove(), 1050);
  }

  _spawnTrafficWave() {
    const difficulty = Math.min(1, this.distance / 2800);
    const spawnZ = -215;

    // Check which lanes are already occupied near spawnZ so we never build an impossible wall
    const occupiedNearSpawn = new Set();
    for (const v of this.traffic) {
      if (v.mesh.position.z < -180) {
        occupiedNearSpawn.add(v.laneIndex);
      }
    }

    const availableLanes = [0, 1, 2, 3].filter((i) => !occupiedNearSpawn.has(i));
    if (availableLanes.length <= 1) return; // Always keep at least 1 lane open

    const countToSpawn = Math.random() < 0.32 + difficulty * 0.35 && availableLanes.length >= 3 ? 2 : 1;

    for (let s = 0; s < countToSpawn; s++) {
      const idx = Math.floor(Math.random() * availableLanes.length);
      const laneIndex = availableLanes.splice(idx, 1)[0];

      const roll = Math.random();
      let type = 'sedan';
      if (roll < 0.22) type = 'truck';
      else if (roll < 0.48) type = 'suv';
      else if (roll < 0.72) type = 'sports';

      const vehicle = createTrafficVehicle(type);
      const laneX = LANE_CENTERS[laneIndex];
      vehicle.mesh.position.set(laneX, 0, spawnZ - s * 10);
      this.scene.add(vehicle.mesh);

      const baseTrafficSpeed = type === 'truck' ? 12 : type === 'sports' ? 22 : 16;
      this.traffic.push({
        ...vehicle,
        laneIndex,
        speed: baseTrafficSpeed + Math.random() * 5 + difficulty * 4,
        nearMissed: false
      });
    }
  }

  _spawnPickup() {
    const laneIndex = Math.floor(Math.random() * LANE_CENTERS.length);
    const x = LANE_CENTERS[laneIndex];
    const isNitro = Math.random() < 0.22;

    if (isNitro) {
      const mesh = createPickup('nitro');
      mesh.position.set(x, 0.9, -205);
      this.scene.add(mesh);
      this.pickups.push({ mesh, kind: 'nitro' });
    } else {
      // Spawn a neat line of 3 coins
      for (let i = 0; i < 3; i++) {
        const mesh = createPickup('coin');
        mesh.position.set(x, 0.85, -205 - i * 4.5);
        this.scene.add(mesh);
        this.pickups.push({ mesh, kind: 'coin' });
      }
    }
  }

  _updatePlaying(dt) {
    // 1. Read inputs
    const steerLeft = this.keys['ArrowLeft'] || this.keys['KeyA'] || this.touch.left;
    const steerRight = this.keys['ArrowRight'] || this.keys['KeyD'] || this.touch.right;
    const gas = this.keys['ArrowUp'] || this.keys['KeyW'] || this.touch.gas;
    const brake = this.keys['ArrowDown'] || this.keys['KeyS'] || this.touch.brake;
    const nitroPressed =
      this.keys['Space'] || this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touch.nitro;

    const steerDir = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);

    // 2. Speed & Nitro logic (speed scales up gradually as more coins are collected)
    const difficultyBoost = Math.min(10, this.distance * 0.003);
    const coinSpeedBoost = Math.min(34, this.coins * 0.65);
    const totalBoost = difficultyBoost + coinSpeedBoost;

    const minSpeed = 19 + totalBoost * 0.55;
    const cruiseSpeed = 30 + totalBoost;
    const maxNormalSpeed = 52 + totalBoost;
    const nitroMaxSpeed = 72 + totalBoost;

    this.nitroActive = Boolean(nitroPressed && this.nitro > 1);
    if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
      this.speed = THREE.MathUtils.lerp(this.speed, nitroMaxSpeed, 1 - Math.exp(-3.4 * dt));
    } else {
      this.nitro = Math.min(100, this.nitro + 4.5 * dt);
      if (gas) {
        this.speed = THREE.MathUtils.lerp(this.speed, maxNormalSpeed, 1 - Math.exp(-2.1 * dt));
      } else if (brake) {
        this.speed = THREE.MathUtils.lerp(this.speed, minSpeed, 1 - Math.exp(-4.2 * dt));
      } else {
        this.speed = THREE.MathUtils.lerp(this.speed, cruiseSpeed, 1 - Math.exp(-0.9 * dt));
      }
    }

    const kmh = Math.round(this.speed * 3.8);
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;

    // 3. Steering physics
    const targetLatVel = steerDir * 10.5;
    this.lateralVel = THREE.MathUtils.lerp(this.lateralVel, targetLatVel, 1 - Math.exp(-14 * dt));
    this.playerX += this.lateralVel * dt;
    if (this.playerX < -ROAD_BOUND_X) {
      this.playerX = -ROAD_BOUND_X;
      this.lateralVel = 0;
    } else if (this.playerX > ROAD_BOUND_X) {
      this.playerX = ROAD_BOUND_X;
      this.lateralVel = 0;
    }

    this.bike.group.position.x = this.playerX;
    this.bike.updateVisuals(dt, this.speed, this.lateralVel / 10.5, this.nitroActive);

    // 4. Score & Combo
    this.distance += this.speed * dt;
    const mult = this.combo * (this.nitroActive ? 2 : 1);
    this.score += this.speed * dt * 1.4 * mult;

    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // 5. Scroll world
    this.world.update(this.speed, dt, this.nitroActive);

    // 6. Spawn traffic & pickups
    const difficulty = Math.min(1, this.distance / 2800);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnTrafficWave();
      this.spawnTimer = Math.max(0.42, 1.15 - difficulty * 0.62) + Math.random() * 0.35;
    }

    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) {
      this._spawnPickup();
      this.pickupTimer = 1.1 + Math.random() * 1.0;
    }

    // 7. Update traffic & check collision / near-miss
    const bikeHalfW = 0.34;
    const bikeHalfL = 1.05;

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const v = this.traffic[i];
      const relSpeed = this.speed - v.speed;
      v.mesh.position.z += relSpeed * dt;

      const dz = Math.abs(v.mesh.position.z);
      const dx = Math.abs(v.mesh.position.x - this.playerX);

      // Collision check
      if (dz < v.halfL * 0.9 + bikeHalfL && dx < v.halfW * 0.88 + bikeHalfW) {
        this.triggerGameOver();
        return;
      }

      // Near-miss check when passing vehicle cleanly
      if (!v.nearMissed && v.mesh.position.z > -0.6 && v.mesh.position.z < 2.2) {
        if (dx < v.halfW + bikeHalfW + 1.05 && this.speed > 28) {
          v.nearMissed = true;
          this.nearMisses += 1;
          this.combo = Math.min(8, this.combo + 1);
          this.comboTimer = 4.5;
          const bonus = 150 * this.combo;
          this.score += bonus;
          this.nitro = Math.min(100, this.nitro + 18);
          this.shakeTime = 0.14;
          this.shakeIntensity = 0.08;
          this.audio.playNearMiss();
          this.showAlert(`NEAR MISS! +${bonus}`, 'near-miss');
          this.comboBadge.classList.add('pop');
          setTimeout(() => this.comboBadge.classList.remove('pop'), 180);
        }
      }

      if (v.mesh.position.z > 22) {
        this.scene.remove(v.mesh);
        this.traffic.splice(i, 1);
      }
    }

    // 8. Update pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.position.z += this.speed * dt;
      p.mesh.rotation.y += 3.2 * dt;

      const dz = Math.abs(p.mesh.position.z);
      const dx = Math.abs(p.mesh.position.x - this.playerX);

      if (dz < 1.65 && dx < 1.3) {
        if (p.kind === 'nitro') {
          this.nitro = Math.min(100, this.nitro + 35);
          this.score += 100;
          this.audio.playNitroPickup();
          this.showAlert('NITRO +35%', 'nitro');
        } else {
          this.coins += 1;
          this.speed = Math.min(nitroMaxSpeed, this.speed + 0.65);
          const coinPts = 50 * this.combo;
          this.score += coinPts;
          this.audio.playCoin();
          this.showAlert(`+${coinPts} COIN • +SPEED`, 'coin');
        }
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.mesh.position.z > 16) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }

    // 9. Update Engine Audio & HUD
    const speedNorm = THREE.MathUtils.clamp((this.speed - 18) / 80, 0, 1);
    this.audio.updateEngine(speedNorm, true, this.nitroActive);

    this.hudScore.textContent = Math.floor(this.score).toLocaleString();
    this.hudDistance.textContent = `${Math.floor(this.distance)} m`;
    this.hudCombo.textContent = `x${this.combo}`;
    this.hudCoins.textContent = String(this.coins);
    this.hudSpeed.textContent = String(kmh);
    this.speedBarFill.style.width = `${Math.min(100, Math.round((kmh / 360) * 100))}%`;
    this.nitroBarFill.style.width = `${Math.round(this.nitro)}%`;
    this.nitroBarFill.classList.toggle('active', this.nitroActive);
    this.nitroPct.textContent = `${Math.round(this.nitro)}%`;
  }

  _updateCamera(dt) {
    const speedRatio = THREE.MathUtils.clamp((this.speed - 20) / 80, 0, 1);
    const targetFov = 62 + speedRatio * 14 + (this.nitroActive ? 5 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6 * dt));
    this.camera.updateProjectionMatrix();

    let camX = this.playerX * 0.68;
    let camY = 2.65 + (this.nitroActive ? 0.15 : 0);
    let camZ = 5.4 + speedRatio * 0.6;

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      camX += (Math.random() - 0.5) * this.shakeIntensity;
      camY += (Math.random() - 0.5) * this.shakeIntensity;
    }

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, camX, 1 - Math.exp(-10 * dt));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, camY, 1 - Math.exp(-10 * dt));
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, camZ, 1 - Math.exp(-10 * dt));
    this.camera.lookAt(this.playerX * 0.45, 1.05, -14);
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.state === STATE.MENU) {
      // Attract mode cruise
      this.world.update(24, dt, false);
      this.bike.updateVisuals(dt, 24, Math.sin(now * 0.0012) * 0.2, false);
      this.bike.group.position.x = Math.sin(now * 0.0012) * 1.4;
      this.playerX = this.bike.group.position.x;
      this._updateCamera(dt);
    } else if (this.state === STATE.PLAYING) {
      this._updatePlaying(dt);
      this._updateCamera(dt);
    } else if (this.state === STATE.GAMEOVER) {
      this.crashBurst.update(dt);
      this._updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new MotoRushGame();
});
