// TIDEBOUND — the card catalogue.
// Every card is data: its cost, its type, the words on it and the effect
// combat.js applies. Upgraded cards ("id+") are the same card with the
// stronger numbers in `up`. Nothing here touches the canvas or the DOM.

export const CARD_DEFS = {
  strike: {
    name: 'Wave Strike', cost: 1, type: 'attack', art: 'wave',
    text: 'Deal 6 damage.',
    effect: { damage: 6 }, up: { damage: 9 },
  },
  heavy: {
    name: 'Anchor Slam', cost: 2, type: 'attack', art: 'anchor',
    text: 'Deal 11 damage.',
    effect: { damage: 11 }, up: { damage: 15 },
  },
  swift: {
    name: 'Swift Cut', cost: 0, type: 'attack', art: 'slash',
    text: 'Deal 3 damage. Draw 1 card.',
    effect: { damage: 3, draw: 1 }, up: { damage: 5, draw: 1 },
  },
  guard: {
    name: 'Shell Guard', cost: 1, type: 'skill', art: 'shell',
    text: 'Gain 5 Block.',
    effect: { block: 5 }, up: { block: 8 },
  },
  wall: {
    name: 'Coral Wall', cost: 2, type: 'skill', art: 'coral',
    text: 'Gain 10 Block.',
    effect: { block: 10 }, up: { block: 14 },
  },
  tidepull: {
    name: 'Tide Pull', cost: 1, type: 'attack', art: 'tide',
    text: 'Deal 4 damage. Draw 1 card.',
    effect: { damage: 4, draw: 1 }, up: { damage: 6, draw: 2 },
  },
  rally: {
    name: 'Rally Cry', cost: 1, type: 'power', art: 'horn',
    text: 'Gain 2 Strength.',
    effect: { strength: 2 }, up: { strength: 3 },
  },
  thorn: {
    name: 'Thorn Shell', cost: 1, type: 'power', art: 'thorn',
    text: 'Gain 3 Thorns.',
    effect: { thorns: 3 }, up: { thorns: 5 },
  },
  surge: {
    name: 'Surge', cost: 0, type: 'skill', art: 'surge',
    text: 'Gain 1 Energy.',
    effect: { energy: 1 }, up: { energy: 2 },
  },
  riposte: {
    name: 'Riposte', cost: 1, type: 'attack', art: 'riposte',
    text: 'Deal 5 damage. Gain 3 Block.',
    effect: { damage: 5, block: 3 }, up: { damage: 8, block: 5 },
  },
  current: {
    name: 'Deep Current', cost: 2, type: 'attack', art: 'current',
    text: 'Deal 8 damage. Draw 2 cards.',
    effect: { damage: 8, draw: 2 }, up: { damage: 11, draw: 2 },
  },
  mend: {
    name: 'Mend', cost: 1, type: 'skill', art: 'mend',
    text: 'Heal 4 HP.',
    effect: { heal: 4 }, up: { heal: 7 },
  },
  gale: {
    name: 'Gale', cost: 1, type: 'attack', art: 'gale',
    text: 'Deal 3 damage to ALL enemies.',
    effect: { damageAll: 3 }, up: { damageAll: 5 },
  },
};

// The deck a new run starts with.
export function starterDeck() {
  return [
    'strike', 'strike', 'strike', 'strike',
    'guard', 'guard', 'guard', 'guard',
    'swift', 'surge',
  ];
}

// Three different cards offered as a reward after a fight.
export function rewardChoices(rng) {
  const ids = Object.keys(CARD_DEFS);
  const pool = [];
  while (pool.length < 3) {
    const id = ids[Math.floor(rng() * ids.length)];
    if (!pool.includes(id)) pool.push(id);
  }
  return pool;
}

export function cardName(cardId) {
  const base = cardId.endsWith('+') ? cardId.slice(0, -1) : cardId;
  const def = CARD_DEFS[base];
  return cardId.endsWith('+') ? `${def.name}+` : def.name;
}

export function cardDef(cardId) {
  const base = cardId.endsWith('+') ? cardId.slice(0, -1) : cardId;
  return CARD_DEFS[base];
}

// The merged effect of a card id (base numbers, or the upgraded ones).
export function cardEffect(cardId) {
  const def = cardDef(cardId);
  const up = cardId.endsWith('+') && def.up ? def.up : {};
  return { ...def.effect, ...up };
}

export function cardCost(cardId) {
  return cardDef(cardId).cost;
}

// One-line text for the card, with the upgraded numbers swapped in.
export function cardText(cardId) {
  const def = cardDef(cardId);
  if (!cardId.endsWith('+') || !def.up) return def.text;
  let text = def.text;
  const eff = def.effect;
  const up = def.up;
  for (const key of Object.keys(up)) {
    if (eff[key] !== undefined) text = text.replace(String(eff[key]), String(up[key]));
  }
  return text;
}
