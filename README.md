# Frostline Curling Club

A complete, original curling game that plays offline in a desktop browser.
You skip for **Sakura** (pink) against the **Glacier** (blue) AI over four
ends, six stones a side per end. Closest stone to the button scores; the
hammer (last stone) passes to the team that did not score.

## How to play

- **Aim** with the mouse — the dotted line previews the delivery, including
  how the stone will curl. Arrow keys / A,D fine-tune the angle, W/S the weight.
- **Throw**: hold the mouse button (or Space) to charge the delivery weight,
  release to deliver. The white tick on the meter is draw weight to the button.
- **Curl**: Q/Z sets a left handle, E/X a right handle. The stone drifts
  sideways as it slows, more so late in the slide.
- **Sweep**: while your stone slides, hold the mouse or Space and move the
  brush — sweeping cuts friction and straightens the curl, carrying the
  stone farther. Ice spray and a brush trail show the work.
- **M** toggles sound. All audio is synthesized with WebAudio; there are no
  sound files.

Stones that stop short of the hog line untouched are removed, as are stones
driven over the back line or off the side of the sheet. Glacier's skip draws
to the button, guards its shot stone, and calls takeouts on yours.

## Running it

No build step and no network requests: every file the game loads lives under
`game/`. Serve that folder with any static server and open it in Chrome:

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

`main.ts` (Node 22) is the make.fun entry program: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes the
judge's `dossier.json`.

## Layout

- `game/index.html` — page shell and canvas
- `game/src/config.js` — sheet geometry, teams, physics constants
- `game/src/world.js` — match state, stone physics, scoring
- `game/src/ai.js` — Glacier's shot selection
- `game/src/render.js` — ice, house, stones, brush trail, HUD, overlays
- `game/src/input.js` — mouse, touch, and keyboard
- `game/src/audio.js` — synthesized rumble, clacks, and chimes
- `game/src/main.js` — match flow and `?shot=` screenshot scenes

Screenshot scenes (`?shot=start|aim|play|house`) render representative
states with the game's own renderer; see `shots.json`.
