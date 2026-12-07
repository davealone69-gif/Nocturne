# Status

**Last update:** 2026-12-07

## Rigged avatar head import — UNVERIFIED

### Implemented on feature/rigged-avatar-head-import
- Local binary GLB file picker and import status reporting
- Three.js GLTFLoader path for complete skinned meshes and skeletons
- Preserves loaded scene, skinning, morph targets, embedded materials/textures and animation clips
- First embedded animation clip plays automatically
- Draco, Meshopt and KTX2/Basis decoder setup with local decoder asset preparation
- Rejects static/non-skinned GLBs rather than pretending they are rigged
- Import report counts unique skeleton bones, morph target names, meshes, materials, textures and animation clips
- Existing procedural face studio remains available when no external GLB is loaded

### Not yet implemented
- ARKit 52 expression panel / expression mixing and viseme controls
- Animation clip selector and facial/body retargeting
- FBX, standalone glTF + sidecars, VRM container and ZIP import
- Head-to-body attachment and rig mapping workflow
- Automated regression fixture for complex commercial GLBs

### Verification still required
- Run npm install, npm run build and npm test
- Import a known-good skinned head GLB with ARKit 52 morph targets
- Verify compressed geometry and KTX2 textures resolve from local decoder assets
- Verify bone deformation, simultaneous morph targets, animation playback and material fidelity
- Test memory, frame rate and orientation on the target Android phone

**No build or phone runtime test has been performed through this change. Do not mark this fixed until both build and runtime checks pass.**

## Photoreal FreeLLMAPI — PARTIAL

### Done
- Payload matches OpenAI /v1/images/generations
- Server-side FREELLMAPI_KEY via Vite proxy (not in browser bundle)
- Timeout, auth, provider, malformed error handling
- Unit tests: npm test (12 cases, mocked)
- Clearer offline / connection error
- Portrait cleared on Generate / Reset
- Termux setup notes in README

### Blocked for REAL + VERIFIED
- Needs FreeLLMAPI running + real key + successful image response on device
