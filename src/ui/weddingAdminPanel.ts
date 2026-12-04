import type { CodedRoomStore } from '../rooms/types';
import { ROOM_CAPS, ROOM_TTL_MS } from '../rooms/types';

let store: CodedRoomStore | null = null;
let uid = '';
let open = false;

export function wireWeddingAdminPanel(
  codedRooms: CodedRoomStore,
  adminUid: string,
): () => void {
  store = codedRooms;
  uid = adminUid;

  const btn = document.querySelector<HTMLButtonElement>('#wedding-codes-btn');
  const close = document.querySelector<HTMLButtonElement>('#wedding-codes-close');
  const createBtn = document.querySelector<HTMLButtonElement>(
    '#wedding-code-create',
  );
  const customInput = document.querySelector<HTMLInputElement>(
    '#wedding-code-custom',
  );

  btn?.classList.add('is-visible');
  btn?.removeAttribute('hidden');

  const onOpen = () => void openPanel();
  const onClose = () => closePanel();
  const onCreate = () => void createCode();

  btn?.addEventListener('click', onOpen);
  close?.addEventListener('click', onClose);
  createBtn?.addEventListener('click', onCreate);
  customInput?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      void createCode();
    }
  });

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && open) {
      ev.preventDefault();
      closePanel();
    }
  };
  window.addEventListener('keydown', onKey);

  return () => {
    window.removeEventListener('keydown', onKey);
    btn?.removeEventListener('click', onOpen);
    close?.removeEventListener('click', onClose);
    createBtn?.removeEventListener('click', onCreate);
    btn?.classList.remove('is-visible');
    btn?.setAttribute('hidden', '');
    closePanel();
    store = null;
  };
}

export function isWeddingAdminPanelOpen(): boolean {
  return open;
}

async function openPanel(): Promise<void> {
  open = true;
  document.querySelector('#wedding-codes-panel')?.classList.add('is-open');
  await refreshList();
}

function closePanel(): void {
  open = false;
  document.querySelector('#wedding-codes-panel')?.classList.remove('is-open');
  setStatus('');
}

async function createCode(): Promise<void> {
  if (!store) return;
  const custom =
    document.querySelector<HTMLInputElement>('#wedding-code-custom')?.value ??
    '';
  setStatus('코드 생성 중…');
  const result = await store.createWedding(uid, custom || undefined);
  if (!result.ok) {
    setStatus(result.reason);
    return;
  }
  const input = document.querySelector<HTMLInputElement>('#wedding-code-custom');
  if (input) input.value = '';
  setStatus(`생성됨: ${result.room.code} (1시간 후 만료)`);
  await refreshList();
}

async function refreshList(): Promise<void> {
  const list = document.querySelector<HTMLElement>('#wedding-codes-list');
  if (!list || !store) return;
  const rooms = await store.list('wedding');
  list.innerHTML = '';
  const meta = document.querySelector<HTMLElement>('#wedding-codes-meta');
  if (meta) {
    meta.textContent = `활성 ${rooms.length} / ${ROOM_CAPS.wedding} · TTL ${Math.round(ROOM_TTL_MS.wedding / 60000)}분`;
  }
  if (rooms.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'panel-status';
    empty.textContent = '아직 활성 결혼식장 코드가 없습니다.';
    list.appendChild(empty);
    return;
  }
  for (const room of rooms) {
    const row = document.createElement('div');
    row.className = 'wedding-code-row';
    const remainMin = Math.max(0, Math.ceil((room.expiresAt - Date.now()) / 60000));
    row.innerHTML = `
      <strong class="wedding-code-row__code">${room.code}</strong>
      <span class="wedding-code-row__ttl">약 ${remainMin}분 남음</span>
      <button type="button" class="linkish" data-copy="${room.code}">복사</button>
    `;
    row.querySelector('button')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(room.code);
        setStatus(`복사됨: ${room.code}`);
      } catch {
        setStatus(`코드: ${room.code}`);
      }
    });
    list.appendChild(row);
  }
}

function setStatus(text: string): void {
  const el = document.querySelector<HTMLElement>('#wedding-codes-status');
  if (el) el.textContent = text;
}
