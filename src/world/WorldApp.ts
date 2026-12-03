import * as THREE from 'three';
import {
  CHAT_PROXIMITY_RADIUS,
  type ChatClient,
  type ChatMessage,
} from '../net/chatTypes';
import { filterNearbyChat } from '../net/proximity';
import type { PlayerState, PresenceClient } from '../net/types';
import {
  isChatInputFocused,
  onChatFocusChange,
  renderChatLog,
} from '../ui/chatDock';
import {
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SPAWN,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import type { EquippedLoadout } from '../economy/types';
import { emptyLoadout } from '../economy/types';
import {
  animateCharacterWalk,
  applyLoadout,
  createCharacter,
  loadoutKey,
  setCharacterWorldPos,
  type CharacterRig,
} from './createCharacter';
import { createEnvironment } from './createEnvironment';
import {
  clearMovementKeys,
  readMoveAxes,
  wireMovementKeys,
} from './input';
import { WorldOverlays } from './overlays';
import { isEconomyPanelOpen } from '../ui/economyPanels';

type RemoteRig = {
  character: CharacterRig;
  target: { x: number; z: number };
  name: string;
  color: number;
  loadoutKey: string;
};

export class WorldApp {
  private presence: PresenceClient;
  private chat: ChatClient;
  private displayName: string;

  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private lastFrameMs = performance.now();
  private overlays: WorldOverlays;

  private local: CharacterRig | null = null;
  private localPos = { x: SPAWN.x, z: SPAWN.y };
  private remotes = new Map<string, RemoteRig>();
  private players: PlayerState[] = [];
  private rawMessages: ChatMessage[] = [];
  private bubbleExpiry = new Map<string, number>();
  private bubbleSender = new Map<string, string>();

  private proximityRing: THREE.Mesh;
  private proximityAlpha = 0;
  private proximityTarget = 0;

  private lastSent = { x: SPAWN.x, y: SPAWN.y };
  private publishAccumulator = 0;
  private chatFocused = false;
  private windTargets: THREE.Object3D[] = [];
  private windTime = 0;

  private unsubPlayers: (() => void) | null = null;
  private unsubChat: (() => void) | null = null;
  private unsubFocus: (() => void) | null = null;
  private unsubKeys: (() => void) | null = null;
  private raf = 0;
  private running = false;

  constructor(
    container: HTMLElement,
    presence: PresenceClient,
    chat: ChatClient,
    displayName: string,
  ) {
    this.container = container;
    this.presence = presence;
    this.chat = chat;
    this.displayName = displayName;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      48,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      1,
      4000,
    );
    this.camera.position.set(SPAWN.x, 220, SPAWN.y + 260);

    this.overlays = new WorldOverlays(container);

    const env = createEnvironment(this.scene);
    this.windTargets = env.windTargets;

    const ringGeo = new THREE.RingGeometry(
      CHAT_PROXIMITY_RADIUS - 3,
      CHAT_PROXIMITY_RADIUS,
      64,
    );
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x7a9e8e,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.proximityRing = new THREE.Mesh(ringGeo, ringMat);
    this.proximityRing.rotation.x = -Math.PI / 2;
    this.proximityRing.position.y = 0.6;
    this.scene.add(this.proximityRing);
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    this.unsubKeys = wireMovementKeys();
    this.unsubFocus = onChatFocusChange((focused) => {
      this.chatFocused = focused;
      this.proximityTarget = focused ? 0.55 : 0;
      if (focused) clearMovementKeys();
    });

    this.unsubPlayers = this.presence.subscribe((players) => {
      this.players = players;
      const me = players.find((p) => p.isSelf) ?? players[0];
      if (me && !this.local) this.spawnLocal(me);
      else if (me && this.local) {
        applyLoadout(this.local, me.equipped ?? emptyLoadout());
      }
      this.syncRemotes(players);
      this.refreshNearbyChat();
    });

    this.unsubChat = this.chat.subscribe((messages) => {
      this.rawMessages = messages;
      this.refreshNearbyChat();
    });

    window.addEventListener('resize', this.onResize);
    this.lastFrameMs = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  sendChat(text: string): void {
    if (!this.local) return;
    void this.chat.send(
      text,
      { x: this.localPos.x, y: this.localPos.z },
      this.displayName,
    );
  }

  /** Apply local wardrobe equip and publish to presence. */
  setLocalLoadout(equipped: EquippedLoadout): void {
    if (this.local) applyLoadout(this.local, equipped);
    this.presence.publishLoadout(equipped);
  }

  private spawnLocal(me: PlayerState): void {
    const equipped = me.equipped ?? emptyLoadout();
    this.local = createCharacter(me.color, me.name, equipped);
    this.localPos = { x: me.x, z: me.y };
    setCharacterWorldPos(this.local, me.x, me.y);
    this.scene.add(this.local.root);
    this.lastSent = { x: me.x, y: me.y };
    this.displayName = me.name;
    this.camera.position.set(me.x, 220, me.y + 260);
  }

  private syncRemotes(players: PlayerState[]): void {
    const others = players.filter((p) => !p.isSelf);
    const seen = new Set<string>();

    for (const p of others) {
      seen.add(p.id);
      const equipped = p.equipped ?? emptyLoadout();
      const key = loadoutKey(equipped);
      let rig = this.remotes.get(p.id);
      if (!rig) {
        const character = createCharacter(p.color, p.name, equipped);
        setCharacterWorldPos(character, p.x, p.y);
        this.scene.add(character.root);
        rig = {
          character,
          target: { x: p.x, z: p.y },
          name: p.name,
          color: p.color,
          loadoutKey: key,
        };
        this.remotes.set(p.id, rig);
      } else if (rig.loadoutKey !== key) {
        applyLoadout(rig.character, equipped);
        rig.loadoutKey = key;
      }
      rig.target.x = p.x;
      rig.target.z = p.y;
      rig.name = p.name;
    }

    for (const [id, rig] of this.remotes) {
      if (!seen.has(id)) {
        this.scene.remove(rig.character.root);
        this.remotes.delete(id);
      }
    }
  }

  private refreshNearbyChat(): void {
    const listener = this.local
      ? { x: this.localPos.x, y: this.localPos.z }
      : null;
    const nearby = filterNearbyChat(
      this.rawMessages,
      this.presence.selfId,
      listener,
      this.players,
    );
    renderChatLog(nearby, this.presence.selfId);
    this.syncBubbles(nearby);
  }

  private syncBubbles(nearby: ChatMessage[]): void {
    const latestBySender = new Map<string, ChatMessage>();
    for (const msg of nearby) {
      const existing = latestBySender.get(msg.senderId);
      if (!existing || msg.createdAt >= existing.createdAt) {
        latestBySender.set(msg.senderId, msg);
      }
    }

    this.bubbleExpiry.clear();
    this.bubbleSender.clear();
    for (const msg of latestBySender.values()) {
      this.overlays.upsertBubble(msg.id, msg.text);
      this.bubbleExpiry.set(msg.id, msg.expiresAt);
      this.bubbleSender.set(msg.id, msg.senderId);
    }
  }

  private anchorForSender(senderId: string): THREE.Vector3 | null {
    if (senderId === this.presence.selfId && this.local) {
      const p = new THREE.Vector3();
      this.local.bubbleAnchor.getWorldPosition(p);
      return p;
    }
    const remote = this.remotes.get(senderId);
    if (remote) {
      const p = new THREE.Vector3();
      remote.character.bubbleAnchor.getWorldPosition(p);
      return p;
    }
    const player = this.players.find((p) => p.id === senderId);
    if (player) return new THREE.Vector3(player.x, 64, player.y);
    return null;
  }

  private frame = (): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const now = performance.now();
    const dt = Math.min((now - this.lastFrameMs) / 1000, 0.05);
    this.lastFrameMs = now;
    this.windTime += dt;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number): void {
    // Canopy sway
    for (let i = 0; i < this.windTargets.length; i++) {
      const t = this.windTargets[i]!;
      t.rotation.z = Math.sin(this.windTime * 0.7 + i * 0.4) * 0.04;
      t.rotation.x = Math.cos(this.windTime * 0.55 + i * 0.3) * 0.025;
    }

    if (!this.local) return;

    const typing =
      this.chatFocused || isChatInputFocused() || isEconomyPanelOpen();
    const axes = readMoveAxes(typing);
    let vx = axes.x;
    let vz = axes.y;
    let moving = false;

    if (vx !== 0 || vz !== 0) {
      const len = Math.hypot(vx, vz) || 1;
      vx /= len;
      vz /= len;
      const dist = PLAYER_SPEED * dt;
      this.localPos.x = clamp(
        this.localPos.x + vx * dist,
        PLAYER_RADIUS,
        WORLD_WIDTH - PLAYER_RADIUS,
      );
      this.localPos.z = clamp(
        this.localPos.z + vz * dist,
        PLAYER_RADIUS,
        WORLD_HEIGHT - PLAYER_RADIUS,
      );
      moving = true;
      this.refreshNearbyChat();
    }

    setCharacterWorldPos(this.local, this.localPos.x, this.localPos.z);
    animateCharacterWalk(this.local, moving, vx, vz, dt);

    // Camera follow — soft third-person
    const desired = new THREE.Vector3(
      this.localPos.x,
      210,
      this.localPos.z + 250,
    );
    this.camera.position.lerp(desired, 1 - Math.exp(-3.2 * dt));
    const look = new THREE.Vector3(
      this.localPos.x,
      28,
      this.localPos.z - 20,
    );
    this.camera.lookAt(look);

    // Proximity ring fade
    this.proximityAlpha +=
      (this.proximityTarget - this.proximityAlpha) * Math.min(1, dt * 6);
    const ringMat = this.proximityRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = this.proximityAlpha;
    this.proximityRing.position.x = this.localPos.x;
    this.proximityRing.position.z = this.localPos.z;
    // Gentle pulse while visible
    if (this.proximityAlpha > 0.01) {
      const pulse = 1 + Math.sin(this.windTime * 2.2) * 0.015;
      this.proximityRing.scale.set(pulse, pulse, pulse);
    }

    this.publishAccumulator += dt * 1000;
    const distFromLast = Math.hypot(
      this.lastSent.x - this.localPos.x,
      this.lastSent.y - this.localPos.z,
    );
    if (this.publishAccumulator >= 80 || distFromLast > 6) {
      this.publishAccumulator = 0;
      this.lastSent = { x: this.localPos.x, y: this.localPos.z };
      this.presence.publishPosition(this.localPos.x, this.localPos.z);
    }

    const lerpT = 1 - Math.exp(-8 * dt);
    for (const rig of this.remotes.values()) {
      const cur = rig.character.root.position;
      const nx = cur.x + (rig.target.x - cur.x) * lerpT;
      const nz = cur.z + (rig.target.z - cur.z) * lerpT;
      const dx = rig.target.x - cur.x;
      const dz = rig.target.z - cur.z;
      const remoteMoving = Math.hypot(dx, dz) > 0.4;
      setCharacterWorldPos(rig.character, nx, nz);
      animateCharacterWalk(
        rig.character,
        remoteMoving,
        remoteMoving ? dx : 0,
        remoteMoving ? dz : 0,
        dt,
      );
    }

    // Soft refresh so walk-away drops distant speech
    if (Math.floor(this.windTime * 4) !== Math.floor((this.windTime - dt) * 4)) {
      this.refreshNearbyChat();
    }

    this.projectOverlays();
  }

  private projectOverlays(): void {
    const keep = new Set<string>();
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;

    if (this.local) {
      const me = this.players.find((p) => p.isSelf);
      const name = me?.name ?? this.displayName;
      this.overlays.upsertLabel(this.presence.selfId, `${name} (you)`, true);
      keep.add(`label:${this.presence.selfId}`);
      const lp = new THREE.Vector3();
      this.local.labelAnchor.getWorldPosition(lp);
      this.overlays.setWorldPos(
        `label:${this.presence.selfId}`,
        lp.x,
        lp.y,
        lp.z,
      );
    }

    for (const [id, rig] of this.remotes) {
      this.overlays.upsertLabel(id, rig.name, false);
      keep.add(`label:${id}`);
      const p = new THREE.Vector3();
      rig.character.labelAnchor.getWorldPosition(p);
      this.overlays.setWorldPos(`label:${id}`, p.x, p.y, p.z);
    }

    for (const msgId of this.bubbleExpiry.keys()) {
      keep.add(`bubble:${msgId}`);
      const senderId = this.bubbleSender.get(msgId);
      if (!senderId) continue;
      const anchor = this.anchorForSender(senderId);
      if (!anchor) continue;
      this.overlays.setWorldPos(`bubble:${msgId}`, anchor.x, anchor.y, anchor.z);
    }

    this.overlays.retain(keep);
    this.overlays.project(this.camera, w, h, Date.now(), this.bubbleExpiry);
  }

  private onResize = (): void => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.unsubPlayers?.();
    this.unsubChat?.();
    this.unsubFocus?.();
    this.unsubKeys?.();
    this.overlays.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
