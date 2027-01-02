# Mini Kollan Somiti HQ

[Play Mini Kollan Somiti](https://driftbell-arena.onrender.com/)

Choose Solo vs bots or Create room. Share the room link with friends so they can pick a fighter and join.

The local version runs on http://127.0.0.1:3061/. Use play.cmd to start it again after a restart, or run npm start with Node.js 22 or 24. The launcher can install the locked ws dependency if missing. The local server runs on this computer only. For local multiplayer, create a room and open its invite in another tab or browser on this computer.

Choose a fighter, a graphics preset, and Sand Run, The Vault, or Crooked Pass. Select Solo vs bots for an immediate match. The host can practice before a second player joins.

- Auto starts with shaders on supported devices and lowers the background resolution when sustained performance drops. It can fall back to 2D.
- Ultra increases the lighting resolution and holds it fixed. Try this first on a desktop with hardware acceleration.
- Lite keeps the painted environments, particles, and terrain without the WebGL pass.

During play, use the graphics button near Zoom to change modes. The bottom counter shows frames per second and GL or 2D. It measures local rendering, not network delay.

## Controls

Move with WASD or the arrows. Aim with the mouse, hold to fire, and press G to throw. Z toggles zoom. Touch uses the left stick to fly and the right to aim and fire. Drag the grenade icon to vary the throw.

## Implementation and verification

The original compiled Blood physics module and its source are included. No compiler is required to play. public/light.js contains the WebGL 2 shaders and procedural terrain painter. public/vista.js manages lighting, camera parallax, quality and the Canvas fallback. All visual assets are local.

Run npm test for gameplay checks. Browser checks require playwright-core and Chrome, with WebKit for mobile-test.cjs. Run node mobile-test.cjs for simulated phone joins and rotation. Run node checks/perf.cjs for a desktop preset comparison and forced fallback checks. Run node checks/auto.cjs for a simulated mobile sample.


## Match options

Choose a 90-second sprint (first to eight KOs), or five or ten minutes with no score cap. Most KOs wins. Equal scores share a rank. Players joining a room use its host's time setting. Rematch keeps that duration and rotates the arena.

Open Controls in the lobby or the gear in a match. Drag Move, Fire, and Grenade to place them. Adjust each size and visibility, then save. Settings stay in this browser when local storage is available. Zero visibility leaves touch active. Reset and Save restores the default positions. Editing does not pause the match.

Tap Scores during play or hold Tab on a keyboard. The final standings include KOs, deaths and K/D. Grenades recharge every 3.5 seconds. The fuse is 1.3 seconds.

Run node checks/match.cjs with the same browser dependencies as mobile-test.cjs for saved control positions, Chrome and WebKit room play, accelerated timer checks, ties and rematches.



## Performance

Solo matches run in the browser after the game loads, using the shared arena simulation and Blood WebAssembly. Online rooms still resolve movement, collisions and scores on the server. The browser predicts its own movement and interpolates remote snapshots. The bottom counter shows local rendering FPS alongside either Solo or network round-trip time.

On Windows with Brave and playwright-core installed, run node checks/brave.cjs followed by the game URL and optionally the arguments online jitter to simulate delayed delivery. Frame and update arrays report sample count, median, 95th percentile, 99th percentile and maximum interval in milliseconds.
