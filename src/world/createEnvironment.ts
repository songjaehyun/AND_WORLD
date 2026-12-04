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

function makeExteriorBuilding(b: BuildingDef): THREE.Group {
  const group = new THREE.Group();
  group.name = `building-${b.id}`;

  const wallMat = new THREE.MeshStandardMaterial({
    color: b.exteriorColor,
    roughness: 0.88,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: b.roofColor,
    roughness: 0.82,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x3a2c22,
    roughness: 0.7,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xe8dfd0,
    roughness: 0.75,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9ec4d8,
    roughness: 0.35,
    metalness: 0.15,
    transparent: true,
    opacity: 0.65,
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(b.size.w, b.size.h, b.size.d),
    wallMat,
  );
  body.position.set(b.center.x, b.size.h / 2, b.center.z);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(
      Math.max(b.size.w, b.size.d) * 0.72,
      b.size.h * 0.35,
      4,
    ),
    roofMat,
  );
  roof.position.set(b.center.x, b.size.h + b.size.h * 0.12, b.center.z);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);

  // Door on the clearing-facing side (toward plaza center)
  const door = new THREE.Mesh(new THREE.BoxGeometry(18, 28, 2.5), doorMat);
  door.position.set(b.door.x, 14, b.door.z);
  door.castShadow = true;
  group.add(door);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(22, 32, 1.5), trimMat);
  frame.position.set(b.door.x, 16, b.door.z - Math.sign(b.door.z - b.center.z) * 1.2);
  group.add(frame);

  // Simple windows
  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(14, 14, 1.5), glassMat);
    win.position.set(
      b.center.x + side * (b.size.w * 0.28),
      b.size.h * 0.45,
      b.door.z,
    );
    group.add(win);
  }

  // Floating Korean label plane (sprite-like billboard via canvas texture)
  const label = makeBuildingLabel(b.nameKo);
  label.position.set(b.center.x, b.size.h + 28, b.center.z);
  group.add(label);

  return group;
}

function makeBuildingLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(28, 26, 22, 0.72)';
  ctx.fillRect(8, 8, 240, 48);
  ctx.fillStyle = '#efe6d8';
  ctx.font = '600 28px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(70, 18, 1);
  return sprite;
}
