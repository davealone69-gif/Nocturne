# CURRENT PROJECT SNAPSHOT — 2026-12-19

- Default branch `main` latest source commit: `31d9a5326ec4842965ac2437af19117d7453c035` (2026-11-28).
- The latest commit adds the high-resolution turnaround sheet at `assets/characters/nocturne/turnaround-sheet.jpg`.
- Nocturne remains a browser-based 3D face studio, not an Android APK project.
- The FreeLLMAPI image-generation path is **PARTIAL**: source handles the server-side key/proxy and mocked error cases, but no live provider response was verified in this review.
- `STATUS.md` last recorded 12 mocked portrait tests on 2026-11-06. Those are test-source/history claims, not a fresh test run on the 2026-11-28 asset commit.
- Browser runtime, live FreeLLMAPI, image-generation quality, and current build/test results are **UNVERIFIED** in this review.

---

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
