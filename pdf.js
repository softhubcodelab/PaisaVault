/* =========================================================
   PaisaVault — tiny PDF report maker (no libraries)
   A PDF is just text: a list of numbered objects, a table of
   their byte positions (xref) and a trailer. We build that
   text by hand, so the report downloads straight to the device.
   ========================================================= */
const PVPdf = (() => {
  "use strict";

  const PAGE_W = 595;   // A4 in points
  const PAGE_H = 842;

  // Helvetica character widths (1000 units per em) for ASCII 32..126, used to align / trim text
  const W = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const WB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

  // Standard PDF fonts only know basic characters: anything else becomes "?"
  const clean = (s) => String(s).replace(/[^\x20-\x7E]/g, "?");
  const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

  function textWidth(text, size, bold) {
    const table = bold ? WB : W;
    let w = 0;
    for (const ch of text) {
      const c = ch.charCodeAt(0);
      w += c >= 32 && c <= 126 ? table[c - 32] : 556;
    }
    return (w * size) / 1000;
  }

  function fit(text, size, bold, maxW) {
    let t = clean(text);
    if (textWidth(t, size, bold) <= maxW) return t;
    while (t.length > 1 && textWidth(t + "...", size, bold) > maxW) t = t.slice(0, -1);
    return t + "...";
  }

  const hex = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v.toFixed(3)).join(" ");
  };

  class Doc {
    constructor() {
      this.pages = [];
      this.newPage();
    }
    newPage() {
      this.ops = [];
      this.pages.push(this.ops);
    }
    // y is measured from the TOP of the page (easier to think about)
    rect(x, y, w, h, color) {
      this.ops.push(`${hex(color)} rg ${x.toFixed(2)} ${(PAGE_H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }
    line(x1, y1, x2, y2, color, width = 0.6) {
      this.ops.push(`${hex(color)} RG ${width} w ${x1.toFixed(2)} ${(PAGE_H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_H - y2).toFixed(2)} l S`);
    }
    text(x, y, str, { size = 10, bold = false, color = "#000000", align = "left", maxW } = {}) {
      let t = maxW ? fit(str, size, bold, maxW) : clean(str);
      const w = textWidth(t, size, bold);
      if (align === "right") x -= w;
      else if (align === "center") x -= w / 2;
      this.ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${hex(color)} rg ${x.toFixed(2)} ${(PAGE_H - y).toFixed(2)} Td (${esc(t)}) Tj ET`);
    }

    // Turn all pages into the final PDF text
    build(title) {
      const objs = [];
      const n = this.pages.length;
      objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
      const kids = this.pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ");
      objs[2] = `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`;
      objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
      objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
      this.pages.forEach((ops, i) => {
        const stream = ops.join("\n");
        objs[5 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
        objs[6 + i * 2] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
      });
      const infoId = objs.length;
      objs[infoId] = `<< /Title (${esc(clean(title))}) /Producer (PaisaVault) >>`;

      let out = "%PDF-1.4\n";
      const offsets = [];
      for (let id = 1; id < objs.length; id++) {
        offsets[id] = out.length;
        out += `${id} 0 obj\n${objs[id]}\nendobj\n`;
      }
      const xref = out.length;
      out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
      for (let id = 1; id < objs.length; id++) out += String(offsets[id]).padStart(10, "0") + " 00000 n \n";
      out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
      return new Blob([out], { type: "application/pdf" });
    }
  }

  // ---------- The expense report ----------
  function buildReport(entries, opts) {
    const { money, categoryTotals, catName, formatDate, sortByDate, totals, currency } = opts;
    const NAVY = "#0f1f4b", BLUE = "#2754e6", AMBER = "#ffb020";
    const INK = "#0e1730", MUTED = "#5b6785", GREEN = "#12a150", RED = "#e5484d";
    const M = 40;                       // page margin
    const CW = PAGE_W - M * 2;          // content width
    const doc = new Doc();
    const t = totals(entries);
    const fmt = (n) => `${currency} ${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const signed = (n) => (n < 0 ? "-" : "") + fmt(n);

    // Header band
    doc.rect(0, 0, PAGE_W, 112, NAVY);
    doc.rect(0, 108, PAGE_W, 4, AMBER);
    doc.text(M, 56, "PaisaVault", { size: 26, bold: true, color: "#ffffff" });
    doc.text(M, 78, "Expense Report", { size: 13, color: "#c7d3ff" });
    const now = new Date();
    doc.text(PAGE_W - M, 56, "Generated on", { size: 9, color: "#c7d3ff", align: "right" });
    doc.text(PAGE_W - M, 72, now.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }), { size: 12, bold: true, color: "#ffffff", align: "right" });

    // Summary boxes
    let y = 138;
    const boxW = (CW - 24) / 3;
    [
      ["TOTAL INCOME", fmt(t.income), GREEN],
      ["TOTAL EXPENSE", fmt(t.expense), RED],
      ["CURRENT BALANCE", signed(t.balance), t.balance < 0 ? RED : BLUE]
    ].forEach(([label, value, color], i) => {
      const x = M + i * (boxW + 12);
      doc.rect(x, y, boxW, 62, "#f1f5ff");
      doc.rect(x, y, boxW, 4, color);
      doc.text(x + 12, y + 24, label, { size: 8, bold: true, color: MUTED });
      doc.text(x + 12, y + 46, value, { size: 14, bold: true, color, maxW: boxW - 24 });
    });
    y += 82;
    const rate = t.income > 0 ? Math.round(((t.income - t.expense) / t.income) * 100) + "%" : "n/a";
    doc.text(M, y, `${entries.length} entries   |   Savings rate: ${rate}`, { size: 9, color: MUTED });
    y += 26;

    // Spending by category
    const cats = categoryTotals(entries);
    if (cats.length) {
      doc.text(M, y, "Spending by category", { size: 13, bold: true, color: NAVY });
      y += 8;
      doc.line(M, y, M + CW, y, AMBER, 1.5);
      y += 20;
      const sum = cats.reduce((s, c) => s + c.total, 0);
      cats.forEach((c) => {
        if (y > PAGE_H - 70) { doc.newPage(); y = 60; }
        const share = c.total / sum;
        doc.text(M, y, c.name, { size: 10, color: INK, maxW: 130 });
        doc.rect(M + 140, y - 8, 230, 9, "#e8eefc");
        doc.rect(M + 140, y - 8, Math.max(2, 230 * share), 9, c.color);
        doc.text(M + 380, y, Math.round(share * 100) + "%", { size: 10, color: MUTED });
        doc.text(M + CW, y, fmt(c.total), { size: 10, bold: true, color: INK, align: "right" });
        y += 20;
      });
      y += 14;
    }

    // Transactions table (repeats its header on every page)
    const cols = { date: M + 8, title: M + 88, cat: M + 262, type: M + 356, amt: M + CW - 8 };
    const tableHead = () => {
      doc.rect(M, y - 14, CW, 22, NAVY);
      const o = { size: 8.5, bold: true, color: "#ffffff" };
      doc.text(cols.date, y, "DATE", o);
      doc.text(cols.title, y, "TITLE", o);
      doc.text(cols.cat, y, "CATEGORY", o);
      doc.text(cols.type, y, "TYPE", o);
      doc.text(cols.amt, y, "AMOUNT", { ...o, align: "right" });
      y += 24;
    };

    if (y > PAGE_H - 140) { doc.newPage(); y = 60; }
    doc.text(M, y, "All transactions", { size: 13, bold: true, color: NAVY });
    y += 26;
    tableHead();

    sortByDate(entries).forEach((x, i) => {
      if (y > PAGE_H - 70) {
        doc.newPage();
        y = 50;
        tableHead();
      }
      if (i % 2 === 0) doc.rect(M, y - 13, CW, 20, "#f6f8ff");
      const income = x.type === "income";
      doc.text(cols.date, y, formatDate(x.date), { size: 9, color: MUTED });
      doc.text(cols.title, y, x.title, { size: 9.5, color: INK, maxW: 164 });
      doc.text(cols.cat, y, catName(x), { size: 9, color: INK, maxW: 86 });
      doc.text(cols.type, y, income ? "Income" : "Expense", { size: 9, bold: true, color: income ? GREEN : RED });
      doc.text(cols.amt, y, (income ? "+ " : "- ") + fmt(x.amount), { size: 9.5, bold: true, color: income ? GREEN : RED, align: "right" });
      y += 20;
    });
    doc.line(M, y - 8, M + CW, y - 8, "#dfe6f8", 0.8);

    // Footer on every page (now that we know the page count)
    const total = doc.pages.length;
    doc.pages.forEach((ops, i) => {
      doc.ops = ops;
      doc.line(M, PAGE_H - 44, M + CW, PAGE_H - 44, "#dfe6f8", 0.8);
      doc.text(M, PAGE_H - 28, "PaisaVault expense report", { size: 8.5, color: MUTED });
      doc.text(PAGE_W - M, PAGE_H - 28, `Page ${i + 1} of ${total}`, { size: 8.5, color: MUTED, align: "right" });
    });

    return doc.build("PaisaVault Expense Report");
  }

  return { buildReport };
})();
