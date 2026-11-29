// Paints the world on a canvas: sky, hills, ground, bodies with material looks,
// particles, floating texts, banners and the placement ghost. The canvas is a
// fixed 1280x720 logical field scaled to the window, so screenshots always
// frame the same scene.

import { FIELD, MATERIALS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, '#6fb7f2');
  sky.addColorStop(0.55, '#a5d8f7');
  sky.addColorStop(1, '#e8f6ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun.
  const sun = ctx.createRadialGradient(1120, 96, 8, 1120, 96, 90);
  sun.addColorStop(0, 'rgba(255, 244, 180, 0.95)');
  sun.addColorStop(0.35, 'rgba(255, 226, 110, 0.55)');
  sun.addColorStop(1, 'rgba(255, 226, 110, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(1000, 0, 240, 220);
  ctx.fillStyle = '#ffe98a';
  ctx.beginPath();
  ctx.arc(1120, 96, 34, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 311 + time * (6 + i * 2)) % 1500) - 110;
    const cy = 56 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 38, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36, cy + 7, 32, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8ec98a';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  for (let x = 0; x <= FIELD.width; x += 40) {
    ctx.lineTo(x, 560 - Math.sin(x * 0.006 + 1.2) * 34 - Math.sin(x * 0.013) * 12);
  }
  ctx.lineTo(FIELD.width, FIELD.height);
  ctx.lineTo(0, FIELD.height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6db36a';
  ctx.beginPath();
  ctx.moveTo(0, 600);
  for (let x = 0; x <= FIELD.width; x += 40) {
    ctx.lineTo(x, 600 - Math.sin(x * 0.009 + 4) * 22);
  }
  ctx.lineTo(FIELD.width, FIELD.height);
  ctx.lineTo(0, FIELD.height);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx) {
  // Dirt.
  ctx.fillStyle = '#8a6b45';
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = '#75582f';
  for (let x = 12; x < FIELD.width; x += 74) {
    ctx.beginPath();
    ctx.ellipse(x, FIELD.groundY + 34 + (x % 3) * 8, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass strip.
  ctx.fillStyle = '#58a34c';
  ctx.fillRect(0, FIELD.groundY - 6, FIELD.width, 14);
  ctx.fillStyle = '#6fbf60';
  ctx.fillRect(0, FIELD.groundY - 6, FIELD.width, 5);
  // Build grid dots, faint, to help precise placement.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let x = 40; x < FIELD.width; x += 80) {
    for (let y = 40; y < FIELD.groundY - 20; y += 80) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function drawWood(ctx, body) {
  const mat = MATERIALS.wood;
  ctx.fillStyle = mat.fill;
  ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.strokeRect(-body.w / 2 + 1, -body.h / 2 + 1, body.w - 2, body.h - 2);
  // Grain lines.
  ctx.strokeStyle = 'rgba(122, 82, 36, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-body.w / 2 + 6, -body.h / 6);
  ctx.lineTo(body.w / 2 - 6, -body.h / 6);
  ctx.moveTo(-body.w / 2 + 6, body.h / 6);
  ctx.lineTo(body.w / 2 - 6, body.h / 6);
  ctx.stroke();
  // Nails.
  ctx.fillStyle = mat.dark;
  ctx.beginPath();
  ctx.arc(-body.w / 2 + 10, 0, 2.4, 0, Math.PI * 2);
  ctx.arc(body.w / 2 - 10, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrate(ctx, body) {
  const mat = MATERIALS.crate;
  ctx.fillStyle = mat.fill;
  ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 3;
  ctx.strokeRect(-body.w / 2 + 2, -body.h / 2 + 2, body.w - 4, body.h - 4);
  // Cross planks.
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-body.w / 2 + 4, -body.h / 2 + 4);
  ctx.lineTo(body.w / 2 - 4, body.h / 2 - 4);
  ctx.moveTo(body.w / 2 - 4, -body.h / 2 + 4);
  ctx.lineTo(-body.w / 2 + 4, body.h / 2 - 4);
  ctx.stroke();
}

function drawStone(ctx, body) {
  const mat = MATERIALS.stone;
  ctx.fillStyle = mat.fill;
  roundRect(ctx, -body.w / 2, -body.h / 2, body.w, body.h, 5);
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  roundRect(ctx, -body.w / 2 + 1, -body.h / 2 + 1, body.w - 2, body.h - 2, 5);
  ctx.stroke();
  // Crack.
  ctx.strokeStyle = 'rgba(70, 80, 92, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-body.w / 4, -body.h / 2 + 4);
  ctx.lineTo(-body.w / 8, 0);
  ctx.lineTo(-body.w / 3, body.h / 2 - 4);
  ctx.stroke();
}

function drawCircleBody(ctx, body) {
  const mat = MATERIALS[body.material];
  if (body.material === 'wheel') {
    // Tire.
    ctx.fillStyle = mat.fill;
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20242a';
    ctx.beginPath();
    ctx.arc(0, 0, body.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mat.light;
    ctx.beginPath();
    ctx.arc(0, 0, body.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Spokes rotate with the body.
    ctx.strokeStyle = '#20242a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * body.r * 0.3, Math.sin(a) * body.r * 0.3);
      ctx.lineTo(Math.cos(a) * body.r * 0.62, Math.sin(a) * body.r * 0.62);
      ctx.stroke();
    }
    return;
  }
  if (body.material === 'bomb') {
    ctx.fillStyle = mat.fill;
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mat.light;
    ctx.beginPath();
    ctx.arc(-body.r * 0.3, -body.r * 0.35, body.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    // Fuse.
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -body.r);
    ctx.quadraticCurveTo(8, -body.r - 12, 16, -body.r - 8);
    ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.arc(16, -body.r - 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Metal ball: radial gradient + highlight.
  const g = ctx.createRadialGradient(-body.r * 0.35, -body.r * 0.4, body.r * 0.1, 0, 0, body.r);
  g.addColorStop(0, mat.light);
  g.addColorStop(0.6, mat.fill);
  g.addColorStop(1, mat.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, body.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 70, 82, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  // Soft shadow on the ground.
  if (!body.static) {
    const h = Math.max(0, FIELD.groundY - body.y);
    const alpha = Math.max(0.04, 0.22 - h / 2400);
    const spread = (body.kind === 'circle' ? body.r : Math.max(body.w, body.h) / 2) * (1 + h / 900);
    ctx.save();
    ctx.translate(0, FIELD.groundY + 2 - body.y);
    ctx.fillStyle = `rgba(20, 30, 20, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, spread, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.rotate(body.angle);
  if (body.kind === 'box') {
    if (body.material === 'wood') drawWood(ctx, body);
    else if (body.material === 'crate') drawCrate(ctx, body);
    else if (body.material === 'stone') drawStone(ctx, body);
    else {
      ctx.fillStyle = MATERIALS.static.fill;
      ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    }
  } else {
    drawCircleBody(ctx, body);
  }
  ctx.restore();
}

function drawCrane(ctx, world) {
  const crane = world.state.crane;
  if (!crane) return;
  const ball = crane.ball;
  // Crane mast and jib.
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(crane.x, 8);
  ctx.lineTo(crane.x, crane.y + 6);
  ctx.moveTo(crane.x - 46, crane.y + 6);
  ctx.lineTo(crane.x + 46, crane.y + 6);
  ctx.stroke();
  ctx.fillStyle = '#c77f1e';
  ctx.fillRect(crane.x - 14, crane.y - 4, 28, 16);
  // Cable from the jib to the ball.
  ctx.strokeStyle = '#3a3f47';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(crane.x, crane.y + 8);
  ctx.lineTo(ball.x, ball.y - ball.r + 2);
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  }

  function draw(world, screen, best, ghost) {
    const w = canvas.width;
    const h = canvas.height;
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d2733';
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    const shake = world.state.shake;
    if (shake > 0) {
      const sx = (Math.random() - 0.5) * shake;
      const sy = (Math.random() - 0.5) * shake;
      ctx.translate(sx, sy);
    }
    drawSky(ctx, world.state.skyTime);
    drawGround(ctx);
    drawCrane(ctx, world);
    for (const body of world.bodies) {
      if (body.static && body.y > FIELD.groundY) continue; // hide the ground slab
      drawBody(ctx, body);
    }
    // Particles.
    for (const p of world.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.6);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Ghost preview of the part about to be placed.
    if (ghost && ghost.visible) {
      ctx.save();
      ctx.translate(ghost.x, ghost.y);
      ctx.rotate(ghost.angle);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      if (ghost.kind === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, ghost.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      if (ghost.kind === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, ghost.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
      }
      ctx.restore();
    }
    // Floating score texts.
    ctx.textAlign = 'center';
    for (const f of world.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20, 30, 20, 0.7)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    // Banner (milestones, challenge complete).
    if (world.state.bannerTimer > 0 && world.state.banner) {
      const a = Math.min(1, world.state.bannerTimer);
      ctx.globalAlpha = a;
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(20, 30, 20, 0.75)';
      ctx.strokeText(world.state.banner, FIELD.width / 2, 150);
      ctx.fillStyle = '#ffd23c';
      ctx.fillText(world.state.banner, FIELD.width / 2, 150);
      ctx.globalAlpha = 1;
    }
    // Title screen veil.
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(16, 26, 40, 0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.font = 'bold 84px system-ui, sans-serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(16, 26, 40, 0.8)';
      ctx.strokeText('COLLAPSE LAB', FIELD.width / 2, 250);
      ctx.fillStyle = '#ffd23c';
      ctx.fillText('COLLAPSE LAB', FIELD.width / 2, 250);
      ctx.font = '28px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Build it up. Knock it down.', FIELD.width / 2, 305);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillStyle = '#d7e8f7';
      ctx.fillText('Pick a tool on the left, click to place parts, then wreck them.', FIELD.width / 2, 350);
      ctx.fillText('Press Space or click anywhere to start.', FIELD.width / 2, 384);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(16, 26, 40, 0.5)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PAUSED', FIELD.width / 2, 330);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Press Space to keep playing.', FIELD.width / 2, 372);
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(16, 26, 40, 0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.fillStyle = '#ffd23c';
      ctx.fillText('CHALLENGE COMPLETE', FIELD.width / 2, 300);
      ctx.font = '28px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`Score ${world.state.score}  •  Best ${best}`, FIELD.width / 2, 352);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillStyle = '#d7e8f7';
      ctx.fillText('Press Space to play again.', FIELD.width / 2, 392);
    }
  }

  return { draw, resize };
}
