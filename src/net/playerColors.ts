/** Stable accent palette (hex) for avatars — warm earth + sage. */
export const PLAYER_PALETTE = [
  0xc4a574, 0x7a9e8e, 0xb87d5c, 0x6b8cae, 0x9caa7a, 0xc9927a, 0x5c8a7a, 0xd4b896,
];

export function pickPlayerColor(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % PLAYER_PALETTE.length;
  return PLAYER_PALETTE[index]!;
}