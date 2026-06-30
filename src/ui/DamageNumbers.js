// ============================================================
// DamageNumbers — spawns floating damage text on the field
// ============================================================

export class DamageNumbers {
  /** @param {Phaser.Scene} scene */
  constructor(scene) {
    this.scene = scene;
  }

  /**
   * Spawn a floating damage number at screen position (sx, sy).
   * @param {number} sx  screen x
   * @param {number} sy  screen y
   * @param {number} damage  raw damage value
   */
  spawn(sx, sy, damage) {
    const scene = this.scene;

    // Display with 1 decimal if fractional, else integer
    const label = Number.isInteger(damage) ? String(damage) : damage.toFixed(1);

    // Font size scales with damage: 14px at 1, up to 42px at ~20+
    const size = Math.round(14 + Math.min(Math.log(damage + 1) * 10, 28));

    // Color shifts from yellow (low) to red (high)
    const t = Math.min(damage / 15, 1);
    const r = 255;
    const g = Math.round(220 * (1 - t));
    const b = 0;
    const hexColor = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');

    const txt = scene.add.text(sx, sy, label, {
      fontFamily: 'Georgia, "Times New Roman", serif',
      fontSize: `${size}px`,
      color: hexColor,
      stroke: '#000000',
      strokeThickness: Math.max(2, Math.round(size / 8)),
      fontStyle: 'bold',
    }).setOrigin(0.5, 1).setDepth(200).setAlpha(1);

    // Float upward and fade
    const floatDist = 30 + size;
    const duration  = 700 + size * 15;

    scene.tweens.add({
      targets: txt,
      y:       sy - floatDist,
      alpha:   0,
      scaleX:  1.3,
      scaleY:  1.3,
      duration,
      ease: 'Power1',
      onComplete: () => txt.destroy(),
    });
  }
}
