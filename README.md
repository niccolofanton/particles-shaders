# GPGPU flow-field particles

![GPGPU flow-field particles](docs/preview.gif)

A GPU particle system that morphs between shapes — a Caravaggio, a Van Gogh, a DNA helix, text —
driven by a 4D simplex flow field, with a bloom and depth-of-field pass and a persistence trail.

**Live: [flowfield.niccolofanton.dev](https://flowfield.niccolofanton.dev)**

The GPGPU core (ping-pong position/velocity textures driven by a 4D simplex flow field) is built
on the approach taught in Bruno Simon's [Three.js Journey](https://threejs-journey.com) lesson
*GPGPU Flow Field Particles Shader*; the presets, morphing, trail and post-processing passes are
additions.

```bash
pnpm install
pnpm run serve     # vite
pnpm run build
pnpm run deploy    # wrangler pages deploy → particles-shaders
```

## Presets

Eight in `src/config/presets.js`: *Dust, Caravaggio, Van Gogh, Abyss, Pulse, Helix, Nova,
Morph*. As with the shader projects here, a preset is the full parameter set and edits persist
to local storage.

## How it works

The simulation never touches the CPU after startup. `simulation/compute.js` uses three.js's
`GPUComputationRenderer` with a square texture sized `ceil(sqrt(particleCount))`:

- **positions texture** — RGB is the particle's position, **A is a per-particle random seed**,
  which is what lets one shader give every particle its own phase without a second buffer
- **velocity texture** — advected by 4D simplex noise (`shaders/gpgpu/velocity.glsl`), the
  fourth dimension being time, so the field evolves instead of scrolling

Shapes come from `simulation/geometry.js`, which can build a point cloud three ways —
`MeshSurfaceSampler` over a mesh, `parsePLY` for a scanned cloud (`vangogh.ply`), and
`parseImage` for a photograph (`caravaggio.jpg`, sampled by luminance). Morphing is a second
sampled target uploaded as `baseMorphTexture` and interpolated in the compute shader, so the
count stays fixed and only the destination changes.

`rendering/trail.js` is a two-target ping-pong feedback pass — each frame is blended over a
decayed copy of the last, which is where the streaking comes from. `core/input.js` exposes
mouse position in world space plus a smoothed velocity and a `suckAmount`, so pointer gestures
pull the cloud around.

`core/viewport.js` detects mobile and lowers the particle count accordingly.

## Assets

In `static/`: `caravaggio.jpg`, `vangogh.ply` (16 MB), `model.glb` and the Draco decoder.

`sharp-output/1.ply` is **63 MB and unused** — a raw scan export sitting at the repo root, not
referenced by any code. The identical file (same md5) is also in
[`ascii-noise-shader`](https://github.com/niccolofanton/ascii-noise-shader). It is the largest
file in both repositories and worth deleting from both.

## Credits

- **GPGPU flow-field technique** — after the *GPGPU Flow Field Particles Shader* lesson of
  [Three.js Journey](https://threejs-journey.com) by [Bruno Simon](https://bruno-simon.com).
  Uniform and file naming follows that lesson.
- **4D simplex noise** (`src/shaders/includes/simplexNoise4d.glsl`) — Ian McEwan, Ashima Arts,
  and Stefan Gustavson, from [ashima/webgl-noise](https://github.com/ashima/webgl-noise), MIT licence.
  Rank sorting contributed by Bill Licea-Kane, AMD.
- **Draco decoder/encoder** (`static/draco/`) — [google/draco](https://github.com/google/draco),
  Apache Licence 2.0.
- **three.js** and the `helvetiker_bold` typeface loaded from `threejs.org/examples`, MIT licence.
