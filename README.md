# Driftbell

Pilot a jetpack through Crooked Pass and its mirrored canyon layout. Knock out rival pilots with four hits. First to eight knockouts wins, or the highest score after 90 seconds. Ties count as draws. Respawn takes two seconds. Firing cancels the brief spawn shield.

## Play locally

Use Node.js 22 or 24. On Windows double-click play.cmd, or run these commands from the game folder.

    npm ci
    npm start

Open http://127.0.0.1:3055/ and choose **Solo vs bots** for three computer rivals. **Create room** starts a waiting room. Copy the link into another tab and join to begin. Rooms allow ten pilots total. Choose one of eight fixed characters. Repeated choices get numbered labels and keep the same design. Anyone in the room can start a rematch after the round ends. Maps alternate on rematch.

- Keyboard and mouse · Fly with WASD or arrows. Move the mouse to aim the dashed guide. Hold the primary button to fire.
- Phone · Rotate to landscape. Drag on the left to fly. Move the right stick slightly to aim, then push farther to fire.
- Use the canyon walls for cover. Jet thrust is unlimited. After five seconds without damage you recover 20 HP per second. Rifles fire continuously with infinite ammunition. Press G or tap the grenade button to throw along your aim. Grenades bounce, explode after 1.4 seconds, and recharge every four seconds. Solid cover blocks the blast.

Loopback links only work on the host computer. For trusted Wi-Fi play, set the HOST environment variable to 0.0.0.0 before npm start and open the host computer's LAN address on port 3055 instead of loopback. This exposes the game on network interfaces. Room links are invitations anyone with the link can use.

## Optional Render test deployment

In the [Render dashboard](https://dashboard.render.com/) choose New → Web Service and connect the GitHub repository. Pick branch game/driftbell, Node runtime, build command npm ci and start command npm start. Set HOST to 0.0.0.0 and leave PORT to Render. Choose Free and check usage limits before deploying. Share links created from the resulting HTTPS address.

Use a single instance. A restart or free-service spin-down clears rooms. There are no accounts, persistence, automatic reconnect or abuse controls. See [web services](https://render.com/docs/web-services) and [free plan limits](https://render.com/docs/free).

## Development

The checked-in public/game.wasm is compiled from core/lib.blood with Blood 0.0.28. Node runs its velocity, position, hit and damage functions in the authoritative simulation. The browser uses its position function to extrapolate between network updates. JavaScript handles rendering, input, bots, platforms, networking and round rules.

Run npm test for a live WebSocket test on a temporary port. To rebuild the WASM, install [Blood](https://github.com/anomalyco/blood/releases/tag/v0.0.28), Clang with wasm32 support and wasm-ld, then run build.ps1 in PowerShell. It can also use the local sibling Ion Post toolchain when present. The normal game server needs no compiler.

    cd core
    blood test --engine vm
    blood build driftbell --target wasm32-unknown-unknown --emit cdylib -o ../public/game.wasm
