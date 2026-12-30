// Frostline Curling Club — shared constants.
// The sheet is drawn left-to-right: stones are thrown from the hack on the
// left toward the house on the right. All physics runs in canvas pixels.

export const W = 1280;
export const H = 800;

export const SHEET = {
  left: 46,
  right: 1234,
  top: 158,
  bottom: 692,
};
SHEET.cy = (SHEET.top + SHEET.bottom) / 2; // 425

export const HOUSE = { x: 1016, y: SHEET.cy, r12: 152, r8: 102, r4: 52, button: 17 };
export const HACK = { x: 158, y: SHEET.cy };
export const HOG_X = 330;          // near hog line: a stone must cross it to stay
export const TEE_X = HOUSE.x;      // tee line through the button
export const BACK_X = HOUSE.x + HOUSE.r12 + 8;

export const STONE_R = 17;
export const FRICTION = 56;        // px/s^2 of ice friction at rest weight
export const CURL_K = 9.5;         // lateral drift strength from handle rotation
export const MIN_SPEED = 235;      // slowest delivery (just past the hog line)
export const MAX_SPEED = 560;      // fastest delivery (firm takeout weight)
export const STOP_SPEED = 5;

export const STONES_PER_END = 6;   // per team, per end
export const ENDS = 4;

export const TEAMS = [
  {
    id: 'sakura',
    name: 'Sakura',
    short: 'SAK',
    handle: '#e75480',
    handleDark: '#b83a63',
    glow: 'rgba(231,84,128,0.55)',
    human: true,
  },
  {
    id: 'glacier',
    name: 'Glacier',
    short: 'GLA',
    handle: '#1f8ac0',
    handleDark: '#14648c',
    glow: 'rgba(31,138,192,0.55)',
    human: false,
  },
];

export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
