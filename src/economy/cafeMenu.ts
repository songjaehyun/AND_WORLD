/** Cheap cafe drinks — consumable flavor only (no inventory). */

export type CafeDrink = {
  id: string;
  name: string;
  price: number;
  blurb: string;
  /** Short toast after purchase. */
  sip: string;
};

export const CAFE_DRINKS: CafeDrink[] = [
  {
    id: 'drink-americano',
    name: '아메리카노',
    price: 5,
    blurb: '깔끔한 기본 커피.',
    sip: '아메리카노를 마셨어요. 살짝 정신이 맑아진 기분!',
  },
  {
    id: 'drink-cafe-latte',
    name: '카페라떼',
    price: 8,
    blurb: '부드러운 우유 커피.',
    sip: '카페라떼를 홀짝였어요. 따뜻하고 포근해요.',
  },
  {
    id: 'drink-cappuccino',
    name: '카푸치노',
    price: 9,
    blurb: '거품이 풍성한 한 잔.',
    sip: '카푸치노의 거품이 입술을 간질여요.',
  },
  {
    id: 'drink-vanilla-latte',
    name: '바닐라 라떼',
    price: 10,
    blurb: '달콤한 바닐라 향.',
    sip: '바닐라 라떼가 달콤하게 퍼져요.',
  },
  {
    id: 'drink-mocha',
    name: '카페모카',
    price: 12,
    blurb: '초코가 살짝 들어간 커피.',
    sip: '모카의 초코 향이 기분 좋게 감싸네요.',
  },
  {
    id: 'drink-cold-brew',
    name: '콜드브루',
    price: 11,
    blurb: '시원한 깊은 풍미.',
    sip: '콜드브루가 시원하게 내려가요.',
  },
  {
    id: 'drink-green-tea-latte',
    name: '말차 라떼',
    price: 10,
    blurb: '부드러운 녹차 라떼.',
    sip: '말차 라떼가 은은하게 남아요.',
  },
  {
    id: 'drink-hot-chocolate',
    name: '핫초코',
    price: 7,
    blurb: '달콤한 초코 음료.',
    sip: '핫초코로 마음이 포근해졌어요.',
  },
];

const byId = new Map(CAFE_DRINKS.map((d) => [d.id, d]));

export function getCafeDrink(id: string): CafeDrink | undefined {
  return byId.get(id);
}
