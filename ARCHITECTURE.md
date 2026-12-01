# Motobond Industries — Existing Architecture

> This document reflects the **actual implementation** found in the repository (`server/server.js`, `server/models/Roll.js`, `server/models/History.js`, `client/src/App.jsx`, `client/src/Login.jsx`, `client/src/main.jsx`, `client/src/employee/EmployeeDashboard.jsx`, and both `package.json` files). It supersedes earlier drafts that assumed a larger, undocumented-but-unimplemented data model (Product/Vendor/Transaction/Counter, `/api/dashboard`, `/api/products`, etc.). Those do **not** exist in the current codebase.

## 1. System overview

Motobond Industries Inventory Management System is a MERN application that tracks adhesive-tape stock at the individual physical-roll level.

| Area | Route | Auth | Implemented? |
|---|---|---|---|
| Company website | `/` | None | Yes — full marketing page in `App.jsx` |
| Employee login | `/login` | Credential check | Yes — `Login.jsx` |
| Employee portal | `/employee` | Session-gated | Yes — `EmployeeDashboard.jsx` |
| Admin portal | `/admin` | — | **Not implemented** — no route, component, or API exists |

## 2. High-level architecture

```mermaid
flowchart LR
    Browser["React SPA (Vite)"]
    Home["Home / marketing site"]
    LoginPage["Login page"]
    Employee["Employee dashboard"]
    API["Express API (server.js)"]
    DB[("MongoDB")]

    Browser --> Home
    Browser --> LoginPage
    Browser --> Employee

    LoginPage -->|"POST /api/login"| API
    Employee -->|"REST JSON"| API
    API -->|"Mongoose"| DB
```

## 3. Repository structure (actual)

```text
motobond-industries/
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── eslint.config.js
│   ├── public/
│   │   ├── favicon.svg
│   │   └── icons.svg
│   └── src/
│       ├── main.jsx
│       ├── App.jsx / App.css
│       ├── Login.jsx / Login.css
│       ├── index.css
│       ├── assets/
│       └── employee/
│           ├── EmployeeDashboard.jsx
│           └── EmployeeDashboard.css
├── server/
│   ├── server.js
│   ├── package.json
│   └── models/
│       ├── Roll.js
│       └── History.js
├── package.json            (root — shared frontend deps, no scripts)
├── README (1).md
├── AI_USAGE.md
├── DECISIONS.md
├── DEPLOYMENT.md
├── INTERVIEW_PREP.md(.pdf)
├── Inventory Mgmt PRD.pdf
├── project-files.txt
└── gitignore.txt
```

There is **no** `routes/`, `services/`, `utils/`, `controllers/`, or `test/` directory in `server/`. All backend logic lives inline in [server.js](server/server.js).

## 4. Backend implementation ([server.js](server/server.js))

### Stack

- Express `^5.3.0`
- Mongoose `^9.13.1`
- `cors`, `dotenv`
- No helmet, rate limiter, or logging middleware

### Startup sequence

```mermaid
sequenceDiagram
    participant Boot as server.js
    participant Mongo as MongoDB (MONGO_URI)
    participant Seed as seedInventory()

    Boot->>Mongo: mongoose.connect(process.env.MONGO_URI)
    Mongo-->>Boot: connected
    Boot->>Seed: await seedInventory()
    Seed->>Mongo: Roll.countDocuments()
    alt count === 0
        Seed->>Mongo: Roll.insertMany(initialRolls)
    else count > 0
        Seed-->>Boot: skip (no-op)
    end
    Boot->>Boot: app.listen(process.env.PORT || 5000)
```

**Important:** seeding is **automatic and implicit** — it runs every time the server boots against an empty `rolls` collection. There is **no** `npm run seed` script; `server/package.json` only has a placeholder `test` script.

### Environment variables actually used

| Variable | Used for |
|---|---|
| `MONGO_URI` | Mongoose connection string (not `MONGODB_URI` as described in `DEPLOYMENT.md`) |
| `PORT` | Express listen port (defaults to 5000) |
| `EMPLOYEE_USERNAME` | Plaintext credential check for `/api/login` |
| `EMPLOYEE_PASSWORD` | Plaintext credential check for `/api/login` |

There is no `CLIENT_ORIGIN` variable in use — CORS is wide open (`app.use(cors())` with no options), which contradicts the CORS design described in `DEPLOYMENT.md`.

### Hardcoded product catalogue (backend)

`server.js` defines its **own** local `products` array (4 items: `MB-1001`–`MB-1004`), independent of — but identical in id/sku/name/width to — the one hardcoded in [EmployeeDashboard.jsx](client/src/employee/EmployeeDashboard.jsx). There is no `Product` collection or API; the catalogue is duplicated in two places and must be kept manually in sync.

### API endpoints (actual)

| Method | Path | Purpose | Notes |
|---|---|---|---|
| GET | `/` | Health/status text | Returns a plain string, not JSON; **no `/api/health` endpoint exists** |
| POST | `/api/login` | Employee login | Compares plaintext `username`/`password` against env vars; no hashing, no tokens |
| GET | `/api/rolls` | List active (non-archived) rolls | Sorted by `createdAt` desc |
| GET | `/api/rolls/archived` | List archived rolls | Sorted by `archivedAt` desc |
| POST | `/api/rolls/archive` | Archive rolls by `rollIds[]` | Dedupes IDs, logs to History |
| POST | `/api/rolls/restore` | Restore archived rolls by `rollIds[]` | Logs to History |
| POST | `/api/rolls/delete` | Permanently delete rolls by `rollIds[]` | Hard delete, logs to History |
| POST | `/api/rolls/bulk` | Add new stock (rolls) | Validates against local `products` array |
| PUT | `/api/rolls/:rollId/cut` | Cut tape from a roll | Recomputes `status` from `remainingLength` |
| PUT | `/api/rolls/:rollId/damage` | Mark a roll damaged | Sets `status` + `damageReason` |
| GET | `/api/history` | List all history records | Sorted by `createdAt` desc |

There are **no** endpoints for products, vendors, transactions, dashboard aggregation, or enquiries.

### Business rule: status derivation (cut endpoint)

```javascript
roll.status = roll.remainingLength <= 0
  ? "Finished"
  : roll.remainingLength <= 15
    ? "Low Stock"
    : "Available";
```

- "Low Stock" threshold is a **hardcoded 15 m**, not a per-product configurable minimum.
- Cut validation (`length <= 0 || length > roll.remainingLength`) happens via a standard `findOne` + `save()` — **not** an atomic guarded `findOneAndUpdate`, so concurrent cuts on the same roll are not race-safe.

## 5. Data model (actual)

```mermaid
erDiagram
    ROLL ||--o{ HISTORY : "referenced by rollId"

    ROLL {
        string rollId PK
        string productId
        string productName
        string sku
        string width
        number originalLength
        number remainingLength
        string status "Available | Low Stock | Finished | Damaged"
        string vendor
        string purchaseRef
        string damageReason
        boolean archived
        date archivedAt
        date createdAt
        date updatedAt
    }

    HISTORY {
        string action
        string details
        string rollId
        date createdAt
        date updatedAt
    }
```

There is **no** `Product`, `Vendor`, `Transaction`, `Enquiry`, or `Counter` model. The product catalogue is a hardcoded array duplicated in both `server.js` and `EmployeeDashboard.jsx`.

## 6. Frontend implementation

### Stack

- React `^19`, Vite `^8`, React Router `^7`
- Framer Motion, Lucide React
- Tailwind CSS v4 (`@tailwindcss/vite` plugin configured) and Recharts/Axios listed as dependencies but **not visibly used** in the inspected files (Employee dashboard uses raw `fetch()` and a hand-built SVG donut chart, not Recharts)

### Routing — two competing mechanisms

[main.jsx](client/src/main.jsx) renders **either** `App` or `EmployeeDashboard` directly based on `window.location.pathname`, **before** React Router ever runs:

```javascript
const currentPage = window.location.pathname
createRoot(...).render(
  currentPage === '/employee' ? <EmployeeDashboard /> : <App />
)
```

But [App.jsx](client/src/App.jsx) **also** defines a `BrowserRouter` with its own `/employee` route (`ProtectedDashboard`) that renders `EmployeeDashboard` behind a `sessionStorage` check. Because `main.jsx` intercepts `/employee` first, **App's router never sees that path** — the session-gated `ProtectedDashboard` wrapper in `App.jsx` is effectively dead code. This is a routing inconsistency that should be resolved (pick one mechanism).

### Actual routes reachable via `App.jsx`'s router

| Path | Component | Guard |
|---|---|---|
| `/` | `HomePage` | None |
| `/login` | `Login` | None |
| `/employee` | `ProtectedDashboard` → `EmployeeDashboard` | `sessionStorage.employeeLoggedIn === 'true'` (bypassed by `main.jsx`, see above) |
| `*` | Redirect to `/` | — |

There is no `/admin` route or component anywhere in the client.

### Authentication flow (actual — contradicts "no login" PRD note)

```mermaid
sequenceDiagram
    participant User
    participant Login as Login.jsx
    participant API as POST /api/login
    participant Session as sessionStorage
    participant Dashboard as EmployeeDashboard

    User->>Login: Submit username/password
    Login->>API: fetch('http://localhost:5000/api/login')
    API-->>Login: 200 {success:true} or 401
    Login->>Session: setItem('employeeLoggedIn','true')
    Login->>Dashboard: navigate('/employee')
```

- Credentials are plaintext-compared server-side against `EMPLOYEE_USERNAME`/`EMPLOYEE_PASSWORD`.
- No JWT/session cookie — just a client-side `sessionStorage` flag, which is not a secure authorization boundary (anyone can set it manually in devtools).
- [Login.jsx](client/src/Login.jsx) also hardcodes `http://localhost:5000/api/login`, the same production-URL issue present in [EmployeeDashboard.jsx](client/src/employee/EmployeeDashboard.jsx).

### Employee dashboard — confirmed contract

[EmployeeDashboard.jsx](client/src/employee/EmployeeDashboard.jsx) calls exactly the endpoints implemented in `server.js`:

```text
GET  /api/rolls
GET  /api/history
GET  /api/rolls/archived
POST /api/rolls/bulk
POST /api/rolls/archive
POST /api/rolls/restore
POST /api/rolls/delete
PUT  /api/rolls/:rollId/cut
PUT  /api/rolls/:rollId/damage
```

This contract **matches the backend 1:1** — the earlier concern about an endpoint mismatch is resolved now that the real `server.js` has been inspected.

Roll fields consumed (`rollId`, `productId`, `remainingLength`, `originalLength`, `status`, `productName`, `sku`, `width`) also match the [Roll.js](server/models/Roll.js) schema exactly, including the status enum `Available | Low Stock | Finished | Damaged`.

## 7. Known issues (verified against actual code)

1. **Hardcoded `localhost:5000` API URLs** in both [Login.jsx](client/src/Login.jsx) and [EmployeeDashboard.jsx](client/src/employee/EmployeeDashboard.jsx) — will break in production until sourced from `VITE_API_URL`.
2. **Duplicated product catalogue** in `server.js` and `EmployeeDashboard.jsx` — no single source of truth; adding a product requires editing two files in two different languages/runtimes.
3. **Routing conflict** between `main.jsx`'s pathname check and `App.jsx`'s `BrowserRouter` — the session guard on `/employee` defined in `App.jsx` is bypassed.
4. **Insecure auth** — plaintext credential comparison, no hashing, no token/session expiry, and the "logged in" state is a client-settable `sessionStorage` flag.
5. **No `/api/health` endpoint** — `DEPLOYMENT.md`'s Render health-check instructions reference a path that does not exist; `/` returns plain text, not JSON.
6. **Env var name mismatch** — code uses `MONGO_URI`; documentation (`DEPLOYMENT.md`) references `MONGODB_URI`.
7. **CORS is unrestricted** (`cors()` with no options) — contradicts the `CLIENT_ORIGIN`-based CORS design in the docs.
8. **Non-atomic cut operation** — `findOne` + mutate + `save()` instead of a guarded `findOneAndUpdate`, so two simultaneous cuts on the same roll are not race-safe.
9. **Hardcoded low-stock threshold** (15 m) — not configurable per product.
10. **No Admin portal, Product/Vendor/Transaction models, dashboard aggregation, or enquiries endpoint** exist, despite being described in `DECISIONS.md`/PRD documentation.
11. **No automated tests** — `server/package.json`'s `test` script is a placeholder that exits with an error.
12. **No seed script command** — seeding is implicit and automatic on boot when the `rolls` collection is empty, which differs from the documented `npm run seed` workflow.

## 8. Deployment (documented intent vs. actual code)

| Aspect | Documented (`DEPLOYMENT.md`) | Actual code |
|---|---|---|
| DB env var | `MONGODB_URI` | `MONGO_URI` |
| Health check path | `/api/health` | Not implemented (`/` returns plain text) |
| CORS | `CLIENT_ORIGIN` env-restricted | Open to all origins |
| Seed | Manual `npm run seed` | Automatic on first boot if empty |
| Frontend API URL | `VITE_API_URL` | Hardcoded `http://localhost:5000` in two files |

These gaps must be reconciled before following the existing `DEPLOYMENT.md` procedure as-is.

## 9. Recommended next steps

1. Replace hardcoded `localhost` URLs in `Login.jsx` and `EmployeeDashboard.jsx` with `import.meta.env.VITE_API_URL`.
2. Resolve the `main.jsx` vs. `App.jsx` routing conflict (prefer a single `BrowserRouter`-driven approach).
3. Add a real `/api/health` JSON endpoint and align env var naming (`MONGO_URI` vs `MONGODB_URI`) with `DEPLOYMENT.md`, or update the docs to match the code.
4. Restrict CORS to the deployed frontend origin via `CLIENT_ORIGIN`.
5. Convert the cut endpoint to an atomic guarded `findOneAndUpdate`.
6. Decide whether to keep the simple credential-based login or implement a Product/Vendor/Admin layer as originally scoped in the PRD — current code only supports the simpler Roll/History model.
