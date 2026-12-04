import * as THREE from 'three';
import { WORLD_HEIGHT, WORLD_WIDTH } from './constants';
import { BUILDINGS, type BuildingDef } from './scenes';

/** Readable park atmosphere — warm daylight, green grass, soft paths. */
export const WORLD_COLORS = {
  sky: 0xd8e6f0,
  fog: 0xc5d5c8,
  grass: 0x5f8f4e,
  grassAlt: 0x6a9a58,
  grassDeep: 0x4e7a42,
  path: 0xc4b49a,
  pathEdge: 0xb09a78,
  trunk: 0x6b5340,
  canopy: 0x3f8a4a,
  canopyAlt: 0x4f9a58,
  canopyDark: 0x2f6e3c,
  bench: 0x8a6a48,
  benchMetal: 0x6e675c,
  flower: 0xe8a0b0,
  flowerAlt: 0xe8c56a,
  bush: 0x3d7a48,
  accent: 0xd2a76a,
  rim: 0xffe2b8,
};

function seeded(n: number): () => number {
  let s = (n ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 16), 0x45d9f3b) + 0x27d4eb2d) >>> 0;
    return (s >>> 0) / 0xffffffff;
  };
}

export type EnvironmentHandle = {
  parkRoot: THREE.Group;
  interiorRoots: Map<string, THREE.Group>;
  windTargets: THREE.Object3D[];
  buildings: BuildingDef[];
};

export function createEnvironment(scene: THREE.Scene): EnvironmentHandle {
  scene.background = new THREE.Color(WORLD_COLORS.sky);
  scene.fog = new THREE.FogExp2(WORLD_COLORS.fog, 0.00042);

  const hemi = new THREE.HemisphereLight(0xfff0dc, 0x3d5a38, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(WORLD_COLORS.rim, 1.2);
  sun.position.set(380, 720, 220);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 40;
  sun.shadow.camera.far = 1800;
  sun.shadow.camera.left = -900;
  sun.shadow.camera.right = 900;
  sun.shadow.camera.top = 700;
  sun.shadow.camera.bottom = -700;
  sun.shadow.bias = -0.0002;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xa8c4a0, 0.32);
  fill.position.set(-280, 240, -320);
  scene.add(fill);

  const parkRoot = new THREE.Group();
  parkRoot.name = 'park';
  scene.add(parkRoot);

  const windTargets: THREE.Object3D[] = [];
  const rand = seeded(42);

  buildParkGround(parkRoot);
  buildPaths(parkRoot);
  buildTreesAndBenches(parkRoot, windTargets, rand);
  buildBuildings(parkRoot);

  const interiorRoots = new Map<string, THREE.Group>();
  // Interiors are attached by createInteriors — placeholder map filled by caller.
  return {
    parkRoot,
    interiorRoots,
    windTargets,
    buildings: BUILDINGS,
  };
}

function buildParkGround(root: THREE.Group): void {
  const grassMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.grass,
    roughness: 0.96,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT, 1, 1),
    grassMat,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD_WIDTH / 2, 0, WORLD_HEIGHT / 2);
  ground.receiveShadow = true;
  root.add(ground);

  const altMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.grassAlt,
    roughness: 1,
    metalness: 0,
  });
  const deepMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.grassDeep,
    roughness: 1,
    metalness: 0,
  });
  const patchGeo = new THREE.CircleGeometry(38, 20);
  for (let x = 90; x < WORLD_WIDTH - 60; x += 130) {
    for (let z = 90; z < WORLD_HEIGHT - 60; z += 130) {
      const checker = ((x / 130) + (z / 130)) % 2 === 0;
      const patch = new THREE.Mesh(patchGeo, checker ? altMat : deepMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(x + ((z / 130) % 2) * 20, 0.12, z);
      patch.scale.set(0.85 + (x % 3) * 0.08, 1, 0.7 + (z % 3) * 0.1);
      patch.receiveShadow = true;
      root.add(patch);
    }
  }
}

function buildPaths(root: THREE.Group): void {
  const pathMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.path,
    roughness: 0.92,
    metalness: 0.03,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.pathEdge,
    roughness: 0.95,
    metalness: 0.02,
  });

  // Central plaza
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(160, 48), pathMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(WORLD_WIDTH / 2, 0.22, WORLD_HEIGHT / 2);
  plaza.receiveShadow = true;
  root.add(plaza);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(168, 176, 64),
    new THREE.MeshBasicMaterial({
      color: WORLD_COLORS.accent,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(WORLD_WIDTH / 2, 0.35, WORLD_HEIGHT / 2);
  root.add(ring);

  // Cross paths toward buildings
  const paths: Array<{ x: number; z: number; w: number; d: number; rot?: number }> = [
    { x: 1100, z: 620, w: 48, d: 280 }, // north to wedding
    { x: 1280, z: 860, w: 42, d: 260, rot: -0.55 }, // SE to cafe
    { x: 920, z: 860, w: 42, d: 260, rot: 0.55 }, // SW to karaoke
    { x: 1100, z: 1100, w: 52, d: 220 }, // south spur
    { x: 1320, z: 700, w: 40, d: 220, rot: -0.7 }, // NE to saju
    { x: 700, z: 800, w: 36, d: 200, rot: 1.1 },
    { x: 1500, z: 800, w: 36, d: 200, rot: -1.1 },
  ];

  for (const p of paths) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 10, p.d + 8), edgeMat);
    edge.rotation.x = -Math.PI / 2;
    if (p.rot) edge.rotation.z = p.rot;
    edge.position.set(p.x, 0.18, p.z);
    edge.receiveShadow = true;
    root.add(edge);

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d), pathMat);
    mesh.rotation.x = -Math.PI / 2;
    if (p.rot) mesh.rotation.z = p.rot;
    mesh.position.set(p.x, 0.28, p.z);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}

function buildTreesAndBenches(
  root: THREE.Group,
  windTargets: THREE.Object3D[],
  rand: () => number,
): void {
  const trunkMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.trunk,
    roughness: 0.9,
  });
  const canopyMats = [
    new THREE.MeshStandardMaterial({ color: WORLD_COLORS.canopy, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: WORLD_COLORS.canopyAlt, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: WORLD_COLORS.canopyDark, roughness: 0.85 }),
  ];
  const bushMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.bush,
    roughness: 0.9,
  });
  const benchMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.bench,
    roughness: 0.85,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.benchMetal,
    roughness: 0.7,
  });
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: WORLD_COLORS.flower, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: WORLD_COLORS.flowerAlt, roughness: 0.7 }),
  ];

  const nearBuilding = (x: number, z: number): boolean =>
    BUILDINGS.some(
      (b) => Math.hypot(x - b.center.x, z - b.center.z) < Math.max(b.size.w, b.size.d) * 0.85,
    );

  // Tree belt around park + clusters near paths
  for (let i = 0; i < 64; i++) {
    const gx = 70 + rand() * (WORLD_WIDTH - 140);
    const gz = 70 + rand() * (WORLD_HEIGHT - 140);
    const distClear = Math.hypot(gx - WORLD_WIDTH / 2, gz - WORLD_HEIGHT / 2);
    if (distClear < 200) continue;
    if (nearBuilding(gx, gz)) continue;

    const tree = makeTree(
      trunkMat,
      canopyMats[i % canopyMats.length]!,
      48 + rand() * 50,
      rand,
    );
    tree.position.set(gx, 0, gz);
    tree.rotation.y = rand() * Math.PI * 2;
    root.add(tree);
    const canopy = tree.children[1];
    if (canopy) windTargets.push(canopy);
  }

  // Bushes along plaza rim
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const bush = new THREE.Mesh(new THREE.SphereGeometry(10 + rand() * 6, 10, 8), bushMat);
    bush.position.set(
      WORLD_WIDTH / 2 + Math.cos(a) * 195,
      8,
      WORLD_HEIGHT / 2 + Math.sin(a) * 150,
    );
    bush.scale.set(1.2, 0.75, 1);
    bush.castShadow = true;
    root.add(bush);
  }

  // Flower dots near plaza
  for (let i = 0; i < 28; i++) {
    const a = rand() * Math.PI * 2;
    const r = 185 + rand() * 40;
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 6, 6),
      flowerMats[i % flowerMats.length]!,
    );
    flower.position.set(
      WORLD_WIDTH / 2 + Math.cos(a) * r,
      3,
      WORLD_HEIGHT / 2 + Math.sin(a) * r * 0.78,
    );
    root.add(flower);
  }

  // Benches facing plaza / paths
  const benchSpots: Array<{ x: number; z: number; rot: number }> = [
    { x: 980, z: 740, rot: 0.4 },
    { x: 1220, z: 740, rot: -0.4 },
    { x: 980, z: 920, rot: 2.6 },
    { x: 1220, z: 920, rot: -2.6 },
    { x: 1100, z: 560, rot: 0 },
    { x: 860, z: 880, rot: 1.0 },
    { x: 1340, z: 880, rot: -1.0 },
  ];
  for (const spot of benchSpots) {
    root.add(makeBench(spot.x, spot.z, spot.rot, benchMat, metalMat));
  }
}

function makeTree(
  trunkMat: THREE.Material,
  canopyMat: THREE.Material,
  h: number,
  rand: () => number,
): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2 + rand() * 1.8, 4.8 + rand() * 2.2, h * 0.5, 7),
    trunkMat,
  );
  trunk.position.y = (h * 0.5) / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(14 + rand() * 10, 10, 8),
    canopyMat,
  );
  canopy.position.y = h * 0.52 + 8;
  canopy.scale.set(1.15, 0.9, 1.1);
  canopy.castShadow = true;
  tree.add(canopy);
  return tree;
}

function makeBench(
  x: number,
  z: number,
  rot: number,
  wood: THREE.Material,
  metal: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(28, 2.2, 10), wood);
  seat.position.y = 9;
  seat.castShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(28, 10, 1.8), wood);
  back.position.set(0, 15, -4.2);
  back.castShadow = true;
  g.add(back);
  for (const dx of [-10, 10]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(2, 9, 2), metal);
    leg.position.set(dx, 4.5, 2);
    g.add(leg);
    const leg2 = leg.clone();
    leg2.position.z = -3;
    g.add(leg2);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}

function buildBuildings(root: THREE.Group): void {
  for (const b of BUILDINGS) {
    root.add(makeExteriorBuilding(b));
  }
}

/** Build facade in local space with door on +Z, then yaw toward park door trigger. */
function makeExteriorBuilding(b: BuildingDef): THREE.Group {
  const group = new THREE.Group();
  group.name = `building-${b.id}`;

  const local = new THREE.Group();
  switch (b.id) {
    case 'wedding':
      buildWeddingExterior(local, b);
      break;
    case 'cafe':
      buildCafeExterior(local, b);
      break;
    case 'karaoke':
      buildKaraokeExterior(local, b);
      break;
    case 'saju':
      buildSajuExterior(local, b);
      break;
  }

  const dx = b.door.x - b.center.x;
  const dz = b.door.z - b.center.z;
  local.rotation.y = Math.atan2(dx, dz);
  local.position.set(b.center.x, 0, b.center.z);
  group.add(local);

  const label = makeBuildingLabel(b.nameKo, b.id);
  label.position.set(
    b.center.x,
    b.size.h + (b.id === 'karaoke' ? 36 : b.id === 'saju' ? 34 : 30),
    b.center.z,
  );
  group.add(label);

  return group;
}

function mat(
  color: number,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.85,
    metalness: 0.04,
    ...opts,
  });
}

function box(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  if (cast) mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildWeddingExterior(root: THREE.Group, b: BuildingDef): void {
  const { w, d, h } = b.size;
  const wall = mat(b.exteriorColor, { roughness: 0.9 });
  const stone = mat(0xcfc4b4, { roughness: 0.95 });
  const roof = mat(b.roofColor, { roughness: 0.78 });
  const trim = mat(0xf7f1e6, { roughness: 0.72 });
  const gold = mat(0xc4a570, { roughness: 0.45, metalness: 0.35 });
  const glass = mat(0xb7d2e4, {
    roughness: 0.28,
    metalness: 0.12,
    transparent: true,
    opacity: 0.72,
  });
  const doorWood = mat(0x4a3428, { roughness: 0.65 });
  const planter = mat(0x6a7d58, { roughness: 0.9 });
  const bloom = mat(0xe8b0bc, { roughness: 0.7 });

  // Raised plinth
  box(root, w + 10, 6, d + 10, stone, 0, 3, 0);

  // Main hall body
  box(root, w, h - 6, d, wall, 0, 6 + (h - 6) / 2, 0);

  // Side wings (break the single-cube silhouette)
  box(root, 28, h * 0.72, d * 0.72, wall, -w * 0.42, 6 + (h * 0.72) / 2, -4);
  box(root, 28, h * 0.72, d * 0.72, wall, w * 0.42, 6 + (h * 0.72) / 2, -4);

  // Cornice band
  box(root, w + 6, 4, d + 6, trim, 0, h + 2, 0, false);

  // Gabled roof (two slopes) + ridge
  const slopeL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 3.2, d * 0.78), roof);
  slopeL.position.set(-w * 0.18, h + 18, -2);
  slopeL.rotation.z = 0.38;
  slopeL.castShadow = true;
  root.add(slopeL);
  const slopeR = slopeL.clone();
  slopeR.position.x = w * 0.18;
  slopeR.rotation.z = -0.38;
  root.add(slopeR);
  box(root, 6, 5, d * 0.7, roof, 0, h + 28, -2);

  // Front pediment triangle suggestion
  const pediment = new THREE.Mesh(
    new THREE.ConeGeometry(w * 0.28, 22, 3),
    roof,
  );
  pediment.position.set(0, h + 16, d * 0.42);
  pediment.rotation.y = Math.PI;
  pediment.castShadow = true;
  root.add(pediment);

  // Portico roof slab
  box(root, 58, 3, 34, trim, 0, 38, d * 0.5 + 8);

  // Columns flanking entrance
  const colMat = mat(0xf0e8dc, { roughness: 0.8 });
  for (const x of [-18, 18]) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.8, 36, 10),
      colMat,
    );
    col.position.set(x, 24, d * 0.5 + 4);
    col.castShadow = true;
    root.add(col);
    box(root, 9, 2.5, 9, trim, x, 43, d * 0.5 + 4, false);
    box(root, 9, 2.5, 9, stone, x, 6.5, d * 0.5 + 4, false);
  }

  // Grand double door on +Z face (matches door trigger)
  box(root, 22, 34, 3, doorWood, 0, 23, d * 0.5 + 1.2);
  box(root, 26, 38, 1.8, trim, 0, 25, d * 0.5 + 0.2, false);
  box(root, 1.5, 32, 1.2, gold, 0, 23, d * 0.5 + 2.4, false);

  // Tall ceremonial windows with mullions
  for (const x of [-48, -28, 28, 48]) {
    box(root, 12, 28, 1.6, glass, x, 28, d * 0.5 + 0.6, false);
    box(root, 12.8, 1.2, 1.8, trim, x, 28, d * 0.5 + 1.1, false);
    box(root, 1.2, 28, 1.8, trim, x, 28, d * 0.5 + 1.1, false);
  }

  // Side clerestory windows
  for (const z of [-d * 0.2, d * 0.15]) {
    box(root, 1.6, 16, 14, glass, -w * 0.5 - 0.4, 36, z, false);
    box(root, 1.6, 16, 14, glass, w * 0.5 + 0.4, 36, z, false);
  }

  // Flower planters by the approach
  for (const x of [-32, 32]) {
    box(root, 16, 6, 12, planter, x, 9, d * 0.5 + 18);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), bloom);
    flower.position.set(x, 14, d * 0.5 + 18);
    root.add(flower);
  }

  // Soft step to door
  box(root, 40, 2, 16, stone, 0, 1, d * 0.5 + 14, false);
  box(root, 34, 2, 12, stone, 0, 3, d * 0.5 + 10, false);
}

function buildCafeExterior(root: THREE.Group, b: BuildingDef): void {
  const { w, d, h } = b.size;
  const stucco = mat(b.exteriorColor, { roughness: 0.92 });
  const brick = mat(0xa86f52, { roughness: 0.95 });
  const wood = mat(0x6b4a34, { roughness: 0.8 });
  const roof = mat(b.roofColor, { roughness: 0.82 });
  const cream = mat(0xf0e4d4, { roughness: 0.85 });
  const stripeA = mat(0xd4543c, { roughness: 0.7 });
  const stripeB = mat(0xf4efe6, { roughness: 0.7 });
  const glass = mat(0x8eb8c8, {
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.7,
  });
  const doorWood = mat(0x3d291c, { roughness: 0.7 });
  const planter = mat(0x4f6d48, { roughness: 0.9 });
  const bloom = mat(0xe8c56a, { roughness: 0.7 });

  // Brick base + stucco body
  box(root, w, 14, d, brick, 0, 7, 0);
  box(root, w - 2, h - 12, d - 2, stucco, 0, 14 + (h - 12) / 2, 0);

  // Hip-ish overhang roof (flat slab + slight pitch caps)
  box(root, w + 18, 3.5, d + 18, roof, 0, h + 4, 0);
  box(root, w + 6, 4, d * 0.55, roof, 0, h + 10, -d * 0.08);
  // Chimney
  box(root, 10, 22, 10, brick, -w * 0.28, h + 16, -d * 0.2);
  box(root, 12, 3, 12, cream, -w * 0.28, h + 28, -d * 0.2, false);

  // Front timber framing
  box(root, w - 6, 2.5, 2, wood, 0, h - 4, d * 0.5 - 1, false);
  for (const x of [-w * 0.32, 0, w * 0.32]) {
    box(root, 2.2, h - 16, 2, wood, x, 14 + (h - 16) / 2, d * 0.5 - 1, false);
  }

  // Large storefront windows
  for (const x of [-34, 34]) {
    box(root, 28, 22, 1.8, glass, x, 26, d * 0.5 + 0.4, false);
    box(root, 28, 1.4, 2, wood, x, 26, d * 0.5 + 1, false);
    box(root, 1.4, 22, 2, wood, x, 26, d * 0.5 + 1, false);
  }

  // Door + frame
  box(root, 16, 26, 2.8, doorWood, 0, 19, d * 0.5 + 1);
  box(root, 19, 29, 1.6, wood, 0, 20.5, d * 0.5 + 0.2, false);
  // Door light
  box(root, 8, 6, 1.2, glass, 0, 28, d * 0.5 + 2.2, false);

  // Striped awning over entrance (wide + thick so it reads from the plaza)
  const awningZ = d * 0.5 + 16;
  for (let i = 0; i < 9; i++) {
    const stripe = i % 2 === 0 ? stripeA : stripeB;
    box(root, 8, 2.4, 28, stripe, -32 + i * 8, 36, awningZ, false);
  }
  box(root, 74, 2, 4, wood, 0, 37.2, awningZ - 12, false);
  // Awning poles
  for (const x of [-26, 26]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 34, 6), wood);
    pole.position.set(x, 17, awningZ + 8);
    pole.castShadow = true;
    root.add(pole);
  }

  // Hanging board sign
  box(root, 28, 14, 2, wood, w * 0.42, 40, d * 0.5 + 4);
  const sign = makeCanvasPlane('카페', '#f7efe4', '#5a3a28', 128, 64);
  sign.position.set(w * 0.42, 40, d * 0.5 + 5.2);
  sign.scale.set(24, 12, 1);
  root.add(sign);

  // Tiny outdoor tables
  for (const x of [-40, 40]) {
    box(root, 12, 1.5, 12, wood, x, 10, d * 0.5 + 28, false);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 9, 6), wood);
    stem.position.set(x, 5, d * 0.5 + 28);
    root.add(stem);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1.2, 8), cream);
    seat.position.set(x + 10, 7, d * 0.5 + 24);
    root.add(seat);
  }

  // Window-box flowers
  for (const x of [-34, 34]) {
    box(root, 24, 4, 6, planter, x, 14, d * 0.5 + 4);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(3.5, 7, 5), bloom);
    flower.position.set(x, 18, d * 0.5 + 4);
    root.add(flower);
  }
}

function buildKaraokeExterior(root: THREE.Group, b: BuildingDef): void {
  const { w, d, h } = b.size;
  const body = mat(b.exteriorColor, { roughness: 0.78 });
  const roof = mat(b.roofColor, { roughness: 0.7 });
  const accent = mat(0x6b4d9a, { roughness: 0.55, metalness: 0.15 });
  const neonPink = mat(0xff6ab0, {
    roughness: 0.35,
    metalness: 0.2,
    emissive: 0xff3d8a,
    emissiveIntensity: 0.85,
  });
  const neonCyan = mat(0x5ce0ff, {
    roughness: 0.35,
    metalness: 0.2,
    emissive: 0x2ec8ff,
    emissiveIntensity: 0.75,
  });
  const neonAmber = mat(0xffc857, {
    roughness: 0.4,
    metalness: 0.15,
    emissive: 0xffb020,
    emissiveIntensity: 0.65,
  });
  const glass = mat(0x3a2a55, {
    roughness: 0.3,
    metalness: 0.2,
    transparent: true,
    opacity: 0.78,
    emissive: 0x4a2080,
    emissiveIntensity: 0.25,
  });
  const doorMat = mat(0x1a1228, { roughness: 0.55, metalness: 0.1 });
  const trim = mat(0xe8dff5, { roughness: 0.55 });

  // Stepped nightclub massing + rounded corner towers (break the cube)
  box(root, w * 0.82, h * 0.72, d * 0.9, body, 6, (h * 0.72) / 2, -2);
  box(root, w * 0.55, h * 0.42, d * 0.55, accent, -18, h * 0.72 + (h * 0.42) / 2, -8);
  const towerL = new THREE.Mesh(
    new THREE.CylinderGeometry(14, 16, h * 0.95, 10),
    body,
  );
  towerL.position.set(-w * 0.38, (h * 0.95) / 2, d * 0.12);
  towerL.castShadow = true;
  root.add(towerL);
  const towerR = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 14, h * 0.8, 10),
    accent,
  );
  towerR.position.set(w * 0.4, (h * 0.8) / 2, -d * 0.05);
  towerR.castShadow = true;
  root.add(towerR);
  box(root, w + 10, 5, d + 10, roof, 0, h * 0.72 + 2, 0);
  box(root, w - 8, 12, 4, accent, 0, h * 0.55, d * 0.5 - 1, false);

  // Parapet fins / antenna lights
  for (const x of [-w * 0.25, 0, w * 0.28]) {
    box(root, 5, 16, 5, neonCyan, x, h * 0.72 + 12, d * 0.2, false);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 8), neonPink);
    tip.position.set(x, h * 0.72 + 22, d * 0.2);
    root.add(tip);
  }

  // Marquee canopy over door
  box(root, 56, 4, 26, trim, 0, 36, d * 0.5 + 12);
  for (let i = 0; i < 9; i++) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 8, 8),
      i % 2 === 0 ? neonPink : neonAmber,
    );
    bulb.position.set(-24 + i * 6, 34, d * 0.5 + 24);
    root.add(bulb);
  }

  // Door with neon frame
  box(root, 18, 30, 2.5, doorMat, 0, 17, d * 0.5 + 1);
  box(root, 22, 34, 1.4, neonPink, 0, 19, d * 0.5 + 0.2, false);
  box(root, 8, 8, 1.2, glass, 0, 26, d * 0.5 + 2.2, false);

  // Glowing window bays
  for (const x of [-36, 36]) {
    box(root, 20, 24, 1.8, glass, x, 24, d * 0.5 + 0.5, false);
    box(root, 22, 2, 2, neonCyan, x, 36, d * 0.5 + 1, false);
    box(root, 22, 2, 2, neonPink, x, 12, d * 0.5 + 1, false);
  }

  // Side neon strips
  box(root, 2, h * 0.7, 2, neonPink, -w * 0.5 - 1, h * 0.4, d * 0.1, false);
  box(root, 2, h * 0.7, 2, neonCyan, w * 0.5 + 1, h * 0.4, d * 0.1, false);

  // Vertical blade sign
  box(root, 8, 52, 10, accent, -w * 0.48, 40, d * 0.15);
  box(root, 3, 48, 3, neonPink, -w * 0.48 - 5, 40, d * 0.15, false);
  const blade = makeCanvasPlane('노래방', '#ffd6ef', '#2a1838', 64, 192);
  blade.position.set(-w * 0.48 - 6.5, 40, d * 0.15);
  blade.rotation.y = Math.PI / 2;
  blade.scale.set(10, 42, 1);
  root.add(blade);

  // Front neon script bar
  box(root, 40, 6, 2, neonAmber, 0, 42, d * 0.5 + 2, false);

  // Approach glow pads
  for (const x of [-16, 16]) {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(4, 4, 1.5, 10),
      neonCyan,
    );
    pad.position.set(x, 1, d * 0.5 + 22);
    root.add(pad);
  }
}

/** Warm wooden fortune house — lanterns, paper windows, soft eaves. */
function buildSajuExterior(root: THREE.Group, b: BuildingDef): void {
  const { w, d, h } = b.size;
  const plaster = mat(b.exteriorColor, { roughness: 0.9 });
  const timber = mat(0x4a3224, { roughness: 0.82 });
  const roof = mat(b.roofColor, { roughness: 0.78 });
  const paper = mat(0xf2e4c8, {
    roughness: 0.55,
    emissive: 0xc9a060,
    emissiveIntensity: 0.18,
  });
  const doorWood = mat(0x2e1c14, { roughness: 0.7 });
  const brass = mat(0xc4a060, { roughness: 0.45, metalness: 0.35 });
  const lantern = mat(0xffd090, {
    roughness: 0.4,
    emissive: 0xffa040,
    emissiveIntensity: 0.7,
  });
  const stone = mat(0x8a7a68, { roughness: 0.92 });
  const trim = mat(0xe8d8c0, { roughness: 0.8 });
  const moss = mat(0x4a6a48, { roughness: 0.9 });

  // Stone plinth
  box(root, w + 8, 5, d + 8, stone, 0, 2.5, 0);

  // Main body + timber posts
  box(root, w - 4, h - 8, d - 4, plaster, 0, 5 + (h - 8) / 2, 0);
  for (const x of [-w * 0.38, -w * 0.12, w * 0.12, w * 0.38]) {
    box(root, 3.2, h - 6, 3.2, timber, x, 5 + (h - 6) / 2, d * 0.48 - 1, false);
  }
  // Side posts
  for (const z of [-d * 0.25, d * 0.15]) {
    box(root, 3, h - 10, 3, timber, -w * 0.48, 5 + (h - 10) / 2, z, false);
    box(root, 3, h - 10, 3, timber, w * 0.48, 5 + (h - 10) / 2, z, false);
  }

  // Deep eaves / hip roof suggestion
  box(root, w + 22, 3.5, d + 22, roof, 0, h + 2, 0);
  box(root, w * 0.7, 4, d * 0.55, roof, 0, h + 10, -2);
  // Soft ridge curl
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, w * 0.55, 8), roof);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, h + 14, -2);
  ridge.castShadow = true;
  root.add(ridge);

  // Paper lattice windows
  for (const x of [-36, 36]) {
    box(root, 24, 22, 1.6, paper, x, 26, d * 0.5 + 0.4, false);
    box(root, 26, 1.4, 1.8, timber, x, 26, d * 0.5 + 1, false);
    box(root, 1.4, 22, 1.8, timber, x, 26, d * 0.5 + 1, false);
    box(root, 1.4, 22, 1.8, timber, x - 8, 26, d * 0.5 + 1, false);
    box(root, 1.4, 22, 1.8, timber, x + 8, 26, d * 0.5 + 1, false);
  }

  // Door
  box(root, 18, 28, 2.8, doorWood, 0, 19, d * 0.5 + 1);
  box(root, 22, 32, 1.5, timber, 0, 21, d * 0.5 + 0.2, false);
  box(root, 1.2, 24, 1.2, brass, 0, 19, d * 0.5 + 2.4, false);
  // Paper door light
  box(root, 8, 8, 1.2, paper, 0, 26, d * 0.5 + 2.2, false);

  // Hanging lanterns flanking door
  for (const x of [-22, 22]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 8, 6), brass);
    pole.position.set(x, 38, d * 0.5 + 8);
    root.add(pole);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 10, 10), lantern);
    shade.position.set(x, 32, d * 0.5 + 8);
    shade.castShadow = true;
    root.add(shade);
  }

  // Board sign
  box(root, 32, 16, 2.2, timber, w * 0.4, 38, d * 0.5 + 3);
  const sign = makeCanvasPlane('사주집', '#f7efe0', '#3a2418', 160, 80);
  sign.position.set(w * 0.4, 38, d * 0.5 + 4.4);
  sign.scale.set(28, 14, 1);
  root.add(sign);

  // Planters / moss pots by approach
  for (const x of [-28, 28]) {
    box(root, 14, 5, 10, stone, x, 7.5, d * 0.5 + 18);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), moss);
    bush.position.set(x, 12, d * 0.5 + 18);
    root.add(bush);
  }

  // Steps
  box(root, 36, 2, 14, stone, 0, 1, d * 0.5 + 12, false);
  box(root, 30, 2, 10, stone, 0, 3, d * 0.5 + 8, false);

  // Soft porch overhang strip
  box(root, 50, 2.5, 18, trim, 0, 34, d * 0.5 + 10, false);
}

function makeCanvasPlane(
  text: string,
  fg: string,
  bg: string,
  cw: number,
  ch: number,
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = fg;
  ctx.font = `700 ${Math.floor(ch * 0.22)}px "Noto Sans KR", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (ch > cw) {
    // Vertical-ish layout: draw characters stacked
    const chars = [...text];
    const step = ch / (chars.length + 1);
    ctx.font = `700 ${Math.floor(cw * 0.45)}px "Noto Sans KR", sans-serif`;
    chars.forEach((chChar, i) => {
      ctx.fillText(chChar, cw / 2, step * (i + 1));
    });
  } else {
    ctx.fillText(text, cw / 2, ch / 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  return mesh;
}

function makeBuildingLabel(text: string, id: BuildingDef['id']): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  const bg =
    id === 'wedding'
      ? 'rgba(72, 58, 42, 0.78)'
      : id === 'cafe'
        ? 'rgba(74, 42, 28, 0.8)'
        : id === 'saju'
          ? 'rgba(58, 36, 24, 0.84)'
          : 'rgba(36, 20, 52, 0.82)';
  ctx.fillStyle = bg;
  roundRect(ctx, 8, 8, 240, 48, 10);
  ctx.fill();
  ctx.fillStyle = id === 'karaoke' ? '#ffd6ef' : id === 'saju' ? '#f2e4c8' : '#efe6d8';
  ctx.font = '700 28px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const matSprite = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(matSprite);
  sprite.scale.set(70, 18, 1);
  return sprite;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
