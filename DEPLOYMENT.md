# DEPLOYMENT.md — MongoDB Atlas + Render + Vercel

Total time ≈ 30–40 minutes. All three have free tiers. Do the steps in this order — each one produces a value the next needs.

```
1. Atlas  → MONGODB_URI
2. Render → API URL        (needs MONGODB_URI)
3. Vercel → website URL    (needs API URL)
4. Render → set CLIENT_ORIGIN to the Vercel URL   (closes the CORS loop)
```

---

## 0. Prepare the repo

```bash
cd motobond-inventory
git init && git add . && git commit -m "Motobond Industries inventory system"
# create an empty repo on GitHub (any name that does not contain the forbidden former company name), then:
git remote add origin https://github.com/<you>/motobond-inventory.git
git push -u origin main
```

Run the forbidden-name check (`DECISIONS.md` §1) **before** the first push — history is permanent.

## 1. MongoDB Atlas (database)

1. Create an account at mongodb.com/atlas → **Create** a free **M0** cluster (pick the region closest to your Render region, e.g. Singapore for Render Singapore).
2. **Database Access** → Add user, username `motobond`, a long random password (avoid `@ : / ?` characters or URL-encode them).
3. **Network Access** → Add IP `0.0.0.0/0`. (Render's free tier has no fixed outbound IP. Trade-off: protected only by the password. Say so in the interview.)
4. **Connect → Drivers** → copy the string and add the database name:
   `mongodb+srv://motobond:<password>@cluster0.xxxxx.mongodb.net/motobond_inventory?retryWrites=true&w=majority`
5. **Seed the data once, from your laptop:**
   ```bash
   cd server && npm install
   MONGODB_URI="<the string above>" npm run seed
   ```
   (Windows PowerShell: `$env:MONGODB_URI="..."; npm run seed`.) Check Atlas → Browse Collections: `products` has ≥ 200 documents.

## 2. Render (API)

**Option A — Blueprint:** the repo contains `render.yaml`; Render → **New → Blueprint** → select the repo.

**Option B — manual:** Render → **New → Web Service** → connect the repo, then:

| Field | Value |
|---|---|
| Root Directory | `server` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance type | Free |
| Health Check Path | `/api/health` |

**Environment variables**

| Key | Value |
|---|---|
| `MONGODB_URI` | the Atlas string from step 1 |
| `CLIENT_ORIGIN` | *(set after step 3)* e.g. `https://motobond-industries.vercel.app` |
| `NODE_VERSION` | `20` |

Deploy, then open `https://<service>.onrender.com/api/health` → `{"status":"ok"}`, and `/api/products?limit=3` → JSON with products.

> **Cold starts:** a free Render service sleeps after ~15 minutes. The first request after that takes 30–60 s. Open the API URL a minute before a demo or interview, and write this in your submission note so a slow first load is not mistaken for a bug.

## 3. Vercel (website + both portals)

1. Vercel → **Add New → Project** → import the repo.
2. **Root Directory:** `client`. Framework preset: **Vite** (build `npm run build`, output `dist`).
3. **Environment Variables:**

   | Key | Value |
   |---|---|
   | `VITE_API_URL` | `https://<service>.onrender.com` (no trailing slash, no `/api`) |
   | `VITE_GA_ID` | your GA4 id `G-XXXXXXXXXX` (optional, add after creating the property) |
   | `VITE_SITE_URL` | the final site URL (used for canonical / OG tags) |

4. Deploy. `client/vercel.json` must contain the SPA fallback so deep links survive a refresh:
   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
   ```
   (Vercel serves real files such as `sitemap.xml`, `robots.txt` first, then applies the rewrite.)
5. Optional: rename the project / domain to something like `motobond-industries`.

> `VITE_*` variables are baked in **at build time**. If you change one, **redeploy**.

## 4. Close the CORS loop

Render → service → Environment → set `CLIENT_ORIGIN` to the exact Vercel URL (`https://…vercel.app`, no trailing slash). Multiple origins: comma-separated (add the custom domain too). Render redeploys automatically.

## 5. Smoke test the live site (5 minutes)

| Check | Expected |
|---|---|
| `/` loads, animations play, nav links work | ✔ |
| `/employee` and `/admin` open **directly with no login** | ✔ |
| Refresh on `/admin/vendors` | page loads (not a 404) |
| Inventory search "foam" | filtered products with roll counts and metres |
| Cut 35 m from a 100 m roll | remaining 65 m shown |
| Cut more than remains | clear error, nothing changes |
| Receive 3 rolls × 50 m | stock rises, history shows 3 receipts |
| Mark a roll damaged | totals fall, dashboard value falls |
| Admin dashboard | 4 totals, low-stock list, recent movements |
| Contact form | success message; enquiry visible in `/admin/enquiries` |
| `/sitemap.xml`, `/robots.txt` | served as text/XML, not the app shell |
| View source of `/` | title, description, OG tags, JSON-LD present; forbidden-name check clean |

## 6. SEO / analytics hookup (PRD §6.4)

* **Google Analytics 4:** create a property → copy the Measurement ID → set `VITE_GA_ID` in Vercel → redeploy. Verify in GA **Realtime**.
* **Search Console:** add the site as a *URL-prefix* property → verify with the **HTML file** method (drop the file into `client/public/`, redeploy) or DNS TXT. → submit `https://<site>/sitemap.xml`. Use **URL Inspection → Test live URL → View rendered HTML** to prove Google sees the meta tags on a client-rendered page.
* Update `public/sitemap.xml` and `public/robots.txt` to the real domain before the final deploy.
* Run **Lighthouse** (mobile) on `/`. Target: Performance ≥ 90, SEO ≥ 95, Accessibility ≥ 90.

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Browser console: CORS error | `CLIENT_ORIGIN` missing / wrong / trailing slash | Fix on Render, wait for redeploy |
| Every API call hangs ~40 s once | Render cold start | Expected on free tier; retry |
| `MongooseServerSelectionError` in Render logs | Atlas IP allow-list, wrong password, or special characters in password | Allow `0.0.0.0/0`; URL-encode the password |
| Site calls `localhost:5000` | `VITE_API_URL` not set at build time | Set it in Vercel, **redeploy** |
| 404 on refresh of `/admin/...` | missing `vercel.json` rewrite | Add it, redeploy |
| Empty inventory | seed not run on the Atlas DB | Run step 1.5 |
| Blank page after deploy | build error | Vercel → Deployments → build logs |
| `duplicate key` on seed | old data | seed script wipes first; confirm the URI points at the right database |

## 8. What to put in the submission

* GitHub repository URL.
* Live links: website `/`, `/employee`, `/admin`, and the API health URL.
* A line: *"Backend is on Render's free tier; the first request after idle can take up to a minute."*
* The five markdown files (they are in the repo root).
* Database: the seed script is the "database with sample data" deliverable; optionally also `mongodump --uri "<atlas>" --archive=motobond.archive --gzip` and include the archive.
