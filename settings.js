/* Settings page: theme, currency, install, backup / restore, clear data */
(() => {
  const { $, $$, CURRENCIES, getEntries, setEntries, toast, confirmDialog, download, CATEGORIES } = PV;

  // ----- Theme -----
  function markTheme() {
    $$("#themeSeg .seg").forEach((b) => b.classList.toggle("active", b.dataset.theme === PV.getTheme()));
  }
  $("#themeSeg").addEventListener("click", (e) => {
    const b = e.target.closest(".seg");
    if (b) PV.setTheme(b.dataset.theme);
  });
  document.addEventListener("pv:theme", markTheme);
  markTheme();

  // ----- Currency -----
  const cur = $("#currency");
  Object.entries(CURRENCIES).forEach(([code, sym]) => cur.add(new Option(`${code} (${sym})`, code)));
  cur.value = PV.getCurrency();
  cur.addEventListener("change", () => {
    PV.setCurrency(cur.value);
    toast("Currency updated", "success");
  });

  // ----- Install status -----
  function showInstall() {
    const status = $("#installStatus");
    if (PV.isStandalone()) {
      status.className = "status-pill ok";
      status.textContent = "Installed: you are using the app";
    } else if (PV.canInstall()) {
      status.className = "status-pill ok";
      status.textContent = "Ready to install";
    } else {
      status.className = "status-pill";
      status.textContent = "Open this site in Chrome or Edge to install the app";
    }
  }
  document.addEventListener("pv:install-state", showInstall);
  showInstall();

  // ----- Data summary -----
  function renderCount() {
    const n = getEntries().length;
    $("#dataCount").textContent = `${n} ${n === 1 ? "entry" : "entries"} saved on this device`;
  }
  renderCount();

  // ----- Export -----
  $("#exportPdf").addEventListener("click", () => {
    const entries = getEntries();
    if (!entries.length) { toast("No entries to export yet", "info"); return; }
    const blob = PVPdf.buildReport(entries, {
      money: PV.money,
      categoryTotals: PV.categoryTotals,
      catName: PV.catName,
      formatDate: PV.formatDate,
      sortByDate: PV.sortByDate,
      totals: PV.totals,
      currency: PV.getCurrency()
    });
    PV.downloadBlob("paisavault-report.pdf", blob);
    toast("PDF report downloaded", "success");
  });

  $("#exportJson").addEventListener("click", () => {
    download("paisavault-backup.json", JSON.stringify(getEntries(), null, 2), "application/json");
    toast("Backup downloaded", "success");
  });

  // ----- Import -----
  const fileInput = $("#importFile");
  $("#importBtn").addEventListener("click", () => fileInput.click());

  function clean(raw, i) {
    if (!raw || typeof raw !== "object") return null;
    const title = String(raw.title ?? "").trim().slice(0, 60);
    const amount = Number(raw.amount);
    const type = raw.type === "income" ? "income" : raw.type === "expense" ? "expense" : null;
    const date = String(raw.date ?? "");
    if (!title || !isFinite(amount) || amount <= 0 || !type || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    let category = String(raw.category ?? "Other");
    let custom = String(raw.custom ?? "").trim().slice(0, 30);
    if (!CATEGORIES.includes(category)) { custom = custom || category.slice(0, 30); category = "Other"; }
    if (category !== "Other") custom = "";
    if (category === "Other" && !custom) custom = "Misc";
    const id = Number.isFinite(Number(raw.id)) ? Number(raw.id) : Date.now() + i;
    return { id, title, amount, category, custom, date, type };
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data)) throw new Error("not an array");
      const valid = data.map(clean).filter(Boolean);
      if (!valid.length) { toast("No valid entries found in that file", "danger"); return; }
      const have = new Set(getEntries().map((x) => x.id));
      const fresh = valid.filter((x) => !have.has(x.id));
      setEntries([...getEntries(), ...fresh]);
      renderCount();
      toast(`Imported ${fresh.length} new ${fresh.length === 1 ? "entry" : "entries"}`, "success");
    } catch (e) {
      toast("That file is not a valid PaisaVault backup", "danger");
    }
  });

  // ----- Sample data + clear -----
  $("#sampleBtn").addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: "Load sample data?",
      text: "About 45 demo entries will be added to your existing data. You can delete them anytime.",
      yes: "Add samples",
      danger: false
    });
    if (!ok) return;
    setEntries([...getEntries(), ...PV.sampleData()]);
    renderCount();
    toast("Sample data added", "success");
  });

  $("#clearBtn").addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: "Delete all data?",
      text: "Every entry will be removed from this device. Download a backup first if you may need it.",
      yes: "Delete everything"
    });
    if (!ok) return;
    setEntries([]);
    renderCount();
    toast("All data deleted", "danger");
  });
})();
