# Status

**Last update:** 2026-12-07  
**Branch:** `feature/rigged-avatar-head-import`  
**Latest handover commit before this update:** `bf423ac0b27584262867da3d302351dc986b06f2`

## Rigged avatar head import — PARTIAL

### Implemented
- Local GLB, VRM and ZIP file picker and import status reporting
- Three.js GLTFLoader path for skinned meshes and skeletons
- ZIP archive support for a GLB/VRM or a .gltf plus relative texture/binary sidecars
- Preserves loaded scene, skinning, morph targets, embedded materials/textures and animation clips
- Draco, Meshopt and KTX2/Basis decoder setup with local decoder asset preparation
- Rejects static/non-skinned GLBs rather than pretending they are rigged
- Import report counts skeleton bones, morph target names, meshes, materials, textures and animation clips
- Named morph sliders, expression presets, basic viseme presets and embedded animation clip selection
- Existing procedural face studio remains available when no external GLB is loaded

### Not yet implemented
- Audio-driven lip-sync and phoneme timing
- Facial bone rig authoring and rig retargeting
- Head-to-body attachment and shared skeleton mapping
- Standalone .gltf with external sidecars (package in ZIP); FBX and OBJ import
- Automated regression fixture for complex commercial GLBs

### REAL + VERIFIED
GitHub Actions run #29 succeeded on commit `bf423ac0b27584262867da3d302351dc986b06f2`:
- Dependency installation passed
- TypeScript and production build passed
- Unit tests passed

### UNVERIFIED / BLOCKED
Dropbox inventory is confirmed at `/Rig`:
- `Elenith-face-52-ARKit-prototype.zip` — 98,448,016 bytes
- `Elenith-Head-Update-and-Upgrades.zip` — 42,371,923 bytes
- `aiprintgen_El-head_799351a4.glb` — 51,970,192 bytes
- `Elenith-face-52-ARKit-prototype-v1/` — folder exists

The Dropbox text-fetch endpoint rejects all three binary assets because they exceed its 5 MiB maximum. The temporary download URL route also failed in this execution environment. The ZIP contents and GLB internals have therefore NOT been inspected or imported. File preview metadata is not proof of compatibility.

Still required:
- Obtain the actual binary assets in an ingestible way and inspect archive manifests / glTF JSON / buffers
- Import both ZIP archives and standalone GLB in the app
- Verify ARKit morph mapping, simultaneous morph combinations, bone deformation, animation playback, decoder resolution and material fidelity
- Test memory, frame rate, orientation and rendering on the target Android phone

Do not claim Elenith compatibility or mark this fixed until the actual assets pass import and runtime checks. A successful web build is not phone runtime verification.

## Photoreal FreeLLMAPI — PARTIAL

### Done
- Payload matches OpenAI /v1/images/generations
- Server-side FREELLMAPI_KEY via Vite proxy (not in browser bundle)
- Timeout, auth, provider and malformed error handling
- Unit tests cover mocked API behavior
- Clearer offline / connection error
- Portrait cleared on Generate / Reset
- Termux setup notes in README

### UNVERIFIED
Needs FreeLLMAPI running, a real key, a real image response and device testing.
