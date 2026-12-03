import * as THREE from 'three';
import { CHAR_HEIGHT } from './constants';

export type CharacterRig = {
  root: THREE.Group;
  body: THREE.Group;
  labelAnchor: THREE.Object3D;
  bubbleAnchor: THREE.Object3D;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  walkPhase: number;
  facing: number;
};

function tint(hex: number, amount: number): number {
  const c = new THREE.Color(hex);
  if (amount >= 0) c.lerp(new THREE.Color(0xffffff), amount);
  else c.lerp(new THREE.Color(0x000000), -amount);
  return c.getHex();
}

/**
 * Original procedural hangout figure — low-poly meshes only (no external IP).
 */
export function createCharacter(colorHex: number, _name: string): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skin = tint(colorHex, 0.35);
  const cloth = colorHex;
  const shade = tint(colorHex, -0.25);

  const matBody = new THREE.MeshStandardMaterial({
    color: cloth,
    roughness: 0.72,
    metalness: 0.05,
  });
  const matSkin = new THREE.MeshStandardMaterial({
    color: skin,
    roughness: 0.65,
    metalness: 0.02,
  });
  const matShade = new THREE.MeshStandardMaterial({
    color: shade,
    roughness: 0.8,
    metalness: 0.04,
  });

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(7.5, 14, 4, 8), matBody);
  torso.position.y = 22;
  torso.castShadow = true;
  body.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(6.2, 12, 10), matSkin);
  head.position.y = 36;
  head.castShadow = true;
  body.add(head);

  // Soft cap / hair slab for silhouette
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(5.4, 6.2, 3.2, 8),
    matShade,
  );
  cap.position.y = 40.2;
  cap.castShadow = true;
  body.add(cap);

  // Eyes (simple dark dots)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1510 });
  const eyeGeo = new THREE.SphereGeometry(0.9, 6, 6);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-2.2, 36.4, 5.4);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(2.2, 36.4, 5.4);
  body.add(leftEye, rightEye);

  const armGeo = new THREE.CapsuleGeometry(2.2, 9, 3, 6);
  const leftArm = new THREE.Mesh(armGeo, matSkin);
  leftArm.position.set(-10.2, 24, 0);
  leftArm.castShadow = true;
  body.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, matSkin);
  rightArm.position.set(10.2, 24, 0);
  rightArm.castShadow = true;
  body.add(rightArm);

  const legGeo = new THREE.CapsuleGeometry(2.6, 10, 3, 6);
  const leftLeg = new THREE.Mesh(legGeo, matShade);
  leftLeg.position.set(-3.4, 8, 0);
  leftLeg.castShadow = true;
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, matShade);
  rightLeg.position.set(3.4, 8, 0);
  rightLeg.castShadow = true;
  body.add(rightLeg);

  // Ground contact disc (soft shadow hint without relying on maps)
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(8, 20),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.4;
  root.add(pad);

  const labelAnchor = new THREE.Object3D();
  labelAnchor.position.y = CHAR_HEIGHT + 10;
  root.add(labelAnchor);

  const bubbleAnchor = new THREE.Object3D();
  bubbleAnchor.position.y = CHAR_HEIGHT + 22;
  root.add(bubbleAnchor);

  return {
    root,
    body,
    labelAnchor,
    bubbleAnchor,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    walkPhase: Math.random() * Math.PI * 2,
    facing: 0,
  };
}

export function setCharacterWorldPos(
  rig: CharacterRig,
  x: number,
  z: number,
): void {
  rig.root.position.set(x, 0, z);
}

export function animateCharacterWalk(
  rig: CharacterRig,
  moving: boolean,
  dx: number,
  dz: number,
  dt: number,
): void {
  if (moving) {
    const targetFacing = Math.atan2(dx, dz);
    let delta = targetFacing - rig.facing;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    rig.facing += delta * Math.min(1, dt * 10);
    rig.body.rotation.y = rig.facing;

    rig.walkPhase += dt * 10;
    const swing = Math.sin(rig.walkPhase) * 0.55;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.7;
    rig.rightArm.rotation.x = swing * 0.7;
    rig.body.position.y = Math.abs(Math.sin(rig.walkPhase * 2)) * 1.4;
  } else {
    rig.leftLeg.rotation.x *= 0.85;
    rig.rightLeg.rotation.x *= 0.85;
    rig.leftArm.rotation.x *= 0.85;
    rig.rightArm.rotation.x *= 0.85;
    rig.body.position.y *= 0.85;
  }
}
