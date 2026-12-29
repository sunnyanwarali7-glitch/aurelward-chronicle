# Riftlands — Aurelward Chronicle

## Version 1 stability pass

Version 1 remains open. See [the stability report](VERSION-1-STABILITY-REPORT.md) for the backup, browser tests, frame-time comparisons and remaining issues. For smoother world loading, run `py -m http.server 8000` from this folder and open http://localhost:8000.

## Version 1 realism and performance update

Version 1 remains **open**. Read [the realism update report](VERSION-1-REALISM-UPDATE-REPORT.md) for measured results, screenshots, limitations and the complete pre-change backup. The final software-rendered test did not establish stable 30 FPS.

For the best starting point on a low-end PC, select **Auto** with adaptive resolution enabled. Press F3 to see the live frame time and render scale. Use the launch instructions below to run the game through a local server.

## Version 1 performance and camera update

See [VERSION-1-UPDATE-REPORT.md](VERSION-1-UPDATE-REPORT.md) for the latest measurements, limitations and backup location. Version 1 remains open pending testing on the target PC.

Move the mouse over the game to rotate the camera. Use the optional Lock mouse button for continuous rotation and Esc to release it. Settings include Auto, Low, Medium and High quality, mouse sensitivity and adaptive resolution. F3 displays performance and the active render scale.
## Version 1 — graphics and performance

The rendering overhaul adds streamed world chunks, distance-based detail, instanced trees, static world shadows, material shading and a bounded animation cache. Graphics settings include Low, Medium and High, world shadows, animated effects and adaptive resolution. Press F3 to display frame rate, frame time, draw calls and triangles.

See [the Version 1 report](VERSION-1-REPORT.md) for measured results, screenshots and limitations. The original project is preserved in [the Version 1 backup](backups/version-1-before-20261227-203734/).

For background world generation, run the following command from this folder and open [http://localhost:8000](http://localhost:8000).

    py -m http.server 8000

Opening index.html directly also works, using a main-thread fallback for world generation.

A local, single-player 3D fantasy adventure prototype. Play as HENZO, explore the walled city, collect rewards and reach the palace after defeating its warden. The earlier field trial is available from the lobby.

## Launch on Windows

1. Open this folder in File Explorer.
2. Open `index.html` in Chrome or Edge with graphics acceleration enabled.
3. Select **Play**, **Aurelward adventure**, then **Enter the Reach**.
4. Continue through the introduction or select **Skip introduction**.

If opening a local file is restricted, open PowerShell in this folder and run `py -m http.server 8000`. Visit [http://localhost:8000](http://localhost:8000). Press Ctrl+C in PowerShell to stop the server. Python is optional when opening the file directly.

## Controls

| Action | Input |
| --- | --- |
| Move | WASD or arrow keys |
| Run | Hold Shift |
| Sprint lock | Enable in Settings, then tap Shift |
| Camera | Move mouse over the scene to look, scroll to zoom |
| Jump / dodge | Space / Ctrl |
| Attack | Hold J or click |
| Guard | Hold F or right mouse |
| Special / transformation / ultimate | Q / R / T |
| Interact or collect | E near a citizen, lantern or dropped reward |
| Inventory | I |
| Select hotbar slot / use | 1–7 / V, or click a slot and Use |
| Pause / close | Esc |
| Performance display | F3 |

Mouse sensitivity, render quality, sound and sprint lock can be adjusted in Settings. The frame-time monitor can also be enabled there. Adaptive resolution lowers the render resolution when frames are slow.

## Adventure

- Start at the gate and speak to Captain Ilya. Follow the city streets toward the palace.
- Face the sentinel, duelist, caster and warden at their encounter locations. Aim toward opponents before attacking.
- Defeated opponents leave physical reward models. Approach and press E to collect them. The adventure begins without loose ground loot.
- Nami's market is near (8, -55). Talk to her with E to buy supplies, sell treasure or upgrade your resonance charm. Purchases require confirmation and update the balance and inventory.
- Inspect the survey lanterns near (-8, -65), (8, -25) and (-8, 35). Return to Archivist Ren near (-8, -25) for the reward.
- Defeat the warden and approach the palace entrance at (0, 77) for the victory sequence. Retry and lobby options appear on the results screen.
- Choose a fox, rabbit or bird from **Companion** on the main menu. The selected companion follows HENZO.

## Verification

Open `tests.html` in a browser for deterministic regression checks. With Node 22 or newer, run `node verify.cjs` for the same checks and a finite-geometry check of the seven building plans.

For an optional local browser test, run `node browser-check.cjs` with Node 22 or newer. The script uses a temporary browser profile, a local web server and the browser's debugging connection. Set `CHROME_PATH` if needed. For Edge in PowerShell, use `$env:CHROME_PATH='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'`. It writes screenshots and a report to `evidence`. Use `node browser-check.cjs --visual` for a shorter scene check. The browser test uses opt-in positioning to reach encounters and the shop, then uses real game input and UI for combat, collection and purchasing. It does not measure a complete manual playthrough.

### Browser evidence

- [Main menu](evidence/menu-city-henzo.png)
- [City vista](evidence/city-vista.png)
- [Palace vista](evidence/palace-vista.png)
- [HENZO model](evidence/henzo-model.png)
- [HENZO and companion](evidence/henzo-companion.png)
- [Horse](evidence/wildlife-horse.png) and [deer](evidence/wildlife-deer.png)
- [Inventory and BOUNTY](evidence/inventory-bounty.png)
- [Dropped loot](evidence/dropped-loot.png)
- [City exchange](evidence/city-exchange.png)
- [Performance display](evidence/performance.png)
- [Browser test report](evidence/browser-report.json)

These are captures from the actual WebGL game. Scene views use the opt-in test camera. These are historical captures. See the Version 1 report for fresh measurements and screenshots. Hardware-accelerated Windows FPS has not been measured.

### Manual play check

1. Start the adventure, walk through the gate and test camera dragging near walls.
2. Test jumping, dodging, guarding, attacking and using a special. Check health, energy and cooldowns.
3. Defeat an opponent, approach the dropped models and collect each with E.
4. Select and use a supply from the hotbar. Open I to inspect descriptions and quantities.
5. Talk to Nami, confirm a purchase, sell treasure and check the BOUNTY balance.
6. Visit the survey lanterns, speak to the archivist, then defeat the warden and approach the palace.
7. Check retry and lobby from the results screen. Use F3 and try Low quality if rendering is slow.

## Project structure

- `world.js` — deterministic terrain, plots, roads, river and collision.
- `architecture.js` — seven procedural building plans with varied materials, roofs and details.
- `models.js` — original smooth surfaces, articulated skinning and combat poses.
- `world-assets.js` — 3D wildlife and collectible models.
- `art.js` — original illustrated inventory and companion icons.
- `characters.js` — HENZO and 60 data records across five classifications.
- `adventure.js` — citizens, surveys, trade, rewards, buffs and companion following.
- `simulation.js` — fixed-step movement, combat, enemy behaviours and outcomes.
- `renderer.js` — WebGL chunks, instanced trees, frustum culling, lighting, water and effects.
- `game.js`, `index.html`, `style.css` — input, menus, story, HUD and interfaces.

The pre-overhaul project is preserved in `backups/chronicle-redesign-20261227-134631/`. Earlier backups remain in place.

## Current limits

The art is original procedural prototype art. Buildings have exterior geometry and no enterable interiors. Citizens have scripted dialogue and limited movement. Wildlife and companions use simple local movement and lack full navigation. The renderer uses a static shadow map, contact-shadow shapes and procedural surface shading. It has no full production material pipeline.

Combat currently uses unarmed actions and fantasy effects. Sword models, sword combat and sword upgrades are absent. Charm upgrades provide the current progression system. The 60 records share five animation archetypes with variations and do not represent 60 individually authored character models.

The game is single-player. Multiplayer, a shrinking battle zone, persistent saves, production asset streaming remain future work. Full hardware FPS and end-to-end manual victory testing remain unverified.


