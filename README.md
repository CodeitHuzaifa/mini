# Driftbell

Pilot a jetpack through Sand Run, The Vault or Crooked Pass. Knock out rival pilots with four hits. First to eight knockouts wins, or the highest score after 90 seconds. Ties count as draws. Respawn takes two seconds. Firing cancels the brief spawn shield.

## Play locally

Use Node.js 22 or 24. On Windows double-click play.cmd, or run these commands from the game folder.

    npm ci
    npm start

Open http://127.0.0.1:3057/ and choose **Solo vs bots** for three computer rivals. **Create room** starts a warm-up where you can move, fire and throw grenades. Copy the link into another tab and join to begin. Rooms allow ten pilots total. Choose one of eight fixed characters. Repeated choices get numbered labels and keep the same design. Anyone in the room can start a rematch after the round ends. The host selects the first map. Rematches cycle through all three maps.

- Keyboard and mouse · Fly with WASD or arrows. Move the mouse to aim the dashed guide. Hold the primary button to fire.
- Phone · The playfield uses landscape coordinates even with portrait lock. Hold the phone sideways. Drag on the left to fly. Move the right stick slightly to aim, then push farther to fire.
- Use the canyon walls for cover. Jet thrust is unlimited. After five seconds without damage you recover 20 HP per second. Rifles fire continuously with infinite ammunition. Press G or tap the grenade button to throw along your aim. Grenades bounce, explode after 1.3 seconds, and recharge every four seconds. Drag the grenade button in the desired direction and release to throw with variable power. Solid cover blocks the blast. Press Z or tap the zoom control to switch magnification.

Loopback links only work on the host computer. For trusted Wi-Fi play, set the HOST environment variable to 0.0.0.0 before npm start and open the host computer's LAN address on port 3057 instead of loopback. This exposes the game on network interfaces. Room links are invitations anyone with the link can use.

## Optional Render test deployment

In the [Render dashboard](https://dashboard.render.com/) choose New → Web Service and connect the GitHub repository. Pick branch game/driftbell, Node runtime, build command npm ci and start command npm start. Set HOST to 0.0.0.0 and leave PORT to Render. Choose Free and check usage limits before deploying. Share links created from the resulting HTTPS address.

Use a single instance. A restart or free-service spin-down clears rooms. There are no accounts, persistence, automatic reconnect or abuse controls. See [web services](https://render.com/docs/web-services) and [free plan limits](https://render.com/docs/free).

## Development

The checked-in public/game.wasm is compiled from core/lib.blood with Blood 0.0.28. Node runs its velocity, position, hit and damage functions in the authoritative simulation. The browser uses its position function to extrapolate between network updates. JavaScript handles rendering, input, bots, platforms, networking and round rules.

Run npm test for a live WebSocket test on a temporary port. To rebuild the WASM, install [Blood](https://github.com/anomalyco/blood/releases/tag/v0.0.28), Clang with wasm32 support and wasm-ld, then run build.ps1 in PowerShell. It can also use the local sibling Ion Post toolchain when present. The normal game server needs no compiler.

    cd core
    blood test --engine vm
    blood build driftbell --target wasm32-unknown-unknown --emit cdylib -o ../public/game.wasm

## Local physics build

This branch uses Blood 0.0.28 compiled to WASM. The server runs flight, projectile launch, grenade acceleration and rebound, blast falloff, shot velocity and damage through the module. The browser uses the same module for grenade previews and between-frame position estimates. The simulation advances at 60 ticks per second and sends 20 world updates per second.

The supplied recording was sampled across its 10:14 duration. The sloping sand corridors near 1:51 and 2:46 informed Sand Run. The stepped center and suspended block around 3:47 and 3:59 informed The Vault. The layouts connect observed features with original passages. The horizontal jet run around 4:23–4:25 informed the pilot lean and speed. The rifle burst near 4:24.81–4:25.04 shows flashes about 0.12 seconds apart. The rifle fires once per seven simulation ticks. The throw near 5:31.65–5:32.22 informed a shallow gravity arc and short trail. The blast type, fuse and rebound are gameplay estimates. The footage includes reloads and limited fuel. This build keeps unlimited ammo and flight.

## Browser regression checks

Run the local server, install playwright-core for testing and install Chrome plus the Playwright WebKit browser. Run node mobile-test.cjs from the project directory. It copies the room URL in Chrome, joins it six times from simulated phones, checks PC input, grenades, character movement, Chrome multi-touch and viewport rotation. WebKit on desktop is a compatibility test and does not measure real iPhone performance.

Local loopback invitations work only on one computer. On separate devices, use a public HTTPS deployment or the same reachable LAN host on both devices.
