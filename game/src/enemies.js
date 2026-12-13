// TIDEBOUND — the enemies and their intents.
// An intent is what an enemy will do on its next turn, shown to the player
// before it acts: Attack (damage), Block (gain block), Buff (gain
// strength) or Weaken (apply Weak). Each enemy has a small table of intents
// it picks from, so fights stay readable but not identical every time.

export const ENEMY_DEFS = {
  gull: {
    name: 'Screech Gull', hp: 16, art: 'gull', color: '#e8eef5',
    intents: [
      { kind: 'attack', damage: 5 },
      { kind: 'attack', damage: 7 },
      { kind: 'attack', damage: 5 },
    ],
  },
  crab: {
    name: 'Pincher Crab', hp: 26, art: 'crab', color: '#ff9d6b',
    intents: [
      { kind: 'attack', damage: 6 },
      { kind: 'block', block: 9 },
      { kind: 'attack', damage: 8 },
    ],
  },
  eel: {
    name: 'Murky Eel', hp: 20, art: 'eel', color: '#b79cff',
    intents: [
      { kind: 'attack', damage: 4, weaken: 1 },
      { kind: 'attack', damage: 8 },
      { kind: 'attack', damage: 4, weaken: 1 },
    ],
  },
  jelly: {
    name: 'Sting Jelly', hp: 14, art: 'jelly', color: '#7ddcfa',
    intents: [
      { kind: 'attack', damage: 3, hits: 2 },
      { kind: 'attack', damage: 6 },
    ],
  },
  serpent: {
    name: 'Storm Serpent', hp: 42, art: 'serpent', color: '#4fd1c5', elite: true,
    intents: [
      { kind: 'attack', damage: 10 },
      { kind: 'attack', damage: 6, hits: 2 },
      { kind: 'buff', strength: 2 },
      { kind: 'attack', damage: 12 },
    ],
  },
  leviathan: {
    name: 'The Leviathan', hp: 60, art: 'leviathan', color: '#f2c14e', boss: true,
    intents: [
      { kind: 'attack', damage: 12 },
      { kind: 'attack', damage: 7, hits: 2 },
      { kind: 'block', block: 12 },
      { kind: 'buff', strength: 2 },
      { kind: 'attack', damage: 16 },
    ],
  },
};

// Which enemies can appear in a normal fight on each map column.
export const POOL_BY_DEPTH = {
  0: ['gull', 'crab'],
  1: ['gull', 'crab', 'eel'],
  2: ['crab', 'eel', 'jelly'],
  3: ['eel', 'jelly', 'crab'],
};

// Build a live enemy from a def id: current hp, block, strength, weak and
// the intent it is showing this turn.
export function makeEnemy(id, rng) {
  const def = ENEMY_DEFS[id];
  const enemy = {
    id, name: def.name, art: def.art, color: def.color,
    maxHp: def.hp, hp: def.hp, block: 0, strength: 0, weak: 0,
    intent: null, dead: false, elite: !!def.elite, boss: !!def.boss,
  };
  rollIntent(enemy, rng);
  return enemy;
}

export function rollIntent(enemy, rng) {
  const def = ENEMY_DEFS[enemy.id];
  const table = def.intents;
  enemy.intent = { ...table[Math.floor(rng() * table.length)] };
}

// Human words for an intent, shown above the enemy.
export function intentLabel(intent) {
  if (intent.kind === 'attack') {
    const hits = intent.hits && intent.hits > 1 ? ` x${intent.hits}` : '';
    const weak = intent.weaken ? ' + Weak' : '';
    return `Attack ${intent.damage}${hits}${weak}`;
  }
  if (intent.kind === 'block') return `Block ${intent.block}`;
  if (intent.kind === 'buff') return `+${intent.strength} Strength`;
  if (intent.kind === 'weaken') return 'Weaken';
  return '';
}

// Short icon text drawn in the intent bubble.
export function intentIcon(intent) {
  if (intent.kind === 'attack') return '!';
  if (intent.kind === 'block') return '#';
  if (intent.kind === 'buff') return '+';
  return '?';
}
