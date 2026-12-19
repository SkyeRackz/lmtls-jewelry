# Personalized hand preview — implementation status

## Implemented

Existing product photo try-on is extended, not replaced. Capture/upload requires consent. Images remain in browser memory and are not sent to MediaPipe or the API. Locally hosted MediaPipe Hand Landmarker software/WASM/model is loaded only when the customer requests automatic analysis. The model estimates 21 hand landmarks, finger-length ratios and handedness; unsuccessful detection offers manual four-point calibration. Detection currently runs on the main thread after yielding one frame, not in a worker.

The approved locally loaded scanned hand provides the anatomical template. Width is estimated from reference points; finger-segment lengths are bounded to 80–120% of nominal ratios. Skin color is sampled from the photo and applied as a material tint, not as a reconstructed skin texture. These are estimations, not an exact customer scan. Template availability still depends on loading Azure's approved scan locally.

The first-person assembly parents the ring and hand together for rotation. Added all-five-finger selection, left/right hand selection, bend, zoom, first-person/palm/side/profile presets and PNG screenshot download. Only the hand is mirrored for left-handed display; original jewelry geometry is not mirrored. Existing tilt/turn/roll, manual ring scale and placement remain available. Export screenshots contain the 3D canvas, not DOM UI controls.

## Verified

- Build passed.
- Calibration unit test: scale-invariant proportions and invalid-point rejection passed.
- WebKit workflow passed: local scanned template, synthetic photo fixture, four reference points, hand creation, rotation and dismissal. Heavy original CAD downloads were blocked to isolate this workflow.
- MediaPipe initialization and blank-image rejection were tested in WebKit. It returned the expected no-hand message with no page errors.

## Not complete or verified

No successful real-hand landmark benchmark yet. No diverse-hand/skin/nail photo dataset validation, no depth sensor or multi-view fusion, no per-photo Blender worker, no new high-quality master/LOD hand exports, no silhouette fitting, no personalized nail reconstruction, no millimeter or reference-object calibration, no verified ring/finger intersection solver, no actual VR hand tracking and no 60 FPS claim. Drag/pinch and independent orbit for the hand are not implemented; sliders and presets are available. Original ring models remain computationally expensive.

Multi-angle scanning, anatomically correct finger-axis fitting and visual validation must be completed before the user's full acceptance criterion can be claimed. Screenshot success and real-device performance still need targeted QA. Existing template/source licensing limits remain in force.

## Launch

Use the local store at http://127.0.0.1:3001. Load Azure's approved Carla scan via Meet Azure if it is not restored automatically. Select a ring > Try on with my photo > consent > camera or upload > Detect my hand automatically (or four manual points) > Create similar hand preview. Correct handedness as needed, select a finger and use the view controls. Finish & discard photo data ends the preview.

Dependency: @mediapipe/tasks-vision 0.10.22-rc.20250304. Provision local runtime/model assets with `node scripts/install-hand-landmarker.mjs`. Source metadata: `public/hand-vision/SOURCE.json`.
