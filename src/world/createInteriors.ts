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
  // Local coords: origin at interiorOrigin; spawn ~ (0, -20); exit door at z=-100; altar at +z.
  roomShell(root, 220, 280, 90, 0xf2ebe4, 0xf6f0ea);
  floor(root, 210, 270, 0xd9d0c4);

  // Shared materials — reuse across décor for draw cost.
  const ivory = new THREE.MeshStandardMaterial({ color: 0xf7f2ea, roughness: 0.82 });
  const blush = new THREE.MeshStandardMaterial({ color: 0xe8a8b4, roughness: 0.68 });
  const rose = new THREE.MeshStandardMaterial({ color: 0xd48496, roughness: 0.72 });
  const creamBloom = new THREE.MeshStandardMaterial({ color: 0xf2e4d4, roughness: 0.7 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x6a7d58, roughness: 0.88 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.86 });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xc4a570,
    roughness: 0.42,
    metalness: 0.35,
  });
  const drapery = new THREE.MeshStandardMaterial({ color: 0xe8d4c8, roughness: 0.88 });
  const runner = new THREE.MeshStandardMaterial({ color: 0xf0c8d0, roughness: 0.78 });
  const runnerEdge = new THREE.MeshStandardMaterial({ color: 0xc9a070, roughness: 0.5 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xb8a890, roughness: 0.84 });
  const seatCloth = new THREE.MeshStandardMaterial({ color: 0xf4ece2, roughness: 0.88 });
  const candleWax = new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.75 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffcc66,
    emissive: 0xffaa44,
    emissiveIntensity: 1.1,
    roughness: 0.35,
  });
  const lampGlow = new THREE.MeshStandardMaterial({
    color: 0xffe2b0,
    emissive: 0xffc878,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  });
  const backdropMat = new THREE.MeshStandardMaterial({ color: 0xe4c4c8, roughness: 0.86 });

  // ── 버진로드 (raised blush runner entrance → altar) ──
  const aisle = new THREE.Mesh(new THREE.BoxGeometry(24, 0.55, 186), runner);
  aisle.position.set(0, 0.35, 8);
  aisle.receiveShadow = true;
  root.add(aisle);
  for (const x of [-12.6, 12.6]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 186), runnerEdge);
    edge.position.set(x, 0.4, 8);
    root.add(edge);
  }

  // Scattered petal accents along the runner (instanced, cheap).
  const petalGeo = new THREE.SphereGeometry(1.25, 5, 4);
  const petalCount = 72;
  const petals = new THREE.InstancedMesh(petalGeo, blush, petalCount);
  const petalDummy = new THREE.Object3D();
  for (let i = 0; i < petalCount; i++) {
    const t = i / petalCount;
    const z = -78 + t * 168 + ((i * 17) % 7) - 3;
    const x = ((i * 13) % 13) - 6;
    petalDummy.position.set(x * 1.35, 0.75, z);
    petalDummy.scale.setScalar(0.55 + (i % 5) * 0.14);
    petalDummy.rotation.set(0.4, i * 0.7, 0.2);
    petalDummy.updateMatrix();
    petals.setMatrixAt(i, petalDummy.matrix);
  }
  petals.instanceMatrix.needsUpdate = true;
  root.add(petals);

  // ── Side columns + inward drapes (read clearly from aisle) ──
  const colGeo = new THREE.CylinderGeometry(3.4, 4, 72, 10);
  const colZs = [-50, -10, 30, 70];
  for (const x of [-82, 82]) {
    for (const z of colZs) {
      const col = new THREE.Mesh(colGeo, ivory);
      col.position.set(x, 36, z);
      col.castShadow = true;
      root.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 10), stone);
      cap.position.set(x, 73, z);
      root.add(cap);
      // Swag garland between column and next (approx)
      addFlowerMound(root, x > 0 ? x - 6 : x + 6, 48, z, blush, rose, creamBloom, leaf, 0.45);
    }
  }
  for (const x of [-92, 92]) {
    const drape = new THREE.Mesh(new THREE.BoxGeometry(8, 74, 100), drapery);
    drape.position.set(x, 42, 20);
    root.add(drape);
    const sash = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 102), gold);
    sash.position.set(x > 0 ? x - 2 : x + 2, 36, 20);
    root.add(sash);
  }

  // ── Altar platform + steps ──
  const altar = new THREE.Mesh(new THREE.BoxGeometry(84, 6, 42), stone);
  altar.position.set(0, 3, 100);
  altar.castShadow = true;
  altar.receiveShadow = true;
  root.add(altar);
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(58, 3, 12), stone);
  step1.position.set(0, 1.5, 72);
  step1.castShadow = true;
  root.add(step1);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(68, 3, 12), stone);
  step2.position.set(0, 1.5, 82);
  root.add(step2);

  // Backdrop curtain behind altar (rose-tinted so it reads against cream walls)
  const backdrop = new THREE.Mesh(new THREE.BoxGeometry(100, 72, 4), backdropMat);
  backdrop.position.set(0, 42, 118);
  root.add(backdrop);
  for (const dx of [-28, 0, 28]) {
    const fold = new THREE.Mesh(new THREE.BoxGeometry(18, 68, 3), drapery);
    fold.position.set(dx, 40, 116.5);
    root.add(fold);
  }
  const backdropTrim = new THREE.Mesh(new THREE.BoxGeometry(104, 5, 5), gold);
  backdropTrim.position.set(0, 78, 118);
  root.add(backdropTrim);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(34, 48, 2.5), ivory);
  panel.position.set(0, 38, 115);
  root.add(panel);

  // Ceremonial table
  const table = new THREE.Mesh(new THREE.BoxGeometry(28, 10, 14), wood);
  table.position.set(0, 13, 100);
  table.castShadow = true;
  root.add(table);
  const tableCloth = new THREE.Mesh(new THREE.BoxGeometry(30, 1.2, 16), ivory);
  tableCloth.position.set(0, 18.4, 100);
  root.add(tableCloth);

  // Floral arch over altar (denser bloom clusters)
  const archFrame = new THREE.Mesh(
    new THREE.TorusGeometry(30, 2.4, 8, 28, Math.PI),
    wood,
  );
  archFrame.position.set(0, 30, 110);
  archFrame.rotation.z = Math.PI;
  root.add(archFrame);
  const archBloomGeo = new THREE.SphereGeometry(4.4, 8, 6);
  const leafGeo = new THREE.SphereGeometry(3.4, 7, 5);
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    const bx = Math.cos(a) * 30;
    const by = 30 + Math.sin(a) * 30;
    const bloom = new THREE.Mesh(archBloomGeo, i % 3 === 0 ? rose : blush);
    bloom.position.set(bx, by, 110);
    bloom.scale.setScalar(0.7 + (i % 4) * 0.14);
    root.add(bloom);
    const greenery = new THREE.Mesh(leafGeo, leaf);
    greenery.position.set(bx * 0.9, by - 2.2, 108);
    greenery.scale.setScalar(0.95);
    root.add(greenery);
    if (i % 2 === 0) {
      const cream = new THREE.Mesh(archBloomGeo, creamBloom);
      cream.position.set(bx * 1.05, by + 1.5, 111);
      cream.scale.setScalar(0.55);
      root.add(cream);
    }
  }
  for (const x of [-30, 30]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 28, 8), ivory);
    pillar.position.set(x, 14, 110);
    pillar.castShadow = true;
    root.add(pillar);
    addFlowerMound(root, x, 30, 110, blush, rose, creamBloom, leaf);
  }

  // Altar side flower stands
  for (const x of [-44, 44]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 9, 8), gold);
    stand.position.set(x, 11.5, 98);
    root.add(stand);
    addFlowerMound(root, x, 24, 98, blush, rose, creamBloom, leaf, 1.05);
  }

  // Candles on table
  for (const x of [-8, 0, 8]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 8, 6), candleWax);
    stick.position.set(x, 23, 100);
    root.add(stick);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(1.5, 6, 6), flameMat);
    flame.position.set(x, 28.2, 100);
    root.add(flame);
  }

  // Soft lighting accents — warm point lights + visible pendant orbs along the aisle
  const altarLight = new THREE.PointLight(0xffe0b8, 1.15, 180);
  altarLight.position.set(0, 48, 95);
  root.add(altarLight);
  const altarSpot = new THREE.SpotLight(0xfff0d0, 1.4, 220, 0.55, 0.45);
  altarSpot.position.set(0, 78, 40);
  altarSpot.target.position.set(0, 20, 100);
  root.add(altarSpot);
  root.add(altarSpot.target);

  // Pendants flank the aisle (not center) so the exit→altar camera stays clear.
  const pendantZs = [-60, -20, 20, 55];
  for (const z of pendantZs) {
    for (const x of [-38, 38]) {
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 18, 5),
        gold,
      );
      cord.position.set(x, 72, z);
      root.add(cord);
      const shade = new THREE.Mesh(new THREE.SphereGeometry(4.2, 10, 8), lampGlow);
      shade.position.set(x, 62, z);
      root.add(shade);
      const glow = new THREE.PointLight(0xffd8b0, 0.45, 90);
      glow.position.set(x, 60, z);
      root.add(glow);
    }
  }

  // ── Pew / chair seating via InstancedMesh (clear center aisle) ──
  const rows = 6;
  const seatsPerSide = 4;
  const seatCount = rows * 2 * seatsPerSide;
  const seats = new THREE.InstancedMesh(
    new THREE.BoxGeometry(11, 6, 11),
    seatCloth,
    seatCount,
  );
  const backs = new THREE.InstancedMesh(
    new THREE.BoxGeometry(11, 12, 2.2),
    wood,
    seatCount,
  );
  seats.castShadow = true;
  const seatDummy = new THREE.Object3D();
  const backDummy = new THREE.Object3D();
  let si = 0;
  for (let row = 0; row < rows; row++) {
    const z = -40 + row * 22;
    for (const side of [-1, 1] as const) {
      if (row % 2 === 0) {
        addFlowerMound(
          root,
          side * 24,
          6,
          z,
          blush,
          rose,
          creamBloom,
          leaf,
          0.55,
        );
      }
      for (let n = 0; n < seatsPerSide; n++) {
        const x = side * (34 + n * 14);
        seatDummy.position.set(x, 9, z);
        seatDummy.updateMatrix();
        seats.setMatrixAt(si, seatDummy.matrix);
        // Back toward exit (-z) so seats face the altar (+z).
        backDummy.position.set(x, 14, z - 4.5);
        backDummy.updateMatrix();
        backs.setMatrixAt(si, backDummy.matrix);
        si += 1;
      }
    }
  }
  seats.instanceMatrix.needsUpdate = true;
  backs.instanceMatrix.needsUpdate = true;
  root.add(seats);
  root.add(backs);

  // Entrance flower pillars flanking exit (welcome the aisle start)
  for (const x of [-22, 22]) {
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(4, 5.5, 12, 8), gold);
    urn.position.set(x, 6, -88);
    root.add(urn);
    addFlowerMound(root, x, 18, -88, blush, rose, creamBloom, leaf, 0.85);
  }

  exitDoorMesh(root, -100);
}

/** Compact flower cluster — shared mats, scaled for aisle / altar use. */
function addFlowerMound(
  root: THREE.Group,
  x: number,
  y: number,
  z: number,
  blush: THREE.Material,
  rose: THREE.Material,
  cream: THREE.Material,
  leaf: THREE.Material,
  scale = 1,
): void {
  const mats = [blush, rose, cream, leaf];
  const offsets: [number, number, number, number][] = [
    [0, 0, 0, 4.5],
    [3.2, -0.8, 1.2, 3.2],
    [-2.8, -0.6, -1.4, 3],
    [1.4, 1.6, -2.2, 2.6],
    [-1.6, 1.2, 2.4, 2.8],
    [0.4, 2.4, 0.6, 2.2],
  ];
  for (let i = 0; i < offsets.length; i++) {
    const [ox, oy, oz, r] = offsets[i];
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r * scale, 7, 5),
      mats[i % mats.length],
    );
    mesh.position.set(x + ox * scale, y + oy * scale, z + oz * scale);
    root.add(mesh);
  }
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
