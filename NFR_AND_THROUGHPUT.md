# Motobond Industries — System Quality Report

Simple, plain-language summary of: the errors found during the live demo and how they were fixed, every feature/scenario the system supports, how fast it actually is (measured, not guessed), and the tradeoffs made to keep things simple.

> Last verified: locally, with both servers running, MongoDB Atlas connected, 977 seeded rolls across 220 products.

---

## 1. Errors found during the demo — and the fixes

During the live walkthrough, the terminal/browser showed noisy errors. Here is exactly what was wrong and what was changed. All fixes were re-tested afterward (12/12 unit tests still pass, lint is clean, build is clean, browser console is clean).

| # | What was happening | Why it happened | Fix applied |
|---|---|---|---|
| 1 | A bad/mistyped request returned a huge raw HTML page with a full file-path stack trace, instead of a clean error | Express's default behavior when `express.json()` can't parse the request body | Added a small handler that catches bad JSON and returns a clean `message` field instead |
| 2 | Hitting a URL that doesn't exist (typo, old link, wrong method) returned an HTML "Cannot GET/POST ..." page | Express has no built-in JSON 404 page | Added a catch-all route that returns a JSON 404 with the method and URL that was not found |
| 3 | If something unexpected broke inside a request, there was no safety net | No global error-handling middleware existed | Added one final handler that logs the real error on the server and sends the client a clean, generic error message |
| 4 | If the database connection dropped (Wi-Fi blip, laptop sleep, Atlas pause), the error wasn't logged clearly | No listeners on the MongoDB connection events | Added connection `error`, `disconnected`, and `reconnected` listeners that print one clear line instead of a wall of stack traces |
| 5 | A crash in a part of the code not wrapped in try/catch could kill the whole server silently | No top-level safety net for the Node process | Added handlers for unhandled promise rejections and uncaught exceptions so they are logged instead of causing a silent/confusing crash |
| 6 | The dev server (nodemon) sometimes restarted mid-demo for no clear reason, dropping active connections | nodemon was watching the entire project folder, including temporary files | Added a nodemon config so it only watches the actual server source code (server.js, models, utils) |
| 7 | 13 old/duplicate Node and Vite processes were still running in the background from earlier demo restarts, which can cause port conflicts and confusing double-responses | Dev servers were started multiple times across the session without stopping the old ones | Killed all stale processes and restarted cleanly with exactly one backend and one frontend process |
| 8 | `npm run build` printed a CSS warning about `@import` rule ordering | Three different CSS files each had their own `@import` for Google Fonts, and the build merged them in a way that put one after other rules | Combined into a single `@import` at the very top of the main stylesheet and removed the duplicates from the other files |
| 9 | `npm run lint` failed with a React Hooks error about calling state updates inside an effect | The data-loading function was recreated on every render, which newer lint rules flag as risky even though it only ran once | Wrapped the loading function so it has a stable identity, and declared it correctly as the effect's dependency |
| 10 | Browser DevTools flagged the login form: no autocomplete, no id/name, labels not linked to inputs | Form fields were missing standard HTML accessibility attributes | Added id, name, and autocomplete attributes, and linked each label to its input |

**Net result:** 0 console errors, 0 lint errors/warnings, 0 build warnings, 12/12 backend unit tests passing, verified live in the browser end-to-end (login, Employee Portal, Add Stock, Admin Portal).

---

## 2. All features and scenarios covered

### Public website (no login required)
- Home page with hero section, about, products, capabilities, industries, and contact sections
- Link to Employee/Admin login

### Login
- Single username/password check against the server's environment settings
- Wrong credentials give a clear error message, no crash
- Successful login stores a session flag in the browser and redirects to the dashboard
- Visiting the Employee or Admin page directly without logging in automatically redirects to login

### Employee Portal
| Feature | What it does | Edge cases handled |
|---|---|---|
| Overview | Live counts: total rolls, available, low stock, damaged, finished, total remaining length, stock-distribution chart, recent activity | Shows a loading state while data is fetched; shows a friendly message if the backend is unreachable |
| Inventory | Searchable, filterable, paginated list of every roll | Search by roll ID/product/code; filter by status; select-all / bulk select |
| Add Stock | Register new rolls (product, quantity, length, vendor, PO number) | Rejects missing/invalid fields; rejects roll lengths with more than 2 decimal places |
| Tape Cutting | Cut a length off an existing roll | Rejects cutting more than what remains; rejects zero/negative length; race-safe — if two people try to cut the same roll at the same time, only one succeeds and the other gets a clear message instead of corrupting the data |
| Damaged Stock | Mark a roll as damaged with a reason | Damaged/finished rolls can no longer be cut |
| Stock History | Full audit trail of every action | Shown newest-first |
| Archive / Restore / Delete | Move rolls out of the active list, bring them back, or permanently remove them | Bulk actions; confirmation prompt before deleting |

### Admin Portal
| Feature | What it does |
|---|---|
| Overview | Warehouse-wide totals: rolls, products, remaining length, items needing attention |
| Products | All products grouped automatically from roll data, no separate setup needed |
| Vendors | Top vendors ranked by rolls supplied, computed the same way |
| Low Stock | Rolls that need reordering |
| History | Same audit trail as the Employee Portal, so admins see everything employees do |

### Backend API — error scenarios all return clean JSON
- Unknown route: 404 with a clear message
- Malformed request body: 400 with a clear message
- Missing/invalid fields: 400 with a specific message
- Roll not found: 404
- Cutting a damaged/finished roll: 400
- Two people cutting the same roll at once: 409 (conflict), no data corruption
- Unexpected server error: 500 with a safe generic message (the real error only goes to the server log, never to the browser)

---

## 3. Non-Functional Requirements (NFRs) — in plain language

| NFR | Target / Current state | Notes |
|---|---|---|
| Performance | Simple pages load in under 1 second locally; see throughput numbers below | Not yet tested against a production network or on a slow connection |
| Reliability | Server recovers from a dropped DB connection and logs it clearly instead of crashing | A sustained database outage still means the app can't read/write until it reconnects; no offline mode |
| Availability | Single server instance, no automatic failover | If the one backend process crashes, the whole app goes down until it's restarted |
| Security | Login is checked against environment variables, not stored in code; CORS is restricted to one allowed origin in production | Credentials are plain text in the environment file (not hashed); acceptable for a single shared staff login, not acceptable if real per-user accounts are added later |
| Scalability | Fine for a single warehouse (hundreds to a few thousand rolls); the main inventory list has no pagination on the backend, so it sends every roll in one response | At much larger scale (tens of thousands of rolls) this one list would get slow and would need real pagination |
| Maintainability | Clear separation of models, business-rule utilities, and one main server file; React components organized by portal | The main server file is a single large file; fine for this project's size, would need splitting into route files if it grows much more |
| Usability | Clear error messages, loading states, confirmation prompts before destructive actions | No "undo" for delete, only a confirmation prompt |
| Accessibility | Login form now has proper labels, id/name, and autocomplete | The rest of the app (dashboards, tables) hasn't had a full accessibility pass yet |
| Testability | 12 automated unit tests covering the cutting and stock-status business rules | No automated tests yet for the API routes themselves or the React components; this round of testing was done manually/live |
| Observability | Server logs key events (connect, disconnect, reconnect, unexpected errors) to the console | No central log collection or alerting; logs only exist in whichever terminal/host is running the process |

---

## 4. Current throughput (measured, not estimated)

Measured locally against the running backend with the real seeded dataset (977 rolls, using MongoDB Atlas over the internet, not a local database, so these numbers already include real network latency).

| Test | Result |
|---|---|
| Simple health check, 10 requests at once, repeated 5 times | Average 4 ms, worst case 10 ms |
| Full inventory list, one request at a time, 20 requests | Average 183 ms, worst case 443 ms |
| Full inventory list, 10 requests at the exact same time, repeated 5 times | Average 490 ms, worst case 1.06 seconds |
| Size of one full inventory list response | About 414 KB for all 977 rolls, no pagination |

**What this means in plain terms:**
- A single quick check (health check, login) is effectively instant.
- Loading the full inventory list takes under half a second for one user, but slows down noticeably (up to about 1 second) if 10 people load it at the exact same moment, because every request re-downloads the entire ~414 KB list and every one of them queries the database over the internet.
- This is fine for a single warehouse team (a handful of employees using it at once) but would need real pagination and server-side filtering before it could comfortably support dozens of concurrent users or a much larger inventory.

---

## 5. Tradeoffs made (and why)

| Tradeoff | What was chosen | What was given up | Why it was the right call here |
|---|---|---|---|
| One shared login vs. individual user accounts | One username/password for all employees, one for admin | No per-person audit trail; records show that an action happened, not who personally did it | Matches the existing simple system; adding real accounts is a bigger, separate feature |
| No pagination on the inventory list endpoint | Simple, one call gets everything | Slower and larger responses as the dataset grows | Dataset is small enough today (under 1,000 rolls) that this isn't a real problem yet |
| Admin Products and Vendors are computed on the fly from roll data | No new database tables or endpoints needed; reused what already existed | Slightly more work done in the browser instead of the database; can't manage products/vendors independently of rolls | Kept the existing working data model intact instead of a risky rebuild |
| Plain-text credentials in environment variables | Simple to set up and understand | Not secure enough for real individual user accounts | Acceptable for a small internal tool with one shared staff login; would need real password hashing and per-user accounts for a production multi-user rollout |
| Single server instance, no load balancer | Simple to deploy and reason about | No automatic recovery if the one instance crashes | Right-sized for current usage; can be revisited if usage grows |
| Generic error messages sent to the browser, full details only in server logs | Keeps the interface clean and avoids leaking internal details | Slightly harder to debug from the browser alone when something fails | Standard, safer practice; real debugging should use the server logs, not expose them to users |
| Manual/live testing of the interface for this round, instead of full automated end-to-end tests | Faster to verify and demo right now | Future changes could silently break something these manual checks caught today | Automated API and UI tests are a reasonable next investment once the feature set stabilizes |

---

## Summary

Every error seen during the demo had a real, identifiable cause, none were random or unfixable. All ten issues above were fixed and re-verified: the server now answers every request (success or failure) with clean JSON, never a raw HTML error page; the dev tooling no longer restarts unexpectedly; the frontend build and lint are both completely clean; and the login form meets basic accessibility standards. The system is working correctly for its current scale (single warehouse, small staff, about 1,000 rolls); the tradeoffs above are the explicit, deliberate boundaries of that scope, not oversights.
