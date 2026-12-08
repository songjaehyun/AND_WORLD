export type MoveAxes = { x: number; y: number };

const pressed = new Set<string>();

/** Virtual stick axes in the same space as WASD (−1…1). */
let virtualAxes: MoveAxes = { x: 0, y: 0 };

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || el.isContentEditable;
}

export function wireMovementKeys(): () => void {
  const onDown = (ev: KeyboardEvent) => {
    if (isTypingTarget(ev.target)) return;
    pressed.add(ev.code);
  };
  const onUp = (ev: KeyboardEvent) => {
    pressed.delete(ev.code);
  };
  const onBlur = () => {
    pressed.clear();
    clearVirtualMoveAxes();
  };

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', onBlur);

  return () => {
    window.removeEventListener('keydown', onDown);
    window.removeEventListener('keyup', onUp);
    window.removeEventListener('blur', onBlur);
    pressed.clear();
    clearVirtualMoveAxes();
  };
}

/** Feed analog / touch stick into the shared movement reader (WASD space). */
export function setVirtualMoveAxes(x: number, y: number): void {
  virtualAxes = {
    x: clampAxis(x),
    y: clampAxis(y),
  };
}

export function clearVirtualMoveAxes(): void {
  virtualAxes = { x: 0, y: 0 };
}

export function readMoveAxes(paused: boolean): MoveAxes {
  if (paused) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  if (pressed.has('ArrowLeft') || pressed.has('KeyA')) x -= 1;
  if (pressed.has('ArrowRight') || pressed.has('KeyD')) x += 1;
  if (pressed.has('ArrowUp') || pressed.has('KeyW')) y -= 1;
  if (pressed.has('ArrowDown') || pressed.has('KeyS')) y += 1;
  x = clampAxis(x + virtualAxes.x);
  y = clampAxis(y + virtualAxes.y);
  return { x, y };
}

/** Clear held keys / stick when chat takes focus so movement does not stick. */
export function clearMovementKeys(): void {
  pressed.clear();
  clearVirtualMoveAxes();
}

function clampAxis(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.max(-1, Math.min(1, v));
}
