# <img src="logo/logo.svg" width="32" height="32" alt="" align="top"> Bag End

[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)

[![Demo: the title card over the garden path at golden hour; going in through the round door and down the hall to the study; sitting at Bilbo's desk and turning the pages of his papers; back out through the door into the garden, past the sunflowers to the gate, and the Party Tree lit up at night](media/demo.webp)](media/demo.mp4)

A hobbit-hole you can walk through, made for the 25th anniversary of *The Fellowship of the Ring* (19 December 2001). Inside is Bilbo's study: a fire in the grate, a vaulted ceiling a wizard would stoop under, bookshelves, a chest with something blue in it, and a desk under a round window. Sit in his chair and the papers on it open up: the title page of his book with its crossed-out titles, the party plans, drafts of the speech, a walking song, a list of the thirteen dwarves, riddles, a recipe for seed cake, a letter for Frodo, and more. The round green door leads out to the garden: a brick path between hollyhocks and sunflowers down to the gate with its sign, the Hill rising behind with the chimney smoking, the Party Field and its Tree below, and the Water beyond with the Old Mill. There is a bench by the door for a pipe.

Everything you look at has a line about it, and the hole is full of them. The light is the films' Hobbiton by default: low gold over the valley. Midday and night are on the menu; at night the Party Tree lights its lanterns, fireflies come out over the beds, the windows of the Green Dragon across the Water come on, and fireworks go up over the Party Field. The round doors swing open on their hinges. A tune of our own plays now and then, a lilting air over a drone, and the fire, the wind, the birds and the crickets are all made on the spot.

The look follows the films' Bag End of the 2000s: warm wood and round doors, low beams, brass and parchment, green hills under a wide sky. Nothing from the films or the books is used; every room, prop and page is drawn and written from scratch, with only the names borrowed.

## Install

Needs Node 22 and Yarn 4 (`corepack enable` provides it).

```bash
$ yarn install
```

## Use

```bash
$ yarn dev
```

Then open http://localhost:5520. `yarn demo` builds and serves the same thing on port 5521, as Netlify does. `yarn lint` type-checks, `yarn test` runs the Playwright tests at phone and desktop sizes.

## Controls

| action | desktop | mobile |
|---|---|---|
| walk | WASD / arrow keys (Shift hurries) | left joystick |
| look | mouse (click the view to take it, Esc to let go) | drag anywhere |
| use what you look at: sit, open the door | `E` or click | the use button |
| turn the pages at the desk | `←` `→` | tap the edges, or swipe |
| stand up | `Esc` | the menu button |
| blow a smoke ring on the bench | `E` | the puff button |
| mute | `M` | 🔇 button |
| menu | `Tab` | ☰ button |

The menu picks where to start, the light (golden hour, midday, night) and sound, and remembers them in the browser. The page you were reading is remembered too.

## Where things are

Inside, the round front door opens on a long panelled hall with a low beam, a lantern and a map of the Shire, and the hall opens on the study. The study has the fire and two armchairs with tea between them, bookshelves and a chest along the north wall, a pantry through an arch to the west, and the desk under the south window. On the mantel are a clock stopped at eleven, two candles and an envelope.

Outside, the door is set in the face of the Hill with a window either side. The bench is to the right of the door, the beds either side of the path, the vegetable patch beyond the sunflowers, and the gate at the bottom with the letterbox inside it. Over the gate is the lane, with a cart in it; below the lane the Party Field with its tents, tables and Tree; beyond that the Water, the Old Mill and the hills. The Gamgees' hole and another are in the Hill to either side. You can walk up the Hill if you go round the side.

## System

- `src/main.ts`: the page: menu, settings, the two rooms, the door between them, the loop.
- `src/player.ts`: the first-person controls for mouse and keyboard and for touch, and sitting down and standing up.
- `src/interact.ts`: the ray from the middle of the view, which finds the nearest thing with a line about it.
- `src/writings.ts`: Bilbo's papers, as html.
- `src/audio.ts`: fire, wind, birds, crickets, a page turning, the door, the bang of a firework, and the tune, all made with the Web Audio api; nothing is a recording.
- `src/ui/`: the stylesheet, the hud and the reader.
- `src/world/build.ts`: the shared builders: materials, the round door, bench, lantern, candles, the vaulted ceiling.
- `src/world/textures.ts`: wood, plaster, brick, parchment and the maps, painted on canvases at load.
- `src/world/palette.ts`: the three lights of the day.
- `src/world/den/`: the hole: hall, study, pantry, furniture, and the fire.
- `src/world/garden/`: the garden: the terrain formula the page and the shaders share, instanced grass, the sky dome, the house front, path, fence and beds, the Party Field, the lake with its mill and bridge, the dry-stone walls and props, the trees (`trees.ts`, grown by ez-tree once it loads), and the fireflies, butterflies and smoke.
- `scripts/`: the icon renderer, the demo recorder, the screenshot tour used to check the rooms under software rendering, `peek.mjs` for a look in real Chrome at desktop and phone size, and `flicker.mjs`, which nudges the camera a millimetre between two frames and diffs them to catch surfaces fighting for depth.
- `docs/style-rules.md`: the look, as a list of terms every prop is built and judged by, and which of them the hole applies: bevelled boxes, contact shadows, a rim light, haze, a gentle bloom on desktop.

## References

Everything here is written from scratch; nothing from these is copied or bundled.

- **Look:** Bag End and Hobbiton as built for Peter Jackson's films (2001–2003): the round green door, the panelled, vaulted rooms, the garden on the Hill with the Party Field below. Rebuilt from memory and imagination in primitives; no film material is used.
- **Text:** the names of the Shire, its people and their things are J.R.R. Tolkien's. The papers on the desk are our own words in Bilbo's voice.
- **Trees:** [ez-tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck (MIT), which grows the oak over the door, the Party Tree, the pines by the Water and the orchard, with oak bark from [Poly Haven](https://polyhaven.com/a/bark_brown_02) (CC0). It is the one library bundled for its looks, and the one big download: it loads after the page is up.
- **The lake:** three.js's own `Water` (a planar mirror with ripples), with a normal map painted at load.
- **Grass and meadow:** [Touch Grass](../touchgrass/), an earlier project here, for instanced grass with soft normals in a square that follows the camera.
- **The set:** the Hobbiton Movie Set in Matamata, as travellers describe it: the oak built by hand above Bag End, the props outside each hole that say who lives there (cheese, a pumpkin, a chessboard, washing on the line, bee skeps), fences aged with moss, the yellow door at the bottom of Bagshot Row, the mill, the stone bridge and the lake.
- **Sitting at a desk to read:** the memory-den, where a desk in a cosy room is where your notes open.

## License

[MIT](LICENSE)
