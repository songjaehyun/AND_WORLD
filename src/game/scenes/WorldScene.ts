import Phaser from 'phaser';
import {
  CHAT_PROXIMITY_RADIUS,
  type ChatClient,
  type ChatMessage,
} from '../../net/chatTypes';
import { filterNearbyChat } from '../../net/proximity';
import type { PlayerState, PresenceClient } from '../../net/types';
import { isChatInputFocused, onChatFocusChange, renderChatLog } from '../../ui/chatDock';
import { PLAYER_RADIUS, PLAYER_SPEED, SPAWN, WORLD_HEIGHT, WORLD_WIDTH } from '../constants';

type RemoteRig = {
  sprite: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
  target: { x: number; y: number };
};

type BubbleRig = {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  text: Phaser.GameObjects.Text;
  expiresAt: number;
  senderId: string;
};

export class WorldScene extends Phaser.Scene {
  private presence!: PresenceClient;
  private chat!: ChatClient;
  private displayName = 'wanderer';

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };

  private localBody!: Phaser.GameObjects.Arc;
  private localLabel!: Phaser.GameObjects.Text;
  private remotes = new Map<string, RemoteRig>();
  private players: PlayerState[] = [];
  private rawMessages: ChatMessage[] = [];
  private bubbles = new Map<string, BubbleRig>();
  private proximityRing!: Phaser.GameObjects.Graphics;
  private lastSent = { x: SPAWN.x, y: SPAWN.y };
  private publishAccumulator = 0;
  private chatFocused = false;

  constructor() {
    super('World');
  }

  init(data: {
    presence: PresenceClient;
    chat: ChatClient;
    displayName: string;
  }): void {
    this.presence = data.presence;
    this.chat = data.chat;
    this.displayName = data.displayName;
  }

  create(): void {
    this.drawWorld();
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys({
      W: Phaser.Input.Keyboard.KeyCodes.W,
      A: Phaser.Input.Keyboard.KeyCodes.A,
      S: Phaser.Input.Keyboard.KeyCodes.S,
      D: Phaser.Input.Keyboard.KeyCodes.D,
    }) as WorldScene['wasd'];
    // Do not steal keys from the HTML chat field (A/Space/etc.).
    this.input.keyboard!.disableGlobalCapture();

    this.proximityRing = this.add.graphics().setDepth(2).setAlpha(0);

    const unsubPlayers = this.presence.subscribe((players) => {
      this.players = players;
      const me = players.find((p) => p.isSelf) ?? players[0];
      if (me && !this.localBody) {
        this.spawnLocal(me);
      }
      this.syncPlayers(players);
      this.refreshNearbyChat();
    });

    const unsubChat = this.chat.subscribe((messages) => {
      this.rawMessages = messages;
      this.refreshNearbyChat();
    });

    const unsubFocus = onChatFocusChange((focused) => {
      this.chatFocused = focused;
      this.tweens.add({
        targets: this.proximityRing,
        alpha: focused ? 0.55 : 0,
        duration: 220,
        ease: 'Sine.easeOut',
      });
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubPlayers();
      unsubChat();
      unsubFocus();
    });

    this.game.events.on('and-world:send-chat', this.handleSendChat, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('and-world:send-chat', this.handleSendChat, this);
    });
  }

  private handleSendChat = (text: string): void => {
    if (!this.localBody) return;
    void this.chat.send(
      text,
      { x: this.localBody.x, y: this.localBody.y },
      this.displayName,
    );
  };

  private drawWorld(): void {
    const g = this.add.graphics();
    g.fillStyle(0x1a2a24, 1);
    g.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const tile = 80;
    g.fillStyle(0x1e322c, 0.55);
    for (let x = 0; x < WORLD_WIDTH; x += tile) {
      for (let y = 0; y < WORLD_HEIGHT; y += tile) {
        if ((x / tile + y / tile) % 2 === 0) {
          g.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        }
      }
    }

    g.fillStyle(0x2a3d34, 0.9);
    g.fillEllipse(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.42, 520, 340);
    g.fillStyle(0x32463c, 0.85);
    g.fillEllipse(WORLD_WIDTH * 0.62, WORLD_HEIGHT * 0.58, 380, 260);

    g.lineStyle(3, 0x7a9e8e, 0.35);
    g.strokeEllipse(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.5, WORLD_WIDTH * 0.72, WORLD_HEIGHT * 0.55);

    const decor = this.add.graphics();
    decor.fillStyle(0xc4a574, 0.15);
    for (let i = 0; i < 12; i++) {
      const px = 180 + i * 165 + (i % 3) * 20;
      const py = 220 + (i % 5) * 130;
      decor.fillCircle(px, py, 4 + (i % 4));
    }
    decor.setDepth(-1);
    g.setDepth(-2);
  }

  private spawnLocal(me: PlayerState): void {
    this.localBody = this.add.circle(me.x, me.y, PLAYER_RADIUS, me.color);
    this.localBody.setStrokeStyle(2, 0xe8e4dc, 0.9);
    this.localBody.setDepth(10);

    this.localLabel = this.add
      .text(me.x, me.y - 26, me.name, {
        fontFamily: 'IBM Plex Sans, sans-serif',
        fontSize: '13px',
        color: '#e8e4dc',
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.cameras.main.startFollow(this.localBody, true, 0.12, 0.12);
    this.lastSent = { x: me.x, y: me.y };
    this.displayName = me.name;
  }

  private syncPlayers(players: PlayerState[]): void {
    const others = players.filter((p) => !p.isSelf);
    const seen = new Set<string>();

    for (const p of others) {
      seen.add(p.id);
      let rig = this.remotes.get(p.id);
      if (!rig) {
        const sprite = this.add.circle(p.x, p.y, PLAYER_RADIUS, p.color);
        sprite.setStrokeStyle(2, 0x9a958c, 0.7);
        sprite.setDepth(5);
        const label = this.add
          .text(p.x, p.y - 26, p.name, {
            fontFamily: 'IBM Plex Sans, sans-serif',
            fontSize: '12px',
            color: '#c4cfc8',
          })
          .setOrigin(0.5)
          .setDepth(6);
        rig = { sprite, label, target: { x: p.x, y: p.y } };
        this.remotes.set(p.id, rig);
      }
      rig.target.x = p.x;
      rig.target.y = p.y;
      if (rig.label.text !== p.name) rig.label.setText(p.name);
    }

    for (const [id, rig] of this.remotes) {
      if (!seen.has(id)) {
        rig.sprite.destroy();
        rig.label.destroy();
        this.remotes.delete(id);
      }
    }
  }

  private refreshNearbyChat(): void {
    const listener = this.localBody
      ? { x: this.localBody.x, y: this.localBody.y }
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

    const keep = new Set<string>();
    for (const msg of latestBySender.values()) {
      keep.add(msg.id);
      let bubble = this.bubbles.get(msg.id);
      if (!bubble) {
        bubble = this.createBubble(msg);
        this.bubbles.set(msg.id, bubble);
      } else if (bubble.text.text !== msg.text) {
        bubble.text.setText(this.wrapBubbleText(msg.text));
        this.layoutBubble(bubble);
      }
      bubble.expiresAt = msg.expiresAt;
      bubble.senderId = msg.senderId;
    }

    for (const [id, bubble] of this.bubbles) {
      if (!keep.has(id)) {
        bubble.container.destroy(true);
        this.bubbles.delete(id);
      }
    }
  }

  private createBubble(msg: ChatMessage): BubbleRig {
    const text = this.add
      .text(0, 0, this.wrapBubbleText(msg.text), {
        fontFamily: 'IBM Plex Sans, sans-serif',
        fontSize: '13px',
        color: '#1a1510',
        align: 'center',
        wordWrap: { width: 160 },
      })
      .setOrigin(0.5);

    const bg = this.add.graphics();
    const container = this.add.container(0, 0, [bg, text]).setDepth(20);
    const bubble: BubbleRig = {
      container,
      bg,
      text,
      expiresAt: msg.expiresAt,
      senderId: msg.senderId,
    };
    this.layoutBubble(bubble);
    container.setAlpha(0);
    this.tweens.add({
      targets: container,
      alpha: 1,
      y: '-=6',
      duration: 180,
      ease: 'Sine.easeOut',
    });
    return bubble;
  }

  private wrapBubbleText(text: string): string {
    return text.length > 42 ? `${text.slice(0, 41)}…` : text;
  }

  private layoutBubble(bubble: BubbleRig): void {
    const padX = 10;
    const padY = 7;
    const w = Math.max(36, bubble.text.width + padX * 2);
    const h = Math.max(24, bubble.text.height + padY * 2);
    bubble.bg.clear();
    bubble.bg.fillStyle(0xe8e4dc, 0.94);
    bubble.bg.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    bubble.bg.fillTriangle(-6, h / 2 - 1, 6, h / 2 - 1, 0, h / 2 + 7);
    bubble.text.setPosition(0, -1);
  }

  private anchorForSender(senderId: string): { x: number; y: number } | null {
    if (senderId === this.presence.selfId && this.localBody) {
      return { x: this.localBody.x, y: this.localBody.y };
    }
    const remote = this.remotes.get(senderId);
    if (remote) return { x: remote.sprite.x, y: remote.sprite.y };
    const player = this.players.find((p) => p.id === senderId);
    if (player) return { x: player.x, y: player.y };
    return null;
  }

  update(_time: number, delta: number): void {
    if (!this.localBody) return;

    const typing = this.chatFocused || isChatInputFocused();
    let vx = 0;
    let vy = 0;
    if (!typing) {
      if (this.cursors.left?.isDown || this.wasd.A.isDown) vx -= 1;
      if (this.cursors.right?.isDown || this.wasd.D.isDown) vx += 1;
      if (this.cursors.up?.isDown || this.wasd.W.isDown) vy -= 1;
      if (this.cursors.down?.isDown || this.wasd.S.isDown) vy += 1;
    }

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy) || 1;
      vx /= len;
      vy /= len;
      const dist = (PLAYER_SPEED * delta) / 1000;
      this.localBody.x = Phaser.Math.Clamp(
        this.localBody.x + vx * dist,
        PLAYER_RADIUS,
        WORLD_WIDTH - PLAYER_RADIUS,
      );
      this.localBody.y = Phaser.Math.Clamp(
        this.localBody.y + vy * dist,
        PLAYER_RADIUS,
        WORLD_HEIGHT - PLAYER_RADIUS,
      );
      this.refreshNearbyChat();
    }

    this.localLabel.setPosition(this.localBody.x, this.localBody.y - 26);

    this.proximityRing.clear();
    if (this.proximityRing.alpha > 0.01) {
      this.proximityRing.lineStyle(1.5, 0x7a9e8e, 0.85);
      this.proximityRing.strokeCircle(
        this.localBody.x,
        this.localBody.y,
        CHAT_PROXIMITY_RADIUS,
      );
    }

    this.publishAccumulator += delta;
    const distFromLast = Phaser.Math.Distance.Between(
      this.lastSent.x,
      this.lastSent.y,
      this.localBody.x,
      this.localBody.y,
    );
    if (this.publishAccumulator >= 80 || distFromLast > 6) {
      this.publishAccumulator = 0;
      this.lastSent = { x: this.localBody.x, y: this.localBody.y };
      this.presence.publishPosition(this.localBody.x, this.localBody.y);
    }

    const lerp = 0.22;
    for (const rig of this.remotes.values()) {
      rig.sprite.x = Phaser.Math.Linear(rig.sprite.x, rig.target.x, lerp);
      rig.sprite.y = Phaser.Math.Linear(rig.sprite.y, rig.target.y, lerp);
      rig.label.setPosition(rig.sprite.x, rig.sprite.y - 26);
    }

    const now = Date.now();
    for (const [id, bubble] of this.bubbles) {
      const anchor = this.anchorForSender(bubble.senderId);
      if (anchor) {
        bubble.container.setPosition(anchor.x, anchor.y - 52);
      }
      const life = bubble.expiresAt - now;
      if (life < 900) {
        bubble.container.setAlpha(Math.max(0, life / 900));
      }
      if (life <= 0) {
        bubble.container.destroy(true);
        this.bubbles.delete(id);
      }
    }

    // Soft refresh so walk-away drops distant speech without waiting for a new packet.
    if (Math.floor(_time / 250) !== Math.floor((_time - delta) / 250)) {
      this.refreshNearbyChat();
    }
  }
}