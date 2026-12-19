# Experimental live path tracing

The in-boutique `Path-traced view` control snapshots the current scene for progressive GPU path tracing via MIT-licensed three-gpu-pathtracer 0.0.24. It is an experimental stationary quality mode, not a completed photorealistic store. `Resume walking` releases its GPU resources and restores the interactive raster renderer.

Validated in headless WebKit: shader compilation, accumulation beyond zero samples, absence of reported console/page errors, and return to walking mode. Compilation can take tens of seconds on the Mac; only a small number of samples accumulate initially. Hardware performance, visual fidelity and converged image quality have not been visually verified in this image-input-limited session.

Limitations: the mode freezes character/door motion; it does not support VR; custom raster shader modifications are not reproduced by the path tracer; scene snapshot does not incorporate models that finish loading afterward; raster-only reflection surfaces and camera props are omitted. Skinning and materials need visual QA. Jewelry still uses the current browser derivatives rather than the full-resolution master. None of these limitations should be described as resolved by adding path tracing.
