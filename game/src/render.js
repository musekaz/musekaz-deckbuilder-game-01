// TIDEBOUND — everything the player sees, drawn on one canvas.
// Each screen has one draw function; cards, enemies and the map share the
// small helpers below. Floating damage numbers live here too: main.js feeds
// combat events in through addFloats() and the loop animates them out.

import { COLORS, VIEW_W, VIEW_H, CARD_W, CARD_H, MAP_COLS } from './config.js';
import { cardDef, cardName, cardText } from './cards.js';
import { intentLabel, intentIcon } from './enemies.js';
import { ROOM_KINDS, RELIC_DEFS } from './map.js';

const floats = [];

export function addFloats(events, positions) {
  for (const ev of events) {
    const pos = positions(ev);
    if (!pos) continue;
    let text = '';
    let color = COLORS.ink;
    if (ev.kind === 'damage') { text = `-${ev.amount}`; color = '#ff8a7a'; }
    else if (ev.kind === 'block') { text = `+${ev.amount} Block`; color = COLORS.block; }
    else if (ev.kind === 'heal') { text = `+${ev.amount} HP`; color = COLORS.green; }
    else if (ev.kind === 'energy') { text = `+${ev.amount} Energy`; color = COLORS.energy; }
    else if (ev.kind === 'buff') { text = ev.text || `+${ev.amount}`; color = COLORS.purple; }
    else if (ev.kind === 'blocked') { text = 'Blocked'; color = COLORS.block; }
    else if (ev.kind === 'info') { text = ev.text; color = COLORS.gold; }
    else continue;
    floats.push({ x: pos.x, y: pos.y, text, color, life: 1 });
  }
}

export function stepFloats(dt) {
  for (const f of floats) { f.y -= 34 * dt; f.life -= dt * 0.8; }
  for (let i = floats.length - 1; i >= 0; i--) {
    if (floats[i].life <= 0) floats.splice(i, 1);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.fillStyle = color;
  ctx.font = `500 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  const startY = y - ((lines.length - 1) * lineH) / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, startY + i * lineH));
}

// --- vector glyphs: one small drawing per art key, no images needed ---

function glyph(ctx, art, cx, cy, s, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const u = s / 2;
  ctx.beginPath();
  if (art === 'wave' || art === 'tide' || art === 'current') {
    for (let row = -1; row <= 1; row++) {
      ctx.moveTo(cx - u, cy + row * u * 0.55);
      ctx.quadraticCurveTo(cx - u / 2, cy + row * u * 0.55 - u * 0.45, cx, cy + row * u * 0.55);
      ctx.quadraticCurveTo(cx + u / 2, cy + row * u * 0.55 + u * 0.45, cx + u, cy + row * u * 0.55);
    }
    ctx.stroke();
  } else if (art === 'anchor') {
    ctx.moveTo(cx, cy - u); ctx.lineTo(cx, cy + u * 0.8);
    ctx.moveTo(cx - u * 0.6, cy - u * 0.6); ctx.lineTo(cx + u * 0.6, cy - u * 0.6);
    ctx.moveTo(cx - u, cy + u * 0.2); ctx.quadraticCurveTo(cx - u, cy + u, cx, cy + u);
    ctx.quadraticCurveTo(cx + u, cy + u, cx + u, cy + u * 0.2);
    ctx.stroke();
  } else if (art === 'slash') {
    ctx.moveTo(cx - u, cy + u); ctx.lineTo(cx + u, cy - u);
    ctx.moveTo(cx - u * 0.4, cy + u); ctx.lineTo(cx + u, cy - u * 0.4);
    ctx.stroke();
  } else if (art === 'shell' || art === 'coral') {
    ctx.arc(cx, cy + u * 0.4, u * 0.9, Math.PI, 0);
    ctx.moveTo(cx, cy + u * 0.4); ctx.lineTo(cx, cy - u * 0.5);
    ctx.moveTo(cx - u * 0.45, cy + u * 0.3); ctx.lineTo(cx - u * 0.2, cy - u * 0.4);
    ctx.moveTo(cx + u * 0.45, cy + u * 0.3); ctx.lineTo(cx + u * 0.2, cy - u * 0.4);
    ctx.stroke();
  } else if (art === 'horn') {
    // a rally burst: eight short rays around a centre dot
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.moveTo(cx + Math.cos(a) * u * 0.25, cy + Math.sin(a) * u * 0.25);
      ctx.lineTo(cx + Math.cos(a) * u, cy + Math.sin(a) * u);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, u * 0.22, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'thorn') {
    for (let i = -1; i <= 1; i++) {
      ctx.moveTo(cx + i * u * 0.6, cy + u * 0.7);
      ctx.lineTo(cx + i * u * 0.6 + u * 0.25, cy - u * 0.5);
      ctx.lineTo(cx + i * u * 0.6 + u * 0.5, cy + u * 0.7);
    }
    ctx.stroke();
  } else if (art === 'surge' || art === 'stormeye') {
    ctx.moveTo(cx + u * 0.2, cy - u); ctx.lineTo(cx - u * 0.4, cy + u * 0.1);
    ctx.lineTo(cx + u * 0.1, cy + u * 0.1); ctx.lineTo(cx - u * 0.2, cy + u);
    ctx.stroke();
  } else if (art === 'riposte') {
    ctx.moveTo(cx - u, cy - u); ctx.lineTo(cx + u, cy + u);
    ctx.moveTo(cx + u, cy - u); ctx.lineTo(cx - u, cy + u);
    ctx.stroke();
  } else if (art === 'mend') {
    ctx.fillRect(cx - u * 0.2, cy - u, u * 0.4, u * 2);
    ctx.fillRect(cx - u, cy - u * 0.2, u * 2, u * 0.4);
  } else if (art === 'gale') {
    for (let row = -1; row <= 1; row++) {
      ctx.moveTo(cx - u, cy + row * u * 0.5);
      ctx.quadraticCurveTo(cx, cy + row * u * 0.5 - u * 0.3, cx + u, cy + row * u * 0.5);
    }
    ctx.stroke();
  } else if (art === 'gull') {
    ctx.moveTo(cx - u, cy); ctx.quadraticCurveTo(cx - u * 0.3, cy - u * 0.8, cx, cy);
    ctx.quadraticCurveTo(cx + u * 0.3, cy - u * 0.8, cx + u, cy);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + u * 0.35, u * 0.3, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'crab') {
    ctx.beginPath(); ctx.arc(cx, cy, u * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - u, cy - u * 0.5, u * 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + u, cy - u * 0.5, u * 0.35, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'eel') {
    ctx.moveTo(cx - u, cy + u * 0.4);
    ctx.quadraticCurveTo(cx - u * 0.3, cy - u * 0.6, cx + u * 0.3, cy + u * 0.4);
    ctx.quadraticCurveTo(cx + u * 0.7, cy + u * 0.9, cx + u, cy);
    ctx.stroke();
  } else if (art === 'jelly') {
    ctx.beginPath(); ctx.arc(cx, cy - u * 0.1, u * 0.8, Math.PI, 0); ctx.fill();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(cx + i * u * 0.35, cy + u * 0.6);
      ctx.lineTo(cx + i * u * 0.35, cy + u * 1.1);
    }
    ctx.stroke();
  } else if (art === 'serpent') {
    ctx.beginPath(); ctx.arc(cx, cy, u * 0.7, 0, Math.PI * 1.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + u * 0.2, cy - u * 0.5, u * 0.3, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'leviathan') {
    ctx.beginPath();
    ctx.moveTo(cx - u, cy);
    ctx.quadraticCurveTo(cx, cy - u, cx + u * 0.8, cy - u * 0.2);
    ctx.quadraticCurveTo(cx + u, cy, cx + u * 0.8, cy + u * 0.2);
    ctx.quadraticCurveTo(cx, cy + u, cx - u, cy);
    ctx.fill();
    ctx.beginPath(); ctx.arc(cx + u * 0.35, cy - u * 0.25, u * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.sea; ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy, u * 0.7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBackground(ctx, t) {
  ctx.fillStyle = COLORS.sea;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(79, 209, 197, 0.05)';
  for (let i = 0; i < 5; i++) {
    const y = 120 + i * 140;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 20) {
      const yy = y + Math.sin(x / 160 + t * 0.6 + i) * 12;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.lineTo(VIEW_W, y + 60); ctx.lineTo(0, y + 60); ctx.closePath(); ctx.fill();
  }
}

function drawHpBar(ctx, x, y, w, hp, maxHp, block) {
  ctx.fillStyle = '#0a1826';
  roundRect(ctx, x, y, w, 16, 8); ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  ctx.fillStyle = COLORS.hp;
  if (frac > 0) { roundRect(ctx, x, y, w * frac, 16, 8); ctx.fill(); }
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 16, 8); ctx.stroke();
  text(ctx, `${Math.ceil(hp)} / ${maxHp}`, x + w / 2, y + 8, 11, COLORS.ink, 'center', '700');
  if (block > 0) {
    ctx.fillStyle = COLORS.block;
    ctx.beginPath(); ctx.arc(x + w + 16, y + 8, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${block}`, x + w + 16, y + 8, 12, '#0a1826', 'center', '800');
  }
}

// --- cards ---

export function cardRect(i, count, hovered) {
  const gap = 14;
  const total = count * CARD_W + (count - 1) * gap;
  const x0 = (VIEW_W - total) / 2;
  const y = hovered === i ? 540 : 560;
  return { x: x0 + i * (CARD_W + gap), y, w: CARD_W, h: CARD_H };
}

export function drawCard(ctx, cardId, x, y, opts = {}) {
  const def = cardDef(cardId);
  const hovered = !!opts.hovered;
  const disabled = !!opts.disabled;
  const w = CARD_W;
  const h = CARD_H;
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.55;
  ctx.fillStyle = COLORS.cardBack;
  ctx.strokeStyle = def.type === 'attack' ? COLORS.coral : def.type === 'power' ? COLORS.purple : COLORS.teal;
  ctx.lineWidth = hovered ? 3 : 2;
  roundRect(ctx, x, y, w, h, 12); ctx.fill(); ctx.stroke();
  // cost gem
  ctx.fillStyle = COLORS.energy;
  ctx.beginPath(); ctx.arc(x + 22, y + 22, 15, 0, Math.PI * 2); ctx.fill();
  text(ctx, `${def.cost}`, x + 22, y + 22, 17, '#231a05', 'center', '800');
  text(ctx, cardName(cardId), x + w / 2 + 14, y + 26, 14, COLORS.ink, 'center', '700');
  text(ctx, def.type.toUpperCase(), x + w / 2, y + 48, 10, COLORS.dim, 'center', '600');
  // art panel
  ctx.fillStyle = '#0d2036';
  roundRect(ctx, x + 14, y + 62, w - 28, 74, 8); ctx.fill();
  glyph(ctx, def.art, x + w / 2, y + 99, 52, def.type === 'attack' ? COLORS.coral : def.type === 'power' ? COLORS.purple : COLORS.teal);
  wrapText(ctx, cardText(cardId), x + w / 2, y + 168, w - 22, 13, COLORS.ink, 17);
  ctx.restore();
}

// --- enemies ---

export function enemyPos(i, count) {
  const total = count * 260;
  const x0 = (VIEW_W - total) / 2 + 130;
  return { x: x0 + i * 260, y: 250 };
}

export function drawEnemy(ctx, enemy, x, y, selected, t) {
  const bob = Math.sin(t * 2 + x) * 4;
  // intent bubble
  if (!enemy.dead) {
    const label = intentLabel(enemy.intent);
    ctx.fillStyle = '#fff3d6';
    roundRect(ctx, x - 78, y - 152 + bob, 156, 34, 17); ctx.fill();
    ctx.fillStyle = '#b3261e';
    ctx.beginPath(); ctx.arc(x - 58, y - 135 + bob, 12, 0, Math.PI * 2); ctx.fill();
    text(ctx, intentIcon(enemy.intent), x - 58, y - 135 + bob, 15, '#fff', 'center', '800');
    text(ctx, label, x + 12, y - 135 + bob, 13, '#231a05', 'center', '700');
  }
  // body
  ctx.save();
  if (enemy.dead) ctx.globalAlpha = 0.25;
  ctx.fillStyle = enemy.color;
  ctx.beginPath(); ctx.arc(x, y + bob, enemy.boss ? 72 : 52, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = selected ? COLORS.gold : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = selected ? 4 : 2;
  ctx.beginPath(); ctx.arc(x, y + bob, enemy.boss ? 72 : 52, 0, Math.PI * 2); ctx.stroke();
  glyph(ctx, enemy.art, x, y + bob, enemy.boss ? 92 : 66, COLORS.seaDeep);
  ctx.restore();
  // name + hp
  text(ctx, enemy.name, x, y + (enemy.boss ? 96 : 78), 15, COLORS.ink, 'center', '700');
  drawHpBar(ctx, x - 70, y + (enemy.boss ? 112 : 94), 140, enemy.hp, enemy.maxHp, enemy.block);
  if (enemy.strength > 0) text(ctx, `Strength ${enemy.strength}`, x, y + (enemy.boss ? 140 : 122), 12, COLORS.purple, 'center', '700');
}

// --- screens ---

export function drawTitle(ctx, t) {
  text(ctx, 'TIDEBOUND', VIEW_W / 2, 240, 84, COLORS.gold, 'center', '800');
  text(ctx, 'A roguelike deckbuilder on a storm-tossed sea', VIEW_W / 2, 310, 22, COLORS.dim, 'center', '500');
  glyph(ctx, 'wave', VIEW_W / 2, 400, 90, COLORS.teal);
  text(ctx, 'Build a deck. Read the intents. Reach the Leviathan.', VIEW_W / 2, 480, 18, COLORS.ink, 'center', '500');
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  text(ctx, 'Click anywhere to set sail  •  1-7 play cards  •  E ends turn  •  D views deck', VIEW_W / 2, 560, 17, COLORS.gold, 'center', '600');
  ctx.globalAlpha = 1;
  text(ctx, 'Every run: a new map, a new deck, one boss at the end.', VIEW_W / 2, 640, 15, COLORS.dim, 'center', '500');
}

export function drawMap(ctx, run, hovered) {
  text(ctx, 'CHOOSE YOUR COURSE', VIEW_W / 2, 60, 30, COLORS.gold, 'center', '800');
  text(ctx, `HP ${Math.ceil(run.hp)} / ${run.maxHp}    Deck ${run.deck.length} cards    Relics ${run.relics.length ? run.relics.map((r) => RELIC_DEFS[r].name).join(', ') : 'none yet'}`, VIEW_W / 2, 96, 16, COLORS.dim, 'center', '500');
  const avail = run._available || [];
  const cols = run.map.columns;
  const xFor = (c) => 150 + c * ((VIEW_W - 300) / MAP_COLS);
  // links
  ctx.strokeStyle = 'rgba(157, 184, 204, 0.5)';
  ctx.lineWidth = 2;
  for (const col of cols) {
    for (const room of col) {
      for (const nid of room.next) {
        const to = cols.flat().find((r) => r.id === nid);
        if (!to) continue;
        ctx.beginPath();
        ctx.moveTo(xFor(room.col), 180 + room.row * 130 + (room.col === MAP_COLS ? 0 : 0));
        ctx.lineTo(xFor(to.col), 180 + to.row * 130);
        ctx.stroke();
      }
    }
  }
  for (const col of cols) {
    for (const room of col) {
      const x = xFor(room.col);
      const y = 180 + room.row * 130;
      const isHere = run.map.currentId === room.id;
      const isAvail = avail.some((r) => r.id === room.id);
      const isHover = hovered === room.id;
      ctx.fillStyle = room.kind === 'boss' ? '#7a1f1f' : room.kind === 'elite' ? '#5b3a8a' : room.kind === 'rest' ? '#1f5b3a' : room.kind === 'treasure' ? '#6b5518' : COLORS.panel;
      ctx.strokeStyle = isHere ? COLORS.gold : isAvail ? COLORS.teal : COLORS.panelEdge;
      ctx.lineWidth = isAvail || isHere ? 3.5 : 2;
      ctx.beginPath(); ctx.arc(x, y, isHover ? 34 : 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      text(ctx, ROOM_KINDS[room.kind].icon, x, y, 20, COLORS.ink, 'center', '800');
      text(ctx, ROOM_KINDS[room.kind].label, x, y + 48, 13, isAvail ? COLORS.teal : COLORS.dim, 'center', '600');
    }
  }
  text(ctx, 'Click a glowing room to sail there. The boss waits at the end.', VIEW_W / 2, 730, 16, COLORS.dim, 'center', '500');
}

export function drawCombat(ctx, run, combat, ui, t) {
  // top bar
  text(ctx, `Floor ${run.map.col + 1} of ${MAP_COLS + 1}`, 90, 34, 15, COLORS.dim, 'left', '600');
  text(ctx, `Draw ${combat.drawPile.length}  ·  Discard ${combat.discard.length}  ·  Deck ${run.deck.length}  (D views deck)`, 90, 60, 14, COLORS.dim, 'left', '500');
  text(ctx, `Turn ${combat.turn}`, VIEW_W - 90, 34, 15, COLORS.dim, 'right', '600');
  // enemies
  combat.enemies.forEach((e, i) => {
    const p = enemyPos(i, combat.enemies.length);
    drawEnemy(ctx, e, p.x, p.y, ui.selectedEnemy === i, t);
  });
  // player panel
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  roundRect(ctx, 40, 470, 250, 92, 12); ctx.fill(); ctx.stroke();
  text(ctx, 'Tidecaller', 165, 492, 16, COLORS.ink, 'center', '700');
  drawHpBar(ctx, 60, 510, 170, run.hp, run.maxHp, combat.block);
  if (combat.strength > 0) text(ctx, `Strength ${combat.strength}`, 165, 548, 13, COLORS.purple, 'center', '700');
  if (combat.thorns > 0) text(ctx, `Thorns ${combat.thorns}`, 165, 548, 13, COLORS.teal, 'center', '700');
  if (combat.weak > 0) text(ctx, `Weak ${combat.weak}`, 165, 548, 13, COLORS.coral, 'center', '700');
  // energy orb
  text(ctx, `ENERGY`, 1010, 470, 12, COLORS.energy, 'center', '700');
  ctx.fillStyle = COLORS.energy;
  ctx.beginPath(); ctx.arc(1010, 516, 34, 0, Math.PI * 2); ctx.fill();
  text(ctx, `${combat.energy}`, 1010, 516, 30, '#231a05', 'center', '800');
  // end turn button
  const et = { x: 1080, y: 600, w: 150, h: 52 };
  ctx.fillStyle = ui.endHover ? '#c98f2e' : COLORS.gold;
  roundRect(ctx, et.x, et.y, et.w, et.h, 10); ctx.fill();
  text(ctx, 'END TURN  (E)', et.x + et.w / 2, et.y + et.h / 2, 16, '#231a05', 'center', '800');
  // hand
  combat.hand.forEach((cardId, i) => {
    const r = cardRect(i, combat.hand.length, ui.hoverCard);
    drawCard(ctx, cardId, r.x, r.y, { hovered: ui.hoverCard === i, disabled: !ui.canPlay[i] });
  });
  // floats
  for (const f of floats) {
    ctx.globalAlpha = Math.max(0, f.life);
    text(ctx, f.text, f.x, f.y, 20, f.color, 'center', '800');
    ctx.globalAlpha = 1;
  }
}

export function drawReward(ctx, choices, hovered) {
  text(ctx, 'THE TIDE OFFERS YOU A CARD', VIEW_W / 2, 110, 30, COLORS.gold, 'center', '800');
  text(ctx, 'Take one, or skip and keep your deck lean.', VIEW_W / 2, 148, 17, COLORS.dim, 'center', '500');
  choices.forEach((cardId, i) => {
    const x = 340 + i * 200;
    drawCard(ctx, cardId, x, 260, { hovered: hovered === i });
  });
  const skip = { x: 565, y: 540, w: 150, h: 52 };
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  roundRect(ctx, skip.x, skip.y, skip.w, skip.h, 10); ctx.fill(); ctx.stroke();
  text(ctx, 'Skip', skip.x + skip.w / 2, skip.y + skip.h / 2, 17, COLORS.ink, 'center', '700');
}

export function drawRest(ctx, run, hovered) {
  text(ctx, 'A QUIET COVE', VIEW_W / 2, 110, 30, COLORS.gold, 'center', '800');
  text(ctx, `HP ${Math.ceil(run.hp)} / ${run.maxHp} — rest a while before the next fight.`, VIEW_W / 2, 148, 17, COLORS.dim, 'center', '500');
  const opts = [
    { id: 'heal', title: 'Rest and mend', desc: `Heal ${Math.ceil(run.maxHp * 0.3)} HP` },
    { id: 'upgrade', title: 'Sharpen a card', desc: 'Upgrade a random card in your deck' },
  ];
  opts.forEach((o, i) => {
    const x = 340 + i * 300;
    ctx.fillStyle = hovered === o.id ? '#1d3a57' : COLORS.panel;
    ctx.strokeStyle = hovered === o.id ? COLORS.teal : COLORS.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, 260, 260, 150, 14); ctx.fill(); ctx.stroke();
    text(ctx, o.title, x + 130, 310, 20, COLORS.ink, 'center', '700');
    wrapText(ctx, o.desc, x + 130, 360, 220, 15, COLORS.dim, 20);
  });
}

export function drawTreasure(ctx, choices, hovered) {
  text(ctx, 'A SUNKEN CHEST', VIEW_W / 2, 110, 30, COLORS.gold, 'center', '800');
  text(ctx, 'Choose one relic. It stays with you for the whole run.', VIEW_W / 2, 148, 17, COLORS.dim, 'center', '500');
  choices.forEach((id, i) => {
    const def = RELIC_DEFS[id];
    const x = 340 + i * 300;
    ctx.fillStyle = hovered === id ? '#1d3a57' : COLORS.panel;
    ctx.strokeStyle = hovered === id ? COLORS.gold : COLORS.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, 260, 260, 170, 14); ctx.fill(); ctx.stroke();
    glyph(ctx, def.art, x + 130, 320, 64, COLORS.gold);
    text(ctx, def.name, x + 130, 372, 20, COLORS.ink, 'center', '700');
    wrapText(ctx, def.text, x + 130, 410, 220, 15, COLORS.dim, 20);
  });
}

export function drawVictory(ctx, run) {
  text(ctx, 'THE SEA IS CALM', VIEW_W / 2, 260, 54, COLORS.gold, 'center', '800');
  text(ctx, 'The Leviathan sinks. Your deck carried you through every room.', VIEW_W / 2, 330, 20, COLORS.ink, 'center', '500');
  text(ctx, `Final deck: ${run.deck.length} cards    Relics: ${run.relics.map((r) => RELIC_DEFS[r].name).join(', ') || 'none'}`, VIEW_W / 2, 380, 16, COLORS.dim, 'center', '500');
  text(ctx, 'Click to sail again', VIEW_W / 2, 480, 18, COLORS.gold, 'center', '600');
}

export function drawDefeat(ctx, run) {
  text(ctx, 'THE TIDE TAKES YOU', VIEW_W / 2, 260, 54, COLORS.coral, 'center', '800');
  text(ctx, `You fell on floor ${run.map.col + 1} of ${MAP_COLS + 1}. The sea keeps your deck.`, VIEW_W / 2, 330, 20, COLORS.ink, 'center', '500');
  text(ctx, 'Click to try a new run', VIEW_W / 2, 480, 18, COLORS.gold, 'center', '600');
}

export function drawDeckOverlay(ctx, deck) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, `YOUR DECK — ${deck.length} cards`, VIEW_W / 2, 70, 28, COLORS.gold, 'center', '800');
  const counts = {};
  for (const c of deck) counts[c] = (counts[c] || 0) + 1;
  const ids = Object.keys(counts);
  ids.forEach((id, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const x = 190 + col * 190;
    const y = 120 + row * 240;
    drawCard(ctx, id, x, y);
    if (counts[id] > 1) text(ctx, `x${counts[id]}`, x + CARD_W - 12, y + CARD_H - 12, 16, COLORS.gold, 'right', '800');
  });
  text(ctx, 'Press D or click to close', VIEW_W / 2, 750, 15, COLORS.dim, 'center', '500');
}

export function drawFloatsOnly(ctx) {
  for (const f of floats) {
    ctx.globalAlpha = Math.max(0, f.life);
    text(ctx, f.text, f.x, f.y, 20, f.color, 'center', '800');
    ctx.globalAlpha = 1;
  }
}

export { drawBackground };
