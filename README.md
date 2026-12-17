# Stepworks

Stepworks is a browser arcade for floor and wall surfaces where your body, pointer, or room camera can drive the games. Browse the library, pick a title, and play full-screen on the canvas.

## Setup

```bash
npm install
npm run dev
```

The dev server listens on port **4783** (see `vite.config.ts`).

## Wall sports

Choose **POV sports** in the library. Both games are for a single rider facing a wall display. **Ridge Run** is a responsive mountain bike descent. **Powder Line** rewards sustained snowboard turns. Each course has 32 gates, automatic jumps and a finish screen. See the [wall play guide](WALL-SPORTS.md) for Kinect setup and verification limits.

**Quick ride** works without a sensor. Steer with the left and right arrows or drag across the screen. Press Down or drag into the bottom quarter to boost. Press P to pause or resume. Use **Play with Kinect** on the Windows computer driving the display.

## Controls

- **Pointer / touch** — press and drag on the canvas; moving the mouse with buttons up still feeds motion so you can play without clicking.
- **Room camera** — the original games use an empty-room baseline. After allowing camera access, leave the view empty within three seconds. Keep it empty during the one-second capture, then step into view when the dialog closes. Wall sports calibrate with the rider **in view**.

## Library

The home page lists every game in the catalog. Use **Search the dish** to filter by title or blurb. Toggle **Surface** (floor, wall, table) and **Group** (POV sports, mechanics, slime, originals) to narrow the set. Themed reskins in a commercial floor catalog are the same rules in a different costume.

## Verification

Run `npm run check` for regression tests, the production build and lint. Start `npm run serve:release`, then run `npm run test:release` in another terminal. Set `BROWSER_EXECUTABLE` to override the default Windows Brave path. The checks compare the served files with the build before and after play and record separate hashes for the local server, Kinect bridge and C# reader. Each run saves a separate report under `artifacts/`. Run `node tests/browser-input.mjs` to verify that deliberately blocked input fails the checks.

For phone tests on a new PC, use the device IDs from `adb devices -l` to set `STEPWORKS_S24_SERIAL` and `STEPWORKS_SEEKER_SERIAL`. Alternatively, store them in the Git-ignored `scripts/phone-serials.local` JSON file under the keys `samsung-s24` and `seeker`. Environment variables take precedence.

For physical phone checks, start on Android Home with USB debugging available. The harness checks for an existing ADB reverse mapping of `tcp:4787` to `tcp:4787` on each device. It checks the device-specific forward to `localabstract:chrome_devtools_remote` on host port 9223 for the S24 and 9224 for Seeker. If Seeker’s endpoint is unavailable, it verifies the marked test tab before requesting a temporary forward to that Chrome process. It removes its temporary forward on exit. The harness tests one phone at a time, stops if it loses the foreground, and returns its own foreground session to Home before closing its tab.

Use `--device=samsung-s24` or `--device=seeker` to select one phone. Use `npm run test:phones -- --games=ridge-run,powder-line` for both wall sports and a room-camera check. The harness checks errors and response digests on the initial marked navigation. A cold start requires evidence that Chrome was absent before launch and running afterward. A warm or uncertain start fails that requirement. The harness never force-stops Chrome. The camera check uses a unique `.localhost` origin, accepts **Allow this time** only for its own origin and closes the test tab on exit. If temporary Android camera permission is needed, restore the previous setting after testing.

The same website targets desktop, phone and tablet browsers. Regression tests use Node 24. Run `npm run test:webkit` for WebKit coverage after installing the engine with `PLAYWRIGHT_BROWSERS_PATH` set to the local `test-browsers` directory. Tablet checks cover touch and portrait/landscape layouts; they do not replace testing on physical iPad hardware.


## Artwork and multiplayer verification

All 34 games use original Canvas artwork and illustrated library cards. The pilot rendering remains in place for Petri Match, Tadpole Dish and Slime River. The catalog uses the same search and filters, and controls have a stable contrast layer over every game. Renderers use existing game state. Rules, forces, hit regions, scoring and timers remain authoritative.

Run `npm run check` for regression tests, the production build and lint. With `npm run serve:release` running, `npm run test:art -- --all` checks all cards and games on desktop, phone and tablet layouts. Set `ART_ENGINE=webkit` for the locally installed WebKit engine. `npm run test:art:phones -- --all` runs art checks on both connected Android phones.

`npm run test:multiplayer -- --all` sends 30 synthetic pointer streams to each game and checks which inputs reached the game loop during joins, movement, cancellation, rejoining and focus loss. Add `--phones` for the connected phones. Without `--all`, desktop timing budgets cover three pilot games. The other desktop routes get short input checks. Each wall sport still controls one rider. The load test does not establish the number of fingers a phone detects or the number of people a camera can separate.

To refresh the cards after an art change, build and serve the bundle, run `node scripts/generate-pilot-covers.mjs --all`, then rebuild so all generated WebP assets are included. Runtime checks must target that final build. Evidence is saved under `artifacts/art-rollout/`. Physical tablet/native Safari hardware and a live 30-person camera session require separate validation.
