# Monthful (formerly Campaign Planner)

Hackathon project for the Outskill AI Generalist Accelerator (EST cohort, **group 48**).
Builder: Rebecca (working solo; teammates may be added later).
Submission deadline: **Sunday, Dec 6, 2026, 10:00 AM Eastern (9:00 AM Central)**. One submission per group, through the hackathon portal's "Submit project" tab.

## Brand

- Name: **Monthful** (chosen by Rebecca on Dec 5; replaced "Campaign Planner"). Line: "A month of marketing, planned in minutes."
- Logo: a rounded calendar page holding a peach full moon (one month, full). Files: `public/logo.svg` (mark, light strokes for dark backgrounds), `public/favicon.svg` (mark on a green tile). In the pages the mark is inline SVG using `currentColor` and `--color-accent`.
- The GitHub repo is still named `campaign-planner`.

## Accounts and saved campaigns (Supabase)

- Supabase project `wijuipamyksrtstaurfz` (in "rebeccajduke-byte's Org"), URL https://wijuipamyksrtstaurfz.supabase.co.
- `public/config.js` holds the project URL and the **publishable** key (safe to be public; never put the secret key in the front end).
- `public/account.js`: email + password sign-up, sign-in, sign-out, password reset, "My campaigns" list (open, two-step delete), autosave of the open campaign 1.2 s after each edit. Without config the account buttons stay hidden and the planner works as before.
- Database: one table, `public.campaigns` (id, user_id, name, brief jsonb, campaign jsonb, created_at, updated_at), row level security so people only see their own rows. Setup script: `supabase-setup.sql` (already run).
- Auth settings: Site URL https://monthful.vercel.app, redirect https://monthful.vercel.app/**. **Email confirmation is OFF** for the hackathon (Supabase's free email sender only sends a few emails an hour). Turn it back on afterwards: Authentication > Sign In / Providers > Confirm email.
- Signed out: campaigns are kept in the browser only, and the plan view says so with a "Sign in to keep it" link. Signing in saves the campaign on screen to the account.

## Plan next month (reuse a brief)

- "Plan next month" (planner top bar and each My campaigns card) and the "Start from a past campaign" dropdown on the brief fill in business, what you sell, audience, channels, weeks and posts per week from an earlier campaign. The goal is left blank and the start date is the day after that campaign ends.
- A "Continuing from <campaign>" note shows on the brief, with "Start fresh instead".
- The earlier campaign's name, big idea and post titles are sent to the AI (`previous` in the request) so the new month builds on it instead of repeating it.
- Signed in, the dropdown lists the 25 most recent saved campaigns; signed out, it offers the campaign kept in this browser.

## Coming soon (not built)

- Performance dashboard: connect TikTok, LinkedIn, Facebook and Instagram to show clicks, reach and engagement per post. Shown as "Coming soon" on the homepage and on My campaigns.

## What it does

A small-business owner enters a brief (business, what they sell, target audience, campaign goal, start date, duration, pieces per week, channels). The app returns an **editable marketing calendar**: every piece dated and assigned to a channel, with a content idea, ready-to-post copy, an ad script (for video formats) and a creative brief. The user can drag pieces between days, edit any field, add or delete pieces, rewrite one piece with AI, filter by channel, export to CSV and print.

## Stack (kept deliberately simple: no build step, no npm installs)

| Part | File | Notes |
| --- | --- | --- |
| Homepage | `public/index.html`, `public/home.css` | Sales page explaining the product; every button goes to `app.html` |
| Planner | `public/app.html` | All planner screens: brief, loading, error, plan, editor drawer |
| Styles | `public/app.css` | Planner styles. Hallmark stamp at the top; imports `tokens-app.css` and `base.css` |
| Design tokens | `public/tokens.css` (homepage), `public/tokens-app.css` (planner), `public/base.css` | Written by Hallmark's scaffold (theme: Squeeze). Same colours and fonts; the planner's type scale is smaller. Change colours and fonts here only |
| Fonts | `public/fonts.css`, `public/fonts/` | Self-hosted Gabarito 800 and Manrope 500/700 (no Google Fonts call) |
| Screenshots | `public/img/` | Real captures of the planner used on the homepage. Re-capture if the planner's look changes |
| App logic | `public/app.js` | Plain JavaScript. Saves the campaign in the browser (localStorage) |
| Demo content | `public/demo.js`, `public/sample.js` | Template campaign when no API key is set; `sample.js` is a hand-written campaign for the bakery example |
| AI endpoint | `api/generate.js` | Vercel serverless function calling Google Gemini |
| Local preview | `server.mjs` | `node server.mjs` → http://localhost:3000 |

## AI

- Provider: Google Gemini REST API, model `gemini-3.8-flash` (fallback `gemini-3.5-flash-lite`; override with `GEMINI_MODEL`).
- Key: environment variable `GEMINI_API_KEY`. On Vercel: Project → Settings → Environment Variables. Locally: a `.env` file with `GEMINI_API_KEY=...` (never commit it; it is in `.gitignore`).
- No key → the endpoint returns 501 and the app switches to demo mode automatically.
- Two modes: `campaign` (whole plan) and `item` (rewrite one piece, with an optional instruction).
- Prompt rules: never invent statistics, testimonials, customer names or prices.

## Design

- Built with the **Hallmark** skill (`.claude/skills/hallmark`, from github.com/nutlope/hallmark).
- Theme **Squeeze** (chosen by Rebecca over Halftone and Sticker after she found the first Solstice design too boxy and plain): rich green background, peach buttons, soft rounded tiles, Gabarito headings over Manrope, one warm-white card per page.
- Homepage: Hallmark Narrative Workflow shape (hero with the real calendar, a big "16" figure band, 4 numbered steps as rounded tiles, one post on the warm-white card, who it's for, close, giant wordmark footer).
- Planner always opens on a **blank brief**. "Show demo" fills the bakery example and loads the hand-written sample campaign. A saved campaign is offered with an "Open it" link, never shown automatically.
- The signature element is the calendar: each week a rounded green tile, posts as warm-white chips you drag between days.
- Before shipping any visual change run: `node .claude/skills/hallmark/scripts/sloplint.mjs public/app.css public/app.html --genre playful --scope app` (planner) and `node .claude/skills/hallmark/scripts/sloplint.mjs public/home.css public/index.html --genre playful` (homepage) and fix every FAIL.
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
