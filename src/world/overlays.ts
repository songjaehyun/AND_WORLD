import * as THREE from 'three';

type OverlayKind = 'label' | 'bubble';

type OverlayItem = {
  el: HTMLElement;
  kind: OverlayKind;
  world: THREE.Vector3;
  visible: boolean;
};

export class WorldOverlays {
  private root: HTMLElement;
  private items = new Map<string, OverlayItem>();
  private projector = new THREE.Vector3();

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'world-overlays';
    this.root.setAttribute('aria-hidden', 'true');
    container.appendChild(this.root);
  }

  upsertLabel(id: string, text: string, isSelf: boolean): void {
    let item = this.items.get(`label:${id}`);
    if (!item) {
      const el = document.createElement('div');
      el.className = 'world-label';
      if (isSelf) el.classList.add('is-you');
      this.root.appendChild(el);
      item = {
        el,
        kind: 'label',
        world: new THREE.Vector3(),
        visible: true,
      };
      this.items.set(`label:${id}`, item);
    }
    item.el.textContent = text;
    item.el.classList.toggle('is-you', isSelf);
    item.visible = true;
  }

  upsertBubble(id: string, text: string): void {
    let item = this.items.get(`bubble:${id}`);
    if (!item) {
      const el = document.createElement('div');
      el.className = 'world-bubble';
      this.root.appendChild(el);
      item = {
        el,
        kind: 'bubble',
        world: new THREE.Vector3(),
        visible: true,
      };
      this.items.set(`bubble:${id}`, item);
      // Entrance motion
      el.animate(
        [
          { opacity: 0, transform: 'translate(-50%, -90%) scale(0.92)' },
          { opacity: 1, transform: 'translate(-50%, -100%) scale(1)' },
        ],
        { duration: 180, easing: 'ease-out', fill: 'forwards' },
      );
    }
    item.el.textContent = text.length > 42 ? `${text.slice(0, 41)}…` : text;
    item.visible = true;
  }

  setWorldPos(key: string, x: number, y: number, z: number): void {
    const item = this.items.get(key);
    if (!item) return;
    item.world.set(x, y, z);
  }

  retain(keys: Set<string>): void {
    for (const [id, item] of this.items) {
      if (!keys.has(id)) {
        item.el.remove();
        this.items.delete(id);
      }
    }
  }

  project(
    camera: THREE.Camera,
    width: number,
    height: number,
    now = Date.now(),
    bubbleExpiry?: Map<string, number>,
  ): void {
    for (const [id, item] of this.items) {
      this.projector.copy(item.world).project(camera);
      const onScreen =
        this.projector.z > -1 &&
        this.projector.z < 1 &&
        Math.abs(this.projector.x) <= 1.15 &&
        Math.abs(this.projector.y) <= 1.15;

      if (!onScreen || !item.visible) {
        item.el.style.opacity = '0';
        continue;
      }

      const sx = (this.projector.x * 0.5 + 0.5) * width;
      const sy = (-this.projector.y * 0.5 + 0.5) * height;
      item.el.style.left = `${sx}px`;
      item.el.style.top = `${sy}px`;

      if (item.kind === 'bubble' && bubbleExpiry) {
        const msgId = id.slice('bubble:'.length);
        const expiresAt = bubbleExpiry.get(msgId) ?? 0;
        const life = expiresAt - now;
        item.el.style.opacity = life < 900 ? String(Math.max(0, life / 900)) : '1';
      } else {
        item.el.style.opacity = '1';
      }
    }
  }

  dispose(): void {
    this.root.remove();
    this.items.clear();
  }
}
