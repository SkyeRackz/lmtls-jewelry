# Azure implementation and verification - October 16, 2026

## Delivery status

Functional engineering increment, **not a completed photorealistic associate**. The existing scanned character is integrated, with coordinated service states, validated catalog actions, cancellable conversations, local audio-derived mouth cues, optimized character textures and persisted human assistance. Appearance, motion and performance do not yet meet the master acceptance standard.

## Launch

Source project: `/Users/macbooka12/Documents/ICE QUEEN/lmtls-jewelry`.

```sh
cd '/Users/macbooka12/Documents/ICE QUEEN/lmtls-jewelry'
npm run build
npm start
```

Open http://127.0.0.1:3001. Choose Enter the boutique, Quiet Service or Hands-On Service, then Enter with Azure. The top Voice and language controls remain authoritative. Call consultant opens conversation. Try “Tell me about The Aureole” using its actual accented catalog name, “What about white gold?”, “Can I try it on?”, “I want to browse alone”, or “I want to talk to the owner”.

Cloud-backed Documents reads intermittently stalled Node and asset loading on this Mac. A local runtime snapshot exists at `/Users/macbooka12/.local/share/lmtls-azure-runtime`. Its source is a copy, not the authoring location. Refresh it after edits:

```sh
python3 scripts/prepare-azure-runtime.py
cd /Users/macbooka12/.local/share/lmtls-azure-runtime
DATABASE_PATH=/private/var/folders/m3/c4cpqbvj4b52ms8181btf7v80000gn/T/opencode/azure-verification.sqlite npm start
```

The inspection server uses this separate verification database. Existing customer data is not migrated into it. Do not start a second server on port 3001 while the inspection server is running.

Dependencies were restored from package-lock.json. Original dependency directories remain in backups; the source node_modules symlink points to the local runtime's installed dependencies. The build serves public assets through Express instead of duplicating them into dist: deploy both `dist` and `public` when using this server.

## Implemented files

New: `src/azureBehavior.js`, `src/azureRequest.js`, `src/azureIdle.js`, `src/alignedSpeech.js`, `shared/azureActions.js`, `server/speech.js`, `server/notifications.js`, `scripts/optimize_azure.py`, `scripts/prepare-azure-runtime.py`, `test/azureController.test.js`, `test/alignedSpeech.test.js`, `e2e/azure-acceptance.spec.js`, `e2e/azure-speech.spec.js`.

Updated: `src/App.jsx`, `src/Boutique.jsx`, `src/humanConsultant.js`, `src/associateRoute.js`, `src/azureVisit.js`, `src/HumanAssistance.jsx`, `server/app.js`, `server/store.js`, `server/azureContext.js`, `server/consultant.js`, `test/assistance.test.js`, `.env.example`, `vite.config.js`.

Preservation snapshot: `backups/azure-implementation-20261016-162710/manifest.json`. Original character master and full-resolution GLB were not overwritten. Blender was opened on the existing Carla animation-study file for inspection; no Blender master was saved.

## Character and animation

- Existing private Renderpeople Carla scan: 88 joints, individual finger chains, eyes, eyelids, eyebrows, jaw and mouth corners. Six clips: Idle, Walk, Point, Present, Blink, JawOpen. No facial morph targets.
- Generated private texture tiers: `private-character-work/azure-runtime-2048.glb` (4,525,224 bytes) and `private-character-work/azure-runtime-1024.glb` (1,977,968 bytes), compared with the 86,383,836-byte source. Geometry, weights and clips are retained. Provenance/hash report: `private-character-work/azure-runtime-audit.json`.
- Existing AnimationMixer blending is preserved. Added varied blink/gaze timing, subtle layered breathing, resting-hand contact correction, and audio-cue jaw/mouth-corner control.
- Behavior coordinator covers all requested named states, prioritizes audio/listening, invalidates stale callbacks and resumes mode-specific idle. Navigation is existing occupancy-grid routing with body clearance, collinear waypoint reduction, acceleration/deceleration, customer spacing and escort catch-up. It is **not a polygon navigation mesh or production foot IK**.
- Tours no longer move the customer's camera. Azure approaches a distant customer, then heads to the selected display, waiting when the customer falls behind. Privacy cancels the route and fitting and returns her to the waiting location.

### State contract

`INITIALIZING` exits on READY. `WAITING_FOR_CUSTOMER` exits on ENTER. ENTER with a claimed greeting selects `GREETING`; otherwise service preference selects `QUIET_IDLE` or `ATTENTIVE_IDLE`. LISTEN/INTERRUPT select `LISTENING` and stop audio/navigation activity. THINK selects `THINKING`. SPEECH_START selects `SPEAKING` (or retains GREETING); SPEECH_END restores the pending activity or service idle. WALK/GUIDE/RETURN select `WALKING`, `GUIDING_TOUR`, or `RETURNING_TO_POSITION`; ARRIVE settles into idle. PRESENT/TRY_ON/HANDOFF select their corresponding activity states. EXIT clears all activity and returns to WAITING_FOR_CUSTOMER. IDLE clears activity explicitly. SERVICE invalidates old event generations, cancels audio ownership and selects return-to-position for quiet mode. GUIDE is ignored in quiet mode. These are coordinated runtime states, not a claim that all named states have bespoke professional animation clips.

The App controller stops audio and aborts requests before interruption transitions. Scene navigation reads `canMove`; renderer animation reads actual movement rather than intended movement. Mouth animation resets on stop/end. Speech synthesis has its own version token so canceled audio callbacks cannot restart speech. These rules have targeted tests; the full acceptance matrix still requires the visual and device work listed below.

## Speech and conversation

- Samantha remains the preferred installed English voice; existing overrides and language selectors are preserved.
- macOS `say` generates audio with the selected installed voice, afconvert converts it to WAV, and Rhubarb 1.14.0 derives timed mouth cues. Browser playback samples the actual audio clock. Stop/new request cancels synthesis, playback, animation frames and object URLs.
- Rhubarb installed locally at `~/.local/share/lmtls-tools/Rhubarb-Lip-Sync-1.14.0-macOS/`; upstream package contains its license. Override with RHUBARB_PATH. No API credentials are needed for this local path.
- This is coarse audio-derived mouth-shape alignment, **not perfect phoneme animation**. Limited scanned mouth anatomy, no tongue control, imperfect correspondence and generation latency remain. An English sample required about 12.6 seconds to generate/analyze 3.89 seconds of audio. Unsupported voices use the existing browser TTS with explicitly limited word-boundary mouth motion.
- Existing OpenAI adapter now accepts schema-validated structured actions, separate from dialogue. OPENAI_API_KEY is required for live AI and was not configured in the verification server. Guided mode is available without it.
- Product/variant context and ordered recommendations persist server-side, including Spanish/French follow-ups. Unknown products/variants are rejected. No approved yellow-gold diamond match exists in the current catalog records, so that precise request correctly reports no match rather than inventing gemstone specifications.
- Existing photo/hand-preview try-on is connected by validated product actions. It does not provide accurate uncalibrated sizing, 360-degree reconstruction or production precision gripping.

## Human assistance

- Consent-based, session-isolated persisted requests with request ID, timestamp, product, reason, optional email, status, staff reply and notification status.
- Request keys deduplicate retries. Authenticated owners can accept, respond and close; customers receive updates through 10-second polling.
- Owner queue is available without external credentials. Optional SUPPORT_WEBHOOK_URL/TOKEN and Resend email credentials are documented in .env.example. Notification failures retain the request and show failed status. Real external delivery was not verified; no delivery is claimed when channels are unconfigured.
- Existing ADMIN_TOKEN authentication is retained. No online-presence service, push subscription or live chat transport was invented.

## Verified and outstanding

- Final production bundle built successfully from the local runtime snapshot; existing large-chunk warning remains. A source-folder build encountered an import-analysis failure during editing, then a retry stalled during transformation for 60 seconds. The final speech module passed `node --check` and matched the successfully built runtime copy by SHA-256. Use the local snapshot on this cloud-backed workstation until its file-provider stalls are resolved.
- 37 unit/API tests pass, including action validation, cancellation, notification failure, authenticated support lifecycle, catalog context, routing, voices and 20-minute **simulated controller time**. This is not a real-time 20-minute rendering/memory soak.
- Real Samantha speech API test passes: WAV output, ordered varied cues and invalid-voice handling. Direct French Thomas and Spanish Monica synthesis also succeeded. Speech recognition was wired to submit transcripts but microphone input was not physically tested.
- Quiet-service browser scenario passed in WebKit with deterministic speech events: single greeting, Samantha casting, catalog context, French variant refusal and stale-response cancellation. This does not verify audible playback or facial accuracy.
- A 390x844 WebKit viewport loaded the smaller character tier and accessible catalog. Physical iOS/Android and VR headset testing remain unperformed.
- Browser tests also exposed slow loads and route-timeout failures; full acceptance suite is not yet certified. Legacy azure-flow test timed out loading the original 86 MB scan. Older boutique tests reference removed consultant-selection UI and need migration before full-suite certification.
- Final three-scenario WebKit rerun: **1 passed, 2 failed**. The mobile viewport passed; quiet and hands-on scenarios timed out interacting with service-selection controls (90 and 180 second limits). The earlier quiet scenario pass is historical, not a claim that the final suite is green. These failures and the measured low frame rate block delivery acceptance.
- Visual inspection performed in Blender and the actual boutique. Current scan has grey trousers and a black jacket, not the specified black-and-gold uniform. Skin/eyes/mouth, authored walk studies, turning, clothing/hair motion, finger grip, foot planting and facial expression are not production-approved.
- Desktop preview measured approximately 4 FPS over 120 frames during this session. Scene-level performance remains unacceptable and requires profiling/optimization before mobile/VR or natural-motion acceptance.
- Renderpeople's existing local-preview licensing restriction remains: these derivatives are served only by the loopback development endpoint, not copied into public. A deployment-compatible licensed facial character and professional mocap/turn/gesture assets are still needed for the requested final quality. No new paid asset was purchased.

Run focused verification from the local snapshot:

```sh
npm test
npm run build
npx playwright test e2e/azure-acceptance.spec.js e2e/azure-speech.spec.js --workers=1
```
