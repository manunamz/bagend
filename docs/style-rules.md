# Style rules

The look of every asset in Bag End, as a list of terms to build and judge by. Pick six to ten for each new prop; the whole list is the register.

- **stylized low poly, smooth-shaded**: few triangles but soft, rounded shading instead of visible facets
- **soft bevelled edges**: rounded corners that catch light and feel more physical
- **chunky, toy-like proportions**: slightly oversized, friendly shapes
- **silhouette-first**: a clear, readable outline before any detail
- **miniature / diorama feel**: the world reads like a handmade model
- **clay / plasticine / vinyl toy look**: soft, slightly pliable surfaces
- **imperfect, slightly wonky shapes**: hand-made charm, nothing perfectly straight
- **hand-painted textures**: detail painted into the texture instead of modeled
- **watercolor-like gradients**: soft color transitions across surfaces
- **subtle surface texture (wood grain, fabric fuzz, felt)**: enough detail to feel real without clutter
- **stylized PBR materials**: realistic roughness and light response on simple shapes
- **painterly look**: everything looks a little brushed rather than rendered
- **soft cel-shading (two or three tone bands)**: gentle stepped shading, no hard cartoon outlines
- **warm earthy palette with pastel accents**: cosy but not candy-colored
- **golden hour or soft overcast lighting**: warm, low-contrast light
- **rim light**: a thin edge glow that separates objects from the background
- **soft ambient occlusion and contact shadows**: grounds objects so they don't float
- **atmospheric haze / perspective**: distant objects fade to blue-grey for depth
- **gentle bloom**: a slight glow on bright areas
- **shallow depth of field / tilt-shift**: a blurred background that adds to the miniature feel
- **lived-in clutter with intent**: plants, mugs, stacked books, placed with purpose
- **no faceted or flat shading, no harsh contrast, no photo textures**: the things to avoid
- **triangle budget (e.g. under 2k per prop)**: keeps the poly count low and consistent

## How the hole applies them

- **Bevels:** every box in the scene is a `RoundedBoxGeometry` (`boxMesh` in `src/world/build.ts`), with a radius of about a tenth of its smallest side. Nothing has a knife edge.
- **Chunky:** structural members (beams, legs, frames) are drawn about a fifth thicker than they would be in life.
- **Painted textures:** wood, plaster, brick, parchment and the maps are painted on canvases at load (`src/world/textures.ts`); no photos.
- **Stylized PBR:** `MeshStandardMaterial` only, roughness 0.75 to 1.0, metalness at most 0.35 and only on brass and iron.
- **Palette:** warm wood, cream plaster and brick inside; greens, straw and sky outside; pastel hollyhocks, tents and bunting.
- **Light:** golden hour by default, with a cool rim light from the opposite side of the sun so things stand off the grass, and a cool fill through the hall indoors.
- **Contact shadows:** a soft dark disc sits under every piece of furniture and every standing prop (`contactShadow` in `build.ts`), on top of the real shadow map.
- **Haze:** fog in the garden fades to the horizon colour; the far hills go pale.
- **Bloom:** a gentle bloom pass over the whole frame on desktop (the fire, candles, lanterns and the sun catch it). Off on phones, where the frame rate matters more.
- **Budget:** props stay under about two thousand triangles. The grass, the ground and the ez-tree oaks are the big meshes; the trees are the one place real textures (bark, leaf cards) are used, because painted blobs never read as trees at eye height.

## Not applied, and why

- **Depth of field / tilt-shift:** the hole is walked at eye height, so a blurred background reads as bad eyesight rather than a miniature. It would suit a top-down diorama view, if one is added.
- **Cel-shading:** the register here is soft PBR; tone bands would fight the painted textures and the sun through the window.
- **Wonky shapes:** books and papers are set down a little crooked; architecture stays straight so the rooms read.
