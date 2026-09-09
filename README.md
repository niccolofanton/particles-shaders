# GPGPU flow-field particles

![GPGPU flow-field particles](docs/preview.gif)

A GPU particle system that morphs between shapes — a Caravaggio, a Van Gogh, a DNA helix, text —
driven by a 4D simplex flow field, with a bloom and depth-of-field pass and a persistence trail.

**Live: [flowfield.niccolofanton.dev](https://flowfield.niccolofanton.dev)**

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
