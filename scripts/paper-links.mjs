const labels = {
  paper: "Paper", arxiv: "arXiv", chemrxiv: "ChemRxiv", biorxiv: "bioRxiv", medrxiv: "medRxiv",
  "research-square": "Research Square", techrxiv: "TechRxiv", preprints: "Preprints.org",
  ssrn: "SSRN", openreview: "OpenReview", "materials-cloud": "Materials Cloud", preprint: "Preprint",
  code: "Code", project: "Project Page", data: "Data", benchmark: "Benchmark", docs: "Docs", models: "Models",
};
const priority = Object.keys(labels);
const on = (host, domain) => host === domain || host.endsWith("." + domain);

function safe(value) {
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) return url;
  } catch { /* Skip invalid destinations. */ }
  return null;
}

function arxivId(url) {
  if (on(url.hostname, "arxiv.org")) {
    return /^\/(?:abs|pdf|html)\/(\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?(?:\.pdf)?\/?$/i.exec(url.pathname)?.[1];
  }
  if (url.hostname === "doi.org") return /^\/10\.48550\/arxiv\.(\d{4}\.\d{4,5})(?:v\d+)?$/i.exec(url.pathname)?.[1];
}

function platform(url) {
  const host = url.hostname, path = url.pathname.toLowerCase();
  if (arxivId(url)) return "arxiv";
  if (on(host, "biorxiv.org")) return "biorxiv";
  if (on(host, "medrxiv.org")) return "medrxiv";
  if (on(host, "chemrxiv.org") || /\/10\.26434\/chemrxiv\./.test(path)) return "chemrxiv";
  if (on(host, "researchsquare.com") || /\/10\.21203\/rs\./.test(path)) return "research-square";
  if (on(host, "techrxiv.org") || /\/10\.36227\/techrxiv\./.test(path)) return "techrxiv";
  if (on(host, "preprints.org") || /\/10\.20944\/preprints/.test(path)) return "preprints";
  if (on(host, "ssrn.com") || /\/10\.2139\/ssrn\./.test(path)) return "ssrn";
  if (on(host, "openreview.net")) return "openreview";
  if (on(host, "materialscloud.org")) return "materials-cloud";
  if (/\/10\.(?:1101|31219|31223|31224)\//.test(path)) return "preprint";
}

function kind(resource, url, primary) {
  const declared = String(resource.type ?? "").toLowerCase();
  const caption = String(resource.label ?? "").toLowerCase();
  const publicationPlatform = platform(url);
  if (publicationPlatform) return publicationPlatform;
  if (declared === "code") return "code";
  if (declared === "models") return "models";
  if (on(url.hostname, "huggingface.co")) {
    if (url.pathname.startsWith("/datasets/")) return "data";
    if (!url.pathname.startsWith("/spaces/") && /^\/[^/]+\/[^/]+\/?$/.test(url.pathname)) return "models";
  }
  if (/^(?:data|dataset)$/.test(declared) || /\b(?:dataset|zenodo|figshare)\b/.test(caption) ||
      on(url.hostname, "zenodo.org") || /^\/10\.5281\/zenodo\./.test(url.pathname)) return "data";
  if (primary || declared === "paper" || /^10\.\d{4,9}\//.test(caption) || caption === "paper" ||
      (declared === "other version" && url.hostname === "doi.org")) return "paper";
  if (declared === "benchmark" || /leaderboard|^benchmark$/.test(caption)) return "benchmark";
  if (/weights|checkpoint/.test(caption)) return "models";
  if (declared === "docs" || /^(?:docs|documentation|guide)$/.test(caption)) return "docs";
  if (/^(?:code|github|gitlab|source code|pypi)$/.test(caption) ||
      (["github.com", "gitlab.com", "codeberg.org", "pypi.org"].includes(url.hostname) && /\/[^/]+\/[^/]+/.test(url.pathname))) return "code";
  return "project";
}

export function paperLinks(work) {
  const links = [];
  const seen = new Set();
  for (const [index, resource] of [{ url: work.url }, ...(work.links ?? [])].entries()) {
    const input = safe(resource.url);
    if (!input) continue;
    const role = kind(resource, input, index === 0);
    const arxiv = role === "arxiv" ? arxivId(input) : null;
    const openreview = role === "openreview" ? input.searchParams.get("id") : null;
    const url = arxiv ? new URL("https://arxiv.org/abs/" + arxiv)
      : openreview ? new URL("https://openreview.net/forum?id=" + encodeURIComponent(openreview)) : input;
    const key = url.hostname.toLowerCase().replace(/^www\./, "") + url.pathname.replace(/\/$/, "") + url.search;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({ role, label: labels[role], url: url.href });
  }
  return links.sort((a, b) => priority.indexOf(a.role) - priority.indexOf(b.role));
}
