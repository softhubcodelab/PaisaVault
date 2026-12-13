/* =========================================================
   PaisaVault — shared code (used by every page)
   data • formatting • header/footer • theme • toast • PWA
   ========================================================= */
const PV = (() => {
  "use strict";

  // ---------- Config ----------
  const KEY = "expense-tracker-entries";
  const THEME_KEY = "paisavault-theme";
  const CUR_KEY = "paisavault-currency";

  const CATEGORIES = [
    "Food", "Transport", "Shopping", "Bills", "Health",
    "Entertainment", "Education", "Salary", "Freelance", "Other"
  ];
  const BASE_COLORS = ["#2754e6", "#ffb020", "#12a150", "#e5484d", "#8b5cf6", "#06b6d4", "#f97316", "#ec4899", "#0ea5e9", "#64748b"];
  const EXTRA_COLORS = ["#d946ef", "#14b8a6", "#eab308", "#6366f1", "#fb7185", "#38bdf8", "#84cc16", "#fb923c"];
  const CURRENCIES = { PKR: "Rs", USD: "$", EUR: "€", GBP: "£", INR: "₹", AED: "AED" };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // ---------- Storage ----------
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }
  let entries = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(entries));
    } catch (e) {
      toast("Could not save: browser storage is full or blocked", "danger");
    }
  }
  function getEntries() { return entries; }
  function setEntries(list) { entries = list; save(); }

  // ---------- Formatting ----------
  function getCurrency() {
    try { return localStorage.getItem(CUR_KEY) || "PKR"; } catch (e) { return "PKR"; }
  }
  function setCurrency(code) {
    try { localStorage.setItem(CUR_KEY, code); } catch (e) { /* ignore */ }
  }
  function symbol() { return CURRENCIES[getCurrency()] || "Rs"; }

  function money(n) {
    const sign = n < 0 ? "-" : "";
    return sign + symbol() + " " + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function moneyShort(n) {
    const sign = n < 0 ? "-" : "";
    return sign + symbol() + " " + Math.round(Math.abs(n)).toLocaleString("en-US");
  }
  function formatDate(iso) {
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function animateNumber(node, target, fmt = money) {
    if (!node) return;
    const from = node._v || 0;
    node._v = target;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || from === target) {
      node.textContent = fmt(target);
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / 600, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(from + (target - from) * eased);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- Calculations ----------
  function totals(list = entries) {
    let income = 0, expense = 0;
    list.forEach((x) => (x.type === "income" ? (income += x.amount) : (expense += x.amount)));
    return { income, expense, balance: income - expense };
  }

  // Name shown to the user: typed text for "Other", otherwise the category
  function catName(x) {
    return x.category === "Other" && x.custom ? x.custom : x.category;
  }
  function hashColor(name) {
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return EXTRA_COLORS[h % EXTRA_COLORS.length];
  }
  function colorFor(name) {
    const i = CATEGORIES.indexOf(name);
    return i >= 0 ? BASE_COLORS[i] : hashColor(name);
  }
  // Reuse earlier spelling if the same custom name was typed before (any letter case)
  function resolveCustom(raw) {
    const clean = raw.replace(/\s+/g, " ").trim();
    const hit = entries.find((x) => x.custom && x.custom.toLowerCase() === clean.toLowerCase());
    return hit ? hit.custom : clean;
  }
  // Expense totals per category, biggest first
  function categoryTotals(list = entries) {
    const map = {};
    list.filter((x) => x.type === "expense").forEach((x) => {
      const n = catName(x);
      map[n] = (map[n] || 0) + x.amount;
    });
    return Object.entries(map)
      .map(([name, total]) => ({ name, total, color: colorFor(name) }))
      .sort((a, b) => b.total - a.total);
  }
  function sortByDate(list) {
    return [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  }

  // ---------- Icons (line style, no emoji) ----------
  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    upload: '<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>',
    up: '<path d="M7 17 17 7M8 7h9v9"/>',
    down: '<path d="M7 7l10 10M17 8v9H8"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="16.5" cy="13.5" r="1.2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'
  };
  function icon(name, cls = "") {
    return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  }
  function hydrate(root = document) {
    $$("[data-icon]", root).forEach((n) => { if (!n.firstChild) n.innerHTML = icon(n.dataset.icon); });
  }

  // ---------- Toast ----------
  function toast(msg, kind = "info") {
    let box = $("#toasts");
    if (!box) {
      box = document.createElement("div");
      box.id = "toasts";
      box.className = "toasts";
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    const t = document.createElement("div");
    t.className = "toast " + kind;
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 2800);
  }

  // ---------- Confirm dialog (returns a Promise<boolean>) ----------
  function confirmDialog({ title, text, yes = "Confirm", danger = true }) {
    return new Promise((resolve) => {
      const d = document.createElement("dialog");
      d.className = "dialog";
      d.innerHTML = `<h2></h2><p class="muted"></p>
        <div class="dialog-actions">
          <button type="button" class="btn btn-ghost" data-v="0">Cancel</button>
          <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" data-v="1"></button>
        </div>`;
      $("h2", d).textContent = title;
      $("p", d).textContent = text;
      $('[data-v="1"]', d).textContent = yes;
      d.addEventListener("click", (e) => {
        const b = e.target.closest("[data-v]");
        if (b) d.close(b.dataset.v);
        else if (e.target === d) d.close("0");
      });
      d.addEventListener("close", () => {
        const ok = d.returnValue === "1";
        d.remove();
        resolve(ok);
      });
      document.body.appendChild(d);
      d.showModal();
    });
  }

  // ---------- Entry row (used on Home and Transactions) ----------
  function entryRow(x, onChange) {
    const li = document.createElement("li");
    li.className = "entry " + x.type;
    li.dataset.id = x.id;

    const badge = document.createElement("div");
    badge.className = "entry-badge";
    badge.innerHTML = icon(x.type === "income" ? "up" : "down");

    const info = document.createElement("div");
    info.className = "entry-info";
    const title = document.createElement("div");
    title.className = "entry-title";
    title.textContent = x.title;
    const meta = document.createElement("div");
    meta.className = "entry-meta";
    const chip = document.createElement("span");
    chip.className = "chip";
    const dot = document.createElement("i");
    dot.style.background = colorFor(catName(x));
    chip.append(dot, document.createTextNode(catName(x)));
    const date = document.createElement("span");
    date.textContent = formatDate(x.date);
    meta.append(chip, date);
    info.append(title, meta);

    const amount = document.createElement("div");
    amount.className = "entry-amount";
    amount.textContent = (x.type === "income" ? "+ " : "− ") + money(x.amount);

    const actions = document.createElement("div");
    actions.className = "entry-actions";
    const edit = document.createElement("a");
    edit.className = "icon-btn";
    edit.href = url("add.html?edit=" + x.id);
    edit.title = "Edit";
    edit.setAttribute("aria-label", "Edit " + x.title);
    edit.innerHTML = icon("edit");
    const del = document.createElement("button");
    del.type = "button";
    del.className = "icon-btn danger";
    del.title = "Delete";
    del.setAttribute("aria-label", "Delete " + x.title);
    del.innerHTML = icon("trash");
    del.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Delete this entry?",
        text: `“${x.title}” will be removed permanently.`,
        yes: "Delete"
      });
      if (!ok) return;
      li.classList.add("removing");
      setTimeout(() => {
        entries = entries.filter((e) => e.id !== x.id);
        save();
        toast("Entry deleted", "danger");
        if (onChange) onChange();
      }, 260);
    });
    actions.append(edit, del);

    li.append(badge, info, amount, actions);
    return li;
  }

  // ---------- Download helper + sample data ----------
  function downloadBlob(filename, blob) {
    const link = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = link;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(link), 1000);
  }
  function download(filename, content, mime) {
    downloadBlob(filename, new Blob([content], { type: mime }));
  }

  function sampleData() {
    const now = new Date();
    const base = Date.now();
    let n = 0;
    const out = [];
    const add = (monthsAgo, day, title, amount, category, type, custom = "") => {
      const maxDay = monthsAgo === 0 ? now.getDate() : 28;
      const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, Math.min(day, maxDay));
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      out.push({ id: base + n++, title, amount, category, custom, date, type });
    };
    for (let m = 0; m < 5; m++) {
      add(m, 1, "Monthly salary", 85000, "Salary", "income");
      add(m, 9, "Freelance project", 15000 + m * 2500, "Freelance", "income");
      add(m, 3, "Rent and utilities", 28000, "Bills", "expense");
      add(m, 6, "Groceries", 9500 + m * 400, "Food", "expense");
      add(m, 12, "Fuel", 4200, "Transport", "expense");
      add(m, 15, "Eating out", 3600 + m * 300, "Food", "expense");
      add(m, 18, m % 2 ? "Clothes" : "Online shopping", 6500, "Shopping", "expense");
      add(m, 21, "Movie night", 2200, "Entertainment", "expense");
    }
    add(0, 5, "Gym membership", 3000, "Other", "expense", "Gym");
    add(1, 14, "Birthday present", 4500, "Other", "expense", "Gift");
    add(2, 10, "Online course", 7000, "Education", "expense");
    add(1, 20, "Pharmacy", 1800, "Health", "expense");
    return out;
  }

  // ---------- Theme ----------
  function getTheme() {
    return document.documentElement.getAttribute("data-theme") || "light";
  }
  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore */ }
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0a1124" : "#0f1f4b");
    document.dispatchEvent(new CustomEvent("pv:theme", { detail: theme }));
  }

  // ---------- PWA install ----------
  let deferredPrompt = null;
  function isStandalone() {
    return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  }
  function canInstall() { return !!deferredPrompt && !isStandalone(); }
  function updateInstallUI() {
    $$("[data-install]").forEach((b) => b.classList.toggle("hidden", !canInstall()));
    document.dispatchEvent(new CustomEvent("pv:install-state", { detail: { canInstall: canInstall() } }));
  }
  async function install() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch (e) { /* ignore */ }
    deferredPrompt = null;
    updateInstallUI();
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    updateInstallUI();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    updateInstallUI();
    toast("PaisaVault installed on your device", "success");
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-install]")) install();
  });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  // ---------- Clean links (no .html in the address bar) ----------
  // Pages are written as "transactions.html" so they also work when opened from a folder.
  // On a real website (http/https) every internal link is turned into a clean one:
  //   index.html -> ./     transactions.html?x=1 -> transactions?x=1
  const CLEAN = location.protocol.startsWith("http");
  function url(href) {
    if (!CLEAN || !href || /^(https?:|mailto:|tel:|#)/.test(href)) return href;
    return href.replace(/^index\.html(?=$|[?#])/, "./").replace(/\.html(?=$|[?#])/, "");
  }
  function fixLinks(root = document) {
    $$("a[href]", root).forEach((a) => {
      const h = a.getAttribute("href");
      const fixed = url(h);
      if (fixed !== h) a.setAttribute("href", fixed);
    });
  }

  // ---------- Header / drawer / footer ----------
  const NAV = [
    ["index.html", "Home", "home"],
    ["transactions.html", "Transactions", "transactions"],
    ["add.html", "Add Entry", "add"],
    ["analytics.html", "Analytics", "analytics"],
    ["settings.html", "Settings", "settings"],
    ["about.html", "About", "about"]
  ];

  function buildLayout() {
    const page = document.body.dataset.page;
    const links = NAV.map(([href, label, key]) =>
      `<a href="${href}" class="${key === page ? "active" : ""}">${label}</a>`).join("");
    const year = new Date().getFullYear();

    const header = $("#site-header");
    if (header) {
      header.innerHTML = `
        <header class="site-header">
          <div class="wrap header-row">
            <a class="brand" href="index.html" aria-label="PaisaVault home">
              <img src="favicon.svg" alt="" class="brand-logo" width="42" height="42">
              <span class="brand-name">Paisa<b>Vault</b></span>
            </a>
            <nav class="nav-desktop" aria-label="Main">${links}</nav>
            <div class="header-actions">
              <button type="button" class="tool-btn" id="themeToggle" aria-label="Toggle dark and light mode" title="Dark / light mode">
                <span class="when-light">${icon("moon")}</span><span class="when-dark">${icon("sun")}</span>
              </button>
              <button type="button" class="tool-btn hidden" data-install aria-label="Install app" title="Install app">${icon("download")}</button>
              <button type="button" class="tool-btn menu-btn" id="menuBtn" aria-label="Open menu" aria-expanded="false">${icon("menu")}</button>
            </div>
          </div>
        </header>
        <div class="drawer-overlay" id="drawerOverlay"></div>
        <aside class="drawer" id="drawer" aria-label="Menu">
          <div class="drawer-head">
            <span class="brand-name">Paisa<b>Vault</b></span>
            <button type="button" class="tool-btn" id="drawerClose" aria-label="Close menu">${icon("close")}</button>
          </div>
          <nav>${links}</nav>
          <button type="button" class="btn btn-primary hidden" data-install>${icon("download")} Install App</button>
        </aside>`;
    }

    const footer = $("#site-footer");
    if (footer) {
      footer.innerHTML = `
        <footer class="site-footer">
          <div class="wrap footer-grid">
            <div class="footer-brand">
              <a class="brand" href="index.html">
                <img src="favicon.svg" alt="" class="brand-logo" width="42" height="42">
                <span class="brand-name">Paisa<b>Vault</b></span>
              </a>
              <p>A clean, private expense tracker. Add income and expenses, see your balance and understand where your money goes.</p>
            </div>
            <div>
              <h4>Explore</h4>
              <ul>${NAV.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul>
            </div>
            <div>
              <h4>Features</h4>
              <ul class="plain">
                <li>Income and expense tracking</li>
                <li>Category filters and search</li>
                <li>Charts and insights</li>
                <li>Dark and light mode</li>
                <li>PDF report export</li>
              </ul>
            </div>
            <div>
              <h4>Get the app</h4>
              <p>Install PaisaVault on your phone or computer. It works offline too.</p>
              <a class="footer-link" href="settings.html#install">How to install</a>
            </div>
          </div>
          <div class="footer-bottom">
            <div class="wrap">© ${year} PaisaVault. All rights reserved.</div>
          </div>
        </footer>`;
    }

    // Floating "Add Entry" button (bottom right)
    if (page !== "add") {
      const add = document.createElement("a");
      add.href = "add.html";
      add.className = "float-pill float-add";
      add.innerHTML = `${icon("plus")} Add Entry`;
      document.body.appendChild(add);
    }

    hydrate();
    fixLinks();

    // Theme toggle
    $("#themeToggle").addEventListener("click", () => setTheme(getTheme() === "dark" ? "light" : "dark"));

    // Drawer
    const drawer = $("#drawer"), overlay = $("#drawerOverlay"), menuBtn = $("#menuBtn");
    const openDrawer = (open) => {
      drawer.classList.toggle("open", open);
      overlay.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      document.body.classList.toggle("no-scroll", open);
    };
    menuBtn.addEventListener("click", () => openDrawer(true));
    $("#drawerClose").addEventListener("click", () => openDrawer(false));
    overlay.addEventListener("click", () => openDrawer(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") openDrawer(false); });
  }

  // ---------- Init ----------
  buildLayout();
  fixLinks();
  updateInstallUI();

  try {
    const pending = sessionStorage.getItem("pv-toast");
    if (pending) {
      sessionStorage.removeItem("pv-toast");
      const t = JSON.parse(pending);
      toast(t.msg, t.kind);
    }
  } catch (e) { /* ignore */ }

  return {
    $, $$, CATEGORIES, CURRENCIES,
    getEntries, setEntries, save,
    money, moneyShort, formatDate, todayISO, animateNumber,
    totals, catName, colorFor, resolveCustom, categoryTotals, sortByDate,
    url, icon, hydrate, toast, confirmDialog, entryRow, download, downloadBlob, sampleData,
    getCurrency, setCurrency, getTheme, setTheme,
    isStandalone, canInstall, install
  };
})();
