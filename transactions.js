/* Transactions page: search, category / type filter, sort, load more */
(() => {
  const { $, money, animateNumber, totals, catName, sortByDate, getEntries, entryRow, CATEGORIES, icon } = PV;

  const PAGE_SIZE = 10;
  let shown = PAGE_SIZE;
  let activeType = "all";

  const params = new URLSearchParams(location.search);
  const searchBox = $("#fSearch");
  const fCategory = $("#fCategory");
  const fSort = $("#fSort");

  if (params.get("q")) searchBox.value = params.get("q");

  // Live search while typing
  searchBox.addEventListener("input", () => { shown = PAGE_SIZE; renderList(); });

  function buildCategoryFilter() {
    const keep = fCategory.value || params.get("cat") || "all";
    fCategory.innerHTML = "";
    fCategory.add(new Option("All categories", "all"));
    CATEGORIES.forEach((c) => fCategory.add(new Option(c, c)));
    const customs = [...new Set(getEntries().filter((x) => x.category === "Other" && x.custom).map((x) => x.custom))]
      .sort((a, b) => a.localeCompare(b));
    customs.forEach((c) => fCategory.add(new Option(c + " (custom)", "custom:" + c)));
    fCategory.value = [...fCategory.options].some((o) => o.value === keep) ? keep : "all";
  }

  function visibleEntries() {
    const q = searchBox.value.trim().toLowerCase();
    const cat = fCategory.value;
    let list = getEntries()
      .filter((x) => {
        if (cat === "all") return true;
        if (cat.startsWith("custom:")) return x.category === "Other" && x.custom === cat.slice(7);
        return x.category === cat;
      })
      .filter((x) => activeType === "all" || x.type === activeType)
      .filter((x) => !q || x.title.toLowerCase().includes(q) || catName(x).toLowerCase().includes(q));

    switch (fSort.value) {
      case "oldest": list = sortByDate(list).reverse(); break;
      case "high": list = list.sort((a, b) => b.amount - a.amount); break;
      case "low": list = list.sort((a, b) => a.amount - b.amount); break;
      default: list = sortByDate(list);
    }
    return list;
  }

  function renderTotals() {
    const t = totals(getEntries());
    animateNumber($("#sumIncome"), t.income);
    animateNumber($("#sumExpense"), t.expense);
    animateNumber($("#sumBalance"), t.balance);
    $("#sumBalance").classList.toggle("negative", t.balance < 0);
  }

  function renderList() {
    const all = visibleEntries();
    const list = $("#list");
    list.innerHTML = "";

    all.slice(0, shown).forEach((x) => list.appendChild(entryRow(x, refresh)));

    const t = totals(all);
    $("#resultCount").innerHTML = `Showing <strong>${Math.min(shown, all.length)}</strong> of <strong>${all.length}</strong> ${all.length === 1 ? "entry" : "entries"}`;
    $("#resultSum").textContent = all.length ? `Net: ${money(t.balance)}` : "";
    $("#empty").classList.toggle("hidden", all.length > 0);
    $("#loadMoreWrap").classList.toggle("hidden", all.length <= shown);
  }

  function refresh() {
    buildCategoryFilter();
    renderTotals();
    renderList();
  }

  fCategory.addEventListener("change", () => { shown = PAGE_SIZE; renderList(); });
  fSort.addEventListener("change", () => { shown = PAGE_SIZE; renderList(); });
  $("#fType").addEventListener("click", (e) => {
    const b = e.target.closest(".seg");
    if (!b) return;
    activeType = b.dataset.type;
    document.querySelectorAll("#fType .seg").forEach((s) => s.classList.toggle("active", s === b));
    shown = PAGE_SIZE;
    renderList();
  });
  $("#loadMore").addEventListener("click", () => { shown += PAGE_SIZE; renderList(); });
  // Refresh: clear the search and filters and reload the page
  $("#fRefresh").addEventListener("click", () => { location.href = PV.url("transactions.html"); });

  refresh();
})();
