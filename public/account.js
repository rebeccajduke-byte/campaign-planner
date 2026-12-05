// Monthful accounts: sign up, sign in, password reset and saved campaigns, using Supabase.
// Needs public/config.js to hold the Supabase project URL and publishable (anon) key.
// Without them the planner still works; account buttons simply stay hidden.
(function () {
  const cfg = window.MONTHFUL_CONFIG || {};
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseKey && window.supabase);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const app = () => window.MonthfulApp;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (iso, o) => new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString(undefined, o);

  const PENDING = "monthful:unsaved"; // set while a change hasn't reached the account yet
  let sb = null;
  let user = null;
  let timer = null;
  let saveState = "idle"; // idle | saving | saved | error
  let mode = "signin"; // signin | signup | reset | newpass

  // ---------- UI state ----------
  function refreshUI() {
    $$("[data-auth]").forEach((el) => (el.hidden = !enabled || (el.dataset.auth === "in") !== !!user));
    refreshStatus();
  }
  function refreshStatus() {
    const el = $("#save-status");
    if (!el) return;
    if (!enabled) { el.innerHTML = ""; return; }
    if (!user) { el.innerHTML = `Saved in this browser only. <button class="link" data-action="signin">Sign in to keep it</button>`; return; }
    el.textContent = { saving: "Saving…", saved: "Saved to your account", error: "Couldn’t save. We’ll retry on your next edit.", idle: "Saved to your account" }[saveState];
  }

  // ---------- Saving ----------
  function changed(state) {
    if (!enabled || !user || !state || !state.campaign) return;
    clearTimeout(timer);
    try { localStorage.setItem(PENDING, "1"); } catch {}
    saveState = "saving"; refreshStatus();
    timer = setTimeout(() => persist(state), 1200);
  }
  async function persist(state) {
    const row = { name: state.campaign.name || "Untitled campaign", brief: state.brief, campaign: state.campaign, updated_at: new Date().toISOString() };
    try {
      if (state.cloudId) {
        const { error } = await sb.from("campaigns").update(row).eq("id", state.cloudId);
        if (error) throw error;
      } else {
        const { data, error } = await sb.from("campaigns").insert(row).select("id").single();
        if (error) throw error;
        app().setCloudId(data.id);
      }
      saveState = "saved";
      try { localStorage.removeItem(PENDING); } catch {}
    } catch (e) {
      console.error("Save failed", e);
      saveState = "error";
    }
    refreshStatus();
  }

  // ---------- My campaigns ----------
  async function showCampaigns() {
    app().show("campaigns");
    const list = $("#camp-list");
    list.innerHTML = `<p class="small">Loading your campaigns…</p>`;
    const { data, error } = await sb.from("campaigns").select("id, name, brief, campaign, created_at, updated_at").order("updated_at", { ascending: false });
    if (error) { list.innerHTML = `<div class="camp-empty"><p>We couldn’t load your campaigns. ${esc(error.message)}</p><button class="btn btn--secondary" data-action="campaigns">Try again</button></div>`; return; }
    if (!data.length) {
      list.innerHTML = `<div class="camp-empty"><h2>No campaigns yet</h2><p>Build your first one and it will be saved here automatically.</p><button class="btn" data-action="new">Plan a campaign</button></div>`;
      return;
    }
    list.innerHTML = data.map((r) => {
      const b = r.brief || {}, c = r.campaign || {};
      const posts = (c.items || []).length;
      const start = b.startDate ? fmtDate(b.startDate, { month: "short", day: "numeric", year: "numeric" }) : "";
      return `<article class="camp" data-id="${r.id}">
        <p class="camp__biz">${esc(b.business || "")}</p>
        <h2 class="camp__name">${esc(r.name)}</h2>
        <p class="camp__meta">${start ? `Starts ${start}, ` : ""}${b.weeks || "?"} ${b.weeks === 1 ? "week" : "weeks"}, ${posts} ${posts === 1 ? "post" : "posts"}</p>
        <p class="camp__meta">${(b.channels || []).map(esc).join(", ")}</p>
        <p class="small">Updated ${fmtDate(r.updated_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
        <div class="camp__actions">
          <button class="btn" data-open="${r.id}">Open</button>
          <button class="btn btn--secondary" data-next="${r.id}">Plan next month</button>
          <button class="btn btn--danger" data-del="${r.id}">Delete</button>
        </div>
      </article>`;
    }).join("");
    list._rows = data;
  }
  async function deleteCampaign(id, btn) {
    if (btn.dataset.confirm !== "1") { btn.dataset.confirm = "1"; btn.textContent = "Delete for good?"; return; }
    btn.disabled = true;
    const { error } = await sb.from("campaigns").delete().eq("id", id);
    if (error) { app().toast("Couldn’t delete: " + error.message); btn.disabled = false; return; }
    const st = app().getState();
    if (st.cloudId === id) app().setCloudId(null);
    app().toast("Campaign deleted");
    showCampaigns();
  }

  // ---------- Auth dialog ----------
  const COPY = {
    signin: { title: "Sign in", sub: "Keep every campaign you build, on any device.", submit: "Sign in", pass: true, email: true, forgot: true, switchHTML: `New to Monthful? <button type="button" class="link" data-auth-mode="signup">Create an account</button>` },
    signup: { title: "Create your account", sub: "Free. Your campaigns are saved to your account as you build them.", submit: "Create account", pass: true, email: true, forgot: false, switchHTML: `Already have an account? <button type="button" class="link" data-auth-mode="signin">Sign in</button>` },
    reset: { title: "Reset your password", sub: "We’ll email you a link to set a new password.", submit: "Send reset link", pass: false, email: true, forgot: false, switchHTML: `<button type="button" class="link" data-auth-mode="signin">Back to sign in</button>` },
    newpass: { title: "Set a new password", sub: "Choose a new password for your account.", submit: "Save password", pass: true, email: false, forgot: false, switchHTML: "" },
  };
  function setMode(m) {
    mode = m;
    const c = COPY[m];
    $("#auth-title").textContent = c.title;
    $("#auth-sub").textContent = c.sub;
    $("#auth-submit").textContent = c.submit;
    $("#auth-email-field").hidden = !c.email;
    $("#auth-pass-field").hidden = !c.pass;
    $("#a-pass").autocomplete = m === "signin" ? "current-password" : "new-password";
    $("#auth-pass-field label").textContent = m === "signin" ? "Password" : "Password (8 or more characters)";
    $("#auth-forgot").hidden = !c.forgot;
    $("#auth-switch").innerHTML = c.switchHTML;
    $("#auth-error").hidden = true; $("#auth-ok").hidden = true;
  }
  function openAuth(m = "signin") {
    setMode(m);
    const d = $("#auth");
    if (!d.open) d.showModal();
    (c => (c.email ? $("#a-email") : $("#a-pass")).focus())(COPY[m]);
  }
  function closeAuth() { const d = $("#auth"); if (d.open) d.close(); }
  function authError(msg) { const e = $("#auth-error"); e.textContent = msg; e.hidden = false; $("#auth-ok").hidden = true; }
  function authOk(msg) { const e = $("#auth-ok"); e.textContent = msg; e.hidden = false; $("#auth-error").hidden = true; }

  async function submitAuth(e) {
    e.preventDefault();
    const email = $("#a-email").value.trim();
    const password = $("#a-pass").value;
    const c = COPY[mode];
    if (c.email && !/^\S+@\S+\.\S+$/.test(email)) return authError("Enter a valid email address.");
    if (c.pass && password.length < 8) return authError("Use a password with at least 8 characters.");
    const btn = $("#auth-submit"); btn.disabled = true; btn.setAttribute("aria-busy", "true");
    const back = location.origin + location.pathname;
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        closeAuth();
      } else if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: back } });
        if (error) throw error;
        if (data.session) closeAuth();
        else authOk("Check your email for a link to confirm your account, then sign in.");
      } else if (mode === "reset") {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: back });
        if (error) throw error;
        authOk("If that email has an account, a reset link is on its way.");
      } else if (mode === "newpass") {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        closeAuth(); app().toast("Password updated");
      }
    } catch (err) {
      authError(friendly(err));
    } finally { btn.disabled = false; btn.removeAttribute("aria-busy"); }
  }
  function friendly(err) {
    const m = (err && err.message) || "Something went wrong.";
    if (/invalid login/i.test(m)) return "That email and password don’t match an account.";
    if (/email not confirmed/i.test(m)) return "Confirm your email first: check your inbox for the link.";
    if (/already registered/i.test(m)) return "That email already has an account. Try signing in.";
    return m;
  }

  async function signOut() {
    await sb.auth.signOut();
    app().setCloudId(null);
    app().toast("Signed out");
    const st = app().getState();
    if (!document.querySelector("#view-campaigns").hidden) app().openBrief();
    refreshUI();
  }

  // ---------- Events ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-action], [data-auth-mode], [data-open], [data-del], [data-next]");
    if (!t || !enabled) return;
    if (t.dataset.authMode) return setMode(t.dataset.authMode);
    if (t.dataset.open) {
      const row = ($("#camp-list")._rows || []).find((r) => r.id === t.dataset.open);
      if (row) app().open(row);
      return;
    }
    if (t.dataset.del) return deleteCampaign(t.dataset.del, t);
    if (t.dataset.next) {
      const row = ($("#camp-list")._rows || []).find((r) => r.id === t.dataset.next);
      if (row) app().continueFrom(row.brief, row.campaign);
      return;
    }
    const a = t.dataset.action;
    if (a === "signin") openAuth("signin");
    if (a === "signout") signOut();
    if (a === "campaigns") showCampaigns();
    if (a === "auth-close") closeAuth();
  });

  // ---------- Boot ----------
  async function list() {
    if (!user) return null;
    const { data, error } = await sb.from("campaigns").select("id, name, brief, campaign, updated_at").order("updated_at", { ascending: false }).limit(25);
    return error ? null : data;
  }
  window.Account = { changed: () => {}, enabled, signedIn: () => !!user, list: async () => null };
  if (!enabled) { refreshUI(); return; }
  window.Account.changed = changed;
  window.Account.list = list;
  sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  $("#auth-form").addEventListener("submit", submitAuth);
  $("#auth").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeAuth(); });

  sb.auth.onAuthStateChange((event, session) => {
    const was = user;
    user = session ? session.user : null;
    refreshUI();
    if (event === "PASSWORD_RECOVERY") { openAuth("newpass"); return; }
    if (!document.querySelector("#view-brief").hidden && (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "INITIAL_SESSION")) app().loadReuse();
    // A change that didn't reach the account last time (offline, error): try again on load.
    if (event === "INITIAL_SESSION" && user) {
      let pending = false; try { pending = localStorage.getItem(PENDING) === "1"; } catch {}
      const st = app().getState();
      if (pending && st.campaign) changed(st);
    }
    if (event === "SIGNED_IN" && !was) {
      app().toast(`Signed in as ${user.email}`);
      const st = app().getState();
      // Save whatever campaign is on screen to the new account.
      if (st.campaign && !st.cloudId && !document.querySelector("#view-plan").hidden) changed(st);
    }
  });
  if (location.hash === "#signin") { history.replaceState(null, "", location.pathname); openAuth("signin"); }
  if (location.hash === "#signup") { history.replaceState(null, "", location.pathname); openAuth("signup"); }
})();
