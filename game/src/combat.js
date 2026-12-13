// TIDEBOUND — the combat engine.
// Pure turn logic, no canvas and no DOM: it takes a combat object, applies
// cards, enemy intents and turn changes, and records what happened in
// `events` for the renderer to show as floating numbers. main.js owns the
// run around it; Node can import this file to simulate whole fights.

import { shuffle, range, pick } from './random.js';
import { cardEffect, cardCost } from './cards.js';
import { makeEnemy, rollIntent, POOL_BY_DEPTH, ENEMY_DEFS } from './enemies.js';
import { COMBAT } from './config.js';

export function hasRelic(run, id) {
  return run.relics.includes(id);
}

// Set up a fight in `roomKind` ('battle', 'elite' or 'boss') at map depth
// `depth`. Enemies, piles and turn one are all built here.
export function startCombat(run, roomKind, depth, rng) {
  const combat = {
    enemies: [],
    drawPile: [],
    hand: [],
    discard: [],
    turn: 0,
    energy: COMBAT.baseEnergy,
    energyMax: COMBAT.baseEnergy,
    block: 0,
    strength: 0,
    thorns: 0,
    weak: 0,
    events: [],
    over: null,
  };
  if (roomKind === 'boss') {
    combat.enemies.push(makeEnemy('leviathan', rng));
    combat.enemies.push(makeEnemy('gull', rng));
  } else if (roomKind === 'elite') {
    combat.enemies.push(makeEnemy('serpent', rng));
  } else {
    const pool = POOL_BY_DEPTH[Math.min(depth, 3)];
    const first = pick(rng, pool);
    combat.enemies.push(makeEnemy(first, rng));
    if (depth >= 2 && rng() < 0.4) {
      const second = pick(rng, pool);
      combat.enemies.push(makeEnemy(second, rng));
    }
  }
  combat.drawPile = shuffle(rng, run.deck.slice());
  if (hasRelic(run, 'anchor')) {
    combat.block = 8;
    combat.events.push({ kind: 'block', target: 'player', amount: 8 });
  }
  startTurn(run, combat, rng);
  return combat;
}

export function startTurn(run, combat, rng) {
  combat.turn += 1;
  combat.block = combat.turn === 1 ? combat.block : 0;
  combat.energy = combat.energyMax;
  if (combat.turn === 1 && hasRelic(run, 'stormeye')) combat.energy += 1;
  drawCards(combat, COMBAT.drawPerTurn, rng);
}

export function drawCards(combat, n, rng) {
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= COMBAT.maxHand) return;
    if (combat.drawPile.length === 0) {
      if (combat.discard.length === 0) return;
      combat.drawPile = shuffle(rng, combat.discard);
      combat.discard = [];
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

export function canPlay(combat, cardId) {
  return cardCost(cardId) <= combat.energy;
}

// Play the card at hand index `hi` on enemy `target` (-1: no target / all).
// Returns false when the card cannot be played.
export function playCard(run, combat, hi, target, rng) {
  const cardId = combat.hand[hi];
  if (cardId === undefined) return false;
  if (!canPlay(combat, cardId)) return false;
  const eff = cardEffect(cardId);
  combat.energy -= cardCost(cardId);
  combat.hand.splice(hi, 1);
  combat.discard.push(cardId);

  const weakMult = combat.weak > 0 ? 0.75 : 1;
  const dmg = (base) => Math.max(0, Math.floor((base + combat.strength) * weakMult));
  if (eff.damage) {
    const enemy = combat.enemies[target] || firstAlive(combat);
    if (enemy) hurtEnemy(combat, enemy, dmg(eff.damage));
  }
  if (eff.damageAll) {
    for (const enemy of combat.enemies) {
      if (!enemy.dead) hurtEnemy(combat, enemy, dmg(eff.damageAll));
    }
  }
  if (eff.block) {
    combat.block += eff.block;
    combat.events.push({ kind: 'block', target: 'player', amount: eff.block });
  }
  if (eff.draw) drawCards(combat, eff.draw, rng);
  if (eff.energy) {
    combat.energy += eff.energy;
    combat.events.push({ kind: 'energy', target: 'player', amount: eff.energy });
  }
  if (eff.strength) {
    combat.strength += eff.strength;
    combat.events.push({ kind: 'buff', target: 'player', amount: eff.strength, text: `+${eff.strength} Strength` });
  }
  if (eff.thorns) {
    combat.thorns += eff.thorns;
    combat.events.push({ kind: 'buff', target: 'player', amount: eff.thorns, text: `+${eff.thorns} Thorns` });
  }
  if (eff.heal) {
    run.hp = Math.min(run.maxHp, run.hp + eff.heal);
    combat.events.push({ kind: 'heal', target: 'player', amount: eff.heal });
  }
  checkDeaths(combat);
  return true;
}

export function firstAlive(combat) {
  return combat.enemies.find((e) => !e.dead) || null;
}

export function hurtEnemy(combat, enemy, amount) {
  let left = amount;
  if (enemy.block > 0) {
    const absorbed = Math.min(enemy.block, left);
    enemy.block -= absorbed;
    left -= absorbed;
  }
  if (left > 0) enemy.hp -= left;
  combat.events.push({ kind: 'damage', target: enemy, amount });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.dead = true;
    combat.events.push({ kind: 'info', target: enemy, text: `${enemy.name} falls!` });
  }
}

export function hurtPlayer(run, combat, amount) {
  let left = amount;
  if (combat.block > 0) {
    const absorbed = Math.min(combat.block, left);
    combat.block -= absorbed;
    left -= absorbed;
  }
  if (left > 0) {
    run.hp -= left;
    combat.events.push({ kind: 'damage', target: 'player', amount });
  } else {
    combat.events.push({ kind: 'blocked', target: 'player', amount });
  }
  if (combat.thorns > 0) {
    // Thorns bite back at whoever just hit us; the caller passes the
    // attacker through `combat._lastAttacker`.
    const attacker = combat._lastAttacker;
    if (attacker && !attacker.dead) hurtEnemy(combat, attacker, combat.thorns);
  }
}

function checkDeaths(combat) {
  if (combat.enemies.every((e) => e.dead)) combat.over = 'win';
}

// End the player's turn: every living enemy acts on its intent, then a new
// player turn begins. Returns 'win' | 'lose' | null.
export function endTurn(run, combat, rng) {
  combat.hand.forEach((c) => combat.discard.push(c));
  combat.hand = [];
  for (const enemy of combat.enemies) {
    if (enemy.dead) continue;
    const intent = enemy.intent;
    combat._lastAttacker = enemy;
    if (intent.kind === 'attack') {
      const hits = intent.hits || 1;
      for (let h = 0; h < hits; h++) {
        if (run.hp <= 0) break;
        const dmg = Math.max(0, intent.damage + enemy.strength);
        hurtPlayer(run, combat, dmg);
        if (intent.weaken) combat.weak = Math.max(combat.weak, intent.weaken);
      }
    } else if (intent.kind === 'block') {
      enemy.block += intent.block;
      combat.events.push({ kind: 'block', target: enemy, amount: intent.block });
    } else if (intent.kind === 'buff') {
      enemy.strength += intent.strength;
      combat.events.push({ kind: 'buff', target: enemy, amount: intent.strength, text: `+${intent.strength} Strength` });
    }
    if (run.hp <= 0) break;
  }
  combat._lastAttacker = null;
  if (run.hp <= 0) {
    run.hp = 0;
    combat.over = 'lose';
    return 'lose';
  }
  checkDeaths(combat);
  if (combat.over === 'win') return 'win';
  for (const enemy of combat.enemies) {
    if (!enemy.dead) rollIntent(enemy, rng);
  }
  if (combat.weak > 0) combat.weak -= 1;
  startTurn(run, combat, rng);
  return null;
}

// A whole simulated fight, for the self-test: play the first playable card
// each step, end the turn when nothing is playable, until it ends.
export function simulateFight(run, roomKind, depth, rng) {
  const combat = startCombat(run, roomKind, depth, rng);
  let steps = 0;
  while (!combat.over && steps < 500) {
    steps++;
    let played = false;
    for (let i = 0; i < combat.hand.length; i++) {
      if (canPlay(combat, combat.hand[i])) {
        const target = combat.enemies.findIndex((e) => !e.dead);
        if (playCard(run, combat, i, target, rng)) { played = true; break; }
      }
    }
    if (!played) {
      const result = endTurn(run, combat, rng);
      if (result) break;
    }
    checkDeaths(combat);
  }
  return { result: combat.over || 'timeout', steps, hpLeft: run.hp, turns: combat.turn };
}

export { ENEMY_DEFS };
export { range };
