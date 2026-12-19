# LMTLS Jewelry

A functioning local development application for an immersive jewelry boutique. React + Three.js on the client, Express + SQLite on the server. This is an initial vertical slice, **not the complete master specification or a production-ready store**.

## Run on this Mac

Requires Node 22.13 or later.

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5173. The API runs at http://127.0.0.1:3001. For a built local preview:

```sh
npm run build
npm start
```

Open http://127.0.0.1:3001. Both servers bind to loopback, not the public network. Production hosting needs HTTPS, deployment configuration and the unfinished security/commerce work below. Do not expose this build as a live store.

Create `.env` using `.env.example` as a reference. `ADMIN_TOKEN` must be at least 24 characters; keep it private. Owner access is under the account icon > Owner administration. The token is kept in React memory, not local storage. `OPENAI_API_KEY` is optional and server-only; without it the consultant explicitly uses guided dialogue. API-provider charges may apply when configured. The live AI integration has not been tested with real credentials.

## Implemented and exercised

- Original gold wordmark, geometric emblem, monochrome logo, SVG favicon and scalable SVG app icon in `public/brand/`. These are web assets, not platform-ready iOS/Android icon packages.
- Real-time boutique geometry: exterior, animated entrance doors, black marble and gold trim, glass cases, chandeliers, display jewelry, lounge, design area, front counter and collection signage.
- First-person WASD, drag-to-look, optional pointer lock, click/tap movement, touch directional controls, fixture collision, floor guide and entrance return. Direct guidance is straight-line steering with collision stopping, not obstacle-aware pathfinding.
- Twelve fictional adult consultant profiles and original stylized portraits. One simple embodied placeholder adopts the selected profile, walks, idles and gestures during speech. Quiet/attentive selection, call, mute, immediate speech cancellation, give-space and end-conversation controls.
- English, Spanish, French and Arabic guided responses; Arabic message direction. Optional real AI adapter receives published database records and recent session conversation. Device TTS and browser speech dictation depend on browser support and installed voices; no unique licensed voices or lip synchronization.
- Accessible collection browsing, rotating/zoomable procedural jewelry, metal previews, favorites, sample sizes, persistent server-priced guest cart, aggregate inventory validation and clear payment-disabled handling.
- Bespoke briefs with explicit consent, persistent storage and guest/owner views. CAD $350 fee and conditional seven-business-day target disclosed. No fee collection or design-start claim.
- Owner token protection, catalog edits, publication, inventory, showcase assignment, rotation and audit entries for product changes.
- WebXR feature detection, immersive session entry, controller rays and floor teleport foundation. No headset validation performed.

## Important boundaries

### Original Ice collection

Five original Desktop designs are now published in the Rings collection and ring showcase: Queen 1kt, 2kt, 3kt, 4kt and King 1kt. Their records live in `shared/iceCollection.js`; source provenance and dimensions are in `public/models/manifest.json`. Display GLBs are derived from visible source mesh geometry, with metal simplified and gemstone triangles retained. Source modifier evaluation is not included in this extraction; these visualization copies require owner comparison against the masters before any claim of exact fidelity. Original `.blend` manufacturing files are never saved or overwritten by the extraction scripts.

These products have null prices, zero sale inventory and quote-only protection. They use their actual GLBs in the case, inspector, presentation tray and first-person preview. Additional designs can be added through the same asset conversion and product-record workflow; a self-service owner CAD uploader is still not implemented. GLBs currently weigh approximately 10 MB each; further mobile LOD/texture optimization is pending.

### Visual and voice refinement

The live renderer now grades photographic marble to black-and-gold using world-space projection instead of repeating hand-drawn veins, uses physical glass transmission, restrained highlight bloom and desktop screen-space contact occlusion. Elena is the default consultant so visitors initially see the detailed rigged model rather than a primitive placeholder. The server CSP permits local blob texture decoding: previous WebKit loads could report successful model loading while rejecting embedded character textures. Browser verification now checks console errors as well as JavaScript exceptions. Other consultants still use placeholder geometry; these changes do not establish full photorealism.

Desktop viewports at least 900px wide now include a live planar floor reflection of the actual boutique, composited with restrained angle-dependent reflectance over the black marble. This uses an additional 768px render pass; mobile and XR retain the cheaper material reflections. Camera-attached try-on props are excluded from the floor reflection. This is a real-time approximation, not ray-traced rendering or a claim of full photorealism.

The boutique now includes softened furniture edges, layered marble veining, clear-coated stone, velvet sheen, a shadow-casting architectural light, recessed ceiling trim, faceted chandelier drops, upholstered seating and more detailed solitaire geometry. These are procedural visual improvements, not photorealistic production assets.

LMTLS is pronounced **Limitless** by the speech layer while retaining the wordmark. The in-boutique **Voice** control assigns a stable device voice and authored delivery style per consultant and allows per-consultant/per-language overrides, saved in this browser. Automatic casting uses distinct voices when enough matching-language voices exist; otherwise it explicitly discloses reuse. Missing language voices do not silently fall back to another language. Device voice timbre is not custom-recorded character casting and should be auditioned by the owner.

All seeded jewelry, specifications and prices are illustrative development data. They are visibly labeled and cannot be purchased. All avatars are low-detail original stand-ins. The environment uses procedural materials and simple real-time lighting; it is not a validated photorealistic deliverable.

First-person try-on now offers a consultant approach, tray presentation, explicit acceptance, and a camera-attached generic hand/ring or mirror-style necklace preview. Optional consent-gated camera capture or photo selection creates a local photo plane with manual jewelry placement. Images stay in browser memory, are not uploaded or saved, and are removed on ending try-on or reloading. Camera tracks stop on capture, closing capture or revoking consent. This is **not personalized reconstruction, a live reflection, tracked anatomy or a fit prediction**. The necklace mirror currently uses a photo plane rather than a physical mirror handoff animation.

Attentive service includes guided collection/occasion/metal/budget questions and filtered demo recommendations, plus a six-stop directional tour. Movement is still straight-line collision-aware steering; obstacles can stop the consultant or tour, requiring the visitor to reposition in an open aisle. Character faces, shoulders, shoes and tray gestures have more detail but remain stylized procedural stand-ins. Mouth motion is a speech activity approximation, not phoneme-accurate lip sync.

SQLite persists to `data/lmtls.sqlite`. HTTP-only, SameSite cookies scope guest carts, briefs and conversations to this browser. Favorites live in browser local storage. Local SQLite is **not application-level encrypted**; use fictional test contact details until deployment encryption, retention and customer deletion workflows exist. Conversation deletion is implemented. Production accounts, synchronization and staff roles are absent.

Payments fail closed with HTTP 503. There is no checkout session, fake successful order, fee payment, inventory reservation, manufacturing approval or packaging success animation. Add real commerce only after owner policies and transactional workflows are implemented and tested.

## Still required for the master specification

1. **Production asset quality:** licensed rigged characters, authorized voices, lip sync, navigation meshes, tray/handoff/packaging animation, calibrated PBR jewelry, authored environment optimization and device performance budgets.
2. **CAD ingestion:** immutable original files, upload authorization, malware/format validation, isolated conversion workers, Blender/OBJ/STL/glTF handling, unit/orientation metadata, millimeter normalization, GLB derivatives, thumbnails, LODs and asset versioning. `assetUrl` is reserved metadata only; uploads and imported-model rendering are not implemented.
3. **Manufacturable configuration:** owner-approved option matrices, server-side pricing rules, real size constraints, matching visualization assets and quote routing. Current size/metal controls are sample configurations only.
4. **Commerce:** Stripe/PayPal, verified signed webhooks, idempotency, atomic inventory reservations, taxes, insured shipping, country eligibility, duties, regional pricing, refunds, receipts and order tracking. All authoritative arithmetic must remain server-side.
5. **Accounts/security/privacy:** production identity, guest-to-account migration, per-role authorization, broader audits, encryption and managed secrets, backups, data export/deletion, retention policies, abuse controls and security review.
6. **Bespoke lifecycle:** approved fee/credit/refund/revision contracts, reference uploads, capacity checks, fee ledger, concept files, separate concept/manufacturing approvals, notifications, final quote and applied credit.
7. **Personal hand capture:** explicit camera/processing consent, landmark pipeline, multi-view geometry approximation, measured calibration, occlusion, skin appearance, encrypted opt-in storage and deletion. No exact-anatomy or sizing promises.
8. **VR:** headset testing, bounded collision-aware locomotion, snap turns, seated calibration, controller and tracked-hand picking, finger attachment, occlusion and spatial UI. Current DOM dialogs are not an immersive XR UI.
9. **Native apps:** dedicated iOS/Android projects, permissions, secure auth/session handling, deep links, store packaging and device QA. The manifest is web metadata, not native apps or offline support.
10. **Complete localization/accessibility:** full UI translation, RTL layouts beyond conversation text, screen-reader auditing, reduced-motion behavior in Three.js, comparison UI, media galleries and broad browser/device testing.

See `docs/ARCHITECTURE.md` for the next implementation contracts. The supplied master brief ends at owner showroom "Lighting adjustments"; remaining owner requirements have not been supplied.

## Verification

```sh
npm test
npm run build
npx playwright install chromium
npx playwright test
```

API tests cover authoritative pricing, invalid variants, aggregate overselling, guest isolation, bespoke consent, owner authorization, publication, conversation history/deletion, Arabic guidance, origin protection and disabled payment behavior. Browser tests exercise desktop consultant selection, entry, inspection, cart and dialogue, plus a 390px mobile collection/brief flow. Browser tests create local sample data; keep the development database separate from real customer data.

No real payment, AI-provider, headset, physical-phone, hand reconstruction or native-app validation has been performed. Build emits a Three.js chunk-size warning; Node 22 labels its SQLite API experimental.
