# Nocturne — Faces

Free 3D face studio in the browser.

- Looks: Female, Male, Cyborg, Vampire
- Hair style & colour, facial hair, eye colour
- Shape sliders, text prompt, generate / reset
- Save faces on this device
- Photoreal via FreeLLMAPI (local router)

## Run

```bash
git clone https://github.com/davealone69-gif/Nocturne.git
cd Nocturne
cp .env.example .env
# edit .env — set FREELLMAPI_KEY (server-side only)
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### Termux

```bash
cd ~
git clone https://github.com/davealone69-gif/Nocturne.git
cd Nocturne
cp .env.example .env
# put your real FreeLLMAPI unified key in FREELLMAPI_KEY
npm install
npm run dev
```

Run commands **inside** the `Nocturne` folder (not `~`), or npm looks for the wrong `package.json`.

## Photoreal (FreeLLMAPI)

Per [FreeLLMAPI REST docs](https://github.com/tashfeenahmed/freellmapi/blob/main/docs/en/api/01-rest-api.md):

- `POST /v1/images/generations` with `Authorization: Bearer <unified-key>`
- Enable image models on **Models → Image** (e.g. Cloudflare FLUX)

1. Run FreeLLMAPI on `http://127.0.0.1:3001`.
2. Enable an image model and create a unified key.
3. Put the key in `.env` as **`FREELLMAPI_KEY`** (no `VITE_` prefix).
4. `npm run dev` — proxy `/freellm` injects auth server-side.

Default model: `@cf/black-forest-labs/flux-1-schnell`.

## Scripts

```bash
npm test        # portrait unit tests (mocked API)
npm run build
npm run dev
```

## Security

API keys use `FREELLMAPI_KEY` (server/proxy only). Do **not** use `VITE_FREELLMAPI_KEY`.

## License

Free to use. No account required.


## Rigged avatar head import

Nocturne can load a local, self-contained binary glTF (.glb) avatar head from the External avatar head panel.

The importer uses Three.js GLTFLoader and keeps the GLB scene graph intact, including:
- Skinned meshes, joint hierarchy, skin weights and inverse bind matrices
- Morph target dictionaries and current morph weights (including ARKit-style facial targets)
- Embedded PBR materials and textures
- Embedded animation clips (the first clip is played automatically)
- Draco-compressed geometry, EXT_meshopt_compression and KTX2/Basis textures

The GLTF-specific Draco decoder files (from three/examples/jsm/libs/draco/gltf/) and Basis transcoder files (from three/examples/jsm/libs/basis/) are copied from the installed Three.js package into public/draco/ and public/basis/ by the predev and prebuild scripts. Do not remove those lifecycle scripts unless decoder asset delivery is replaced.

### Import contract and current limits

- Input: .glb, VRM (glTF binary container), or ZIP containing a .glb/.vrm or a .gltf with its referenced sidecar files. Standalone .gltf, FBX and OBJ are not accepted.
- A valid import must contain at least one skinned mesh with a non-empty skeleton. Static meshes are deliberately rejected.
- Morph targets and animation clips are preserved by the loader and counted in the import report. The current stage provides named morph sliders, expression presets, basic viseme presets and an embedded animation clip selector. It does not yet provide audio-driven lip-sync, phoneme timing, facial bone rig authoring, rig retargeting, or head-to-body attachment.
- GLB/VRM assets should embed their resources. ZIP imports can resolve relative .gltf sidecar resources packaged inside the same archive.
- Very large/high-density heads consume GPU memory and may exceed a mobile device's available graphics budget. The importer does not decimate, simplify, or silently rewrite source geometry.
- Decoder setup and browser import code are implemented, but real asset compatibility and mobile performance still require build and device verification.

### Verify locally

    npm install
    npm run build
    npm test
    npm run dev

Then import a known-good rigged head GLB and verify the mesh, materials, skeleton deformation, morph targets, and animation on the target phone. A successful TypeScript/Vite build alone is not runtime verification.
