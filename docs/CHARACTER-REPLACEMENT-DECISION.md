# Character replacement audit — blocked, not completed

## Scope and preservation

Inspected only character generation, existing GLBs, loader, scene character references and speech integration. No store runtime files or model assets were changed by this audit. Hash-verified backups of the character assets and integration files are recorded in `docs/character-audit.json`; backup manifest is in the referenced backup directory.

Current engine: Three.js WebGL, GLTFLoader, browser speech synthesis, optional stationary GPU path tracing. Current authoring: `scripts/create_consultant.py` (MakeHuman/MPFB). Runtime entry point: `loadHumanConsultant(parent, ready, identifier, onError)` in `src/humanConsultant.js`. Scene integration: `src/Boutique.jsx`. Profile and service selection, speech cancellation and conversation: `src/App.jsx` and `shared/catalog.js`.

Current assets have skeletons and morph targets but no embedded animation clips. Morph target counts alone do not prove facial/viseme capability. The current controller rotates selected bones procedurally; it does not play authored clips, perform IK, retarget captured movement or drive facial expressions. Browser TTS supplies start/end events here, not a phoneme/viseme stream. The detailed character controller is not passed the speaking flag. No natural lip synchronization currently exists.

## Exact professional candidates inspected offline

Downloaded package was already present before this audit:
https://renderpeople.com/sample/free/renderpeople_free_rigged_people_FBX.zip

| Asset | Acquisition cost | Imported vertices | Rig bones | Shape keys | Animation actions |
| --- | --- | ---: | ---: | ---: | ---: |
| rp_eric_rigged_001 | Free sample / 0 | 10,353 | 88 | 0 | 0 |
| rp_carla_rigged_001 | Free sample / 0 | 10,067 | 88 | 0 | 0 |
| rp_claudia_rigged_002 | Free sample / 0 | 10,820 | 88 | 0 | 0 |

FBX A-pose variants imported successfully in isolated background Blender. Diffuse, normal, gloss and mask files are present. Import emits unsupported `Short` custom-property warnings. Full bone names and mesh inventory: `docs/scanned-character-audit.json`.

These samples are professional scanned asset candidates, not approved finished associates. Clothing suitability, cornea/eyelid detail, likeness, deformations and hair quality have not been visually approved. No facial blendshapes or authored actions were found in the imported samples. No claim is made that they include luxury black suits, lip sync, required gestures or platform LODs.

License: Renderpeople proprietary terms, not CC0.
- https://renderpeople.com/free-3d-people/
- https://renderpeople.com/general-terms-and-conditions/
- Section 2.5 applies the standard terms to free models.
- Section 4.1 permits commercial still and real-time rendering including AR/VR/XR and games.
- Sections 4.2–4.3 restrict transfers, some service embedding and easy extraction/download of model files.

The existing public GLB delivery pattern does not establish compliance with those restrictions. Moving files behind an API or renaming/encrypting them while handing the decoder to the browser is not proof of adequate protection. Obtain written confirmation for this specific boutique's browser/native/WebXR delivery, or choose an asset with explicit compatible redistribution rights. No scanned sample has been published or installed into the store.

## Other pipeline findings

- Character Creator: official content policy supports Standard-license export to external tools and general games/XR/interactive services, but distinguishes Enterprise application/service embedding. The same page contains legacy FAQ text inconsistent with the updated summary. Exact character/clothing licenses and software entitlement must be established before purchase or integration. No owned license or free qualifying pair has been verified. No quoted cost is invented. https://www.reallusion.com/license/content.html
- MetaHuman: licensing page retrieval failed during this audit. No assumption of Blender/web compatibility, free eligibility, authoring availability or redistribution rights was made.
- Human Generator: no suitable owned/licensed package is available in the inspected character pipeline. No purchase or download made. Not qualified by this audit.
- Existing MakeHuman exports are expressly rejected by the user's visual brief and are not being regenerated, subdivided or offered as a substitute.

## Correct integration pipeline once assets qualify

1. Obtain one male and one female adult business-attire character with source-license proof, suitable facial anatomy, skinned hands, facial expressions/visemes, and platform redistribution permission.
2. Inspect source meshes and textures in Blender. Retain high-fidelity masters. Export tested GLBs with skeletons, inverse bind matrices, material maps, morph targets and named clips; bake engine-incompatible material features deliberately rather than assuming SSS parity.
3. Map two existing profile IDs to these models and preserve the loader's public interface. Replace procedural body motion with `AnimationMixer` state transitions, head/eye targeting and hand IK. Add Idle/Walk/Turn/Present/Point/Wait transitions with interrupt handling.
4. Implement speech-aligned facial driving using authorized audio plus time-aligned visemes or a validated local audio-analysis solution. Do not equate sinusoidal jaw motion with lip synchronization.
5. Create tested mobile/Quest LODs and texture tiers, then verify skinned deformation, finger contact, clothing clipping, normal maps and actual storefront lighting.
6. Run service-style, stop/mute/dismiss/resume and conversation integration checks. Preserve all backend pricing and conversation rules. No architecture, navigation or jewelry changes are required.

## Actual verification and unfinished deliverable

Completed: hash-verified backup; structural inspection of current GLBs; offline Blender import and skeletal/shape-key/action inventory of three professional scans; license review and integration-point inspection.

Not performed: visual approval, face/hand deformation QA, retargeting, lip-sync testing, engine deployment of scanned candidates, mobile/VR performance validation. This session cannot inspect image input, so visual appearance cannot be self-certified.

**Decision: no candidate yet meets both deployment-license and complete facial/animation requirements. Two production-quality integrated associates have not been delivered.** The next unblocker is a qualified pair of licensed assets with facial controls and motions, or vendor permission plus authorized creation of the missing facial/animation work. No further placeholder substitution has been made.
