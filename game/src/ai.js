// Glacier's skip: chooses a shot each turn — draw to the button, guard the
// shot stone, or take out Sakura's best stone when it sits shot.
import { HOUSE, HACK, STONE_R } from './config.js';
import { distToButton, inHouse, powerForDistance, clamp } from './world.js';

function gauss() {
  // Cheap normal-ish noise in [-1, 1].
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
}

export function chooseShot(state) {
  const mine = state.stones.filter((s) => s.team === 1 && inHouse(s));
  const theirs = state.stones.filter((s) => s.team === 0 && inHouse(s));
  const myBest = mine.length ? Math.min(...mine.map(distToButton)) : Infinity;
  const theirBestStone = theirs.length
    ? theirs.reduce((a, b) => (distToButton(a) < distToButton(b) ? a : b))
    : null;
  const theirBest = theirBestStone ? distToButton(theirBestStone) : Infinity;

  let targetX = HOUSE.x;
  let targetY = HOUSE.y;
  let extra = 0;      // extra travel past the target, px
  let kind = 'draw';

  if (theirBest < myBest && theirBest < 120 && Math.random() < 0.78) {
    // Takeout: hit their shot stone with firm weight.
    targetX = theirBestStone.x;
    targetY = theirBestStone.y;
    extra = 150;
    kind = 'takeout';
  } else if (myBest < theirBest && myBest < 70 && Math.random() < 0.55) {
    // Guard: park one short of the house, on the centre line.
    targetX = HOUSE.x - HOUSE.r12 - 66;
    targetY = HOUSE.y + gauss() * 26;
    kind = 'guard';
  } else {
    // Draw: settle near the button, offset away from traffic.
    const busy = state.stones.filter((s) => Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) < 90).length;
    targetX = HOUSE.x + gauss() * 18;
    targetY = HOUSE.y + (busy > 2 ? (Math.random() < 0.5 ? -1 : 1) * 44 : gauss() * 22);
    kind = 'draw';
  }

  const spin = Math.random() < 0.5 ? 1 : -1;
  // Aim off-line against the expected curl so the stone bends onto target.
  const curlAllowance = kind === 'takeout' ? 18 : 38;
  const aimY = targetY - spin * curlAllowance;
  const angle = Math.atan2(aimY - HACK.y, targetX - HACK.x) + gauss() * 0.0062;
  const dist = Math.hypot(targetX - HACK.x, targetY - HACK.y) + extra;
  const power = clamp(powerForDistance(dist) + gauss() * 0.026, 0.02, 1);
  return { angle, power, spin, kind };
}

export const AI_LINES = {
  draw: 'Glacier draws toward the button…',
  guard: 'Glacier lays a guard…',
  takeout: 'Glacier calls the takeout…',
};
