# MOTO RUSH 3D — Highway Bike Racing

A 3D endless highway motorcycle racing game built with **Three.js** and procedural Web Audio.

## Features
- 3D sport motorcycle & rider with dynamic lean, wheel spin, headlights, and Nitro wheelie + exhaust flame
- Realistic golden-hour expressway environment (asphalt wear tracks, guardrails, roadside trees, hills, buildings, and highway gantry signs)
- Progressive speed boost: collecting coins increases your bike's speed
- Near-miss combo system (`x1` to `x8`) & Nitro Boost
- 5 selectable bike paint colors & persistent `localStorage` high score
- Procedural Web Audio engine, coin, nitro, near-miss, and crash sound effects

## Controls
- `A` / `D` or `Left` / `Right` Arrow: Steer
- `W` / `Up` Arrow: Accelerate
- `S` / `Down` Arrow: Brake
- `Space` / `Shift`: Nitro Boost
- `P` / `Esc`: Pause
- `M`: Mute / Unmute

## How to Run
Double-click `start_game.bat` on Windows, or run:
```bash
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.
