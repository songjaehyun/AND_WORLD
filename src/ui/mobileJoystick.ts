import {
  clearVirtualMoveAxes,
  setVirtualMoveAxes,
} from '../world/input';

const DEADZONE = 0.15;
/** Max stick travel in CSS px (matches knob travel). */
const MAX_TRAVEL = 40;

function isInteractiveUi(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el?.closest) return false;
  return Boolean(
    el.closest(
      'input, textarea, button, select, a, label, .side-panel, .door-prompt, .saju-panel, .rewarded-ad-modal, .join-screen, .chat-dock, .economy-hud, .auth-form, .cafe-menu-panel, .sit-action',
    ),
  );
}

/**
 * Left virtual joystick for touch / coarse-pointer devices.
 * Feeds the same `readMoveAxes` path as WASD (no forked movement).
 */
export function wireMobileJoystick(mount: HTMLElement): () => void {
  const root = document.createElement('div');
  root.id = 'mobile-joystick';
  root.className = 'mobile-joystick';
  root.setAttribute('aria-label', '이동');
  root.innerHTML =
    '<div class="mobile-joystick__base" role="presentation">' +
    '<div class="mobile-joystick__knob"></div>' +
    '</div>';

  mount.appendChild(root);

  const base = root.querySelector<HTMLElement>('.mobile-joystick__base')!;
  const knob = root.querySelector<HTMLElement>('.mobile-joystick__knob')!;

  let pointerId: number | null = null;
  let originX = 0;
  let originY = 0;
  let touchArmed = false;

  const mqCoarse =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)')
      : null;

  const syncVisibility = () => {
    const coarse = mqCoarse?.matches ?? false;
    const show = coarse || touchArmed;
    root.classList.toggle('is-enabled', show);
    if (!show) {
      resetStick();
    }
  };

  const armTouchControls = () => {
    if (touchArmed) return;
    touchArmed = true;
    document.documentElement.classList.add('has-touch-controls');
    syncVisibility();
  };

  const applyAxes = (dx: number, dy: number) => {
    const dist = Math.hypot(dx, dy);
    let x = 0;
    let y = 0;
    if (dist > DEADZONE * MAX_TRAVEL) {
      const clamped = Math.min(dist, MAX_TRAVEL);
      const nx = (dx / dist) * clamped;
      const ny = (dy / dist) * clamped;
      x = nx / MAX_TRAVEL;
      y = ny / MAX_TRAVEL;
      knob.style.transform = `translate(${nx}px, ${ny}px)`;
      root.classList.add('is-active');
    } else {
      knob.style.transform = 'translate(0px, 0px)';
      root.classList.remove('is-active');
    }
    // Match WASD: x = strafe, y = forward/back (screen up = KeyW = negative y).
    setVirtualMoveAxes(x, y);
  };

  const resetStick = () => {
    pointerId = null;
    knob.style.transform = 'translate(0px, 0px)';
    root.classList.remove('is-active');
    clearVirtualMoveAxes();
  };

  const onPointerDown = (ev: PointerEvent) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (pointerId !== null) return;
    armTouchControls();
    pointerId = ev.pointerId;
    const rect = base.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
    base.setPointerCapture(ev.pointerId);
    applyAxes(ev.clientX - originX, ev.clientY - originY);
    ev.preventDefault();
    ev.stopPropagation();
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    applyAxes(ev.clientX - originX, ev.clientY - originY);
    ev.preventDefault();
    ev.stopPropagation();
  };

  const onPointerUp = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    try {
      base.releasePointerCapture(ev.pointerId);
    } catch {
      /* already released */
    }
    resetStick();
    ev.preventDefault();
    ev.stopPropagation();
  };

  const onDocTouchStart = (ev: TouchEvent) => {
    if (isInteractiveUi(ev.target)) return;
    armTouchControls();
  };

  const onMqChange = () => syncVisibility();

  base.addEventListener('pointerdown', onPointerDown);
  base.addEventListener('pointermove', onPointerMove);
  base.addEventListener('pointerup', onPointerUp);
  base.addEventListener('pointercancel', onPointerUp);
  base.addEventListener('lostpointercapture', () => {
    if (pointerId !== null) resetStick();
  });

  document.addEventListener('touchstart', onDocTouchStart, {
    passive: true,
    capture: true,
  });
  mqCoarse?.addEventListener?.('change', onMqChange);

  syncVisibility();

  return () => {
    base.removeEventListener('pointerdown', onPointerDown);
    base.removeEventListener('pointermove', onPointerMove);
    base.removeEventListener('pointerup', onPointerUp);
    base.removeEventListener('pointercancel', onPointerUp);
    document.removeEventListener('touchstart', onDocTouchStart, true);
    mqCoarse?.removeEventListener?.('change', onMqChange);
    document.documentElement.classList.remove('has-touch-controls');
    resetStick();
    root.remove();
  };
}
