// Game state and stone physics for Frostline Curling Club.
import {
  SHEET, HOUSE, HACK, HOG_X, BACK_X, STONE_R, FRICTION, CURL_K,
  MIN_SPEED, MAX_SPEED, STOP_SPEED, STONES_PER_END, ENDS, TEAMS,
} from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team, x, y,
    vx: 0, vy: 0,
    spin: 0,               // -1 / +1 handle rotation while sliding
    angle: Math.random() * Math.PI * 2, // handle orientation, rotates as it curls
    moving: false,
    crossedHog: x > HOG_X,
    touched: false,        // has made contact with another stone
    out: false,
    settled: true,
  };
}

export function newMatch() {
  return {
    phase: 'title',        // title | aim | sliding | aiWait | endSummary | matchEnd
    end: 1,
    endsTotal: ENDS,
    score: [0, 0],
    endScores: [],         // [{sakura, glacier}] per finished end
    hammer: 0,             // team index holding the hammer (throws last)
    turn: 1,               // team to throw next (non-hammer starts each end)
    thrown: [0, 0],        // stones thrown this end, per team
    stones: [],
    active: null,          // stone currently sliding
    aimAngle: 0,           // radians from horizontal
    aimPower: 0.42,        // 0..1 across MIN_SPEED..MAX_SPEED
    aimSpin: 1,
    charging: false,
    chargeDir: 1,
    sweeping: false,
    brush: { x: 0, y: 0, active: false },
    trail: [],             // brush-trail streaks {x,y,life,maxLife,w}
    particles: [],         // ice spray {x,y,vx,vy,life}
    message: '',
    messageT: 0,
    aiTimer: 0,
    summary: null,         // {title, lines[]} for end/match overlays
    lastScorer: -1,
    time: 0,
    paused: false,
    muted: false,
    shotMode: null,
  };
}

export function startEnd(state) {
  state.stones = [];
  state.active = null;
  state.thrown = [0, 0];
  state.trail = [];
  state.particles = [];
  state.turn = 1 - state.hammer;
  state.summary = null;
  state.phase = state.turn === 0 ? 'aim' : 'aiWait';
  state.aiTimer = 1.1;
  resetAim(state);
  say(state, `End ${state.end} — ${TEAMS[state.hammer].name} holds the hammer`);
}

export function resetAim(state) {
  state.aimAngle = Math.atan2(HOUSE.y - HACK.y, HOUSE.x - HACK.x);
  state.aimPower = powerForDistance(HOUSE.x - HACK.x);
  state.aimSpin = 1;
  state.charging = false;
}

// Power (0..1) whose delivery stops after travelling `dist` px on clean ice.
export function powerForDistance(dist) {
  const v = Math.sqrt(2 * FRICTION * Math.max(dist, 1));
  return clamp((v - MIN_SPEED) / (MAX_SPEED - MIN_SPEED), 0, 1);
}

export function speedForPower(power) {
  return MIN_SPEED + clamp(power, 0, 1) * (MAX_SPEED - MIN_SPEED);
}

export function say(state, text) {
  state.message = text;
  state.messageT = 4.5;
}

export function throwStone(state, team, angle, power, spin) {
  const speed = speedForPower(power);
  const stone = makeStone(team, HACK.x, HACK.y);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.settled = false;
  stone.crossedHog = false;
  state.stones.push(stone);
  state.active = stone;
  state.thrown[team]++;
  state.phase = 'sliding';
  return stone;
}

// Advance physics by dt seconds. Returns impact events for sound:
// [{strength}] one per stone-stone collision this step.
export function stepPhysics(state, dt) {
  const impacts = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const stone of state.stones) {
      if (stone.out) continue;
      const speed = Math.hypot(stone.vx, stone.vy);
      if (speed <= 0) continue;

      const isActive = stone === state.active;
      const sweeping = isActive && state.sweeping && speed > 40;
      const friction = FRICTION * (sweeping ? 0.52 : 1);

      // Curl: lateral acceleration, stronger as the stone slows, eased by sweeping.
      if (stone.spin !== 0 && speed > 25) {
        const curl = stone.spin * CURL_K * (sweeping ? 0.35 : 1) *
          Math.min(1.6, 190 / Math.max(speed, 60));
        const px = -stone.vy / speed;
        const py = stone.vx / speed;
        stone.vx += px * curl * h;
        stone.vy += py * curl * h;
        stone.angle += stone.spin * h * (0.55 + 60 / Math.max(speed, 60));
      }

      // Friction opposes motion.
      const ns = Math.hypot(stone.vx, stone.vy);
      const dec = friction * h;
      if (ns <= dec || ns < STOP_SPEED) {
        stone.vx = 0; stone.vy = 0;
      } else {
        stone.vx -= (stone.vx / ns) * dec;
        stone.vy -= (stone.vy / ns) * dec;
      }

      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      if (stone.x > HOG_X) stone.crossedHog = true;

      // Out of play: over the back line, or off the side of the sheet.
      if (stone.x - STONE_R > BACK_X ||
          stone.y - STONE_R < SHEET.top - 6 ||
          stone.y + STONE_R > SHEET.bottom + 6 ||
          stone.x + STONE_R < SHEET.left) {
        stone.out = true;
        stone.vx = 0; stone.vy = 0;
      }
    }

    // Stone-stone collisions: equal mass, near-elastic.
    const live = state.stones.filter((st) => !st.out);
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const minD = STONE_R * 2;
        if (d2 >= minD * minD || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d;
        const overlap = (minD - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
        const along = rvx * nx + rvy * ny;
        if (along < 0) {
          const rest = 0.94;
          const impulse = -(1 + rest) * along / 2;
          a.vx -= impulse * nx; a.vy -= impulse * ny;
          b.vx += impulse * nx; b.vy += impulse * ny;
          a.touched = b.touched = true;
          if (a === state.active) a.spin *= 0.25;
          if (b === state.active) b.spin *= 0.25;
          impacts.push({ strength: Math.min(1, -along / 260), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          spawnSpray(state, (a.x + b.x) / 2, (a.y + b.y) / 2, Math.min(14, 4 + -along / 22));
        }
      }
    }
  }

  for (const stone of state.stones) {
    stone.moving = Math.hypot(stone.vx, stone.vy) > 0;
    stone.settled = !stone.moving;
  }
  return impacts;
}

export function allSettled(state) {
  return state.stones.every((st) => st.out || Math.hypot(st.vx, st.vy) === 0);
}

// Remove stones that never crossed the hog line untouched, and out stones.
export function cleanUp(state) {
  for (const stone of state.stones) {
    if (!stone.out && !stone.crossedHog && !stone.touched) stone.out = true;
  }
  state.stones = state.stones.filter((st) => !st.out);
  state.active = null;
  state.sweeping = false;
  state.brush.active = false;
}

export function distToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return distToButton(stone) <= HOUSE.r12 + STONE_R;
}

// Score the finished end. Returns {team, points} (team -1 for a blank end).
export function scoreEnd(state) {
  const counting = state.stones
    .filter(inHouse)
    .map((st) => ({ team: st.team, d: distToButton(st) }))
    .sort((a, b) => a.d - b.d);
  if (counting.length === 0) return { team: -1, points: 0 };
  const winner = counting[0].team;
  const bestOther = counting.find((c) => c.team !== winner);
  const limit = bestOther ? bestOther.d : Infinity;
  const points = counting.filter((c) => c.team === winner && c.d < limit).length;
  return { team: winner, points };
}

export function endFinished(state) {
  return state.thrown[0] >= STONES_PER_END && state.thrown[1] >= STONES_PER_END;
}

// After a throw settles: advance the turn, or close the end / match.
export function advance(state) {
  cleanUp(state);
  if (!endFinished(state)) {
    state.turn = 1 - state.turn;
    if (state.thrown[state.turn] >= STONES_PER_END) state.turn = 1 - state.turn;
    state.phase = state.turn === 0 ? 'aim' : 'aiWait';
    state.aiTimer = 1.15;
    resetAim(state);
    return;
  }

  const { team, points } = scoreEnd(state);
  const row = [0, 0];
  if (team >= 0) {
    row[team] = points;
    state.score[team] += points;
    state.lastScorer = team;
    // Hammer passes to the team that did not score.
    state.hammer = 1 - team;
  }
  state.endScores.push(row);

  const finishedMatch = state.end >= state.endsTotal;
  const title = team < 0
    ? `End ${state.end} — blank end`
    : `End ${state.end} — ${TEAMS[team].name} scores ${points}`;
  state.summary = {
    title,
    lines: [
      `${TEAMS[0].name} ${state.score[0]}  ·  ${state.score[1]} ${TEAMS[1].name}`,
      finishedMatch
        ? (state.score[0] === state.score[1]
            ? 'The match is tied. Honours even on the Frostline sheet.'
            : `${TEAMS[state.score[0] > state.score[1] ? 0 : 1].name} takes the match.`)
        : `${TEAMS[state.hammer].name} holds the hammer in end ${state.end + 1}.`,
    ],
    finishedMatch,
  };
  state.phase = finishedMatch ? 'matchEnd' : 'endSummary';
}

export function spawnSpray(state, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 18 + Math.random() * 70;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 14,
      life: 0, maxLife: 0.35 + Math.random() * 0.4,
      r: 1 + Math.random() * 2.2,
    });
  }
}

export function stepFx(state, dt) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  for (const t of state.trail) t.life += dt;
  state.trail = state.trail.filter((t) => t.life < t.maxLife);
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);

  // While sweeping, lay down brush-trail streaks ahead of the stone.
  if (state.sweeping && state.active && !state.active.out) {
    const st = state.active;
    const speed = Math.hypot(st.vx, st.vy);
    if (speed > 40) {
      const bx = st.x + (st.vx / speed) * 34;
      const by = state.brush.y || st.y;
      state.trail.push({ x: bx, y: by, life: 0, maxLife: 1.15, w: 30 + Math.random() * 12, a: Math.atan2(st.vy, st.vx) });
      if (Math.random() < 0.7) spawnSpray(state, bx, by + (Math.random() - 0.5) * 26, 2);
    }
  }
}

// Simulate the aimed delivery for the trajectory preview (no collisions).
export function previewPath(angle, power, spin) {
  const pts = [];
  let x = HACK.x, y = HACK.y;
  const speed0 = speedForPower(power);
  let vx = Math.cos(angle) * speed0;
  let vy = Math.sin(angle) * speed0;
  const h = 1 / 60;
  for (let i = 0; i < 60 * 9; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed < STOP_SPEED) break;
    if (spin !== 0 && speed > 25) {
      const curl = spin * CURL_K * Math.min(1.6, 190 / Math.max(speed, 60));
      vx += (-vy / speed) * curl * h;
      vy += (vx / speed) * curl * h;
    }
    const ns = Math.hypot(vx, vy);
    const dec = FRICTION * h;
    if (ns <= dec) break;
    vx -= (vx / ns) * dec;
    vy -= (vy / ns) * dec;
    x += vx * h;
    y += vy * h;
    if (i % 4 === 0) pts.push({ x, y });
    if (x > BACK_X + 40 || y < SHEET.top - 20 || y > SHEET.bottom + 20) break;
  }
  pts.push({ x, y });
  return pts;
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
