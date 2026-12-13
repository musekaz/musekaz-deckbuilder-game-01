// TIDEBOUND — shared constants for the whole game.
// One place for every number the screens agree on: canvas size, colours,
// layout anchors. Nothing here knows about the DOM.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const COLORS = {
  sea: '#0b1e33',
  seaDeep: '#071224',
  panel: '#12283f',
  panelEdge: '#2b4d6e',
  gold: '#f2c14e',
  ink: '#eaf3fb',
  dim: '#9db8cc',
  teal: '#4fd1c5',
  coral: '#ff7a6b',
  green: '#7ddc8a',
  purple: '#b79cff',
  cardBack: '#1d3a57',
  cardEdge: '#5a8ab0',
  hp: '#ff6b6b',
  block: '#7db9e8',
  energy: '#ffd166',
};

export const COMBAT = {
  baseEnergy: 3,
  drawPerTurn: 5,
  maxHand: 10,
  playerMaxHp: 60,
};

export const MAP_COLS = 5; // columns of rooms before the boss column

export const CARD_W = 150;
export const CARD_H = 205;
