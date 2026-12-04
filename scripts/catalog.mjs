import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { editorial } from "./catalog-editorial.mjs";
import { paperLinks } from "./paper-links.mjs";
import { inferTopics, materials, methods, origins, primaryMethod, shortTopics, topicLabels, topics, types } from "./catalog-taxonomy.mjs";

const root = new URL("../", import.meta.url);
const file = (path) => new URL(path, root);
const read = (path) => readFile(file(path), "utf8");
const optionalRead = (path) => read(path).catch((error) => {
  if (error.code === "ENOENT") return "";
  throw error;
});
const command = process.argv[2];
assert(["import-atlas", "build", "check"].includes(command), "Usage: node scripts/catalog.mjs {import-atlas [catalog.json]|build|check}");
const atlasURL = "https://sci-genai.github.io/materials-atlas/data/catalog.json";
const localMetadata = "catalog/atlas-additions.jsonl";
const stampPath = "catalog/atlas-source.json";
const content = await read("README.md");
const updated = content.match(/^Last updated: (\d{4}-\d{2}-\d{2})\s*$/m)?.[1];
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "") && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
assert(validDate(updated), "The README needs a valid 'Last updated: YYYY-MM-DD' line");
const unique = (xs) => [...new Set(xs)];
const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const clean = (s) => s.replaceAll(/<[^>]+>/g, "").replaceAll("&#124;", "|").replaceAll("&amp;", "&")
  .replaceAll("&nbsp;", " ").replaceAll(/\\([|_*])/g, "$1").replaceAll(/\s+/g, " ").trim();
const titleKey = (s) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function webUrl(value) {
  const url = new URL(value);
  assert(/^https?:$/.test(url.protocol) && !url.username && !url.password, "Expected a public HTTP(S) link");
  return url;
}

function identity(value) {
  const url = webUrl(value);
  const site = url.hostname.toLowerCase().replace(/^www\./, "");
  const path = decode(url.pathname).replace(/\/$/, "");
  const arxiv = /(?:^|\/)(?:arxiv\.)?(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?$/i.exec(path)?.[1];
  if (arxiv && (/(^|\.)arxiv\.org$/.test(site) || /^\/10\.48550\/arxiv\./i.test(path))) return ["arxiv:" + arxiv, "arXiv:" + arxiv];
  const doi = /(?:^|\/)(10\.\d{4,9}\/.+)$/i.exec(path)?.[1]?.toLowerCase();
  if (doi) {
    const normalized = doi.replace(/\/v\d+$/i, "").replace(/\.v\d+$/i, "");
    return ["doi:" + normalized, normalized];
  }
  if (site === "openreview.net" && url.searchParams.has("id")) {
    const id = url.searchParams.get("id");
    return ["openreview:" + id, "OpenReview:" + id];
  }
  return [site + path + (path ? "" : url.search), ""];
}

// Keep the original table headings and columns compatible with the Atlas parser.
function parseLegacy(markdown) {
  let group, category;
  const rows = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      group = line === "## Awesome Algorithms" ? "Algorithms"
        : line === "## Awesome Surveys, Datasets, Benchmarks & Toolkits" ? "Resources" : "";
      category = "";
      continue;
    }
    if (line.startsWith("### ")) category = line.slice(4).trim();
    if (!group || !category || !line.startsWith("| ")) continue;
    const cols = line.slice(1, -1).split(/(?<!\\)\|/).map((s) => s.trim());
    const found = /\[\*\*(.+?)\*\*\]\((https?:\/\/[^)]+)\)/.exec(cols[0]);
    if (!found) continue;
    assert.equal(cols.length, 5, "Unexpected columns: " + found[1]);
    const type = group === "Algorithms" ? group : category;
    assert(types.includes(type), "Unexpected resource type " + type);
    const title = clean(found[1]);
    const date = cols[2].replaceAll(".", "-");
    const links = cols.slice(3).flatMap((col) => [...col.matchAll(/(?<!!)\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g)].map(([, label, url]) => ({ label: clean(label), url })));
    rows.push({ title, url: found[2], venue: clean(cols[1]), date: validDate(date) ? date : null,
      types: [type], origins: ["radar"], categories: [category], questions: inferTopics(title, category, type), links });
  }
  assert(rows.length >= 300, "Expected the original Radar collection; found " + rows.length + " rows");
  return rows;
}

function normalize(raw) {
  assert(typeof raw.title === "string" && raw.title.trim().length > 2, "A work needs a title");
  assert(typeof raw.venue === "string", raw.title + ": expected a venue field");
  const [id, identifier] = identity(raw.url);
  assert(raw.date === null || validDate(raw.date) && raw.date <= updated, "Invalid or future date for " + raw.title + ": " + raw.date);
  const precision = raw.date ? raw.datePrecision ?? "day" : null;
  assert(!precision || ["day", "month", "year"].includes(precision), "Unknown date precision: " + raw.title);
  assert(raw.types?.length && raw.types.every((type) => types.includes(type)), "Invalid types: " + raw.title);
  assert(raw.origins?.length && raw.origins.every((name) => Object.hasOwn(origins, name)), "Invalid provenance: " + raw.title);
  assert(raw.questions.every((topic) => topicLabels.has(topic)), "Invalid topics: " + raw.title);
  assert((raw.materials ?? []).every((material) => materials.has(material)), "Invalid material family: " + raw.title);
  for (const link of raw.links ?? []) { webUrl(link.url); assert(link.label?.trim(), "Unnamed resource: " + raw.title); }
  return {
    id, identifier, title: raw.title.trim(), url: webUrl(raw.url).href, venue: raw.venue.trim(),
    date: raw.date, datePrecision: precision,
    types: unique(raw.types), questions: unique(raw.questions), materials: unique(raw.materials ?? []),
    origins: unique(raw.origins), categories: unique(raw.categories ?? []), links: raw.links ?? [],
    ...(raw.summary ? { summary: raw.summary } : {}),
  };
}

const isReviewed = (paper) => paper.origins.some((o) => ["radar", "curated", "contributor"].includes(o));
function merge(rows) {
  const results = [];
  const keys = new Map();
  const titles = new Map();
  for (const item of rows) {
    const row = normalize(item);
    const label = titleKey(row.title);
    const previous = keys.get(row.id) ?? (label.length >= 36 ? titles.get(label) : undefined);
    const target = previous ?? row;
    if (previous) {
      if (isReviewed(row) || !isReviewed(previous)) target.types = unique([...previous.types, ...row.types]);
      if (row.date && (!target.date || (row.datePrecision === "day" && row.date < target.date))) {
        target.date = row.date;
        target.datePrecision = row.datePrecision;
      }
      for (const field of ["questions", "materials", "origins", "categories"]) target[field] = unique([...target[field], ...row[field]]);
      target.links = [...new Map([...target.links, ...row.links].map((link) => [link.url, link])).values()];
      if (row.url !== target.url && !target.links.some((link) => link.url === row.url)) {
        target.links.push({ label: row.identifier || "Other version", type: "Paper", url: row.url });
      }
      if (!target.summary && row.summary) target.summary = row.summary;
    } else results.push(row);
    keys.set(row.id, target);
    titles.set(label, target);
  }
  return results.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.title.localeCompare(b.title, "en"));
}

const legacySource = await read("catalog/legacy.md");
const legacy = parseLegacy(legacySource);
const lines = (rows) => rows.map((row) => JSON.stringify(row)).join("\n") + "\n";
const parseLines = (text) => text.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
if (command === "import-atlas") {
  const filename = process.argv[3];
  const source = JSON.parse(filename ? await readFile(resolve(filename), "utf8") : await fetch(atlasURL, {
    signal: AbortSignal.timeout(20000),
  }).then((response) => {
    if (!response.ok) throw new Error("Atlas returned HTTP " + response.status);
    return response.text();
  }));
  assert(validDate(source.asOf) && source.asOf <= updated, "Check the Atlas cutoff and update the README date before importing");
  assert(Array.isArray(source.papers) && source.papers.length >= 400, "Refusing to replace the Atlas supplement with a partial export");
  // Explicit provenance avoids feeding Radar's own tables back into its supplemental source.
  const candidates = source.papers.filter((paper) => Array.isArray(paper.origins) && !paper.origins.includes("radar"));
  assert(candidates.length >= 300 && source.papers.some((paper) => paper.origins?.includes("radar")), "Unexpected Atlas origins");
  const rows = merge(candidates);
  const before = parseLines(await optionalRead(localMetadata));
  const incoming = new Set(rows.map((row) => row.id));
  const missing = before.filter((work) => !incoming.has(work.id) && !legacy.some((item) => identity(item.url)[0] === work.id));
  assert(!missing.length, "Atlas would silently remove " + missing.length + " works; review the snapshot before replacing");
  await writeFile(file(localMetadata), lines(rows));
  await writeFile(file(stampPath), JSON.stringify({ url: atlasURL, through: source.asOf, records: rows.length }, null, 2) + "\n");
  console.log("Imported", rows.length, "Atlas records through", source.asOf);
}

const imported = parseLines(await read(localMetadata));
const meta = JSON.parse(await read(stampPath));
assert.equal(meta.records, imported.length, "Atlas snapshot count mismatch");
assert(validDate(meta.through) && meta.through <= updated && meta.url === atlasURL, "Invalid Atlas snapshot metadata");
assert(imported.every((paper) => paper.date === null || paper.date <= meta.through), "Future-dated Atlas record");
const contributed = parseLines(await optionalRead("catalog/contributions.jsonl"));
const { additions: verified, omit } = JSON.parse(await read("catalog/verified-links.json"));
const papers = merge([...legacy, ...contributed.map((work) => ({ ...work, origins: ["contributor"] })), ...imported])
  .map((paper) => normalize({
    ...paper,
    ...editorial[paper.id],
    links: [...new Map([...paper.links, ...(verified[paper.id] ?? [])]
      .filter((link) => !Object.hasOwn(omit, webUrl(link.url).href)).map((link) => [link.url, link])).values()],
  }));
assert.equal(new Set(papers.map((paper) => paper.id)).size, papers.length, "Repeated work ID");
for (const id of Object.keys(verified)) assert(papers.some((paper) => paper.id === id), "Unknown work in verified-links.json: " + id);
assert.deepEqual(paperLinks(papers.find(({ id }) => id === "arxiv:2302.14231")).map(({ label }) => label),
  ["Paper", "arXiv", "Code", "Project Page"]);
assert.deepEqual(paperLinks({ url: "https://www.biorxiv.org/content/10.1101/test" }).map(({ label }) => label), ["bioRxiv"]);
assert.deepEqual(paperLinks({ url: "https://doi.org/10.26434/chemrxiv.example" }).map(({ label }) => label), ["ChemRxiv"]);

const md = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll("\\", "\\\\").replaceAll("|", "\\|").replaceAll("[", "\\[").replaceAll("]", "\\]").replaceAll("*", "\\*")
  .replaceAll("_", "\\_").replaceAll("~", "\\~").replaceAll("`", "\\`").replace(/\s+/g, " ");
const href = (value) => webUrl(value).href.replaceAll("(", "%28").replaceAll(")", "%29");
const formatDate = (work) => !work.date ? "—" : work.datePrecision === "year" ? work.date.slice(0, 4)
  : work.datePrecision === "month" ? work.date.slice(0, 7) : work.date;
const titleLink = (work) => "[" + md(work.title) + "](" + href(work.url) + ")";
const sourceLabel = (work) => work.origins.map((origin) => origins[origin]).join("; ");
const auto = "<!-- Generated by scripts/catalog.mjs. Edit the source records, not this index. -->\n\n";
const makeTable = (headers, rows) => "|" + headers.join(" | ") + "|\n|" + headers.map(() => " --- ").join("|")
  + "|\n" + rows.map((cells) => "| " + cells.join(" | ") + " |").join("\n") + "\n";
const fullRow = (p) => [formatDate(p), titleLink(p), md(p.identifier || "—"), md(p.venue || "—"), md(p.types.join("; ")), md(sourceLabel(p))];
const topicRow = (p) => [formatDate(p), titleLink(p), md(p.venue || "—"), md(p.types.join("; ")), md(sourceLabel(p)),
  p.links.map(({ label, url }) => "[" + md(label) + "](" + href(url) + ")").join(" · ") || "—"];
const topicsHeader = ["Date", "Work", "Venue", "Type", "Source", "Companion links"];
const slug = (heading) => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
const stripComments = (markdown) => markdown.replace(/<!--[\s\S]*?-->/g, "");
const primaryResource = (work) => work.types.find((type) => type !== "Algorithms");

function replaceBlock(text, start, end, body) {
  const i = text.indexOf(start);
  const j = text.indexOf(end, i + start.length);
  assert(i >= 0 && j > i && text.indexOf(start, i + 1) < 0, "Missing or ambiguous marker: " + start);
  return text.slice(0, i) + start + "\n" + body.trimEnd() + "\n" + text.slice(j);
}

function renderReadme() {
  const methodGroups = new Map(methods.map(([id]) => [id, []]));
  const resourceGroups = new Map(types.slice(1).map((type) => [type, []]));
  for (const paper of papers) {
    const resource = primaryResource(paper);
    if (resource) resourceGroups.get(resource).push(paper);
    else methodGroups.get(editorial[paper.id]?.method ?? primaryMethod(paper)).push(paper);
  }
  const groups = [...methodGroups.values(), ...resourceGroups.values()];
  assert.equal(new Set(groups.flat().map((work) => work.id)).size, papers.length, "README must list each work exactly once");

  const readmeHeaders = ["Work", "Date", "Venue", "Topics & source", "Links"];
  function row(work) {
    const tags = work.questions.map((id) => shortTopics[id]).join(" · ");
    const provenance = "<sub>" + md(sourceLabel(work)) + "</sub>";
    return [
      titleLink(work) + (work.identifier ? "<br><sub>" + md(work.identifier) + "</sub>" : ""),
      formatDate(work),
      md(work.venue || "—"),
      tags ? md(tags) + "<br>" + provenance : provenance,
      paperLinks(work).map(({ label, url }) => "[" + md(label) + "](" + href(url) + ")").join(" · "),
    ];
  }
  const table = (group) => makeTable(readmeHeaders, group.map(row));
  const back = "[Back to contents](#table-of-contents)";
  const nav = makeTable(["Method", "Primary contribution", "Works"],
    methods.map(([id, label, description]) => ["[" + label + "](#" + slug(label) + ")", description, String(methodGroups.get(id).length)]));
  const resourceNav = [...resourceGroups].map(([type, group]) => "[" + type + "](#" + slug(type) + ") (" + group.length + ")").join(" · ");

  const visible = "## Table of Contents\n\n"
    + "[Full literature catalog](#full-literature-catalog) · [Methods](#methods) · [Research resources](#research-resources)\n\n"
    + nav + "\n**Research resources:** " + resourceNav + "\n\n"
    + "**Project:** [Community](#community) · [Citation](#citation) · [Contact](#contact) · [Acknowledgements](#acknowledgements) · [TODO](#todo)\n\n"
    + "## Full literature catalog\n\n"
    + "**" + papers.length + " works**, shown below from newest to oldest within each section. Use your browser's Find command to search by title, DOI, arXiv ID, venue, or topic.\n\n"
    + "Methods are grouped by what they primarily do. Surveys, datasets, benchmarks, and toolkits are grouped by the resource they release. Each work has one home; the topic column records overlapping research questions. **Paper** links to a published version; preprints use the platform name. Code and project links appear when available.\n\n"
    + "See the [catalog guide](catalog/README.md) for source labels and inclusion criteria, the [chronological index](catalog/INDEX.md) for a year-first view, or the [web Atlas](https://sci-genai.github.io/materials-atlas/) for interactive filters.\n\n"
    + "## Methods\n\n"
    + methods.map(([id, label, description]) => "### " + label + "\n\n" + description + " " + back + "\n\n" + table(methodGroups.get(id))).join("\n")
    + "\n## Research resources\n\n"
    + [...resourceGroups].map(([type, group]) => "### " + type + "\n\n" + back + "\n\n" + table(group)).join("\n");
  const withVisible = replaceBlock(content, "<!-- BEGIN GENERATED CATALOG -->", "<!-- END GENERATED CATALOG -->", visible);
  assert(!legacySource.includes("-->"), "Unexpected comment terminator in compatibility input");
  const rendered = replaceBlock(withVisible, "<!-- BEGIN ATLAS COMPATIBILITY FEED", "END ATLAS COMPATIBILITY FEED -->", legacySource);
  // Atlas still reads the original two Markdown headings from raw README text.
  // Keep its input byte-for-byte without displaying a second copy of these works.
  assert.deepEqual(parseLegacy(rendered), legacy, "The Materials Atlas raw README contract changed");
  assert(Buffer.byteLength(rendered) < 500 * 1024, "GitHub truncates README files beyond 500 KiB");
  return rendered;
}

const yearGroups = new Map();
for (const p of papers) {
  const year = p.date?.slice(0, 4) ?? "Undated";
  if (!yearGroups.has(year)) yearGroups.set(year, []);
  yearGroups.get(year).push(p);
}
const output = new Map();
output.set("README.md", renderReadme());
output.set("catalog/works.jsonl", lines(papers));
output.set("catalog/INDEX.md", auto + "# All works\n\n[Catalog guide](README.md) · [Surveys, datasets, benchmarks & toolkits](RESOURCES.md) · [JSONL export](works.jsonl)\n\n"
  + papers.length + " distinct works. Use your browser’s find command to search for a title, DOI, arXiv ID, or venue. Dates have the precision reported by the source.\n\n"
  + [...yearGroups.keys()].map((year) => "[" + year + "](#" + year.toLowerCase() + ")").join(" · ") + "\n"
  + [...yearGroups].map(([year, group]) => "\n## " + year + "\n\n" + makeTable(["Date", "Work", "Identifier", "Venue", "Type", "Source"], group.map(fullRow))).join(""));

for (const [id, label] of topics) {
  const group = papers.filter((paper) => paper.questions.includes(id));
  output.set("catalog/topics/" + id + ".md", auto + "# " + label + "\n\n[Catalog guide](../README.md) · [All works](../INDEX.md)\n\n"
    + group.length + " works tagged for this research question. Topic tags can overlap.\n\n" + makeTable(topicsHeader, group.map(topicRow)));
}
const other = papers.filter((paper) => !paper.questions.length);
output.set("catalog/topics/uncategorized.md", auto + "# Additional & cross-cutting works\n\n[Catalog guide](../README.md) · [All works](../INDEX.md)\n\n"
  + "Works that do not yet have a specific research-question tag.\n\n" + makeTable(topicsHeader, other.map(topicRow)));
output.set("catalog/RESOURCES.md", auto + "# Surveys, datasets, benchmarks & toolkits\n\n[Catalog guide](README.md) · [All works](INDEX.md)\n\n"
  + types.slice(1).map((type) => "[" + type + "](#" + type.toLowerCase() + ")").join(" · ") + "\n"
  + types.slice(1).map((type) => "\n## " + type + "\n\n" + makeTable(topicsHeader,
    papers.filter((paper) => paper.types.includes(type)).map(topicRow))).join(""));

if (command !== "check") await mkdir(file("catalog/topics/"), { recursive: true });
for (const [path, value] of output) {
  if (command === "check") assert(await read(path) === value, path + " is stale; run node scripts/catalog.mjs build");
  else await writeFile(file(path), value);
}

function anchors(markdown) {
  return new Set([...stripComments(markdown).matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, heading]) => slug(heading)));
}
const guides = ["catalog/README.md", ...[...output.keys()].filter((name) => name.endsWith(".md"))];
for (const path of guides) {
  const markdown = stripComments(output.get(path) ?? await read(path));
  for (const hit of markdown.matchAll(/\]\(([^()<>\s]+)\)|\bhref="([^"]+)"/g)) {
    const value = hit[1] ?? hit[2];
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) continue;
    const [relative, anchor] = value.split("#");
    if (!relative && !anchor) continue;
    const target = relative ? new URL(relative, file(path)) : file(path);
    const text = relative ? await readFile(target, "utf8") : markdown;
    if (anchor) assert(anchors(text).has(decode(anchor)), path + ": broken section link to " + value);
  }
}
console.log(papers.length + " distinct works; " + legacy.length + " legacy rows; " + imported.length + " Atlas additions; " + contributed.length + " contributed rows.");
