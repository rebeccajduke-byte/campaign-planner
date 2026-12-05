# Campaign Planner

Turn a business brief into an editable marketing calendar. Enter the business, audience, goal and duration; get every post dated by channel, with a content idea, ready-to-post copy, ad scripts and creative briefs. Drag pieces between days, edit anything, rewrite a single piece with AI, export to CSV.

Built for the Outskill AI Generalist Accelerator hackathon, group 48.

## Run it locally

Requires Node 18 or newer. No installs needed.

```
node server.mjs
```

Open http://localhost:3000. Without an API key it runs in demo mode.

For real AI output, create a file named `.env` in this folder:

```
GEMINI_API_KEY=your-key-from-aistudio.google.com
```

## Deploy

Push to GitHub, import the repo in Vercel (framework preset "Other", output directory `public`), add `GEMINI_API_KEY` under Settings → Environment Variables, redeploy.

## Credits

Design system from the Hallmark skill (MIT, github.com/nutlope/hallmark). AI by Google Gemini.
