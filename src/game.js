import * as THREE from 'three';
import { HighwayWorld, LANE_CENTERS, ROAD_BOUND_X } from './world.js';
import {
  PlayerBike,
  createTrafficVehicle,
  createPickup,
  createJumpRamp,
  CrashBurst
} from './entities.js';
import { SoundEngine } from './audio.js';
import { VEHICLE_CATALOG, getVehicleById } from './garage.js';

const STORAGE_BEST_KEY = 'moto_rush_3d_best_score';
const STORAGE_COINS_KEY = 'moto_rush_3d_total_coins';
const STORAGE_UNLOCKED_KEY = 'moto_rush_3d_unlocked';
const STORAGE_EQUIPPED_KEY = 'moto_rush_3d_equipped';
const BEAST_DURATION = 8.5;
const POLICE_CHASE_DURATION = 11.0;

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
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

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
    this.totalCoins = Number(localStorage.getItem(STORAGE_COINS_KEY) || 0);
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_UNLOCKED_KEY) || '["bike_viper"]');
      this.unlockedVehicles = Array.isArray(saved) && saved.length ? saved : ['bike_viper'];
    } catch {
      this.unlockedVehicles = ['bike_viper'];
    }
    this.equippedId = localStorage.getItem(STORAGE_EQUIPPED_KEY) || 'bike_viper';
    if (!this.unlockedVehicles.includes(this.equippedId)) {
      this.equippedId = 'bike_viper';
    }
    this.equippedVehicle = getVehicleById(this.equippedId);
    this.bike.setVehicle(this.equippedId);
    this.garageTab = this.equippedVehicle.category;
    this.garageReturnTo = 'start';

    this.keys = {};
    this.touch = { left: false, right: false, gas: false, brake: false, nitro: false };

    this.traffic = [];
    this.pickups = [];
    this.ramps = [];
    this.policeUnit = null;

    this.resetMetrics();

    this._cacheDOM();
    this._bindEvents();
    this._syncBestUI();
    this._syncWeatherUI();
    this._syncGarageUI();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  resetMetrics() {
    this.playerX = 0;
    this.playerY = 0;
    this.verticalVel = 0;
    this.lateralVel = 0;
    this.speed = 24;
    this.topSpeedKmh = 0;
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.nearMisses = 0;
    this.smashes = 0;
    this.jumps = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.nitro = 100;
    this.nitroActive = false;
    this.beastTimer = 0;
    this.armor = this.equippedVehicle ? this.equippedVehicle.armor : 0;
    this.invulnTimer = 0;

    this.spawnTimer = 0.6;
    this.pickupTimer = 1.4;
    this.rampTimer = 4.5;

    this.policeCooldown = 10.0;
    this.policeChaseTimer = 0;

    this.shakeTime = 0;
    this.shakeIntensity = 0;

    this.world.reset();
    this.bike.group.position.set(0, 0, 0);
    this.bike.group.rotation.set(0, 0, 0);
    this.bike.group.scale.setScalar(1);
    this.bike.group.visible = true;
    this.crashBurst.clear();

    for (const v of this.traffic) this.scene.remove(v.mesh);
    this.traffic = [];

    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.pickups = [];

    for (const r of this.ramps) this.scene.remove(r.mesh);
    this.ramps = [];

    if (this.policeUnit) {
      this.scene.remove(this.policeUnit.mesh);
      this.policeUnit = null;
    }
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
    this.hudArmor = document.getElementById('hud-armor');
    this.armorBadge = document.getElementById('armor-badge');
    this.hudSpeed = document.getElementById('hud-speed');
    this.speedBarFill = document.getElementById('speed-bar-fill');
    this.nitroBarFill = document.getElementById('nitro-bar-fill');
    this.nitroPct = document.getElementById('nitro-pct');
    this.alertFeed = document.getElementById('alert-feed');
    this.beastBanner = document.getElementById('beast-banner');
    this.beastBarFill = document.getElementById('beast-bar-fill');
    this.policeBanner = document.getElementById('police-banner');
    this.policeBarFill = document.getElementById('police-bar-fill');

    this.startBest = document.getElementById('start-best');
    this.walletCoinsEl = document.getElementById('wallet-coins');
    this.equippedNameEl = document.getElementById('equipped-name');
    this.garageScreen = document.getElementById('garage-screen');
    this.garageCoinsEl = document.getElementById('garage-coins');
    this.garageGridEl = document.getElementById('garage-grid');
    this.btnMute = document.getElementById('btn-mute');
    this.btnPause = document.getElementById('btn-pause');
    this.btnWeather = document.getElementById('btn-weather');
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys[e.code] = true;
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.state === STATE.PLAYING) this.pauseGame();
        else if (this.state === STATE.PAUSED) this.resumeGame();
      }
      if (e.code === 'KeyM') {
        this.toggleMute();
      }
      if (e.code === 'KeyV') {
        this.cycleWeather();
      }
      if (e.code === 'Enter' && this.state === STATE.MENU) {
        this.startGame();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
      Object.keys(this.touch).forEach((k) => (this.touch[k] = false));
    });

    document.querySelectorAll('.color-swatch').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        document.querySelectorAll('.color-swatch').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.bike.setColor(btn.dataset.color);
      });
    });

    document.querySelectorAll('.weather-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        document.querySelectorAll('.weather-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.world.setWeatherMode(btn.dataset.weather);
        this._syncWeatherUI();
      });
    });

    document.getElementById('btn-start').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.startGame();
    });
    document.getElementById('btn-open-garage').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.openGarage('start');
    });
    document.getElementById('btn-gameover-garage').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.openGarage('gameover');
    });
    document.getElementById('btn-close-garage').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.closeGarage();
    });
    document.querySelectorAll('.garage-tab').forEach((tab) => {
      tab.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.garageTab = tab.dataset.tab;
        document.querySelectorAll('.garage-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        this.renderGarage();
      });
    });
    document.getElementById('btn-resume').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.resumeGame();
    });
    document.getElementById('btn-restart').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.startGame();
    });
    document.getElementById('btn-restart-pause').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.startGame();
    });
    this.btnPause.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (this.state === STATE.PLAYING) this.pauseGame();
    });
    this.btnMute.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.toggleMute();
    });
    this.btnWeather.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cycleWeather();
    });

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

  _syncGarageUI() {
    const coinsTxt = this.totalCoins.toLocaleString();
    this.walletCoinsEl.textContent = coinsTxt;
    this.garageCoinsEl.textContent = coinsTxt;
    this.equippedNameEl.textContent = this.equippedVehicle.name;
  }

  openGarage(returnTo = 'start') {
    this.garageReturnTo = returnTo;
    this.startScreen.classList.add('hidden');
    this.gameoverScreen.classList.add('hidden');
    this.garageScreen.classList.remove('hidden');

    document.querySelectorAll('.garage-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === this.garageTab);
    });
    this._syncGarageUI();
    this.renderGarage();
  }

  closeGarage() {
    this.garageScreen.classList.add('hidden');
    if (this.garageReturnTo === 'gameover') {
      this.gameoverScreen.classList.remove('hidden');
    } else {
      this.startScreen.classList.remove('hidden');
    }
    this._syncGarageUI();
  }

  renderGarage() {
    this._syncGarageUI();
    this.garageGridEl.innerHTML = '';
    const items = VEHICLE_CATALOG.filter((v) => v.category === this.garageTab);

    for (const v of items) {
      const owned = this.unlockedVehicles.includes(v.id);
      const equipped = this.equippedId === v.id;
      const canAfford = this.totalCoins >= v.price;

      const card = document.createElement('div');
      card.className = `vehicle-card${equipped ? ' equipped' : ''}`;

      const statRow = (label, val) => `
        <div class="v-stat-row">
          <span>${label}</span>
          <div class="v-bar"><div class="v-bar-fill" style="width:${val * 20}%"></div></div>
        </div>`;

      let btnClass = 'locked';
      let btnText = `🪙 ${v.price} কয়েন`;
      if (equipped) {
        btnClass = 'equipped-btn';
        btnText = '✓ EQUIPPED';
      } else if (owned) {
        btnClass = 'equip';
        btnText = 'EQUIP';
      } else if (canAfford) {
        btnClass = 'buy';
        btnText = `BUY • 🪙 ${v.price}`;
      }

      card.innerHTML = `
        <div>
          <h3>${v.name}</h3>
          <p>${v.desc}</p>
        </div>
        <div class="v-stats">
          ${statRow('SPEED', v.stats.speed)}
          ${statRow('CTRL', v.stats.handling)}
          ${statRow('ARMOR', v.stats.armor)}
        </div>
        <button class="v-action-btn ${btnClass}">${btnText}</button>
      `;

      const actionBtn = card.querySelector('.v-action-btn');
      actionBtn.addEventListener('click', () => {
        if (equipped) return;
        if (owned) {
          this.equippedId = v.id;
          this.equippedVehicle = v;
          localStorage.setItem(STORAGE_EQUIPPED_KEY, v.id);
          this.bike.setVehicle(v.id);
          this.renderGarage();
        } else if (canAfford) {
          this.totalCoins -= v.price;
          this.unlockedVehicles.push(v.id);
          this.equippedId = v.id;
          this.equippedVehicle = v;
          localStorage.setItem(STORAGE_COINS_KEY, String(this.totalCoins));
          localStorage.setItem(STORAGE_UNLOCKED_KEY, JSON.stringify(this.unlockedVehicles));
          localStorage.setItem(STORAGE_EQUIPPED_KEY, v.id);
          this.bike.setVehicle(v.id);
          this.audio.init();
          this.audio.playNitroPickup();
          this.renderGarage();
        }
      });

      this.garageGridEl.appendChild(card);
    }
  }

  _syncWeatherUI() {
    this.btnWeather.textContent = this.world.getWeatherLabel();
    const mode = this.world.weatherMode;
    document.querySelectorAll('.weather-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.weather === mode);
    });
  }

  cycleWeather() {
    this.world.cycleWeatherMode();
    this._syncWeatherUI();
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
    this._syncWeatherUI();

    this.startScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.gameoverScreen.classList.add('hidden');
    this.beastBanner.classList.add('hidden');
    this.policeBanner.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
  }

  pauseGame() {
    if (this.state !== STATE.PLAYING) return;
    this.state = STATE.PAUSED;
    this.audio.updateEngine(0, false, false);
    this.audio.updateRain(0, false);
    this.audio.updateSiren(false);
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
    this.audio.updateRain(0, false);
    this.audio.updateSiren(false);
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
    document.getElementById('final-smashes').textContent = String(this.smashes);
    document.getElementById('final-jumps').textContent = String(this.jumps);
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

  activateBeastMode(label = '🔥 BEAST MODE! গাড়ি উড়িয়ে দিন!') {
    this.beastDuration = BEAST_DURATION + (this.equippedVehicle ? this.equippedVehicle.beastExtra : 0);
    this.beastTimer = this.beastDuration;
    this.nitro = 100;
    this.shakeTime = 0.25;
    this.shakeIntensity = 0.16;
    this.audio.playBeastActivate();
    this.showAlert(label, 'beast');
    this.beastBanner.classList.remove('hidden');
  }

  _spawnPoliceChase() {
    if (this.policeUnit) return;

    // Pick a lane away from the player so it approaches fairly from behind
    const farLanes = LANE_CENTERS.filter((lx) => Math.abs(lx - this.playerX) > 2.1);
    const startX = farLanes.length
      ? farLanes[Math.floor(Math.random() * farLanes.length)]
      : LANE_CENTERS[0];

    const cruiser = createTrafficVehicle('police');
    cruiser.mesh.position.set(startX, 0, 12);
    this.scene.add(cruiser.mesh);

    this.policeUnit = {
      ...cruiser,
      smashed: false,
      escaping: false,
      flyVel: null,
      rotVel: null,
      smashLife: 0,
      targetZ: -14
    };
    this.policeChaseTimer = POLICE_CHASE_DURATION;
    this.policeBanner.classList.remove('hidden');
    this.showAlert('🚨 POLICE CHASE! পালান!', 'police');
  }

  _spawnTrafficWave() {
    const difficulty = Math.min(1, this.distance / 2800);
    const spawnZ = -215;

    const occupiedNearSpawn = new Set();
    for (const v of this.traffic) {
      if (v.mesh.position.z < -180) {
        occupiedNearSpawn.add(v.laneIndex);
      }
    }

    const availableLanes = [0, 1, 2, 3].filter((i) => !occupiedNearSpawn.has(i));
    if (availableLanes.length <= 1) return;

    const countToSpawn =
      Math.random() < 0.32 + difficulty * 0.35 && availableLanes.length >= 3 ? 2 : 1;

    for (let s = 0; s < countToSpawn; s++) {
      const idx = Math.floor(Math.random() * availableLanes.length);
      const laneIndex = availableLanes.splice(idx, 1)[0];

      const roll = Math.random();
      let type = 'sedan';
      if (roll < 0.16) type = 'moto';
      else if (roll < 0.34) type = 'truck';
      else if (roll < 0.5) type = 'pickup';
      else if (roll < 0.68) type = 'suv';
      else if (roll < 0.85) type = 'sports';

      const vehicle = createTrafficVehicle(type);
      const laneX = LANE_CENTERS[laneIndex];
      vehicle.mesh.position.set(laneX, 0, spawnZ - s * 10);
      this.scene.add(vehicle.mesh);

      const baseTrafficSpeed =
        type === 'truck' ? 12 : type === 'moto' || type === 'sports' ? 22 : 16;
      this.traffic.push({
        ...vehicle,
        laneIndex,
        speed: baseTrafficSpeed + Math.random() * 5 + difficulty * 4,
        nearMissed: false,
        flownOver: false,
        smashed: false
      });
    }
  }

  _spawnRamp() {
    const laneIndex = Math.floor(Math.random() * LANE_CENTERS.length);
    const x = LANE_CENTERS[laneIndex];
    const rampMesh = createJumpRamp();
    rampMesh.position.set(x, 0, -210);
    this.scene.add(rampMesh);
    this.ramps.push({ mesh: rampMesh, triggered: false });

    // Arc of 3 bonus coins above the ramp jump trajectory
    const heights = [2.2, 3.3, 2.7];
    for (let i = 0; i < 3; i++) {
      const coin = createPickup('coin');
      coin.position.set(x, heights[i], -203 + i * 5.2);
      this.scene.add(coin);
      this.pickups.push({ mesh: coin, kind: 'coin' });
    }
  }

  _spawnPickup() {
    const laneIndex = Math.floor(Math.random() * LANE_CENTERS.length);
    const x = LANE_CENTERS[laneIndex];
    const roll = Math.random();

    if (roll < 0.2) {
      const mesh = createPickup('beast');
      mesh.position.set(x, 1.0, -205);
      this.scene.add(mesh);
      this.pickups.push({ mesh, kind: 'beast' });
    } else if (roll < 0.38) {
      const mesh = createPickup('nitro');
      mesh.position.set(x, 0.9, -205);
      this.scene.add(mesh);
      this.pickups.push({ mesh, kind: 'nitro' });
    } else {
      for (let i = 0; i < 3; i++) {
        const mesh = createPickup('coin');
        mesh.position.set(x, 0.85, -205 - i * 4.5);
        this.scene.add(mesh);
        this.pickups.push({ mesh, kind: 'coin' });
      }
    }
  }

  _smashVehicle(v, bonusPoints, label) {
    v.smashed = true;
    v.smashLife = 2.4;
    const pushDir = v.mesh.position.x >= this.playerX ? 1 : -1;
    v.flyVel = new THREE.Vector3(
      pushDir * (14 + Math.random() * 14),
      19 + Math.random() * 11,
      -(22 + Math.random() * 18)
    );
    v.rotVel = new THREE.Vector3(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      pushDir * -(6 + Math.random() * 8)
    );

    this.smashes += 1;
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 4.5;
    const totalBonus = bonusPoints * this.combo;
    this.score += totalBonus;
    this.shakeTime = 0.22;
    this.shakeIntensity = 0.24;
    this.crashBurst.spawn(v.mesh.position, 22, false);
    this.audio.playSmash();
    this.showAlert(`${label} +${totalBonus}`, 'smash');
    this.comboBadge.classList.add('pop');
    setTimeout(() => this.comboBadge.classList.remove('pop'), 180);
  }

  _updatePoliceChase(dt, now, beastActive, kmh) {
    if (!this.policeUnit) {
      if (this.distance > 160) {
        this.policeCooldown -= dt;
        if (this.policeCooldown <= 0) {
          this._spawnPoliceChase();
          this.policeCooldown = 22 + Math.random() * 12;
        }
      }
      this.policeBanner.classList.add('hidden');
      this.audio.updateSiren(false, dt);
      return;
    }

    const p = this.policeUnit;

    // Strobe police red & blue roof lights
    if (p.redLight && p.blueLight) {
      const toggle = Math.floor(now / 110) % 2 === 0;
      p.redLight.material.color.setHex(toggle ? 0xff1e42 : 0x450a0a);
      p.blueLight.material.color.setHex(toggle ? 0x1e3a8a : 0x3b82f6);
    }

    if (p.smashed) {
      p.flyVel.y -= 34 * dt;
      p.mesh.position.addScaledVector(p.flyVel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      p.smashLife -= dt;
      this.policeBanner.classList.add('hidden');
      this.audio.updateSiren(false, dt);
      if (p.smashLife <= 0 || p.mesh.position.y < -12) {
        this.scene.remove(p.mesh);
        this.policeUnit = null;
      }
      return;
    }

    if (p.escaping) {
      p.mesh.position.z += 36 * dt;
      this.policeBanner.classList.add('hidden');
      this.audio.updateSiren(false, dt);
      if (p.mesh.position.z > 24) {
        this.scene.remove(p.mesh);
        this.policeUnit = null;
      }
      return;
    }

    // Active chase: Police cruiser pulls ahead slightly and weaves toward player's lane
    const escapeRate = kmh > 195 || this.nitroActive ? 1.55 : 0.85;
    this.policeChaseTimer = Math.max(0, this.policeChaseTimer - dt * escapeRate);
    this.policeBarFill.style.width = `${Math.round((this.policeChaseTimer / POLICE_CHASE_DURATION) * 100)}%`;

    if (this.policeChaseTimer <= 0) {
      p.escaping = true;
      this.score += 400;
      this.showAlert('🚓 ESCAPED POLICE! +400', 'police');
      return;
    }

    this.audio.updateSiren(true, dt);

    // Move Z smoothly toward targetZ (-14 ahead of bike) and steer slowly toward playerX
    const targetZ = -13 + Math.sin(now * 0.002) * 3.5;
    const zDiff = targetZ - p.mesh.position.z;
    p.mesh.position.z += THREE.MathUtils.clamp(zDiff * 1.8, -12, 16) * dt;

    const xDiff = this.playerX - p.mesh.position.x;
    const trackSpeed = Math.abs(xDiff) > 0.25 ? Math.sign(xDiff) * 2.1 : 0;
    p.mesh.position.x = THREE.MathUtils.clamp(
      p.mesh.position.x + trackSpeed * dt,
      -ROAD_BOUND_X + 0.8,
      ROAD_BOUND_X - 0.8
    );

    // Collision check with police cruiser
    const dz = Math.abs(p.mesh.position.z);
    const dx = Math.abs(p.mesh.position.x - this.playerX);
    const { halfW: bikeHalfW, halfL: bikeHalfL } = this.bike.getHitbox();
    const hitW = beastActive ? p.halfW * 1.15 + bikeHalfW + 0.35 : p.halfW * 0.85 + bikeHalfW;
    const hitL = beastActive ? p.halfL * 1.05 + bikeHalfL + 0.3 : p.halfL * 0.88 + bikeHalfL;

    if (dz < hitL && dx < hitW) {
      if (this.playerY > 1.25 || this.invulnTimer > 0) {
        // Jumped over or brief invulnerability
      } else if (beastActive) {
        this._smashVehicle(p, 600, '💥 COP SMASHED!');
      } else if (this.armor > 0) {
        this.armor -= 1;
        this.invulnTimer = 1.4;
        this._smashVehicle(p, 200, '🛡️ ARMOR SAVED!');
      } else {
        this.triggerGameOver();
      }
    }
  }

  _updatePlaying(dt, now) {
    const steerLeft = this.keys['ArrowLeft'] || this.keys['KeyA'] || this.touch.left;
    const steerRight = this.keys['ArrowRight'] || this.keys['KeyD'] || this.touch.right;
    const gas = this.keys['ArrowUp'] || this.keys['KeyW'] || this.touch.gas;
    const brake = this.keys['ArrowDown'] || this.keys['KeyS'] || this.touch.brake;
    const nitroPressed =
      this.keys['Space'] || this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touch.nitro;

    const steerDir = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);

    // Beast Mode & Speed / Nitro
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.bike.group.visible = Math.floor(now / 70) % 2 === 0;
    } else {
      this.bike.group.visible = true;
    }

    if (this.beastTimer > 0) {
      this.beastTimer = Math.max(0, this.beastTimer - dt);
      this.beastBanner.classList.remove('hidden');
      const dur = this.beastDuration || BEAST_DURATION;
      this.beastBarFill.style.width = `${Math.round((this.beastTimer / dur) * 100)}%`;
      if (this.beastTimer === 0) {
        this.beastBanner.classList.add('hidden');
      }
    }
    const beastActive = this.beastTimer > 0;
    const vStats = this.equippedVehicle;

    const difficultyBoost = Math.min(10, this.distance * 0.003);
    const coinSpeedBoost = Math.min(34, this.coins * 0.65);
    const totalBoost = difficultyBoost + coinSpeedBoost + vStats.speedBonus;

    const minSpeed = 19 + totalBoost * 0.55;
    const cruiseSpeed = 30 + totalBoost;
    const maxNormalSpeed = 52 + totalBoost;
    const nitroMaxSpeed = 72 + totalBoost + (beastActive ? 14 : 0);

    this.nitroActive = Boolean((nitroPressed && this.nitro > 1) || beastActive);
    if (beastActive) {
      this.speed = THREE.MathUtils.lerp(this.speed, nitroMaxSpeed, 1 - Math.exp(-4.0 * dt));
    } else if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
      this.speed = THREE.MathUtils.lerp(this.speed, nitroMaxSpeed, 1 - Math.exp(-3.4 * dt));
    } else {
      this.nitro = Math.min(100, this.nitro + vStats.nitroRegen * dt);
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

    // Steering physics
    const steerMax = vStats.steerSpeed;
    const targetLatVel = steerDir * steerMax;
    this.lateralVel = THREE.MathUtils.lerp(this.lateralVel, targetLatVel, 1 - Math.exp(-16 * dt));
    this.playerX += this.lateralVel * dt;
    if (this.playerX < -ROAD_BOUND_X) {
      this.playerX = -ROAD_BOUND_X;
      this.lateralVel = 0;
    } else if (this.playerX > ROAD_BOUND_X) {
      this.playerX = ROAD_BOUND_X;
      this.lateralVel = 0;
    }

    // Vertical Jump physics
    if (this.playerY > 0 || this.verticalVel > 0) {
      this.verticalVel -= 32 * dt;
      this.playerY += this.verticalVel * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.verticalVel = 0;
        this.audio.playLand();
        this.shakeTime = 0.12;
        this.shakeIntensity = 0.09;
      }
    }
    const isAirborne = this.playerY > 0.08;

    this.bike.group.position.x = this.playerX;
    this.bike.group.position.y = this.playerY;
    this.bike.updateVisuals(
      dt,
      this.speed,
      this.lateralVel / steerMax,
      this.nitroActive,
      beastActive,
      this.verticalVel,
      isAirborne,
      this.world.isDarkAtmosphere()
    );

    // Score & Combo
    this.distance += this.speed * dt;
    const mult = this.combo * vStats.scoreMult * (this.nitroActive ? 2 : 1) * (beastActive ? 2 : 1);
    this.score += this.speed * dt * 1.4 * mult;

    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // World scroll (curves, bridges, weather)
    const { bridgeJustEntered, weatherChanged } = this.world.update(
      this.speed,
      dt,
      this.nitroActive,
      beastActive
    );
    if (bridgeJustEntered) {
      this.showAlert('🌉 CROSSING BRIDGE!', 'bridge');
    }
    if (weatherChanged) {
      this._syncWeatherUI();
      this.showAlert(this.world.getWeatherLabel(), 'bridge');
    }
    this.crashBurst.update(dt);

    // Spawners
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

    this.rampTimer -= dt;
    if (this.rampTimer <= 0) {
      this._spawnRamp();
      this.rampTimer = 5.5 + Math.random() * 3.5;
    }

    // Update Jump Ramps
    for (let i = this.ramps.length - 1; i >= 0; i--) {
      const r = this.ramps[i];
      r.mesh.position.z += this.speed * dt;

      const dz = Math.abs(r.mesh.position.z);
      const dx = Math.abs(r.mesh.position.x - this.playerX);

      if (!r.triggered && dz < 2.2 && dx < 1.35 && this.playerY < 0.7) {
        r.triggered = true;
        this.verticalVel = 13.5 + this.speed * 0.14;
        this.playerY = 0.25;
        this.jumps += 1;
        const jumpPts = 250 * this.combo;
        this.score += jumpPts;
        this.audio.playJump();
        this.showAlert(`🚀 MEGA JUMP! +${jumpPts}`, 'jump');
      }

      if (r.mesh.position.z > 18) {
        this.scene.remove(r.mesh);
        this.ramps.splice(i, 1);
      }
    }

    // Update Traffic & Collision / Flyover / Smash / Armor
    const { halfW: bikeHalfW, halfL: bikeHalfL } = this.bike.getHitbox();

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const v = this.traffic[i];

      if (v.smashed) {
        v.flyVel.y -= 34 * dt;
        v.mesh.position.addScaledVector(v.flyVel, dt);
        v.mesh.rotation.x += v.rotVel.x * dt;
        v.mesh.rotation.y += v.rotVel.y * dt;
        v.mesh.rotation.z += v.rotVel.z * dt;
        v.smashLife -= dt;
        if (v.smashLife <= 0 || v.mesh.position.y < -12) {
          this.scene.remove(v.mesh);
          this.traffic.splice(i, 1);
        }
        continue;
      }

      const relSpeed = this.speed - v.speed;
      v.mesh.position.z += relSpeed * dt;

      const dz = Math.abs(v.mesh.position.z);
      const dx = Math.abs(v.mesh.position.x - this.playerX);

      const hitW = beastActive ? v.halfW * 1.15 + bikeHalfW + 0.35 : v.halfW * 0.88 + bikeHalfW;
      const hitL = beastActive ? v.halfL * 1.05 + bikeHalfL + 0.3 : v.halfL * 0.9 + bikeHalfL;

      if (dz < hitL && dx < hitW) {
        const carClearHeight =
          v.type === 'truck' ? 2.45 : v.type === 'pickup' ? 1.45 : 1.18;
        if (this.playerY > carClearHeight) {
          if (!v.flownOver) {
            v.flownOver = true;
            const flyPts = 150 * this.combo;
            this.score += flyPts;
            this.showAlert(`✈️ FLYOVER! +${flyPts}`, 'jump');
          }
        } else if (this.invulnTimer > 0) {
          // Brief post-armor invulnerability
        } else if (beastActive) {
          this._smashVehicle(v, 300, '💥 SMASH!');
          continue;
        } else if (this.armor > 0) {
          this.armor -= 1;
          this.invulnTimer = 1.4;
          this._smashVehicle(v, 100, '🛡️ ARMOR SAVED!');
          continue;
        } else {
          this.triggerGameOver();
          return;
        }
      }

      // Near-miss bonus (only when riding on road)
      if (!v.nearMissed && this.playerY < 0.8 && v.mesh.position.z > -0.6 && v.mesh.position.z < 2.2) {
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

    // Update Police Chase
    this._updatePoliceChase(dt, now, beastActive, kmh);
    if (this.state !== STATE.PLAYING) return;

    // Update Pickups (also allow collecting airborne coins above ramps!)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.position.z += this.speed * dt;
      p.mesh.rotation.y += 3.2 * dt;

      const dz = Math.abs(p.mesh.position.z);
      const dx = Math.abs(p.mesh.position.x - this.playerX);
      const dy = Math.abs(p.mesh.position.y - (this.playerY + 0.9));

      if (dz < 1.8 && dx < 1.4 && dy < 1.8) {
        if (p.kind === 'beast') {
          this.score += 250;
          this.activateBeastMode('🔥 BEAST MODE! গাড়ি উড়িয়ে দিন!');
        } else if (p.kind === 'nitro') {
          this.nitro = Math.min(100, this.nitro + 35);
          this.score += 100;
          this.audio.playNitroPickup();
          this.showAlert('NITRO +35%', 'nitro');
        } else {
          this.coins += 1;
          this.totalCoins += 1;
          localStorage.setItem(STORAGE_COINS_KEY, String(this.totalCoins));
          this._syncGarageUI();
          this.speed = Math.min(nitroMaxSpeed, this.speed + 0.65);
          const coinPts = 50 * this.combo;
          this.score += coinPts;
          this.audio.playCoin();
          if (this.coins % 12 === 0 && !beastActive) {
            this.activateBeastMode('⚡ 12 COINS! BEAST MODE!');
          } else {
            this.showAlert(`+${coinPts} COIN • +SPEED`, 'coin');
          }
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

    // Update Audio & HUD
    const speedNorm = THREE.MathUtils.clamp((this.speed - 18) / 80, 0, 1);
    this.audio.updateEngine(speedNorm, true, this.nitroActive, isAirborne);
    this.audio.updateRain(this.world.getRainIntensity(), true);

    this.hudScore.textContent = Math.floor(this.score).toLocaleString();
    this.hudDistance.textContent = `${Math.floor(this.distance)} m`;
    this.hudCombo.textContent = `x${this.combo}`;
    this.hudCoins.textContent = String(this.coins);
    this.armorBadge.classList.toggle('hidden', this.armor <= 0);
    this.hudArmor.textContent = String(this.armor);
    this.hudSpeed.textContent = String(kmh);
    this.speedBarFill.style.width = `${Math.min(100, Math.round((kmh / 360) * 100))}%`;
    this.nitroBarFill.style.width = `${Math.round(this.nitro)}%`;
    this.nitroBarFill.classList.toggle('active', this.nitroActive);
    this.nitroPct.textContent = `${Math.round(this.nitro)}%`;
  }

  _updateCamera(dt) {
    const speedRatio = THREE.MathUtils.clamp((this.speed - 20) / 80, 0, 1);
    const beastOn = this.beastTimer > 0;
    const targetFov = 62 + speedRatio * 14 + (this.nitroActive ? 5 : 0) + (beastOn ? 4 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6 * dt));
    this.camera.updateProjectionMatrix();

    const isBigTruck = this.bike.isTruck && this.equippedId !== 'truck_pickup';
    const isPickup = this.equippedId === 'truck_pickup';
    const truckY = isBigTruck ? 1.35 : isPickup ? 0.5 : 0;
    const truckZ = isBigTruck ? 1.85 : isPickup ? 0.75 : 0;

    let camX = this.playerX * 0.68;
    let camY = 2.65 + truckY + this.playerY * 0.78 + (this.nitroActive ? 0.15 : 0);
    let camZ = 5.4 + truckZ + speedRatio * 0.6;

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      camX += (Math.random() - 0.5) * this.shakeIntensity;
      camY += (Math.random() - 0.5) * this.shakeIntensity;
    }

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, camX, 1 - Math.exp(-10 * dt));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, camY, 1 - Math.exp(-10 * dt));
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, camZ, 1 - Math.exp(-10 * dt));
    this.camera.lookAt(
      this.playerX * 0.65 + this.world.getCurveAmount() * 0.2,
      1.08 + truckY * 0.55 + this.playerY * 0.65,
      -14
    );
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.state === STATE.MENU) {
      this.world.update(24, dt, false);
      this.bike.updateVisuals(
        dt,
        24,
        Math.sin(now * 0.0012) * 0.2,
        false,
        false,
        0,
        false,
        this.world.isDarkAtmosphere()
      );
      this.bike.group.position.x = Math.sin(now * 0.0012) * 1.4;
      this.playerX = this.bike.group.position.x;
      this._updateCamera(dt);
    } else if (this.state === STATE.PLAYING) {
      this._updatePlaying(dt, now);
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
