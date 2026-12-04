/** Client-side entertainment saju-style reading — not real astrology. */

export type SajuGender = 'unknown' | 'female' | 'male' | 'other';

export type SajuBirthInput = {
  /** YYYY-MM-DD */
  birthDate: string;
  /** HH:mm optional */
  birthTime?: string;
  gender?: SajuGender;
};

export type SajuReading = {
  title: string;
  pillarsLine: string;
  body: string[];
  tip: string;
  disclaimer: string;
};

const HEAVENLY = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'] as const;
const EARTHLY = [
  '자',
  '축',
  '인',
  '묘',
  '진',
  '사',
  '오',
  '미',
  '신',
  '유',
  '술',
  '해',
] as const;
const ELEMENTS = ['목', '화', '토', '금', '수'] as const;
const ANIMALS = [
  '쥐',
  '소',
  '호랑이',
  '토끼',
  '용',
  '뱀',
  '말',
  '양',
  '원숭이',
  '닭',
  '개',
  '돼지',
] as const;

const LUCK = [
  '가까운 곳에서 따뜻한 인연이 스며들 기운이 보여요.',
  '작은 선택이 큰 기분 전환으로 이어질 수 있어요.',
  '오늘은 천천히 걸어도 길이 열리는 흐름입니다.',
  '말 한마디가 행운의 열쇠가 될 수 있어요.',
  '예상치 못한 칭찬이 찾아올 조짐이 보입니다.',
  '정리하고 비우면 새 기운이 들어옵니다.',
];

const CAREER = [
  '일과 취미의 경계에서 반짝이는 아이디어가 날아다닙니다.',
  '집중력은 짧고 깊게 — 짧은 몰입이 성과로 이어져요.',
  '동료와의 호흡이 좋은 날. 함께하면 배가 됩니다.',
  '미뤄둔 작은 일을 처리하면 큰 숙제가 가벼워집니다.',
];

const LOVE = [
  '마음은 솔직할수록 빛이 납니다. 숨기지 마세요.',
  '가벼운 대화에서 깊은 공감이 피어날 수 있어요.',
  '자신을 돌보는 시간이 곧 좋은 인연의 밑거름입니다.',
  '오래된 인연이 새 얼굴로 반짝일 수도 있어요.',
];

const TIPS = [
  '따뜻한 차 한 잔과 함께 하루를 시작해 보세요.',
  '동쪽을 바라보며 짧게 심호흡을 해보세요.',
  '빨간 소품을 가까이 두면 기운이 생생해진대요 (재미로!).',
  '오늘 만난 사람 이름 석 자를 기억해 보세요.',
  '밤하늘보다 발밑의 길을 먼저 살피면 좋아요.',
];

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(arr: readonly T[], seed: number, salt: number): T {
  return arr[(seed + salt * 97) % arr.length]!;
}

function parseDate(iso: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m: mo, d };
}

function genderPhrase(g: SajuGender | undefined, seed: number): string {
  if (g === 'female') return pick(['부드러운 결', '단아한 기운', '은은한 빛'], seed, 3);
  if (g === 'male') return pick(['곧은 줄기', '단단한 결', '든든한 흐름'], seed, 4);
  if (g === 'other') return pick(['자유로운 결', '독특한 빛', '열린 기운'], seed, 5);
  return pick(['오묘한 결', '고요한 기운', '잔잔한 빛'], seed, 6);
}

/**
 * Build a fun, readable Korean saju-style blurb from birth fields.
 * Deterministic for the same inputs so re-reads feel consistent.
 */
export function generateSajuReading(input: SajuBirthInput): SajuReading | { error: string } {
  const parsed = parseDate(input.birthDate);
  if (!parsed) {
    return { error: '생년월일을 YYYY-MM-DD 형식으로 입력해 주세요.' };
  }

  const time = (input.birthTime ?? '').trim();
  if (time && !/^\d{1,2}:\d{2}$/.test(time)) {
    return { error: '출생 시간은 HH:MM 형식으로 입력하거나 비워 두세요.' };
  }

  const key = `${input.birthDate}|${time}|${input.gender ?? 'unknown'}`;
  const seed = hashString(key);

  const yearPillar =
    HEAVENLY[(parsed.y + seed) % HEAVENLY.length]! +
    EARTHLY[(parsed.y + seed * 3) % EARTHLY.length]!;
  const monthPillar =
    HEAVENLY[(parsed.m + seed) % HEAVENLY.length]! +
    EARTHLY[(parsed.m + seed * 5) % EARTHLY.length]!;
  const dayPillar =
    HEAVENLY[(parsed.d + seed) % HEAVENLY.length]! +
    EARTHLY[(parsed.d + seed * 7) % EARTHLY.length]!;
  const hourIdx = time
    ? (Number(time.split(':')[0]) + seed) % EARTHLY.length
    : (seed >> 4) % EARTHLY.length;
  const hourPillar =
    HEAVENLY[(hourIdx + seed) % HEAVENLY.length]! + EARTHLY[hourIdx]!;

  const element = pick(ELEMENTS, seed, 1);
  const animal = ANIMALS[(parsed.y - 4 + 1200) % 12]!;
  const vibe = genderPhrase(input.gender, seed);

  const timeNote = time
    ? `출생 시각 ${time}의 시주가 하루의 리듬을 살짝 비틀어 줍니다.`
    : '출생 시각을 모르셔도 괜찮아요 — 일주를 중심으로 가볍게 풀어 보았습니다.';

  const title = `${animal}띠 · ${element}의 ${vibe}`;
  const pillarsLine = `연 ${yearPillar} · 월 ${monthPillar} · 일 ${dayPillar} · 시 ${hourPillar}`;

  const body = [
    `${parsed.y}년 ${parsed.m}월 ${parsed.d}일생, ${animal}띠의 흐름이 느껴집니다.`,
    `사주 네 기둥을 재미로 펼치면 ${pillarsLine} — 오늘의 테마는 「${element}」예요.`,
    pick(LUCK, seed, 11),
    pick(CAREER, seed, 13),
    pick(LOVE, seed, 17),
    timeNote,
  ];

  return {
    title,
    pillarsLine,
    body,
    tip: `오늘의 작은 처방: ${pick(TIPS, seed, 19)}`,
    disclaimer:
      '※ 재미로 즐기는 오락용 사주 느낌 읽기입니다. 실제 점술·운세 상담이 아니에요.',
  };
}
