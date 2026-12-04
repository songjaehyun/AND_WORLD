/**
 * Saju reading: real four pillars via `manseryeok` (KASI-based),
 * plus friendly interpretive copy seeded from those pillars.
 */

import { calculateFourPillars, type FiveElement } from 'manseryeok';

export type SajuGender = 'unknown' | 'female' | 'male' | 'other';

export type SajuCalendar = 'solar' | 'lunar';

export type SajuBirthInput = {
  /** YYYY-MM-DD (solar or lunar calendar per `calendar`) */
  birthDate: string;
  /** HH:mm optional — when omitted, midday is used for 시주 only */
  birthTime?: string;
  gender?: SajuGender;
  /** Default solar (양력). */
  calendar?: SajuCalendar;
  /** Lunar leap month — only used when calendar is lunar. */
  isLeapMonth?: boolean;
};

export type SajuReading = {
  title: string;
  /** e.g. 연 을해 · 월 기묘 · 일 갑진 · 시 신미 */
  pillarsLine: string;
  pillars: {
    year: string;
    month: string;
    day: string;
    hour: string;
  };
  body: string[];
  tip: string;
  disclaimer: string;
};

const BRANCH_ANIMAL: Record<string, string> = {
  자: '쥐',
  축: '소',
  인: '호랑이',
  묘: '토끼',
  진: '용',
  사: '뱀',
  오: '말',
  미: '양',
  신: '원숭이',
  유: '닭',
  술: '개',
  해: '돼지',
};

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

const ELEMENT_BLURB: Record<FiveElement, string> = {
  목: '뻗어 나가는 목(木)의 기운',
  화: '환하게 피어오르는 화(火)의 기운',
  토: '중심에 머무르는 토(土)의 기운',
  금: '또렷하게 벼려진 금(金)의 기운',
  수: '깊고 유연한 수(水)의 기운',
};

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
  if (y < 1800 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

function parseTime(raw: string | undefined): {
  hour: number;
  minute: number;
  provided: boolean;
} | { error: string } {
  const time = (raw ?? '').trim();
  if (!time) return { hour: 12, minute: 0, provided: false };
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!m) return { error: '출생 시간은 HH:MM 형식으로 입력하거나 비워 두세요.' };
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return { error: '출생 시간이 올바르지 않아요.' };
  }
  return { hour, minute, provided: true };
}

function genderPhrase(g: SajuGender | undefined, seed: number): string {
  if (g === 'female') return pick(['부드러운 결', '단아한 기운', '은은한 빛'], seed, 3);
  if (g === 'male') return pick(['곧은 줄기', '단단한 결', '든든한 흐름'], seed, 4);
  if (g === 'other') return pick(['자유로운 결', '독특한 빛', '열린 기운'], seed, 5);
  return pick(['오묘한 결', '고요한 기운', '잔잔한 빛'], seed, 6);
}

function formatPillarsLine(p: {
  year: string;
  month: string;
  day: string;
  hour: string;
}): string {
  return `연 ${p.year} · 월 ${p.month} · 일 ${p.day} · 시 ${p.hour}`;
}

/**
 * Build a reading from birth fields.
 * Four pillars come from `manseryeok`; interpretive lines are entertainment copy
 * seeded from the real pillar strings so re-reads stay consistent.
 */
export function generateSajuReading(
  input: SajuBirthInput,
): SajuReading | { error: string } {
  const parsed = parseDate(input.birthDate);
  if (!parsed) {
    return { error: '생년월일을 YYYY-MM-DD 형식으로 입력해 주세요.' };
  }

  const time = parseTime(input.birthTime);
  if ('error' in time) return time;

  const calendar = input.calendar === 'lunar' ? 'lunar' : 'solar';
  const isLeapMonth = calendar === 'lunar' && Boolean(input.isLeapMonth);
  const gender =
    input.gender === 'female' || input.gender === 'male'
      ? input.gender
      : undefined;

  let pillars;
  try {
    pillars = calculateFourPillars({
      year: parsed.y,
      month: parsed.m,
      day: parsed.d,
      hour: time.hour,
      minute: time.minute,
      isLunar: calendar === 'lunar',
      isLeapMonth,
      gender,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '알 수 없는 오류';
    return { error: `만세력 계산에 실패했어요: ${msg}` };
  }

  const obj = pillars.toObject();
  const pillarsLine = formatPillarsLine(obj);
  const seed = hashString(
    `${obj.year}|${obj.month}|${obj.day}|${obj.hour}|${input.gender ?? 'unknown'}`,
  );

  const dayStemElement = pillars.dayElement.stem;
  const animal =
    BRANCH_ANIMAL[pillars.year.earthlyBranch] ?? pillars.year.earthlyBranch;
  const vibe = genderPhrase(input.gender, seed);
  const calLabel =
    calendar === 'lunar'
      ? isLeapMonth
        ? '음력(윤달)'
        : '음력'
      : '양력';

  const timeNote = time.provided
    ? `출생 시각 ${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')} 기준으로 시주까지 계산했어요.`
    : '출생 시각을 비워 두어 시주는 정오(12:00)로 참고 계산했어요. 시간이 있다면 다시 입력해 보세요.';

  const title = `${animal}띠 · ${ELEMENT_BLURB[dayStemElement]} · ${vibe}`;

  const body = [
    `${calLabel} ${parsed.y}년 ${parsed.m}월 ${parsed.d}일생 — 연지 ${pillars.year.earthlyBranch}(${animal}띠)의 흐름이 보여요.`,
    `만세력 사주 네 기둥: ${pillarsLine}`,
    `일간은 ${pillars.day.heavenlyStem}(${dayStemElement}) — ${ELEMENT_BLURB[dayStemElement]}이 중심이에요.`,
    pick(LUCK, seed, 11),
    pick(CAREER, seed, 13),
    pick(LOVE, seed, 17),
    timeNote,
  ];

  return {
    title,
    pillarsLine,
    pillars: obj,
    body,
    tip: `오늘의 작은 처방: ${pick(TIPS, seed, 19)}`,
    disclaimer:
      '※ 사주 네 기둥은 만세력(manseryeok · KASI 기반)으로 계산했고, 아래 풀이는 재미로 읽는 오락용 해석입니다. 실제 점술·운세 상담이 아니에요.',
  };
}
