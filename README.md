# Pinball Foundry

An interactive 2D pinball table designer and playable cabinet simulator built with React, TypeScript, Tailwind CSS, and a custom sub-stepped physics engine.

## Pages & Navigation

- **Home (Landing Page)**: Introduces Pinball Foundry with studio cabinet visuals, key physics capabilities, and featured arcade tables ready to launch into Play or Editor mode.
- **Gallery**: Browse all **14 built-in templates** and your locally saved custom tables with live canvas thumbnails, category filters (`Classic`, `Orbit`, `Multiball`, `Target Bank`, `Speedway`, `Precision`, `Sandbox`, `My Saved`), search, high-score badges, one-click **Play** / **Edit**, and blank table creation.
- **Play**: Dedicated distraction-free arcade cabinet page featuring the live playfield canvas, machine switcher, high-contrast scoreboard with timed multiplier readout, active combo & tilt sensor, practice mode toggle, extra ball drop, audio mute, and keyboard/touch controls.
- **Editor**: Full interactive table workbench with component palette, decal library & slicer, trigger logic builder, live canvas editing, and physics/element inspector.

## Features

- **Sub-Stepped 2D Physics Engine**: Runs 14 collision substeps per frame for accurate high-speed ball deflections, anti-tunneling swept flipper kinematics with angular velocity transfer, active slingshot faces, radial pop bumpers, one-way shooter gates, rotational spinners, drop target banks with configurable re-arm delay (default 5s), shape-selectable rollover switches (`Circle`, `Square`, `Triangle`, `Diamond`) with Start Color fill, Finish Color, customizable outline border (`Auto`, `None`, or any color), configurable revert-to-start timeout (default 5s), Start/Finish toggle on detection, and group completion triggers, kickout saucers with adjustable spin speed and direction rotating eject angles, and directional boost pads.
- **Non-Visual Trigger Logic Components**: Create named non-visual **Triggers** in **Logic & Triggers** and call them from any component (`Call Trigger`) or when all rollovers in a shared `Group` light up (`Group Trigger`). Each trigger executes a sequence of actions: **Add Ball** at a chosen playfield coordinate, **Add Extra Balls** to increase balls remaining, **Play Sound**, **Flash Message**, and **Set Score Multiplier** (multiplies all points earned during an active timeout window, e.g. 2x for 10s).
- **Interactive Table Workbench**: Drag-and-drop or click-to-place components, searchable/filterable **Table Components** list to select or remove any placed part (including hidden or overlapping items), grid snapping (`10px`), vertex & rotation handles, **editable shooter lane divider rail & one-way exit gate** (select, move, resize, curve, recolor, flip pass direction, attach triggers, or remove), **editable spline curves on guide rails** (drag cyan bend handles, double-click rails to add/remove points, or tune curves in the Inspector with smooth Catmull-Rom physics), horizontal symmetry mirroring, component opacity (`0%–100%` to blend or hide mechanics behind custom decal art), 5 quick color presets plus a full custom color picker swatch on all components and flash messages, undo/redo history, and live property tuning.
- **Custom Playfield Decals, Grid Slicer & Cutout Masks**: Upload your own images (PNG, JPG, WebP, SVG) into a persistent browser **Decal Library** to stamp multiple copies across tables, use **Slice Grid** (default `5×4`, customizable up to `12×12`) to split a single uploaded sprite sheet or image into `20` reusable decals at once, or pick from **25 built-in starter decals** across 5 themes (`Cosmic`, `Arcade`, `Racing`, `Reactor`, `Royal`). Place decals in layers **Below Parts** or **Above Parts**, **lock decals** (from either the Placed on Table list or Decal Properties) so canvas clicks pass straight through to components, recolor or tint decals with a custom color picker (`Original`, `Tint Artwork`, or `Solid Fill`), scale any decal up to full-table floor size (`520×860`, up to `600×920`), snap with **Fit as Table Floor**, apply component or **Table** cutout masks (`Full`, `Rounded`, `Circle`, `Diamond`, `Triangle`, `Hexagon`, `Star`, `Capsule`, `Table`), or enable **Cutout Window (Invert Mask)** to punch transparent windows out of floor decals.
- **Playfield Zoom & Ball-Following Camera**: Switch zoom presets (`Fit`, `1.2×`, `1.5×`, `2×`) in both Edit and Play modes with crisp HiDPI rendering, drag-pan zoomed editing, and a **Follow Ball** toggle that smoothly scrolls the viewport to track the active ball while keeping flipper, nudge, and plunger controls fixed on screen.
- **Global Physics & Cabinet Customization**: Adjust table slope gravity, flipper power, bumper elasticity, plunger spring strength, ball diameter, and playfield surface themes (`Slate`, `Mahogany`, `Brushed Steel`, `Arcade Emerald`).
- **Gemini & Claude MCP API Endpoint**: Built-in Model Context Protocol (MCP) server at `/api/mcp` (Streamable HTTP) and `/api/mcp/sse` (Legacy SSE) exposing 31 editor tools covering table layouts, physics, components, non-visual triggers, decals, masks, sound library items, undo/redo, presets, and saved tables with live canvas synchronization.
- **Playable Cabinet, Sound Library & Custom Trigger FX**: Built-in Web Audio API mechanical and arcade sound effects plus a persistent **Sound Library** supporting `.wav`, `.mp3`, `.ogg`, and `.m4a` uploads (stored via IndexedDB) that can be previewed and assigned per component (`Trigger Sound`) or inside Trigger actions. Includes 3-ball arcade rules, practice mode with infinite balls and multi-ball test drops, table nudging with tilt sensor, local browser persistence, and JSON import/export.
- **14 Built-in Playable Templates**: *Silver Comet*, *Orbit Reactor*, *Twin Ramp Gauntlet*, *Clean Workbench*, *Carousel Chaos*, *Emerald Vault*, *Hyper Loop Speedway*, *Amber Citadel*, *Twin Vortex*, *Neon Gridlock*, *Gold Rush Express*, *Gravity Well*, *Emerald Break*, and *Thunder Dome*.

## MCP Agent Endpoint

Connect Gemini or Claude agents to `/api/mcp` (or click **MCP Agent Endpoint** in the Editor sidebar for ready-to-copy client configurations). Set an optional `MCP_API_KEY` environment variable to require `Authorization: Bearer <token>` on MCP requests.

## Controls (Play Mode)

- **Left Flippers**: `Z`, `A`, `Left Arrow`, or the **Left Flipper** pad on the left side of the table
- **Right Flippers**: `/`, `D`, `Right Arrow`, or the **Right Flipper** pad on the right side of the table
- **Spring Plunger**: Hold and release `Space`, `Down Arrow`, the **Plunger** button, or drag the plunger in the shooter lane
- **Table Nudge**: `W`, `Up Arrow`, or the **Nudge** button
- **Drop Test Ball**: `Shift + Click` anywhere on the playfield

## Development

```bash
npm install
npm run dev
```
