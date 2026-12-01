# INTERVIEW_PREP.md — Walk-through and Q&A

PRD: *"Students should … understand the code they generate."* Expect to be asked to open a file and explain it live. Practise the 2-minute pitch, the cut walkthrough and the weak-spots answer until they are boring.

## 1. The 2-minute pitch

> "Motobond buys about 200 tape types in big rolls and cuts lengths off them, putting the remainder back on the shelf. A product-level counter can't model that, so I track **each roll individually**. A roll has a unique code and its own remaining length. A cut reduces the remaining length of *that* roll; it can never go below zero, and every receipt, cut, adjustment and write-off is appended to an immutable ledger. Product stock is **derived** from available rolls, so there's no second number to fall out of sync. It's MERN: React on Vercel, Express on Render, MongoDB Atlas. The website, employee portal and admin portal are one SPA with separate entry points and, per the brief, no login."

## 2. Live walkthrough — "show me what happens when I cut 35 m"

1. UI: pick product → pick a roll (oldest first, FIFO) → type `35`. The screen previews *remaining after cut* and disables Submit if the value exceeds what's left.
2. `POST /api/stock/cut { rollId, cutLengthM: 35 }`.
3. `routes/stock.js` validates input; `toCm(35)` → `3500` (rejects >2 decimals).
4. `services/inventory.cutRoll` loads the roll, runs `computeCut` (status must be available, 0 < cut ≤ remaining) for a friendly error.
5. The **real** protection: `findOneAndUpdate({ _id, status:'available', remainingCm:{ $gte: 3500 } }, { $inc:{ remainingCm: -3500 } })`.
6. If remaining is now 0 → status `depleted`.
7. Insert a `CUT` transaction: before 10000, after 6500, who, job ref.
8. Response → UI animates the bar 100 % → 65 %. Product totals update because they're recomputed from rolls.

## 3. Files to know cold

| File | Be able to say |
|---|---|
| `server/src/utils/rules.js` | Pure functions: `toCm`, `computeCut`, `isLowStock`. Why integers. Why it's pure (testable) |
| `server/src/services/inventory.js` | `receiveStock`, `cutRoll`, `adjustRoll`, `damageRoll`, `getStockMap` aggregation; what is atomic and what isn't |
| `server/src/models/index.js` | Why `Roll` and `Transaction` are separate; indexes; why names are denormalised onto transactions |
| `server/src/routes/products.js` | Filtering/pagination approach and its scaling limit |
| `server/src/routes/dashboard.js` | Aggregations: totals, low stock, 14-day series, IST bucketing |
| `server/src/app.js` | Middleware order, CORS from env, central error handler mapping Mongoose/duplicate-key errors |
| `client/src/lib/api.js` *(when built)* | One fetch wrapper → consistent error handling |
| `client/src/hooks/useSeo.js` *(when built)* | Per-route meta; why it can't fix social-scraper OG |

## 4. Questions you will probably get (with answers)

**Why track rolls individually instead of a metres counter per product?**
The requirement says the *same roll* keeps its remainder, rolls come from different vendors at different costs, and one damaged roll must leave stock without touching others. A per-product counter loses all three.

**What if two people cut the same roll at the same time?**
The check and the write are one atomic MongoDB update guarded by `remainingCm >= cut`. One wins; the other gets a 409 and refreshes. Honest gap: the ledger insert is a second write — I'd wrap both in a transaction on a replica set (Atlas is one).

**Why centimetres as integers?**
Floating point drifts (`0.1 + 0.2`). After many cuts you'd get `64.99999999999999` or ghost rolls of `1e-15` m. Integers are exact; I convert at the API boundary and reject more than two decimals instead of rounding silently.

**Why not `Decimal128`?**
Exact but awkward in JS, slower in aggregations, and I don't need sub-centimetre precision.

**Why is stock derived instead of stored?**
Single source of truth; adjustments, damage and depletion automatically stay consistent. Cost: an aggregation per list view — fine at this scale; at 100k rolls I'd maintain a summary collection.

**What ambiguities did you find in the PRD?**
Unit of price (I chose ₹/metre), min-stock units (metres), value basis (purchase cost of remaining length), what an "adjustment" is, partial damage, who performed an action without login. Full table in `DECISIONS.md` §5.

**How is inventory value calculated?**
Σ over available rolls of `remainingCm × that roll's costPerMetre ÷ 100`. Each roll keeps the cost it was bought at, so two vendors' prices don't blur together.

**How do low-stock alerts work?**
`minStockM > 0 && availableMetres < minStockM`. Zero means "not monitored", to avoid false alarms. The dashboard lists them worst-first by ratio.

**Why no authentication?**
Mandated by PRD Note 3 for easy evaluation. I record `performedBy` as a self-declared name for the audit trail, and I'd add roles + server-side permission checks for production. Without auth, "employee can't see prices" is UI-only.

**How did you handle SEO in a React SPA?**
Static meta, OG, JSON-LD in `index.html`; per-route titles/descriptions via a hook; sitemap and robots; portals marked `noindex`; code-splitting for speed. Limitation: social scrapers don't run JS, so per-route OG needs pre-rendering — my planned upgrade.

**Why Vercel + Render + Atlas?**
CDN-served static front end, a long-lived Node process for Express, and a free managed Mongo. Trade-offs: Render cold start, Atlas open to `0.0.0.0/0`.

**Why did the site ask for an old company name to be avoided?**
It's a detail test. I made the name a single source of truth in the client config, excluded it from docs/prompts, and ran a repo-wide check including git history.

**Biggest weakness?**
(Say it before they do.) Not transactional across roll + ledger, no auth by design, backend integration tests not yet written, derived-stock aggregation won't scale forever. Each has a concrete fix in `DECISIONS.md` §10.

**What would you build next?**
Mongo transactions; integration tests with `mongodb-memory-server`; roll QR labels + scanner flow; scrap threshold; reorder suggestions; CSV export; real auth and roles; pre-rendered marketing pages.

**How did you use AI, and what did you verify yourself?**
Design first, generate in slices, small targeted fixes, unit-tested the pure rule module, manually ran the checklist. AI could not deploy or run the DB for me — I did. (Only say this if true — update `AI_USAGE.md` to match.)

## 5. Whiteboard drills (practise these)

1. Draw the 5 collections and their relations; mark which are append-only.
2. Show the race: two cuts of 50 m on a 65 m roll, with and without the guard.
3. A receipt of 3 rolls × 50 m from vendor A, then a cut of 20 m from the second roll — list the documents that exist afterwards (3 rolls, 3 RECEIPT + 1 CUT transactions, roll 2 at 30 m).
4. Compute dashboard totals for those 3 rolls at ₹10/m: 130 m available, value ₹1,300.

## 6. Demo script (3 minutes)

1. Landing page — scroll once to show animation, point to the enquiry form and footer.
2. `/employee` — search a SKU, open a product, see per-roll remaining lengths.
3. Cut 35 m from a 100 m roll → 65 m. Try to cut 70 m → refused.
4. Add stock from a second vendor → product now has rolls from two vendors.
5. `/admin` — dashboard low-stock list, recent movements, value; mark a roll damaged and watch the totals fall.
6. History — filter to *consumed*, show timestamps.
7. Close with the weak-spots answer.

## 7. Last-hour checklist

- [ ] Open the live API health URL to wake Render.
- [ ] Forbidden-name check clean (code, docs, deployed HTML, git log).
- [ ] Run the demo script once end to end on the live site.
- [ ] Know the answer to "what is not atomic?" without looking.
- [ ] Phone-width view of `/` and `/employee` checked.
