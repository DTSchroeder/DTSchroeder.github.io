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
  LinkedIn:/^www\.linkedin\.com$/,Bluesky:/^bsky\.app$/,X:/^x\.com$/,
  GitHub:/^github\.com$/,Instagram:/^www\.instagram\.com$/,Fediverse:/^(?:mastodon\.social|mstdn\.social|saturation\.social|chaos\.social)$/,
  Facebook:/^www\.facebook\.com$/,TikTok:/^www\.tiktok\.com$/,YouTube:/^www\.youtube\.com$/};
export const socialPlatforms = Object.keys(hosts).filter(k => !["ORCID","Wikipedia","Wikidata"].includes(k));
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
  shape(p,p.contact ? "id name papers profiles contact" : "id name papers profiles");
  assert(/^[a-z0-9-]+$/.test(p.id) && !["papers","accounts","index"].includes(p.id) && p.name.trim());
  if (p.contact) {shape(p.contact,"label url");assert(p.contact.label.trim());url(p.contact.url);}
  unique(p.papers); assert(p.papers.length && p.papers.every(id=>works.has(id)));
  unique(p.profiles.map(l=>l.url.toLowerCase()));
  for (const l of p.profiles) {
    shape(l,"label url source");const u=url(l.url);url(l.source);
    const kind=l.label.replace(/ \([a-z-]+\)$/,"");assert(hosts[kind]?.test(u.hostname));
    if (kind==="Wikipedia") assert(/^\/wiki\/[^:]+$/.test(decodeURIComponent(u.pathname)));
    if (kind==="Wikidata") assert(/^\/wiki\/Q\d+$/.test(u.pathname));
    if (kind==="LinkedIn") assert(u.pathname.startsWith("/in/"));
    if (kind==="Bluesky") assert(/^\/profile\/[a-z0-9.-]+\.[a-z]+\/?$/i.test(u.pathname));
    if (kind==="X") assert(/^\/[a-z0-9_]{1,15}\/?$/i.test(u.pathname));
    if (kind==="GitHub" || kind==="Instagram") assert(/^\/[a-z0-9_.-]+\/?$/i.test(u.pathname));
    if (kind==="Fediverse") assert(/^\/@[a-z0-9_]+\/?$/i.test(u.pathname));
    if (kind==="TikTok" || kind==="YouTube") assert(/^\/@[\w.-]+\/?$/i.test(u.pathname));
    if (kind==="Facebook") assert(/^\/[\w.]+\/?$/.test(u.pathname));
  }
}
for (const p of d.posts) {
  shape(p,"author paper title platform url");assert(people.get(p.author)?.papers.includes(p.paper));
  assert(p.title && hosts[p.platform]?.test(url(p.url).hostname));
}
console.log(`Verified public directory: ${d.people.length} authors, ${works.size} publication records, ${d.posts.length} original post links`);
