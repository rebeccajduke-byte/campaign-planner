// Demo mode: builds a campaign from the brief with templates, no AI call.
// Used when no GEMINI_API_KEY is set, or when the user picks "Use demo content".
(function () {
  const FORMATS = {
    Instagram: ["Reel", "Carousel", "Story", "Photo post"],
    Facebook: ["Video post", "Photo post", "Event post"],
    TikTok: ["Short video", "Duet / trend video"],
    LinkedIn: ["Article post", "Document carousel"],
    Email: ["Newsletter", "Announcement email"],
    "Google Ads": ["Search ad", "Display ad"],
    YouTube: ["Short", "Pre-roll ad"],
    Blog: ["Blog post", "How-to guide"],
  };
  const VIDEO = /reel|video|short|pre-roll|tiktok|duet/i;

  const PHASES = [
    { name: "Tease", focus: "Spark curiosity and get the audience paying attention." },
    { name: "Show the value", focus: "Show what the business does and why it matters to this audience." },
    { name: "Build trust", focus: "Behind the scenes, how it works and answers to common questions." },
    { name: "Push to act", focus: "Clear offer, deadline and a direct call to action toward the goal." },
  ];

  const ANGLES = [
    ["Meet {biz}", "Introduce {biz} in one line and the one thing that sets it apart."],
    ["Behind the scenes", "Show the people and the process behind {biz}. Real hands, real place."],
    ["The problem we solve", "Name the frustration {aud} have and show how {biz} fixes it."],
    ["Three things to know", "A quick list of the three facts {aud} should know before they decide."],
    ["Your questions, answered", "Answer the most common question people ask about {biz}."],
    ["A day with {biz}", "Follow a single day, start to finish, in short clips."],
    ["Why now", "Explain why this is the right moment to act, tied to the goal."],
    ["How it works", "Walk through the steps from first visit to happy customer."],
    ["Pick your favorite", "Invite the audience to vote or comment, to build engagement."],
    ["Last call", "Remind people of the goal and the deadline with one clear action."],
  ];

  function fill(s, b) {
    return s.replaceAll("{biz}", b.business).replaceAll("{aud}", shortAud(b.audience)).replaceAll("{goal}", lower(b.goal));
  }
  const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s).replace(/\.$/, "");
  const shortAud = (s) => lower((s || "your customers").split(/[.;]/)[0]);

  function addDays(iso, n) {
    const d = new Date(iso + "T12:00:00");
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function build(b) {
    const items = [];
    const total = b.weeks * b.perWeek;
    const offsets = spread(b.perWeek);
    let k = 0;
    for (let w = 0; w < b.weeks; w++) {
      const phase = Math.min(PHASES.length - 1, Math.floor((w / b.weeks) * PHASES.length));
      for (let i = 0; i < b.perWeek; i++, k++) {
        const ch = b.channels[k % b.channels.length];
        const fmts = FORMATS[ch] || ["Post"];
        const format = fmts[(k + w) % fmts.length];
        const isLast = k === total - 1;
        const angle = isLast ? ANGLES[9] : ANGLES[(phase * 2 + i + w) % 9];
        const title = fill(angle[0], b);
        const idea = fill(angle[1], b) + ` Built for ${ch}.`;
        const cta = phase >= 3 ? lower(b.goal) : "Follow along for more";
        items.push({
          id: crypto.randomUUID(),
          date: addDays(b.startDate, w * 7 + offsets[i]),
          channel: ch,
          format,
          title,
          idea,
          copy: `${title}.\n\n${fill(angle[1], b)}\n\nWe made ${b.business} for ${shortAud(b.audience)}. ${b.brief.split(/(?<=\.)\s/)[0]}\n\n${phase >= 3 ? "Don't miss it: " + lower(b.goal) + "." : "Stay tuned, there's more coming."}`,
          adScript: VIDEO.test(format + " " + ch)
            ? `Scene 1 (0-3s): Close-up hook. On-screen text: "${title}"\nScene 2 (3-9s): Show ${b.business} in action. Voice-over: "${fill(angle[1], b)}"\nScene 3 (9-15s): Logo and call to action. Voice-over: "${phase >= 3 ? cap(lower(b.goal)) : "Follow " + b.business + " to see what's next"}."`
            : "",
          creativeBrief: {
            objective: `${PHASES[phase].focus}`,
            keyMessage: fill(angle[1], b),
            visuals: VIDEO.test(format) ? "Vertical video, natural light, real people and the real product. Text overlays in the brand colors." : "One strong photo of the product or the people, plenty of space for a short headline.",
            cta: cap(cta),
            deliverables: VIDEO.test(format) ? "1080x1920 vertical video, 15 seconds" : ch === "Email" ? "Email header 600x300 and body copy" : "1080x1350 image",
          },
        });
      }
    }
    const phaseCount = Math.min(PHASES.length, b.weeks);
    const phases = [];
    for (let p = 0; p < phaseCount; p++) {
      const ws = Math.floor((p / phaseCount) * b.weeks) + 1;
      const we = Math.floor(((p + 1) / phaseCount) * b.weeks);
      const P = PHASES[Math.min(PHASES.length - 1, Math.floor((p / phaseCount) * PHASES.length))];
      phases.push({ name: P.name, weeks: ws === we ? `Week ${ws}` : `Weeks ${ws} to ${we}`, focus: P.focus });
    }
    return {
      name: `${b.business} campaign`,
      bigIdea: `Show ${shortAud(b.audience)} what ${b.business} is really like, then give them one clear reason to act: ${lower(b.goal)}.`,
      tagline: "Demo content. Add a Gemini key for custom copy.",
      phases,
      items,
    };
  }
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

  function spread(n) {
    const patterns = { 1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 2, 3, 5], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
    if (patterns[n]) return patterns[n];
    return Array.from({ length: n }, (_, i) => i % 7);
  }

  function rewrite(b, item, note) {
    const pool = ANGLES.filter((a) => fill(a[0], b) !== item.title);
    const a = pool[Math.floor(Math.random() * pool.length)];
    const fresh = build({ ...b, weeks: 1, perWeek: 1, channels: [item.channel], startDate: item.date }).items[0];
    return { ...fresh, id: item.id, date: item.date, title: fill(a[0], b), idea: fill(a[1], b) + (note ? ` (Asked for: ${note}.)` : "") };
  }

  window.CampaignDemo = { build, rewrite };
})();
