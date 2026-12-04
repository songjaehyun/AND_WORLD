import * as THREE from 'three';
import { BUILDINGS, type BuildingId } from './scenes';

export function createInteriors(
  scene: THREE.Scene,
): Map<BuildingId, THREE.Group> {
  const map = new Map<BuildingId, THREE.Group>();
  for (const b of BUILDINGS) {
    const root = new THREE.Group();
    root.name = `interior-${b.id}`;
    root.visible = false;
    root.position.set(b.interiorOrigin.x, 0, b.interiorOrigin.z);
    switch (b.id) {
      case 'wedding':
        buildWeddingHall(root);
        break;
      case 'cafe':
        buildCafe(root);
        break;
      case 'karaoke':
        buildKaraoke(root);
        break;
    }
    scene.add(root);
    map.set(b.id, root);
  }
  return map;
}

function floor(
  root: THREE.Group,
  w: number,
  d: number,
  color: number,
  y = 0.05,
): void {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  root.add(mesh);
}

function roomShell(
  root: THREE.Group,
  w: number,
  d: number,
  h: number,
  wallColor: number,
  ceilingColor: number,
): void {
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.92,
    side: THREE.BackSide,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  box.position.y = h / 2;
  root.add(box);

  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 2, d - 2),
    new THREE.MeshStandardMaterial({ color: ceilingColor, roughness: 0.95 }),
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = h - 0.5;
  root.add(ceil);

  const light = new THREE.PointLight(0xfff2dd, 1.4, 420);
  light.position.set(0, h * 0.75, 0);
  root.add(light);

  const fill = new THREE.HemisphereLight(0xfff8ee, 0x4a4038, 0.45);
  root.add(fill);
}

function exitDoorMesh(root: THREE.Group, localZ: number): void {
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(18, 28, 2),
    new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.7 }),
  );
  door.position.set(0, 14, localZ);
  door.castShadow = true;
  root.add(door);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(24, 34, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.8 }),
  );
  trim.position.set(0, 16, localZ + 1.5);
  root.add(trim);

  // Bright mat so the exit is readable from the room
  const mat = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 8),
    new THREE.MeshBasicMaterial({ color: 0xd2a76a }),
  );
  mat.position.set(0, 0.3, localZ + 8);
  mat.rotation.x = -Math.PI / 2;
  root.add(mat);
}

function buildWeddingHall(root: THREE.Group): void {
  // Local coords: origin at interiorOrigin; spawn is ~ (0, -60) relative
  roomShell(root, 220, 280, 90, 0xf4eee8, 0xf8f4ef);
  floor(root, 210, 270, 0xe8e0d4);

  // Aisle runner
  const aisle = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 200),
    new THREE.MeshStandardMaterial({ color: 0xf7f2ea, roughness: 0.85 }),
  );
  aisle.rotation.x = -Math.PI / 2;
  aisle.position.set(0, 0.2, 10);
  root.add(aisle);

  // Altar platform
  const altar = new THREE.Mesh(
    new THREE.BoxGeometry(70, 6, 36),
    new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.8 }),
  );
  altar.position.set(0, 3, 95);
  altar.castShadow = true;
  root.add(altar);

  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(28, 3.5, 8, 24, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xe8d5c0, roughness: 0.75 }),
  );
  arch.position.set(0, 28, 95);
  arch.rotation.z = Math.PI;
  root.add(arch);

  // Floral accents
  const bloom = new THREE.MeshStandardMaterial({ color: 0xe8a0b0, roughness: 0.7 });
  for (const x of [-40, 40]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 10, 8), bloom);
    pot.position.set(x, 11, 95);
    root.add(pot);
  }

  // Chair rows
  const chairMat = new THREE.MeshStandardMaterial({ color: 0xcfc4b4, roughness: 0.85 });
  for (let row = 0; row < 5; row++) {
    for (const side of [-1, 1]) {
      for (let n = 0; n < 3; n++) {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(12, 14, 12), chairMat);
        chair.position.set(side * (32 + n * 16), 7, -20 + row * 28);
        chair.castShadow = true;
        root.add(chair);
      }
    }
  }

  exitDoorMesh(root, -100);
}

function buildCafe(root: THREE.Group): void {
  roomShell(root, 180, 200, 70, 0xf0e4d4, 0xe8d8c4);
  floor(root, 170, 190, 0x8a6a48);

  // Counter
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.8 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(90, 22, 28), wood);
  counter.position.set(0, 11, 55);
  counter.castShadow = true;
  root.add(counter);

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(94, 3, 32),
    new THREE.MeshStandardMaterial({ color: 0xc4a882, roughness: 0.7 }),
  );
  top.position.set(0, 23.5, 55);
  root.add(top);

  // Espresso machine block
  const machine = new THREE.Mesh(
    new THREE.BoxGeometry(22, 26, 16),
    new THREE.MeshStandardMaterial({ color: 0x3a3834, roughness: 0.55, metalness: 0.25 }),
  );
  machine.position.set(-28, 36, 55);
  root.add(machine);

  // Tables + chairs
  const tableMat = new THREE.MeshStandardMaterial({ color: 0xb88968, roughness: 0.82 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x7f9e86, roughness: 0.85 });
  const spots = [
    { x: -45, z: -20 },
    { x: 45, z: -20 },
    { x: -45, z: -70 },
    { x: 45, z: -70 },
    { x: 0, z: -45 },
  ];
  for (const s of spots) {
    const table = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 14, 16), tableMat);
    table.position.set(s.x, 7, s.z);
    table.castShadow = true;
    root.add(table);
    for (const dx of [-16, 16]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), seatMat);
      seat.position.set(s.x + dx, 5, s.z);
      root.add(seat);
    }
  }

  // Warm pendant lights
  for (const x of [-40, 0, 40]) {
    const lamp = new THREE.PointLight(0xffc89a, 0.55, 120);
    lamp.position.set(x, 48, -30);
    root.add(lamp);
  }

  exitDoorMesh(root, -100);
}

function buildKaraoke(root: THREE.Group): void {
  roomShell(root, 190, 210, 75, 0x2a2438, 0x1a1524);
  floor(root, 180, 200, 0x3a3048);

  // Stage
  const stage = new THREE.Mesh(
    new THREE.BoxGeometry(90, 8, 40),
    new THREE.MeshStandardMaterial({ color: 0x5a4068, roughness: 0.75 }),
  );
  stage.position.set(0, 4, 60);
  stage.castShadow = true;
  root.add(stage);

  // Mic stand
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 36, 8),
    new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.4, roughness: 0.4 }),
  );
  pole.position.set(0, 26, 55);
  root.add(pole);
  const mic = new THREE.Mesh(
    new THREE.SphereGeometry(4, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 }),
  );
  mic.position.set(0, 46, 55);
  root.add(mic);

  // Screen behind stage
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 40),
    new THREE.MeshStandardMaterial({
      color: 0x1a3048,
      emissive: 0x224466,
      emissiveIntensity: 0.55,
      roughness: 0.4,
    }),
  );
  screen.position.set(0, 36, 78);
  root.add(screen);

  // Couches
  const couchMat = new THREE.MeshStandardMaterial({ color: 0x6e3a58, roughness: 0.85 });
  for (const x of [-50, 50]) {
    const couch = new THREE.Mesh(new THREE.BoxGeometry(40, 16, 22), couchMat);
    couch.position.set(x, 8, -30);
    couch.castShadow = true;
    root.add(couch);
    const back = new THREE.Mesh(new THREE.BoxGeometry(40, 18, 6), couchMat);
    back.position.set(x, 17, -38);
    root.add(back);
  }

  // Disco / mood lights
  const colors = [0xff6688, 0x66ddff, 0xffdd66];
  colors.forEach((c, i) => {
    const bulb = new THREE.PointLight(c, 0.7, 160);
    bulb.position.set((i - 1) * 40, 55, 10);
    root.add(bulb);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(3.5, 8, 8),
      new THREE.MeshBasicMaterial({ color: c }),
    );
    orb.position.copy(bulb.position);
    root.add(orb);
  });

  exitDoorMesh(root, -100);
}
