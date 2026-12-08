import type { SceneId } from './scenes';

/** Interactive sit target in world space. */
export type SeatDef = {
  id: string;
  scene: SceneId;
  /** World X/Z for the player's feet while seated. */
  x: number;
  z: number;
  /** Body yaw (radians) while seated. */
  yaw: number;
  /** Approach radius for the sit prompt. */
  radius: number;
};

export const SEAT_TRIGGER_RADIUS = 16;
export const CAFE_COUNTER_TRIGGER_RADIUS = 28;

/** Cafe counter front (world) — order drinks here. */
export const CAFE_COUNTER_WORLD = {
  x: 5000,
  z: 4100 + 40,
};

/**
 * Build seat registry for interiors + optional park benches.
 * Positions mirror the procedural meshes in createInteriors / createEnvironment.
 */
export function buildSeatRegistry(): SeatDef[] {
  const seats: SeatDef[] = [];

  // ── Wedding pews (InstancedMesh layout) ──
  // interiorOrigin (4000, 4100); seats face altar (+z)
  const rows = 6;
  const seatsPerSide = 4;
  for (let row = 0; row < rows; row++) {
    const zLocal = -40 + row * 22;
    for (const side of [-1, 1] as const) {
      for (let n = 0; n < seatsPerSide; n++) {
        const xLocal = side * (34 + n * 14);
        seats.push({
          id: `wedding-pew-${row}-${side}-${n}`,
          scene: 'wedding',
          x: 4000 + xLocal,
          z: 4100 + zLocal,
          yaw: 0, // face +Z (altar)
          radius: SEAT_TRIGGER_RADIUS,
        });
      }
    }
  }

  // ── Cafe stools around tables ──
  const cafeSpots = [
    { x: -45, z: -20 },
    { x: 45, z: -20 },
    { x: -45, z: -70 },
    { x: 45, z: -70 },
    { x: 0, z: -45 },
  ];
  let cafeI = 0;
  for (const s of cafeSpots) {
    for (const dx of [-16, 16]) {
      const xLocal = s.x + dx;
      const zLocal = s.z;
      // Face toward table center
      const yaw = Math.atan2(s.x - xLocal, s.z - zLocal);
      seats.push({
        id: `cafe-stool-${cafeI++}`,
        scene: 'cafe',
        x: 5000 + xLocal,
        z: 4100 + zLocal,
        yaw,
        radius: SEAT_TRIGGER_RADIUS,
      });
    }
  }

  // ── Karaoke couches (2 sit points each) ──
  for (const x of [-50, 50]) {
    for (const dx of [-12, 12]) {
      seats.push({
        id: `karaoke-couch-${x}-${dx}`,
        scene: 'karaoke',
        x: 6000 + x + dx,
        z: 4100 - 30,
        yaw: 0, // face stage (+Z)
        radius: SEAT_TRIGGER_RADIUS + 4,
      });
    }
  }

  // ── Park benches (optional, easy) ──
  const benchSpots: Array<{ x: number; z: number; rot: number }> = [
    { x: 980, z: 740, rot: 0.4 },
    { x: 1220, z: 740, rot: -0.4 },
    { x: 980, z: 920, rot: 2.6 },
    { x: 1220, z: 920, rot: -2.6 },
    { x: 1100, z: 560, rot: 0 },
    { x: 860, z: 880, rot: 1.0 },
    { x: 1340, z: 880, rot: -1.0 },
  ];
  benchSpots.forEach((spot, i) => {
    // Sit slightly in front of the backrest (local +Z of bench group is seat front)
    const forwardX = Math.sin(spot.rot) * 2;
    const forwardZ = Math.cos(spot.rot) * 2;
    seats.push({
      id: `park-bench-${i}`,
      scene: 'park',
      x: spot.x + forwardX,
      z: spot.z + forwardZ,
      yaw: spot.rot,
      radius: SEAT_TRIGGER_RADIUS + 6,
    });
  });

  return seats;
}

export function findNearestSeat(
  seats: SeatDef[],
  scene: SceneId,
  x: number,
  z: number,
): SeatDef | null {
  let best: SeatDef | null = null;
  let bestDist = Infinity;
  for (const seat of seats) {
    if (seat.scene !== scene) continue;
    const d = Math.hypot(x - seat.x, z - seat.z);
    if (d <= seat.radius && d < bestDist) {
      best = seat;
      bestDist = d;
    }
  }
  return best;
}
