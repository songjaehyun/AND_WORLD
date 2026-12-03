import type { CosmeticItem, CosmeticSlot } from './types';

/** Curated starter cosmetics — procedural tints/styles only (no IP assets). */
export const CATALOG: CosmeticItem[] = [
  // Hats
  {
    id: 'hat-soft-cap',
    name: 'Soft Cap',
    slot: 'hat',
    price: 40,
    tint: 0x5c6b58,
    style: 'cap',
    blurb: 'Low cedar brim for shady walks.',
  },
  {
    id: 'hat-knit-beanie',
    name: 'Knit Beanie',
    slot: 'hat',
    price: 55,
    tint: 0xb86b4a,
    style: 'beanie',
    blurb: 'Warm coil for cool evenings.',
  },
  {
    id: 'hat-wide-brim',
    name: 'Wide Brim',
    slot: 'hat',
    price: 80,
    tint: 0xd2a76a,
    style: 'brim',
    blurb: 'Sun-shade disc with a soft crown.',
  },
  {
    id: 'hat-tall-cone',
    name: 'Tall Cone',
    slot: 'hat',
    price: 95,
    tint: 0x6e7f9a,
    style: 'cone',
    blurb: 'Playful point for the clearing.',
  },
  // Clothes
  {
    id: 'clothes-cedar-tee',
    name: 'Cedar Tee',
    slot: 'clothes',
    price: 60,
    tint: 0x8a6a4a,
    style: 'tee',
    blurb: 'Simple torso tint in warm wood.',
  },
  {
    id: 'clothes-sage-tunic',
    name: 'Sage Tunic',
    slot: 'clothes',
    price: 85,
    tint: 0x7f9e86,
    style: 'tunic',
    blurb: 'Longer soft body drape.',
  },
  {
    id: 'clothes-amber-vest',
    name: 'Amber Vest',
    slot: 'clothes',
    price: 110,
    tint: 0xd2a76a,
    style: 'vest',
    blurb: 'Layered torso with a lighter panel.',
  },
  {
    id: 'clothes-charcoal-wrap',
    name: 'Charcoal Wrap',
    slot: 'clothes',
    price: 130,
    tint: 0x3a3834,
    style: 'wrap',
    blurb: 'Deep wrap with a soft collar band.',
  },
  // Shoes
  {
    id: 'shoes-trail-boots',
    name: 'Trail Boots',
    slot: 'shoes',
    price: 50,
    tint: 0x5a4030,
    style: 'boots',
    blurb: 'Sturdy soles for the dirt ring.',
  },
  {
    id: 'shoes-soft-slippers',
    name: 'Soft Slippers',
    slot: 'shoes',
    price: 35,
    tint: 0xc4a882,
    style: 'slippers',
    blurb: 'Quiet pads for close chats.',
  },
  {
    id: 'shoes-bright-kicks',
    name: 'Bright Kicks',
    slot: 'shoes',
    price: 75,
    tint: 0xe8c56a,
    style: 'kicks',
    blurb: 'Sunny low sneakers.',
  },
  {
    id: 'shoes-high-tops',
    name: 'High Tops',
    slot: 'shoes',
    price: 90,
    tint: 0x4a5f78,
    style: 'high',
    blurb: 'Taller ankle wraps.',
  },
];

const byId = new Map(CATALOG.map((item) => [item.id, item]));

export function getItem(id: string): CosmeticItem | undefined {
  return byId.get(id);
}

export function itemsForSlot(slot: CosmeticSlot): CosmeticItem[] {
  return CATALOG.filter((item) => item.slot === slot);
}

export const SLOT_LABELS: Record<CosmeticSlot, string> = {
  hat: 'Hat',
  clothes: 'Clothes',
  shoes: 'Shoes',
};
