(() => {
  "use strict";
  const find = id => document.getElementById("co-" + id);
  const results = find("results");
  if (!results) return;
  const query = find("query"), paper = find("paper"), type = find("type"), count = find("count");
  const fold = s => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae");
  const titles = new Map(Array.from(paper.options, o => [o.value, o.text]));
  const rows = Array.from(results.children, row => {
    const works = row.dataset.papers.split(" ");
    return {row, works, posts: row.dataset.posts.split(" ").filter(Boolean),
      text: fold([row.querySelector("strong").textContent, ...works.map(id => titles.get(id))].join("\n"))};
  });
  function render() {
    const word = fold(query.value.trim());
    let n = 0;
    for (const {row, works, posts, text} of rows) {
      const d = row.dataset;
      row.hidden = (paper.value && !works.includes(paper.value)) || (word && !text.includes(word)) ||
        (type.value === "wikipedia" && d.wiki !== "true") || (type.value === "social" && Number(d.social) === 0) ||
        (type.value === "post" && !(paper.value ? posts.includes(paper.value) : posts.length));
      if (!row.hidden) n++;
    }
    count.textContent = n + " of " + rows.length + " researchers · reviewed " + count.dataset.reviewed;
    find("empty").hidden = n !== 0;
  }
  const url = new URL(location.href);
  for (const [key, field] of [["paper", paper], ["links", type]]) {
    if ([...field.options].some(o => o.value === url.searchParams.get(key))) field.value = url.searchParams.get(key);
    field.addEventListener("change", () => {
      if (field.value) url.searchParams.set(key, field.value); else url.searchParams.delete(key);
      history.replaceState(null, "", url); render();
    });
  }
  query.addEventListener("input", render);
  for (const event of ["pointerover","focusin"]) results.addEventListener(event, e => {
    const row = e.target.closest(".co-row");
    if (row && !row.contains(e.relatedTarget)) row.classList.remove("co-dismissed");
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const showing = [...results.querySelectorAll(".co-row:hover, .co-row:focus-within")]
      .filter(row => row.querySelector(".co-peek").getClientRects().length);
    if (showing.length) {
      e.preventDefault();
      showing.forEach(row => row.classList.add("co-dismissed"));
    }
  });
  document.querySelector(".co-controls").hidden = false;
  render();
})();
