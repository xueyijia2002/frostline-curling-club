// Frostline Curling Club — entry point, match flow, and screenshot modes.
import { W, H, HOUSE, SHEET } from './config.js';
import {
  newMatch, startEnd, throwStone, stepPhysics, stepFx, allSettled,
  advance, say, makeStone, clamp,
} from './world.js';
import { chooseShot, AI_LINES } from './ai.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { ensureAudio, playClack, playRelease, setRumble, playChime, playClick } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = newMatch();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) setupShot(shot);

attachInput(canvas, state, {
  onPress(p) {
    ensureAudio();
    if (state.shotMode || state.paused) return;
    if (state.phase === 'title') {
      playClick(state.muted);
      state.score = [0, 0];
      state.endScores = [];
      state.end = 1;
      state.hammer = 0;
      startEnd(state);
      return;
    }
    if (state.phase === 'endSummary') {
      playClick(state.muted);
      state.end++;
      startEnd(state);
      return;
    }
    if (state.phase === 'matchEnd') {
      playClick(state.muted);
      Object.assign(state, newMatch());
      state.phase = 'title';
      return;
    }
    if (state.phase === 'aim') {
      state.charging = true;
      state.chargeDir = 1;
      state.aimPower = 0.05;
      return;
    }
    if (state.phase === 'sliding' && state.active && state.active.team === 0) {
      state.sweeping = true;
      state.brush.active = true;
      state.brush.y = p.y;
    }
  },
  onRelease() {
    if (state.shotMode || state.paused) return;
    if (state.phase === 'aim' && state.charging) {
      state.charging = false;
      playRelease(state.muted);
      throwStone(state, 0, state.aimAngle, state.aimPower, state.aimSpin);
      say(state, 'Sakura delivers — sweep her home!');
      return;
    }
    state.sweeping = false;
    if (state.phase !== 'sliding') state.brush.active = false;
  },
  onToggleMute() {
    state.muted = !state.muted;
    if (state.muted) setRumble(0, false, true);
    say(state, state.muted ? 'Sound off' : 'Sound on');
  },
  onTogglePause() {
    if (state.shotMode || state.phase === 'title') return;
    state.paused = !state.paused;
    if (state.paused) {
      // Let go of anything held, so resuming starts from a clean grip:
      // no half-charged throw, no phantom sweeping from a released mouse.
      state.charging = false;
      state.sweeping = false;
      state.brush.active = false;
      setRumble(0, false, state.muted);
    }
    say(state, state.paused ? 'Paused — press P to resume' : 'Back on the ice');
  },
  onRestart() {
    if (state.shotMode) return;
    ensureAudio();
    playClick(state.muted);
    const muted = state.muted;
    Object.assign(state, newMatch());
    state.muted = muted;
    startEnd(state);
  },
});

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 1 / 30);
  last = now;
  update(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(dt) {
  if (state.shotMode) { state.time += dt * 0.25; return; }
  // Paused: physics, the AI timer, charging and effects all hold still.
  // frame() still refreshes `last`, so resuming gets no time jump.
  if (state.paused) return;
  stepFx(state, dt);

  if (state.phase === 'aim' && state.charging) {
    state.aimPower += state.chargeDir * dt * 0.85;
    if (state.aimPower >= 1) { state.aimPower = 1; state.chargeDir = -1; }
    if (state.aimPower <= 0.02) { state.aimPower = 0.02; state.chargeDir = 1; }
  }

  if (state.phase === 'aiWait') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shotChoice = chooseShot(state);
      playRelease(state.muted);
      throwStone(state, 1, shotChoice.angle, shotChoice.power, shotChoice.spin);
      say(state, AI_LINES[shotChoice.kind]);
    }
  }

  if (state.phase === 'sliding') {
    const impacts = stepPhysics(state, dt);
    for (const impact of impacts) playClack(impact.strength, state.muted);

    const active = state.active;
    if (active && !active.out) {
      const speed = Math.hypot(active.vx, active.vy);
      setRumble(speed, state.sweeping, state.muted);
      if (state.sweeping && active.team === 0 && speed > 40) {
        state.brush.active = true;
        state.brush.x = active.x + (active.vx / speed) * 40;
        if (!state.brush.y) state.brush.y = active.y;
      } else if (!state.sweeping) {
        state.brush.active = false;
      }
    } else {
      setRumble(0, false, state.muted);
      state.brush.active = false;
    }

    if (allSettled(state)) {
      setRumble(0, false, state.muted);
      const before = state.phase;
      advance(state);
      if (state.phase === 'endSummary' || state.phase === 'matchEnd') {
        playChime(state.muted, state.lastScorer === 0);
      } else if (before === 'sliding' && state.phase === 'aim') {
        say(state, 'Your throw, Sakura.');
      }
    }
  } else {
    setRumble(0, false, state.muted);
  }
}

// ---- Deterministic screenshot scenes -------------------------------------
// Each ?shot= mode builds a representative mid-game state with the game's
// own state and renderer, frozen for capture.
function placeStone(team, x, y, angle) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  stone.crossedHog = true;
  state.stones.push(stone);
  return stone;
}

function setupShot(mode) {
  state.shotMode = mode;
  state.time = 2.4;

  if (mode === 'start') {
    state.phase = 'title';
    state.score = [0, 0];
    // A dressed sheet behind the title: stones resting in and around the house.
    placeStone(0, HOUSE.x - 26, HOUSE.y - 34, 0.7);
    placeStone(1, HOUSE.x + 58, HOUSE.y + 30, 2.4);
    placeStone(0, HOUSE.x + 96, HOUSE.y - 74, 1.9);
    placeStone(1, HOUSE.x - 118, HOUSE.y + 52, 5.1);
    placeStone(0, HOUSE.x - 210, HOUSE.y - 96, 3.3);
    placeStone(1, HOUSE.x - 286, HOUSE.y + 88, 0.2);
    return;
  }

  if (mode === 'aim') {
    state.phase = 'aim';
    state.end = 2;
    state.score = [2, 1];
    state.hammer = 1;
    state.turn = 0;
    state.thrown = [2, 3];
    state.aimAngle = -0.052;
    state.aimPower = 0.26;
    state.aimSpin = 1;
    placeStone(1, HOUSE.x - 18, HOUSE.y + 22, 2.1);
    placeStone(0, HOUSE.x + 66, HOUSE.y - 48, 0.9);
    placeStone(1, HOUSE.x - 132, HOUSE.y - 58, 4.4);
    placeStone(0, HOUSE.x - 238, HOUSE.y + 70, 1.2);
    placeStone(1, HOUSE.x - 330, HOUSE.y - 24, 5.6);
    say(state, 'End 2 — your throw, Sakura.');
    state.messageT = 4;
    return;
  }

  if (mode === 'play') {
    state.phase = 'sliding';
    state.end = 3;
    state.score = [3, 2];
    state.hammer = 0;
    state.turn = 0;
    state.thrown = [4, 4];
    placeStone(1, HOUSE.x - 14, HOUSE.y - 40, 1.4);
    placeStone(0, HOUSE.x + 52, HOUSE.y + 44, 3.0);
    placeStone(1, HOUSE.x + 104, HOUSE.y - 66, 5.2);
    placeStone(0, HOUSE.x - 96, HOUSE.y + 84, 0.4);
    placeStone(1, HOUSE.x - 196, HOUSE.y - 38, 2.8);
    placeStone(0, HOUSE.x - 300, HOUSE.y + 96, 4.1);
    // The delivered stone, mid-slide, being swept toward the house.
    const active = placeStone(0, 648, SHEET.cy - 46, 0.8);
    active.vx = 210;
    active.vy = 16;
    active.spin = 1;
    active.moving = true;
    state.active = active;
    state.sweeping = true;
    state.brush = { x: active.x + 42, y: active.y - 4, active: true };
    // Brush trail behind the stone.
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      state.trail.push({
        x: active.x + 34 - t * 330,
        y: active.y - 4 - Math.sin(t * 2.6) * 26 - t * 34,
        life: t * 0.95,
        maxLife: 1.15,
        w: 34 - t * 8,
        a: 0.05,
      });
    }
    say(state, 'Sweeping! Hold mouse or Space to sweep');
    state.messageT = 4;
    return;
  }

  // 'house': the deciding end, stones clustered, Sakura counting two.
  state.phase = 'aim';
  state.end = 4;
  state.score = [4, 4];
  state.hammer = 0;
  state.turn = 0;
  state.thrown = [5, 6];
  state.aimAngle = 0.046;
  state.aimPower = 0.245;
  state.aimSpin = -1;
  placeStone(0, HOUSE.x - 12, HOUSE.y + 10, 0.6);
  placeStone(0, HOUSE.x + 44, HOUSE.y - 38, 2.2);
  placeStone(1, HOUSE.x - 72, HOUSE.y - 64, 4.0);
  placeStone(1, HOUSE.x + 92, HOUSE.y + 58, 1.1);
  placeStone(0, HOUSE.x - 128, HOUSE.y + 30, 5.4);
  placeStone(1, HOUSE.x - 176, HOUSE.y - 96, 3.1);
  placeStone(0, HOUSE.x - 262, HOUSE.y - 58, 0.1);
  placeStone(1, HOUSE.x - 348, HOUSE.y + 74, 2.7);
  say(state, 'Final end, tied 4–4 — hammer in hand, Sakura counts two.');
  state.messageT = 4;
}
