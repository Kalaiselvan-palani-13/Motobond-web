# AI_USAGE.md — AI tools and prompts used

PRD §5.5 asks for *"brief documentation of AI tools and prompts used"* and the Notes say AI is allowed **if used effectively, with minimal wasted tokens, and if you understand the code.** This file is honest about all three.

> **Before you submit:** edit this file so it reflects what *you* actually did. The log below is a truthful record of how this codebase was produced; if you change prompts or tools, change the log. Do not paste prompts that contain the forbidden former company name (see `DECISIONS.md` §1).

## 1. Tools

| Tool | Used for |
|---|---|
| **Claude (Anthropic) — Claude Code / chat** | Reading the PRD PDF, designing the data model, writing the Express/Mongoose API, the pure inventory-rule module, and these documents |
| *(add anything else you used: Copilot, ChatGPT, v0, Figma, etc.)* | |

## 2. Workflow (how tokens were kept low)

1. **Read the requirements once, extract the rules.** The PRD was turned into a rule table (`README.md` §3) instead of re-pasting it into every prompt.
2. **Decide the hard problems first, in plain English** — roll-level tracking, race conditions, float errors — *before* generating code (`DECISIONS.md`). Design before code avoids regenerate-and-fix loops.
3. **Pure logic separated from I/O.** `utils/rules.js` has no database, so it can be tested and reviewed in isolation without running the stack.
4. **Generate in vertical slices** (models → service → routes → UI), reviewing each, rather than one giant "build everything" request.
5. **Targeted fixes, not regeneration.** Bugs were fixed with small edits to the failing file, never by re-prompting for the whole app.
6. **Verify instead of trusting.** Syntax checks, unit tests on the rule module, and the manual checklist in `README.md` §7.

## 3. Prompt log (representative)

Prompts are summarised; the intent and the constraint they added is what matters.

| # | Prompt (summary) | Result | What I checked / changed |
|---|---|---|---|
| 1 | "Here is the PRD. Complete the project, host on Render/Vercel, and give markdown files to help get the job." | Project plan, backend scaffold | Confirmed every PRD bullet maps to a feature (`README.md` §3) |
| 2 | "Design the roll-level inventory model. A cut must update the same roll; a roll cannot go below zero; damaged stock must not count." | `Product / Roll / Transaction` model, derived stock | Reasoned through the 100 m → cut 35 → 65 m example by hand |
| 3 | "Make cutting safe when two users cut the same roll at once." | Guarded atomic `findOneAndUpdate` with `$gte` | Wrote down residual non-atomic gaps (`DECISIONS.md` §2) rather than claiming perfection |
| 4 | "Avoid floating point errors in lengths and value." | Integer-centimetre storage, `toCm` rejecting >2 decimals | Unit tests in `server/test/rules.test.js` (incl. 1000 × 0.1 m cuts leaving exactly 0) |
| 5 | "List every ambiguity in the PRD and choose a defensible default for each." | 15-row table (`DECISIONS.md` §5) | Edited defaults I disagreed with (e.g. value uses purchase cost) |
| 6 | "Explain SEO limits of a React SPA and what to do." | SEO table + pre-render option (`DECISIONS.md` §8) | Verified claims about social-scraper behaviour before keeping them |
| 7 | "Premium B2B theme and tasteful animations, accessible." | Design tokens and motion spec (`DECISIONS.md` §9) | Constrained to `transform`/`opacity` and `prefers-reduced-motion` |
| 8 | "Write README, DEPLOYMENT, DECISIONS, AI_USAGE, INTERVIEW_PREP." | These five files | Cross-checked env var names against the code |

## 4. What AI got wrong or could not do (and how it was handled)

* **It cannot deploy for you.** Hosting needs your own Atlas, Render and Vercel accounts; `DEPLOYMENT.md` is the procedure.
* **Could not run the stack in its sandbox** (no package install, no database), so the backend was syntax-checked and its pure rules unit-tested, but the full flow must be verified by you with the checklist.
* **Over-engineering temptation.** Early designs suggested auth, microservices and a state-management library; the PRD explicitly removes auth and rewards simplicity, so they were rejected.
* **Library API drift.** Mongoose aggregation-pipeline updates differ between versions; the design avoids them (integer cm + `$inc`) instead of depending on version behaviour.
* **Plausible-sounding SEO claims** (e.g. "React Helmet makes OG tags work for social sharing") are false for non-JS scrapers — corrected in `DECISIONS.md` §8.

## 5. Statement of understanding

I can explain each module (`INTERVIEW_PREP.md`), change a business rule without AI help, and reproduce the cut-safety argument on a whiteboard. AI accelerated typing and structure; the decisions in `DECISIONS.md` are mine to defend.
