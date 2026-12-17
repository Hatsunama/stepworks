# Stepworks wall sports

**Release status — blocked for hardware verification.** The desktop preview can be evaluated with keys, mouse, touch or simulated joint frames. No hardware compatibility claim follows from those tests.

## Refined mission

Build two first-person downhill games in Stepworks for a vertical wall display. Give mountain biking direct steering and snowboarding a slower carve. Keep the rider facing forward with feet planted. Map a small lean to a proportional turn and a brief knee bend to an optional boost. Let the game handle forward motion and jumps. Support Xbox 360 Kinect and Xbox One Kinect through a shared control scheme. Calibrate to the rider, pause when tracking disappears, and make a round playable without a sensor. Verify the same build on the projection PC and both Android phones before release.

## Playing a round

1. Use the Windows PC connected to the projector or wall display. Center the sensor under the picture, facing the rider. Keep the entire rider in view and the standing area clear. Use landscape orientation and the fullscreen control.
2. In **POV sports**, choose **Ridge Run** or **Powder Line**. **Quick ride** starts a three-second countdown. The simulator advances automatically.
3. Choose **Play with Kinect**, then **Connect Kinect**. Auto detect tries v1 and then v2. Select the model explicitly if both are connected. One rider should face forward and stand comfortably upright for 1.5 seconds. If several upright riders are visible, the game waits for one. Keep the game window in focus. If setup is interrupted, select **Retry**.
4. Keep feet planted and arms relaxed. Lean slightly toward the desired side and return upright to center. If the direction feels reversed, open **Kinect controls** and select **Reverse steering**. Briefly bend your knees for a boost, then stand upright to rearm it. The cooldown is three seconds. Start upright after a countdown. No physical jump or sideways turn is required.
5. Ride between the yellow flags, avoid rocks and line up with turquoise ramps. A tuck on a ramp increases airtime. Powder Line awards a carving bonus for sustained movement across the slope into a gate. Holding a fixed lane earns ordinary gate points. At the finish, bend and rise to play again with Kinect or use **Ride again**.
6. A missing sample freezes the ride. Brief dropouts can resume with the same tracking ID. After sustained loss, return to your original position and stand upright for half a second before the countdown. If the ID changes or a different person wants to ride, choose **Recalibrate**. Use **Disconnect** or **Back** to end tracking.

| Action | Kinect | Keys | Mouse or touch |
| --- | --- | --- | --- |
| Turn | Lean or shift weight | Left and Right or A and D | Hold and drag horizontally |
| Center | Return upright | Release direction | Release or drag to center |
| Boost | Brief knee bend | Down, S or Space | Drag below 72% of the screen |
| Pause | Pause icon | P | Pause icon |
| Replay | Bend and rise at the finish | Enter | Ride again |

## Windows integration

This is the Stepworks web app. The display PC serves the game and runs the reader locally. The release preview uses `npm run build`, then `npm run serve:release`. The local routes are [Ridge Run](http://127.0.0.1:4787/play/ridge-run) and [Powder Line](http://127.0.0.1:4787/play/powder-line). The development and Vite preview servers expose the same endpoint on port 4783. A static host alone cannot start a Windows sensor.

| Device | SDK reference | Tracked points |
| --- | --- | --- |
| Xbox 360 Kinect v1 | [Microsoft SDK 1.8](https://www.microsoft.com/en-us/download/details.aspx?id=40278) | HipCenter and ShoulderCenter |
| Xbox One Kinect v2 | [Microsoft SDK 2.0](https://www.microsoft.com/en-us/download/details.aspx?id=44561) | SpineBase and SpineShoulder |

Each model needs its own compatible powered PC connection and matching SDK. The reader looks in the SDK's standard Assemblies folder or under `KINECTSDK10_DIR` or `KINECTSDK20_DIR`. It compiles the matching branch with the Windows .NET Framework compiler on connection. The two SDKs use the same managed assembly name, so each reader runs separately. The Microsoft pages list older Windows versions. Windows 11 device and driver behavior remains unverified here.

The browser requests tracking when you connect. The loopback stream contains the sensor model, tracking IDs and hip and shoulder positions for all qualifying bodies in view. The game locks to one rider. No camera video or audio is sent by the Kinect reader. Tracking stays on while paused and at the finish so the same rider can resume or replay. The on-screen status shows when it is connected.

## Verification

- `npm run check` runs Node tests, the production build and lint.
- `npm run test:wall` uses a temporary loopback server, the current dist folder and synthetic SDK assemblies on Windows. The test exercises the real C# reader, stream and browser. The fixtures live under tests and are never bundled with the game.
- With the release server running, use `npm run test:release` and `npm run test:webkit` for browser coverage. Follow the [phone preflight](README.md#verification) before running `npm run test:phones -- --games=ridge-run,powder-line`. This also checks the original room-camera flow.
- Physical acceptance still requires both sensors tested separately with both courses on the wall. Check neutral drift, comfortable turn range, dip, tracking loss, return, recalibration, disconnect and replay. Cold-start each phone and check touch steering, boost, pause and navigation on the same artifact.

The [original implementation audit](WALL-AUDIT.md) describes the earlier build. Use the current run’s artifact digest and scope when reviewing evidence.
