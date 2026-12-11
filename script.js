/* =========================================================
   PaisaVault — application logic
   ========================================================= */

// ---------- Config ----------
const STORAGE_KEY = "expense-tracker-entries";
const THEME_KEY = "paisavault-theme";

const CATEGORIES = {
  Food:          { icon: "🍔", color: "#f59e0b" },
  Transport:     { icon: "🚗", color: "#38bdf8" },
  Shopping:      { icon: "🛍️", color: "#ec4899" },
  Bills:         { icon: "💡", color: "#a78bfa" },
  Health:        { icon: "💊", color: "#34d399" },
  Entertainment: { icon: "🎬", color: "#fb7185" },
  Education:     { icon: "📚", color: "#60a5fa" },
  Salary:        { icon: "💼", color: "#22c55e" },
  Freelance:     { icon: "💻", color: "#14b8a6" },
  Other:         { icon: "✨", color: "#94a3b8" }
};

// ---------- State ----------
let entries = loadEntries();
let editingId = null;
let pendingDeleteId = null;
let activeType = "all";

// ---------- DOM shortcuts ----------
const $ = (sel) => document.querySelector(sel);

const el = {
  greeting: $("#greeting"),
  balance: $("#balance"),
  income: $("#totalIncome"),
  expense: $("#totalExpense"),
  meterFill: $("#meterFill"),
  meterText: $("#meterText"),
  statCount: $("#statCount"),
  statBiggest: $("#statBiggest"),
  statTop: $("#statTop"),
  list: $("#list"),
  empty: $("#empty"),
  resultCount: $("#resultCount"),
  search: $("#search"),
  filterCategory: $("#filterCategory"),
  typeFilter: $("#typeFilter"),
  donut: $("#donut"),
  donutTotal: $("#donutTotal"),
  legend: $("#legend"),
  chartEmpty: $("#chartEmpty"),
  dialog: $("#entryDialog"),
  form: $("#entryForm"),
  formTitle: $("#formTitle"),
  title: $("#title"),
  amount: $("#amount"),
  date: $("#date"),
  category: $("#category"),
  customField: $("#customField"),
  customCategory: $("#customCategory"),
  formError: $("#formError"),
  submitBtn: $("#submitBtn"),
  confirmDialog: $("#confirmDialog"),
  confirmText: $("#confirmText"),
  toasts: $("#toasts"),
  themeToggle: $("#themeToggle")
};

// ---------- Storage ----------
function loadEntries() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch (err) {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

// ---------- Helpers ----------
function formatMoney(n) {
  return "Rs " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatShort(n) {
  return "Rs " + Math.round(n).toLocaleString("en-US");
}

function formatDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function todayISO() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function getFormType() {
  return el.form.querySelector('input[name="type"]:checked').value;
}

function setFormType(type) {
  el.form.querySelector(`input[name="type"][value="${type}"]`).checked = true;
}

function showToast(message, kind = "info") {
  const t = document.createElement("div");
  t.className = "toast " + kind;
  t.textContent = message;
  el.toasts.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// Smoothly count a number up/down inside an element
function animateMoney(node, target, formatter = formatMoney) {
  const from = node._value || 0;
  node._value = target;
  const start = performance.now();
  const duration = 600;

  function frame(now) {
    const p = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    node.textContent = formatter(from + (target - from) * eased);
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// ---------- Setup ----------
function setGreeting() {
  const h = new Date().getHours();
  const word = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  el.greeting.textContent = `${word} 👋 here’s your money at a glance`;
}

function fillCategories() {
  Object.keys(CATEGORIES).forEach((name) => {
    const opt = new Option(`${CATEGORIES[name].icon}  ${name}`, name);
    el.category.add(opt);
  });

  refreshFilter();
}

// Rebuild the filter dropdown (built-in categories + any custom ones the user typed)
function refreshFilter() {
  const current = el.filterCategory.value || "all";
  el.filterCategory.innerHTML = "";
  el.filterCategory.add(new Option("All categories", "all"));

  Object.keys(CATEGORIES).forEach((name) => {
    el.filterCategory.add(new Option(`${CATEGORIES[name].icon}  ${name}`, name));
  });

  const customs = [...new Set(
    entries.filter((x) => x.category === "Other" && x.custom).map((x) => x.custom)
  )].sort((a, b) => a.localeCompare(b));

  customs.forEach((name) => {
    el.filterCategory.add(new Option(`✨  ${name}`, "custom:" + name));
  });

  const stillExists = [...el.filterCategory.options].some((o) => o.value === current);
  el.filterCategory.value = stillExists ? current : "all";
}

// ---------- Custom ("Other") category helpers ----------
const CUSTOM_COLORS = ["#f472b6", "#2dd4bf", "#facc15", "#818cf8", "#fb923c", "#4ade80", "#c084fc", "#38bdf8"];

// The name shown to the user: the typed text for "Other", otherwise the category itself
function catName(x) {
  return x.category === "Other" && x.custom ? x.custom : x.category;
}

function hashColor(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CUSTOM_COLORS[h % CUSTOM_COLORS.length];
}

// Icon + colour for any category name (built-in or custom)
function styleFor(name) {
  return CATEGORIES[name] || { icon: "✨", color: hashColor(name) };
}

// Reuse the existing spelling if the same custom name (any letter case) was typed before
function resolveCustom(raw) {
  const clean = raw.replace(/\s+/g, " ").trim();
  const match = entries.find((x) => x.custom && x.custom.toLowerCase() === clean.toLowerCase());
  return match ? match.custom : clean;
}

// Show the extra input only when "Other" is selected
function toggleCustom() {
  const show = el.category.value === "Other";
  el.customField.classList.toggle("hidden", !show);
  if (!show) el.customCategory.value = "";
}

el.category.addEventListener("change", () => {
  toggleCustom();
  if (el.category.value === "Other") el.customCategory.focus();
});

// ---------- Add / Edit form ----------
function openForm(entry) {
  el.formError.textContent = "";

  if (entry) {
    editingId = entry.id;
    el.formTitle.textContent = "Edit Entry";
    el.submitBtn.textContent = "Update Entry";
    el.title.value = entry.title;
    el.amount.value = entry.amount;
    el.category.value = entry.category;
    el.customCategory.value = entry.custom || "";
    el.date.value = entry.date;
    setFormType(entry.type);
  } else {
    editingId = null;
    el.form.reset();
    el.formTitle.textContent = "New Entry";
    el.submitBtn.textContent = "Save Entry";
    el.date.value = todayISO();
    setFormType("expense");
  }

  toggleCustom();
  el.dialog.showModal();
  el.title.focus();
}

function closeForm() {
  el.dialog.close();
}

el.form.addEventListener("submit", (e) => {
  e.preventDefault();

  const title = el.title.value.trim();
  const amount = parseFloat(el.amount.value);
  const category = el.category.value;
  const date = el.date.value;
  const type = getFormType();

  if (!title) return (el.formError.textContent = "Please enter a title.");
  if (isNaN(amount) || amount <= 0) return (el.formError.textContent = "Amount must be greater than 0.");
  if (!date) return (el.formError.textContent = "Please pick a date.");

  const customRaw = el.customCategory.value.trim();
  if (category === "Other" && !customRaw) {
    el.formError.textContent = "Please tell us what “Other” is (e.g. Gym, Gift, Pet care).";
    el.customCategory.focus();
    return;
  }
  const custom = category === "Other" ? resolveCustom(customRaw) : "";

  if (editingId !== null) {
    const entry = entries.find((x) => x.id === editingId);
    if (entry) Object.assign(entry, { title, amount, category, custom, date, type });
    showToast("Entry updated ✨", "success");
  } else {
    entries.push({ id: Date.now(), title, amount, category, custom, date, type });
    showToast(type === "income" ? "Income added 💰" : "Expense added 🧾", "success");
  }

  saveEntries();
  closeForm();
  render();
});

$("#openAdd").addEventListener("click", () => openForm());
$("#fab").addEventListener("click", () => openForm());
$("#closeDialog").addEventListener("click", closeForm);
$("#cancelBtn").addEventListener("click", closeForm);

// Close dialogs when clicking on the dark backdrop
[el.dialog, el.confirmDialog].forEach((dlg) => {
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close();
  });
});

// ---------- Delete flow ----------
function askDelete(entry) {
  pendingDeleteId = entry.id;
  el.confirmText.textContent = `“${entry.title}” will be removed permanently.`;
  el.confirmDialog.showModal();
}

$("#confirmNo").addEventListener("click", () => el.confirmDialog.close());

$("#confirmYes").addEventListener("click", () => {
  const id = pendingDeleteId;
  el.confirmDialog.close();

  const node = el.list.querySelector(`[data-id="${id}"]`);
  const finish = () => {
    entries = entries.filter((x) => x.id !== id);
    saveEntries();
    render();
    showToast("Entry deleted", "danger");
  };

  if (node) {
    node.classList.add("removing");
    setTimeout(finish, 280);
  } else {
    finish();
  }
});

// ---------- Filtering ----------
function getVisibleEntries() {
  const q = el.search.value.trim().toLowerCase();
  const cat = el.filterCategory.value;

  return entries
    .filter((x) => {
      if (cat === "all") return true;
      if (cat.startsWith("custom:")) return x.category === "Other" && x.custom === cat.slice(7);
      return x.category === cat;
    })
    .filter((x) => activeType === "all" || x.type === activeType)
    .filter((x) => x.title.toLowerCase().includes(q) || catName(x).toLowerCase().includes(q))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
}

el.search.addEventListener("input", renderList);
el.filterCategory.addEventListener("change", renderList);

el.typeFilter.addEventListener("click", (e) => {
  const btn = e.target.closest(".seg");
  if (!btn) return;
  activeType = btn.dataset.type;
  el.typeFilter.querySelectorAll(".seg").forEach((b) => b.classList.toggle("active", b === btn));
  renderList();
});

// ---------- Rendering ----------
function renderSummary() {
  const income = entries.filter((x) => x.type === "income").reduce((s, x) => s + x.amount, 0);
  const expense = entries.filter((x) => x.type === "expense").reduce((s, x) => s + x.amount, 0);
  const balance = income - expense;

  animateMoney(el.balance, balance);
  animateMoney(el.income, income);
  animateMoney(el.expense, expense);
  el.balance.classList.toggle("negative", balance < 0);

  // Spending meter: how much of the income has been spent
  let pct = 0;
  if (income > 0) pct = Math.min((expense / income) * 100, 100);
  else if (expense > 0) pct = 100;
  el.meterFill.style.width = pct + "%";

  if (income === 0 && expense === 0) {
    el.meterText.textContent = "Add income to see your spending rate";
  } else if (income === 0) {
    el.meterText.textContent = "You have expenses but no income recorded yet";
  } else {
    el.meterText.textContent = `You’ve spent ${Math.round((expense / income) * 100)}% of your income`;
  }
}

function renderInsights() {
  const expenses = entries.filter((x) => x.type === "expense");

  el.statCount.textContent = entries.length;

  if (expenses.length === 0) {
    el.statBiggest.textContent = "—";
    el.statTop.textContent = "—";
    return;
  }

  const biggest = expenses.reduce((a, b) => (b.amount > a.amount ? b : a));
  el.statBiggest.textContent = `${biggest.title} · ${formatShort(biggest.amount)}`;

  const totals = categoryTotals();
  const top = totals[0];
  el.statTop.textContent = `${top.icon} ${top.name}`;
}

function renderList() {
  const visible = getVisibleEntries();
  el.list.innerHTML = "";
  el.empty.classList.toggle("hidden", visible.length > 0);
  el.resultCount.textContent = `${visible.length} ${visible.length === 1 ? "item" : "items"}`;

  visible.forEach((x, i) => {
    const info = CATEGORIES[x.category] || CATEGORIES.Other;

    const li = document.createElement("li");
    li.className = "item " + x.type;
    li.dataset.id = x.id;
    li.style.animationDelay = Math.min(i * 30, 300) + "ms";

    const icon = document.createElement("div");
    icon.className = "item-icon";
    icon.textContent = info.icon;
    icon.style.background = info.color + "26";

    const text = document.createElement("div");
    text.className = "item-info";
    const title = document.createElement("div");
    title.className = "item-title";
    title.textContent = x.title;
    const meta = document.createElement("div");
    meta.className = "item-meta";
    meta.textContent = `${catName(x)} • ${formatDate(x.date)}`;
    text.append(title, meta);

    const amount = document.createElement("div");
    amount.className = "item-amount";
    amount.textContent = (x.type === "income" ? "+ " : "− ") + formatMoney(x.amount);

    const actions = document.createElement("div");
    actions.className = "item-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "icon-btn";
    edit.textContent = "✏️";
    edit.title = "Edit";
    edit.setAttribute("aria-label", "Edit " + x.title);
    edit.addEventListener("click", () => openForm(x));

    const del = document.createElement("button");
    del.type = "button";
    del.className = "icon-btn delete";
    del.textContent = "🗑️";
    del.title = "Delete";
    del.setAttribute("aria-label", "Delete " + x.title);
    del.addEventListener("click", () => askDelete(x));

    actions.append(edit, del);
    li.append(icon, text, amount, actions);
    el.list.appendChild(li);
  });
}

// Returns [{name, total}] for expenses, largest first
function categoryTotals() {
  const map = {};
  entries
    .filter((x) => x.type === "expense")
    .forEach((x) => {
      const name = catName(x);
      map[name] = (map[name] || 0) + x.amount;
    });

  return Object.entries(map)
    .map(([name, total]) => ({ name, total, ...styleFor(name) }))
    .sort((a, b) => b.total - a.total);
}

function renderChart() {
  const totals = categoryTotals();
  const sum = totals.reduce((s, t) => s + t.total, 0);

  el.legend.innerHTML = "";
  el.chartEmpty.classList.toggle("hidden", totals.length > 0);
  el.donutTotal.textContent = formatShort(sum);

  if (totals.length === 0) {
    el.donut.style.background = "conic-gradient(var(--input-bg) 0 100%)";
    return;
  }

  // Build the conic-gradient segments for the donut
  let angle = 0;
  const stops = totals.map((t) => {
    const color = t.color;
    const from = angle;
    angle += (t.total / sum) * 100;
    return `${color} ${from}% ${angle}%`;
  });
  el.donut.style.background = `conic-gradient(${stops.join(", ")})`;

  totals.forEach((t) => {
    const info = t;
    const li = document.createElement("li");

    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.background = info.color;

    const name = document.createElement("span");
    name.textContent = `${info.icon} ${t.name}`;

    const pct = document.createElement("span");
    pct.className = "pct";
    pct.textContent = Math.round((t.total / sum) * 100) + "%";

    const amt = document.createElement("span");
    amt.className = "amt";
    amt.textContent = formatShort(t.total);

    li.append(dot, name, pct, amt);
    el.legend.appendChild(li);
  });
}

function render() {
  refreshFilter();
  renderSummary();
  renderInsights();
  renderList();
  renderChart();
}

// ---------- Theme ----------
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#0b1020" : "#f4f6fc");
  localStorage.setItem(THEME_KEY, theme);
}

el.themeToggle.addEventListener("click", () => {
  const now = document.documentElement.getAttribute("data-theme");
  applyTheme(now === "dark" ? "light" : "dark");
});

// ---------- Init ----------
fillCategories();
setGreeting();
applyTheme(localStorage.getItem(THEME_KEY) || "dark");
render();
