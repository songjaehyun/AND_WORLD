import * as THREE from 'three';
import { WORLD_HEIGHT, WORLD_WIDTH } from './constants';

/** Warm cedar-grove atmosphere — not purple-default AI look. */
export const WORLD_COLORS = {
  sky: 0xc9b8a0,
  fog: 0xb9a894,
  ground: 0x3d4a3a,
  groundAlt: 0x465640,
  path: 0x6a5a48,
  trunk: 0x5a4636,
  canopy: 0x3f6b4e,
  canopyAlt: 0x4a7a58,
  rock: 0x6e675c,
  accent: 0xc4a574,
  rim: 0xffd2a1,
};

function seeded(n: number): () => number {
  let s = (n ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 16), 0x45d9f3b) + 0x27d4eb2d) >>> 0;
    return (s >>> 0) / 0xffffffff;
  };
}

export function createEnvironment(scene: THREE.Scene): {
  windTargets: THREE.Object3D[];
} {
  scene.background = new THREE.Color(WORLD_COLORS.sky);
  scene.fog = new THREE.FogExp2(WORLD_COLORS.fog, 0.00055);

  const hemi = new THREE.HemisphereLight(0xffe6c8, 0x2a3328, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(WORLD_COLORS.rim, 1.15);
  sun.position.set(420, 680, 180);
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

  const fill = new THREE.DirectionalLight(0x8fa88e, 0.28);
  fill.position.set(-260, 220, -340);
  scene.add(fill);

  // Ground
  const groundMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.ground,
    roughness: 0.95,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT, 1, 1),
    groundMat,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(WORLD_WIDTH / 2, 0, WORLD_HEIGHT / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  // Soft checker patches
  const patchMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.groundAlt,
    roughness: 1,
    metalness: 0,
  });
  const patchGeo = new THREE.PlaneGeometry(72, 72);
  for (let x = 60; x < WORLD_WIDTH - 40; x += 160) {
    for (let z = 60; z < WORLD_HEIGHT - 40; z += 160) {
      if (((x / 160) + (z / 160)) % 2 === 0) continue;
      const patch = new THREE.Mesh(patchGeo, patchMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(x, 0.15, z);
      patch.receiveShadow = true;
      scene.add(patch);
    }
  }

  // Central hangout clearing (path ellipse)
  const clearing = new THREE.Mesh(
    new THREE.CircleGeometry(220, 48),
    new THREE.MeshStandardMaterial({
      color: WORLD_COLORS.path,
      roughness: 0.92,
      metalness: 0.03,
    }),
  );
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.set(WORLD_WIDTH / 2, 0.25, WORLD_HEIGHT / 2);
  clearing.scale.set(1.35, 1, 0.95);
  clearing.receiveShadow = true;
  scene.add(clearing);

  // Soft ring suggesting hangout radius atmosphere (decorative, not chat UI)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(250, 258, 64),
    new THREE.MeshBasicMaterial({
      color: WORLD_COLORS.accent,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(WORLD_WIDTH / 2, 0.4, WORLD_HEIGHT / 2);
  scene.add(ring);

  const windTargets: THREE.Object3D[] = [];
  const rand = seeded(42);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.trunk,
    roughness: 0.9,
  });
  const canopyMats = [
    new THREE.MeshStandardMaterial({ color: WORLD_COLORS.canopy, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: WORLD_COLORS.canopyAlt, roughness: 0.85 }),
  ];
  const rockMat = new THREE.MeshStandardMaterial({
    color: WORLD_COLORS.rock,
    roughness: 0.95,
  });

  for (let i = 0; i < 48; i++) {
    const gx = 80 + rand() * (WORLD_WIDTH - 160);
    const gz = 80 + rand() * (WORLD_HEIGHT - 160);
    const distClear = Math.hypot(gx - WORLD_WIDTH / 2, gz - WORLD_HEIGHT / 2);
    if (distClear < 280) continue;

    const tree = new THREE.Group();
    const h = 55 + rand() * 55;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5 + rand() * 2, 5 + rand() * 2.5, h * 0.55, 6),
      trunkMat,
    );
    trunk.position.y = (h * 0.55) / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(16 + rand() * 12, h * 0.7, 7),
      canopyMats[i % canopyMats.length]!,
    );
    canopy.position.y = h * 0.55 + h * 0.18;
    canopy.castShadow = true;
    tree.add(canopy);

    tree.position.set(gx, 0, gz);
    tree.rotation.y = rand() * Math.PI * 2;
    scene.add(tree);
    windTargets.push(canopy);
  }

  for (let i = 0; i < 22; i++) {
    const rx = 100 + rand() * (WORLD_WIDTH - 200);
    const rz = 100 + rand() * (WORLD_HEIGHT - 200);
    if (Math.hypot(rx - WORLD_WIDTH / 2, rz - WORLD_HEIGHT / 2) < 200) continue;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(8 + rand() * 10, 0),
      rockMat,
    );
    rock.position.set(rx, 4 + rand() * 3, rz);
    rock.rotation.set(rand() * 1.2, rand() * 3, rand() * 1.2);
    rock.scale.set(1, 0.55 + rand() * 0.4, 1);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }

  // Low glow markers around clearing for depth
  const glowMat = new THREE.MeshBasicMaterial({
    color: WORLD_COLORS.accent,
    transparent: true,
    opacity: 0.22,
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const marker = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 8), glowMat);
    marker.position.set(
      WORLD_WIDTH / 2 + Math.cos(a) * 300,
      3.5,
      WORLD_HEIGHT / 2 + Math.sin(a) * 220,
    );
    scene.add(marker);
  }

  return { windTargets };
}
