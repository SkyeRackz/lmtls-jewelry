# Member lounge and boutique phone

The Phone and Member lounge controls are in the boutique toolbar. Basic membership
is free: create an email/password account and explicitly subscribe to emails.
Messages use the existing
persisted human-assistance queue and remain available to guests requesting access.

## Owner setup

### Free accounts and paid levels

Free accounts use scrypt password hashes and independent, random, HTTP-only login
cookies. Members can sign in on another browser, sign out, or unsubscribe in the
lounge. Unsubscribing pauses Basic benefits but does not cancel a paid term.
Email consent changes are recorded in SQLite. Email ownership verification,
password-reset delivery and marketing-platform synchronization are not connected;
the owner dashboard lists current subscribers but no campaigns are sent by this app.
Cart, bespoke briefs and human-assistance messages still use the original browser
session; only membership, games and rewards follow the account across devices.

Basic is published by default. Gold and Platinum are editable, unpublished paid
level templates. Under Free accounts & paid levels, set a name, price including
currency and billing interval, benefits, and optional hosted HTTPS payment link,
then publish. No commercial prices or discounts are assumed.

Set each special's minimum membership to Basic, Gold or Platinum. Higher tiers
qualify for lower-tier offers. Issuance and redemption check the active tier on the
server. Paid terms fall back to Basic at expiry; free access then depends on the
email subscription.

Billing is manual until a provider integration is supplied. After verifying a
payment externally, staff enter its unique reference, selected tier and expiry
under the member account. Opening a payment URL never upgrades a member.
There is no automated recurring billing, webhook fulfillment or cancellation
sync. Staff can end paid access in the owner panel.

### Legacy passes and specials

1. Configure `ADMIN_TOKEN` (at least 24 characters) and open Owner access.
2. Under Members, specials & rewards, create a labeled pass and copy its code.
   Only a hash is stored. The pass binds to the first browser session claiming it.
3. Publish the special's title, exact terms, earning game, score and expiry.
   Use Membership and zero points for a general member offer.
4. Members show a reward code to staff. Find it in Issued rewards and mark it
   redeemed after honoring the offer. Each member can earn each special once.
5. Optionally configure `MEMBER_TIP_URL` and `MEMBER_COFFEE_URL` with hosted HTTPS
   payment pages, then restart the server. Buttons stay disabled without a link.

Payments open with the external provider. This application does not process cards,
verify payment completion, or automatically apply rewards to checkout.

## Games

- Chess uses chess.js legal moves against a casual capture-preferring opponent.
  White earns 20 points after ten turns, 50 for a draw, and 100 for checkmate.
- Gem pairs awards up to 100 points for matching six pairs, subtracting five for
  each attempt beyond six, with a ten-point minimum on completion.
- Jewelry quiz awards 20 points per correct answer across five questions.

The server stores each game, validates moves, computes scores, and issues rewards.
Unfinished games resume when selected. These casual games are not bot-proof
competitive scoring. Offer thresholds are capped at 100.

## Design inspiration

The bespoke studio opens Google Images in a new tab. Customers paste up to eight
image or source-page URLs into their brief; these persist for the owner. Search
results are not embedded or imported, and references are not a 3D design editor.

## Access model

Legacy pass membership is browser-session based. Email accounts use separate
30-day sign-in sessions with shared membership and rewards across devices.
The session cookie lasts 30 days. Issue a replacement pass for a lost session or
new device, and revoke the old one. APIs enforce active membership for games and
offers; the scene's lounge boundary is an experience gate, not asset protection.
Revocation is rechecked on API requests and by the scene's periodic member refresh.
Back up the existing SQLite database to preserve passes, games, and rewards.
