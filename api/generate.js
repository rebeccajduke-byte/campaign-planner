// Vercel serverless function: POST /api/generate
// Body: { mode: "campaign", brief } or { mode: "item", brief, item, campaign }
// Needs the GEMINI_API_KEY environment variable (free key from aistudio.google.com).
// Without a key it answers 501 and the front end falls back to demo mode.

// Flash-Lite first: it is the fastest, and a whole campaign is a lot of writing.
const MODELS = [process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.8-flash"].filter(Boolean);
const ENDPOINT = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const ITEM_SHAPE = `{
  "date": "YYYY-MM-DD",
  "channel": one of the brief's channels,
  "format": short label such as "Reel", "Carousel", "Story", "Email", "Search ad", "Blog post", "Video ad",
  "title": short working title (max 8 words),
  "idea": 1-2 sentences on what the piece is and why it works for this audience,
  "copy": the ready-to-post caption / email body / ad copy, written for the channel (40-120 words, include a call to action),
  "adScript": a short script with scene or voice-over lines if the format is video or audio, otherwise an empty string,
  "creativeBrief": {
    "objective": one sentence,
    "keyMessage": one sentence,
    "visuals": 1-2 sentences describing the image or video to make,
    "cta": the call to action,
    "deliverables": e.g. "1080x1920 vertical video, 15s"
  }
}`;

function previousBlock(p) {
  if (!p || !p.name) return "";
  const titles = (p.titles || []).map((t) => `- ${t}`).join("\n");
  return `
This campaign follows on from an earlier one for the same business: "${p.name}"${p.bigIdea ? ` (${p.bigIdea})` : ""}.
Posts in that campaign:
${titles}
Build on it: move the story forward, refer back where it helps, and don't repeat those ideas or titles.
`;
}

function campaignPrompt(b, previous) {
  return `You are a senior marketing strategist. Plan a marketing campaign and return ONLY JSON.

Business: ${b.business}
Brief: ${b.brief}
Target audience: ${b.audience}
Campaign goal: ${b.goal}
Start date: ${b.startDate}
Duration: ${b.weeks} week(s)
Channels: ${b.channels.join(", ")}
Posts per week: about ${b.perWeek}
${previousBlock(previous)}
Rules:
- Return exactly ${b.weeks * b.perWeek} items: ${b.perWeek} per week for ${b.weeks} week(s), spread across the channels on realistic days, all dates between the start date and the end of the campaign.
- Build a story arc: tease and awareness first, then value and proof, then a clear push toward the goal at the end.
- Never invent statistics, testimonials, customer names, awards or prices that were not in the brief.
- Write in plain, specific language for this audience. No hashtag walls, no emoji spam.

Return this JSON shape:
{
  "name": a short campaign name (max 5 words),
  "bigIdea": one sentence,
  "tagline": max 8 words,
  "phases": [{ "name": string, "weeks": string like "Week 1", "focus": one sentence }],
  "items": [ ${ITEM_SHAPE} ]
}`;
}

function itemPrompt(b, item, campaign) {
  return `You are a senior marketing strategist. Rewrite ONE piece of a campaign and return ONLY JSON.

Business: ${b.business}
Brief: ${b.brief}
Audience: ${b.audience}
Goal: ${b.goal}
Campaign: ${campaign?.name || ""} - ${campaign?.bigIdea || ""}

Keep the date "${item.date}" and channel "${item.channel}". Current draft:
${JSON.stringify({ format: item.format, title: item.title, idea: item.idea }, null, 0)}
${item.note ? `The user asked for: ${item.note}` : "Make it fresher and more specific."}

Never invent statistics, testimonials, customer names or prices.
Return this JSON shape: ${ITEM_SHAPE}`;
}

async function callGemini(prompt, key) {
  let lastErr;
  for (const model of MODELS) {
    const send = (thinking) => fetch(ENDPOINT(model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json", temperature: 0.8,
          ...(thinking ? { thinkingConfig: { thinkingLevel: "low" } } : {}),
        },
      }),
    });
    let res = await send(true);
    if (res.status === 400) res = await send(false); // model does not take a thinking level
    if (res.status === 404) { lastErr = new Error(`Model ${model} not found`); continue; }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || `Gemini error ${res.status}`);
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    return JSON.parse(text.replace(/^```json\s*|```$/g, "").trim());
  }
  throw lastErr || new Error("No Gemini model available");
}

function cleanBrief(b = {}) {
  const s = (v, n = 2000) => String(v ?? "").slice(0, n).trim();
  return {
    business: s(b.business, 200),
    brief: s(b.brief),
    audience: s(b.audience, 600),
    goal: s(b.goal, 600),
    startDate: s(b.startDate, 10),
    weeks: Math.min(Math.max(parseInt(b.weeks, 10) || 4, 1), 12),
    perWeek: Math.min(Math.max(parseInt(b.perWeek, 10) || 4, 1), 10),
    channels: (Array.isArray(b.channels) && b.channels.length ? b.channels : ["Instagram"]).map((c) => s(c, 40)).slice(0, 8),
  };
}

function cleanPrevious(p) {
  if (!p || typeof p !== "object" || !p.name) return null;
  const s = (v, n) => String(v ?? "").slice(0, n).trim();
  return {
    name: s(p.name, 200),
    bigIdea: s(p.bigIdea, 600),
    titles: (Array.isArray(p.titles) ? p.titles : []).slice(0, 40).map((t) => s(t, 160)),
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.status(405).json({ error: "POST only" }); return; }
  const key = process.env.GEMINI_API_KEY;
  if (!key) { res.status(501).json({ error: "no-key" }); return; }
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const brief = cleanBrief(body.brief);
    if (!brief.business || !brief.brief) { res.status(400).json({ error: "Business name and brief are required." }); return; }
    const out = body.mode === "item"
      ? await callGemini(itemPrompt(brief, body.item || {}, body.campaign), key)
      : await callGemini(campaignPrompt(brief, cleanPrevious(body.previous)), key);
    res.status(200).json(out);
  } catch (e) {
    res.status(502).json({ error: e.message || "Generation failed" });
  }
}
