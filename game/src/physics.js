// A small 2D rigid-body engine written for this game: circles and boxes only,
// gravity, SAT collision detection, sequential-impulse solving with friction and
// restitution, positional correction, rod constraints (the wrecking-ball chain)
// and a light sleep system so stacked towers stay put. Fixed steps only; the
// caller owns the clock. No allocation in the hot path beyond contact records
// reused across steps.

import { GRAVITY } from './config.js';

let nextId = 1;

/** A dynamic or static body. `static` bodies have zero inverse mass. */
export function makeBody(kind, opts) {
  const material = opts.material ?? 'wood';
  const density = opts.density ?? 0.0016;
  let mass = 0;
  let inertia = 0;
  if (!opts.static) {
    if (kind === 'circle') {
      mass = Math.PI * opts.r * opts.r * density;
      inertia = (mass * opts.r * opts.r) / 2;
    } else {
      mass = opts.w * opts.h * density;
      inertia = (mass * (opts.w * opts.w + opts.h * opts.h)) / 12;
    }
  }
  return {
    id: nextId++,
    kind, // 'circle' | 'box'
    material,
    x: opts.x, y: opts.y,
    angle: opts.angle ?? 0,
    vx: 0, vy: 0, angVel: 0,
    w: opts.w ?? 0, h: opts.h ?? 0, r: opts.r ?? 0,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia,
    invInertia: inertia > 0 ? 1 / inertia : 0,
    restitution: opts.restitution ?? 0.1,
    friction: opts.friction ?? 0.5,
    static: !!opts.static,
    sleeping: false,
    sleepTimer: 0,
    // Where the body started, for the demolition score.
    homeX: opts.x, homeY: opts.y,
    // True for bodies the player placed (counts toward destruction).
    playerMade: !!opts.playerMade,
    // True while the mouse spring holds this body.
    grabbed: false,
    // Cos/sin cache, refreshed each step.
    cos: 1, sin: 0,
  };
}

/** A rod constraint: `body` hangs from a fixed anchor at a fixed length. */
export function makeRod(anchorX, anchorY, length, body) {
  return { anchorX, anchorY, length, body };
}

function refreshTrig(body) {
  body.cos = Math.cos(body.angle);
  body.sin = Math.sin(body.angle);
}

function boxCorners(body) {
  const hw = body.w / 2;
  const hh = body.h / 2;
  const c = body.cos;
  const s = body.sin;
  return [
    { x: body.x + (-hw * c - -hh * s), y: body.y + (-hw * s + -hh * c) },
    { x: body.x + (hw * c - -hh * s), y: body.y + (hw * s + -hh * c) },
    { x: body.x + (hw * c - hh * s), y: body.y + (hw * s + hh * c) },
    { x: body.x + (-hw * c - hh * s), y: body.y + (-hw * s + hh * c) },
  ];
}

function pointInBox(px, py, body) {
  const dx = px - body.x;
  const dy = py - body.y;
  const lx = dx * body.cos + dy * body.sin;
  const ly = -dx * body.sin + dy * body.cos;
  return Math.abs(lx) <= body.w / 2 && Math.abs(ly) <= body.h / 2;
}

function projectBox(body, ax, ay) {
  const corners = boxCorners(body);
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

// Contact: {a, b, nx, ny, pen, px, py} — normal points from a to b.
function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return null;
  const d = Math.sqrt(d2) || 0.0001;
  return { a, b, nx: dx / d, ny: dy / d, pen: rr - d, px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r };
}

function circleBox(circle, box) {
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  // Circle centre in the box's local frame.
  const lx = dx * box.cos + dy * box.sin;
  const ly = -dx * box.sin + dy * box.cos;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let px = box.x + cx * box.cos - cy * box.sin;
  let py = box.y + cx * box.sin + cy * box.cos;
  let nx = circle.x - px;
  let ny = circle.y - py;
  let d = Math.hypot(nx, ny);
  let pen;
  if (d > 0.0001) {
    pen = circle.r - d;
    if (pen <= 0) return null;
    nx /= d;
    ny /= d;
  } else {
    // Centre inside the box: push out along the least-penetration face.
    const dxFace = hw - Math.abs(lx);
    const dyFace = hh - Math.abs(ly);
    if (dxFace < dyFace) {
      const s = lx >= 0 ? 1 : -1;
      nx = s * box.cos;
      ny = s * box.sin;
      pen = circle.r + dxFace;
      px = box.x + s * hw * box.cos;
      py = box.y + s * hw * box.sin;
    } else {
      const s = ly >= 0 ? 1 : -1;
      nx = -s * box.sin;
      ny = s * box.cos;
      pen = circle.r + dyFace;
      px = box.x - s * hh * box.sin;
      py = box.y + s * hh * box.cos;
    }
  }
  // Normal must point from box to circle: contact.a is the box here.
  return { a: box, b: circle, nx, ny, pen, px, py };
}

function boxBox(a, b) {
  const axes = [
    { x: a.cos, y: a.sin },
    { x: -a.sin, y: a.cos },
    { x: b.cos, y: b.sin },
    { x: -b.sin, y: b.cos },
  ];
  let bestPen = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectBox(a, axis.x, axis.y);
    const pb = projectBox(b, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestPen) {
      bestPen = overlap;
      bestAxis = axis;
    }
  }
  // Normal points from a to b.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * bestAxis.x + dy * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contact points: one per vertex of either box inside the other, so a box
  // resting flat gets two contacts (both bottom corners) and no tipping
  // torque from a single averaged point. Penetration is split across them.
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const points = [];
  for (const p of ca) if (pointInBox(p.x, p.y, b)) points.push(p);
  for (const p of cb) if (pointInBox(p.x, p.y, a)) points.push(p);
  if (points.length === 0) {
    points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  const penEach = bestPen / points.length;
  return points.map((p) => ({ a, b, nx: bestAxis.x, ny: bestAxis.y, pen: penEach, px: p.x, py: p.y }));
}

function detect(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') {
    const c = circleCircle(a, b);
    return c ? [c] : [];
  }
  if (a.kind === 'circle' && b.kind === 'box') {
    const c = circleBox(a, b);
    if (!c) return [];
    // circleBox returns normal box->circle; flip so it points a->b.
    return [{ a, b, nx: -c.nx, ny: -c.ny, pen: c.pen, px: c.px, py: c.py }];
  }
  if (a.kind === 'box' && b.kind === 'circle') {
    const c = circleBox(b, a);
    return c ? [c] : [];
  }
  return boxBox(a, b) ?? [];
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

function solveContact(c, restitution) {
  const { a, b } = c;
  const rxA = c.px - a.x;
  const ryA = c.py - a.y;
  const rxB = c.px - b.x;
  const ryB = c.py - b.y;
  const rvx = (b.vx - b.angVel * ryB) - (a.vx - a.angVel * ryA);
  const rvy = (b.vy + b.angVel * rxB) - (a.vy + a.angVel * rxA);
  const vn = rvx * c.nx + rvy * c.ny;
  const invMassSum = a.invMass + b.invMass
    + a.invInertia * (rxA * c.ny - ryA * c.nx) * (rxA * c.ny - ryA * c.nx)
    + b.invInertia * (rxB * c.ny - ryB * c.nx) * (rxB * c.ny - ryB * c.nx);
  if (invMassSum === 0) return 0;
  let jn = 0;
  if (vn < 0) {
    const e = vn < -120 ? Math.min(a.restitution, b.restitution) * restitution : 0;
    jn = (-(1 + e) * vn) / invMassSum;
    applyImpulse(a, -jn * c.nx, -jn * c.ny, c.px, c.py);
    applyImpulse(b, jn * c.nx, jn * c.ny, c.px, c.py);
  }
  // Friction, clamped by the normal impulse this step.
  const tx = -c.ny;
  const ty = c.nx;
  const rvx2 = (b.vx - b.angVel * ryB) - (a.vx - a.angVel * ryA);
  const rvy2 = (b.vy + b.angVel * rxB) - (a.vy + a.angVel * rxA);
  const vt = rvx2 * tx + rvy2 * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -vt / invMassSum;
  const maxFriction = mu * Math.abs(jn);
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  applyImpulse(a, -jt * tx, -jt * ty, c.px, c.py);
  applyImpulse(b, jt * tx, jt * ty, c.px, c.py);
  return Math.abs(jn);
}

function correctPosition(c) {
  const { a, b } = c;
  const total = a.invMass + b.invMass;
  if (total === 0) return;
  const slop = 0.2;
  const correction = Math.max(c.pen - slop, 0) * 0.8 / total;
  a.x -= c.nx * correction * a.invMass;
  a.y -= c.ny * correction * a.invMass;
  b.x += c.nx * correction * b.invMass;
  b.y += c.ny * correction * b.invMass;
}

function wake(body) {
  if (body.sleeping) {
    body.sleeping = false;
    body.sleepTimer = 0;
  }
}

/**
 * Advance the world one fixed step. `bodies` are integrated, collided and solved;
 * `rods` are projected after the solve. `springs` are {body, x, y, strength}
 * mouse springs applied before integration. Returns the strongest impact speed
 * this step (for sound and dust), or 0.
 */
export function stepPhysics(bodies, rods, springs, dt, gravityScale = 1) {
  const sub = 3;
  const h = dt / sub;
  let loudest = 0;
  for (let s = 0; s < sub; s += 1) {
    for (const body of bodies) refreshTrig(body);
    // Forces: gravity and mouse springs.
    for (const body of bodies) {
      if (body.static || body.sleeping) continue;
      body.vy += GRAVITY * gravityScale * h;
      body.vx *= 0.999;
      body.vy *= 0.999;
      body.angVel *= 0.995;
    }
    for (const spring of springs) {
      const body = spring.body;
      if (!body || body.static) continue;
      wake(body);
      const k = spring.strength;
      const ax = (spring.x - body.x) * k - body.vx * 6;
      const ay = (spring.y - body.y) * k - body.vy * 6;
      body.vx += ax * h;
      body.vy += ay * h;
      body.angVel *= 0.9;
    }
    // Integrate.
    for (const body of bodies) {
      if (body.static || body.sleeping) continue;
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.angVel * h;
      refreshTrig(body);
    }
    // Collide (naive broad phase; body counts stay small).
    const contacts = [];
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (a.sleeping && b.sleeping) continue;
        if (a.invMass === 0 && b.invMass === 0) continue;
        // Cheap AABB reject.
        const ra = a.kind === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
        const rb = b.kind === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
        if (Math.abs(a.x - b.x) > ra + rb || Math.abs(a.y - b.y) > ra + rb) continue;
        const found = detect(a, b);
        for (const c of found) {
          contacts.push(c);
          // A hard hit wakes a sleeping body.
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const speed = Math.hypot(rvx, rvy);
          if (speed > 90) {
            if (a.sleeping) wake(a);
            if (b.sleeping) wake(b);
          }
          if (speed > loudest) loudest = speed;
        }
      }
    }
    for (let iter = 0; iter < 10; iter += 1) {
      for (const c of contacts) solveContact(c, 1);
    }
    for (const c of contacts) correctPosition(c);
    // Rod constraints: project the body back onto its circle.
    for (const rod of rods) {
      const body = rod.body;
      if (body.static) continue;
      const dx = body.x - rod.anchorX;
      const dy = body.y - rod.anchorY;
      const d = Math.hypot(dx, dy) || 0.0001;
      const ux = dx / d;
      const uy = dy / d;
      body.x = rod.anchorX + ux * rod.length;
      body.y = rod.anchorY + uy * rod.length;
      const vr = body.vx * ux + body.vy * uy;
      body.vx -= ux * vr;
      body.vy -= uy * vr;
    }
    // Sleep: bodies that barely moved for a while freeze until disturbed.
    for (const body of bodies) {
      if (body.static || body.grabbed) continue;
      const speed2 = body.vx * body.vx + body.vy * body.vy;
      if (speed2 < 64 && Math.abs(body.angVel) < 0.25) {
        body.sleepTimer += h;
        if (body.sleepTimer > 0.6) {
          body.sleeping = true;
          body.vx = 0;
          body.vy = 0;
          body.angVel = 0;
        }
      } else {
        body.sleepTimer = 0;
      }
    }
  }
  return loudest;
}

/** Radial explosion: impulse away from (x, y), wakes everything it touches. */
export function explode(bodies, x, y, radius, power, random) {
  let hit = 0;
  for (const body of bodies) {
    if (body.static) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius + (body.kind === 'circle' ? body.r : Math.hypot(body.w, body.h) / 2)) continue;
    const falloff = Math.max(0, 1 - d / radius);
    const ux = d > 0.001 ? dx / d : 0;
    const uy = d > 0.001 ? dy / d : -1;
    const impulse = power * (0.4 + 0.6 * falloff);
    wake(body);
    body.vx += ux * impulse * body.invMass * 60;
    body.vy += (uy * impulse - 0.35 * impulse) * body.invMass * 60;
    body.angVel += (random ? random.range(-6, 6) : 0) * falloff;
    hit += 1;
  }
  return hit;
}
