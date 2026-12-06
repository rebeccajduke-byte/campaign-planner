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

- **Redesigned Dec 6, 2026** (requested by Ben) with the taste-skill design rules: light green page ground (team feedback: white cards should stand out; was warm paper), stronger green and peach, hero post on a green stage, "in minutes." highlighted, Monthful green for buttons and bands, peach (the moon) as the highlight, Gabarito headings over Manrope. Replaces the all-green Hallmark "Squeeze" look; tokens live in `public/tokens.css` (the planner adds a tighter type scale in `tokens-app.css`).
- Pages (round 3, Ben: "each tab opens its own page"): `index.html` (hero with a live post, the "16 posts" card with channel icon tiles, who it's for, a green "Plan your next campaign" card), `how-it-works.html` (the four steps as a swipeable carousel: tabs, arrows, arrow keys) and `example.html` (one example post with a working Copy button). The header menu links to these pages and "Sample campaign" opens `app.html?demo=1`; the current page is highlighted. All share `home.css`, `home.js` and the one-row footer. Core lines kept word for word. Swept with Hallmark's sloplint: 0 FAIL.
- Planner: the brief is split into three numbered groups. After building, the plan opens on **Ready to post**: every post as a card with its copy and a one-click **Copy post** button (plus ad script and creative brief), grouped by week. Calendar and List tabs are unchanged in behaviour.
- Sharing and polish (Dec 6): every page has share tags with an absolute `img/og.jpg` (1200x630, made from the hero), canonical URL, `apple-touch-icon.png`, and a branded `404.html` (Vercel serves it for unknown paths; links are root-absolute). `server.mjs` serves 404.html locally too. Re-make og.jpg if the hero changes.
- `app.html?demo=1` opens the finished bakery sample straight away (used by "See a sample campaign" links).
- Channel icons: `public/icons/` (real brand marks from the taste-skill icon set; Email and Blog are line glyphs). Product names and logos are trademarks of their owners (said in the footer).
- Screenshots on the homepage (`public/img/brief.jpg`, `calendar.jpg`, `list.jpg` = Ready to post) were re-captured from the new planner. Re-capture if the planner's look changes. `editor.jpg` is the editor drawer (carousel step 3).
- Rules kept: all colours and fonts through tokens; no `transition: all`; every control has `:focus-visible`; no tracked-caps labels; no invented numbers or testimonials.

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
