import type { CosmeticItem, CosmeticSlot } from './types';

/** Curated starter cosmetics — procedural tints/styles only (no IP assets). */
export const CATALOG: CosmeticItem[] = [
  // Hats
  {
    id: 'hat-soft-cap',
    name: '소프트 캡',
    slot: 'hat',
    price: 40,
    tint: 0x5c6b58,
    style: 'cap',
    blurb: '그늘진 산책용 낮은 챙.',
  },
  {
    id: 'hat-knit-beanie',
    name: '니트 비니',
    slot: 'hat',
    price: 55,
    tint: 0xb86b4a,
    style: 'beanie',
    blurb: '서늘한 저녁용 따뜻한 코일.',
  },
  {
    id: 'hat-wide-brim',
    name: '와이드 브림',
    slot: 'hat',
    price: 80,
    tint: 0xd2a76a,
    style: 'brim',
    blurb: '부드러운 크라운의 햇살 가리개.',
  },
  {
    id: 'hat-tall-cone',
    name: '톨 콘',
    slot: 'hat',
    price: 95,
    tint: 0x6e7f9a,
    style: 'cone',
    blurb: '광장용 장난스러운 뾰족 모자.',
  },
  // Clothes
  {
    id: 'clothes-cedar-tee',
    name: '시더 티',
    slot: 'clothes',
    price: 60,
    tint: 0x8a6a4a,
    style: 'tee',
    blurb: '따뜻한 나무색 단순 상의.',
  },
  {
    id: 'clothes-sage-tunic',
    name: '세이지 튜닉',
    slot: 'clothes',
    price: 85,
    tint: 0x7f9e86,
    style: 'tunic',
    blurb: '조금 긴 부드러운 드레이프.',
  },
  {
    id: 'clothes-amber-vest',
    name: '앰버 베스트',
    slot: 'clothes',
    price: 110,
    tint: 0xd2a76a,
    style: 'vest',
    blurb: '밝은 패널이 있는 레이어드 상의.',
  },
  {
    id: 'clothes-charcoal-wrap',
    name: '차콜 랩',
    slot: 'clothes',
    price: 130,
    tint: 0x3a3834,
    style: 'wrap',
    blurb: '부드러운 칼라 밴드의 깊은 랩.',
  },
  // Shoes
  {
    id: 'shoes-trail-boots',
    name: '트레일 부츠',
    slot: 'shoes',
    price: 50,
    tint: 0x5a4030,
    style: 'boots',
    blurb: '공원 길에 튼튼한 밑창.',
  },
  {
    id: 'shoes-soft-slippers',
    name: '소프트 슬리퍼',
    slot: 'shoes',
    price: 35,
    tint: 0xc4a882,
    style: 'slippers',
    blurb: '가까운 대화를 위한 조용한 발걸음.',
  },
  {
    id: 'shoes-bright-kicks',
    name: '브라이트 킥스',
    slot: 'shoes',
    price: 75,
    tint: 0xe8c56a,
    style: 'kicks',
    blurb: '햇살 같은 로우 스니커즈.',
  },
  {
    id: 'shoes-high-tops',
    name: '하이탑',
    slot: 'shoes',
    price: 90,
    tint: 0x4a5f78,
    style: 'high',
    blurb: '발목까지 감싸는 키 높은 슈즈.',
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
  hat: '모자',
  clothes: '옷',
  shoes: '신발',
};
