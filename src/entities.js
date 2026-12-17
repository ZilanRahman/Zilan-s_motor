import * as THREE from 'three';
import { applyRoadCurve } from './curve.js';

/**
 * Helper to create a centered extruded 3D fairing part whose local +X maps to world -Z (forward)
 * once rotated by rotation.y = Math.PI / 2.
 */
function createExtrudedPart(shape, depth, bevelSize, material) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 14
  });
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.y = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds realistic 3D sport superbikes and drivable sports/police/hyper cars.
 */
export class PlayerBike {
  constructor(paintColor = '#ff2e54') {
    this.group = new THREE.Group();
    this.leanGroup = new THREE.Group();
    this.modelRoot = new THREE.Group();
    this.leanGroup.add(this.modelRoot);
    this.group.add(this.leanGroup);

    this.paintMaterial = new THREE.MeshPhysicalMaterial({
      color: paintColor,
      metalness: 0.45,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12
    });

    this.rimStripeMaterial = new THREE.MeshBasicMaterial({ color: paintColor });

    this.vehicleId = 'bike_viper';
    this.isCar = false;
    this.isTruck = false;
    this.wheels = [];
    this.nitroFlames = [];
    this.playerPoliceRed = null;
    this.playerPoliceBlue = null;

    this._buildBeastAura();
    this.setVehicle('bike_viper');
  }

  getHitbox() {
    if (this.vehicleId === 'truck_pickup') {
      return { halfW: 0.94, halfL: 2.1 };
    }
    if (this.isTruck) {
      return { halfW: 1.04, halfL: 2.85 };
    }
    if (this.isCar) {
      return { halfW: 0.84, halfL: 1.9 };
    }
    return { halfW: 0.34, halfL: 1.05 };
  }

  setVehicle(vehicleId) {
    this.vehicleId = vehicleId;
    this.isCar = vehicleId.startsWith('car_');
    this.isTruck = vehicleId.startsWith('truck_');

    // Clear previous modelRoot children
    while (this.modelRoot.children.length > 0) {
      this.modelRoot.remove(this.modelRoot.children[0]);
    }
    this.wheels = [];
    this.nitroFlames = [];
    this.playerPoliceRed = null;
    this.playerPoliceBlue = null;

    if (this.isTruck) {
      this._buildTruck(vehicleId);
      const isPickup = vehicleId === 'truck_pickup';
      this.beastShell.scale.set(1.45, 1.35, isPickup ? 2.1 : 2.75);
      this.beastRing.scale.set(1.55, 1.55, 1.0);
    } else if (this.isCar) {
      this._buildCar(vehicleId);
      this.beastShell.scale.set(1.2, 0.95, 1.9);
      this.beastRing.scale.set(1.35, 1.35, 1.0);
    } else {
      this._buildBike(vehicleId);
      this.beastShell.scale.set(0.78, 0.92, 1.25);
      this.beastRing.scale.set(1.0, 1.0, 1.0);
    }
  }

  setColor(hex) {
    this.paintMaterial.color.set(hex);
    this.rimStripeMaterial.color.set(hex);
  }

  _createWheel(isRear = false) {
    const wheel = new THREE.Group();
    const tireMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.88,
      metalness: 0.05
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.85,
      roughness: 0.25
    });
    const rotorMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.92,
      roughness: 0.22
    });
    const caliperMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      metalness: 0.8,
      roughness: 0.25
    });

    const tireRadius = isRear ? 0.34 : 0.35;
    const tubeRadius = isRear ? 0.145 : 0.115;

    // Sport tire
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(tireRadius, tubeRadius, 16, 28),
      tireMat
    );
    tire.rotation.y = Math.PI / 2;
    if (isRear) tire.scale.set(1, 1, 1.32); // Wider rear racing slick
    tire.castShadow = true;
    wheel.add(tire);

    // Painted rim stripe on both sides
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(tireRadius - 0.075, 0.012, 8, 28),
        this.rimStripeMaterial
      );
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = side * (isRear ? 0.11 : 0.08);
      wheel.add(stripe);
    }

    // Center hub
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, isRear ? 0.26 : 0.2, 14),
      alloyMat
    );
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);

    // 6 Y-style alloy spokes
    const spokeGeo = new THREE.BoxGeometry(0.055, tireRadius * 1.65, 0.035);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(spokeGeo, alloyMat);
      spoke.rotation.x = (i * Math.PI) / 3;
      wheel.add(spoke);
    }

    // Brake disc rotor + caliper
    const rotorSide = isRear ? 0.13 : -0.1;
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 20), rotorMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = rotorSide;
    wheel.add(rotor);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.07), caliperMat);
    caliper.position.set(rotorSide, 0.14, 0.11);
    wheel.add(caliper);

    return wheel;
  }

  _buildBike(variant = 'bike_viper') {
    const isDucati = variant === 'bike_ducati';
    const isNinja = variant === 'bike_ninja';

    const frameDark = new THREE.MeshStandardMaterial({
      color: isDucati ? '#eab308' : '#1e293b',
      metalness: 0.78,
      roughness: 0.3
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      metalness: 0.35,
      roughness: 0.55
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: isDucati ? '#facc15' : '#cbd5e1',
      metalness: 0.9,
      roughness: 0.18
    });
    const goldForkMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      metalness: 0.88,
      roughness: 0.2
    });

    const rearWheel = this._createWheel(true);
    rearWheel.position.set(0, 0.48, 0.96);
    this.modelRoot.add(rearWheel);
    this.wheels.push(rearWheel);

    const frontWheel = this._createWheel(false);
    frontWheel.position.set(0, 0.46, -1.08);
    this.modelRoot.add(frontWheel);
    this.wheels.push(frontWheel);

    for (const side of [-0.17, 0.17]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.85), alloyMat);
      arm.position.set(side, 0.52, 0.56);
      arm.rotation.x = -0.1;
      this.modelRoot.add(arm);
    }

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.62), carbonMat);
    engine.position.set(0, 0.65, -0.08);
    engine.castShadow = true;
    this.modelRoot.add(engine);

    const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.08), frameDark);
    radiator.position.set(0, 0.7, -0.58);
    radiator.rotation.x = 0.28;
    this.modelRoot.add(radiator);

    const tankShape = new THREE.Shape();
    tankShape.moveTo(-0.35, 0.86);
    tankShape.quadraticCurveTo(-0.1, 1.15, 0.25, 1.16);
    tankShape.quadraticCurveTo(0.55, 1.12, 0.72, 0.96);
    tankShape.lineTo(0.6, 0.8);
    tankShape.lineTo(-0.35, 0.82);
    tankShape.closePath();

    const tank = createExtrudedPart(tankShape, 0.34, 0.055, this.paintMaterial);
    this.modelRoot.add(tank);

    for (const side of [-0.21, 0.21]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.34), carbonMat);
      pad.position.set(side, 0.96, -0.1);
      pad.rotation.x = -0.18;
      this.modelRoot.add(pad);
    }

    const bellyShape = new THREE.Shape();
    bellyShape.moveTo(-0.32, 0.42);
    bellyShape.lineTo(0.45, 0.44);
    bellyShape.quadraticCurveTo(0.84, 0.68, 0.92, 0.98);
    bellyShape.lineTo(0.55, 0.96);
    bellyShape.quadraticCurveTo(0.15, 0.84, -0.24, 0.68);
    bellyShape.closePath();

    const sideFairing = createExtrudedPart(bellyShape, 0.38, 0.04, this.paintMaterial);
    this.modelRoot.add(sideFairing);

    // Extra MotoGP aero winglets on Ninja / Ducati variants
    if (isNinja || isDucati) {
      for (const side of [-1, 1]) {
        const winglet = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.03, 0.14),
          isDucati ? this.paintMaterial : carbonMat
        );
        winglet.position.set(side * 0.28, 0.88, -0.82);
        winglet.rotation.z = side * -0.18;
        this.modelRoot.add(winglet);
      }
    }

    const lowerPan = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.82), carbonMat);
    lowerPan.position.set(0, 0.44, -0.14);
    this.modelRoot.add(lowerPan);

    const tailShape = new THREE.Shape();
    tailShape.moveTo(-0.35, 0.88);
    tailShape.lineTo(-0.62, 0.96);
    tailShape.quadraticCurveTo(-0.98, 1.12, -1.16, 1.16);
    tailShape.lineTo(-1.05, 1.02);
    tailShape.quadraticCurveTo(-0.72, 0.88, -0.35, 0.82);
    tailShape.closePath();

    const tailCowl = createExtrudedPart(tailShape, 0.26, 0.04, this.paintMaterial);
    this.modelRoot.add(tailCowl);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.52), carbonMat);
    seat.position.set(0, 0.93, 0.42);
    seat.rotation.x = -0.12;
    this.modelRoot.add(seat);

    const noseShape = new THREE.Shape();
    noseShape.moveTo(0.62, 0.84);
    noseShape.quadraticCurveTo(0.95, 0.86, 1.12, 0.96);
    noseShape.quadraticCurveTo(0.96, 1.14, 0.66, 1.18);
    noseShape.closePath();

    const noseCowl = createExtrudedPart(noseShape, 0.34, 0.04, this.paintMaterial);
    this.modelRoot.add(noseCowl);

    const windscreen = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI, 0, Math.PI * 0.55),
      new THREE.MeshPhysicalMaterial({
        color: '#020617',
        metalness: 0.2,
        roughness: 0.05,
        transmission: 0.35,
        transparent: true,
        opacity: 0.82
      })
    );
    windscreen.scale.set(0.95, 0.9, 1.65);
    windscreen.position.set(0, 1.12, -0.78);
    windscreen.rotation.x = -0.75;
    this.modelRoot.add(windscreen);

    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.39, 0.22, 16, 1, true, -0.7, 1.5),
      this.paintMaterial
    );
    frontFender.rotation.z = Math.PI / 2;
    frontFender.position.set(0, 0.48, -1.08);
    this.modelRoot.add(frontFender);

    for (const side of [-0.14, 0.14]) {
      const upperFork = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.52, 10),
        goldForkMat
      );
      upperFork.position.set(side, 0.94, -0.86);
      upperFork.rotation.x = 0.38;
      this.modelRoot.add(upperFork);

      const lowerFork = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.44, 10),
        alloyMat
      );
      lowerFork.position.set(side, 0.62, -1.0);
      lowerFork.rotation.x = 0.38;
      this.modelRoot.add(lowerFork);

      const clipOn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), carbonMat);
      clipOn.rotation.z = Math.PI / 2 + (side > 0 ? -0.2 : 0.2);
      clipOn.rotation.y = side > 0 ? -0.24 : 0.24;
      clipOn.position.set(side * 1.75, 1.1, -0.62);
      this.modelRoot.add(clipOn);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), carbonMat);
      mirror.position.set(side * 2.1, 1.18, -0.82);
      mirror.rotation.z = side > 0 ? -0.15 : 0.15;
      this.modelRoot.add(mirror);
    }

    const tftScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.09, 0.02),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    tftScreen.position.set(0, 1.15, -0.68);
    tftScreen.rotation.x = -0.65;
    this.modelRoot.add(tftScreen);

    // Single or twin exhaust pipes
    const exhaustSides = isNinja || isDucati ? [-0.23, 0.23] : [0.23];
    for (const ex of exhaustSides) {
      const midPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.55, 10), alloyMat);
      midPipe.rotation.x = Math.PI / 2 - 0.35;
      midPipe.position.set(ex * 0.9, 0.55, 0.52);
      this.modelRoot.add(midPipe);

      const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.48, 12), alloyMat);
      muffler.rotation.x = Math.PI / 2 - 0.38;
      muffler.position.set(ex, 0.72, 0.88);
      this.modelRoot.add(muffler);

      const carbonTip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.068, 0.09, 12),
        carbonMat
      );
      carbonTip.rotation.x = Math.PI / 2 - 0.38;
      carbonTip.position.set(ex, 0.82, 1.1);
      this.modelRoot.add(carbonTip);

      const flameGeo = new THREE.ConeGeometry(0.12, 0.85, 10);
      flameGeo.rotateX(Math.PI / 2);
      const flame = new THREE.Mesh(
        flameGeo,
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 })
      );
      flame.position.set(ex, 0.92, 1.48);
      flame.rotation.x = -0.35;
      flame.visible = false;
      this.modelRoot.add(flame);
      this.nitroFlames.push(flame);
    }

    for (const side of [-0.1, 0.1]) {
      const drl = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.045, 0.06),
        new THREE.MeshBasicMaterial({ color: '#f8fafc' })
      );
      drl.position.set(side, 0.98, -1.11);
      drl.rotation.z = side > 0 ? 0.25 : -0.25;
      this.modelRoot.add(drl);

      const tailLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.042, 0.06),
        new THREE.MeshBasicMaterial({ color: '#ff1e42' })
      );
      tailLed.position.set(side * 0.9, 1.12, 1.15);
      tailLed.rotation.z = side > 0 ? 0.22 : -0.22;
      this.modelRoot.add(tailLed);
    }

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.02), frameDark);
    plate.position.set(0, 0.92, 1.18);
    plate.rotation.x = 0.5;
    this.modelRoot.add(plate);

    this.headSpot = new THREE.SpotLight('#fffbeb', 16, 36, Math.PI / 5, 0.5, 1.2);
    this.headSpot.position.set(0, 0.98, -1.12);
    this.headSpot.target.position.set(0, 0, -16);
    this.modelRoot.add(this.headSpot);
    this.modelRoot.add(this.headSpot.target);

    // Aerodynamic MotoGP Rider
    const suitMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.45,
      metalness: 0.15
    });
    const leatherAccent = this.paintMaterial;

    const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.12, 8, 12), suitMat);
    pelvis.rotation.z = Math.PI / 2;
    pelvis.position.set(0, 1.04, 0.44);
    pelvis.castShadow = true;
    this.modelRoot.add(pelvis);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 8, 14), suitMat);
    torso.position.set(0, 1.26, 0.16);
    torso.rotation.x = 0.92;
    torso.scale.set(1.12, 1.0, 0.88);
    torso.castShadow = true;
    this.modelRoot.add(torso);

    const speedHump = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.095, 0.22, 8, 12),
      leatherAccent
    );
    speedHump.position.set(0, 1.38, 0.22);
    speedHump.rotation.x = 1.08;
    speedHump.scale.set(0.9, 1.0, 0.72);
    this.modelRoot.add(speedHump);

    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), leatherAccent);
      shoulder.position.set(side * 0.2, 1.36, -0.04);
      this.modelRoot.add(shoulder);

      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.22, 6, 10), suitMat);
      upperArm.position.set(side * 0.23, 1.24, -0.2);
      upperArm.rotation.x = 0.65;
      upperArm.rotation.z = side * 0.12;
      this.modelRoot.add(upperArm);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.22, 6, 10), leatherAccent);
      forearm.position.set(side * 0.25, 1.14, -0.44);
      forearm.rotation.x = 1.25;
      this.modelRoot.add(forearm);

      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), carbonMat);
      glove.position.set(side * 0.26, 1.1, -0.6);
      this.modelRoot.add(glove);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.28, 6, 10), suitMat);
      thigh.position.set(side * 0.2, 0.92, 0.28);
      thigh.rotation.x = -0.95;
      thigh.rotation.z = side * -0.14;
      this.modelRoot.add(thigh);

      const kneeSlider = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), leatherAccent);
      kneeSlider.position.set(side * 0.25, 0.82, 0.08);
      this.modelRoot.add(kneeSlider);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.26, 6, 10), suitMat);
      shin.position.set(side * 0.23, 0.65, 0.2);
      shin.rotation.x = 0.45;
      this.modelRoot.add(shin);

      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 6, 8), carbonMat);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(side * 0.23, 0.48, 0.24);
      this.modelRoot.add(boot);
    }

    const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 16), leatherAccent);
    helmetShell.scale.set(0.94, 0.98, 1.16);
    helmetShell.position.set(0, 1.54, -0.18);
    helmetShell.castShadow = true;
    this.modelRoot.add(helmetShell);

    const helmetSpoiler = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.14), carbonMat);
    helmetSpoiler.position.set(0, 1.63, -0.02);
    helmetSpoiler.rotation.x = 0.35;
    this.modelRoot.add(helmetSpoiler);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.188,
        16,
        12,
        -Math.PI * 0.36,
        Math.PI * 0.72,
        Math.PI * 0.3,
        Math.PI * 0.36
      ),
      new THREE.MeshPhysicalMaterial({
        color: '#020617',
        metalness: 0.9,
        roughness: 0.05,
        clearcoat: 1.0
      })
    );
    visor.scale.set(0.96, 0.98, 1.17);
    visor.position.set(0, 1.54, -0.19);
    visor.rotation.y = Math.PI;
    this.modelRoot.add(visor);
  }

  _buildCar(variant = 'car_coupe') {
    const isPolice = variant === 'car_police';
    const isHyper = variant === 'car_hyper';

    const carbonMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      metalness: 0.45,
      roughness: 0.45
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#020617',
      metalness: 0.2,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: isHyper ? '#facc15' : '#e2e8f0',
      metalness: 0.9,
      roughness: 0.18
    });

    // 4 Sports Car Wheels
    for (const wz of [-1.25, 1.25]) {
      for (const side of [-0.88, 0.88]) {
        const w = this._createWheel(true);
        w.scale.set(0.88, 1.0, 1.0);
        w.position.set(side, 0.36, wz);
        this.modelRoot.add(w);
        this.wheels.push(w);
      }
    }

    if (isPolice) {
      const blackMat = new THREE.MeshPhysicalMaterial({
        color: '#0f172a',
        metalness: 0.5,
        roughness: 0.2,
        clearcoat: 1.0
      });
      const whiteMat = new THREE.MeshPhysicalMaterial({
        color: '#f8fafc',
        metalness: 0.3,
        roughness: 0.2,
        clearcoat: 1.0
      });

      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 1.45), blackMat);
      hood.position.set(0, 0.56, -1.25);
      hood.castShadow = true;
      this.modelRoot.add(hood);

      const doors = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.54, 1.35), whiteMat);
      doors.position.set(0, 0.57, 0.12);
      doors.castShadow = true;
      this.modelRoot.add(doors);

      const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 1.22), blackMat);
      trunk.position.set(0, 0.56, 1.35);
      trunk.castShadow = true;
      this.modelRoot.add(trunk);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 1.85), glassMat);
      cabin.position.set(0, 1.04, 0.15);
      this.modelRoot.add(cabin);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 1.15), whiteMat);
      roof.position.set(0, 1.29, 0.15);
      this.modelRoot.add(roof);

      // Strobing Lightbar
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.08, 0.24), carbonMat);
      bar.position.set(0, 1.36, 0.15);
      this.modelRoot.add(bar);

      this.playerPoliceRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.14, 0.26),
        new THREE.MeshBasicMaterial({ color: '#ff1e42' })
      );
      this.playerPoliceRed.position.set(-0.3, 1.4, 0.15);
      this.modelRoot.add(this.playerPoliceRed);

      this.playerPoliceBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.14, 0.26),
        new THREE.MeshBasicMaterial({ color: '#3b82f6' })
      );
      this.playerPoliceBlue.position.set(0.3, 1.4, 0.15);
      this.modelRoot.add(this.playerPoliceBlue);
    } else {
      // Sculpted Sports Coupe or Cyber Hyper-GT
      const bodyShape = new THREE.Shape();
      if (isHyper) {
        bodyShape.moveTo(-1.95, 0.34);
        bodyShape.lineTo(1.88, 0.28);
        bodyShape.quadraticCurveTo(2.05, 0.56, 1.45, 0.72);
        bodyShape.quadraticCurveTo(0.45, 1.14, -0.55, 1.12);
        bodyShape.quadraticCurveTo(-1.45, 0.92, -1.95, 0.76);
        bodyShape.closePath();
      } else {
        bodyShape.moveTo(-1.85, 0.36);
        bodyShape.lineTo(1.82, 0.34);
        bodyShape.quadraticCurveTo(1.98, 0.68, 1.2, 0.82);
        bodyShape.quadraticCurveTo(0.35, 1.24, -0.55, 1.2);
        bodyShape.quadraticCurveTo(-1.42, 0.95, -1.88, 0.8);
        bodyShape.closePath();
      }

      const mainBody = createExtrudedPart(bodyShape, 1.66, 0.06, this.paintMaterial);
      this.modelRoot.add(mainBody);

      // Tinted cabin canopy
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, isHyper ? 0.36 : 0.42, isHyper ? 1.75 : 1.85),
        glassMat
      );
      cabin.position.set(0, isHyper ? 0.92 : 0.98, 0.12);
      this.modelRoot.add(cabin);

      // Carbon Rear GT Wing Spoiler
      for (const side of [-0.55, 0.55]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.16), carbonMat);
        strut.position.set(side, 0.9, 1.72);
        this.modelRoot.add(strut);
      }
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(1.76, 0.06, 0.28),
        isHyper ? this.paintMaterial : carbonMat
      );
      wing.position.set(0, 1.04, 1.76);
      this.modelRoot.add(wing);

      // Cyber Hyper-GT Neon Underglow
      if (isHyper) {
        const underglow = new THREE.Mesh(
          new THREE.BoxGeometry(1.55, 0.04, 3.4),
          new THREE.MeshBasicMaterial({ color: '#22d3ee' })
        );
        underglow.position.set(0, 0.24, 0);
        this.modelRoot.add(underglow);
      }
    }

    // Rear diffuser + Twin Exhausts + Nitro Flames
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.14), carbonMat);
    diffuser.position.set(0, 0.36, 1.92);
    this.modelRoot.add(diffuser);

    for (const ex of [-0.48, 0.48]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.22, 10), alloyMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, 0.36, 1.98);
      this.modelRoot.add(pipe);

      const flameGeo = new THREE.ConeGeometry(0.13, 0.95, 10);
      flameGeo.rotateX(Math.PI / 2);
      const flame = new THREE.Mesh(
        flameGeo,
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 })
      );
      flame.position.set(ex, 0.36, 2.45);
      flame.visible = false;
      this.modelRoot.add(flame);
      this.nitroFlames.push(flame);
    }

    // Taillights & Headlights
    for (const side of [-0.62, 0.62]) {
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.11, 0.06),
        new THREE.MeshBasicMaterial({ color: '#ff1e42' })
      );
      tl.position.set(side, 0.66, 1.94);
      this.modelRoot.add(tl);

      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.11, 0.06),
        new THREE.MeshBasicMaterial({ color: '#fef9c3' })
      );
      hl.position.set(side, 0.56, -1.94);
      this.modelRoot.add(hl);
    }

    this.headSpot = new THREE.SpotLight('#fffbeb', 18, 40, Math.PI / 4.5, 0.5, 1.15);
    this.headSpot.position.set(0, 0.65, -1.96);
    this.headSpot.target.position.set(0, 0, -18);
    this.modelRoot.add(this.headSpot);
    this.modelRoot.add(this.headSpot.target);
  }

  _buildTruck(variant = 'truck_pickup') {
    const isPickup = variant === 'truck_pickup';
    const isTitan = variant === 'truck_titan';

    const carbonMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      metalness: 0.55,
      roughness: 0.4
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: isTitan ? '#475569' : '#cbd5e1',
      metalness: 0.85,
      roughness: 0.25
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#020617',
      metalness: 0.2,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88
    });

    if (isPickup) {
      // Lifted 4x4 Monster Pickup Truck
      for (const wz of [-1.4, 1.4]) {
        for (const side of [-0.96, 0.96]) {
          const w = this._createWheel(true);
          w.scale.set(1.1, 1.22, 1.22);
          w.position.set(side, 0.52, wz);
          this.modelRoot.add(w);
          this.wheels.push(w);
        }
      }

      // Chassis frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.24, 4.15), carbonMat);
      frame.position.set(0, 0.58, 0);
      this.modelRoot.add(frame);

      // Hood & Cab
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.65, 1.45), this.paintMaterial);
      hood.position.set(0, 1.02, -1.35);
      hood.castShadow = true;
      this.modelRoot.add(hood);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.82, 1.4), this.paintMaterial);
      cab.position.set(0, 1.48, -0.3);
      cab.castShadow = true;
      this.modelRoot.add(cab);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.52, 0.1), glassMat);
      windshield.position.set(0, 1.54, -1.0);
      windshield.rotation.x = -0.2;
      this.modelRoot.add(windshield);

      // Open pickup cargo bed
      const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.22, 1.75), carbonMat);
      bedFloor.position.set(0, 0.86, 1.25);
      this.modelRoot.add(bedFloor);

      for (const side of [-0.88, 0.88]) {
        const bedWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 1.78), this.paintMaterial);
        bedWall.position.set(side, 1.14, 1.25);
        this.modelRoot.add(bedWall);
      }
      const tailgate = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.52, 0.14), this.paintMaterial);
      tailgate.position.set(0, 1.14, 2.08);
      this.modelRoot.add(tailgate);

      // Chrome roll bar + 4 roof floodlights
      const rollBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 0.14), steelMat);
      rollBar.position.set(0, 1.72, 0.52);
      this.modelRoot.add(rollBar);

      for (const lx of [-0.55, -0.18, 0.18, 0.55]) {
        const spot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 0.12, 10),
          new THREE.MeshBasicMaterial({ color: '#fef9c3' })
        );
        spot.rotation.x = Math.PI / 2;
        spot.position.set(lx, 2.08, 0.52);
        this.modelRoot.add(spot);
      }

      // Steel bull-bar bumper
      const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.34, 0.22), steelMat);
      bullBar.position.set(0, 0.82, -2.14);
      this.modelRoot.add(bullBar);

      // Twin rear exhausts + nitro flames
      for (const ex of [-0.56, 0.56]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.28, 10), steelMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.56, 2.15);
        this.modelRoot.add(pipe);

        const flameGeo = new THREE.ConeGeometry(0.14, 1.0, 10);
        flameGeo.rotateX(Math.PI / 2);
        const flame = new THREE.Mesh(
          flameGeo,
          new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 })
        );
        flame.position.set(ex, 0.56, 2.68);
        flame.visible = false;
        this.modelRoot.add(flame);
        this.nitroFlames.push(flame);
      }

      for (const sx of [-0.72, 0.72]) {
        const tl = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.16, 0.08),
          new THREE.MeshBasicMaterial({ color: '#ff1e42' })
        );
        tl.position.set(sx, 1.15, 2.16);
        this.modelRoot.add(tl);

        const hl = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.15, 0.08),
          new THREE.MeshBasicMaterial({ color: '#fef9c3' })
        );
        hl.position.set(sx, 0.98, -2.09);
        this.modelRoot.add(hl);
      }

      this.headSpot = new THREE.SpotLight('#fffbeb', 20, 44, Math.PI / 4, 0.5, 1.1);
      this.headSpot.position.set(0, 1.2, -2.15);
      this.headSpot.target.position.set(0, 0, -20);
      this.modelRoot.add(this.headSpot);
      this.modelRoot.add(this.headSpot.target);
      return;
    }

    // 6-Wheel Heavy Semi-Hauler or Titan Armored Rig
    for (const wz of [-2.05, 0.55, 2.05]) {
      for (const side of [-1.04, 1.04]) {
        const w = this._createWheel(true);
        w.scale.set(1.05, 1.25, 1.25);
        w.position.set(side, 0.52, wz);
        this.modelRoot.add(w);
        this.wheels.push(w);
      }
    }

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 5.7), carbonMat);
    chassis.position.set(0, 0.58, 0);
    this.modelRoot.add(chassis);

    // Tractor Cab
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.95, 1.2), this.paintMaterial);
    hood.position.set(0, 1.18, -2.25);
    hood.castShadow = true;
    this.modelRoot.add(hood);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.75, 1.55), this.paintMaterial);
    cab.position.set(0, 1.62, -1.2);
    cab.castShadow = true;
    this.modelRoot.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.62, 0.1), glassMat);
    windshield.position.set(0, 1.98, -1.97);
    this.modelRoot.add(windshield);

    // Armored Cargo Container / Trailer
    const cargoMat = isTitan
      ? new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.35 })
      : new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.25, roughness: 0.5 });

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.16, 1.98, 3.35), cargoMat);
    cargo.position.set(0, 1.72, 1.18);
    cargo.castShadow = true;
    this.modelRoot.add(cargo);

    // Painted racing stripe along trailer sides
    for (const side of [-1.09, 1.09]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 3.2), this.paintMaterial);
      stripe.position.set(side, 1.72, 1.18);
      this.modelRoot.add(stripe);
    }

    // Steel Ramming Wedge / Bull-bar on front
    const ramBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 0.32), steelMat);
    ramBar.position.set(0, 0.85, -2.92);
    this.modelRoot.add(ramBar);

    if (isTitan) {
      // Heavy sloped armored plow + glowing amber clearance lights
      const plow = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.62, 0.28), carbonMat);
      plow.position.set(0, 0.72, -3.02);
      plow.rotation.x = 0.32;
      this.modelRoot.add(plow);

      for (const lx of [-0.7, -0.35, 0, 0.35, 0.7]) {
        const marker = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.1, 0.1),
          new THREE.MeshBasicMaterial({ color: '#f59e0b' })
        );
        marker.position.set(lx, 2.54, -1.96);
        this.modelRoot.add(marker);
      }
    }

    // Twin Vertical Chrome Exhaust Stacks behind cab
    for (const ex of [-0.98, 0.98]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.9, 10), steelMat);
      stack.position.set(ex, 1.9, -0.45);
      this.modelRoot.add(stack);

      const flameGeo = new THREE.ConeGeometry(0.16, 1.15, 10);
      flameGeo.rotateX(Math.PI / 2);
      const flame = new THREE.Mesh(
        flameGeo,
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 })
      );
      flame.position.set(ex, 2.88, 0.1);
      flame.rotation.x = -0.55;
      flame.visible = false;
      this.modelRoot.add(flame);
      this.nitroFlames.push(flame);
    }

    for (const sx of [-0.78, 0.78]) {
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.2, 0.08),
        new THREE.MeshBasicMaterial({ color: '#ff1e42' })
      );
      tl.position.set(sx, 0.85, 2.88);
      this.modelRoot.add(tl);

      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.18, 0.08),
        new THREE.MeshBasicMaterial({ color: '#fef9c3' })
      );
      hl.position.set(sx, 0.95, -2.88);
      this.modelRoot.add(hl);
    }

    this.headSpot = new THREE.SpotLight('#fffbeb', 22, 46, Math.PI / 4, 0.5, 1.1);
    this.headSpot.position.set(0, 1.25, -2.92);
    this.headSpot.target.position.set(0, 0, -22);
    this.modelRoot.add(this.headSpot);
    this.modelRoot.add(this.headSpot.target);
  }

  _buildBeastAura() {
    this.beastAura = new THREE.Group();

    const shieldShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 16, 12),
      new THREE.MeshBasicMaterial({
        color: '#f97316',
        wireframe: true,
        transparent: true,
        opacity: 0.45
      })
    );
    shieldShell.scale.set(0.78, 0.92, 1.25);
    shieldShell.position.set(0, 1.0, 0);
    this.beastAura.add(shieldShell);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.07, 8, 28),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.85
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.45, 0);
    this.beastAura.add(ring);

    this.beastAuraLight = new THREE.PointLight('#f97316', 4, 12);
    this.beastAuraLight.position.set(0, 1.2, 0);
    this.beastAura.add(this.beastAuraLight);

    this.beastShell = shieldShell;
    this.beastRing = ring;
    this.beastAura.visible = false;
    this.leanGroup.add(this.beastAura);
  }

  updateVisuals(
    dt,
    speedUnitsPerSec,
    steerInput,
    nitroActive,
    beastActive = false,
    verticalVel = 0,
    isAirborne = false,
    isDark = false
  ) {
    const wheelRot = -(speedUnitsPerSec / 0.42) * dt;
    for (const w of this.wheels) {
      w.rotation.x += wheelRot;
    }

    const isFourPlus = this.isCar || this.isTruck;
    const targetLean = isFourPlus
      ? -steerInput * 0.06
      : -steerInput * (isAirborne ? 0.24 : 0.42);
    this.leanGroup.rotation.z = THREE.MathUtils.lerp(
      this.leanGroup.rotation.z,
      targetLean,
      1 - Math.exp(-12 * dt)
    );

    const targetYaw = isFourPlus ? -steerInput * 0.12 : 0;
    this.leanGroup.rotation.y = THREE.MathUtils.lerp(
      this.leanGroup.rotation.y,
      targetYaw,
      1 - Math.exp(-12 * dt)
    );

    const targetPitch = isAirborne
      ? THREE.MathUtils.clamp(verticalVel * 0.032, -0.32, 0.44)
      : !isFourPlus && (nitroActive || beastActive)
        ? 0.14
        : 0.0;
    this.leanGroup.rotation.x = THREE.MathUtils.lerp(
      this.leanGroup.rotation.x,
      targetPitch,
      1 - Math.exp(-9 * dt)
    );

    // Stronger headlight beam in Night / Rain weather
    if (this.headSpot) {
      this.headSpot.intensity = THREE.MathUtils.lerp(
        this.headSpot.intensity,
        isDark ? 34 : 14,
        1 - Math.exp(-4 * dt)
      );
    }

    // Strobe player police cruiser lights
    if (this.playerPoliceRed && this.playerPoliceBlue) {
      const toggle = Math.floor(performance.now() / 110) % 2 === 0;
      this.playerPoliceRed.material.color.setHex(toggle ? 0xff1e42 : 0x450a0a);
      this.playerPoliceBlue.material.color.setHex(toggle ? 0x1e3a8a : 0x3b82f6);
    }

    const targetScale = beastActive ? 1.14 : 1.0;
    const s = THREE.MathUtils.lerp(this.group.scale.x, targetScale, 1 - Math.exp(-8 * dt));
    this.group.scale.setScalar(s);

    this.beastAura.visible = beastActive;
    if (beastActive) {
      this.beastShell.rotation.y += 4.5 * dt;
      this.beastShell.rotation.z += 2.2 * dt;
      this.beastRing.rotation.z -= 6.5 * dt;
      const pulse = 0.94 + Math.sin(performance.now() * 0.018) * 0.08;
      this.beastAura.scale.setScalar(pulse);
    }

    const showFlame = nitroActive || beastActive;
    for (const flame of this.nitroFlames) {
      flame.visible = showFlame;
      if (showFlame) {
        const pulse = (beastActive ? 1.35 : 0.85) + Math.random() * 0.55;
        flame.scale.set(beastActive ? 1.35 : 1, beastActive ? 1.35 : 1, pulse);
        flame.material.color.setHex(
          beastActive
            ? Math.random() > 0.4 ? 0xfacc15 : 0xef4444
            : Math.random() > 0.35 ? 0x38bdf8 : 0xf97316
        );
      }
    }
  }
}

const CAR_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#e2e8f0', '#8b5cf6', '#ec4899'];

/**
 * Creates a curved-road-aware traffic vehicle (sedan, sports, suv, or truck).
 */
export function createTrafficVehicle(type) {
  const group = new THREE.Group();
  const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
  const bodyMat = applyRoadCurve(
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.55,
      roughness: 0.3
    })
  );
  const cabinGlassMat = applyRoadCurve(
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      metalness: 0.9,
      roughness: 0.1
    })
  );
  const wheelMat = applyRoadCurve(
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 })
  );

  let halfW = 0.95;
  let halfL = 2.1;
  let redLight = null;
  let blueLight = null;

  if (type === 'moto') {
    // Traffic motorcycle + rider
    halfW = 0.42;
    halfL = 1.15;

    const frameMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 })
    );
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 1.55), bodyMat);
    body.position.set(0, 0.78, 0);
    group.add(body);

    const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.34), frameMat);
    riderTorso.position.set(0, 1.32, 0.18);
    riderTorso.rotation.x = 0.5;
    group.add(riderTorso);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), bodyMat);
    helmet.position.set(0, 1.65, -0.02);
    group.add(helmet);

    const mWheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.2, 12);
    mWheelGeo.rotateZ(Math.PI / 2);
    for (const wz of [-0.9, 0.9]) {
      const mw = new THREE.Mesh(mWheelGeo, wheelMat);
      mw.position.set(0, 0.36, wz);
      group.add(mw);
    }

    const tailMat = applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#ff2442' }));
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.08), tailMat);
    tl.position.set(0, 0.92, halfL + 0.02);
    group.add(tl);

    return { mesh: group, halfW, halfL, type, redLight, blueLight };
  } else if (type === 'pickup') {
    halfW = 1.02;
    halfL = 2.25;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.75, 1.8), bodyMat);
    cab.position.set(0, 1.12, -0.7);
    group.add(cab);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.55, 2.3), bodyMat);
    hood.position.set(0, 0.68, -0.95);
    group.add(hood);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.52, 2.0), bodyMat);
    bed.position.set(0, 0.68, 1.15);
    group.add(bed);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.5, 0.1), cabinGlassMat);
    windshield.position.set(0, 1.18, -1.6);
    group.add(windshield);
  } else if (type === 'police') {
    halfW = 0.98;
    halfL = 2.18;

    const blackMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.65, roughness: 0.25 })
    );
    const whiteMat = applyRoadCurve(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.45, roughness: 0.3 })
    );

    // Front hood & rear trunk black, center doors white
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.58, 1.55), blackMat);
    hood.position.set(0, 0.64, -1.38);
    group.add(hood);

    const centerBody = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.6, 1.45), whiteMat);
    centerBody.position.set(0, 0.65, 0.08);
    group.add(centerBody);

    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.58, 1.35), blackMat);
    trunk.position.set(0, 0.64, 1.45);
    group.add(trunk);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 2.05), cabinGlassMat);
    cabin.position.set(0, 1.15, 0.12);
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 1.25), whiteMat);
    roof.position.set(0, 1.42, 0.14);
    group.add(roof);

    // Roof strobe lightbar (Red & Blue)
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.26), blackMat);
    barBase.position.set(0, 1.5, 0.12);
    group.add(barBase);

    redLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.28),
      applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#ff1e42' }))
    );
    redLight.position.set(-0.32, 1.54, 0.12);
    group.add(redLight);

    blueLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.28),
      applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#3b82f6' }))
    );
    blueLight.position.set(0.32, 1.54, 0.12);
    group.add(blueLight);
  } else if (type === 'truck') {
    halfW = 1.15;
    halfL = 3.4;

    const cargoColor = Math.random() > 0.5 ? '#f8fafc' : '#cbd5e1';
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(2.25, 2.25, 4.7),
      applyRoadCurve(new THREE.MeshStandardMaterial({ color: cargoColor, roughness: 0.6 }))
    );
    cargo.position.set(0, 1.55, 0.75);
    group.add(cargo);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.75, 1.75), bodyMat);
    cab.position.set(0, 1.25, -2.35);
    group.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.1), cabinGlassMat);
    windshield.position.set(0, 1.55, -3.22);
    group.add(windshield);
  } else if (type === 'sports') {
    halfW = 0.95;
    halfL = 2.05;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.55, 4.05), bodyMat);
    lower.position.y = 0.52;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 1.95), cabinGlassMat);
    cabin.position.set(0, 0.96, 0.15);
    group.add(cabin);

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.28), bodyMat);
    spoiler.position.set(0, 0.98, 1.85);
    group.add(spoiler);
  } else {
    const isSuv = type === 'suv';
    halfW = 0.98;
    halfL = isSuv ? 2.25 : 2.1;
    const hBody = isSuv ? 0.72 : 0.6;
    const hCab = isSuv ? 0.65 : 0.52;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.92, hBody, halfL * 2), bodyMat);
    lower.position.y = 0.35 + hBody / 2;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, hCab, isSuv ? 2.6 : 2.1), cabinGlassMat);
    cabin.position.set(0, 0.35 + hBody + hCab / 2 - 0.05, isSuv ? 0.25 : 0.12);
    group.add(cabin);
  }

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

  const tailMat = applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#ff2442' }));
  const headMat = applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#fef9c3' }));
  for (const sx of [-halfW + 0.28, halfW - 0.28]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), tailMat);
    tl.position.set(sx, 0.72, halfL + 0.02);
    group.add(tl);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), headMat);
    hl.position.set(sx, 0.68, -halfL - 0.02);
    group.add(hl);
  }

  return {
    mesh: group,
    halfW,
    halfL,
    type,
    redLight,
    blueLight
  };
}

/**
 * Creates a glowing yellow/black stunt jump ramp on the highway.
 */
export function createJumpRamp() {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(-2.6, 0);
  shape.lineTo(2.6, 0);
  shape.lineTo(-2.6, 1.48);
  shape.closePath();

  const rampGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 2.5,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  rampGeo.translate(0, 0, -1.25);

  const rampMat = applyRoadCurve(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      metalness: 0.45,
      roughness: 0.4
    })
  );
  const rampMesh = new THREE.Mesh(rampGeo, rampMat);
  rampMesh.rotation.y = Math.PI / 2;
  group.add(rampMesh);

  // Glowing side rails & arrow strips on the sloped deck
  const stripMat = applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#22d3ee' }));
  const darkMat = applyRoadCurve(new THREE.MeshStandardMaterial({ color: '#0f172a' }));
  const slopeAngle = Math.atan2(1.48, 5.2);

  for (const side of [-1.18, 1.18]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 5.4), stripMat);
    rail.position.set(side, 0.8, 0);
    rail.rotation.x = slopeAngle;
    group.add(rail);
  }

  for (const zOff of [-1.2, 0.1, 1.4]) {
    const chevron = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.42), darkMat);
    const y = ((2.6 - zOff) / 5.2) * 1.48 + 0.05;
    chevron.position.set(0, y, zOff);
    chevron.rotation.x = slopeAngle;
    group.add(chevron);
  }

  return group;
}

/**
 * Collectible Coin, Nitro Cell, or Beast Smash Orb
 */
export function createPickup(kind) {
  const group = new THREE.Group();
  if (kind === 'beast') {
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 0),
      applyRoadCurve(
        new THREE.MeshStandardMaterial({
          color: '#ff2e54',
          emissive: '#f97316',
          emissiveIntensity: 1.1,
          metalness: 0.4,
          roughness: 0.15
        })
      )
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.08, 8, 24),
      applyRoadCurve(new THREE.MeshBasicMaterial({ color: '#facc15' }))
    );
    halo.rotation.x = Math.PI / 3;
    group.add(core, halo);
    group.position.y = 1.0;
  } else if (kind === 'nitro') {
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      applyRoadCurve(
        new THREE.MeshStandardMaterial({
          color: '#22d3ee',
          emissive: '#06b6d4',
          emissiveIntensity: 0.9,
          metalness: 0.4,
          roughness: 0.2
        })
      )
    );
    group.add(core);
    group.position.y = 0.9;
  } else {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.12, 18),
      applyRoadCurve(
        new THREE.MeshStandardMaterial({
          color: '#facc15',
          emissive: '#ca8a04',
          emissiveIntensity: 0.65,
          metalness: 0.85,
          roughness: 0.2
        })
      )
    );
    coin.rotation.x = Math.PI / 2;
    group.add(coin);
    group.position.y = 0.85;
  }
  return group;
}

/**
 * Pooled spark/debris bursts for crashes and Beast Mode car smashes.
 */
export class CrashBurst {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
  }

  spawn(pos, count = 28, clearExisting = true) {
    if (clearExisting) this.clear();
    const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? '#ef4444' : i % 2 === 0 ? '#f97316' : '#facc15'
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.position.y += 0.7;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        life: 1.1,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 22,
          5 + Math.random() * 14,
          (Math.random() - 0.5) * 22
        )
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 26 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += 9 * dt;
      p.mesh.rotation.y += 7 * dt;
      if (p.mesh.position.y < 0.1) {
        p.mesh.position.y = 0.1;
        p.vel.y *= -0.4;
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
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
