export type MoveAxes = { x: number; y: number };

const pressed = new Set<string>();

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
  const onBlur = () => pressed.clear();

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', onBlur);

  return () => {
    window.removeEventListener('keydown', onDown);
    window.removeEventListener('keyup', onUp);
    window.removeEventListener('blur', onBlur);
    pressed.clear();
  };
}

export function readMoveAxes(paused: boolean): MoveAxes {
  if (paused) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  if (pressed.has('ArrowLeft') || pressed.has('KeyA')) x -= 1;
  if (pressed.has('ArrowRight') || pressed.has('KeyD')) x += 1;
  if (pressed.has('ArrowUp') || pressed.has('KeyW')) y -= 1;
  if (pressed.has('ArrowDown') || pressed.has('KeyS')) y += 1;
  return { x, y };
}

/** Clear held keys when chat takes focus so WASD do not stick. */
export function clearMovementKeys(): void {
  pressed.clear();
}
