// TIDEBOUND — the game itself: run state, screens, clicks and the loop.
// main.js wires the modules together: it owns the run (hp, deck, relics,
// map), moves between screens (title, map, combat, reward, rest, treasure,
// victory, defeat), and turns clicks and keys into combat calls. The rules
// live in combat.js, cards.js, enemies.js and map.js; the drawing lives in
// render.js. URL hooks for testing and screenshots: ?shot=combat|map|
// reward|boss|victory sets up a fixed scene, ?auto=1 plays the game itself
// and writes the result into #autolog and the page title.

import { VIEW_W, VIEW_H, COMBAT } from './config.js';
import { makeRng } from './random.js';
import { starterDeck, rewardChoices, cardCost } from './cards.js';
import { buildMap, availableRooms, roomById, relicChoices } from './map.js';
import { startCombat, playCard, endTurn, canPlay, firstAlive } from './combat.js';
import {
  drawBackground, drawTitle, drawMap, drawCombat, drawReward, drawRest,
  drawTreasure, drawVictory, drawDefeat, drawDeckOverlay, cardRect,
  enemyPos, addFloats, stepFloats,
} from './render.js';
import { attachInput, inRect, inCircle } from './input.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

let rng = makeRng((Date.now() % 2147483647) || 1);
let run = null;
let combat = null;
let t = 0;
let last = 0;

const ui = {
  hoverCard: -1, hoverRoom: null, endHover: false,
  selectedEnemy: -1, canPlay: [], showDeck: false, hoverChoice: -1,
};

function mapNodePos(room) {
  return {
    x: 150 + room.col * ((VIEW_W - 300) / 5),
    y: 180 + room.row * 130,
  };
}

function newRun(seed) {
  rng = makeRng(seed);
  run = {
    hp: COMBAT.playerMaxHp, maxHp: COMBAT.playerMaxHp,
    deck: starterDeck(), relics: [],
    map: buildMap(rng), screen: 'map',
    reward: [], treasure: [],
  };
  combat = null;
  ui.selectedEnemy = -1;
  ui.showDeck = false;
  run._available = availableRooms(run.map);
}

function enterRoom(room) {
  run.map.currentId = room.id;
  run.map.col = room.col;
  run._available = [];
  if (room.kind === 'battle' || room.kind === 'elite' || room.kind === 'boss') {
    combat = startCombat(run, room.kind, room.col, rng);
    run.screen = 'combat';
    ui.selectedEnemy = -1;
    refreshCanPlay();
    drainEvents();
  } else if (room.kind === 'rest') {
    run.screen = 'rest';
  } else if (room.kind === 'treasure') {
    run.treasure = relicChoices(rng);
    run.screen = 'treasure';
  }
}

function refreshCanPlay() {
  ui.canPlay = combat ? combat.hand.map((c) => canPlay(combat, c)) : [];
}

function eventPos(ev) {
  if (ev.target === 'player') return { x: 165, y: 470 };
  if (combat) {
    const i = combat.enemies.indexOf(ev.target);
    if (i >= 0) {
      const p = enemyPos(i, combat.enemies.length);
      return { x: p.x, y: p.y - 60 };
    }
  }
  return null;
}

function drainEvents() {
  if (!combat) return;
  if (combat.events.length) {
    addFloats(combat.events, eventPos);
    combat.events.length = 0;
  }
}

function finishCombat(result) {
  drainEvents();
  if (result === 'win') {
    sfx.win();
    if (run.map.currentId === 'boss') {
      run.screen = 'victory';
      combat = null;
      return;
    }
    if (run.relics.includes('coral')) {
      run.hp = Math.min(run.maxHp, run.hp + 5);
    }
    run.reward = rewardChoices(rng);
    run.screen = 'reward';
    combat = null;
  } else {
    sfx.lose();
    run.screen = 'defeat';
    combat = null;
  }
}

function tryPlayCard(i) {
  if (!combat || run.screen !== 'combat') return;
  if (i < 0 || i >= combat.hand.length) return;
  if (!canPlay(combat, combat.hand[i])) return;
  let target = ui.selectedEnemy;
  if (target < 0 || combat.enemies[target]?.dead) {
    target = combat.enemies.findIndex((e) => !e.dead);
  }
  const cardId = combat.hand[i];
  if (playCard(run, combat, i, target, rng)) {
    sfx.play();
    drainEvents();
    refreshCanPlay();
    if (combat.over) finishCombat(combat.over);
  }
}

function doEndTurn() {
  if (!combat || run.screen !== 'combat') return;
  sfx.endTurn();
  const result = endTurn(run, combat, rng);
  drainEvents();
  refreshCanPlay();
  if (result) finishCombat(result);
  else if (combat.over) finishCombat(combat.over);
}

// --- clicks ---

function onClick(x, y) {
  if (ui.showDeck) { ui.showDeck = false; return; }
  if (!run) return;
  if (run.screen === 'title') { newRun((Date.now() % 2147483647) || 1); return; }
  if (run.screen === 'victory' || run.screen === 'defeat') {
    newRun((Date.now() % 2147483647) || 1);
    return;
  }
  if (run.screen === 'map') {
    for (const room of run._available) {
      const p = mapNodePos(room);
      if (inCircle(x, y, p.x, p.y, 34)) { enterRoom(room); return; }
    }
    return;
  }
  if (run.screen === 'combat' && combat) {
    if (inRect(x, y, { x: 1080, y: 600, w: 150, h: 52 })) { doEndTurn(); return; }
    for (let i = 0; i < combat.enemies.length; i++) {
      const e = combat.enemies[i];
      if (e.dead) continue;
      const p = enemyPos(i, combat.enemies.length);
      if (inCircle(x, y, p.x, p.y, 70)) { ui.selectedEnemy = i; return; }
    }
    for (let i = 0; i < combat.hand.length; i++) {
      const r = cardRect(i, combat.hand.length, ui.hoverCard);
      if (inRect(x, y, r)) { tryPlayCard(i); return; }
    }
    return;
  }
  if (run.screen === 'reward') {
    for (let i = 0; i < run.reward.length; i++) {
      const r = { x: 340 + i * 200, y: 260, w: 150, h: 205 };
      if (inRect(x, y, r)) {
        run.deck.push(run.reward[i]);
        sfx.pick();
        run.screen = 'map';
        run._available = availableRooms(run.map);
        return;
      }
    }
    if (inRect(x, y, { x: 565, y: 540, w: 150, h: 52 })) {
      run.screen = 'map';
      run._available = availableRooms(run.map);
    }
    return;
  }
  if (run.screen === 'rest') {
    if (inRect(x, y, { x: 340, y: 260, w: 260, h: 150 })) {
      run.hp = Math.min(run.maxHp, run.hp + Math.ceil(run.maxHp * 0.3));
      sfx.pick();
      run.screen = 'map';
      run._available = availableRooms(run.map);
      return;
    }
    if (inRect(x, y, { x: 640, y: 260, w: 260, h: 150 })) {
      const idx = Math.floor(rng() * run.deck.length);
      const card = run.deck[idx];
      if (card && !card.endsWith('+')) run.deck[idx] = `${card}+`;
      sfx.pick();
      run.screen = 'map';
      run._available = availableRooms(run.map);
    }
    return;
  }
  if (run.screen === 'treasure') {
    for (let i = 0; i < run.treasure.length; i++) {
      const r = { x: 340 + i * 300, y: 260, w: 260, h: 170 };
      if (inRect(x, y, r)) {
        run.relics.push(run.treasure[i]);
        sfx.pick();
        run.screen = 'map';
        run._available = availableRooms(run.map);
        return;
      }
    }
  }
}

function onHover(x, y) {
  ui.hoverCard = -1;
  ui.hoverRoom = null;
  ui.endHover = false;
  ui.hoverChoice = -1;
  if (!run) return;
  if (run.screen === 'map') {
    for (const room of run._available) {
      const p = mapNodePos(room);
      if (inCircle(x, y, p.x, p.y, 34)) ui.hoverRoom = room.id;
    }
  } else if (run.screen === 'combat' && combat) {
    ui.endHover = inRect(x, y, { x: 1080, y: 600, w: 150, h: 52 });
    for (let i = 0; i < combat.hand.length; i++) {
      const r = cardRect(i, combat.hand.length, ui.hoverCard);
      if (inRect(x, y, r)) ui.hoverCard = i;
    }
  } else if (run.screen === 'reward') {
    for (let i = 0; i < run.reward.length; i++) {
      if (inRect(x, y, { x: 340 + i * 200, y: 260, w: 150, h: 205 })) ui.hoverChoice = i;
    }
  } else if (run.screen === 'rest') {
    if (inRect(x, y, { x: 340, y: 260, w: 260, h: 150 })) ui.hoverChoice = 'heal';
    if (inRect(x, y, { x: 640, y: 260, w: 260, h: 150 })) ui.hoverChoice = 'upgrade';
  } else if (run.screen === 'treasure') {
    for (let i = 0; i < run.treasure.length; i++) {
      if (inRect(x, y, { x: 340 + i * 300, y: 260, w: 260, h: 170 })) ui.hoverChoice = run.treasure[i];
    }
  }
}

function onKey(key) {
  if (key === 'm') { toggleMute(); return; }
  if (key === 'd') {
    if (run && run.screen !== 'title') ui.showDeck = !ui.showDeck;
    return;
  }
  if (ui.showDeck) { if (key === 'escape') ui.showDeck = false; return; }
  if (!run) return;
  if (key === 'enter' || key === ' ') {
    if (run.screen === 'title' || run.screen === 'victory' || run.screen === 'defeat') {
      newRun((Date.now() % 2147483647) || 1);
    }
    return;
  }
  if (run.screen === 'combat' && combat) {
    if (key === 'e') { doEndTurn(); return; }
    const n = parseInt(key, 10);
    if (n >= 1 && n <= 9) tryPlayCard(n - 1);
  }
}

// --- screenshot scenes and the autoplay self-test ---

function setupShot(name) {
  if (name === 'combat') {
    newRun(1337);
    enterRoom(run._available[0]);
    combat.hand = ['strike', 'guard', 'tidepull', 'heavy', 'swift'];
    combat.energy = 2;
    run.hp = 48;
    combat.block = 5;
    const e = firstAlive(combat);
    if (e) e.intent = { kind: 'attack', damage: 7 };
    refreshCanPlay();
  } else if (name === 'map') {
    newRun(1337);
  } else if (name === 'reward') {
    newRun(1337);
    enterRoom(run._available[0]);
    for (const e of combat.enemies) { e.hp = 0; e.dead = true; }
    combat.over = 'win';
    finishCombat('win');
  } else if (name === 'boss') {
    newRun(1337);
    run.map.col = 5;
    const boss = roomById(run.map, 'boss');
    enterRoom(boss);
    combat.hand = ['heavy', 'guard', 'current', 'rally', 'strike'];
    run.hp = 52;
    refreshCanPlay();
  } else if (name === 'victory') {
    newRun(1337);
    run.deck.push('heavy', 'current', 'rally');
    run.relics.push('coral', 'stormeye');
    run.screen = 'victory';
  }
}

const autolog = [];
function logAuto(msg) {
  autolog.push(msg);
  console.log(`AUTO: ${msg}`);
  const el = document.getElementById('autolog');
  if (el) el.textContent = autolog.join('\n');
  document.title = `TIDEBOUND auto: ${msg}`;
}

function autoplayStep() {
  if (!run) return;
  if (run.screen === 'victory') { logAuto(`VICTORY hp=${Math.ceil(run.hp)} deck=${run.deck.length}`); return; }
  if (run.screen === 'defeat') { logAuto(`DEFEAT floor=${run.map.col + 1}`); return; }
  if (run.screen === 'title') { newRun(20261213); logAuto('run started'); return; }
  if (run.screen === 'map') {
    const rooms = run._available;
    if (!rooms.length) { logAuto('ERROR no rooms'); return; }
    const room = rooms[Math.floor(rng() * rooms.length)];
    logAuto(`enter ${room.kind} col=${room.col}`);
    enterRoom(room);
    return;
  }
  if (run.screen === 'combat' && combat) {
    for (let i = 0; i < combat.hand.length; i++) {
      if (canPlay(combat, combat.hand[i])) {
        const playedId = combat.hand[i];
        const before = combat.enemies.map((e) => e.hp).join(',');
        tryPlayCard(i);
        const after = combat ? combat.enemies.map((e) => e.hp).join(',') : 'fight over';
        logAuto(`play ${playedId} enemies ${before} -> ${after}`);
        if (run.screen !== 'combat') return;
        return;
      }
    }
    logAuto(`end turn ${combat.turn} hp=${Math.ceil(run.hp)}`);
    doEndTurn();
    return;
  }
  if (run.screen === 'reward') {
    const pickCard = run.reward[0];
    run.deck.push(pickCard);
    logAuto(`reward took ${pickCard}`);
    run.screen = 'map';
    run._available = availableRooms(run.map);
    return;
  }
  if (run.screen === 'rest') {
    run.hp = Math.min(run.maxHp, run.hp + Math.ceil(run.maxHp * 0.3));
    logAuto(`rest heal hp=${Math.ceil(run.hp)}`);
    run.screen = 'map';
    run._available = availableRooms(run.map);
    return;
  }
  if (run.screen === 'treasure') {
    run.relics.push(run.treasure[0]);
    logAuto(`relic took ${run.treasure[0]}`);
    run.screen = 'map';
    run._available = availableRooms(run.map);
  }
}

// --- boot and loop ---

function draw() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawBackground(ctx, t);
  if (!run) { drawTitle(ctx, t); return; }
  if (run.screen === 'title') drawTitle(ctx, t);
  else if (run.screen === 'map') drawMap(ctx, run, ui.hoverRoom);
  else if (run.screen === 'combat' && combat) drawCombat(ctx, run, combat, ui, t);
  else if (run.screen === 'reward') drawReward(ctx, run.reward, ui.hoverChoice);
  else if (run.screen === 'rest') drawRest(ctx, run, ui.hoverChoice);
  else if (run.screen === 'treasure') drawTreasure(ctx, run.treasure, ui.hoverChoice);
  else if (run.screen === 'victory') drawVictory(ctx, run);
  else if (run.screen === 'defeat') drawDefeat(ctx, run);
  if (ui.showDeck && run) drawDeckOverlay(ctx, run.deck);
}

function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  t += dt;
  stepFloats(dt);
  draw();
  requestAnimationFrame(frame);
}

attachInput(canvas, { click: onClick, hover: onHover, key: onKey });

run = { screen: 'title', hp: COMBAT.playerMaxHp, maxHp: COMBAT.playerMaxHp, deck: [], relics: [], map: null, reward: [], treasure: [] };

const shot = params.get('shot');
if (shot) setupShot(shot);
if (params.get('auto') === '1') {
  const pre = document.createElement('pre');
  pre.id = 'autolog';
  pre.style.cssText = 'position:fixed;left:0;top:0;font-size:10px;color:#fff;opacity:0.01;pointer-events:none;';
  document.body.appendChild(pre);
  setInterval(autoplayStep, 200);
}
requestAnimationFrame(frame);
