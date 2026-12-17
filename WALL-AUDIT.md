# Wall sports change-impact audit

**Release blocked.** The two Android cold starts and real Kinect tests on a projected wall remain open. The [play guide](WALL-SPORTS.md) contains the brief and physical acceptance steps.

## Scope and baseline

The local Stepworks checkout at `60d5575` matched GitHub main and already contained uncommitted game, camera, artwork and test changes. The baseline had 32 games and 146 passing Node tests. I compared the final tracked changes with the saved initial diff and checked the original untracked file hashes. No original files were removed. No package dependency, device driver, account setting or deployment changed.

The environment was Windows 11 Pro 10.0.26300, Node 24.19.0, npm 11.11.0, React 19.3.1, TypeScript 7.0.2, Vite 8.4.0 and Playwright Core 1.65.1. The original Canvas 2D renderer, Stage pointer capture, audio, Radix dialogs, routing, release server and Android Chrome harness remain in use. The two new cards are local WebP files captured from the running games.

## Findings and reduction plan

### A. High-value replacements

**High priority for control accuracy · KEEP the original room camera for existing games.** The foreground regions in `src/engine/camera.ts` supply image centroids. They cannot identify shoulder and hip positions or hold a skeletal tracking ID. The new reader uses the [v1 skeleton API](https://learn.microsoft.com/en-us/previous-versions/windows/kinect-1.8/hh855678(v=ieb.10)) and [v2 body frames](https://learn.microsoft.com/en-us/previous-versions/windows/kinect/dn772770(v=ieb.10)). See `scripts/kinect/Reader.cs` lines 40–45 and 72–77. Each reader runs in its own process because the two Microsoft assemblies share a name. The first-party SDK supplies tracking. The browser handles stance and scoring. Both branches compiled against real Microsoft reference assemblies. The simulated readers reject inferred joints and preserve tracking IDs, including 64-bit IDs passed as strings.

### B. Safe consolidations

**Medium · CONSOLIDATE · proven test coverage defect.** Seven fixed-size assertions expected 32 entries even after the catalog grew. The registry at `src/games/registry.ts` lines 48–49 and 85–86 now supplies both new entries. Catalog length and title membership drive `scripts/verify-release.mjs` lines 158–161, `verify-art-pilot.mjs` lines 22 and 39, `verify-phones.mjs` lines 29–46 and `verify-multiplayer.mjs` lines 47–49 and 112. Independent sports tests require both named routes and reject placement on the floor. Camera permission checks still open a regular room-camera title. The sports phone branch holds a touch through the countdown and checks actual positive steering and distance. See also `verify-art-phones.mjs` line 34. Physical touch timing remains unverified.

**Medium · REPLACE · proven false failure.** The original Sigil Melt release check assumed an obsolete brown backdrop. The current illustrated gradient yielded four different edge colors at four sizes. The release check at `scripts/verify-release.mjs` lines 49–74 now measures all dot centers drawn in a frame, compares their count to the HUD, checks coverage and bounds with one raster sample of tolerance, and still checks opaque background coverage. The game was unchanged. The observed desktop and mobile-sized frames had 1,423, 434, 2,865 and 2,868 dots. Changing particle radius or shape will require revisiting this assertion.

### C. Measured performance changes

**Medium · SIMPLIFY · initial load cost.** The combined production entry grew to 515.72 kB. Using React lazy loading for Stage at `src/App.tsx` lines 4 and 44–46 reduced the initial entry to 451.99 kB and moved 66.21 kB to the play route. The split keeps existing routes and loading feedback. Direct navigation, invalid routes, Back and all 34 catalog selections were tested in the built application. Both chunks must remain together in the same build.

### D. Low-priority cleanup

**Low · SIMPLIFY · inaccurate test evidence.** A WebKit limitation message said Android tests ran regardless of ADB status. The media fallback in `scripts/verify-release.mjs` now describes only the tested engine. The Android harness produces independent evidence. No unrelated routing, persistence, authentication or dependency rewrite was justified.

### E. Keep as custom

**Medium · KEEP · local input lifecycle.** In `scripts/kinect/bridge.mjs` lines 41–109 the server uses Node HTTP, standard URL parsing, line-delimited JSON, AbortController, a reader timeout and a loopback origin check. The client in `src/games/wall/session.ts` lines 65–125 uses EventSource, closes on failure and ignores late callbacks. A disconnected stream must never continue steering. `src/ui/Stage.tsx` lines 217–231 own capture and sensor teardown. Tests exercise denied requests, cancellation, readers with no frames, fallback, retry, unmount, loss and recovery. No custom socket protocol or external relay is needed.

**Medium · KEEP · rider-specific mapping.** `src/games/wall/pose.ts` line 30 onward normalizes the rider's hip displacement, shoulder offset and dip against a stable torso height. The time-based smoothing, dead zone, rider lock and neutral reacquisition belong to game behavior. `src/games/wall/ride.ts` lines 37 and 99 own course generation and simulation. Two scripted 1920×1080 pointer runs reached all 32 gates in each sport and restarted. Their 90th percentile frame intervals were 38.1 ms for biking and 32.3 ms for snowboarding in headless Chromium. These numbers describe this computer and run only.

### F. Unresolved

**High · NEEDS EVIDENCE · hardware.** Both the Samsung S24 and Seeker were absent from ADB and the phone harness failed before reaching Chrome. Windows enumerated no Kinect. SDK compatibility on this Windows installation, real rider comfort, tracking jitter, reconnect behavior, throw distance, projector latency and physical phone operation remain unverified. The simulator and portrait/landscape emulation exercise software paths only. Repeat the physical checklist with both model generations and both phones before considering release.

## Evidence

The final check ran 169 automated tests with zero failures or skips. Four pre-existing Fast Refresh warnings remain. The browser suites covered all 34 routes. The wall-specific test ran the actual bridge and browser against v1 and v2 fixtures for each sport, including v1 auto detection with reversed steering. The test checked turning in both directions, boost, dropout, recovery and disconnection. Separate full-length pointer runs exercised scoring, finish and replay.

The last phone attempt returned device not found for both configured serials. No reader process was left running. Automatic approval review blocked removal of remaining temporary SDK reference files under the Windows temp directories `sw-kinect-BRoKyW` and `Stepworks-ref-20261217`. The remaining files total less than 0.5 MB and are outside the project. The SDK installers and large intermediate archives were removed.

The production directory hash reported by both browser suites was `7b1c6421a15cf82f284a61c1bbb6906dc6e150eb79c9959bf6e5ce24480a2b85`. Local results live under `artifacts/wall-check/`, `artifacts/release-chromium.json` and `artifacts/release-webkit.json`. Older phone reports elsewhere in the checkout belong to earlier builds. No release was published.
