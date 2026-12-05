# Campaign Planner

Hackathon project for the Outskill AI Generalist Accelerator (EST cohort, **group 48**).
Builder: Rebecca (working solo; teammates may be added later).
Submission deadline: **Sunday, Dec 6, 2026, 10:00 AM Eastern (9:00 AM Central)**. One submission per group, through the hackathon portal's "Submit project" tab.

## What it does

A small-business owner enters a brief (business, what they sell, target audience, campaign goal, start date, duration, pieces per week, channels). The app returns an **editable marketing calendar**: every piece dated and assigned to a channel, with a content idea, ready-to-post copy, an ad script (for video formats) and a creative brief. The user can drag pieces between days, edit any field, add or delete pieces, rewrite one piece with AI, filter by channel, export to CSV and print.

## Stack (kept deliberately simple: no build step, no npm installs)

| Part | File | Notes |
| --- | --- | --- |
| Page | `public/index.html` | All screens: brief, loading, error, plan, editor drawer |
| Styles | `public/app.css` | Hallmark stamp at the top; imports `tokens.css` and `base.css` |
| Design tokens | `public/tokens.css`, `public/base.css` | Written by Hallmark's scaffold (theme: Solstice). Change colours and fonts here only |
| App logic | `public/app.js` | Plain JavaScript. Saves the campaign in the browser (localStorage) |
| Demo content | `public/demo.js` | Template campaign used when no API key is set |
| AI endpoint | `api/generate.js` | Vercel serverless function calling Google Gemini |
| Local preview | `server.mjs` | `node server.mjs` → http://localhost:3000 |

## AI

- Provider: Google Gemini REST API, model `gemini-3.8-flash` (fallback `gemini-3.5-flash-lite`; override with `GEMINI_MODEL`).
- Key: environment variable `GEMINI_API_KEY`. On Vercel: Project → Settings → Environment Variables. Locally: a `.env` file with `GEMINI_API_KEY=...` (never commit it; it is in `.gitignore`).
- No key → the endpoint returns 501 and the app switches to demo mode automatically.
- Two modes: `campaign` (whole plan) and `item` (rewrite one piece, with an optional instruction).
- Prompt rules: never invent statistics, testimonials, customer names or prices.

## Design

- Built with the **Hallmark** skill (`.claude/skills/hallmark`, from github.com/nutlope/hallmark), app-screen scope, theme **Solstice** (cream paper, brown ink, Yeseva One + Archivo, one vermilion accent, gold hairlines).
- The signature element is the calendar: weeks as ruled rows, dated pieces you drag between days.
- Before shipping any visual change run: `node .claude/skills/hallmark/scripts/sloplint.mjs public/app.css public/index.html --genre editorial --scope app` and fix every FAIL.
- Hallmark Floor rules that matter here: all colours and fonts through tokens; no `transition: all`; every control has `:focus-visible`; no tracked-caps labels; no invented numbers or testimonials.

## Ship it (the Day 10 pipeline: build → GitHub → Vercel)

1. Push this folder to a GitHub repo (`campaign-planner`).
2. Vercel → Add New Project → import the repo. Framework preset: **Other**. No build command. Output directory: `public`.
3. Add `GEMINI_API_KEY` in Vercel environment variables, then redeploy.
4. Change a word, push, and Vercel redeploys in about a minute.

## Folder structure

```
Hackathon/                      ← Desktop folder (OneDrive)
├── campaign-planner/           ← the app (this folder, push this to GitHub)
│   ├── CLAUDE.md
│   ├── README.md
│   ├── api/generate.js
│   ├── public/                 ← everything the browser loads
│   ├── server.mjs
│   └── .claude/skills/hallmark/
├── AIAP _ Pitch Deck Template.pptx
└── Day*-Transcript*.txt        ← class transcripts (reference)
```

## Pitch deck (do last)

Template: `../AIAP _ Pitch Deck Template.pptx`. Slides: group number + title, team, one-line problem statement with 3 supporting points, product demo screenshots, Loom video link, thank you.

## Working rules

- Keep it dependency-free unless there is a strong reason.
- Test both demo mode and AI mode before pushing.
- Plain-English commit messages.
