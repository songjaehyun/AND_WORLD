import {
  generateSajuReading,
  type SajuBirthInput,
  type SajuCalendar,
  type SajuGender,
} from '../world/sajuReading';

type PanelOpts = {
  onClose: () => void;
};

let root: HTMLElement | null = null;
let active: PanelOpts | null = null;

function ensureRoot(): HTMLElement {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'saju-panel';
  root.className = 'saju-panel';
  root.hidden = true;
  root.innerHTML = `
    <div class="saju-panel__card" role="dialog" aria-modal="true" aria-labelledby="saju-panel-title">
      <header class="saju-panel__header">
        <h2 id="saju-panel-title" class="saju-panel__title">사주 이야기</h2>
        <p class="saju-panel__sub">생년월일을 알려주시면 만세력으로 네 기둥을 풀고, 재미 해석을 덧붙일게요.</p>
        <p class="saju-panel__privacy" role="note">
          생년월일·출생 시간·성별은 개인·민감 정보에 가깝습니다.
          <strong>해당 정보는 저장되지 않습니다.</strong>
          이 기기에서만 사주를 계산한 뒤 바로 버려요.
        </p>
      </header>
      <form id="saju-form" class="saju-panel__form">
        <label class="saju-panel__field">
          <span>달력 <em>*</em></span>
          <select id="saju-calendar" name="calendar">
            <option value="solar" selected>양력</option>
            <option value="lunar">음력</option>
          </select>
        </label>
        <label id="saju-leap-wrap" class="saju-panel__field saju-panel__field--check" hidden>
          <span>
            <input id="saju-leap" name="isLeapMonth" type="checkbox" />
            윤달
          </span>
        </label>
        <label class="saju-panel__field">
          <span>생년월일 <em>*</em></span>
          <input id="saju-date" name="birthDate" type="date" required min="1800-01-01" max="2100-12-31" />
        </label>
        <label class="saju-panel__field">
          <span>출생 시간 <small>(선택 · 없으면 정오 참고)</small></span>
          <input id="saju-time" name="birthTime" type="time" />
        </label>
        <label class="saju-panel__field">
          <span>성별 <small>(선택)</small></span>
          <select id="saju-gender" name="gender">
            <option value="unknown">선택 안 함</option>
            <option value="female">여성</option>
            <option value="male">남성</option>
            <option value="other">기타</option>
          </select>
        </label>
        <p id="saju-error" class="saju-panel__error" hidden></p>
        <div class="saju-panel__actions">
          <button type="submit" class="saju-panel__go">사주 보기</button>
          <button type="button" data-saju-close class="saju-panel__close">닫기</button>
        </div>
      </form>
      <div id="saju-result" class="saju-panel__result" hidden>
        <h3 id="saju-result-title" class="saju-panel__result-title"></h3>
        <div id="saju-result-pillars" class="saju-panel__pillars" aria-label="사주 네 기둥"></div>
        <div id="saju-result-body" class="saju-panel__body"></div>
        <p id="saju-result-tip" class="saju-panel__tip"></p>
        <p id="saju-result-disclaimer" class="saju-panel__disclaimer"></p>
        <div class="saju-panel__actions">
          <button type="button" data-saju-again class="saju-panel__go">다시 입력</button>
          <button type="button" data-saju-close class="saju-panel__close">닫기</button>
        </div>
      </div>
    </div>
  `;
  document.querySelector('#shell')?.appendChild(root);

  root.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-saju-close],[data-saju-again]',
    );
    if (!t || !root) return;
    if (t.hasAttribute('data-saju-close')) {
      hideSajuPanel();
      return;
    }
    if (t.hasAttribute('data-saju-again')) {
      showForm();
    }
  });

  root.querySelector('#saju-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    runReading();
  });

  root.querySelector('#saju-calendar')?.addEventListener('change', () => {
    syncLeapVisibility();
  });

  root.addEventListener('keydown', (ev) => {
    if (!active) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      hideSajuPanel();
    }
  });

  return root;
}

function syncLeapVisibility(): void {
  const el = ensureRoot();
  const cal = el.querySelector<HTMLSelectElement>('#saju-calendar')?.value;
  const wrap = el.querySelector<HTMLElement>('#saju-leap-wrap');
  if (!wrap) return;
  const lunar = cal === 'lunar';
  wrap.hidden = !lunar;
  if (!lunar) {
    const leap = el.querySelector<HTMLInputElement>('#saju-leap');
    if (leap) leap.checked = false;
  }
}

function showForm(): void {
  const el = ensureRoot();
  const form = el.querySelector<HTMLElement>('#saju-form');
  const result = el.querySelector<HTMLElement>('#saju-result');
  if (form) form.hidden = false;
  if (result) result.hidden = true;
  clearError();
  syncLeapVisibility();
  el.querySelector<HTMLInputElement>('#saju-date')?.focus();
}

function clearError(): void {
  const err = root?.querySelector<HTMLElement>('#saju-error');
  if (!err) return;
  err.textContent = '';
  err.hidden = true;
}

function setError(text: string): void {
  const err = root?.querySelector<HTMLElement>('#saju-error');
  if (!err) return;
  err.textContent = text;
  err.hidden = false;
}

function renderPillars(container: HTMLElement, pillars: {
  year: string;
  month: string;
  day: string;
  hour: string;
}): void {
  container.replaceChildren();
  const rows: Array<[string, string]> = [
    ['연', pillars.year],
    ['월', pillars.month],
    ['일', pillars.day],
    ['시', pillars.hour],
  ];
  for (const [label, value] of rows) {
    const cell = document.createElement('div');
    cell.className = 'saju-panel__pillar';
    const lab = document.createElement('span');
    lab.className = 'saju-panel__pillar-label';
    lab.textContent = label;
    const val = document.createElement('span');
    val.className = 'saju-panel__pillar-value';
    val.textContent = value;
    cell.append(lab, val);
    container.appendChild(cell);
  }
}

function runReading(): void {
  const el = ensureRoot();
  const date = el.querySelector<HTMLInputElement>('#saju-date')?.value ?? '';
  const time = el.querySelector<HTMLInputElement>('#saju-time')?.value ?? '';
  const calendarRaw =
    el.querySelector<HTMLSelectElement>('#saju-calendar')?.value ?? 'solar';
  const calendar: SajuCalendar =
    calendarRaw === 'lunar' ? 'lunar' : 'solar';
  const isLeapMonth =
    calendar === 'lunar' &&
    Boolean(el.querySelector<HTMLInputElement>('#saju-leap')?.checked);
  const genderRaw =
    el.querySelector<HTMLSelectElement>('#saju-gender')?.value ?? 'unknown';
  const gender = (
    ['unknown', 'female', 'male', 'other'].includes(genderRaw)
      ? genderRaw
      : 'unknown'
  ) as SajuGender;

  const input: SajuBirthInput = {
    birthDate: date,
    birthTime: time || undefined,
    gender,
    calendar,
    isLeapMonth,
  };
  const reading = generateSajuReading(input);
  if ('error' in reading) {
    setError(reading.error);
    return;
  }
  clearError();

  const form = el.querySelector<HTMLElement>('#saju-form');
  const result = el.querySelector<HTMLElement>('#saju-result');
  if (form) form.hidden = true;
  if (result) result.hidden = false;

  const title = el.querySelector('#saju-result-title');
  const pillars = el.querySelector<HTMLElement>('#saju-result-pillars');
  const body = el.querySelector('#saju-result-body');
  const tip = el.querySelector('#saju-result-tip');
  const disclaimer = el.querySelector('#saju-result-disclaimer');
  if (title) title.textContent = reading.title;
  if (pillars) renderPillars(pillars, reading.pillars);
  if (body) {
    body.innerHTML = '';
    for (const line of reading.body) {
      const p = document.createElement('p');
      p.textContent = line;
      body.appendChild(p);
    }
  }
  if (tip) tip.textContent = reading.tip;
  if (disclaimer) disclaimer.textContent = reading.disclaimer;
}

export function isSajuPanelOpen(): boolean {
  return active !== null;
}

export function showSajuPanel(opts: PanelOpts): void {
  const el = ensureRoot();
  active = opts;
  showForm();
  const dateInput = el.querySelector<HTMLInputElement>('#saju-date');
  if (dateInput && !dateInput.value) {
    dateInput.value = '1995-06-15';
  }
  const timeInput = el.querySelector<HTMLInputElement>('#saju-time');
  if (timeInput) timeInput.value = '';
  const gender = el.querySelector<HTMLSelectElement>('#saju-gender');
  if (gender) gender.value = 'unknown';
  const calendar = el.querySelector<HTMLSelectElement>('#saju-calendar');
  if (calendar) calendar.value = 'solar';
  const leap = el.querySelector<HTMLInputElement>('#saju-leap');
  if (leap) leap.checked = false;
  syncLeapVisibility();
  el.hidden = false;
  el.classList.add('is-visible');
  dateInput?.focus();
}

export function hideSajuPanel(): void {
  const opts = active;
  active = null;
  if (!root) return;
  root.hidden = true;
  root.classList.remove('is-visible');
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && root.contains(focused)) {
    focused.blur();
  }
  opts?.onClose();
}
