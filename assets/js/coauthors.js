(() => {
  "use strict";
  const root = document.querySelector(".co-directory");
  if (!root) return;
  const field = id => root.querySelector("#co-" + id);
  const query = field("query"), paper = field("paper"), type = field("type");
  const status = field("count"), results = field("results");
  const fold = s => s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ø/g,"o").replace(/æ/g,"ae");
  function el(tag, text) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function link(label, url) {
    const a = el("a", label);
    if (new URL(url).protocol !== "https:") throw Error("Invalid public link");
    a.href = url; a.rel = "noreferrer";
    return a;
  }
  function list(parent, title, items, render) {
    if (!items.length) return;
    const ul = el("ul");
    for (const item of items) {
      const li = el("li"); render(li,item); ul.append(li);
    }
    parent.append(el("h2",title),ul);
  }
  async function load() {
    const response = await fetch(root.dataset.directory, { credentials: "omit" });
    if (!response.ok) throw Error("Directory unavailable");
    const data = await response.json(), works = new Map(data.papers.map(w => [w.id,w]));
    const social = new Set(["LinkedIn","Bluesky","X","Fediverse"]);
    const sorted = [...data.papers].sort((a,b) => b.year-a.year || a.title.localeCompare(b.title));
    for (const w of sorted) paper.add(new Option(w.year+" · "+w.title,w.id));
    const entries = data.people.map(p => ({
      ...p, publications: sorted.filter(w=>p.papers.includes(w.id)), posts: data.posts.filter(x=>x.author===p.id),
      wiki: p.profiles.some(x=>x.label.startsWith("Wikipedia")), social: p.profiles.some(x=>social.has(x.label))
    })).sort((a,b)=>a.name.localeCompare(b.name));
    function render() {
      const term = fold(query.value.trim()), selected = paper.value, filter = type.value;
      const listNodes = document.createDocumentFragment();
      let count = 0;
      for (const p of entries) {
        const posts = p.posts.filter(x=>!selected || x.paper===selected);
        if (selected && !p.papers.includes(selected) || filter==="post" && !posts.length ||
          filter==="wikipedia" && !p.wiki || filter==="social" && !p.social) continue;
        if (term && !fold(p.name).includes(term) && !p.publications.some(w=>fold(w.title).includes(term))) continue;
        count++;
        const row=el("details"), head=el("summary"), body=el("div");
        row.className="co-entry"; body.className="co-content";
        head.append(el("strong",p.name),el("small",p.papers.length+(p.papers.length===1?" publication":" publications")));
        list(body,"Profiles",p.profiles,(li,x)=>{
          li.append(link(x.label,x.url));
          if (x.url!==x.source) { const a=link("Source",x.source); a.className="co-source"; a.setAttribute("aria-label","Source for "+p.name+"’s "+x.label+" link"); li.append(a); }
        });
        list(body,"Posts about the papers",posts,(li,x)=>li.append(link(x.platform+": "+x.title,x.url)," · "+works.get(x.paper).year));
        list(body,"Shared publications",p.publications,(li,w)=>li.append(w.year+" · ",link(w.title,w.url)));
        row.append(head,body);listNodes.append(row);
      }
      results.replaceChildren(listNodes);
      status.textContent=count+" of "+entries.length+" researchers · reviewed "+data.reviewed;
      if (!count) results.append(el("p","No researchers match these filters."));
    }
    const params = new URLSearchParams(location.search);
    if (works.has(params.get("paper"))) paper.value=params.get("paper");
    if (["wikipedia","social","post"].includes(params.get("links"))) type.value=params.get("links");
    query.addEventListener("input",render);
    function changed() {
      const url=new URL(location.href);
      for (const [key,v] of [["paper",paper.value],["links",type.value]]) {
        if (v) url.searchParams.set(key,v); else url.searchParams.delete(key);
      }
      history.replaceState(null,"",url); render();
    }
    paper.addEventListener("change",changed);type.addEventListener("change",changed);
    root.querySelector(".co-controls").hidden=false; render();
  }
  load().catch(()=>{status.textContent="The directory could not be loaded. The JSON link below opens the public data directly.";});
})();
