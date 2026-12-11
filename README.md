# <img src="logo/logo.svg" width="32" height="32" alt="" align="top"> Bag End

[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)

[![Demo: the title card over the garden path at golden hour; going in through the round door and down the hall to the study; sitting at Bilbo's desk and turning the pages of his papers; the round door swinging open on the garden itself, then out into it, a pipe on the bench, and the Party Tree lit up at night](media/demo.webp)](media/demo.mp4)

A hobbit-hole you can walk through, made for the 25th anniversary of *The Fellowship of the Ring*, which had its premiere in London on 10 December 2001. Inside is Bag End as the book lays it out and the films dressed it: an entrance hall under an iron chandelier, the parlour with its hooded fire and the writing desk under a round window, the dining room, the kitchen, the library, and a passage into the Hill with the bedrooms, the larder and the bath off it. Sit in his chair and the papers on it open up: the title page of his book with its crossed-out titles, the party plans, drafts of the speech, a walking song, a list of the thirteen dwarves, riddles, a recipe for seed cake, a letter for Frodo, and more. The round green door leads out to the garden: flagstone steps between hollyhocks and sunflowers down to the gate with its sign, the Hill rising behind with the chimney smoking, the Party Field and its Tree below, and the Water beyond with the Old Mill. There is a bench by the path inside the gate for a pipe, and every third puff sends a little ship of smoke sailing out through the ring. After dark the Party Tree is hung with lanterns, rockets go up from the field, and now and then the dragon comes over the Water: a chain of red fire with a gold head and beating wings that sweeps the tents, swings past the gate and bursts over the Tree, with a roar.

Everything you look at has a line about it, and the hole is full of them. The light is the films' Hobbiton by default: low gold over the valley. Midday and night are on the menu; at night the Party Tree lights its lanterns, fireflies come out over the beds, the windows of the Green Dragon across the Water come on, and fireworks go up over the Party Field. The round doors swing open on their hinges. Now and then a wooden flute plays The Ash Grove, the old Welsh air, over a drone with a harp under it; the films' score is under copyright, so the Shire gets a tune that is everyone's. The fire, the wind, the birds and the crickets are all made on the spot.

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
| walk | WASD / arrow keys (Shift hurries) | a thumb on the left third of the screen sets the stick down there; push it to the rim to hurry |
| look | mouse (click the view to take it, Esc to let go) | the right stick: a thumb on the right of the screen sets it down there |
| use what you look at: sit, open the door | `E` or click | a quick tap on the right, or the use button |
| turn the pages at the desk | `←` `→` | tap the edges, or swipe |
| stand up | `Esc` | the stand button |
| blow a smoke ring on the bench | `E` | tap, or the puff button |
| mute | `M` | 🔇 button |
| menu | `Tab` | ☰ button |

The menu picks where to start, the light (golden hour, midday, night) and sound, and remembers them in the browser. The page you were reading is remembered too.

## Where things are

The rooms are where Weta's plan of Bag End puts them, every room on the plan is built, and the doors between them go where the plan's go; only the back door stays shut, with a line about what is behind it. The front door is at the east end of the front, opening on a tiled entrance hall under an iron chandelier, with the hall table, the coat pegs, the umbrella stand and the map of the Shire. The best rooms run west from the hall along the garden, each with a round window: the parlour first, with the brick fireplace under its hood, two armchairs and the tea table on the patterned rug, the bookshelves and a side table of papers under the window; then the kitchen with its range, where the run of rooms ends. The dining room with the long table and the dresser of plates opens off the atrium. Bilbo's study, where the plan puts it at the far west, with the writing desk piled with papers under its round window where you sit to read, its own fire, the map table, the books and the chest with the sword, and his bedroom beyond it behind its own round door, open off the west hall behind them. From the entrance the oak hall runs north to the smoking room, the room The Hobbit added, with its own fire, two armchairs and the contract on the table, and to the spare room. Behind the parlour the east hall leads to the atrium, the hub of the hole where the dwarves hung their hoods, with the long-case clock and the way through to the pantry; through the back of the pantry are the wine cellar, with the casks and the Old Winyards, and the cold cellar with the cheese and the hams. From the atrium the west hall runs on past the study and the bedroom, which open on it, to the guest room, the back room of mathoms, and the back door; the storage is beside the pantry.

The round door opens on the real other side. The hole and the garden share one frame, with the door at the origin of both, so while it swings the other world is drawn from your own camera into a texture that the doorway shows: from the hall you see the path, the beds and the Party Tree, and from the path you see the hall, with the right parallax as you move. Then the fade, and you are through. On desktop the windows are live the same way: one drawing of the garden from your own camera serves every pane at once, so the view from the desk is the garden as it is, in whatever light you chose, with a pot of flowers on the sill outside. Phones keep a painted view behind the glass.

Outside, the ochre front of the hole runs the length of the front rooms along the face of the Hill, each round window where its room is, with a small round window either side of the door, brick arches, a timber porch and lantern over the door and the oak above. The door opens on a level landing of flagstones with pots and beds either side; from there the ground falls away, and a flight of stone steps bows east over the lawn down to the gate in the wattle fence, so you climb from the lane bending left and reach the door from its right, as the set has it. The bench is on the grass beside the path just inside the gate, where the set has it, the beds either side of the steps, the vegetable patch beyond the sunflowers, the well in the lawn, and the letterbox inside the gate. Over the gate is the lane with its dry-stone walls and a cart; below the lane the Party Field with its tents, tables and Tree; beyond that the lake, the Old Mill at its outlet, the stone bridge and the Green Dragon on the far shore. The neighbours' doors are along the Row to either side. You can walk up the Hill if you go round the side.

## System

- `src/main.ts`: the page: menu, settings, the two rooms, the door between them, the loop.
- `src/player.ts`: the first-person controls for mouse and keyboard and for touch, and sitting down and standing up.
- `src/interact.ts`: the ray from the middle of the view, which finds the nearest thing with a line about it.
- `src/writings.ts`: Bilbo's papers, as html.
- `src/audio.ts`: fire, wind, birds, crickets, a page turning, the door, the bang of a firework, the dragon's roar, and the air (The Ash Grove, set for flute, drone and harp), all made with the Web Audio api; nothing is a recording.
- `src/ui/`: the stylesheet, the hud and the reader.
- `src/world/build.ts`: the shared builders: materials, the round door, bench, lantern, candles, the vaulted ceiling.
- `src/world/textures.ts`: wood, plaster, brick, stone, leaves and petals, parchment and the maps, painted on canvases at load; `materials.ts` pairs each with a normal map made from its own light and dark.
- `src/world/palette.ts`: the three lights of the day.
- `src/world/den/`: the hole: the rooms and the thick walls with their round doorways cut (`den.ts`), the furniture built from parts, turned on a lathe where the real thing would be (`furniture.ts`, `furniture2.ts`), the pictures, plates, sconces, curtains and hoods on the walls (`decor.ts`), and the fire.
- `src/world/garden/`: the garden: the terrain formula the page and the shaders share, instanced grass, the sky dome, the house front, path, fence and beds, the Party Field, the lake with its mill and bridge, the flagstones and dry-stone walls (`stones.ts`), the props, the plants built from leaves and petals (`plants.ts`), the trees (`trees.ts`, grown by ez-tree once it loads), and the fireflies, butterflies and smoke.
- `scripts/`: the icon renderer, the demo recorder, the screenshot tour used to check the rooms under software rendering, `peek.mjs` for a look in real Chrome at desktop and phone size, and `flicker.mjs`, which nudges the camera a millimetre between two frames and diffs them to catch surfaces fighting for depth.
- `docs/asset-review.md`: a design review of every asset against the set photographs, with a verdict on each and the ten things most worth doing, which the last pass worked from.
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
