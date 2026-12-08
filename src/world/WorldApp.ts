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
  hideDoorPrompt,
  isDoorPromptOpen,
  showCodeEntryPrompt,
  showDoorPrompt,
} from '../ui/doorPrompt';
import {
  hideSajuPanel,
  isSajuPanelOpen,
  showSajuPanel,
} from '../ui/sajuPanel';
import {
  hideCafeMenu,
  isCafeMenuOpen,
  showCafeMenu,
} from '../ui/cafeMenu';
import {
  hideSitAction,
  setSitAction,
  wireSitAction,
} from '../ui/sitAction';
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
  setCharacterSeated,
  setCharacterWorldPos,
  type CharacterRig,
} from './createCharacter';
import { createEnvironment } from './createEnvironment';
import { createInteriors } from './createInteriors';
import {
  clearMovementKeys,
  readMoveAxes,
  wireMovementKeys,
} from './input';
import { WorldOverlays } from './overlays';
import { isBlockingOverlayOpen } from '../ui/economyPanels';
import { wireMobileJoystick } from '../ui/mobileJoystick';
import { isWeddingAdminPanelOpen } from '../ui/weddingAdminPanel';
import type { CodedRoomStore } from '../rooms/types';
import { parseRoomKey, roomKeyFor, sameHangoutSpace } from '../rooms/types';
import {
  BUILDINGS,
  DEFAULT_SCENE,
  DOOR_TRIGGER_RADIUS,
  EXIT_TRIGGER_RADIUS,
  isOpenEnterBuilding,
  SAJU_NPC_TALK_RADIUS,
  SAJU_NPC_WORLD,
  SCENE_LABELS_KO,
  type BuildingDef,
  type BuildingId,
  type SceneId,
} from './scenes';
import {
  buildSeatRegistry,
  CAFE_COUNTER_TRIGGER_RADIUS,
  CAFE_COUNTER_WORLD,
  findNearestSeat,
  type SeatDef,
} from './seats';

type RemoteRig = {
  character: CharacterRig;
  target: { x: number; z: number };
  name: string;
  color: number;
  loadoutKey: string;
  scene: SceneId;
  roomKey: string | null;
  seated: boolean;
};

export type WorldAppOptions = {
  codedRooms: CodedRoomStore;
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

  private parkRoot: THREE.Group;
  private interiorRoots: Map<BuildingId, THREE.Group>;
  private currentScene: SceneId = DEFAULT_SCENE;
  private currentRoomKey: string | null = null;
  private codedRooms: CodedRoomStore;
  private promptCooldownUntil = 0;
  private lastPromptKey: string | null = null;
  private doorBusy = false;

  private seats: SeatDef[] = buildSeatRegistry();
  private seated = false;
  private currentSeat: SeatDef | null = null;
  /** Nearest seat while standing — used by the proximity 「앉기」 button. */
  private nearbySeat: SeatDef | null = null;
  /** Ignore stick/WASD briefly after sitting so mobile stick doesn't fight sit. */
  private sitGraceUntil = 0;
  private sitLerpFrom: { x: number; z: number } | null = null;
  private sitLerpT = 1;
  /** Brief lockout so stand → sit doesn't instantly re-trigger on the same seat. */
  private sitButtonCooldownUntil = 0;

  private unsubPlayers: (() => void) | null = null;
  private unsubChat: (() => void) | null = null;
  private unsubFocus: (() => void) | null = null;
  private unsubKeys: (() => void) | null = null;
  private unsubJoystick: (() => void) | null = null;
  private unsubSitAction: (() => void) | null = null;
  private raf = 0;
  private running = false;

  constructor(
    container: HTMLElement,
    presence: PresenceClient,
    chat: ChatClient,
    displayName: string,
    opts: WorldAppOptions,
  ) {
    this.container = container;
    this.presence = presence;
    this.chat = chat;
    this.displayName = displayName;
    this.codedRooms = opts.codedRooms;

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
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      48,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      1,
      5000,
    );
    this.camera.position.set(SPAWN.x, 220, SPAWN.y + 260);

    this.overlays = new WorldOverlays(container);

    const env = createEnvironment(this.scene);
    this.parkRoot = env.parkRoot;
    this.windTargets = env.windTargets;
    this.interiorRoots = createInteriors(this.scene);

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

    this.setSceneHud(DEFAULT_SCENE);
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    this.unsubKeys = wireMovementKeys();
    const shell = document.querySelector<HTMLElement>('#shell') ?? this.container;
    this.unsubJoystick = wireMobileJoystick(shell);
    this.unsubSitAction = wireSitAction({
      onSit: () => {
        if (this.nearbySeat) this.sitOn(this.nearbySeat);
      },
      onStand: () => this.standUp(),
    });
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

  /** Test helper: move local avatar on the park plane. */
  debugSetParkPos(x: number, z: number): void {
    if (this.currentScene !== DEFAULT_SCENE) return;
    this.localPos = { x, z };
    if (this.local) setCharacterWorldPos(this.local, x, z);
    this.camera.position.set(x, 210, z + 250);
    this.presence.publishPosition(x, z);
  }

  /** Dev/demo helper: enter an open building (or park exit). */
  debugEnterScene(sceneId: SceneId, roomKey: string | null = null): void {
    if (sceneId === DEFAULT_SCENE) {
      const b = BUILDINGS.find((x) => x.id === this.currentScene);
      if (b) this.exitBuilding(b);
      return;
    }
    const b = BUILDINGS.find((x) => x.id === sceneId);
    if (!b) return;
    this.enterBuilding(b, roomKey);
  }

  /** Dev/demo helper: place near a seat in the current scene. */
  debugGoToSeat(index = 0): void {
    const inScene = this.seats.filter((s) => s.scene === this.currentScene);
    const seat = inScene[index] ?? inScene[0];
    if (!seat) return;
    this.standUp();
    this.localPos = { x: seat.x + 8, z: seat.z + 8 };
    if (this.local) {
      setCharacterWorldPos(this.local, this.localPos.x, this.localPos.z);
    }
    this.presence.publishPosition(this.localPos.x, this.localPos.z);
    this.lastPromptKey = null;
    this.promptCooldownUntil = 0;
  }

  /** Dev/demo helper: stand in front of the cafe counter. */
  debugGoToCafeCounter(): void {
    if (this.currentScene !== 'cafe') this.debugEnterScene('cafe');
    this.standUp();
    this.localPos = {
      x: CAFE_COUNTER_WORLD.x,
      z: CAFE_COUNTER_WORLD.z - 10,
    };
    if (this.local) {
      setCharacterWorldPos(this.local, this.localPos.x, this.localPos.z);
    }
    this.presence.publishPosition(this.localPos.x, this.localPos.z);
    this.lastPromptKey = null;
    this.promptCooldownUntil = 0;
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
    if (me.scene && me.scene !== DEFAULT_SCENE) {
      this.applySceneVisuals(me.scene);
      this.currentScene = me.scene;
      this.currentRoomKey = me.roomKey ?? null;
      this.setSceneHud(me.scene, this.currentRoomKey);
    }
  }

  private syncRemotes(players: PlayerState[]): void {
    const selfSpace = {
      scene: this.currentScene,
      roomKey: this.currentRoomKey,
    };
    const others = players.filter(
      (p) =>
        !p.isSelf &&
        sameHangoutSpace(selfSpace, {
          scene: p.scene ?? DEFAULT_SCENE,
          roomKey: p.roomKey ?? null,
        }),
    );
    const seen = new Set<string>();

    for (const p of others) {
      seen.add(p.id);
      const equipped = p.equipped ?? emptyLoadout();
      const key = loadoutKey(equipped);
      const scene = p.scene ?? DEFAULT_SCENE;
      const roomKey = p.roomKey ?? null;
      const seated = p.seated === true;
      let rig = this.remotes.get(p.id);
      if (!rig) {
        const character = createCharacter(p.color, p.name, equipped);
        setCharacterWorldPos(character, p.x, p.y);
        if (seated) setCharacterSeated(character, true, p.seatYaw ?? 0);
        this.scene.add(character.root);
        rig = {
          character,
          target: { x: p.x, z: p.y },
          name: p.name,
          color: p.color,
          loadoutKey: key,
          scene,
          roomKey,
          seated,
        };
        this.remotes.set(p.id, rig);
      } else if (rig.loadoutKey !== key) {
        applyLoadout(rig.character, equipped);
        rig.loadoutKey = key;
      }
      if (rig.seated !== seated) {
        setCharacterSeated(
          rig.character,
          seated,
          seated ? (p.seatYaw ?? 0) : undefined,
        );
        rig.seated = seated;
      } else if (seated && typeof p.seatYaw === 'number') {
        rig.character.facing = p.seatYaw;
        rig.character.body.rotation.y = p.seatYaw;
      }
      rig.target.x = p.x;
      rig.target.z = p.y;
      rig.name = p.name;
      rig.scene = scene;
      rig.roomKey = roomKey;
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
    for (let i = 0; i < this.windTargets.length; i++) {
      const t = this.windTargets[i]!;
      t.rotation.z = Math.sin(this.windTime * 0.7 + i * 0.4) * 0.04;
      t.rotation.x = Math.cos(this.windTime * 0.55 + i * 0.3) * 0.025;
    }

    if (!this.local) return;

    const typing =
      this.chatFocused ||
      isChatInputFocused() ||
      isBlockingOverlayOpen() ||
      isCafeMenuOpen() ||
      isWeddingAdminPanelOpen() ||
      isDoorPromptOpen() ||
      isSajuPanelOpen() ||
      this.doorBusy;
    const axes = readMoveAxes(typing);
    let vx = axes.x;
    let vz = axes.y;
    let moving = false;

    // Finish snap/lerp onto the seat cushion.
    if (this.seated && this.sitLerpFrom && this.currentSeat && this.sitLerpT < 1) {
      this.sitLerpT = Math.min(1, this.sitLerpT + dt / 0.35);
      const t = easeOutCubic(this.sitLerpT);
      this.localPos.x =
        this.sitLerpFrom.x + (this.currentSeat.x - this.sitLerpFrom.x) * t;
      this.localPos.z =
        this.sitLerpFrom.z + (this.currentSeat.z - this.sitLerpFrom.z) * t;
      if (this.sitLerpT >= 1) this.sitLerpFrom = null;
    } else if (this.seated) {
      // Stick/WASD stands up after a short grace (avoids fighting mobile joystick).
      const stickMag = Math.hypot(vx, vz);
      const pastGrace = performance.now() >= this.sitGraceUntil;
      if (pastGrace && stickMag > 0.55) {
        this.standUp();
      } else {
        vx = 0;
        vz = 0;
      }
    }

    if (!this.seated && (vx !== 0 || vz !== 0)) {
      const len = Math.hypot(vx, vz) || 1;
      vx /= len;
      vz /= len;
      const dist = PLAYER_SPEED * dt;
      const bounds = this.movementBounds();
      this.localPos.x = clamp(
        this.localPos.x + vx * dist,
        bounds.minX,
        bounds.maxX,
      );
      this.localPos.z = clamp(
        this.localPos.z + vz * dist,
        bounds.minZ,
        bounds.maxZ,
      );
      moving = true;
      this.refreshNearbyChat();
    }

    setCharacterWorldPos(this.local, this.localPos.x, this.localPos.z);
    animateCharacterWalk(this.local, moving, vx, vz, dt);

    // Park: camera south of the avatar. Interiors: camera near the exit looking in.
    const indoors = this.currentScene !== 'park';
    const desired = indoors
      ? new THREE.Vector3(this.localPos.x, 155, this.localPos.z - 170)
      : new THREE.Vector3(this.localPos.x, 210, this.localPos.z + 250);
    this.camera.position.lerp(desired, 1 - Math.exp(-3.2 * dt));
    const look = indoors
      ? new THREE.Vector3(this.localPos.x, 32, this.localPos.z + 50)
      : new THREE.Vector3(this.localPos.x, 28, this.localPos.z - 20);
    this.camera.lookAt(look);

    this.proximityAlpha +=
      (this.proximityTarget - this.proximityAlpha) * Math.min(1, dt * 6);
    const ringMat = this.proximityRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = this.proximityAlpha;
    this.proximityRing.position.x = this.localPos.x;
    this.proximityRing.position.z = this.localPos.z;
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
      const remoteMoving = !rig.seated && Math.hypot(dx, dz) > 0.4;
      setCharacterWorldPos(rig.character, nx, nz);
      animateCharacterWalk(
        rig.character,
        remoteMoving,
        remoteMoving ? dx : 0,
        remoteMoving ? dz : 0,
        dt,
      );
    }

    if (Math.floor(this.windTime * 4) !== Math.floor((this.windTime - dt) * 4)) {
      this.refreshNearbyChat();
    }

    this.updateSitActionUi();
    this.checkDoors();
    this.projectOverlays();
  }

  private movementBounds(): {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  } {
    if (this.currentScene === 'park') {
      return {
        minX: PLAYER_RADIUS,
        maxX: WORLD_WIDTH - PLAYER_RADIUS,
        minZ: PLAYER_RADIUS,
        maxZ: WORLD_HEIGHT - PLAYER_RADIUS,
      };
    }
    const b = BUILDINGS.find((x) => x.id === this.currentScene)!;
    const ox = b.interiorOrigin.x;
    const oz = b.interiorOrigin.z;
    const halfW = this.currentScene === 'wedding' ? 95 : 80;
    const halfD = 125;
    return {
      minX: ox - halfW + PLAYER_RADIUS,
      maxX: ox + halfW - PLAYER_RADIUS,
      minZ: oz - halfD + PLAYER_RADIUS,
      maxZ: oz + halfD - PLAYER_RADIUS,
    };
  }

  private checkDoors(): void {
    // Sitting uses proximity buttons — skip door prompts while seated.
    if (this.seated) return;

    if (
      isDoorPromptOpen() ||
      isSajuPanelOpen() ||
      isCafeMenuOpen() ||
      this.doorBusy
    ) {
      return;
    }
    if (performance.now() < this.promptCooldownUntil) return;
    if (
      this.chatFocused ||
      isChatInputFocused() ||
      isBlockingOverlayOpen() ||
      isWeddingAdminPanelOpen()
    ) {
      return;
    }

    if (this.currentScene === 'park') {
      let nearDoor: BuildingDef | null = null;
      for (const b of BUILDINGS) {
        const dist = Math.hypot(
          this.localPos.x - b.door.x,
          this.localPos.z - b.door.z,
        );
        if (dist <= DOOR_TRIGGER_RADIUS) {
          nearDoor = b;
          break;
        }
      }
      if (!nearDoor) {
        // Must leave the trigger before the same door can re-prompt.
        this.lastPromptKey = null;
        return;
      }
      const key = `enter:${nearDoor.id}`;
      if (this.lastPromptKey === key) return;
      this.lastPromptKey = key;
      showDoorPrompt({
        message: `${nearDoor.nameKo} 들어가시겠습니까?`,
        onChoose: (choice) => {
          this.promptCooldownUntil = performance.now() + 900;
          if (choice === 'yes') {
            this.lastPromptKey = null;
            this.beginEnter(nearDoor!);
          }
          // On 아니오, keep lastPromptKey until the player walks away.
        },
      });
      return;
    }

    // Inside saju: approach NPC to open the reading panel (before exit check).
    if (this.currentScene === 'saju') {
      const npcDist = Math.hypot(
        this.localPos.x - SAJU_NPC_WORLD.x,
        this.localPos.z - SAJU_NPC_WORLD.z,
      );
      if (npcDist <= SAJU_NPC_TALK_RADIUS) {
        const key = 'talk:saju-npc';
        if (this.lastPromptKey === key) {
          // Still near NPC — don't fall through to exit while in talk radius.
          return;
        }
        this.lastPromptKey = key;
        showDoorPrompt({
          message: '사주 선생님과 이야기하시겠습니까?',
          onChoose: (choice) => {
            this.promptCooldownUntil = performance.now() + 600;
            if (choice === 'yes') {
              showSajuPanel({
                onClose: () => {
                  this.promptCooldownUntil = performance.now() + 700;
                  // Stay near NPC without instantly re-prompting.
                  this.lastPromptKey = 'talk:saju-npc';
                },
              });
            }
          },
        });
        return;
      }
    }

    // Cafe: order at the counter (before exit).
    if (this.currentScene === 'cafe') {
      const counterDist = Math.hypot(
        this.localPos.x - CAFE_COUNTER_WORLD.x,
        this.localPos.z - CAFE_COUNTER_WORLD.z,
      );
      if (counterDist <= CAFE_COUNTER_TRIGGER_RADIUS) {
        const key = 'cafe:menu';
        if (this.lastPromptKey === key) return;
        this.lastPromptKey = key;
        showDoorPrompt({
          message: '카페 메뉴를 보시겠습니까?',
          onChoose: (choice) => {
            this.promptCooldownUntil = performance.now() + 500;
            if (choice === 'yes') {
              showCafeMenu({
                onClose: () => {
                  this.promptCooldownUntil = performance.now() + 700;
                  this.lastPromptKey = 'cafe:menu';
                },
              });
            }
          },
        });
        return;
      }
    }

    const b = BUILDINGS.find((x) => x.id === this.currentScene);
    if (!b) return;
    const dist = Math.hypot(
      this.localPos.x - b.exitDoor.x,
      this.localPos.z - b.exitDoor.z,
    );
    if (dist <= EXIT_TRIGGER_RADIUS) {
      const key = `exit:${b.id}`;
      if (this.lastPromptKey === key) return;
      this.lastPromptKey = key;
      showDoorPrompt({
        message: `공원으로 나가시겠습니까?`,
        onChoose: (choice) => {
          this.promptCooldownUntil = performance.now() + 900;
          if (choice === 'yes') {
            this.lastPromptKey = null;
            this.exitBuilding(b);
          }
        },
      });
    } else {
      this.lastPromptKey = null;
    }
  }

  /** Proximity 「앉기」 / 「일어서기」 button — no yes/no modal. */
  private updateSitActionUi(): void {
    const blocked =
      this.doorBusy ||
      isDoorPromptOpen() ||
      isSajuPanelOpen() ||
      isCafeMenuOpen() ||
      isBlockingOverlayOpen() ||
      isWeddingAdminPanelOpen();

    if (blocked) {
      hideSitAction();
      return;
    }

    if (this.seated) {
      this.nearbySeat = this.currentSeat;
      setSitAction('stand');
      return;
    }

    if (performance.now() < this.sitButtonCooldownUntil) {
      this.nearbySeat = null;
      hideSitAction();
      return;
    }

    const seat = findNearestSeat(
      this.seats,
      this.currentScene,
      this.localPos.x,
      this.localPos.z,
    );
    this.nearbySeat = seat;
    if (seat) setSitAction('sit');
    else hideSitAction();
  }

  private sitOn(seat: SeatDef): void {
    this.seated = true;
    this.currentSeat = seat;
    this.nearbySeat = seat;
    this.sitLerpFrom = { x: this.localPos.x, z: this.localPos.z };
    this.sitLerpT = 0;
    this.sitGraceUntil = performance.now() + 650;
    clearMovementKeys();
    if (this.local) setCharacterSeated(this.local, true, seat.yaw);
    this.presence.publishPosition(seat.x, seat.z);
    this.presence.publishSeated(true, seat.yaw);
    setSitAction('stand');
  }

  private standUp(): void {
    if (!this.seated) return;
    this.seated = false;
    this.currentSeat = null;
    this.sitLerpFrom = null;
    this.sitLerpT = 1;
    if (this.local) setCharacterSeated(this.local, false);
    this.presence.publishSeated(false);
    this.presence.publishPosition(this.localPos.x, this.localPos.z);
    // Avoid instant re-sit on the same cushion after tapping 일어서기.
    this.sitButtonCooldownUntil = performance.now() + 450;
    this.nearbySeat = null;
    hideSitAction();
  }

  private beginEnter(b: BuildingDef): void {
    if (isOpenEnterBuilding(b.id)) {
      this.enterBuilding(b, null);
      return;
    }
    if (b.id === 'wedding') {
      this.openWeddingCodeEntry();
      return;
    }
    this.openKaraokeCodeEntry();
  }

  private openWeddingCodeEntry(initialError?: string): void {
    showCodeEntryPrompt({
      mode: 'wedding-join',
      title: '결혼식장 입장 코드를 입력하세요',
      initialError,
      onDone: (result) => {
        this.promptCooldownUntil = performance.now() + 600;
        if (result.action !== 'join') return;
        void this.joinCodedBuilding('wedding', result.code);
      },
    });
  }

  private openKaraokeCodeEntry(initialError?: string): void {
    showCodeEntryPrompt({
      mode: 'karaoke',
      title: '노래방 — 코드로 입장하거나 새 방을 만드세요',
      initialError,
      onDone: (result) => {
        this.promptCooldownUntil = performance.now() + 600;
        if (result.action === 'cancel') return;
        if (result.action === 'create') {
          void this.createKaraokeAndEnter();
          return;
        }
        void this.joinCodedBuilding('karaoke', result.code);
      },
    });
  }

  private async joinCodedBuilding(
    kind: 'wedding' | 'karaoke',
    code: string,
  ): Promise<void> {
    this.doorBusy = true;
    try {
      const result = await this.codedRooms.join(kind, code);
      if (!result.ok) {
        if (kind === 'wedding') this.openWeddingCodeEntry(result.reason);
        else this.openKaraokeCodeEntry(result.reason);
        return;
      }
      const building = BUILDINGS.find((b) => b.id === kind)!;
      this.enterBuilding(building, roomKeyFor(kind, result.room.code));
    } finally {
      this.doorBusy = false;
    }
  }

  private async createKaraokeAndEnter(): Promise<void> {
    this.doorBusy = true;
    try {
      const result = await this.codedRooms.createKaraoke(this.presence.selfId);
      if (!result.ok) {
        this.openKaraokeCodeEntry(result.reason);
        return;
      }
      const building = BUILDINGS.find((b) => b.id === 'karaoke')!;
      this.enterBuilding(building, roomKeyFor('karaoke', result.room.code));
    } finally {
      this.doorBusy = false;
    }
  }

  private enterBuilding(b: BuildingDef, roomKey: string | null): void {
    this.forceStandQuiet();
    hideCafeMenu();
    this.localPos = { x: b.interiorSpawn.x, z: b.interiorSpawn.z };
    if (this.local) setCharacterWorldPos(this.local, this.localPos.x, this.localPos.z);
    // Camera from the exit side looking into the room (altar / stage / counter).
    this.camera.position.set(this.localPos.x, 160, this.localPos.z - 160);
    this.applySceneVisuals(b.id);
    this.currentScene = b.id;
    this.currentRoomKey = roomKey;
    this.presence.publishScene(b.id, roomKey);
    this.presence.publishPosition(this.localPos.x, this.localPos.z);
    this.setSceneHud(b.id, roomKey);
    this.syncRemotes(this.players);
    this.refreshNearbyChat();
  }

  private exitBuilding(b: BuildingDef): void {
    this.forceStandQuiet();
    hideCafeMenu();
    this.localPos = { x: b.exitSpawn.x, z: b.exitSpawn.z };
    if (this.local) setCharacterWorldPos(this.local, this.localPos.x, this.localPos.z);
    this.camera.position.set(this.localPos.x, 220, this.localPos.z + 250);
    this.applySceneVisuals(DEFAULT_SCENE);
    this.currentScene = DEFAULT_SCENE;
    this.currentRoomKey = null;
    this.presence.publishScene(DEFAULT_SCENE, null);
    this.presence.publishPosition(this.localPos.x, this.localPos.z);
    this.setSceneHud(DEFAULT_SCENE, null);
    this.syncRemotes(this.players);
    this.refreshNearbyChat();
  }

  /** Clear local sit state without an extra presence publish (scene publish already stands). */
  private forceStandQuiet(): void {
    this.seated = false;
    this.currentSeat = null;
    this.nearbySeat = null;
    this.sitLerpFrom = null;
    this.sitLerpT = 1;
    if (this.local) setCharacterSeated(this.local, false);
    hideSitAction();
  }

  private applySceneVisuals(sceneId: SceneId): void {
    this.parkRoot.visible = sceneId === 'park';
    for (const [id, root] of this.interiorRoots) {
      root.visible = id === sceneId;
    }
    // Soft fog/sky tweak per place
    if (sceneId === 'park') {
      this.scene.background = new THREE.Color(0xd8e6f0);
      this.scene.fog = new THREE.FogExp2(0xc5d5c8, 0.00042);
    } else if (sceneId === 'wedding') {
      this.scene.background = new THREE.Color(0xf2ebe3);
      this.scene.fog = new THREE.FogExp2(0xe8dfd4, 0.0012);
    } else if (sceneId === 'cafe') {
      this.scene.background = new THREE.Color(0xcbb89a);
      this.scene.fog = new THREE.FogExp2(0xb89a78, 0.0014);
    } else if (sceneId === 'saju') {
      this.scene.background = new THREE.Color(0x2a221c);
      this.scene.fog = new THREE.FogExp2(0x3a2e28, 0.0015);
    } else {
      this.scene.background = new THREE.Color(0x1a1524);
      this.scene.fog = new THREE.FogExp2(0x2a2438, 0.0016);
    }
  }

  private setSceneHud(sceneId: SceneId, roomKey: string | null = null): void {
    const el = document.querySelector<HTMLElement>('#hud-scene');
    if (!el) return;
    const parsed = parseRoomKey(roomKey);
    el.textContent = parsed
      ? `${SCENE_LABELS_KO[sceneId]} · ${parsed.code}`
      : SCENE_LABELS_KO[sceneId];
  }

  private projectOverlays(): void {
    const keep = new Set<string>();
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;

    if (this.local) {
      const me = this.players.find((p) => p.isSelf);
      const name = me?.name ?? this.displayName;
      this.overlays.upsertLabel(this.presence.selfId, `${name} (나)`, true);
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
    this.unsubJoystick?.();
    this.unsubJoystick = null;
    this.unsubSitAction?.();
    this.unsubSitAction = null;
    hideDoorPrompt();
    hideSajuPanel();
    hideCafeMenu();
    hideSitAction();
    this.overlays.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}
