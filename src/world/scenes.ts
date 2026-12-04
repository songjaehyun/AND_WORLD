/** Presence / local hangout scene ids — keep English in code. */
export type SceneId = 'park' | 'wedding' | 'cafe' | 'karaoke' | 'saju';

export const DEFAULT_SCENE: SceneId = 'park';

export const SCENE_LABELS_KO: Record<SceneId, string> = {
  park: '공원',
  wedding: '결혼식장',
  cafe: '카페',
  karaoke: '노래방',
  saju: '사주집',
};

export type BuildingId = Exclude<SceneId, 'park'>;

/** Open hangouts — no coded rooms (presence roomKey stays null). */
export function isOpenEnterBuilding(id: BuildingId): boolean {
  return id === 'cafe' || id === 'saju';
}

export function isOpenEnterScene(scene: SceneId): boolean {
  return scene === 'park' || isOpenEnterBuilding(scene as BuildingId);
}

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
/** Approach radius to talk to the saju NPC. */
export const SAJU_NPC_TALK_RADIUS = 42;

/**
 * Fortune-teller seat in world space (interiorOrigin + local offset).
 * Local: slightly behind the low table, facing the entrance (-Z).
 */
export const SAJU_NPC_WORLD = {
  x: 7000,
  z: 4100 + 48,
};

/** Far offsets so interiors never overlap the park mesh even if both visible briefly. */
export const BUILDINGS: BuildingDef[] = [
  {
    id: 'wedding',
    nameKo: '결혼식장',
    center: { x: 1100, z: 420 },
    size: { w: 156, d: 118, h: 78 },
    door: { x: 1100, z: 490 },
    interiorSpawn: { x: 4000, z: 4080 },
    exitDoor: { x: 4000, z: 4000 },
    exitSpawn: { x: 1100, z: 580 },
    interiorOrigin: { x: 4000, z: 4100 },
    exteriorColor: 0xf4eee6,
    roofColor: 0x8a6e52,
  },
  {
    id: 'cafe',
    nameKo: '카페',
    center: { x: 1480, z: 980 },
    size: { w: 118, d: 98, h: 52 },
    door: { x: 1410, z: 930 },
    interiorSpawn: { x: 5000, z: 4080 },
    exitDoor: { x: 5000, z: 4000 },
    exitSpawn: { x: 1340, z: 880 },
    interiorOrigin: { x: 5000, z: 4100 },
    exteriorColor: 0xd8b896,
    roofColor: 0x5c4030,
  },
  {
    id: 'karaoke',
    nameKo: '노래방',
    center: { x: 720, z: 980 },
    size: { w: 112, d: 96, h: 70 },
    door: { x: 790, z: 930 },
    interiorSpawn: { x: 6000, z: 4080 },
    exitDoor: { x: 6000, z: 4000 },
    exitSpawn: { x: 860, z: 880 },
    interiorOrigin: { x: 6000, z: 4100 },
    exteriorColor: 0x2f2740,
    roofColor: 0x1a1524,
  },
  {
    id: 'saju',
    nameKo: '사주집',
    // NE of plaza — door on +Z (south) so park camera reads the front like cafe/wedding.
    center: { x: 1520, z: 520 },
    size: { w: 112, d: 96, h: 56 },
    door: { x: 1520, z: 580 },
    interiorSpawn: { x: 7000, z: 4080 },
    exitDoor: { x: 7000, z: 4000 },
    exitSpawn: { x: 1520, z: 660 },
    interiorOrigin: { x: 7000, z: 4100 },
    exteriorColor: 0xb8895c,
    roofColor: 0x3a2a1c,
  },
];

export function isSceneId(value: unknown): value is SceneId {
  return (
    value === 'park' ||
    value === 'wedding' ||
    value === 'cafe' ||
    value === 'karaoke' ||
    value === 'saju'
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
