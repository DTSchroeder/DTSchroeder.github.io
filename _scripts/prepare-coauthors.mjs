// Generate Jekyll inputs from the reviewed public snapshot, never from the private People table.
import {socialPlatforms} from "./check-coauthor-directory.mjs";
import {mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync} from "node:fs";

const directory = JSON.parse(readFileSync("coauthors/directory.json", "utf8"));
const platforms = new Set(socialPlatforms);
const alphabetic = (a, b) => a.name.localeCompare(b.name, "en");
const papers = [...directory.papers].sort((a, b) => b.year - a.year || a.title.localeCompare(b.title, "en"));
const people = [...directory.people].sort(alphabetic).map(person => {
  const social = person.profiles.filter(link => platforms.has(link.label));
  return {...person, social, academic: person.profiles.filter(link => !platforms.has(link.label)),
    publications: papers.filter(p => person.papers.includes(p.id)),
    posts: directory.posts.filter(post => post.author === person.id),
    wiki: person.profiles.some(link => link.label.startsWith("Wikipedia"))};
});
const accounts = [...platforms].sort().map(label => ({label, entries: people.flatMap(p =>
  p.social.filter(link => link.label === label).map(link => ({id:p.id, name:p.name, ...link})))
})).filter(group => group.entries.length);
const views = {reviewed:directory.reviewed, people:Object.fromEntries(people.map(p => [p.id,p])),
  ids:people.map(p => p.id), accounts,
  papers:papers.map(w => ({...w, count:people.filter(p => p.papers.includes(w.id)).length}))};
writeFileSync("_data/coauthor_views.json", JSON.stringify(views));
const dir = "_pages/generated-coauthors";
mkdirSync(dir, {recursive:true});
for (const name of readdirSync(dir)) {
  if (/^[a-z0-9-]+\.html$/.test(name) && !views.people[name.slice(0,-5)]) unlinkSync(dir + "/" + name);
}
for (const p of people) {
  writeFileSync(dir + "/" + p.id + ".html", ["---", "layout: coauthor", "author_profile: false",
    "title: " + JSON.stringify(p.name), "permalink: /coauthors/" + p.id + "/", "person_id: " + p.id,
    "description: " + JSON.stringify("Publications with Daniel Thilo Schroeder and public profiles for " + p.name + "."), "---", ""].join("\n"));
}
console.log("Prepared " + people.length + " public co-author pages.");
