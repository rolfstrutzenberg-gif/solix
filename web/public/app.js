const els = {
  dot: document.querySelector("#dot"),
  statusMain: document.querySelector("#statusMain"),
  statusMeta: document.querySelector("#statusMeta"),
  ping: document.querySelector("#ping"),
  guilds: document.querySelector("#guilds"),
  uptime: document.querySelector("#uptime"),
  token: document.querySelector("#token"),
  saveToken: document.querySelector("#saveToken"),
  clearToken: document.querySelector("#clearToken"),
  refresh: document.querySelector("#refresh"),
  tokenHint: document.querySelector("#tokenHint"),
  reminders: document.querySelector("#reminders"),
  limit: document.querySelector("#limit")
};

function fmtUptime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = Math.floor(s % 60);
  if (h > 0) return `${h}h ${m}m ${r}s`;
  if (m > 0) return `${m}m ${r}s`;
  return `${r}s`;
}

function fmtTs(ms) {
  if (!ms) return "-";
  try {
    return new Date(Number(ms)).toLocaleString();
  } catch {
    return String(ms);
  }
}

function getToken() {
  return localStorage.getItem("solix.adminToken") || "";
}

function setToken(v) {
  localStorage.setItem("solix.adminToken", v);
}

function clearToken() {
  localStorage.removeItem("solix.adminToken");
}

async function apiGet(path) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { headers });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = body?.error || res.statusText || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return body;
}

function selectedDelivered() {
  const el = document.querySelector('input[name="delivered"]:checked');
  return el ? el.value : "false";
}

function renderReminders(reminders) {
  const root = els.reminders;
  root.innerHTML = "";

  const header = document.createElement("div");
  header.className = "trow header";
  header.innerHTML = `<div class="cell">When</div><div class="cell">Message</div><div class="cell">State</div>`;
  root.appendChild(header);

  if (!reminders.length) {
    const empty = document.createElement("div");
    empty.className = "trow";
    empty.innerHTML = `<div class="cell">-</div><div class="cell msg">No reminders</div><div class="cell">-</div>`;
    root.appendChild(empty);
    return;
  }

  for (const r of reminders) {
    const row = document.createElement("div");
    row.className = "trow";

    const when = document.createElement("div");
    when.className = "cell";
    when.title = String(r.remind_at);
    when.textContent = fmtTs(r.remind_at);

    const msg = document.createElement("div");
    msg.className = "cell msg";
    msg.textContent = r.message || "";

    const state = document.createElement("div");
    state.className = "cell";
    if (r.fail_reason) {
      state.innerHTML = `<span class="pill bad" title="${String(r.fail_reason)}">Failed</span>`;
    } else if (r.delivered_at) {
      state.innerHTML = `<span class="pill">Delivered</span>`;
    } else {
      state.innerHTML = `<span class="pill">Pending</span>`;
    }

    row.appendChild(when);
    row.appendChild(msg);
    row.appendChild(state);
    root.appendChild(row);
  }
}

async function refreshHealth() {
  try {
    const h = await apiGet("/api/health");
    els.dot.classList.remove("bad");
    els.dot.classList.add("ok");
    els.statusMain.textContent = h.botUser ? `Online as ${h.botUser}` : "Online";
    els.statusMeta.textContent = `Updated ${new Date(h.now).toLocaleTimeString()}`;
    els.ping.textContent = h.pingMs == null ? "-" : `${h.pingMs}ms`;
    els.guilds.textContent = h.guilds == null ? "-" : String(h.guilds);
    els.uptime.textContent = fmtUptime(h.uptimeSec);
  } catch (err) {
    els.dot.classList.remove("ok");
    els.dot.classList.add("bad");
    els.statusMain.textContent = "Offline";
    els.statusMeta.textContent = String(err?.message || err);
    els.ping.textContent = "-";
    els.guilds.textContent = "-";
    els.uptime.textContent = "-";
  }
}

async function refreshReminders() {
  const delivered = selectedDelivered();
  const limit = Number.parseInt(els.limit.value, 10) || 25;
  const q = new URLSearchParams();
  if (delivered !== "") q.set("delivered", delivered);
  q.set("limit", String(limit));

  try {
    const data = await apiGet(`/api/reminders?${q.toString()}`);
    renderReminders(data.reminders || []);
    els.tokenHint.textContent = getToken() ? "Token set." : "No token set.";
  } catch (err) {
    renderReminders([]);
    const msg = String(err?.message || err);
    els.tokenHint.textContent = `Reminders failed: ${msg}`;
  }
}

function wireUi() {
  els.token.value = getToken();
  els.tokenHint.textContent = getToken() ? "Token set." : "No token set.";

  els.saveToken.addEventListener("click", () => {
    setToken(els.token.value.trim());
    els.tokenHint.textContent = getToken() ? "Token set." : "No token set.";
  });

  els.clearToken.addEventListener("click", () => {
    els.token.value = "";
    clearToken();
    els.tokenHint.textContent = "Token cleared.";
  });

  els.refresh.addEventListener("click", async () => {
    await refreshHealth();
    await refreshReminders();
  });

  document.querySelectorAll('input[name="delivered"]').forEach((el) => {
    el.addEventListener("change", () => {
      refreshReminders();
    });
  });

  els.limit.addEventListener("change", () => {
    refreshReminders();
  });
}

wireUi();
await refreshHealth();
await refreshReminders();
setInterval(refreshHealth, 8000);
