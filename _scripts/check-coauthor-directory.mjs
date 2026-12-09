import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

// This is a public export. Only reviewed bibliography, links and evidence belong here.
const d=JSON.parse(readFileSync(process.argv[2] ?? "coauthors/directory.json","utf8"));
const shape=(o,keys)=>assert.deepEqual(Object.keys(o).sort(),keys.split(" ").sort());
function url(value) {
  const u=new URL(value);
  assert.equal(u.protocol,"https:");
  assert(!u.username && !u.password && !u.port && !u.search);
  assert(!/^(?:localhost|\d+\.|workspace[.-])/i.test(u.hostname));
  return u;
}
const hosts={Wikipedia:/^[a-z-]+\.wikipedia\.org$/,Wikidata:/^www\.wikidata\.org$/,ORCID:/^orcid\.org$/,
  LinkedIn:/^www\.linkedin\.com$/,Bluesky:/^bsky\.app$/,X:/^x\.com$/};
const paperHosts=new Set(["doi.org","arxiv.org","ceur-ws.org","complexnetworks.org","www.ntnu.no","nva.sikt.no","danielthiloschroeder.org"]);
function unique(items) {assert.equal(new Set(items).size,items.length);}
shape(d,"version reviewed papers people posts");assert.equal(d.version,1);
assert(/^\d{4}-\d{2}-\d{2}$/.test(d.reviewed));
const works=new Set(d.papers.map(w=>w.id)),people=new Map(d.people.map(p=>[p.id,p]));
unique(d.papers.map(w=>w.id));unique(d.people.map(p=>p.id));unique(d.posts.map(p=>p.url));
for (const w of d.papers) {
  shape(w,"id title year url"); assert(w.title && Number.isInteger(w.year));assert(paperHosts.has(url(w.url).hostname));
}
for (const p of d.people) {
  shape(p,"id name papers profiles");assert(/^[a-z0-9-]+$/.test(p.id) && p.name.trim());
  unique(p.papers); assert(p.papers.length && p.papers.every(id=>works.has(id)));
  unique(p.profiles.map(l=>l.url.toLowerCase()));
  for (const l of p.profiles) {
    shape(l,"label url source");const u=url(l.url);url(l.source);
    const kind=l.label.replace(/ \([a-z-]+\)$/,"");assert(hosts[kind]?.test(u.hostname));
    if (kind==="Wikipedia") assert(/^\/wiki\/[^:]+$/.test(decodeURIComponent(u.pathname)));
    if (kind==="Wikidata") assert(/^\/wiki\/Q\d+$/.test(u.pathname));
    if (kind==="LinkedIn") assert(u.pathname.startsWith("/in/"));
  }
}
for (const p of d.posts) {
  shape(p,"author paper title platform url");assert(people.get(p.author)?.papers.includes(p.paper));
  assert(p.title && hosts[p.platform]?.test(url(p.url).hostname));
}
console.log(`Verified public directory: ${d.people.length} authors, ${works.size} publication records, ${d.posts.length} original post links`);
