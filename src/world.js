import * as THREE from 'three';
import { applyRoadCurve, curveUniforms } from './curve.js';

export const LANE_WIDTH = 3.4;
export const LANE_CENTERS = [-5.1, -1.7, 1.7, 5.1];
export const ROAD_WIDTH = 14.8; // 4 lanes + shoulders
export const ROAD_BOUND_X = 6.35;

/**
 * Generates a realistic weathered asphalt highway texture with tire tracks, gravel shoulders, and lane markings.
 */
function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, 512, 512);

  const innerStart = 36;
  const innerWidth = 440;
  const lanePx = innerWidth / 4;
  for (let i = 0; i < 4; i++) {
    const laneCenter = innerStart + lanePx * (i + 0.5);
    ctx.fillStyle = 'rgba(20, 22, 26, 0.28)';
    ctx.fillRect(laneCenter - 24, 0, 14, 512);
    ctx.fillRect(laneCenter + 10, 0, 14, 512);
  }

  for (let i = 0; i < 9500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 36 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = '#3f444c';
  ctx.fillRect(0, 0, 28, 512);
  ctx.fillRect(484, 0, 28, 512);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(28, 0, 7, 512);
  ctx.fillRect(477, 0, 7, 512);

  for (let i = 1; i <= 3; i++) {
    const x = innerStart + lanePx * i - 3.5;
    ctx.fillStyle = i === 2 ? '#f8fafc' : 'rgba(241, 245, 249, 0.88)';
    for (let y = 18; y < 512; y += 128) {
      ctx.fillRect(x, y, 6, 66);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 20);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates natural grass and earth terrain texture outside the highway.
 */
function createGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#3e5430';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 66 + Math.floor(Math.random() * 36);
    const r = Math.floor(g * 0.72) + Math.floor(Math.random() * 14);
    const b = Math.floor(g * 0.48);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(x, y, 3, 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(28, 36);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates shimmering river water texture for bridges.
 */
function createWaterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#0f4c75');
  grad.addColorStop(0.5, '#1b6ca8');
  grad.addColorStop(1, '#0e4970');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 10 + Math.random() * 24;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.fillRect(x, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDome() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#183d73');
  grad.addColorStop(0.38, '#3b73b5');
  grad.addColorStop(0.68, '#87a8c9');
  grad.addColorStop(0.86, '#e5a87a');
  grad.addColorStop(1.0, '#f4c78e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 42; i++) {
    const cx = Math.random() * 512;
    const cy = 95 + Math.random() * 105;
    const rx = 22 + Math.random() * 48;
    const ry = 5 + Math.random() * 10;
    const cGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cGrad.addColorStop(0, 'rgba(255, 240, 220, 0.32)');
    cGrad.addColorStop(1, 'rgba(255, 240, 220, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.SphereGeometry(320, 32, 20);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    fog: false
  });
  return new THREE.Mesh(geo, mat);
}

function createHighwaySignTexture(topText, bottomText) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(topText, 256, 55);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 26px Segoe UI, sans-serif';
  ctx.fillText(bottomText, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#525866';
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 10; y < 244; y += 18) {
    for (let x = 10; x < 116; x += 20) {
      const lit = Math.random() > 0.45;
      ctx.fillStyle = lit ? '#fde68a' : '#263142';
      ctx.fillRect(x, y, 12, 11);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class HighwayWorld {
  constructor(scene) {
    this.scene = scene;
    this.props = [];
    this.gantries = [];
    this.scrollLength = 260;
    this.buildingTexture = createBuildingTexture();
    this.waterTexture = createWaterTexture();

    this.curvePhase = 0;
    this.currentCurveX = 0;
    this.currentCurveY = 0;

    this.bridge = null;
    this.bridgeLength = 84;
    this.bridgeDistRemaining = 220; // First bridge arrives fairly soon!
    this.onBridge = false;

    this._setupAtmosphere();
    this._setupRoad();
    this._setupGuardrails();
    this._setupProps();
    this._setupBridge();
    this._setupSpeedLines();
  }

  reset() {
    this.curvePhase = 0;
    this.currentCurveX = 0;
    this.currentCurveY = 0;
    curveUniforms.uCurveX.value = 0;
    curveUniforms.uCurveY.value = 0;

    this.bridgeDistRemaining = 220;
    this.bridge.active = false;
    this.bridge.group.visible = false;
    this.bridge.group.position.z = -260;
    this.onBridge = false;
  }

  _setupAtmosphere() {
    this.scene.fog = new THREE.FogExp2('#cfa586', 0.0052);
    this.scene.add(createSkyDome());

    const sunHalo = new THREE.Mesh(
      new THREE.CircleGeometry(36, 32),
      new THREE.MeshBasicMaterial({
        color: '#ffcf96',
        fog: false,
        transparent: true,
        opacity: 0.28
      })
    );
    sunHalo.position.set(14, 28, -235);
    this.scene.add(sunHalo);

    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(18, 32),
      new THREE.MeshBasicMaterial({
        color: '#fff1c9',
        fog: false,
        transparent: true,
        opacity: 0.95
      })
    );
    sun.position.set(14, 28, -234);
    this.scene.add(sun);

    const hemi = new THREE.HemisphereLight('#c8e4ff', '#4b5a3c', 1.25);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight('#fff0d4', 1.8);
    dirLight.position.set(22, 36, -30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 5;
    dirLight.shadow.camera.far = 120;
    dirLight.shadow.camera.left = -22;
    dirLight.shadow.camera.right = 22;
    dirLight.shadow.camera.top = 35;
    dirLight.shadow.camera.bottom = -25;
    this.scene.add(dirLight);
  }

  _setupRoad() {
    this.roadTexture = createRoadTexture();
    // Subdivide along Y (becomes Z after rotation) so the highway curves smoothly
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, this.scrollLength, 4, 96);
    const roadMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({
        map: this.roadTexture,
        roughness: 0.82,
        metalness: 0.08
      })
    );
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.z = -this.scrollLength / 2 + 25;
    road.receiveShadow = true;
    this.scene.add(road);

    const curbGeo = new THREE.BoxGeometry(0.45, 0.16, this.scrollLength, 1, 1, 96);
    const curbMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.9 })
    );
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (ROAD_WIDTH / 2 + 0.22), 0.06, -this.scrollLength / 2 + 25);
      curb.receiveShadow = true;
      this.scene.add(curb);
    }

    this.groundTexture = createGroundTexture();
    const groundGeo = new THREE.PlaneGeometry(320, this.scrollLength, 16, 96);
    const groundMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({
        map: this.groundTexture,
        roughness: 0.96,
        metalness: 0.02
      })
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.08, -this.scrollLength / 2 + 25);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _setupGuardrails() {
    const railGeo = new THREE.BoxGeometry(0.22, 0.36, this.scrollLength, 1, 1, 96);
    const railMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        metalness: 0.7,
        roughness: 0.35
      })
    );

    for (const side of [-1, 1]) {
      const x = side * (ROAD_WIDTH / 2 + 0.55);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(x, 0.56, -this.scrollLength / 2 + 25);
      this.scene.add(rail);
    }
  }

  _setupBridge() {
    const group = new THREE.Group();
    const len = this.bridgeLength;

    // Shimmering river below the highway (covers grass at -0.08, stays below road at 0)
    const riverGeo = new THREE.PlaneGeometry(320, len - 8, 24, 24);
    const riverMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({
        map: this.waterTexture,
        roughness: 0.2,
        metalness: 0.45
      })
    );
    const river = new THREE.Mesh(riverGeo, riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -0.02, 0);
    group.add(river);

    // Riverbanks (concrete/rock embankments ONLY on left & right sides outside the highway!)
    const bankMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.92 })
    );
    const sideBankWidth = 150;
    const sideBankOffset = ROAD_WIDTH / 2 + 0.9 + sideBankWidth / 2;
    for (const zOff of [-(len - 8) / 2, (len - 8) / 2]) {
      for (const side of [-1, 1]) {
        const bank = new THREE.Mesh(
          new THREE.BoxGeometry(sideBankWidth, 0.25, 2.5, 12, 1, 1),
          bankMat
        );
        bank.position.set(side * sideBankOffset, -0.03, zOff);
        group.add(bank);
      }
    }

    // Bridge side concrete parapets & steel trusses
    const parapetMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.7 })
    );
    const steelRedMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.55, roughness: 0.35 })
    );
    const cableMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 })
    );
    const lightMat = applyRoadCurve(
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );

    for (const side of [-1, 1]) {
      const px = side * (ROAD_WIDTH / 2 + 0.65);

      const parapet = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 1.15, len, 1, 1, 32),
        parapetMat
      );
      parapet.position.set(px, 0.55, 0);
      group.add(parapet);

      // Bridge lights along top of parapet
      for (let lz = -len / 2 + 6; lz <= len / 2 - 6; lz += 12) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.55), lightMat);
        post.position.set(px, 1.22, lz);
        group.add(post);
      }
    }

    // Two grand suspension bridge towers (front & back)
    const towerZPositions = [-len * 0.27, len * 0.27];
    for (const tz of towerZPositions) {
      for (const side of [-1, 1]) {
        const tx = side * (ROAD_WIDTH / 2 + 0.95);
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 17.5, 1.35), steelRedMat);
        pylon.position.set(tx, 8.75, tz);
        group.add(pylon);

        // Diagonal suspension cables reaching toward center & ends
        for (const dir of [-1, 1]) {
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 22, 6), cableMat);
          cable.position.set(tx, 10.5, tz + dir * 10);
          cable.rotation.x = dir * 0.72;
          group.add(cable);
        }
      }

      // Overhead crossbeams connecting left and right bridge towers
      const topBeam = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_WIDTH + 3.0, 1.1, 1.1),
        steelRedMat
      );
      topBeam.position.set(0, 16.4, tz);
      group.add(topBeam);

      const midBeam = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_WIDTH + 2.6, 0.75, 0.85),
        steelRedMat
      );
      midBeam.position.set(0, 10.8, tz);
      group.add(midBeam);
    }

    group.visible = false;
    group.position.z = -260;
    this.scene.add(group);

    this.bridge = {
      group,
      active: false
    };
  }

  _createLampPost(side) {
    const group = new THREE.Group();
    const poleMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({
        color: '#64748b',
        metalness: 0.65,
        roughness: 0.35
      })
    );
    const bulbMat = applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#fef3c7' }));
    const refMat = applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.6, 8), poleMat);
    pole.position.y = 3.3;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.11, 0.11), poleMat);
    arm.position.set(-side * 0.95, 6.5, 0);
    group.add(arm);

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.09, 0.24), bulbMat);
    bulb.position.set(-side * 1.7, 6.42, 0);
    group.add(bulb);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), poleMat);
    post.position.set(-side * 0.3, 0.36, 0);
    group.add(post);

    const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.14), refMat);
    reflector.position.set(-side * 0.42, 0.58, 0);
    group.add(reflector);

    return group;
  }

  _createTree() {
    const group = new THREE.Group();
    const scale = 0.85 + Math.random() * 0.55;

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 2.2 * scale, 7),
      applyRoadCurve(new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 }))
    );
    trunk.position.y = 1.1 * scale;
    group.add(trunk);

    const leafColors = ['#2f5e2e', '#3a6b35', '#285227'];
    const tiers = [
      { r: 1.45, h: 2.3, y: 2.5 },
      { r: 1.15, h: 2.0, y: 3.6 },
      { r: 0.8, h: 1.6, y: 4.5 }
    ];

    tiers.forEach((t, idx) => {
      const foliage = new THREE.Mesh(
        new THREE.ConeGeometry(t.r * scale, t.h * scale, 8),
        applyRoadCurve(
          new THREE.MeshStandardMaterial({
            color: leafColors[idx % leafColors.length],
            roughness: 0.85
          })
        )
      );
      foliage.position.y = t.y * scale;
      group.add(foliage);
    });

    return group;
  }

  _createHill() {
    const r = 18 + Math.random() * 14;
    const h = 11 + Math.random() * 13;
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 7),
      applyRoadCurve(
        new THREE.MeshStandardMaterial({
          color: Math.random() > 0.5 ? '#3a5434' : '#465e3b',
          roughness: 0.95
        })
      )
    );
    hill.position.y = h / 2 - 0.5;
    hill.rotation.y = Math.random() * Math.PI;
    return hill;
  }

  _createBuilding() {
    const h = 9 + Math.random() * 20;
    const w = 5.5 + Math.random() * 5.5;
    const d = 5.5 + Math.random() * 5.5;
    const group = new THREE.Group();

    const bodyMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({
        map: this.buildingTexture,
        roughness: 0.72,
        metalness: 0.15
      })
    );
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.position.y = h / 2;
    group.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.2, 0.35, d + 0.2),
      applyRoadCurve(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 }))
    );
    roof.position.y = h + 0.15;
    group.add(roof);

    return group;
  }

  _createGantry(topText, bottomText) {
    const group = new THREE.Group();
    const metalMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({
        color: '#64748b',
        metalness: 0.75,
        roughness: 0.35
      })
    );

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), metalMat);
    leftPillar.position.set(-ROAD_WIDTH / 2 - 0.9, 3.8, 0);
    group.add(leftPillar);

    const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), metalMat);
    rightPillar.position.set(ROAD_WIDTH / 2 + 0.9, 3.8, 0);
    group.add(rightPillar);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2.4, 0.48, 0.48), metalMat);
    beam.position.set(0, 7.3, 0);
    group.add(beam);

    const signTex = createHighwaySignTexture(topText, bottomText);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 1.85, 0.2),
      applyRoadCurve(
        new THREE.MeshStandardMaterial({
          map: signTex,
          roughness: 0.45
        })
      )
    );
    sign.position.set(0, 7.2, 0.26);
    group.add(sign);

    return group;
  }

  _setupProps() {
    const spacing = 22;
    const count = Math.ceil(this.scrollLength / spacing);
    const totalSpan = count * spacing;

    for (let i = 0; i < count; i++) {
      const z = 20 - i * spacing;
      for (const side of [-1, 1]) {
        const lamp = this._createLampPost(side);
        lamp.position.set(side * (ROAD_WIDTH / 2 + 0.85), 0, z);
        this.scene.add(lamp);
        this.props.push({ mesh: lamp, spacingCount: totalSpan, hideOnBridge: true });

        const tree1 = this._createTree();
        tree1.position.set(side * (11.5 + Math.random() * 4.5), 0, z - Math.random() * 6);
        this.scene.add(tree1);
        this.props.push({ mesh: tree1, spacingCount: totalSpan, hideOnBridge: true });

        const tree2 = this._createTree();
        tree2.position.set(side * (16 + Math.random() * 6), 0, z - 11 - Math.random() * 6);
        this.scene.add(tree2);
        this.props.push({ mesh: tree2, spacingCount: totalSpan, hideOnBridge: true });

        if (i % 2 === 0) {
          const hill = this._createHill();
          hill.position.set(side * (52 + Math.random() * 25), 0, z - Math.random() * 14);
          this.scene.add(hill);
          this.props.push({ mesh: hill, spacingCount: totalSpan, hideOnBridge: true });
        } else {
          const bldg = this._createBuilding();
          bldg.position.set(side * (26 + Math.random() * 16), 0, z - Math.random() * 10);
          this.scene.add(bldg);
          this.props.push({ mesh: bldg, spacingCount: totalSpan, hideOnBridge: true });
        }
      }
    }

    const signs = [
      ['EXPRESSWAY  ↑', 'SPEED LIMIT 120 KM/H'],
      ['RIVER BRIDGE  ↗', 'CURVES AHEAD']
    ];
    for (let i = 0; i < 2; i++) {
      const gantry = this._createGantry(signs[i][0], signs[i][1]);
      gantry.position.z = -40 - i * 130;
      this.scene.add(gantry);
      this.gantries.push(gantry);
    }
  }

  _setupSpeedLines() {
    const count = 80;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = 0.6 + Math.random() * 6.5;
      positions[i * 3 + 2] = -Math.random() * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 0.14,
      transparent: true,
      opacity: 0.0
    });
    this.speedParticles = new THREE.Points(geo, mat);
    this.scene.add(this.speedParticles);
  }

  getCurveAmount() {
    return this.currentCurveX;
  }

  update(speedUnitsPerSec, dt, nitroActive, beastActive = false) {
    const dist = speedUnitsPerSec * dt;

    // Dynamic curving road wave (sweeps smoothly left, straight, right, and S-curves)
    this.curvePhase += dist * 0.0062;
    const targetCurveX =
      Math.sin(this.curvePhase) * 2.1 + Math.sin(this.curvePhase * 0.43) * 1.15;
    const targetCurveY = Math.sin(this.curvePhase * 0.65) * 0.8;

    this.currentCurveX = THREE.MathUtils.lerp(
      this.currentCurveX,
      targetCurveX,
      1 - Math.exp(-2.2 * dt)
    );
    this.currentCurveY = THREE.MathUtils.lerp(
      this.currentCurveY,
      targetCurveY,
      1 - Math.exp(-2.2 * dt)
    );
    curveUniforms.uCurveX.value = this.currentCurveX;
    curveUniforms.uCurveY.value = this.currentCurveY;

    // Scroll road, ground, and river textures smoothly
    const roadRepeatMeters = this.scrollLength / 20;
    this.roadTexture.offset.y -= dist / roadRepeatMeters;
    const groundRepeatMeters = this.scrollLength / 36;
    this.groundTexture.offset.y -= dist / groundRepeatMeters;
    this.waterTexture.offset.x += dt * 0.18;

    // Manage periodic suspension bridge spawning & scrolling
    let bridgeJustEntered = false;
    if (!this.bridge.active) {
      this.bridgeDistRemaining -= dist;
      if (this.bridgeDistRemaining <= 0) {
        this.bridge.active = true;
        this.bridge.group.visible = true;
        this.bridge.group.position.z = -245;
      }
    } else {
      this.bridge.group.position.z += dist;
      const bz = this.bridge.group.position.z;
      const nowOnBridge = bz > -this.bridgeLength * 0.5 && bz < this.bridgeLength * 0.5;
      if (nowOnBridge && !this.onBridge) {
        bridgeJustEntered = true;
      }
      this.onBridge = nowOnBridge;

      if (bz > this.bridgeLength * 0.5 + 35) {
        this.bridge.active = false;
        this.bridge.group.visible = false;
        this.onBridge = false;
        this.bridgeDistRemaining = 320 + Math.random() * 140;
      }
    }

    // Recycle roadside props & hide any inside the bridge river zone
    const bz = this.bridge.group.position.z;
    const halfBridge = this.bridgeLength * 0.5 + 3;

    for (const p of this.props) {
      p.mesh.position.z += dist;
      if (p.mesh.position.z > 24) {
        p.mesh.position.z -= p.spacingCount;
      }
      if (p.hideOnBridge && this.bridge.active) {
        const insideRiver = Math.abs(p.mesh.position.z - bz) < halfBridge;
        p.mesh.visible = !insideRiver;
      } else {
        p.mesh.visible = true;
      }
    }

    // Recycle gantries (also hide if overlapping bridge towers)
    for (const g of this.gantries) {
      g.position.z += dist;
      if (g.position.z > 24) {
        g.position.z -= 260;
      }
      if (this.bridge.active) {
        g.visible = Math.abs(g.position.z - bz) >= halfBridge;
      } else {
        g.visible = true;
      }
    }

    // Update speed wind particles
    const posAttr = this.speedParticles.geometry.attributes.position;
    const speedNorm = Math.max(0, (speedUnitsPerSec - 28) / 60);
    this.speedParticles.material.opacity =
      nitroActive || beastActive ? 0.78 : Math.min(0.45, speedNorm * 0.45);
    this.speedParticles.material.color.set(beastActive ? '#fbbf24' : '#ffffff');

    const particleSpeed = speedUnitsPerSec * (nitroActive || beastActive ? 1.95 : 1.35);
    for (let i = 0; i < posAttr.count; i++) {
      let z = posAttr.getZ(i) + particleSpeed * dt;
      if (z > 10) {
        z = -85 - Math.random() * 15;
        posAttr.setX(i, (Math.random() - 0.5) * 24);
        posAttr.setY(i, 0.5 + Math.random() * 6.5);
      }
      posAttr.setZ(i, z);
    }
    posAttr.needsUpdate = true;

    return { bridgeJustEntered };
  }
}
