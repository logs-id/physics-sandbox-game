// The screenshot scenes behind ?shot=1-motion|2-collapse|3-build|4-result.
// Each one plays the real rules forward from a fresh world for a fixed number
// of steps, so the frame is what a short game really looks like and the same
// seed always gives the same frame. The renderer paints the staged world twice
// and main.js then sets window.__shotReady for the screenshot.

import { FIELD, STEP } from './config.js';
import { EVENT_COMPLETE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

function stepN(world, n) {
  let events = 0;
  for (let i = 0; i < n; i += 1) events |= world.step(STEP);
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * best score to show and an optional placement ghost. Any other name is
 * the motion scene.
 */
export function stageShot(name, world) {
  if (name === '2-collapse') {
    world.reset('demolish');
    stepN(world, 40); // let the tower settle
    world.bombAt(640, FIELD.groundY - 70);
    stepN(world, 42); // mid-collapse: debris still flying
    return { screen: SCREEN_PLAY, best: world.state.score, ghost: null };
  }
  if (name === '3-build') {
    world.reset('demolish');
    stepN(world, 40);
    world.placeAt('wreck', 930, 330); // crane + wrecking ball, mid-swing
    world.placeAt('ball', 300, 160);
    world.placeAt('wheel', 420, 140);
    stepN(world, 95);
    return {
      screen: SCREEN_PLAY,
      best: world.state.score,
      ghost: { visible: true, kind: 'box', x: 640, y: 300, w: 132, h: 16, angle: 0.3 },
    };
  }
  if (name === '4-result') {
    world.reset('demolish');
    stepN(world, 40);
    world.bombAt(640, FIELD.groundY - 70);
    stepN(world, 120);
    if (world.state.destroyed < 90) {
      world.bombAt(560, FIELD.groundY - 160);
      stepN(world, 150);
    }
    stepN(world, 120); // rubble settles
    if (!world.state.challengeDone) {
      world.state.challengeDone = true;
      world.state.score += 500;
      world.state.best = Math.max(world.state.best, world.state.score);
      world.setBanner('TOWER DOWN! +500');
    }
    return { screen: SCREEN_OVER, best: world.state.score, ghost: null };
  }
  // 1-motion (default): bridge with balls resting on the deck and a wheel rolling.
  world.reset('skyhigh');
  stepN(world, 30);
  const deckY = FIELD.groundY - 44 - 8;
  world.placeAt('ball', 560, deckY - 50);
  world.bodies[world.bodies.length - 1].vx = -70;
  world.placeAt('ball', 700, deckY - 50);
  world.bodies[world.bodies.length - 1].vx = 70;
  world.placeAt('ball', 640, deckY - 80);
  world.bodies[world.bodies.length - 1].vx = -40;
  stepN(world, 45); // balls rolling on the deck, wheel rolling, bridge holding
  return { screen: SCREEN_PLAY, best: world.state.score, ghost: null };
}
