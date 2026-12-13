// TIDEBOUND — the run map and the relics.
// A run is a branching map: five columns of rooms before the boss column.
// Each column holds two or three rooms, each room links to one or two rooms
// in the next column, and the player walks one room per column. The route
// is the run's first real choice: fight, rest, or gamble on treasure.
// Relics are the things that carry between fights.

import { range, pick } from './random.js';
import { MAP_COLS } from './config.js';

export const ROOM_KINDS = {
  battle: { label: 'Battle', icon: 'F' },
  elite: { label: 'Elite', icon: 'E' },
  rest: { label: 'Rest', icon: 'R' },
  treasure: { label: 'Treasure', icon: 'T' },
  boss: { label: 'Boss', icon: 'B' },
};

export const RELIC_DEFS = {
  coral: {
    name: 'Coral Charm', text: 'Heal 5 HP after every fight.',
    art: 'coral',
  },
  stormeye: {
    name: 'Storm Eye', text: '+1 Energy on the first turn of every fight.',
    art: 'stormeye',
  },
  anchor: {
    name: 'Heavy Anchor', text: 'Start every fight with 8 Block.',
    art: 'anchor',
  },
};

export function relicChoices(rng) {
  const ids = Object.keys(RELIC_DEFS);
  const first = pick(rng, ids);
  let second = pick(rng, ids);
  let guard = 0;
  while (second === first && guard < 10) {
    second = pick(rng, ids);
    guard++;
  }
  return [first, second];
}

// Build the map: columns of rooms with links forward. Column 0 is always
// battles; the middle columns mix battles, elites, rest and treasure; the
// last column is the single boss room.
export function buildMap(rng) {
  const columns = [];
  for (let c = 0; c < MAP_COLS; c++) {
    const count = c === 0 ? 2 : range(rng, 2, 3);
    const rooms = [];
    for (let i = 0; i < count; i++) {
      let kind = 'battle';
      if (c === 2 && i === 1) kind = 'elite';
      else if (c >= 1 && c <= 3 && rng() < 0.22) kind = 'treasure';
      else if (c >= 2 && rng() < 0.25) kind = 'rest';
      if (c === 0) kind = 'battle';
      rooms.push({ id: `c${c}r${i}`, col: c, row: i, kind, next: [] });
    }
    columns.push(rooms);
  }
  columns.push([{ id: 'boss', col: MAP_COLS, row: 0, kind: 'boss', next: [] }]);

  for (let c = 0; c < columns.length - 1; c++) {
    const here = columns[c];
    const next = columns[c + 1];
    for (const room of here) {
      const near = next
        .map((n) => ({ n, d: Math.abs(n.row - room.row) }))
        .sort((a, b) => a.d - b.d);
      room.next.push(near[0].n.id);
      if (near.length > 1 && rng() < 0.5) room.next.push(near[1].n.id);
    }
    // Every room in the next column must be reachable from somewhere.
    for (const n of next) {
      const reached = here.some((r) => r.next.includes(n.id));
      if (!reached) {
        const closest = here
          .map((r) => ({ r, d: Math.abs(r.row - n.row) }))
          .sort((a, b) => a.d - b.d)[0].r;
        closest.next.push(n.id);
      }
    }
  }
  return { columns, currentId: null, col: -1 };
}

export function roomById(map, id) {
  for (const col of map.columns) {
    for (const room of col) if (room.id === id) return room;
  }
  return null;
}

// Rooms the player may enter right now: the first column at the start of
// a run, otherwise the rooms the current room links to.
export function availableRooms(map) {
  if (map.col < 0) return map.columns[0].slice();
  const current = roomById(map, map.currentId);
  if (!current) return [];
  return current.next.map((id) => roomById(map, id)).filter(Boolean);
}
