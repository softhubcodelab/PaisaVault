/* Add / Edit page. Edit mode is add.html?edit=<id> */
(() => {
  const { $, CATEGORIES, getEntries, save, todayISO, resolveCustom, sortByDate, money, catName, formatDate } = PV;

  const form = $("#entryForm");
  const titleEl = $("#title");
  const amountEl = $("#amount");
  const dateEl = $("#date");
  const catEl = $("#category");
  const customField = $("#customField");
  const customEl = $("#customCategory");
  const errorEl = $("#formError");

  CATEGORIES.forEach((c) => catEl.add(new Option(c, c)));

  const typeInput = (v) => form.querySelector(`input[name="type"][value="${v}"]`);
  const getType = () => form.querySelector('input[name="type"]:checked').value;

  // "Other" shows an extra required input
  function toggleCustom() {
    const show = catEl.value === "Other";
    customField.classList.toggle("hidden", !show);
    if (!show) customEl.value = "";
  }
  catEl.addEventListener("change", () => {
    toggleCustom();
    if (catEl.value === "Other") customEl.focus();
  });

  // Edit mode?
  const editId = Number(new URLSearchParams(location.search).get("edit"));
  const editing = editId ? getEntries().find((x) => x.id === editId) : null;

  if (editing) {
    $("#pageTitle").textContent = "Edit Entry";
    $("#crumbNow").textContent = "Edit Entry";
    $("#pageSub").textContent = "Change the details below and save your update.";
    $("#cardTitle").textContent = "Update details";
    $("#submitBtn").textContent = "Update Entry";
    document.title = "Edit Entry — PaisaVault";
    titleEl.value = editing.title;
    amountEl.value = editing.amount;
    dateEl.value = editing.date;
    catEl.value = editing.category;
    customEl.value = editing.custom || "";
    typeInput(editing.type).checked = true;
  } else {
    dateEl.value = todayISO();
    if (editId) PV.toast("That entry no longer exists, adding a new one instead", "info");
  }
  toggleCustom();

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = titleEl.value.trim();
    const amount = parseFloat(amountEl.value);
    const date = dateEl.value;
    const category = catEl.value;
    const type = getType();
    const customRaw = customEl.value.trim();

    if (!title) return fail("Please enter a title.", titleEl);
    if (isNaN(amount) || amount <= 0) return fail("Amount must be greater than 0.", amountEl);
    if (!date) return fail("Please pick a date.", dateEl);
    if (category === "Other" && !customRaw) return fail("Please tell us what “Other” is (for example Gym, Gift or Pet care).", customEl);

    const custom = category === "Other" ? resolveCustom(customRaw) : "";
    const entries = getEntries();

    if (editing) {
      Object.assign(editing, { title, amount, category, custom, date, type });
    } else {
      entries.push({ id: Date.now(), title, amount, category, custom, date, type });
    }
    save();

    try {
      sessionStorage.setItem("pv-toast", JSON.stringify({
        msg: editing ? "Entry updated" : type === "income" ? "Income added" : "Expense added",
        kind: "success"
      }));
    } catch (err) { /* ignore */ }
    location.href = PV.url("transactions.html");
  });

  function fail(msg, field) {
    errorEl.textContent = msg;
    field.focus();
  }

  // Side card: latest entries for quick reference
  const recent = sortByDate(getEntries()).slice(0, 4);
  const list = $("#recentSide");
  if (!recent.length) {
    list.innerHTML = '<li class="muted">Nothing yet. Your latest entries will show here.</li>';
  } else {
    recent.forEach((x) => {
      const li = document.createElement("li");
      const left = document.createElement("div");
      const name = document.createElement("span");
      name.textContent = x.title;
      const small = document.createElement("small");
      small.textContent = `${catName(x)} • ${formatDate(x.date)}`;
      left.append(name, small);
      const b = document.createElement("b");
      b.textContent = (x.type === "income" ? "+ " : "− ") + money(x.amount);
      if (x.type === "income") b.style.color = "var(--income)";
      li.append(left, b);
      list.appendChild(li);
    });
  }
})();
