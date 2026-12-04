/** Presence / local hangout scene ids — keep English in code. */
export type SceneId = 'park' | 'wedding' | 'cafe' | 'karaoke';

export const DEFAULT_SCENE: SceneId = 'park';

export const SCENE_LABELS_KO: Record<SceneId, string> = {
  park: '공원',
  wedding: '결혼식장',
  cafe: '카페',
  karaoke: '노래방',
};

export type BuildingId = Exclude<SceneId, 'park'>;

export interface BuildingDef {
  id: BuildingId;
  nameKo: string;
  /** Building footprint center on the park plane (x, z). */
  center: { x: number; z: number };
  size: { w: number; d: number; h: number };
  /** Door trigger on the park side (approach from clearing). */
  door: { x: number; z: number };
  /** Where the player stands after entering. */
  interiorSpawn: { x: number; z: number };
  /** Interior exit door trigger. */
  exitDoor: { x: number; z: number };
  /** Park spawn after leaving (just outside the door). */
  exitSpawn: { x: number; z: number };
  /** Origin of the interior group in world space (far from park). */
  interiorOrigin: { x: number; z: number };
  exteriorColor: number;
  roofColor: number;
}

export const DOOR_TRIGGER_RADIUS = 38;
export const EXIT_TRIGGER_RADIUS = 36;

/** Far offsets so interiors never overlap the park mesh even if both visible briefly. */
export const BUILDINGS: BuildingDef[] = [
  {
    id: 'wedding',
    nameKo: '결혼식장',
    center: { x: 1100, z: 420 },
    size: { w: 140, d: 110, h: 72 },
    door: { x: 1100, z: 490 },
    interiorSpawn: { x: 4000, z: 4080 },
    exitDoor: { x: 4000, z: 4000 },
    exitSpawn: { x: 1100, z: 580 },
    interiorOrigin: { x: 4000, z: 4100 },
    exteriorColor: 0xf2ebe3,
    roofColor: 0xc9b8a0,
  },
  {
    id: 'cafe',
    nameKo: '카페',
    center: { x: 1480, z: 980 },
    size: { w: 110, d: 95, h: 58 },
    door: { x: 1410, z: 930 },
    interiorSpawn: { x: 5000, z: 4080 },
    exitDoor: { x: 5000, z: 4000 },
    exitSpawn: { x: 1340, z: 880 },
    interiorOrigin: { x: 5000, z: 4100 },
    exteriorColor: 0xb88968,
    roofColor: 0x5a4030,
  },
  {
    id: 'karaoke',
    nameKo: '노래방',
    center: { x: 720, z: 980 },
    size: { w: 120, d: 100, h: 62 },
    door: { x: 790, z: 930 },
    interiorSpawn: { x: 6000, z: 4080 },
    exitDoor: { x: 6000, z: 4000 },
    exitSpawn: { x: 860, z: 880 },
    interiorOrigin: { x: 6000, z: 4100 },
    exteriorColor: 0x4a3f5c,
    roofColor: 0x2a2438,
  },
];

export function isSceneId(value: unknown): value is SceneId {
  return (
    value === 'park' ||
    value === 'wedding' ||
    value === 'cafe' ||
    value === 'karaoke'
  );
}

export function normalizeScene(raw: unknown): SceneId {
  return isSceneId(raw) ? raw : DEFAULT_SCENE;
}

export function buildingById(id: BuildingId): BuildingDef {
  const found = BUILDINGS.find((b) => b.id === id);
  if (!found) throw new Error(`Unknown building: ${id}`);
  return found;
}
