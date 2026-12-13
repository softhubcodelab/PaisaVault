/* Home page: hero balance card, insights, recent transactions */
(() => {
  const { $, money, moneyShort, animateNumber, totals, categoryTotals, sortByDate, getEntries, entryRow, formatDate } = PV;

  function render() {
    const entries = getEntries();
    const t = totals(entries);

    animateNumber($("#heroBalance"), t.balance);
    animateNumber($("#heroIncome"), t.income);
    animateNumber($("#heroExpense"), t.expense);

    // Spending meter inside the hero card
    let pct = 0;
    if (t.income > 0) pct = Math.min((t.expense / t.income) * 100, 100);
    else if (t.expense > 0) pct = 100;
    $("#meterFill").style.width = pct + "%";
    $("#meterText").textContent =
      t.income === 0 && t.expense === 0 ? "Add your first entry to see your spending rate"
      : t.income === 0 ? "Expenses recorded, but no income yet"
      : `You have spent ${Math.round((t.expense / t.income) * 100)}% of your income`;

    // Required top summary cards
    animateNumber($("#sumIncome"), t.income);
    animateNumber($("#sumExpense"), t.expense);
    animateNumber($("#sumBalance"), t.balance);
    $("#sumBalance").classList.toggle("negative", t.balance < 0);

    // Insights
    const expenses = entries.filter((x) => x.type === "expense");
    $("#statCount").textContent = entries.length;
    if (expenses.length) {
      const big = expenses.reduce((a, b) => (b.amount > a.amount ? b : a));
      $("#statBiggest").textContent = `${big.title} (${moneyShort(big.amount)})`;
      $("#statTop").textContent = categoryTotals(entries)[0].name;
    } else {
      $("#statBiggest").textContent = "No expenses yet";
      $("#statTop").textContent = "No expenses yet";
    }
    $("#statSavings").textContent = t.income > 0 ? Math.round(((t.income - t.expense) / t.income) * 100) + "%" : "No income yet";

    // Bottom banner: first-time message only while there are no entries
    const has = entries.length > 0;
    $("#ctaTitle").textContent = has ? "Keep your money on track" : "Ready to take control of your money?";
    $("#ctaText").textContent = has
      ? `You have ${entries.length} ${entries.length === 1 ? "entry" : "entries"} so far. Add the next one or check where your money is going.`
      : "It takes less than a minute to add your first entry.";
    $("#ctaAdd").textContent = has ? "Add new entry" : "Add your first entry";
    $("#ctaMore").classList.toggle("hidden", !has);

    // Recent transactions
    const list = $("#recent");
    list.innerHTML = "";
    const recent = sortByDate(entries).slice(0, 5);
    $("#recentEmpty").classList.toggle("hidden", recent.length > 0);
    recent.forEach((x) => list.appendChild(entryRow(x, render)));
  }

  render();
})();
