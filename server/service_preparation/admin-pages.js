// Phones show each entry of a list as a card (admin-layout.css). There the column
// headings are hidden, so every cell gets the heading of its column as a label.
document.addEventListener("DOMContentLoaded", () => {
  for (const table of document.querySelectorAll("#result_list, .inline-group .tabular table")) {
    const labels = [];
    for (const heading of table.querySelectorAll("thead th")) {
      const text = (heading.querySelector(".text") || heading).textContent.trim();
      for (let column = 0; column < heading.colSpan; column += 1) labels.push(text);
    }
    for (const row of table.querySelectorAll("tbody tr")) {
      let column = 0;
      for (const cell of row.cells) {
        if (labels[column] && !cell.matches(".action-checkbox, .original")) cell.dataset.label = labels[column];
        column += cell.colSpan;
      }
    }
    table.classList.add("admin-cards");
  }
});

// Calendar: the end of a new entry follows its start by one hour. An end chosen
// by hand stays, unless the new start would lie after it.
document.addEventListener("DOMContentLoaded", () => {
  const start = document.querySelector('.cal-form [name="start_time"]');
  const end = document.querySelector('.cal-form [name="end_time"]');
  if (!start || !end) return;
  let chosen = "keepEnd" in end.dataset;
  end.addEventListener("input", () => { chosen = true; });
  start.addEventListener("input", () => {
    if (!start.value || (chosen && end.value > start.value)) return;
    const [hours, minutes] = start.value.split(":").map(Number);
    // The last choice of the day: the fields count in steps of five minutes.
    const total = Math.min(hours * 60 + minutes + 60, 23 * 60 + 55);
    end.value = [Math.floor(total / 60), total % 60].map((part) => String(part).padStart(2, "0")).join(":");
    chosen = false;
  });
});

// Handys: Die Startseite zeigt zuerst, was ansteht, und den Schnellzugriff. Ordnerbaum und
// alle Bereiche liegen zugeklappt darunter; admin-overview.css blendet sie bis dahin aus.
document.addEventListener("DOMContentLoaded", () => {
  const layout = document.querySelector(".admin-explorer-home > .admin-explorer-layout");
  if (!layout || !matchMedia("(max-width: 820px)").matches) return;
  const all = document.createElement("details");
  const summary = document.createElement("summary");
  all.className = "service-all-areas";
  summary.textContent = "Alle Bereiche";
  layout.before(all);
  all.append(summary, layout);
});

// Ordnerbaum der Startseite: Ein angetippter Bereich rollt in den Blick, sanft nur, wenn
// das Gerät nicht um weniger Bewegung bittet. Stand früher inline im Template.
document.addEventListener("DOMContentLoaded", () => {
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  for (const summary of document.querySelectorAll("[data-tree-summary]")) {
    summary.addEventListener("click", () => {
      const target = document.getElementById(summary.dataset.treeSummary || "");
      if (target) requestAnimationFrame(() => target.scrollIntoView({ behavior, block: "start" }));
    });
  }
});
