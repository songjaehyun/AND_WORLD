import Phaser from 'phaser';
import { PLAYER_RADIUS, PLAYER_SPEED, SPAWN, WORLD_HEIGHT, WORLD_WIDTH } from '../constants';
import type { PlayerState, PresenceClient } from '../../net/types';

type RemoteRig = {
  sprite: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
  target: { x: number; y: number };
};

export class WorldScene extends Phaser.Scene {
  private presence!: PresenceClient;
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
  private lastSent = { x: SPAWN.x, y: SPAWN.y };
  private publishAccumulator = 0;

  constructor() {
    super('World');
  }

  init(data: { presence: PresenceClient }): void {
    this.presence = data.presence;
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

    const unsub = this.presence.subscribe((players) => {
      const me = players.find((p) => p.isSelf) ?? players[0];
      if (me && !this.localBody) {
        this.spawnLocal(me);
      }
      this.syncPlayers(players);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => unsub());
  }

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

  update(_time: number, delta: number): void {
    if (!this.localBody) return;

    let vx = 0;
    let vy = 0;
    if (this.cursors.left?.isDown || this.wasd.A.isDown) vx -= 1;
    if (this.cursors.right?.isDown || this.wasd.D.isDown) vx += 1;
    if (this.cursors.up?.isDown || this.wasd.W.isDown) vy -= 1;
    if (this.cursors.down?.isDown || this.wasd.S.isDown) vy += 1;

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
    }

    this.localLabel.setPosition(this.localBody.x, this.localBody.y - 26);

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
  }
}