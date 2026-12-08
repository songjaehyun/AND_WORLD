import * as THREE from 'three';
import { getItem } from '../economy/catalog';
import type { EquippedLoadout } from '../economy/types';
import { emptyLoadout } from '../economy/types';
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
  seated: boolean;
  /** Slot groups cleared/rebuilt when loadout changes */
  hatSlot: THREE.Group;
  clothesExtras: THREE.Group;
  shoesSlot: THREE.Group;
  torso: THREE.Mesh;
  baseCap: THREE.Mesh;
  baseColor: number;
  loadout: EquippedLoadout;
  matBody: THREE.MeshStandardMaterial;
  matShade: THREE.MeshStandardMaterial;
  matSkin: THREE.MeshStandardMaterial;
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
export function createCharacter(
  colorHex: number,
  _name: string,
  loadout: EquippedLoadout = emptyLoadout(),
): CharacterRig {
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

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(7.5, 14, 4, 8), matBody);
  torso.position.y = 22;
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(6.2, 12, 10), matSkin);
  head.position.y = 36;
  head.castShadow = true;
  body.add(head);

  // Soft default hair slab — hidden when a hat is equipped
  const baseCap = new THREE.Mesh(
    new THREE.CylinderGeometry(5.4, 6.2, 3.2, 8),
    matShade,
  );
  baseCap.position.y = 40.2;
  baseCap.castShadow = true;
  body.add(baseCap);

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

  const hatSlot = new THREE.Group();
  hatSlot.position.y = 0;
  body.add(hatSlot);

  const clothesExtras = new THREE.Group();
  body.add(clothesExtras);

  const shoesSlot = new THREE.Group();
  body.add(shoesSlot);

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

  const rig: CharacterRig = {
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
    seated: false,
    hatSlot,
    clothesExtras,
    shoesSlot,
    torso,
    baseCap,
    baseColor: colorHex,
    loadout: emptyLoadout(),
    matBody,
    matShade,
    matSkin,
  };

  applyLoadout(rig, loadout);
  return rig;
}

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
    }
  });
}

function clearGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0]!;
    group.remove(child);
    disposeObject3D(child);
  }
}

function cosmeticMat(tintHex: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: tintHex,
    roughness: 0.7,
    metalness: 0.04,
  });
}

function buildHat(style: string, tintHex: number): THREE.Object3D {
  const mat = cosmeticMat(tintHex);
  const g = new THREE.Group();
  switch (style) {
    case 'beanie': {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(6.4, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
      dome.position.y = 40.4;
      dome.castShadow = true;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 8), mat);
      pom.position.y = 45.2;
      g.add(dome, pom);
      break;
    }
    case 'brim': {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 4.5, 10), mat);
      crown.position.y = 41.5;
      crown.castShadow = true;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 0.6, 16), mat);
      brim.position.y = 39.4;
      brim.castShadow = true;
      g.add(crown, brim);
      break;
    }
    case 'cone': {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(5.5, 12, 8), mat);
      cone.position.y = 45;
      cone.castShadow = true;
      g.add(cone);
      break;
    }
    case 'cap':
    default: {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(5.6, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat);
      crown.position.y = 40.6;
      crown.castShadow = true;
      const bill = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.7, 4.2), mat);
      bill.position.set(0, 39.2, 4.2);
      bill.castShadow = true;
      g.add(crown, bill);
      break;
    }
  }
  return g;
}

function buildClothesExtras(style: string, tintHex: number): THREE.Object3D {
  const g = new THREE.Group();
  const mat = cosmeticMat(tintHex);
  const accent = cosmeticMat(tint(tintHex, 0.25));

  switch (style) {
    case 'tunic': {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 8, 10), mat);
      skirt.position.y = 14;
      skirt.castShadow = true;
      g.add(skirt);
      break;
    }
    case 'vest': {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(12, 14, 3.5), accent);
      panel.position.set(0, 23, 5.5);
      panel.castShadow = true;
      g.add(panel);
      break;
    }
    case 'wrap': {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(5.2, 1.1, 6, 12), accent);
      collar.position.y = 30;
      collar.rotation.x = Math.PI / 2;
      collar.castShadow = true;
      const sash = new THREE.Mesh(new THREE.BoxGeometry(16, 2.2, 9), mat);
      sash.position.y = 16;
      sash.castShadow = true;
      g.add(collar, sash);
      break;
    }
    case 'tee':
    default:
      // Tint-only torso; no extra meshes.
      break;
  }
  return g;
}

function buildShoes(style: string, tintHex: number): THREE.Object3D {
  const g = new THREE.Group();
  const mat = cosmeticMat(tintHex);

  const makeShoe = (x: number, tall: number, deep: number) => {
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, tall, deep),
      mat,
    );
    shoe.position.set(x, tall * 0.5 + 0.2, 1.2);
    shoe.castShadow = true;
    return shoe;
  };

  switch (style) {
    case 'slippers':
      g.add(makeShoe(-3.4, 1.6, 5.5), makeShoe(3.4, 1.6, 5.5));
      break;
    case 'kicks':
      g.add(makeShoe(-3.4, 2.4, 6.2), makeShoe(3.4, 2.4, 6.2));
      break;
    case 'high':
      g.add(makeShoe(-3.4, 4.8, 6), makeShoe(3.4, 4.8, 6));
      break;
    case 'boots':
    default:
      g.add(makeShoe(-3.4, 3.6, 6.5), makeShoe(3.4, 3.6, 6.5));
      break;
  }
  return g;
}

export function applyLoadout(rig: CharacterRig, loadout: EquippedLoadout): void {
  const next = {
    hat: loadout.hat,
    clothes: loadout.clothes,
    shoes: loadout.shoes,
  };
  if (
    next.hat === rig.loadout.hat &&
    next.clothes === rig.loadout.clothes &&
    next.shoes === rig.loadout.shoes
  ) {
    return;
  }
  rig.loadout = { ...next };

  clearGroup(rig.hatSlot);
  clearGroup(rig.clothesExtras);
  clearGroup(rig.shoesSlot);

  const hatItem = next.hat ? getItem(next.hat) : undefined;
  const clothesItem = next.clothes ? getItem(next.clothes) : undefined;
  const shoesItem = next.shoes ? getItem(next.shoes) : undefined;

  // Clothes tint torso (fallback to player color)
  const bodyTint = clothesItem?.tint ?? rig.baseColor;
  rig.matBody.color.setHex(bodyTint);
  rig.matShade.color.setHex(tint(bodyTint, -0.25));

  if (clothesItem) {
    rig.clothesExtras.add(buildClothesExtras(clothesItem.style, clothesItem.tint));
  }

  if (hatItem) {
    rig.baseCap.visible = false;
    rig.hatSlot.add(buildHat(hatItem.style, hatItem.tint));
  } else {
    rig.baseCap.visible = true;
  }

  if (shoesItem) {
    // Soften default leg color toward shoe tint
    rig.leftLeg.material = cosmeticMat(tint(shoesItem.tint, -0.15));
    rig.rightLeg.material = cosmeticMat(tint(shoesItem.tint, -0.15));
    rig.shoesSlot.add(buildShoes(shoesItem.style, shoesItem.tint));
  } else {
    rig.leftLeg.material = rig.matShade;
    rig.rightLeg.material = rig.matShade;
  }
}

export function loadoutKey(loadout: EquippedLoadout): string {
  return `${loadout.hat ?? ''}|${loadout.clothes ?? ''}|${loadout.shoes ?? ''}`;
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
  if (rig.seated) {
    applySeatedPose(rig, dt);
    return;
  }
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

/** Sit: tuck legs, drop torso slightly, keep facing. */
export function applySeatedPose(rig: CharacterRig, dt = 1 / 30): void {
  const t = Math.min(1, dt * 8);
  const legTarget = 1.15;
  const armTarget = 0.25;
  const bodyDrop = -6.5;
  rig.leftLeg.rotation.x += (legTarget - rig.leftLeg.rotation.x) * t;
  rig.rightLeg.rotation.x += (legTarget - rig.rightLeg.rotation.x) * t;
  rig.leftArm.rotation.x += (armTarget - rig.leftArm.rotation.x) * t;
  rig.rightArm.rotation.x += (armTarget - rig.rightArm.rotation.x) * t;
  rig.body.position.y += (bodyDrop - rig.body.position.y) * t;
  rig.body.rotation.y = rig.facing;
}

export function setCharacterSeated(
  rig: CharacterRig,
  seated: boolean,
  yaw?: number,
): void {
  rig.seated = seated;
  if (typeof yaw === 'number') {
    rig.facing = yaw;
    rig.body.rotation.y = yaw;
  }
  if (!seated) {
    // Soft reset — walk anim will settle limbs.
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
    rig.body.position.y = 0;
  }
}
