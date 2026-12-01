# DECISIONS.md — Architecture, trade-offs and traps

Every non-obvious choice, why it was made, and what it costs. Evaluators score "inventory business logic, code quality and problem-solving" (PRD Notes) — this file is the proof that the choices were deliberate.

---

## 1. The forbidden-name trap

PRD §6.1: *do not use the former company name anywhere; use **Motobond Industries** throughout — website, application, documentation, sample data.* The PRD is a test of attention to detail, so treat it as an automated check.

**Where the old name can sneak in**

* Copy-pasted template text, package names, `<title>`, README headings, seed vendors/emails, comments, `package.json` `name`/`author`, git remote URL, Vercel/Render project names, Open Graph tags, the JSON-LD block, the sitemap domain, the PDF's own filename if you commit it.
* **Documentation and AI-prompt logs.** If `AI_USAGE.md` quotes your prompts verbatim and one contains the old name, the repo now contains it. Redact it.

**Rule applied in this repo:** the old name is never written in any file. The check below builds the word from two halves so that the check itself does not contain it:

```bash
# run from the repo root; must print nothing
grep -rniI --exclude-dir=node_modules --exclude-dir=.git "soft""rate" . && echo "FOUND - remove it" || echo "clean"
```

Also check the deployed site: view-source of `/`, `/sitemap.xml`, and the browser tab titles. And the Git history: `git log -p | grep -i "soft""rate"` — a commit that once contained it still counts.

## 2. Race conditions on cutting

**Scenario.** Two employees open roll `R000042` (65 m left). Both enter a 50 m cut. A naïve "read → check → write" lets both succeed, leaving −35 m.

```
naïve:   A reads 65 ✓    B reads 65 ✓    A writes 15    B writes 15 (or −35 with $inc)   ← wrong
```

**Fix used.** The check and the write are one database operation:

```js
Roll.findOneAndUpdate(
  { _id, status: 'available', remainingCm: { $gte: cutCm } },   // guard
  { $inc: { remainingCm: -cutCm } },                             // change
  { new: true }
)   // null ⇒ someone else got there first ⇒ 409 "refresh and try again"
```

MongoDB applies a single-document update atomically, so exactly one request matches the guard. The pre-check (`computeCut`) exists only to give a friendly 422 message; the guard is what is *correct*.

**What is still not atomic (honest list)**

| Gap | Effect | Mitigation |
|---|---|---|
| Roll update and ledger `Transaction.create` are two writes, no multi-document transaction | A crash between them leaves a roll changed with no ledger row | Run Atlas as a replica set (it is by default) and wrap both in `session.withTransaction()` — ~10 lines; deliberately deferred, see §10 |
| `depleted` status is set in a follow-up update when remaining hits 0 | Window where a 0 m roll still says `available`; a further cut is still rejected by the guard (`0 < cut`) so it is cosmetic | Could be a pipeline update; skipped to avoid Mongoose pipeline-update version quirks |
| `adjustRoll` uses optimistic concurrency (guard on the remaining length it read) | Concurrent edit → 409, user retries | Acceptable for a manual correction |
| Receipt inserts N rolls then N ledger rows | Partial failure leaves rolls without ledger rows | Same transaction fix |

**Counter for roll codes** uses `$inc` with `upsert`, which is atomic, so two simultaneous receipts can never be issued the same `R…` code (and `rollCode` has a unique index as a second line of defence).

## 3. Float errors

`0.1 + 0.2 === 0.30000000000000004`. After a few hundred cuts a 100 m roll can read `64.99999999999999` or, worse, `1e-15` — a "ghost roll" that is not depleted but cannot be cut.

**Decision:** store every length as an **integer number of centimetres** (`originalCm`, `remainingCm`, `changeCm`, `beforeCm`, `afterCm`). Integer addition/subtraction is exact. The API converts at the edge (`toCm` on input, `toM` on output) and **rejects more than 2 decimal places** instead of silently rounding (so "35.005 m" is an error, not a quiet 35.01).

Money is the second float risk: value = Σ(`remainingCm × costPerMetre`) / 100, rounded once with `round2` at the end, never accumulated rounded values.

**Trade-offs considered**

| Option | Verdict |
|---|---|
| Store metres as doubles, round on display | Drift accumulates; ghost rolls |
| `Decimal128` | Exact, but awkward in JS (strings/objects), slows aggregations, overkill |
| Millimetres | More precision than a tape cutter needs; larger numbers for no gain |
| **Integer centimetres** | Exact, cheap, readable in the DB. Limit: 0.01 m resolution (documented) |

## 4. Derived stock vs stored stock

A product's roll count and total metres are **computed from `available` rolls** with an aggregation, never stored on the product.

* ✅ Cannot disagree with the rolls; damage / adjustment / depletion "just work".
* ❌ Every list view runs the aggregation. At ~200 products and a few thousand rolls it is milliseconds; at 100k rolls it needs a cached/maintained summary. Called out in §10.

## 5. Ambiguities the PRD leaves open — and the call made

State these in the interview *before* you are asked; it shows you read the document critically.

| # | Ambiguity | Decision | Why / alternative |
|---|---|---|---|
| 1 | Is stock tracked per product or per roll? | Per roll; product totals derived | PRD example requires the "same roll" to keep 65 m |
| 2 | What is the unit of price? | **₹ per metre** (purchase and selling) | Tapes are sold cut-to-length; per-roll price would break after a cut. Receipt can override cost/metre per purchase |
| 3 | "Minimum stock level" in rolls or metres? | **Metres** | A half-used roll still counts; roll counts mislead |
| 4 | Inventory value: purchase or selling price? | **Purchase cost of remaining length**, using each roll's own cost | It is what the stock cost; selling price would overstate |
| 5 | What if a cut leaves a tiny remnant (0.3 m)? | Stays available; admin can write it off as damaged/unusable | Business may want a "scrap threshold" setting — listed as future work |
| 6 | Can a roll be longer than the standard length? | Yes; length is per receipt | Vendors ship jumbo/odd rolls |
| 7 | What is an "adjustment"? | Re-measure of a roll's remaining length (cannot exceed original) | PRD requires adjustments to be recorded but never defines them |
| 8 | "Damaged stock excluded" — whole roll or part? | Whole roll → status `damaged`, written off with a reason | Partial damage = adjust the length |
| 9 | Deactivate vs delete a product | Deactivate only; hidden from pickers, history keeps working | Deleting breaks ledger references |
| 10 | No login — who performed an action? | Free-text "Your name" remembered in `localStorage`; stored as `performedBy` | PRD forbids auth but wants an audit trail; honest that it is unverified |
| 11 | Do employees see prices? | Employee portal shows lengths only; prices live in admin | Separation by UI only (no auth) — a business nicety, not security |
| 12 | Low-stock when a product has no minimum | Never low-stock (min = 0 means "not monitored") | Avoids 200 false alerts |
| 13 | Date/time zone | Stored UTC, shown and bucketed (dashboard days) in **Asia/Kolkata** | Business is in India |
| 14 | Multiple vendors per product | `vendor` is on the roll; vendor→products is derived from receipts | Matches "purchased from multiple vendors" |
| 15 | "Stock consumed" on history | Sum of CUT only; damage is shown separately | Write-offs are not production consumption |

## 6. Hosting

**Chosen:** React on **Vercel**, API on **Render**, DB on **MongoDB Atlas (M0 free)**.

| Concern | Decision / trade-off |
|---|---|
| Why not everything on Vercel? | Express fits Render's long-lived process model; Vercel serverless would need adapting and opens a new connection pool per cold instance against Atlas' 500-connection free cap |
| Cold starts | Render free web services sleep after ~15 min idle → first API call can take 30–60 s. Mitigations: client shows a "waking the server" loading state; hit `/api/health` on page load; or an uptime pinger. Mention it **proactively** in the submission |
| CORS | `CLIENT_ORIGIN` env on Render = the exact Vercel URL (no trailing slash). Wrong value is the #1 "works locally, broken deployed" bug |
| SPA deep links | `vercel.json` rewrite to `/index.html`; without it, refreshing `/admin/vendors` is a 404 |
| Secrets | Only `MONGODB_URI` is secret; the client has no secrets (`VITE_*` values are public by definition) |
| Atlas network access | Render free has no static IP → allow `0.0.0.0/0` in Atlas and rely on a strong DB password; document the trade-off |
| Seeding production | Run `npm run seed` once from your laptop pointed at the Atlas URI (or Render shell) |
| Single deployable alternative | Serve the built client from Express on Render — simpler (no CORS), but loses CDN speed, which the PRD says to prioritise |

## 7. Seed data design (≥ 200 products)

Generated deterministically (seeded PRNG) from ~20 automotive categories (double-sided foam, VHB acrylic, paint masking, aluminium foil, reflective, PET, polyimide, wire-harness, cast vinyl, carbon-fibre wrap, emblem mounting, surface protection, butyl sealing, sound damping, anti-squeak, transfer adhesive…) × width × thickness combinations × brands, giving 220 SKUs of the form `MB-DSF-012`.

Seed also creates: 8 vendors; 1–3 receipts per product from different vendors (so "multiple vendors" is visible); roll-level cuts with realistic remainders; ~15 products deliberately **below minimum**, ~6 **out of stock**, a few **damaged** rolls and adjustments; and a two-to-three-month transaction history with real timestamps so charts are not empty. Re-running the seed wipes and rebuilds so the demo is reproducible.

## 8. SEO on a React SPA

PRD §6.4 asks for SEO-friendly URLs, meta tags, XML sitemap, robots.txt, Open Graph, and Analytics / Search Console.

| Requirement | How | Limitation (say it out loud) |
|---|---|---|
| Clean URLs | `react-router` paths: `/products`, `/industries`, `/capabilities`, `/about`, `/contact` | — |
| Meta tags | Static defaults in `index.html` + a `useSeo()` hook setting `title`, description, canonical and OG per route | Googlebot renders JS and picks these up, but it is a second, slower pass |
| Open Graph / Twitter | Static tags + 1200×630 `og-image.png` in `index.html` | **Facebook / LinkedIn / WhatsApp scrapers do not run JS**, so per-route OG values set in React are invisible to them; only the static `index.html` values are seen. Fix: pre-render (below) |
| Sitemap | `public/sitemap.xml` listing marketing routes only — **not** `/employee` or `/admin` | Hand-maintained |
| robots.txt | Allow `/`; `Disallow: /employee`, `/admin` | `Disallow` is not security, just crawler hygiene (portals are open by PRD design); add `noindex` meta on portal pages as well |
| Structured data | `Organization` JSON-LD in `index.html` | — |
| Analytics / Search Console | GA4 loaded only if `VITE_GA_ID` is set; GSC verified via DNS TXT or an HTML file in `public/` | Meta-tag verification must be in static HTML; do not rely on a JS-injected tag |
| Performance | Route-level code splitting (portals lazy-loaded so the marketing page ships no portal code), inline SVG art (no heavy images), `font-display: swap`, preconnect to font host, long-cache hashed assets | Web fonts still cost a request; system-font fallback stack is defined |

**Honest trade-off:** a client-rendered SPA is the weakest option for marketing SEO. Next.js (SSG) would be better for the site section, but the PRD requires a single MERN app and the portals are interactive tools, so SPA + pre-rendering is the pragmatic compromise. Optional upgrade: `vite-plugin-prerender`/`react-snap` to emit static HTML for the six marketing routes at build time (fixes the scraper problem without changing architecture).

## 9. Design system and motion (website + portals)

Brief: "premium, modern B2B for an automotive industrial company… avoid generic templates" with Adobe / PayPal / Adyen as references (restraint, strong type, generous whitespace, product-forward).

**Theme — "Carbon & Safety Orange"**

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0A0F1C` | Hero, footer, sidebar, headings |
| `--carbon` | `#111A2E` | Elevated dark surfaces |
| `--paper` | `#F6F7F9` | Page background (portals) |
| `--surface` | `#FFFFFF` | Cards, tables |
| `--accent` | `#FF6A13` | Primary actions, active states — the colour of branding tape |
| `--steel` | `#5B667A` | Secondary text |
| `--ok / --warn / --bad` | `#16A34A / #D97706 / #DC2626` | Stock status |

Type: **Sora** for display headings (technical, slightly industrial), **Inter** for UI and tables, tabular numerals for all metre/₹ figures so columns align. 8-pt spacing scale, 12 px card radius, one shadow level, 1 px hairline borders.

**Motion (restrained, purposeful, accessible)**

| Where | Animation | Tech |
|---|---|---|
| Hero | Tape roll SVG slowly unwinds; a strip of tape draws across the section | CSS keyframes on SVG `stroke-dashoffset` / `transform` |
| Page sections | Fade-and-rise on scroll-in, staggered children | `IntersectionObserver` toggling a class; no animation library |
| Stat strip | Numbers count up once when visible | ~20-line `requestAnimationFrame` hook |
| Category cards | Lift + accent border on hover, arrow slides | CSS transitions |
| Header | Becomes translucent/blurred after scroll | scroll listener, passive |
| Portals | Dashboard cards stagger in; progress bars (roll remaining length) animate from 0; toasts slide in; modal scale-fade; skeleton shimmer while loading | CSS |
| Cut confirmation | The roll's bar visibly shortens from 100 → 65 % | CSS width transition — reinforces the core business rule |

Rules: animate only `transform` and `opacity` (GPU-cheap, protects the performance score); durations 150–600 ms with an ease-out curve; **everything disabled under `@media (prefers-reduced-motion: reduce)`**; nothing loops on portal pages.

## 10. Known weak spots (declare them before the reviewer finds them)

1. **No authentication** — mandated by the PRD. Anyone with the URL can adjust stock; `performedBy` is self-declared. Production would add roles, JWT/session auth and server-side permission checks (employee must not reach admin endpoints).
2. **No multi-document transactions** (§2). Atomic per roll, not across roll + ledger.
3. **Derived stock is recomputed per request** (§4) and product list pagination is done in memory after filtering by stock level. Fine at this size; needs a summary collection or `$lookup` pipeline at scale.
4. **No automated tests beyond pure rules** (`rules.js`). There are no API integration tests; a `mongodb-memory-server` suite for cut / receive / damage is the first thing to add.
5. **SPA SEO limits** (§8) until pre-rendering is added.
6. **Render cold start** (§6) on the free tier.
7. **Atlas open to the internet** (§6) because of no static egress IP.
8. **No offline / barcode scanning** — shop-floor reality would want roll-code QR labels; roll codes are already unique and printable, so it is a natural next step.
9. **No scrap threshold, reorder suggestions, units other than metres, or CSV export.**
10. **Enquiry emails are stored, not sent**; admin reads them in the portal. SMTP/Resend integration is a one-file addition.
11. **Rate limiting** is absent on the public enquiry endpoint beyond the honeypot.
12. **Backend has not been executed against a live database in this build environment** — verify with the checklist in `README.md` §7 before submitting.
