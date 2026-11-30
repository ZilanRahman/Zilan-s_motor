import * as THREE from 'three';

/**
 * Builds a sleek 3D sport motorcycle + rider with animated wheels, lean, and nitro flame.
 */
export class PlayerBike {
  constructor(paintColor = '#ff2e54') {
    this.group = new THREE.Group();
    this.leanGroup = new THREE.Group();
    this.group.add(this.leanGroup);

    this.paintMaterial = new THREE.MeshStandardMaterial({
      color: paintColor,
      metalness: 0.65,
      roughness: 0.25
    });

    this.wheels = [];
    this._buildBike();
  }

  setColor(hex) {
    this.paintMaterial.color.set(hex);
  }

  _createWheel() {
    const wheel = new THREE.Group();
    const tireMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.85
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.85,
      roughness: 0.2
    });

    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.13, 12, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wheel.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), rimMat);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);

    // Spokes so spin is clearly visible
    const spokeGeo = new THREE.BoxGeometry(0.18, 0.52, 0.05);
    const spoke1 = new THREE.Mesh(spokeGeo, rimMat);
    const spoke2 = new THREE.Mesh(spokeGeo, rimMat);
    spoke2.rotation.x = Math.PI / 2;
    wheel.add(spoke1, spoke2);

    return wheel;
  }

  _buildBike() {
    const darkMetal = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.75,
      roughness: 0.35
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.9,
      roughness: 0.15
    });

    // Front & rear wheels
    const rearWheel = this._createWheel();
    rearWheel.position.set(0, 0.48, 0.95);
    this.leanGroup.add(rearWheel);
    this.wheels.push(rearWheel);

    const frontWheel = this._createWheel();
    frontWheel.position.set(0, 0.48, -1.05);
    this.leanGroup.add(frontWheel);
    this.wheels.push(frontWheel);

    // Chassis / Engine block
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 1.35), darkMetal);
    chassis.position.set(0, 0.72, 0.05);
    chassis.castShadow = true;
    this.leanGroup.add(chassis);

    // Fuel tank & main fairing
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.78), this.paintMaterial);
    tank.position.set(0, 1.02, -0.18);
    tank.castShadow = true;
    this.leanGroup.add(tank);

    // Front aerodynamic nose fairing
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.65), this.paintMaterial);
    nose.position.set(0, 1.0, -0.78);
    nose.rotation.x = 0.32;
    nose.castShadow = true;
    this.leanGroup.add(nose);

    // Tinted windshield
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.28, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        metalness: 0.9,
        roughness: 0.1,
        transparent: true,
        opacity: 0.85
      })
    );
    shield.position.set(0, 1.28, -0.72);
    shield.rotation.x = -0.55;
    this.leanGroup.add(shield);

    // Front forks
    for (const side of [-0.15, 0.15]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 8), chromeMat);
      fork.position.set(side, 0.82, -0.88);
      fork.rotation.x = 0.34;
      this.leanGroup.add(fork);
    }

    // Handlebars
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.18, -0.6);
    this.leanGroup.add(handlebar);

    // Tail section + seat
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.66), darkMetal);
    seat.position.set(0, 0.98, 0.38);
    this.leanGroup.add(seat);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.55), this.paintMaterial);
    tail.position.set(0, 1.02, 0.85);
    tail.rotation.x = -0.22;
    this.leanGroup.add(tail);

    // Exhaust pipes
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.72, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2 - 0.15;
    exhaust.position.set(0.24, 0.62, 0.82);
    this.leanGroup.add(exhaust);

    // Headlight + ground light cone
    const headlight = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.12, 0.08),
      new THREE.MeshBasicMaterial({ color: '#fef9c3' })
    );
    headlight.position.set(0, 0.98, -1.06);
    this.leanGroup.add(headlight);

    this.headSpot = new THREE.SpotLight('#fffbeb', 16, 36, Math.PI / 5, 0.5, 1.2);
    this.headSpot.position.set(0, 1.0, -1.1);
    this.headSpot.target.position.set(0, 0, -16);
    this.leanGroup.add(this.headSpot);
    this.leanGroup.add(this.headSpot.target);

    // Glowing red taillight
    const taillight = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.09, 0.08),
      new THREE.MeshBasicMaterial({ color: '#ff1e42' })
    );
    taillight.position.set(0, 1.03, 1.12);
    this.leanGroup.add(taillight);

    // Nitro exhaust flame cone
    const flameGeo = new THREE.ConeGeometry(0.14, 0.85, 10);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.9
    });
    this.nitroFlame = new THREE.Mesh(flameGeo, flameMat);
    this.nitroFlame.position.set(0.24, 0.65, 1.52);
    this.nitroFlame.visible = false;
    this.leanGroup.add(this.nitroFlame);

    // Rider (jacket, arms, helmet)
    const jacketMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.6 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.34), jacketMat);
    torso.position.set(0, 1.38, 0.22);
    torso.rotation.x = 0.52;
    torso.castShadow = true;
    this.leanGroup.add(torso);

    // Jacket stripe matching bike
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 0.36), this.paintMaterial);
    stripe.position.set(0, 1.38, 0.22);
    stripe.rotation.x = 0.52;
    this.leanGroup.add(stripe);

    // Helmet + visor
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), this.paintMaterial);
    helmet.position.set(0, 1.69, -0.02);
    helmet.castShadow = true;
    this.leanGroup.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.12, 0.16),
      new THREE.MeshStandardMaterial({ color: '#020617', metalness: 0.95, roughness: 0.05 })
    );
    visor.position.set(0, 1.67, -0.16);
    this.leanGroup.add(visor);

    // Arms reaching to handlebars
    for (const side of [-0.24, 0.24]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.6), jacketMat);
      arm.position.set(side, 1.32, -0.24);
      arm.rotation.x = 0.32;
      arm.rotation.y = side > 0 ? 0.18 : -0.18;
      this.leanGroup.add(arm);

      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.2), darkMetal);
      leg.position.set(side * 0.95, 0.86, 0.26);
      leg.rotation.x = -0.3;
      this.leanGroup.add(leg);
    }
  }

  updateVisuals(dt, speedUnitsPerSec, steerInput, nitroActive) {
    // Spin wheels proportionally to speed
    const wheelRot = -(speedUnitsPerSec / 0.42) * dt;
    for (const w of this.wheels) {
      w.rotation.x += wheelRot;
    }

    // Smooth motorcycle lean into turns
    const targetLean = -steerInput * 0.38;
    this.leanGroup.rotation.z = THREE.MathUtils.lerp(this.leanGroup.rotation.z, targetLean, 1 - Math.exp(-12 * dt));

    // Subtle wheelie pitch when Nitro is active
    const targetPitch = nitroActive ? 0.16 : 0.0;
    this.leanGroup.rotation.x = THREE.MathUtils.lerp(this.leanGroup.rotation.x, targetPitch, 1 - Math.exp(-8 * dt));

    // Flicker nitro flame
    this.nitroFlame.visible = nitroActive;
    if (nitroActive) {
      const pulse = 0.85 + Math.random() * 0.45;
      this.nitroFlame.scale.set(1, 1, pulse);
      this.nitroFlame.material.color.setHex(Math.random() > 0.35 ? 0x38bdf8 : 0xf97316);
    }
  }
}

const CAR_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#e2e8f0', '#8b5cf6', '#ec4899'];

/**
 * Creates a traffic vehicle (sedan, sports, or truck) with bounding dimensions for collision & near-miss.
 */
export function createTrafficVehicle(type) {
  const group = new THREE.Group();
  const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.55,
    roughness: 0.3
  });
  const cabinGlassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.9,
    roughness: 0.1
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });

  let halfW = 0.95;
  let halfL = 2.1;

  if (type === 'truck') {
    halfW = 1.15;
    halfL = 3.4;

    // Cargo container
    const cargoColor = Math.random() > 0.5 ? '#f8fafc' : '#cbd5e1';
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(2.25, 2.25, 4.7),
      new THREE.MeshStandardMaterial({ color: cargoColor, roughness: 0.6 })
    );
    cargo.position.set(0, 1.55, 0.75);
    cargo.castShadow = true;
    group.add(cargo);

    // Cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.75, 1.75), bodyMat);
    cab.position.set(0, 1.25, -2.35);
    cab.castShadow = true;
    group.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.1), cabinGlassMat);
    windshield.position.set(0, 1.55, -3.22);
    group.add(windshield);
  } else if (type === 'sports') {
    halfW = 0.95;
    halfL = 2.05;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.55, 4.05), bodyMat);
    lower.position.y = 0.52;
    lower.castShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 1.95), cabinGlassMat);
    cabin.position.set(0, 0.96, 0.15);
    group.add(cabin);

    // Rear spoiler
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.28), bodyMat);
    spoiler.position.set(0, 0.98, 1.85);
    group.add(spoiler);
  } else {
    // Sedan / SUV
    const isSuv = type === 'suv';
    halfW = 0.98;
    halfL = isSuv ? 2.25 : 2.1;
    const hBody = isSuv ? 0.72 : 0.6;
    const hCab = isSuv ? 0.65 : 0.52;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.92, hBody, halfL * 2), bodyMat);
    lower.position.y = 0.35 + hBody / 2;
    lower.castShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, hCab, isSuv ? 2.6 : 2.1), cabinGlassMat);
    cabin.position.set(0, 0.35 + hBody + hCab / 2 - 0.05, isSuv ? 0.25 : 0.12);
    group.add(cabin);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelZPositions = type === 'truck' ? [-2.3, 0.4, 2.2] : [-1.25, 1.25];
  for (const wz of wheelZPositions) {
    for (const wx of [-halfW + 0.08, halfW - 0.08]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.36, wz);
      group.add(w);
    }
  }

  // Bright red taillights facing the player (+Z side)
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ff2442' });
  for (const sx of [-halfW + 0.28, halfW - 0.28]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), tailMat);
    tl.position.set(sx, 0.72, halfL + 0.02);
    group.add(tl);
  }

  return {
    mesh: group,
    halfW,
    halfL,
    type
  };
}

/**
 * Collectible Coin or Nitro Cell
 */
export function createPickup(kind) {
  const group = new THREE.Group();
  if (kind === 'nitro') {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.9,
        metalness: 0.4,
        roughness: 0.2
      })
    );
    group.add(core);
  } else {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.12, 18),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#ca8a04',
        emissiveIntensity: 0.65,
        metalness: 0.85,
        roughness: 0.2
      })
    );
    coin.rotation.x = Math.PI / 2;
    group.add(coin);
  }
  group.position.y = 0.85;
  return group;
}

/**
 * Simple spark/debris burst on collision
 */
export class CrashBurst {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
  }

  spawn(pos) {
    this.clear();
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 32; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#f97316' : '#facc15'
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.position.y += 0.6;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 18,
          3 + Math.random() * 11,
          (Math.random() - 0.5) * 18
        )
      });
    }
  }

  update(dt) {
    for (const p of this.particles) {
      p.vel.y -= 24 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += 8 * dt;
      p.mesh.rotation.y += 6 * dt;
      if (p.mesh.position.y < 0.1) {
        p.mesh.position.y = 0.1;
        p.vel.y *= -0.4;
      }
    }
  }

  clear() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles = [];
  }
}
