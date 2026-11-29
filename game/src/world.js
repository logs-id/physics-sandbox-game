// The game's rules and state, with no drawing and no browser in it: the bodies,
// the tools and presets, the challenges and their scores, explosions, particles
// and floating texts. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (sound, banners) without the world
// knowing about screens.

import { FIELD, MATERIALS, MAX_BODIES, STEP } from './config.js';
import { explode, makeBody, makeRod, stepPhysics } from './physics.js';

export const EVENT_BOOM = 1;
export const EVENT_MILESTONE = 2;
export const EVENT_COMPLETE = 4;
export const EVENT_PLACE = 8;
export const EVENT_HIT = 16;

const PLANK_W = 132;
const PLANK_H = 16;
const CRATE = 46;
const STONE_W = 64;
const STONE_H = 44;
const BALL_R = 22;
const WHEEL_R = 30;
const WRECK_R = 34;
const BOMB_RADIUS = 190;
const BOMB_POWER = 30;

function materialBody(kind, x, y, opts) {
  const mat = MATERIALS[opts.material];
  return makeBody(kind, {
    x, y,
    angle: opts.angle ?? 0,
    w: opts.w, h: opts.h, r: opts.r,
    material: opts.material,
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
    playerMade: !!opts.playerMade,
  });
}

export function createWorld(random) {
  const bodies = [];
  const rods = [];
  const particles = [];
  const floats = [];
  const state = {
    score: 0,
    best: 0,
    parts: 0,
    destroyed: 0,
    challenge: 'demolish',
    challengeDone: false,
    challengeLabel: '',
    elapsed: 0,
    skyTime: 60,
    height: 0,
    gravityScale: 1,
    wind: 0,
    paused: false,
    tool: 'plank',
    toolAngle: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    milestones: new Set(),
    crane: null, // {x, y, ball}
  };

  function addStatic(x, y, w, h) {
    const b = makeBody('box', { x, y, w, h, material: 'static', static: true });
    bodies.push(b);
    return b;
  }

  function resetStatics() {
    bodies.length = 0;
    rods.length = 0;
    // Ground, left wall, right wall (walls keep balls in play).
    addStatic(FIELD.width / 2, FIELD.groundY + 30, FIELD.width + 400, 60);
    addStatic(-20, FIELD.height / 2, 40, FIELD.height * 2);
    addStatic(FIELD.width + 20, FIELD.height / 2, 40, FIELD.height * 2);
  }

  function addBody(body) {
    if (bodies.length >= MAX_BODIES + 3) return null;
    bodies.push(body);
    state.parts += 1;
    return body;
  }

  function placePlank(x, y, angle, playerMade) {
    return addBody(materialBody('box', x, y, { w: PLANK_W, h: PLANK_H, angle, material: 'wood', playerMade }));
  }

  function placeCrate(x, y, angle, playerMade) {
    return addBody(materialBody('box', x, y, { w: CRATE, h: CRATE, angle, material: 'crate', playerMade }));
  }

  function placeStone(x, y, angle, playerMade) {
    return addBody(materialBody('box', x, y, { w: STONE_W, h: STONE_H, angle, material: 'stone', playerMade }));
  }

  function placeBall(x, y, playerMade) {
    return addBody(materialBody('circle', x, y, { r: BALL_R, material: 'metal', playerMade }));
  }

  function placeWheel(x, y, playerMade) {
    return addBody(materialBody('circle', x, y, { r: WHEEL_R, material: 'wheel', playerMade }));
  }

  function placeWreckingBall(x, y) {
    // A crane anchor above the click point; the ball hangs on a rod.
    const anchorX = x;
    const anchorY = 40;
    const length = Math.max(120, y - anchorY);
    const ball = materialBody('circle', x, anchorY + length, { r: WRECK_R, material: 'metal', playerMade: true });
    ball.vx = 260;
    addBody(ball);
    rods.push(makeRod(anchorX, anchorY, length, ball));
    state.crane = { x: anchorX, y: anchorY, ball };
    return ball;
  }

  function buildPreset(name) {
    if (name === 'tower') {
      const cx = 640;
      const baseY = FIELD.groundY - CRATE / 2;
      // A Jenga-style stack: each layer sits directly on the one below, so
      // every crate is fully supported and the tower stands on its own until
      // the player knocks it down. (Planks between layers tip: a plank
      // supported only in the middle, loaded at its ends, levers over.)
      for (let story = 0; story < 4; story += 1) {
        const crateY = baseY - story * CRATE;
        if (story % 2 === 0) {
          placeCrate(cx - CRATE, crateY, 0, true);
          placeCrate(cx, crateY, 0, true);
          placeCrate(cx + CRATE, crateY, 0, true);
        } else {
          placeCrate(cx - CRATE / 2, crateY, 0, true);
          placeCrate(cx + CRATE / 2, crateY, 0, true);
        }
      }
      // One short plank capping the top, resting on the top layer's crates.
      addBody(materialBody('box', cx, baseY - 4 * CRATE - PLANK_H / 2, { w: 100, h: PLANK_H, angle: 0, material: 'wood', playerMade: true }));
      // Two steel balls on the ground beside the tower, as ammunition:
      // the tower itself must stand on its own until the player acts.
      placeBall(cx - 220, FIELD.groundY - BALL_R, true);
      placeBall(cx + 220, FIELD.groundY - BALL_R, true);
    } else if (name === 'bridge') {
      const deckY = FIELD.groundY - STONE_H - PLANK_H / 2; // planks rest on the pillars
      // Four pillars; each deck plank spans between two of them, its centre of
      // mass between its supports, like a real bridge span. (A plank resting
      // on one pillar with its centre past the support's edge levers over.)
      for (const px of [300, 500, 700, 900]) {
        placeStone(px, FIELD.groundY - STONE_H / 2, 0, true);
      }
      for (const px of [400, 600, 800]) {
        addBody(materialBody('box', px, deckY, { w: 190, h: PLANK_H, angle: 0, material: 'wood', playerMade: true }));
      }
      placeBall(640, deckY - 60, true);
      placeWheel(500, deckY - 60, true);
    } else if (name === 'domino') {
      for (let i = 0; i < 12; i += 1) {
        const x = 220 + i * 78;
        addBody(materialBody('box', x, FIELD.groundY - 52, { w: 16, h: 104, angle: Math.PI / 2 - 0.06, material: 'wood', playerMade: true }));
      }
      placeBall(140, FIELD.groundY - 60, true);
    } else if (name === 'catapult') {
      // Fulcrum + long plank + ball on the high end; drop a ball on the low end.
      placeStone(640, FIELD.groundY - STONE_H / 2, 0, true);
      addBody(materialBody('box', 640, FIELD.groundY - STONE_H - 26, { w: 260, h: 16, angle: -0.22, material: 'wood', playerMade: true }));
      placeBall(520, FIELD.groundY - STONE_H - 90, true);
      placeWheel(790, FIELD.groundY - STONE_H - 110, true);
      placeCrate(880, FIELD.groundY - CRATE / 2, 0, true);
      placeCrate(880, FIELD.groundY - CRATE - CRATE / 2, 0, true);
    }
  }

  function clearDynamic() {
    for (let i = bodies.length - 1; i >= 0; i -= 1) {
      if (!bodies[i].static) bodies.splice(i, 1);
    }
    rods.length = 0;
    particles.length = 0;
    floats.length = 0;
    state.crane = null;
    state.parts = 0;
    state.destroyed = 0;
    state.score = 0;
    state.challengeDone = false;
    state.milestones = new Set();
    state.banner = '';
    state.bannerTimer = 0;
    state.height = 0;
  }

  function reset(challenge) {
    clearDynamic();
    resetStatics();
    state.challenge = challenge;
    state.elapsed = 0;
    state.skyTime = 60;
    if (challenge === 'demolish') {
      state.challengeLabel = 'Demolition: knock the tower down';
      buildPreset('tower');
    } else if (challenge === 'skyhigh') {
      state.challengeLabel = 'Sky High: build the tallest tower in 60s';
      buildPreset('bridge');
    } else {
      state.challengeLabel = 'Free play: build anything, break everything';
      buildPreset('domino');
    }
  }

  function spawnParticles(x, y, count, kind) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const speed = kind === 'boom' ? random.range(120, 620) : random.range(20, 160);
      particles.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - (kind === 'boom' ? 120 : 40),
        life: random.range(0.4, 1.1),
        maxLife: 1.1,
        size: random.range(3, kind === 'boom' ? 9 : 6),
        kind,
        color: kind === 'boom'
          ? random.pick(['#ff9a3c', '#ff5a2a', '#ffd23c', '#5a5a5a'])
          : kind === 'dust' ? '#cbb98f' : random.pick(['#ff5a7a', '#3cc6ff', '#ffd23c', '#7dff5a']),
      });
    }
  }

  function addFloat(x, y, text, color) {
    floats.push({ x, y, text, color: color ?? '#fff', life: 1.0, maxLife: 1.0 });
  }

  function bombAt(x, y) {
    const hit = explode(bodies, x, y, BOMB_RADIUS, BOMB_POWER, random);
    spawnParticles(x, y, 46, 'boom');
    spawnParticles(x, y, 18, 'dust');
    state.shake = 14;
    state.score += hit * 5;
    addFloat(x, y - 30, `BOOM! +${hit * 5}`, '#ff9a3c');
    return EVENT_BOOM;
  }

  function placeAt(tool, x, y) {
    const angle = state.toolAngle;
    let body = null;
    if (tool === 'plank') body = placePlank(x, y, angle, true);
    else if (tool === 'crate') body = placeCrate(x, y, angle, true);
    else if (tool === 'stone') body = placeStone(x, y, angle, true);
    else if (tool === 'ball') body = placeBall(x, y, true);
    else if (tool === 'wheel') body = placeWheel(x, y, true);
    else if (tool === 'wreck') body = placeWreckingBall(x, y);
    if (body) {
      spawnParticles(x, y, 6, 'dust');
      return EVENT_PLACE;
    }
    return 0;
  }

  function eraseAt(x, y) {
    let best = null;
    let bestD = 60;
    for (const body of bodies) {
      if (body.static) continue;
      const d = Math.hypot(body.x - x, body.y - y);
      const reach = (body.kind === 'circle' ? body.r : Math.hypot(body.w, body.h) / 2) + 10;
      if (d < Math.max(bestD, reach)) {
        best = body;
        bestD = d;
      }
    }
    if (!best) return 0;
    const index = bodies.indexOf(best);
    if (index >= 0) bodies.splice(index, 1);
    for (let i = rods.length - 1; i >= 0; i -= 1) {
      if (rods[i].body === best) rods.splice(i, 1);
    }
    if (state.crane && state.crane.ball === best) state.crane = null;
    spawnParticles(best.x, best.y, 10, 'dust');
    return EVENT_PLACE;
  }

  function measureDestruction() {
    // A player-made body counts as destroyed once it has moved far from home
    // or fallen off the ground line's neighbourhood.
    let total = 0;
    let gone = 0;
    for (const body of bodies) {
      if (!body.playerMade || body.static) continue;
      total += 1;
      const moved = Math.hypot(body.x - body.homeX, body.y - body.homeY);
      if (moved > 70 || body.y > FIELD.groundY + 40) gone += 1;
    }
    state.destroyed = total > 0 ? Math.round((gone / total) * 100) : 0;
    return state.destroyed;
  }

  function measureHeight() {
    let top = FIELD.groundY;
    for (const body of bodies) {
      if (body.static) continue;
      const r = body.kind === 'circle' ? body.r : Math.hypot(body.w, body.h) / 2;
      top = Math.min(top, body.y - r);
    }
    state.height = Math.max(0, Math.round((FIELD.groundY - top) / 10) * 10);
    return state.height;
  }

  function setBanner(text) {
    state.banner = text;
    state.bannerTimer = 2.4;
  }

  function step(dt) {
    let events = 0;
    state.elapsed += dt;
    state.skyTime += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    // Wind pushes light bodies sideways.
    if (state.wind !== 0) {
      for (const body of bodies) {
        if (!body.static && !body.sleeping) body.vx += state.wind * dt * 60;
      }
    }
    const springs = [];
    if (state.grab) {
      springs.push({ body: state.grab.body, x: state.grab.x, y: state.grab.y, strength: 22 });
    }
    const loudest = stepPhysics(bodies, rods, springs, dt, state.gravityScale);
    if (loudest > 420) {
      events |= EVENT_HIT;
      // Dust where the hit happened is approximated at the fastest body.
      for (const body of bodies) {
        if (Math.hypot(body.vx, body.vy) > 420 && !body.static) {
          spawnParticles(body.x, body.y + 10, 3, 'dust');
          break;
        }
      }
    }
    // Particles and floats.
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += (p.kind === 'confetti' ? 260 : 500) * dt;
      p.vx *= 0.99;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > FIELD.groundY + 4) { p.y = FIELD.groundY + 4; p.vy *= -0.3; }
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) floats.splice(i, 1);
    }
    // Challenge progress.
    if (state.challenge === 'demolish') {
      const destroyed = measureDestruction();
      const gained = destroyed - (state.lastDestroyed ?? 0);
      if (gained >= 5) {
        state.score += gained * 10;
        addFloat(640, 250, `+${gained * 10} destruction`, '#ffd23c');
      }
      state.lastDestroyed = destroyed;
      for (const mark of [25, 50, 75]) {
        if (destroyed >= mark && !state.milestones.has(mark)) {
          state.milestones.add(mark);
          setBanner(`${mark}% destroyed!`);
          events |= EVENT_MILESTONE;
        }
      }
      if (destroyed >= 100 && !state.challengeDone) {
        state.challengeDone = true;
        state.score += 500;
        setBanner('TOWER DOWN! +500');
        spawnParticles(640, 300, 60, 'confetti');
        events |= EVENT_COMPLETE;
      }
    } else if (state.challenge === 'skyhigh') {
      const height = measureHeight();
      const gained = Math.max(0, height - (state.lastHeight ?? 0));
      if (gained > 0) state.score += gained;
      state.lastHeight = height;
      if (state.elapsed >= 60 && !state.challengeDone) {
        state.challengeDone = true;
        state.score += height * 2;
        setBanner(`Time! Tower: ${height} cm — +${height * 2}`);
        spawnParticles(640, 200, 50, 'confetti');
        events |= EVENT_COMPLETE;
      }
    }
    if (state.score > state.best) state.best = state.score;
    return events;
  }

  resetStatics();
  reset('demolish');

  return {
    state, bodies, rods, particles, floats,
    reset, clearDynamic, buildPreset,
    placeAt, eraseAt, bombAt,
    spawnParticles, addFloat, setBanner,
    measureDestruction, measureHeight,
    step,
  };
}
