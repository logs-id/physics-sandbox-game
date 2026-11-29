// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between title, play, paused and
// challenge-complete screens. The toolbar and top bar are DOM; the canvas is
// the simulation.
//
// ?seed=N fixes the staged scenes. ?shot=1-motion|2-collapse|3-build|4-result
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, CHALLENGES, FIELD, SOUND_KEY, STEP, TOOL_DEFS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOOM, EVENT_COMPLETE, EVENT_HIT, EVENT_MILESTONE, EVENT_PLACE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESET, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
const PLACE_INTERVAL = 0.14;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

// ---- DOM: toolbar, top bar, result panel ----
const $ = (id) => document.getElementById(id);
const toolBar = $('tools');
const hintBar = $('hint');
const scoreEl = $('stat-score');
const bestEl = $('stat-best');
const partsEl = $('stat-parts');
const goalEl = $('stat-goal');
const challengeSelect = $('challenge');
const resultPanel = $('result');
const resultTitle = $('result-title');
const resultStats = $('result-stats');

let soundOn = true;
try {
  soundOn = (window.localStorage.getItem(SOUND_KEY) ?? '1') !== '0';
} catch { /* storage off */ }
audio.setEnabled(soundOn);

for (const tool of TOOL_DEFS) {
  const button = document.createElement('button');
  button.className = 'tool';
  button.dataset.tool = tool.id;
  button.innerHTML = `<span class="tool-key">${tool.key}</span><span class="tool-name">${tool.name}</span>`;
  button.title = tool.hint;
  button.addEventListener('click', () => selectTool(tool.id));
  toolBar.appendChild(button);
}

for (const challenge of CHALLENGES) {
  const option = document.createElement('option');
  option.value = challenge.id;
  option.textContent = challenge.name;
  challengeSelect.appendChild(option);
}
challengeSelect.value = world.state.challenge;

function selectTool(id) {
  world.state.tool = id;
  for (const button of toolBar.querySelectorAll('.tool')) {
    button.classList.toggle('active', button.dataset.tool === id);
  }
  const def = TOOL_DEFS.find((t) => t.id === id);
  if (def) hintBar.textContent = def.hint + '  •  R rotates  •  Scroll rotates  •  Space pauses';
}
selectTool('plank');

function updateHud() {
  const s = world.state;
  scoreEl.textContent = String(s.score);
  bestEl.textContent = String(Math.max(s.best, readBest()));
  partsEl.textContent = String(s.parts);
  if (s.challenge === 'demolish') goalEl.textContent = `Destroyed ${s.destroyed}%`;
  else if (s.challenge === 'skyhigh') goalEl.textContent = `Height ${s.height} cm • ${Math.max(0, 60 - Math.floor(s.elapsed))}s`;
  else goalEl.textContent = `${s.parts} parts`;
}

function showResult() {
  const s = world.state;
  if (s.challenge === 'demolish') {
    resultTitle.textContent = s.destroyed >= 100 ? 'Tower down!' : 'Challenge complete';
    resultStats.textContent = `Destruction ${s.destroyed}%  •  Score ${s.score}  •  Best ${Math.max(s.best, readBest())}`;
  } else if (s.challenge === 'skyhigh') {
    resultTitle.textContent = 'Time!';
    resultStats.textContent = `Tower height ${s.height} cm  •  Score ${s.score}  •  Best ${Math.max(s.best, readBest())}`;
  } else {
    resultTitle.textContent = 'Nice building!';
    resultStats.textContent = `Score ${s.score}  •  Best ${Math.max(s.best, readBest())}`;
  }
  resultPanel.classList.remove('hidden');
}

function hideResult() {
  resultPanel.classList.add('hidden');
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch { /* storage off */ }
}

function announce(message) {
  status.textContent = message;
}

// ---- toolbar buttons ----
$('btn-pause').addEventListener('click', () => { input.takeActions(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' })); });
$('btn-reset').addEventListener('click', () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' })); });
$('btn-sound').addEventListener('click', (event) => {
  soundOn = !soundOn;
  audio.setEnabled(soundOn);
  event.currentTarget.textContent = soundOn ? 'Sound on' : 'Muted';
  try { window.localStorage.setItem(SOUND_KEY, soundOn ? '1' : '0'); } catch { /* storage off */ }
});
$('btn-sound').textContent = soundOn ? 'Sound on' : 'Muted';
challengeSelect.addEventListener('change', () => {
  world.reset(challengeSelect.value);
  hideResult();
  announce(`Challenge: ${challengeSelect.value}.`);
});
$('btn-tower').addEventListener('click', () => { world.clearDynamic(); world.buildPreset('tower'); });
$('btn-bridge').addEventListener('click', () => { world.clearDynamic(); world.buildPreset('bridge'); });
$('btn-domino').addEventListener('click', () => { world.clearDynamic(); world.buildPreset('domino'); });
$('btn-catapult').addEventListener('click', () => { world.clearDynamic(); world.buildPreset('catapult'); });
$('btn-clear').addEventListener('click', () => { world.clearDynamic(); });
$('gravity').addEventListener('input', (event) => {
  world.state.gravityScale = Number(event.target.value);
  $('gravity-val').textContent = `${Number(event.target.value).toFixed(1)}×`;
});
$('btn-wind').addEventListener('click', (event) => {
  const w = world.state.wind;
  world.state.wind = w === 0 ? 45 : w === 45 ? -45 : 0;
  event.currentTarget.textContent = world.state.wind === 0 ? 'Wind off' : world.state.wind > 0 ? 'Wind →' : 'Wind ←';
});
$('btn-again').addEventListener('click', () => {
  hideResult();
  world.reset(world.state.challenge);
});
$('btn-continue').addEventListener('click', () => hideResult());

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const tool = TOOL_DEFS.find((t) => t.key === event.key);
  if (tool) selectTool(tool.id);
  else if (event.code === 'KeyR') world.state.toolAngle += Math.PI / 12;
});

// ---- screenshot mode ----
function runShot(name) {
  const scene = stageShot(name, world);
  challengeSelect.value = world.state.challenge;
  updateHud();
  if (scene.screen === SCREEN_OVER) showResult();
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, Math.max(world.state.best, readBest()), scene.ghost);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// ---- the game loop ----
function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let placeTimer = 0;
  let grabBody = null;

  function startGame() {
    world.reset(world.state.challenge);
    hideResult();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Build something, then break it.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    showResult();
    announce(`Challenge complete. Score ${world.state.score}. Best ${best}.`);
  }

  function ghostFor(tool, x, y) {
    const angle = world.state.toolAngle;
    if (tool === 'plank') return { visible: true, kind: 'box', x, y, w: 132, h: 16, angle };
    if (tool === 'crate') return { visible: true, kind: 'box', x, y, w: 46, h: 46, angle };
    if (tool === 'stone') return { visible: true, kind: 'box', x, y, w: 64, h: 44, angle };
    if (tool === 'ball') return { visible: true, kind: 'circle', x, y, r: 22, angle: 0 };
    if (tool === 'wheel') return { visible: true, kind: 'circle', x, y, r: 30, angle: 0 };
    if (tool === 'wreck') return { visible: true, kind: 'circle', x, y, r: 34, angle: 0 };
    if (tool === 'bomb') return { visible: true, kind: 'circle', x, y, r: 46, angle: 0 };
    return { visible: false, kind: 'box', x, y, w: 0, h: 0, angle: 0 };
  }

  function nearestBody(x, y, maxD) {
    let found = null;
    let foundD = maxD;
    for (const body of world.bodies) {
      if (body.static) continue;
      const d = Math.hypot(body.x - x, body.y - y);
      if (d < foundD) { found = body; foundD = d; }
    }
    return found;
  }

  function handleClick(click) {
    const tool = world.state.tool;
    if (tool === 'bomb') {
      const events = world.bombAt(click.x, click.y);
      if (events & EVENT_BOOM) audio.boom();
      return;
    }
    if (tool === 'erase') {
      world.eraseAt(click.x, click.y);
      return;
    }
    if (tool === 'grab') {
      const body = nearestBody(click.x, click.y, 90);
      if (body) {
        grabBody = body;
        body.grabbed = true;
        world.state.grab = { body, x: click.x, y: click.y };
      }
      return;
    }
    const events = world.placeAt(tool, click.x, click.y);
    if (events & EVENT_PLACE) audio.place();
  }

  function step() {
    const mouse = input.mouse;
    // Drag-painting with placement tools.
    if (mouse.down && screen === SCREEN_PLAY) {
      const tool = world.state.tool;
      if (tool === 'plank' || tool === 'crate' || tool === 'stone' || tool === 'ball' || tool === 'wheel') {
        placeTimer -= STEP;
        if (placeTimer <= 0) {
          const events = world.placeAt(tool, mouse.x, mouse.y);
          if (events & EVENT_PLACE) audio.place();
          placeTimer = PLACE_INTERVAL;
        }
      }
    }
    if (world.state.grab) {
      world.state.grab.x = mouse.x;
      world.state.grab.y = mouse.y;
    }
    const events = world.step(STEP);
    if (events & EVENT_BOOM) audio.boom();
    if (events & EVENT_HIT) audio.hit(500);
    if (events & EVENT_MILESTONE) audio.milestone();
    if (events & EVENT_COMPLETE) {
      audio.complete();
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const click = input.takeClick();
    const wheel = input.takeWheel();
    if (wheel !== 0) world.state.toolAngle += wheel * (Math.PI / 12);
    if (!input.mouse.down && grabBody) {
      grabBody.grabbed = false;
      grabBody = null;
      world.state.grab = null;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_RESET && screen !== SCREEN_TITLE) {
      world.reset(world.state.challenge);
      hideResult();
      screen = SCREEN_PLAY;
    }
    if (click && screen === SCREEN_TITLE) {
      startGame();
    } else if (click && screen === SCREEN_PLAY) {
      audio.unlock();
      handleClick(click);
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const ghost = screen === SCREEN_PLAY
      ? ghostFor(world.state.tool, input.mouse.x, input.mouse.y)
      : { visible: false, kind: 'box', x: 0, y: 0, w: 0, h: 0, angle: 0 };
    renderer.draw(world, screen, best, ghost);
    updateHud();
  }

  window.addEventListener('resize', () => renderer.resize());
  renderer.resize();
  announce('Collapse Lab. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
