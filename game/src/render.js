// All drawing for Frostline Curling Club: ice sheet, house, stones,
// brush trail, HUD, and the title / summary overlays.
import {
  W, H, SHEET, HOUSE, HACK, HOG_X, BACK_X, STONE_R,
  STONES_PER_END, TEAMS, FONT_DISPLAY, FONT_UI,
} from './config.js';
import { previewPath, distToButton, inHouse, clamp, powerForDistance } from './world.js';

// Deterministic speckle so the ice looks the same every frame.
function seeded(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function draw(ctx, state) {
  drawBackdrop(ctx);
  drawSheet(ctx, state);
  drawTrail(ctx, state);
  drawStones(ctx, state);
  if (state.phase === 'aim') drawAim(ctx, state);
  if (state.brush.active) drawBrush(ctx, state);
  drawParticles(ctx, state);
  drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'endSummary' || state.phase === 'matchEnd') drawSummary(ctx, state);
  if (state.paused) drawPaused(ctx);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,24,40,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 44px ${FONT_DISPLAY}`;
  ctx.fillText('Paused', W / 2, H / 2 - 6);
  ctx.font = `500 16px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(205,232,248,0.95)';
  ctx.fillText('Press P to resume · R to restart the match', W / 2, H / 2 + 30);
}

function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#10293f');
  g.addColorStop(0.55, '#0b1c2c');
  g.addColorStop(1, '#071422');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Soft arena glow behind the sheet.
  const glow = ctx.createRadialGradient(W / 2, 430, 120, W / 2, 430, 760);
  glow.addColorStop(0, 'rgba(120,190,235,0.20)');
  glow.addColorStop(1, 'rgba(120,190,235,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
}

function drawSheet(ctx, state) {
  const { left, right, top, bottom, cy } = SHEET;

  // Boards / surround.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 26);
  const board = ctx.createLinearGradient(0, top - 16, 0, bottom + 16);
  board.addColorStop(0, '#1d4a6b');
  board.addColorStop(0.5, '#143650');
  board.addColorStop(1, '#0f2c44');
  ctx.fillStyle = board;
  ctx.fill();
  ctx.restore();

  // Ice.
  roundRect(ctx, left, top, right - left, bottom - top, 18);
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#eef6fb');
  ice.addColorStop(0.45, '#dceef8');
  ice.addColorStop(0.8, '#cfe7f5');
  ice.addColorStop(1, '#e6f2fa');
  ctx.fillStyle = ice;
  ctx.fill();

  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.clip();

  // Pebbled ice texture.
  for (let i = 0; i < 900; i++) {
    const x = left + seeded(i * 2 + 1) * (right - left);
    const y = top + seeded(i * 2 + 2) * (bottom - top);
    const r = 0.7 + seeded(i * 3 + 5) * 1.7;
    ctx.fillStyle = seeded(i + 9) > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(140,185,215,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Long skate-polish streaks.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 7;
  for (let i = 0; i < 9; i++) {
    const y = top + 36 + i * 58 + seeded(i + 40) * 18;
    ctx.beginPath();
    ctx.moveTo(left + 30, y);
    ctx.bezierCurveTo(420, y - 14, 820, y + 14, right - 30, y - 6);
    ctx.stroke();
  }

  // Centre line.
  ctx.strokeStyle = 'rgba(30,90,140,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(left + 14, cy);
  ctx.lineTo(right - 14, cy);
  ctx.stroke();
  ctx.setLineDash([]);

  // Hog lines (near red, far red past the house).
  ctx.fillStyle = 'rgba(196,48,49,0.75)';
  ctx.fillRect(HOG_X - 3, top + 8, 6, bottom - top - 16);
  ctx.fillRect(BACK_X + 26, top + 8, 6, bottom - top - 16);

  // Tee line and back line.
  ctx.fillStyle = 'rgba(30,90,140,0.5)';
  ctx.fillRect(HOUSE.x - 1.5, top + 8, 3, bottom - top - 16);
  ctx.fillRect(BACK_X - 1.5, top + 8, 3, bottom - top - 16);

  drawHouse(ctx);

  // Hack: two footholds the thrower pushes from.
  ctx.fillStyle = '#33566e';
  roundRect(ctx, HACK.x - 26, cy - 30, 34, 13, 5); ctx.fill();
  roundRect(ctx, HACK.x - 26, cy + 17, 34, 13, 5); ctx.fill();
  ctx.fillStyle = 'rgba(25,70,105,0.8)';
  ctx.font = `700 13px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.fillText('HACK', HACK.x - 9, cy + 52);

  // Line labels.
  ctx.fillStyle = 'rgba(25,70,105,0.75)';
  ctx.font = `700 13px ${FONT_UI}`;
  ctx.fillText('HOG LINE', HOG_X, top + 28);
  ctx.fillText('TEE LINE', HOUSE.x, top + 28);
  ctx.fillText('BACK LINE', BACK_X, bottom - 16);

  ctx.restore();

  // Sheet edge highlight.
  roundRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Club name along the boards.
  ctx.fillStyle = 'rgba(210,235,250,0.85)';
  ctx.font = `600 15px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.fillText('F R O S T L I N E   C U R L I N G   C L U B', left + 6, bottom + 40);
  ctx.textAlign = 'right';
  ctx.fillText('SHEET 1 · EST. 2026', right - 6, bottom + 40);
}

function drawHouse(ctx) {
  const rings = [
    [HOUSE.r12, '#2e7fc2'],
    [HOUSE.r8, '#f4fafd'],
    [HOUSE.r4, '#d64550'],
    [HOUSE.button, '#f4fafd'],
  ];
  for (const [r, colour] of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,95,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // Button pip.
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#d64550';
  ctx.fill();
  // Cross hairs through the house.
  ctx.strokeStyle = 'rgba(20,60,95,0.30)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(HOUSE.x - HOUSE.r12, HOUSE.y);
  ctx.lineTo(HOUSE.x + HOUSE.r12, HOUSE.y);
  ctx.moveTo(HOUSE.x, HOUSE.y - HOUSE.r12);
  ctx.lineTo(HOUSE.x, HOUSE.y + HOUSE.r12);
  ctx.stroke();
}

function drawTrail(ctx, state) {
  for (const t of state.trail) {
    const k = 1 - t.life / t.maxLife;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.a || 0);
    const g = ctx.createLinearGradient(-46, 0, 10, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, `rgba(255,255,255,${0.5 * k})`);
    ctx.fillStyle = g;
    roundRect(ctx, -46, -t.w / 2, 56, t.w, t.w / 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawStones(ctx, state) {
  const sorted = [...state.stones].sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, state);
}

function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  const r = STONE_R;

  // Shadow.
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 7, r * 0.98, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,45,70,0.30)';
  ctx.fill();

  // Granite body.
  const body = ctx.createRadialGradient(
    stone.x - r * 0.38, stone.y - r * 0.42, r * 0.18,
    stone.x, stone.y, r,
  );
  body.addColorStop(0, '#aeb9c2');
  body.addColorStop(0.55, '#7e8b96');
  body.addColorStop(0.85, '#5d6a75');
  body.addColorStop(1, '#49555f');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,42,52,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Granite speckle, rotating with the stone.
  ctx.save();
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r - 1, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 26; i++) {
    const a = seeded(stone.id * 97 + i) * Math.PI * 2 + stone.angle;
    const d = seeded(stone.id * 57 + i * 3) * (r - 3);
    ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.35)' : 'rgba(35,48,58,0.4)';
    ctx.beginPath();
    ctx.arc(stone.x + Math.cos(a) * d, stone.y + Math.sin(a) * d, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Running band.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(240,248,252,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Coloured top plate and handle.
  const plate = ctx.createRadialGradient(
    stone.x - 4, stone.y - 5, 2, stone.x, stone.y, r * 0.62,
  );
  plate.addColorStop(0, '#ffffff');
  plate.addColorStop(0.35, team.handle);
  plate.addColorStop(1, team.handleDark);
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.6, 0, Math.PI * 2);
  ctx.fillStyle = plate;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -1.4, r * 0.4, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  // Handle grip.
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -r * 0.42, -3.4, r * 0.84, 6.8, 3.4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(ctx, -r * 0.42, -3.4, r * 0.84, 2.4, 1.2);
  ctx.fill();
  ctx.restore();

  // Shot-stone marker: the stone currently counting first.
  if (state.phase !== 'title' && inHouse(stone)) {
    const best = Math.min(...state.stones.filter(inHouse).map(distToButton));
    if (Math.abs(distToButton(stone) - best) < 0.5) {
      const pulse = 1 + Math.sin(state.time * 4) * 0.08;
      ctx.beginPath();
      ctx.arc(stone.x, stone.y, (r + 6) * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = team.glow;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
}

function drawAim(ctx, state) {
  const pts = previewPath(state.aimAngle, state.aimPower, state.aimSpin);
  // Trajectory dots.
  pts.forEach((p, i) => {
    const k = i / Math.max(pts.length - 1, 1);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.4 - k * 2.2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(231,84,128,${0.85 - k * 0.45})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  // Resting ghost where the stone would stop.
  const last = pts[pts.length - 1];
  if (last) {
    ctx.beginPath();
    ctx.arc(last.x, last.y, STONE_R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(231,84,128,0.8)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Stone waiting at the hack.
  drawStone(ctx, {
    id: 999, team: 0, x: HACK.x, y: HACK.y, angle: -0.4, out: false,
  }, state);
  // Curl direction arrow.
  const ax = HACK.x + 58, ay = HACK.y + state.aimSpin * 40;
  ctx.strokeStyle = '#b83a63';
  ctx.fillStyle = '#b83a63';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(ax, HACK.y, 40, state.aimSpin > 0 ? -0.5 : 0.5, state.aimSpin > 0 ? 0.75 : -0.75, state.aimSpin < 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ax + 36, ay);
  ctx.lineTo(ax + 22, ay - state.aimSpin * 4);
  ctx.lineTo(ax + 34, ay - state.aimSpin * 14);
  ctx.closePath();
  ctx.fill();
  ctx.font = `700 13px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.fillText(state.aimSpin > 0 ? 'curls right' : 'curls left', ax + 6, HACK.y + state.aimSpin * 66);
}

function drawBrush(ctx, state) {
  const { x, y } = state.brush;
  const st = state.active;
  const ang = st ? Math.atan2(st.vy, st.vx) : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // Handle reaching back toward the sweeper.
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-118, -34);
  ctx.stroke();
  ctx.strokeStyle = '#a8743f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -1.5);
  ctx.lineTo(-118, -35.5);
  ctx.stroke();
  // Brush head with bristles.
  const head = ctx.createLinearGradient(0, -26, 0, 26);
  head.addColorStop(0, '#e75480');
  head.addColorStop(1, '#b83a63');
  ctx.fillStyle = head;
  roundRect(ctx, -9, -27, 18, 54, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(9, i * 5.6);
    ctx.lineTo(16, i * 6.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const k = 1 - p.life / p.maxLife;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.85 * k})`;
    ctx.fill();
  }
}

function drawHud(ctx, state) {
  // Top bar.
  const bar = ctx.createLinearGradient(0, 0, 0, 118);
  bar.addColorStop(0, 'rgba(16,42,66,0.96)');
  bar.addColorStop(1, 'rgba(11,30,48,0.92)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, W, 118);
  ctx.fillStyle = 'rgba(120,190,235,0.5)';
  ctx.fillRect(0, 118, W, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf5fc';
  ctx.font = `700 27px ${FONT_DISPLAY}`;
  ctx.fillText('Frostline Curling Club', 34, 44);
  ctx.font = `500 14.5px ${FONT_UI}`;
  ctx.fillStyle = '#9fc6de';
  ctx.fillText(
    state.phase === 'title'
      ? 'Four ends · six stones a side · winner takes the sheet'
      : `End ${state.end} of ${state.endsTotal}` +
        (state.phase === 'aim' ? ' · your throw — aim, hold to charge, release'
          : state.phase === 'sliding'
            ? (state.active && state.active.team === 0
                ? ' · sweeping! hold mouse or Space to sweep'
                : ' · Glacier stone sliding…')
            : state.phase === 'aiWait' ? ' · Glacier is lining up…'
              : ''),
    34, 72,
  );

  // Scoreboard, centre.
  drawScoreboard(ctx, state);

  // Power meter, right.
  drawPowerMeter(ctx, state);

  // Message toast.
  if (state.messageT > 0 && state.message && state.phase !== 'title') {
    const a = clamp(state.messageT / 0.8, 0, 1);
    ctx.font = `600 17px ${FONT_UI}`;
    const w = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = `rgba(10,32,52,${0.88 * a})`;
    roundRect(ctx, W / 2 - w / 2, 128, w, 36, 18);
    ctx.fill();
    ctx.strokeStyle = `rgba(140,205,245,${0.6 * a})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = `rgba(234,245,252,${a})`;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, W / 2, 151);
  }

  // Controls hint, bottom.
  ctx.font = `500 13.5px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(170,205,228,0.9)';
  ctx.textAlign = 'center';
  ctx.fillText(
    'Mouse aim · hold & release to throw · Q/E curl · hold mouse/Space to sweep · P pause · R restart · M sound' +
      (state.muted ? ' (muted)' : ''),
    W / 2, H - 18,
  );
}

function drawScoreboard(ctx, state) {
  const cx = W / 2;
  const y = 16;
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, cx - 252, y, 504, 88, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,205,245,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  TEAMS.forEach((team, i) => {
    const side = i === 0 ? -1 : 1;
    const nameX = cx + side * 128;
    ctx.textAlign = 'center';
    ctx.fillStyle = team.handle;
    ctx.font = `800 19px ${FONT_UI}`;
    ctx.fillText(team.name.toUpperCase(), nameX, y + 30);

    // Hammer pill.
    if (state.hammer === i && state.phase !== 'title') {
      ctx.fillStyle = 'rgba(255,196,64,0.92)';
      roundRect(ctx, nameX - 42, y + 38, 84, 19, 9.5);
      ctx.fill();
      ctx.fillStyle = '#4a3200';
      ctx.font = `800 11.5px ${FONT_UI}`;
      ctx.fillText('⚒ HAMMER', nameX, y + 52);
    }

    // Stones remaining as pips.
    const left = STONES_PER_END - state.thrown[i];
    for (let s = 0; s < STONES_PER_END; s++) {
      const px = nameX - (STONES_PER_END - 1) * 11 + s * 22;
      ctx.beginPath();
      ctx.arc(px, y + 72, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = s < left ? team.handle : 'rgba(255,255,255,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });

  // Big score.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 52px ${FONT_DISPLAY}`;
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, cx, y + 62);
  ctx.font = `600 12.5px ${FONT_UI}`;
  ctx.fillStyle = '#9fc6de';
  ctx.fillText(`END ${state.end}/${state.endsTotal}`, cx, y + 82);

  // Turn indicator.
  if (state.phase === 'aim' || state.phase === 'aiWait' || state.phase === 'sliding') {
    const turnTeam = state.phase === 'sliding' && state.active ? state.active.team : state.turn;
    const tx = cx + (turnTeam === 0 ? -128 : 128);
    ctx.beginPath();
    ctx.moveTo(tx - 9, y + 2);
    ctx.lineTo(tx + 9, y + 2);
    ctx.lineTo(tx, y + 13);
    ctx.closePath();
    ctx.fillStyle = TEAMS[turnTeam].handle;
    ctx.fill();
  }
}

function drawPowerMeter(ctx, state) {
  const x = W - 330, y = 30, w = 296, h = 20;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fc6de';
  ctx.font = `700 13px ${FONT_UI}`;
  ctx.fillText('DELIVERY WEIGHT', x, y - 8);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();

  const power = state.phase === 'aim' ? state.aimPower : 0;
  if (power > 0) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#57c785');
    g.addColorStop(0.55, '#ffc440');
    g.addColorStop(1, '#e64545');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, Math.max(h, w * power), h, 10);
    ctx.fill();
  }
  // Draw-weight marker: the power that stops on the button.
  ctx.fillStyle = '#ffffff';
  const markerX = x + w * powerForDistance(HOUSE.x - HACK.x);
  ctx.fillRect(markerX - 1.5, y - 5, 3, h + 10);
  ctx.font = `600 11.5px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.fillText('draw', markerX, y + h + 18);
  ctx.textAlign = 'left';
  ctx.fillText('guard', x + 8, y + h + 18);
  ctx.textAlign = 'right';
  ctx.fillText('takeout', x + w - 4, y + h + 18);

  ctx.font = `500 13px ${FONT_UI}`;
  ctx.fillStyle = '#9fc6de';
  ctx.textAlign = 'left';
  ctx.fillText(
    state.phase === 'aim'
      ? (state.charging ? 'Release to deliver!' : 'Hold mouse / Space to charge')
      : 'Sweep to carry the stone farther',
    x, y + h + 42,
  );
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,20,34,0.30)';
  ctx.fillRect(0, 118, W, H - 118);

  const cx = W / 2;
  ctx.textAlign = 'center';

  ctx.fillStyle = 'rgba(234,245,252,0.95)';
  ctx.font = `700 74px ${FONT_DISPLAY}`;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillText('Frostline Curling Club', cx, 292);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.font = `italic 500 24px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#bfe0f2';
  ctx.fillText('Sakura pink against Glacier blue — four ends for the sheet', cx, 336);

  // Play button.
  const bw = 280, bh = 64, bx = cx - bw / 2, by = 386;
  const pulse = 1 + Math.sin(state.time * 2.6) * 0.015;
  ctx.save();
  ctx.translate(cx, by + bh / 2);
  ctx.scale(pulse, pulse);
  ctx.translate(-cx, -(by + bh / 2));
  const g = ctx.createLinearGradient(0, by, 0, by + bh);
  g.addColorStop(0, '#f06a93');
  g.addColorStop(1, '#c73e6b');
  ctx.fillStyle = g;
  roundRect(ctx, bx, by, bw, bh, 32);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 27px ${FONT_UI}`;
  ctx.fillText('▶  Play match', cx, by + 42);
  ctx.restore();

  ctx.font = `500 17.5px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(226,242,251,0.95)';
  const lines = [
    'Aim with the mouse — the dotted line shows the curl. Hold to charge weight, release to deliver.',
    'While your stone slides, hold the mouse or Space and move the brush to sweep it farther and straighter.',
    'Closest stone to the button scores. The hammer — last stone — passes to the team that did not score.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 512 + i * 30));
}

function drawSummary(ctx, state) {
  if (!state.summary) return;
  ctx.fillStyle = 'rgba(6,20,34,0.52)';
  ctx.fillRect(0, 118, W, H - 118);

  const cx = W / 2;
  const pw = 620, ph = state.summary.finishedMatch ? 340 : 300;
  const px = cx - pw / 2, py = 252;
  ctx.fillStyle = 'rgba(13,38,60,0.96)';
  roundRect(ctx, px, py, pw, ph, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,205,245,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 40px ${FONT_DISPLAY}`;
  ctx.fillText(state.summary.title, cx, py + 68);

  ctx.font = `800 54px ${FONT_DISPLAY}`;
  ctx.fillStyle = TEAMS[0].handle;
  ctx.fillText(String(state.score[0]), cx - 92, py + 140);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('–', cx, py + 140);
  ctx.fillStyle = TEAMS[1].handle;
  ctx.fillText(String(state.score[1]), cx + 92, py + 140);
  ctx.font = `700 15px ${FONT_UI}`;
  ctx.fillStyle = '#9fc6de';
  ctx.fillText('SAKURA', cx - 92, py + 166);
  ctx.fillText('GLACIER', cx + 92, py + 166);

  // Per-end line score.
  if (state.endScores.length) {
    ctx.font = `600 15px ${FONT_UI}`;
    const label = state.endScores
      .map((row, i) => `E${i + 1} ${row[0]}:${row[1]}`)
      .join('    ');
    ctx.fillStyle = '#cfe8f7';
    ctx.fillText(label, cx, py + 198);
  }

  ctx.font = `500 18px ${FONT_UI}`;
  ctx.fillStyle = '#eaf5fc';
  ctx.fillText(state.summary.lines[1] || '', cx, py + 234);

  const bw = 300, bh = 56, bx = cx - bw / 2, by = py + ph - 76;
  const g = ctx.createLinearGradient(0, by, 0, by + bh);
  g.addColorStop(0, '#f06a93');
  g.addColorStop(1, '#c73e6b');
  ctx.fillStyle = g;
  roundRect(ctx, bx, by, bw, bh, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 22px ${FONT_UI}`;
  ctx.fillText(
    state.summary.finishedMatch ? '↻  Play again' : `End ${state.end + 1}  →`,
    cx, by + 37,
  );
}
