// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule depends on the
// screen size. Collapse Lab: build with beams, crates, balls and wheels, then
// knock it all down with a wrecking ball or a bomb.

export const FIELD = { width: 1280, height: 720, groundY: 648 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const GRAVITY = 1500;
export const MAX_BODIES = 140;

export const MATERIALS = {
  wood: { density: 0.0016, restitution: 0.08, friction: 0.55, fill: '#b07a3f', dark: '#8a5c2c', light: '#d09a58' },
  crate: { density: 0.0012, restitution: 0.05, friction: 0.6, fill: '#c98f4e', dark: '#9a6a33', light: '#e0aa68' },
  stone: { density: 0.0026, restitution: 0.02, friction: 0.7, fill: '#8d99a6', dark: '#6b7683', light: '#aab4bf' },
  metal: { density: 0.0032, restitution: 0.25, friction: 0.25, fill: '#9aa7b5', dark: '#6e7b8a', light: '#cdd6df' },
  wheel: { density: 0.0018, restitution: 0.35, friction: 0.9, fill: '#3a3f47', dark: '#23262c', light: '#5a616d' },
  bomb: { density: 0.002, restitution: 0.1, friction: 0.4, fill: '#22242a', dark: '#101114', light: '#454a55' },
  static: { density: 0, restitution: 0.1, friction: 0.8, fill: '#7c6a52', dark: '#5d4f3c', light: '#97805f' },
};

export const TOOL_DEFS = [
  { id: 'plank', name: 'Beam', key: '1', hint: 'Click to place a wooden beam (R rotates)' },
  { id: 'crate', name: 'Crate', key: '2', hint: 'Click to place a crate' },
  { id: 'stone', name: 'Stone', key: '3', hint: 'Click to place a heavy stone block' },
  { id: 'ball', name: 'Ball', key: '4', hint: 'Click to drop a steel ball' },
  { id: 'wheel', name: 'Wheel', key: '5', hint: 'Click to place a wheel — it rolls' },
  { id: 'wreck', name: 'Wrecking ball', key: '6', hint: 'Click to hang a wrecking ball from a crane, then drag it' },
  { id: 'bomb', name: 'Bomb', key: '7', hint: 'Click to detonate an explosion' },
  { id: 'grab', name: 'Grab', key: '8', hint: 'Drag bodies around, fling them' },
  { id: 'erase', name: 'Erase', key: '9', hint: 'Click a body to remove it' },
];

export const PRESETS = [
  { id: 'tower', name: 'Tower' },
  { id: 'bridge', name: 'Bridge' },
  { id: 'domino', name: 'Domino run' },
  { id: 'catapult', name: 'Catapult' },
];

export const CHALLENGES = [
  { id: 'demolish', name: 'Demolition', goal: 'Knock the tower down — 100% destruction wins' },
  { id: 'skyhigh', name: 'Sky High', goal: 'Build the tallest stable tower in 60 seconds' },
  { id: 'free', name: 'Free play', goal: 'No goal. Just build and break things' },
];

export const BEST_KEY = 'collapse-lab-best';
export const SOUND_KEY = 'collapse-lab-sound';
