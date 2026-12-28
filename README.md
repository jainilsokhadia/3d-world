# 3D World: BMX City

A small open-world BMX stunt game in one HTML file, built with [Three.js](https://threejs.org/).
Ride a BMX through a rainy, neon-lit, anime-style cyberpunk city laid out like a Manhattan grid, hit ramps
and rails in the stunt plaza, pull spins, flips and tailwhips, and bump into (or brawl with) the crowd on the sidewalks.

Everything is original: low-poly buildings, characters and bike, with toon shading, ink outlines, glowing
windows and neon signs, bloom glow, rain, a light trail behind the bike and comic-style hit text.

## Play

- Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari). It loads Three.js from a CDN,
  so it needs an internet connection.
- Or serve the folder locally, for example `npx serve .` or `python3 -m http.server`, and open the address it prints.
- If GitHub Pages is turned on for this repo, play it at `https://<your-user>.github.io/3d-world/`.

It works on phones and tablets too: touch controls appear automatically.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Pedal / brake | W / S or ↑ / ↓ | Stick up / down |
| Steer | A / D or ← / → | Stick left / right |
| Boost | Shift (hold) | Boost (hold) |
| Jump, or hop off a rail | Space | Jump |
| Manual (wheelie) | E (hold) | Manual (hold) |
| Spin in the air | A / D | Stick left / right |
| Flip in the air | W / S | Stick up / down |
| Tailwhip | Q | Whip |
| Punch / kick | F / G | Punch / Kick |
| Look around / zoom | Drag / mouse wheel | Drag the screen |
| Respawn | R | ⟲ |
| Show or hide help | H | ? |

Tips: let go of the direction you were holding when you take off, then press it in the air to start a trick.
Land a trick straight to score it; land mid-rotation and you bail. Land on a rail to grind it.
String several tricks in one jump for a multiplier.

## What's in the city

- A 7 × 7 grid of blocks with avenues, lane markings and zebra crossings
- A stunt plaza in the middle: kickers, a funbox, a ledge, a manual pad and two rails
- Street kickers, a big launcher on the south street and street rails
- A crowd of pedestrians who walk their blocks, get knocked over, get back up, then run away or come after you

## Tech

- Three.js r160 (ES module via import map), no build step
- Toon materials with a 3-step gradient, inverted-hull outlines, neon edge lines, emissive windows and bloom
- The static city is merged into a handful of meshes and the crowd is fully instanced, so a frame takes
  about a hundred draw calls
- Physics runs in fixed 1/120 s steps, so it stays smooth on 60, 90, 120 and 144 Hz screens
- Quality adapts on its own: if the frame rate stays under 50, it lowers the render resolution, then turns off bloom
- The FPS counter sits under the speed in the top-left corner
- If the game can't start (for example WebGL is off), a message at the bottom says why
