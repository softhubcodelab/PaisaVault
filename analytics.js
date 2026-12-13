/* Analytics page: period filter, donut chart, 6-month bars, insights */
(() => {
  const { $, money, moneyShort, animateNumber, totals, categoryTotals, getEntries, catName, formatDate, sortByDate } = PV;

  const periodEl = $("#period");

  function inPeriod(x) {
    const p = periodEl.value;
    if (p === "all") return true;
    const now = new Date();
    const d = new Date(x.date + "T00:00:00");
    if (p === "month") return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (p === "30d") return now - d <= 30 * 86400000 && d <= now;
    if (p === "year") return d.getFullYear() === now.getFullYear();
    return true;
  }

  function renderDonut(list) {
    const cats = categoryTotals(list);
    const sum = cats.reduce((s, c) => s + c.total, 0);
    const donut = $("#donut");
    const legend = $("#legend");
    legend.innerHTML = "";
    $("#donutTotal").textContent = moneyShort(sum);
    $("#chartEmpty").classList.toggle("hidden", cats.length > 0);

    if (!cats.length) {
      donut.style.background = "conic-gradient(var(--border) 0 100%)";
      return;
    }
    let angle = 0;
    const stops = cats.map((c) => {
      const from = angle;
      angle += (c.total / sum) * 100;
      return `${c.color} ${from}% ${angle}%`;
    });
    donut.style.background = `conic-gradient(${stops.join(", ")})`;

    cats.forEach((c) => {
      const li = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = c.color;
      const name = document.createElement("span");
      name.textContent = c.name;
      const pct = document.createElement("span");
      pct.className = "pct";
      pct.textContent = Math.round((c.total / sum) * 100) + "%";
      const amt = document.createElement("span");
      amt.className = "amt";
      amt.textContent = moneyShort(c.total);
      li.append(dot, name, pct, amt);
      legend.appendChild(li);
    });
  }

  // Last 6 months, income vs expense (always uses all data so the trend is visible)
  function renderBars() {
    const all = getEntries();
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleDateString("en-GB", { month: "short" }), inc: 0, exp: 0 });
    }
    all.forEach((x) => {
      const d = new Date(x.date + "T00:00:00");
      const slot = months.find((s) => s.y === d.getFullYear() && s.m === d.getMonth());
      if (slot) slot[x.type === "income" ? "inc" : "exp"] += x.amount;
    });
    const max = Math.max(1, ...months.flatMap((s) => [s.inc, s.exp]));
    const box = $("#bars");
    box.innerHTML = "";
    months.forEach((s) => {
      const col = document.createElement("div");
      col.className = "bar-col";
      col.title = `${s.label}: income ${money(s.inc)}, expense ${money(s.exp)}`;
      const pair = document.createElement("div");
      pair.className = "bar-pair";
      const a = document.createElement("div");
      a.className = "bar inc";
      const b = document.createElement("div");
      b.className = "bar exp";
      a.style.height = "0%";
      b.style.height = "0%";
      pair.append(a, b);
      const label = document.createElement("span");
      label.className = "bar-label";
      label.textContent = s.label;
      col.append(pair, label);
      box.appendChild(col);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        a.style.height = (s.inc / max) * 100 + "%";
        b.style.height = (s.exp / max) * 100 + "%";
      }));
    });
  }

  function render() {
    const list = getEntries().filter(inPeriod);
    const t = totals(list);

    animateNumber($("#aIncome"), t.income);
    animateNumber($("#aExpense"), t.expense);
    animateNumber($("#aBalance"), t.balance);
    $("#aBalance").classList.toggle("negative", t.balance < 0);
    $("#aSavings").textContent = t.income > 0 ? Math.round(((t.income - t.expense) / t.income) * 100) + "%" : "No income";

    renderDonut(list);
    renderBars();

    // Top 5 expenses
    const top = list.filter((x) => x.type === "expense").sort((a, b) => b.amount - a.amount).slice(0, 5);
    const ul = $("#topList");
    ul.innerHTML = "";
    $("#topEmpty").classList.toggle("hidden", top.length > 0);
    top.forEach((x) => {
      const li = document.createElement("li");
      const left = document.createElement("div");
      const name = document.createElement("span");
      name.textContent = x.title;
      const small = document.createElement("small");
      small.textContent = `${catName(x)} • ${formatDate(x.date)}`;
      left.append(name, small);
      const b = document.createElement("b");
      b.textContent = money(x.amount);
      li.append(left, b);
      ul.appendChild(li);
    });
  }

  periodEl.addEventListener("change", render);
  render();
})();
