import { createDefaultInput } from './sim';
import type { SimInput } from './types';

const keys = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  Space: 'brace', KeyF: 'wipe', KeyA: 'gripLeft', KeyD: 'gripRight',
  KeyE: 'rescue', KeyS: 'backpedal',
} as const;

export type Action = (typeof keys)[keyof typeof keys];

export function actionForKey(code: string): Action | undefined {
  if (Object.hasOwn(keys, code)) return keys[code as keyof typeof keys];
}

// A quick press may begin and end between two animation frames. Deliver it for
// one tick, and keep separate sources so releasing the mouse doesn't drop Space.
export class Controls {
  private held = new Map<string, Action>();
  private pressed = new Set<Action>();
  private aimX = 0;
  private aimY = 0;

  aim(x: number, y: number) {
    this.aimX = Math.max(-1, Math.min(1, (x - 0.5) * 2.7));
    this.aimY = Math.max(-1, Math.min(1, (0.5 - y) * 2.7));
  }

  press(source: string, action: Action) {
    if (this.held.has(source)) return;
    this.held.set(source, action);
    this.pressed.add(action);
    if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
      this.aimX = this.aimY = 0;
    }
  }

  release(source: string) {
    this.held.delete(source);
  }

  reset() {
    this.held.clear();
    this.pressed.clear();
    this.aimX = this.aimY = 0;
  }

  sample(): SimInput {
    const input = createDefaultInput();
    const active = this.pressed;
    for (const action of this.held.values()) active.add(action);
    if (active.has('left') || active.has('right') || active.has('up') || active.has('down')) {
      input.aimX = (Number(active.has('right')) - Number(active.has('left'))) * 0.8;
      input.aimY = (Number(active.has('up')) - Number(active.has('down'))) * 0.86;
    } else {
      input.aimX = this.aimX;
      input.aimY = this.aimY;
    }
    input.brace = active.has('brace');
    input.wipe = active.has('wipe');
    input.gripLeft = active.has('gripLeft');
    input.gripRight = active.has('gripRight');
    input.rescue = active.has('rescue');
    input.backpedal = active.has('backpedal');
    active.clear();
    return input;
  }
}
