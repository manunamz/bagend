# Asset review (third pass: the interior)

A third walk through the hole in real Chrome (1280x720) at golden hour and at night, after the owner walked it and said the interior needed large improvement, not polish. The second pass had judged the shell finished; the owner was right that it was not. Against the three set photographs in `tmp/` (the parlour, the entrance hall, the inside of the front door) the gap was structural: our rooms were rectangular boxes in a row with sharp corners and a plaster barrel on top, lit flat, plastered between every rib, and furnished rather than lived in. This pass rebuilt the structure (the shell, the timber, the light) and then filled the rooms, in six passes by six builders working in their own files: the shell (`plan.ts`, `shell.ts`, `surfaces.ts`), the timber (`timber.ts`, `carving.ts`), the light (`den.ts`, `light.ts`, `fire.ts`), the front rooms (`rooms-front.ts`, `furniture3.ts`, `furniture.ts`), the back rooms (`rooms-back.ts`, `furniture2.ts`, `decor2.ts`) and the doors (`doors.ts`). `den.ts` was split first so that each could own its files: the plan of the rooms and walls is in `plan.ts`, the furnishing in the two `rooms-*.ts` files, and `den.ts` keeps the class, the lights, the front door and the windows.

Verdicts as before: **keep**, **improve** (what exactly), **replace**. "This pass" says what changed; "remains" is what is still open, with a priority (1 high, 3 low).

## The shell

| part | the film | this pass | remains |
|---|---|---|---|
| Room shape | Round-cornered tunnels: the walls curve into the vault, the vertical corners are rounded, the ends of a room are rounded too | Each room's vault is now one lofted mesh: rings of the room's rounded plan outline inset as they rise through a tight cove (radius 0.5 to 0.55 m in the rooms, 0.36 in the halls) into a shallow crown, closing the room with rounded ends; the plan corners round from above the cap rail to the ridge (from the springing in the halls and stores). The ribs follow the new section down through the cove into the wall plate; a ridge beam runs the flat of the crown. The shared thick walls keep their extruded shapes with the openings cut, their tops hidden behind the coves. Hall vaults are lower and heavier (springing 1.45, peak 1.95) and boarded between the ribs instead of plastered | 2: the corner fans below the cap rail are square (the panelling runs into the corners); a true floor-to-ridge rounding would need the panelling to curve with it |
| Doorways | Deep round tunnels lined with timber, a thick ring, a step | Every round doorway has a planked reveal through the wall, a thick oak torus on each face, a worn threshold board; the arches a swept oak lining; in the three halls a dark lintel at 1.38 to 1.60 m over every doorway, the beam a tall visitor hits. The front door has a wide carved surround with sixteen bosses, the widest timber in the hole | 3: the lintels are plain; a chamfer and pegs |
| Windows | Set deep in a thick wall with a wide sill | Splayed plaster jambs 0.3 m into the room with tops sloping into the cove, a wide oak sill on brackets; the study window's sill is 0.2 m and its jambs start above the desk's pigeon-hole gallery; the two small windows either side of the front door (the second is new, cut at x -1.7 to match the film's front) have sills and brackets only, under the door surround. The pane and the live view plane are where they were | 3: the jambs are plain plaster; a timber lining would match the doorways |
| Floors | Wide worn boards, flagstones, parquet in relief | New painted floors with relief in `surfaces.ts`: wide boards with dark gaps, staggered ends, pegs and traffic wear (dining room, bedroom); flagstones with irregular outlines and dark joints (kitchen, pantry, the three halls; a cooler variant in the cellars); a basket-weave parquet with bevelled block edges (parlour, study, atrium, smoking room); terracotta tiles kept in the entrance hall, as the inside-door photograph shows | 3 |
| Plaster | A warm limewash, only where the film has it | A warm cream-to-ochre limewash with trowel sweeps on the vaults and walls; the halls are boarded instead; the cellars keep their cooler grit plaster | 3 |
| Shade | Dark corners, shade under the ribs and behind furniture | Ambient occlusion baked into vertex colours at load (`bakeShellShade`, about 2.2 M vertices in a quarter of a second): the cove foot, the plan corners, the floor along the walls and under the furniture, the inside of the door tunnels and window reveals. The shell is 83 k triangles | 3: props on tables beyond the vertex budget are unshaded |

## The timber

| part | the film | this pass | remains |
|---|---|---|---|
| Panelling | Raised-and-fielded panels with mouldings and a moulded cap | Framed panelling to the cap rail (about 1 m): dark-oak ground board, moulded skirting (bead and chamfer), bays of about 0.78 m with stiles and rails, raised fields in pale oak with a 30 mm bevel, pegs at the joints, a moulded cap (cove, fillet, bead); the end stiles follow the round doorways' curves. It cuts round every opening and shut door, projects at most 70 mm, and sits behind the furniture, which now stands 70 mm off the walls | 3 |
| Uprights | Carved posts with vine and leaf | Chamfered oak uprights flanking every doorway and between bays (at least 1.1 m apart, skipped near windows, furniture and the rounded corners), each with a collar at cap height, a moulded cap under the plate, and a vine (a tube) wandering up its face onto the chamfers with bevelled leaves and berry clusters a centimetre or two proud; the uprights at the front door stand beyond its carved surround | 3: the vines are alike post to post; two or three variants |
| The halls | Timber all over | In the east, oak and west halls vertical planking runs from the cap to the plate between the uprights, so the halls read as timber tunnels under their boarded vaults; the entrance keeps plaster above the dado but gets heavy posts and a head beam at 1.53 to 1.63 m between them, as the entrance photograph has | 3 |
| Budget | | Everything in the shell group merges by material into five draws; about 150 k triangles | 3: the vine and leaf bucket (40 k) is the first thing to thin if the budget tightens |

## The light

| part | the film | this pass | remains |
|---|---|---|---|
| Tone | Pools of warm light with real falloff, deep soft shade between | Hemisphere down from 0.22 to 0.07 (0.13 at midday, 0.03 at night), the rim and the unshadowed daylight nearly off; every point light the rooms hang is retuned after the rooms are built (`tuneLights` in `light.ts`): fills scaled and capped at 4.5 to 7 m, candle and sconce lights raised and capped at about 3 m, all decay 2, so each is a pool that runs out before the next. The halls are lit by their sconces alone | 3 |
| Sun | Visible shafts through the round windows | Each front window has a sun spot aimed through the glass into the room (the study's, over the desk, with shadows; the others narrow enough to pass whole) and a visible shaft: a cylinder from the glass with an additive noise shader, gold (never grey), brightest within a metre of the glass and a faint glow beyond, gone at night; the dust motes run down the study window's shaft | 3 |
| Fire and candles | Firelight that moves on the nearby wood; the fire the warmest thing | Each fire's point light is replaced by one spotlight from the grate ('#ff8c30', the most orange light in the house) with shadows for the parlour and smoking room fires (1024 maps, refreshed only within 9 m of the player), its position wandering a few centimetres so the chair shadows move; solid meshes within 3 m of a fire cast | 3 |
| Count | | About 22 point lights and 7 spotlights (3 with shadows: the study sun, the parlour fire, the smoking room fire; only the parlour and study windows carry a sun spotlight, the other three windows have their shafts alone) in the whole hole, culled by rule per room (two in the parlour and the halls, one elsewhere; a removed light's flame stays, since flames are emissive); it was 41 and 5 at the worst of the pass, and the frame rate had fallen under 30 | 2: more lights in a room than its rule keeps are silently culled; a builder who wants a lit corner must make it the room's strongest candle |
| Lite mode | | `new Den(hooks, true)` for phones and software renderers (main.ts decides): no baked shade, vault lofts, linings and tori at a quarter of the segments, no shadow maps, no sun spotlights (the shafts stay), one point light per room, no dust. Under the test browser's software renderer the constructor takes about 1.0 s lite and 1.25 s full (2.4 s full on the GPU path with its canvases); the first rendered frame then spends about 13 s compiling shaders either way, so the lite flag's value in the test suite is in the shadow passes and lights it removes | 3 |

## The doors

| part | the film | this pass | remains |
|---|---|---|---|
| Front door, inside | Natural oak planks, two great scroll hinges from the hinge side, a lock box, the brass knob | The inside face is rebuilt in `doors.ts`: oak planks with grooved joints, two wrought straps (iron tubes along spiral curves) sweeping from the hinge edge into a great curl with two branches each, rivets along the straps, a lock box with a keyhole on the opening edge, the knob on a backplate. The door now hangs on the east side (the left hand as you face it from inside, where the photograph has the hinges) and opens inward, its open leaf standing along the east wall; the boots, stick and umbrella moved to the west side out of its swing | 3 |
| Inner doors | Doors standing open | Two open leaves on their own pivots, planked and strapped on both faces with a knob, with post colliders along them: Bilbo's bedroom door off the west hall (hinged at the west edge of its doorway and swung open against the bedroom's inner wall, clear of the bed, the nightstand, the chest and the uprights) and the smoking room door off the oak hall (swung in beside the sideboard) | 3 |

## The plan

The doors now follow Weta's plan (`tmp/bag-end.jpeg`), and every room on it is a real room. The front run is the entrance hall, the parlour and the kitchen, and stops there: the arch from the kitchen to the dining room and the doorways from the dining room to the study and from the study to the bedroom are solid, panelled walls. The dining room is entered from the atrium through a round doorway at x -15.8 in its inner wall; the study (the far-west front room, as the map names it) and the bedroom open off the west hall, which now runs to x -31 with the back door at its end; the bedroom's doorway is at x -27.7 with an open door leaf standing against the wall west of it, and its wardrobe door is on its west wall. The four rooms that were only shut doors are built and furnished (`rooms-extra.ts`): the spare room off the oak hall's east side (x 0.9..4.9, z -10..-6: a made-up bed, a washstand, a chest, a candle), the guest room off the west hall (x -25.6..-21.6, z -10.6..-7: a bed, a side table, a chair, a peg rail with a cloak), the back room beside it (x -21.2..-17.4, z -10..-7: crates, a lantern, things under dust sheets, a chair on its side, a ladder, cobwebs) and the storage beside the pantry (x -19..-15, z -13..-10, through the pantry's west wall: casks, crates, sacks, a bin of bottles, pictures turned to the wall, a bracket lantern). The back door stays shut with its line. `scripts/walk.mjs` knows every room and doorway.

## The rooms, scene by scene

| room | the film's scene | this pass | remains |
|---|---|---|---|
| Entrance hall | The round door with its scroll hinges, a small window each side with a candle on one sill and a basket of apples under the other, tiles and a rug | A fringed kilim across the hall before the door and the runner beyond; a candlestick on the east sill, a shelf with the apple basket under the west window and a geranium on its sill; dwarf boots, a stick and an umbrella by the door, west of its inward swing; the hall table along the east wall under the barometer with the chair beside it, its back to the wall; a stool with a lit lantern under the map; a coat over the hall chair; letters on the table; pictures and plates in the bays, all hung below the head beam; the coat pegs on the west wall | 3 |
| Parlour | The fire, the heart-back chair, rugs on rugs, books everywhere; the table under the window carries papers, not a writer | The fireplace shifted 0.2 m west so the way past it to the east hall stays 0.9 m; the chairs out either side of the hearth with cushions and a throw; the two armchairs drawn up to the fire and turned in to each other with the tea table between them at their elbows, its edge clear of the hearth stone and the fender; a 3 x 2 rug with fringe, a small kilim across it at an angle, a half-round braided hearth rug; a log basket, bellows and fire irons; a pipe rack on the mantel; an oil lamp on the bookcase; a fern on a stand by the window; book heaps by the chair and under the window table; a map pinned in one bay, pictures in the others; a bottle and glass by the wizard's chair. The writing desk has gone to the study, where the map puts it: under the parlour window stands a side table with the post, a few pages, books and a candle, and no chair. The walk from the east hall door to the kitchen door passes on the window side of the sitting group, 0.95 m wide (it was 0.3 m) | 3: a footstool before Bilbo's chair would eat the walk; left out |
| Kitchen | The range, the work table, pots and herbs; a flagstone floor | A second dresser with cheese under a cloth, bottles, garlic and a vegetable basket; the table shrunk and moved toward the window with a chair; the herb beam over the table only; the sink moved east clear of the window sill, with a dishcloth and a plate rack; a stool, a flour sack, a bucket and a broom; a rag runner along the walk, which now runs the length of the room along the range | 3 |
| Dining room | Thirteen at supper; the morning after | Entered now from the atrium through its north-east corner: a 2.4 m refectory table in the middle with a bench each side (the window one pushed back crooked, the inner one with three cushions), no end chairs, the candelabra and fruit bowl; the dresser on the west wall facing the room, the sideboard in the south-west corner with the cakes and a jug; a fringed kilim under the group; pictures, plates and a sconce off the doorway; wide boards underfoot. Walks of 0.94 to 1.37 m round the table (there was no 0.9 m walk at all) | 3 |
| Study | The far-west front room on the map: the desk under the round window where Bilbo writes, his fire, the map table, the books, the chest with the sword | The writing desk, Bilbo's chair, the red book and the desk seat are here under the window at x -22.5 (desk (-22.5, -1.15), chair (-22.5, -1.85), seat eye (-22.5, 0.95, -1.8)); this is the window with the shadowed sun and the dust motes. A fireplace on the inner wall at x -23.4 with its own fire, a mantel with a candle, a lantern and books, and a hearth rug; the doorway from the west hall moved to x -21.0 so the fire fits beside it. Bookcases on the east and west walls clear of the door and the fire, the chest with the sword and the ring-shirt by the door with the framed Shire map over them, the map table along the west wall under the tapestry, the reading chair in the south-east corner with its footstool and lantern, the jar of maps by the west shelves, a kilim down the middle. The walk from the door runs 1.07 m between the log basket and the chest, then 1.84 m between the hearth and the desk chair | 3 |
| Bilbo's bedroom | The morning after | Entered from the west hall through a door standing open against the wall; the bed in the east corner with its head to the inner wall, the nightstand at its side, the open linen chest at its foot with the floor lantern by it, a dressing gown on the bed's foot, a book open on the quilt, slippers, a chair with clothes on it by the window, the washstand under the mirror, the wardrobe door on the west wall with a braided rug before it, a fringed kilim by the bed, a rag runner along the window, a picture in every bay; wide boards underfoot | 3 |
| East hall | The hall a wizard stoops through | A fringed runner, the sconces moved and their lights set before the flames, coat pegs with a cloak, hat and stick and boots under them by the parlour door, a bench with a cushion and an open book, a side table with the lit cellar lantern and letters, the Shire map over it, pictures in every bay, Bungo's portrait; the staff kept; a boarded vault and a lintel over each doorway | 3 |
| Atrium | Thirteen hoods on the pegs | A fringed kilim under the table and a lit candle on it; six hoods on a close row of pegs west of the pantry door, rebuilt as limp wool cowls hung by the point (blue, yellow, green, red, grey, brown, different lengths) with one crumpled on the floor beneath, three more of the second shades by the kitchen arch, packs and boots under the pegs; a tall fern, a chest, a second bench with cushions under the clock, pictures in every bay | 3 |
| Pantry | As the dwarves left it | Every shelf fuller (jars, bottles, crocks, a pie, an egg bowl, cheese), a keg and big crocks on the floor, onions and garlic from the vault, a flour sack against the storage door, a ladder on the east shelves, a tipped basket with apples rolled out, hooks by the door with a lit lantern; flagstones | 3 |
| Wine and cold cellars | The ale, the cold store | A bracket lantern inside each door, a stool by the tap, a rat-hole under the stone shelf, cobwebs in the back corners, the cold cellar's shelves fuller, sausages on a fourth hook, a crate with a jug and mug, a bottle bin, the bottle rack rebuilt as three draws; cooler flagstones | 3: the cellars are tiny rooms shelved both sides, so little of their floor is reachable at radius 0.45 (10 and 3 per cent), by design |
| Oak hall | The panelled hall to the smoking room | A fringed runner, a lit candle on the end table, a chest with a blanket and boots beside it, a bench with a cushion and books opposite the smoking room door, a lantern from the vault, pictures in every bay, Belladonna's portrait, the Mountain map; full-height planking; the door to the smoking room standing open | 3 |
| Smoking room | The morning after | A fringed rug under the chairs with a half-round hearth rug over it, pillows in both chairs, the wizard's hat on the back of Bilbo's chair, books and papers on the floor by it, a log basket east of the fire and fire irons west, a pipe-weed jar and a second pipe on the mantel, a lit lantern on the sideboard, the Mountain map and pictures and plates in the bays; the fire with moving chair shadows; the open door from the oak hall | 3 |
| West hall | To the back door | A fringed runner, pictures in every bay with plates and a Took aunt's portrait, a cloak on a peg and boots by the back door, ivy on a stand, the chest kept; the sconces spaced so their two pools reach the whole hall | 3: the lantern at the back-door end is faint |
| Spare room (new) | A room made up for guests who were not expected | Bed with its head to the inner wall, a stool with a candle by it, a washstand, a chest with a folded blanket, a braided rug, two pictures and a plate | 3 |
| Guest room (new) | Kept for a wizard who never sleeps in it | Bed along the west wall, a side table with a candle, jug and book, a chair with a heart, a peg rail with a grey cloak and a pack beneath, a kilim, two pictures | 3 |
| Back room (new) | Where the mathoms go | Crates stacked with a lit lantern and plates, an armchair and a tall clock under dust sheets, a chair on its side with a leg off, a ladder, an umbrella and boots by the door, a rolled rug, a basket of odds, cobwebs | 3 |
| Storage (new) | What Bilbo meant to throw away | A bracket lantern inside the door, three casks on end, crates with plates and books, a bucket, a bin of empty bottles, a ladder, sacks, three pictures turned face to the wall, cobwebs; no panelling, as the pantry has none | 3 |

## Outside, unchanged this pass

The garden was not part of this pass (another builder was in the garden's plants and flower textures at the same time); its tables stand as the second pass left them.

### Outside foliage

| asset | verdict | what to do | this pass | priority |
|---|---|---|---|---|
| Grass | keep | Thick to the ground now: three camera-following layers (225 blades per m² near, thinning only beyond 7 m), and the ground under it tinted to the blades' root tone so what shows reads as shade. Verified on the lawn, the terrace and the Party Field at golden, day and night; still at the vsync cap with the door view active. | rebuilt | 3 |
| Oak over the door, Party Tree, orchard | keep | | | 3 |
| Hedge, ivy, hydrangeas, hollyhocks, foxgloves, lavender, sunflowers | keep | | | 3 |
| Vegetable patch | keep | | | 3 |
| Lawn flowers, fireflies | keep | | | 3 |

### Garden hardscape and props

| asset | verdict | what to do | this pass | priority |
|---|---|---|---|---|
| Stone path | keep | Flagstone steps sunk in grass. | | 3 |
| Dry-stone walls | keep | Was stacked loaves: every stone was turned 90 degrees by a yaw bug. Now flat coursed stones of varied length and tone, tight dark joints, rubble hearting so no joint shows sky, moss on the top course, upright coping. | rebuilt | 3 |
| Lane | keep | Packed earth again (the ground tint had briefly turned the bare strip root-tone green); the lane mesh now follows the ground in 0.5 m steps instead of letting the terrain poke through it. | fixed | 3 |
| Row shoulders | keep | Two clipped bushes per hole end, built with the hedge's leaf cards, hiding the bay block's end faces (which were showing as pale panels). | rebuilt | 3 |
| Fence, gate, sign, letterbox, bench, barrel, skep, washing line, barrow, cart | keep | | | 3 |
| Party tents, tables, bunting | keep | | | 3 |
| Flour sacks | keep | | | 3 |

### Far landscape and buildings

| asset | verdict | what to do | this pass | priority |
|---|---|---|---|---|
| The lake | keep | Reflects the inn and the reeds from the shore. | | 3 |
| The Old Mill | keep | The roof was a single-sided gable seen from below (a floating triangle); now two thick slabs with eaves, a ridge beam and boarded gables; a bigger wheel with paddles. | rebuilt | 3 |
| The Green Dragon | keep | Timber-framed two storeys, lit windows, sign. The roof is a plain olive hip. | | 3 |
| Stone bridge, far hills, sky | keep | | | 3 |

### UI (the owner's files; not touched)

| asset | verdict | what to do | priority |
|---|---|---|---|
| Menu card, reader, captions, icons | keep | | 3 |
| HUD subtitle | improve | Still "Bag End / Bag End" inside; use the room name. | 3 |
| Control hint and touch controls on phones | improve | As in the first review. | 2 |


## What remains, in order

1. The panelling runs square into the corners below the cap rail while the plaster rounds above it; a curved corner bay would finish the tunnel reading.
2. The halls' lintels and the window jambs are plain; chamfers, pegs and a timber lining for the windows would bring them up to the doorways.
3. The light cull keeps one point light per room (two in the parlour and the halls): a new lit corner has to be the room's strongest candle, or it is culled; the west hall is dim between its two sconces, so the new doorways off it read dark at night.
4. The study's fireplace is the parlour's builder mirrored with a negative scale; a side parameter on `fireplace()` would be cleaner.
5. Two or three vine variants for the carved uprights.
6. The welcome line in main.ts (owner's file) still says the library is on the right.
7. Every frame is a painted canvas, portrait, map or tapestry edge to edge, and every hanging in the back rooms and the halls was set flat on its wall above the cap rail; the front rooms' hangings were set flat but not every one was checked against the carved uprights, which stand where the panelling puts them and can cross a picture hung later: an audit of the front rooms' walls at an oblique angle remains.
8. The frame rate: with the four new rooms, the study fire and the sun shafts the parlour measures 45 to 50 fps on this machine (it was at the 60 cap before the plan grew); the levers are the light count (tuneLights keeps one pool per room, two in the parlour and the halls), the smoking fire's shadow map, and the live garden through the windows (3.5 M of the 4.3 M triangles in the parlour view).
9. The HUD subtitle and the phone control hint (owner's UI), as in the earlier reviews.
