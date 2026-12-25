import type { GameState, MicroWorld, SectorState } from './types';

type Edge = 'wall' | 'bus' | 'exit';
export const exitTop = 60;
export const exitBottom = 370;

// Shared by the street renderer, the squad and the people walking home.
export function streetEdges(
  bus: GameState['bus'],
  zone: MicroWorld['sectorId'],
): { left: Edge; right: Edge } {
  const parked = bus.targetPosition === null ? bus.position : null;
  const left =
    zone === 'west'
      ? 'wall'
      : parked === (zone === 'center' ? 'west_center' : 'center_east')
        ? 'bus'
        : 'exit';
  const right =
    zone === 'east'
      ? 'wall'
      : parked === (zone === 'center' ? 'center_east' : 'west_center')
        ? 'bus'
        : 'exit';
  return { left, right };
}

export function barrierDepth(edge: Edge, y: number, radius: number) {
  return edge === 'bus' && y + radius >= 120 && y - radius <= 330 ? 84 : 56;
}

export function lineDirection(sector: SectorState, left: Edge, right: Edge) {
  if (sector.doctrine !== 'deflect') return 0;
  if (right === 'exit') return 1;
  return left === 'exit' ? -1 : 0;
}

export function lineHeight(m: MicroWorld, direction: number, x: number) {
  return m.lineY + ((x - m.width / 2) / m.width) * direction * 26;
}

// One soft separation pass before the hard wall contacts. Never change the order
// of agents here, since their order also drives reproducible impact resolution.
export function separatePeople(people: MicroWorld['agents']) {
  for (let i = 0; i < people.length; i++) {
    const a = people[i];
    for (let j = 0; j < i; j++) {
      const b = people[j];
      const span = (a.radius + b.radius) * 0.93;
      const dx = a.x - b.x,
        dy = a.y - b.y;
      if (Math.abs(dx) >= span || Math.abs(dy) >= span) continue;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= span) continue;
      const offset = (span - d) * 0.42;
      const shiftX = d === 0 ? offset : (dx / d) * offset;
      const shiftY = d === 0 ? 0 : (dy / d) * offset;
      a.x += shiftX;
      b.x -= shiftX;
      a.y += shiftY;
      b.y -= shiftY;
    }
  }
}
