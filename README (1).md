# Motobond Industries — Inventory Management System

A MERN application for tracking adhesive-tape stock **roll by roll**: what is on the shelf, how many metres are left on each roll, who cut what, and what needs re-ordering.

> **Status (read this first — updated)**
>
> | Part | State |
> |---|---|
> | REST API (`server/`) | Implemented as a simpler Roll + History model (see `ARCHITECTURE.md`), **not** the Product/Vendor/Transaction model shown below. Business rules are unit-tested in `server/utils/rules.js` / `server/test/rules.test.js` (12 tests, all passing). **Run successfully against a live MongoDB** — health check, cut/damage/receive workflows verified end-to-end. |
> | Seed data (200+ products) | `server/seed.js` generates 220 products and 900+ rolls with a realistic Available/Low Stock/Finished/Damaged mix (228 low-stock rolls, 80 damaged). Run with `npm run seed`. |
> | React client (`client/`) | Company website, employee login and Employee Portal are built (`App.jsx`, `Login.jsx`, `EmployeeDashboard.jsx`). **Admin Portal, `/products` /`/industries` /`/capabilities` /`/contact` marketing subpages, and the tape-roll/scroll-reveal motion spec in `DECISIONS.md` §9 are not yet built.** |
> | Deployment | Procedure documented in `DEPLOYMENT.md`; env var names (`MONGO_URI`, `VITE_API_URL`, `CLIENT_ORIGIN`) now match the actual code. **Not yet deployed to Render/Vercel/Atlas.** |
>
> ⚠️ **Architecture note:** the data model actually implemented (`Roll` + `History`, with product metadata embedded on each roll) differs from the `Product`/`Vendor`/`Transaction`/`Counter` model described later in this document. See `ARCHITECTURE.md` for the verified, as-built architecture. The diagrams below describe the **original PRD-aspirational design** and should be read as a target, not the current implementation.
>
> Do not submit this as "complete" until the checklist at the bottom is ticked. Evaluators will click everything.

---

## 1. What the PRD asks for

Three areas, one codebase:

| Area | URL | Auth | Purpose |
|---|---|---|---|
| Company website | `/` (+ `/products`, `/industries`, `/capabilities`, `/about`, `/contact`) | none | Marketing site with enquiry form, SEO-ready |
| Employee Portal | `/employee` | none (PRD §Note 3) | Inventory view, add stock, cut tape, stock history |
| Admin Portal | `/admin` | none (PRD §Note 3) | Everything the employee has + dashboard, products, vendors, low-stock alerts |

The company name everywhere is **Motobond Industries** (see the naming trap in `DECISIONS.md` §1).

## 2. Architecture at a glance

```
 Browser (React SPA, Vite)                 Render (Node 20, Express)               MongoDB Atlas
 ┌───────────────────────────┐   HTTPS    ┌─────────────────────────────┐          ┌──────────────┐
 │ Site  /  /products ...    │ ─────────► │ /api/products  /api/vendors │          │ products     │
 │ Employee  /employee/*     │  JSON/CORS │ /api/stock/receive|cut      │ ───────► │ rolls        │
 │ Admin     /admin/*        │ ◄───────── │ /api/rolls  /api/transactions│ Mongoose │ transactions │
 └───────────────────────────┘            │ /api/dashboard /api/enquiries│          │ vendors      │
   hosted on Vercel (static)              └─────────────────────────────┘          │ enquiries    │
                                                                                     │ counters     │
                                                                                     └──────────────┘
```

**Why three hosts:** Vercel serves the static React build from a CDN (fast, free); Render runs the long-lived Express process; Atlas hosts the database. Full reasoning and alternatives in `DECISIONS.md` §6.

### Data model (the heart of the system)

```
Product 1 ───< Roll >─── 1 Vendor
   │             │
   └──────< Transaction >──────┘      (append-only ledger: RECEIPT | CUT | ADJUSTMENT | DAMAGE)
```

* **Product** = a tape SKU (name, SKU, category, width, thickness, brand, standard roll length, purchase/selling price per metre, minimum stock in metres, active flag).
* **Roll** = one physical roll with a unique code (`R000123`), its **own** remaining length, vendor, cost per metre and status `available | depleted | damaged`.
* **Transaction** = never edited, never deleted. Every receipt, cut, adjustment and write-off adds a row with before / after lengths.
* **Product stock is never stored** — it is computed from available rolls. There is no second number that can drift out of sync. (Trade-off in `DECISIONS.md` §4.)

### The cutting workflow (PRD §3 example)

```
Roll R000042   original 100.00 m   remaining 100.00 m
  cut 35 m  ──►  atomic guarded update  ──►  remaining 65.00 m   (same roll, still available)
                                         └─►  Transaction CUT  before 100.00 → after 65.00
  cut 70 m  ──►  rejected: "Cannot cut 70 m – only 65 m is left on roll R000042"
```

## 3. Business rules → where they are enforced

| PRD rule | Implementation |
|---|---|
| Every roll has a unique ID | `Roll.rollCode` unique index, allocated from an atomic counter |
| Each roll's remaining length tracked individually | `Roll.remainingCm` |
| Product bought from multiple vendors | `Roll.vendor` is per roll, not per product |
| Stock updated immediately after every transaction | Roll update happens inside the same request; stock totals are derived on read |
| Cannot cut beyond roll length | `computeCut()` pre-check **and** `remainingCm: { $gte: cut }` guard in the database update |
| Receipts, cuts, adjustments recorded | `Transaction` ledger |
| Damaged stock excluded | Stock aggregation matches `status: 'available'` only |
| ≥ 200 products | Seed generator (`DECISIONS.md` §7) |
| Search & filtering | Name / SKU / brand search, category, stock-level filters, type/date filters on history |
| Validation & error handling | `utils/validate.js` + central error handler returning `{ message, details? }` |

## 4. Repository layout

```
motobond-inventory/
├─ server/                 Express + Mongoose API
│  ├─ src/models/          Product, Roll, Vendor, Transaction, Enquiry, Counter
│  ├─ src/services/        inventory.js  ← all stock-changing logic
│  ├─ src/routes/          products, vendors, rolls, stock, transactions, dashboard, enquiries
│  ├─ src/utils/           rules.js (pure rules), validate.js, dto.js, ApiError.js
│  └─ test/                node:test unit tests for rules.js
├─ client/                 Vite + React SPA (to be built)
├─ README.md  DEPLOYMENT.md  DECISIONS.md  AI_USAGE.md  INTERVIEW_PREP.md
└─ render.yaml             Render blueprint (see DEPLOYMENT.md)
```

## 5. Run it locally

Prerequisites: Node 18+ (20 recommended), a MongoDB (local `mongod` or a free Atlas cluster).

```bash
# API
cd server
cp .env.example .env          # set MONGODB_URI
npm install
npm run seed                  # (once the seed script exists) 200+ products, vendors, rolls, history
npm run dev                   # http://localhost:5000/api/health

# Client (once built)
cd ../client
cp .env.example .env          # VITE_API_URL=http://localhost:5000
npm install
npm run dev                   # http://localhost:5173
```

Run the dependency-free rule tests: `cd server && npm test`.

## 6. API summary

| Method | Path | Notes |
|---|---|---|
| GET | `/api/products` | `search, category, stock=low\|out\|in, status, page, limit` — each item includes `stock {rolls,totalM,value}` |
| GET / POST / PUT | `/api/products[/:id]` | validation; duplicate SKU → 409 |
| PATCH | `/api/products/:id/active` | deactivate / reactivate (no hard delete) |
| GET | `/api/rolls` | `product, status, search` — oldest first (FIFO) |
| POST | `/api/stock/receive` | `productId, vendorId, rollCount, lengthPerRollM, costPerMetre?, invoiceNo?, purchaseDate?` |
| POST | `/api/stock/cut` | `rollId, cutLengthM, jobRef?, note?, performedBy?` → 422 if it exceeds the roll |
| POST | `/api/rolls/:id/adjust` · `/damage` | re-measure a roll · write it off |
| GET | `/api/transactions` | `type, q, product, vendor, from, to, page` + totals received/consumed |
| GET | `/api/dashboard` | totals, low stock, recent movements, 14-day series, top consumed |
| GET / POST / PUT / PATCH | `/api/vendors…` | includes per-vendor purchase history and products bought |
| POST / GET / PATCH | `/api/enquiries` | public form (honeypot protected) · admin list |

Errors are always JSON: `{ "message": "Cannot cut 70 m – only 65 m is left on roll R000042" }` with 400 (bad input), 404, 409 (conflict / duplicate), 422 (business rule), 500.

## 7. Before you submit — checklist

- [ ] `npm run seed` produces ≥ 200 active products and at least 8 products below minimum stock.
- [ ] Cut 35 m from a 100 m roll → 65 m remains; cutting 70 m is refused (UI and API).
- [ ] A damaged roll disappears from available totals; dashboard value drops.
- [ ] Employee and Admin open directly by URL, no login, refresh on a deep link works on Vercel.
- [ ] Forbidden-name check passes (command in `DECISIONS.md` §1).
- [ ] Lighthouse mobile ≥ 90 performance / ≥ 95 SEO on `/`.
- [ ] Deployed links, GitHub repo, and the five markdown files are in the submission.
- [ ] You can explain every file in `INTERVIEW_PREP.md` without reading it.
