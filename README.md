# 3D World: BMX City

A small open-world BMX stunt game in one HTML file, built with [Three.js](https://threejs.org/).
Ride a BMX through an anime-style, Manhattan-inspired grid city, hit ramps and rails in the stunt
plaza, pull spins, flips and tailwhips, and bump into (or brawl with) the cartoon crowd on the sidewalks.

Everything is original: low-poly buildings, characters and bike, with toon shading, ink outlines,
pastel skyscrapers, cherry blossom trees and comic-style hit text.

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
- Toon materials with a 3-step gradient, inverted-hull outlines, edge lines on buildings, a gradient sky shader
- Simple arcade physics: ramp launches, gravity, landings, rail grinds and wall collisions
- Lower pixel ratio, smaller shadow map and a smaller crowd on touch devices to keep phones smooth
