// Monthful front end. Plain JavaScript, no build step.
(function () {
  const CHANNELS = ["Instagram", "Facebook", "TikTok", "LinkedIn", "Email", "Google Ads", "YouTube", "Blog"];
  const DEFAULT_CHANNELS = ["Instagram", "Facebook", "Email"];
  const STORE = "campaign-planner:v1";
  const ICONS = { Instagram: "instagram", Facebook: "facebook", TikTok: "tiktok", LinkedIn: "linkedin", Email: "email", "Google Ads": "google-ads", YouTube: "youtube", Blog: "blog" };
  const icon = (ch, size = 20) => ICONS[ch] ? `<img class="ch-ic" src="icons/${ICONS[ch]}.svg" alt="" width="${size}" height="${size}">` : `<span class="ch-ic ch-ic--none" aria-hidden="true"></span>`;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  let state = load() || { brief: null, campaign: null };
  let steps = { weeks: 4, perWeek: 4 };
  let aiAvailable = null; // null = unknown, true/false after first call
  let activeId = null;
  let filter = new Set();
  let lastDeleted = null;
  let continuation = null; // summary of the campaign this one follows on from
  let reuseRows = [];

  // ---------- Storage ----------
  function load() { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } }
  function store() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* storage full or blocked */ } }
  function save() { store(); if (window.Account) window.Account.changed(state); }

  // ---------- Views ----------
  function show(view) {
    ["brief", "loading", "error", "plan", "campaigns"].forEach((v) => ($("#view-" + v).hidden = v !== view));
    $$("[data-needs-plan]").forEach((b) => (b.hidden = view !== "plan"));
    window.scrollTo({ top: 0 });
  }
  function setMode() {
    $("#mode").textContent = aiAvailable === false ? "Demo mode, no AI key set" : aiAvailable ? "AI by Gemini" : "";
  }

  // ---------- Brief form ----------
  function renderChannels(selected) {
    $("#channels").innerHTML = CHANNELS.map((c) =>
      `<label class="chip"><input type="checkbox" name="channels" value="${c}" ${selected.includes(c) ? "checked" : ""}><span>${icon(c, 18)}${c}</span></label>`).join("");
  }
  function setStep(key, val) {
    const lim = key === "weeks" ? [1, 12] : [1, 7];
    steps[key] = Math.min(lim[1], Math.max(lim[0], val));
    $("#o-weeks").textContent = steps.weeks + (steps.weeks === 1 ? " week" : " weeks");
    $("#o-per").textContent = steps.perWeek;
    $$("[data-step]").forEach((b) => {
      const k = b.dataset.step, d = +b.dataset.dir, l = k === "weeks" ? [1, 12] : [1, 7];
      b.disabled = d < 0 ? steps[k] <= l[0] : steps[k] >= l[1];
    });
  }
  function fillForm(b) {
    const f = $("#brief-form");
    f.business.value = b?.business || "";
    f.brief.value = b?.brief || "";
    f.audience.value = b?.audience || "";
    f.goal.value = b?.goal || "";
    f.startDate.value = b?.startDate || nextMonday();
    setStep("weeks", b?.weeks || 4);
    setStep("perWeek", b?.perWeek || 4);
    renderChannels(b?.channels || DEFAULT_CHANNELS);
  }
  function readForm() {
    const f = $("#brief-form");
    return {
      business: f.business.value.trim(),
      brief: f.brief.value.trim(),
      audience: f.audience.value.trim(),
      goal: f.goal.value.trim(),
      startDate: f.startDate.value || nextMonday(),
      weeks: steps.weeks,
      perWeek: steps.perWeek,
      channels: $$("input[name=channels]:checked").map((i) => i.value),
    };
  }
  function validate(b) {
    const f = $("#brief-form");
    const missing = [];
    [["business", "business name"], ["brief", "what you sell"], ["audience", "target audience"], ["goal", "campaign goal"]].forEach(([k, label]) => {
      const bad = !b[k];
      f[k].setAttribute("aria-invalid", bad ? "true" : "false");
      if (bad) missing.push(label);
    });
    if (!b.channels.length) missing.push("at least one channel");
    const err = $("#form-error");
    err.hidden = !missing.length;
    err.textContent = missing.length ? "Still needed: " + missing.join(", ") + "." : "";
    if (missing.length) (f.querySelector("[aria-invalid=true]") || f.business).focus();
    return !missing.length;
  }

  // ---------- Generation ----------
  async function generate(brief, forceDemo = false) {
    state.brief = brief; save();
    show("loading");
    $("#loading-note").textContent = forceDemo
      ? "Building demo content from your brief."
      : "Planning the arc, dating every post and writing the copy. This usually takes 20 to 60 seconds.";
    let campaign;
    try {
      if (forceDemo || aiAvailable === false) throw Object.assign(new Error("demo"), { demo: true });
      const res = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "campaign", brief, previous: continuation }) })
        .catch(() => { aiAvailable = false; throw Object.assign(new Error("demo"), { demo: true }); }); // opened as a file, no server
      if (res.status === 501 || res.status === 404 || res.status === 405) { aiAvailable = false; throw Object.assign(new Error("demo"), { demo: true }); }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The AI service returned an error.");
      aiAvailable = true;
      campaign = normalize(data);
      if (!campaign.items.length) throw new Error("The AI answered, but without any calendar items.");
    } catch (e) {
      if (!e.demo) { showError(e.message); return; }
      await wait(700);
      const S = window.CampaignSample;
      campaign = normalize(S && brief.business === S.business ? S.build(brief) : window.CampaignDemo.build(brief));
    }
    setMode();
    state.campaign = campaign; state.cloudId = null; save();
    continuation = null;
    filter = new Set();
    renderPlan(); show("plan");
  }
  function showError(msg) {
    $("#error-msg").textContent = msg + " Your brief is saved. Try again, or use demo content to keep going.";
    show("error");
  }
  function normalize(c) {
    const items = (Array.isArray(c.items) ? c.items : []).map((it) => ({
      id: it.id || crypto.randomUUID(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(it.date) ? it.date : state.brief.startDate,
      channel: it.channel || state.brief.channels[0],
      format: it.format || "Post",
      title: it.title || "Untitled post",
      idea: it.idea || "",
      copy: it.copy || "",
      adScript: it.adScript || "",
      creativeBrief: { objective: "", keyMessage: "", visuals: "", cta: "", deliverables: "", ...(it.creativeBrief || {}) },
    }));
    return { name: c.name || "Untitled campaign", bigIdea: c.bigIdea || "", tagline: c.tagline || "", phases: Array.isArray(c.phases) ? c.phases : [], items };
  }

  // ---------- Plan rendering ----------
  function channelIndex(ch) { const i = state.brief.channels.indexOf(ch); return i < 0 ? CHANNELS.indexOf(ch) % 8 : i % 8; }
  function visible(it) { return !filter.size || filter.has(it.channel); }
  function renderPlan() {
    const c = state.campaign;
    $$("[data-bind]").forEach((el) => (el.textContent = c[el.dataset.bind] || ""));
    $("#phases").innerHTML = c.phases.map((p) => `<li><span class="small">${esc(p.weeks || "")}</span><h3>${esc(p.name || "")}</h3><p>${esc(p.focus || "")}</p></li>`).join("");
    const chans = [...new Set([...state.brief.channels, ...c.items.map((i) => i.channel)])];
    $("#filters").innerHTML = chans.map((ch) => `<label class="chip"><input type="checkbox" value="${esc(ch)}" ${filter.has(ch) ? "checked" : ""}><span>${icon(ch, 16)}${esc(ch)}</span></label>`).join("");
    renderCalendar(); renderList(); selectTab("posts");
  }
  function renderCalendar() {
    const c = state.campaign, b = state.brief;
    const start = mondayOf(b.startDate);
    const end = addDays(b.startDate, b.weeks * 7 - 1);
    const lastItem = c.items.reduce((m, i) => (i.date > m ? i.date : m), end);
    const weeks = Math.max(1, Math.ceil((daysBetween(start, lastItem) + 1) / 7));
    const today = iso(new Date());
    const byDate = groupBy(c.items.filter(visible), "date");
    let html = "";
    for (let w = 0; w < weeks; w++) {
      const ws = addDays(start, w * 7), we = addDays(ws, 6);
      html += `<section class="week" aria-label="Week ${w + 1}"><div class="week__head"><h3>Week ${w + 1}</h3><span class="small">${fmt(ws, { month: "short", day: "numeric" })} to ${fmt(we, { month: "short", day: "numeric" })}</span></div><div class="days">`;
      for (let d = 0; d < 7; d++) {
        const day = addDays(ws, d);
        const out = day < b.startDate || day > end;
        const pieces = (byDate[day] || []).sort((a, z) => a.channel.localeCompare(z.channel));
        html += `<div class="day${out ? " day--out" : ""}${day === today ? " day--today" : ""}" data-date="${day}">
          <div class="day__top"><span class="day__num">${fmt(day, { weekday: "short", day: "numeric" })}</span><button class="day__add" data-add="${day}" aria-label="Add a post on ${fmt(day, { weekday: "long", month: "long", day: "numeric" })}">+</button></div>
          ${pieces.map(pieceHTML).join("")}
        </div>`;
      }
      html += `</div></section>`;
    }
    if (!c.items.length) html = `<div class="empty well"><h2>No posts yet</h2><p>Use the + on any day to add one, or start a new campaign.</p></div>` + html;
    $("#panel-cal").innerHTML = html;
    const n = c.items.filter(visible).length;
    $("#count").textContent = `${n} ${n === 1 ? "post" : "posts"}`;
  }
  function pieceHTML(it) {
    return `<button class="piece${it.id === activeId ? " is-active" : ""}" draggable="true" data-id="${it.id}" data-ch="${channelIndex(it.channel)}">
      <span class="piece__channel">${icon(it.channel, 16)}${esc(it.channel)}, ${esc(it.format)}</span>
      <span class="piece__title">${esc(it.title)}</span></button>`;
  }
  function renderList() {
    const rows = [...state.campaign.items].filter(visible).sort((a, b) => a.date.localeCompare(b.date));
    $("#list-body").innerHTML = rows.length
      ? rows.map((it) => `<tr data-id="${it.id}" tabindex="0"><td>${fmt(it.date, { weekday: "short", month: "short", day: "numeric" })}</td><td>${esc(it.channel)}</td><td>${esc(it.format)}</td><td>${esc(it.title)}</td><td>${esc(it.idea)}</td></tr>`).join("")
      : `<tr><td colspan="5">Nothing matches this filter.</td></tr>`;
    renderPosts();
  }
  // "Ready to post": every post as a card with its copy and a one-click Copy button, grouped by week.
  function renderPosts() {
    const b = state.brief, start = mondayOf(b.startDate);
    const rows = [...state.campaign.items].filter(visible).sort((a, z) => a.date.localeCompare(z.date) || a.channel.localeCompare(z.channel));
    if (!rows.length) { $("#panel-posts").innerHTML = `<div class="empty well"><h2>Nothing to show</h2><p>No posts match this filter. Clear the channel filter, or add a post from the calendar.</p></div>`; return; }
    const weeks = groupBy(rows.map((r) => ({ ...r, wk: Math.floor(daysBetween(start, r.date) / 7) })), "wk");
    $("#panel-posts").innerHTML = Object.keys(weeks).sort((a, z) => a - z).map((w) => {
      const ws = addDays(start, w * 7), we = addDays(ws, 6);
      return `<section class="pweek" aria-label="Week ${+w + 1}"><div class="pweek__head"><h2>Week ${+w + 1}</h2><span class="small">${fmt(ws, { month: "short", day: "numeric" })} to ${fmt(we, { month: "short", day: "numeric" })}</span></div><div class="pgrid">${weeks[w].map(postCard).join("")}</div></section>`;
    }).join("");
  }
  function postCard(it) {
    const script = it.adScript ? `<details class="pcard__more"><summary>Ad script</summary><p>${esc(it.adScript)}</p><button type="button" class="link" data-copy-item="${it.id}" data-field="adScript">Copy script</button></details>` : "";
    const cb = it.creativeBrief || {};
    const brief = cb.visuals || cb.keyMessage ? `<details class="pcard__more"><summary>Creative brief</summary><dl>${[["Key message", cb.keyMessage], ["Visuals", cb.visuals], ["Call to action", cb.cta], ["Deliverables", cb.deliverables]].filter((x) => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></details>` : "";
    return `<article class="pcard" data-id="${it.id}">
      <header class="pcard__head">${icon(it.channel, 28)}<div><strong>${esc(it.channel)}</strong><span>${esc(it.format)} · ${fmt(it.date, { weekday: "short", month: "short", day: "numeric" })}</span></div></header>
      <h3>${esc(it.title)}</h3>
      <p class="pcard__copy">${it.copy ? esc(it.copy) : `<em>No copy yet. Edit this post or rewrite it with AI.</em>`}</p>
      ${script}${brief}
      <div class="pcard__actions">
        <button type="button" class="btn btn--sm" data-copy-item="${it.id}" data-field="copy" ${it.copy ? "" : "disabled"}><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>Copy post</span></button>
        <button type="button" class="btn btn--secondary btn--sm" data-edit="${it.id}">Edit</button>
      </div>
    </article>`;
  }
  function copyItem(btn) {
    const it = state.campaign.items.find((i) => i.id === btn.dataset.copyItem);
    if (!it) return;
    const text = it[btn.dataset.field] || "";
    const label = btn.querySelector("span");
    navigator.clipboard?.writeText(text).then(() => {
      toast(btn.dataset.field === "copy" ? `Copied. Paste it into ${it.channel}.` : "Script copied.");
      if (label) { label.textContent = "Copied"; btn.classList.add("is-done"); setTimeout(() => { label.textContent = "Copy post"; btn.classList.remove("is-done"); }, 2000); }
    }, () => toast("Your browser blocked copying. Open the post and copy the text by hand."));
  }

  // ---------- Drawer ----------
  function openItem(id) {
    const it = state.campaign.items.find((i) => i.id === id);
    if (!it) return;
    activeId = id;
    const f = $("#item-form");
    const chans = [...new Set([...CHANNELS, it.channel])];
    f.channel.innerHTML = chans.map((c) => `<option ${c === it.channel ? "selected" : ""}>${esc(c)}</option>`).join("");
    f.date.value = it.date; f.format.value = it.format; f.title.value = it.title; f.idea.value = it.idea;
    f.copy.value = it.copy; f.adScript.value = it.adScript;
    ["objective", "keyMessage", "visuals", "cta", "deliverables"].forEach((k) => (f.elements["cb." + k].value = it.creativeBrief[k] || ""));
    $("#i-note").value = ""; $("#rewrite-status").textContent = "";
    $("#drawer").hidden = false; $("#scrim").hidden = false;
    $$(".piece").forEach((p) => p.classList.toggle("is-active", p.dataset.id === id));
    f.title.focus();
  }
  function closeDrawer() {
    $("#drawer").hidden = true; $("#scrim").hidden = true;
    const prev = activeId; activeId = null;
    renderCalendar(); renderList();
    const el = $(`.piece[data-id="${prev}"]`); if (el) el.focus();
  }
  function updateActive(name, value) {
    const it = state.campaign.items.find((i) => i.id === activeId);
    if (!it) return;
    if (name.startsWith("cb.")) it.creativeBrief[name.slice(3)] = value; else it[name] = value;
    save();
    if (["date", "channel", "format", "title"].includes(name)) { renderCalendar(); renderList(); }
  }
  async function rewriteActive() {
    const it = state.campaign.items.find((i) => i.id === activeId);
    if (!it) return;
    const note = $("#i-note").value.trim();
    const btn = $("[data-action=rewrite]"); btn.setAttribute("aria-busy", "true"); btn.disabled = true;
    $("#rewrite-status").textContent = "Rewriting this post.";
    try {
      let fresh;
      if (aiAvailable === false) fresh = window.CampaignDemo.rewrite(state.brief, it, note);
      else {
        const res = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "item", brief: state.brief, item: { ...it, note }, campaign: { name: state.campaign.name, bigIdea: state.campaign.bigIdea } }) })
          .catch(() => ({ status: 501 }));
        if (res.status === 501 || res.status === 404 || res.status === 405) { aiAvailable = false; setMode(); fresh = window.CampaignDemo.rewrite(state.brief, it, note); }
        else { const data = await res.json(); if (!res.ok) throw new Error(data.error || "Rewrite failed."); fresh = data; }
      }
      const n = normalize({ items: [fresh] }).items[0];
      Object.assign(it, { ...n, id: it.id, date: it.date, channel: it.channel });
      save(); openItem(it.id); renderCalendar(); renderList();
      $("#rewrite-status").textContent = "Rewritten.";
    } catch (e) {
      $("#rewrite-status").textContent = e.message + " Nothing was changed.";
    } finally { btn.removeAttribute("aria-busy"); btn.disabled = false; }
  }
  function deleteActive() {
    const idx = state.campaign.items.findIndex((i) => i.id === activeId);
    if (idx < 0) return;
    lastDeleted = { item: state.campaign.items[idx], idx };
    state.campaign.items.splice(idx, 1); save();
    closeDrawer();
    toast(`Deleted "${lastDeleted.item.title}"`, true);
  }
  function addOn(date) {
    const it = normalize({ items: [{ date, channel: state.brief.channels[0], format: "Post", title: "New post" }] }).items[0];
    state.campaign.items.push(it); save();
    renderCalendar(); renderList(); openItem(it.id);
  }

  // ---------- Toast ----------
  let toastTimer;
  function toast(msg, undo = false) {
    $("#toast-msg").textContent = msg; $("#toast-undo").hidden = !undo; $("#toast").hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => ($("#toast").hidden = true), 6000);
  }

  // ---------- Export ----------
  function exportCSV() {
    const cols = ["date", "channel", "format", "title", "idea", "copy", "adScript", "objective", "keyMessage", "visuals", "cta", "deliverables"];
    const rows = [...state.campaign.items].sort((a, b) => a.date.localeCompare(b.date)).map((it) =>
      cols.map((k) => csv(k in it ? it[k] : it.creativeBrief[k])).join(","));
    const blob = new Blob([cols.join(",") + "\n" + rows.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (state.campaign.name || "campaign").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") + ".csv";
    a.click(); URL.revokeObjectURL(a.href);
  }
  const csv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  // ---------- Utils ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parse = (s) => new Date(s + "T12:00:00");
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const mondayOf = (s) => { const d = parse(s); const off = (d.getDay() + 6) % 7; d.setDate(d.getDate() - off); return iso(d); };
  const nextMonday = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return iso(d); };
  const fmt = (s, o) => parse(s).toLocaleDateString(undefined, o);
  const groupBy = (arr, k) => arr.reduce((m, x) => ((m[x[k]] ||= []).push(x), m), {});

  // ---------- Events ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-action],[data-step],[data-add],.piece,tr[data-id],[data-copy],[data-copy-item],[data-edit],[role=tab]");
    if (!t) return;
    if (t.matches("[data-copy-item]")) return copyItem(t);
    if (t.matches("[data-edit]")) return openItem(t.dataset.edit);
    if (t.matches("[data-step]")) return setStep(t.dataset.step, steps[t.dataset.step] + +t.dataset.dir);
    if (t.matches("[data-add]")) return addOn(t.dataset.add);
    if (t.matches(".piece, tr[data-id]")) return openItem(t.dataset.id);
    if (t.matches("[data-copy]")) {
      const v = $("#item-form").elements[t.dataset.copy].value;
      navigator.clipboard?.writeText(v).then(() => toast("Copied to clipboard"), () => toast("Copy blocked by the browser"));
      return;
    }
    if (t.matches("[role=tab]")) return selectTab(t.dataset.tab);
    const a = t.dataset.action;
    if (a === "new") openBrief();
    if (a === "fresh") openBrief();
    if (a === "next-month") continueFrom(state.brief, state.campaign);
    if (a === "home") { fillForm(state.brief); show("brief"); }
    if (a === "resume") { renderPlan(); show("plan"); }
    if (a === "demo-example") { const ex = { ...EXAMPLE, startDate: nextMonday() }; fillForm(ex); generate(ex, true); }
    if (a === "retry") generate(state.brief);
    if (a === "demo") generate(state.brief, true);
    if (a === "export") exportCSV();
    if (a === "print") { selectTab("list"); setTimeout(() => window.print(), 50); }
    if (a === "close") closeDrawer();
    if (a === "rewrite") rewriteActive();
    if (a === "delete") deleteActive();
  });
  $("#brief-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const b = readForm();
    if (validate(b)) generate(b);
  });
  $("#item-form").addEventListener("input", (e) => { if (e.target.name) updateActive(e.target.name, e.target.value); });
  $("#item-form").addEventListener("change", (e) => { if (e.target.name) updateActive(e.target.name, e.target.value); });
  $("#item-form").addEventListener("submit", (e) => e.preventDefault());
  $("#i-note").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); rewriteActive(); } });
  $("#scrim").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#drawer").hidden) closeDrawer(); });
  $("#filters").addEventListener("change", (e) => {
    const v = e.target.value; e.target.checked ? filter.add(v) : filter.delete(v);
    renderCalendar(); renderList();
  });
  $$("[data-bind]").forEach((el) => el.addEventListener("input", () => { state.campaign[el.dataset.bind] = el.textContent.trim(); save(); }));
  $("#toast-undo").addEventListener("click", () => {
    if (!lastDeleted) return;
    state.campaign.items.splice(lastDeleted.idx, 0, lastDeleted.item); save();
    lastDeleted = null; $("#toast").hidden = true; renderCalendar(); renderList();
  });
  $("#list-body").addEventListener("keydown", (e) => { const r = e.target.closest("tr[data-id]"); if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openItem(r.dataset.id); } });

  function selectTab(tab) {
    $$("[role=tab]").forEach((t) => { const on = t.dataset.tab === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
    $("#panel-posts").hidden = tab !== "posts"; $("#panel-cal").hidden = tab !== "cal"; $("#panel-list").hidden = tab !== "list";
  }
  $(".tabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const tabs = $$("[role=tab]"), i = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    selectTab(next.dataset.tab); next.focus();
  });

  // Drag and drop between days
  const cal = $("#panel-cal");
  cal.addEventListener("dragstart", (e) => { const p = e.target.closest(".piece"); if (!p) return; e.dataTransfer.setData("text/plain", p.dataset.id); e.dataTransfer.effectAllowed = "move"; p.classList.add("is-dragging"); });
  cal.addEventListener("dragend", (e) => { e.target.closest?.(".piece")?.classList.remove("is-dragging"); $$(".day.is-over").forEach((d) => d.classList.remove("is-over")); });
  cal.addEventListener("dragover", (e) => { const d = e.target.closest(".day"); if (!d) return; e.preventDefault(); $$(".day.is-over").forEach((x) => x !== d && x.classList.remove("is-over")); d.classList.add("is-over"); });
  cal.addEventListener("drop", (e) => {
    const d = e.target.closest(".day"); if (!d) return; e.preventDefault();
    const it = state.campaign.items.find((i) => i.id === e.dataTransfer.getData("text/plain"));
    if (it && it.date !== d.dataset.date) { it.date = d.dataset.date; save(); renderCalendar(); renderList(); toast(`Moved to ${fmt(it.date, { weekday: "long", month: "short", day: "numeric" })}`); }
  });

  const EXAMPLE = {
    business: "Hearth and Grain Bakery",
    brief: "A neighborhood sourdough bakery opening a second location on Elm Street. Everything is baked overnight and sold the same morning.",
    audience: "Young families and remote workers living within two miles of Elm Street who want a good breakfast spot.",
    goal: "Get people through the door on opening weekend and sign them up for the loyalty card.",
    startDate: nextMonday(),
    weeks: 4, perWeek: 4,
    channels: ["Instagram", "Facebook", "Email", "TikTok"],
  };

  // ---------- Boot ----------
  // Always open on a blank brief, so nobody thinks they're stuck with old or sample content.
  // ---------- Next month: reuse a past brief ----------
  function campaignEnd(b, c) {
    let end = addDays(b.startDate || nextMonday(), (b.weeks || 4) * 7);
    for (const it of (c && c.items) || []) if (it.date >= end) end = addDays(it.date, 1);
    return end;
  }
  function summarize(c) {
    return {
      name: c.name || "",
      bigIdea: c.bigIdea || "",
      titles: [...(c.items || [])].sort((a, z) => a.date.localeCompare(z.date)).map((i) => `${i.date}, ${i.channel}: ${i.title}`).slice(0, 40),
    };
  }
  function continueFrom(b, c, keepSelect) {
    if (!b) return;
    fillForm({ ...b, goal: "", startDate: campaignEnd(b, c) });
    continuation = c ? summarize(c) : null;
    $("#continuing").hidden = !c;
    if (c) $("#continuing-name").textContent = c.name || b.business;
    if (!keepSelect) $("#f-reuse").value = "";
    $("#form-error").hidden = true;
    show("brief");
    $("#brief-form").goal.focus();
  }
  async function loadReuse() {
    const signedIn = window.Account && window.Account.signedIn && window.Account.signedIn();
    let rows = [];
    if (signedIn) rows = (await window.Account.list()) || [];
    else if (state.campaign && state.brief) rows = [{ id: "local", name: state.campaign.name, brief: state.brief, campaign: state.campaign }];
    reuseRows = rows;
    $("#f-reuse").innerHTML = `<option value="">Choose a campaign</option>` + rows.map((r) =>
      `<option value="${esc(r.id)}">${esc((r.brief && r.brief.business) || "")}: ${esc(r.name || "Untitled")}</option>`).join("");
    $("#reuse").hidden = !rows.length;
  }

  function openBrief() {
    continuation = null;
    $("#continuing").hidden = true;
    fillForm(null);
    $$("#brief-form [aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    $("#form-error").hidden = true;
    const has = state.campaign && state.brief;
    $("#resume").hidden = !has;
    if (has) {
      $("#resume-name").textContent = state.campaign.name;
      $("#resume-where").textContent = state.cloudId ? "is saved to your account." : "is saved in this browser.";
    }
    show("brief");
    loadReuse();
  }
  $("#f-reuse").addEventListener("change", (e) => {
    const r = reuseRows.find((x) => x.id === e.target.value);
    if (r) continueFrom(r.brief, r.campaign, true);
    else openBrief();
  });
  // Used by account.js (sign-in and saved campaigns).
  window.MonthfulApp = {
    getState: () => state,
    setCloudId(id) { state.cloudId = id; store(); },
    open(rec) {
      state = { brief: rec.brief, campaign: rec.campaign, cloudId: rec.id };
      store(); filter = new Set(); renderPlan(); show("plan");
    },
    show, openBrief, toast, continueFrom, loadReuse,
  };

  openBrief();
  setMode();
  // Links such as app.html?demo=1 open the finished sample campaign straight away.
  if (new URLSearchParams(location.search).has("demo")) {
    history.replaceState(null, "", location.pathname + location.hash);
    const ex = { ...EXAMPLE, startDate: nextMonday() }; fillForm(ex); generate(ex, true);
  }
})();
