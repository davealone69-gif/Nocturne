# Status

**Last update:** 2026-12-07

## Rigged avatar head import — UNVERIFIED

### Implemented on feature/rigged-avatar-head-import
- Local GLB, VRM and ZIP file picker and import status reporting
- Three.js GLTFLoader path for skinned meshes and skeletons
- ZIP archive support for a GLB/VRM or a .gltf plus relative texture/binary sidecars
- Preserves loaded scene, skinning, morph targets, embedded materials/textures and animation clips
- First embedded animation clip plays automatically
- Draco, Meshopt and KTX2/Basis decoder setup with local decoder asset preparation
- Rejects static/non-skinned GLBs rather than pretending they are rigged
- Import report counts unique skeleton bones, morph target names, meshes, materials, textures and animation clips
- Existing procedural face studio remains available when no external GLB is loaded
- Named morph sliders, expression presets, basic viseme presets and embedded animation clip selection

### Not yet implemented
- Audio-driven lip-sync and phoneme timing
- Facial bone rig authoring and rig retargeting
- Head-to-body attachment and shared skeleton mapping
- Standalone .gltf with external sidecars (must be packaged in ZIP); FBX and OBJ import
- Head-to-body attachment and rig mapping workflow
- Automated regression fixture for complex commercial GLBs

### Verification still required
- Run npm install, npm run build and npm test
- Import the Elenith ARKit prototype ZIP and inspect its actual mesh/rig/morph layout
- Import the separate Elenith head update ZIP and standalone GLB
- Verify compressed geometry and KTX2 textures resolve from local decoder assets
- Verify bone deformation, simultaneous morph targets, animation playback and material fidelity
- Test memory, frame rate and orientation on the target Android phone

**REAL + VERIFIED:** GitHub Actions run #27 completed successfully on commit 941460941040f4cf38979d1c397f6432fa42ae5b. Dependency installation, TypeScript + Vite production build, and unit tests all passed. **UNVERIFIED:** no import test against the Dropbox Elenith archives and no phone/browser runtime test have been completed. Do not mark avatar compatibility fixed until those pass.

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
