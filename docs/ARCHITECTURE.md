# Architecture and continuation contracts

## Current runtime

`src/App.jsx` coordinates UI, selected consultant and guest workflows. `src/Boutique.jsx` owns the Three.js scene and exposes call/space/guide/entrance/VR commands. `src/JewelView.jsx` creates separate inspectable preview renderers. `shared/catalog.js` contains seed inventory, profiles and store zones. `server/app.js` validates incoming requests; `server/store.js` is the persistence boundary; `server/consultant.js` supplies guided responses or a real server-side language-model request.

Session identifiers are random bearer secrets stored only in HTTP-only cookies, with SHA-256 hashes persisted server-side. Carts, messages and briefs are scoped to those hashes. Owner authorization uses a server-configured secret and timing-safe comparison. Cross-origin mutations are rejected; the exact loopback Vite origin is allowed in development.

Current product prices are integer CAD cents. The client cannot supply authoritative line prices. Cart validation sums quantities across variants, but does not reserve inventory. A real order pipeline must revalidate and reserve inside a database transaction; the present cart is not a purchase guarantee.

## Production service boundaries

Keep one authoritative commerce backend behind web and native clients. Migrate persistent data to PostgreSQL before horizontal scaling. Place source CAD and visualization derivatives in private/public-separated object storage. Execute conversion and image jobs in resource-limited isolated workers; never execute a customer's Blender file inside the web/API process or the owner's live Blender.

Asset record contract:

```text
AssetSource: id, productId, immutableObjectKey, checksum, originalFilename,
  format, sourceUnits, dimensionsMm, license, uploadedBy, uploadedAt
AssetDerivative: id, sourceId, converterVersion, transformMatrix,
  format=glb, lod, triangleCount, boundsMm, materialMapping,
  thumbnailObjectKey, displayObjectKey, validationStatus
ShowcasePlacement: productId, derivativeId, zoneId, standId,
  translationMeters, rotationRadians, displayScale, lightingPreset
```

Manufacturing source geometry must remain immutable. Visual corrections and optimization produce new derivatives with provenance. STL lacks material/units guarantees; require explicit units. Native CAD converters require independently checked format support and licenses.

## Payment and bespoke states

Proposed commerce states (not yet implemented):

```text
cart -> quoted -> inventory_reserved -> payment_pending
     -> paid -> fulfillment_pending -> shipped -> delivered
payment_pending -> payment_failed | expired
paid -> refund_pending -> refunded
```

Verify processor signatures against raw request bodies. Use unique webhook event IDs and durable idempotency keys. Lock stock and fee-credit ledger rows when placing orders; never trigger success or packaging from a frontend redirect. Regional prices, taxes, shipping and allowed destinations are server-owned records. High-value bank transfer remains pending until confirmed through the approved banking workflow.

Proposed bespoke states, with only `brief_received` currently implemented:

```text
brief_received -> information_required -> terms_offered
  -> terms_accepted -> fee_pending -> fee_confirmed -> design_in_progress
  -> concept_ready -> concept_revision | concept_approved
  -> manufacturing_quoted -> manufacturing_approved
  -> balance_paid -> manufacturing -> fulfillment
```

Capture a versioned terms acceptance before fee payment, including refund/cancellation/revision rules and fee-credit eligibility. Seven business days is a target starting only after complete brief and confirmed fee, with capacity checked before acceptance. Concept approval must not imply manufacturing authorization. Apply the 35000 CAD-cent design credit once to an eligible final order under a transactionally enforced ledger.

## Consultant contract

All displayed consultant actions originate in one selected character identity and conversation. The current model adapter receives published catalog records and the last 16 saved messages. Its product IDs and navigation actions are allowlisted on output. This is not enough for strict factual guarantees: production should use validated tool calls for catalog/order/policy lookup and deterministic templates for all financial commitments. Never let model-generated text create an order, discount or specification.

Add explicit preference records and transaction tools with authenticated scopes. Replace device voices with authorized voice assets and synchronized animation events. Add a cancellable audio queue, viseme timings and conversation turn IDs across the speech/avatar subsystem. Quiet mode must have no proactive messaging scheduler. Navigation requires a baked or dynamic navigation mesh, not the current straight-line movement.

## Performance and accessibility

Set explicit budgets per device tier before photoreal asset production. Consolidate catalog previews into a shared renderer or pre-rendered thumbnails; current independent WebGL canvases are suitable only for the small seed catalog. Use compressed textures, mesh optimization, LOD, baked lighting and conservative transparent-glass overdraw. Add GPU/context-loss recovery, pause hidden/background renderers and measure on the actual MacBook Air, phones and Quest.

Maintain DOM alternatives for every shopping task. Add spatial XR UI separate from DOM dialogs. Provide motion reduction, no-smooth-locomotion modes, adjustable text, complete keyboard and screen-reader testing, full locale dictionaries and complete Arabic layout direction. WebXR requires HTTPS outside loopback and a compatible device.
