import Phaser from 'phaser';
import type { PresenceClient } from '../net/types';
import { WorldScene } from './scenes/WorldScene';

let game: Phaser.Game | null = null;

export function bootGame(presence: PresenceClient): Phaser.Game {
  if (game) {
    game.destroy(true);
    game = null;
  }

  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#121a17',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: { debug: false },
    },
    scene: [WorldScene],
  });

  game.scene.start('World', { presence });
  return game;
}

export function destroyGame(): void {
  game?.destroy(true);
  game = null;
}