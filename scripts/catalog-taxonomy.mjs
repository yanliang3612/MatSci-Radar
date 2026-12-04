export const topics = [
  ["prediction", "Property & stability prediction", /propert(?:y|ies).{0,15}predict|predict.{0,45}(?:property|properties|band.?gap)|formation energ|composition.based|stability predict/i],
  ["simulation", "Atomistic modeling & simulation", /interatomic potential|machine.learned potential|force field|atomistic simulation|molecular dynamics|potential.energy surface|coarse.grain|\bmlips?\b/i],
  ["generation", "Structure & composition generation", /structure generation|crystal generation|generative model|generative design|crystal structure prediction|diffusion model|flow.matching|autoregress|crystal design|\b(?:vae|gan|csp)\b/i],
  ["design", "Inverse design & optimization", /inverse design|conditional generat|property.guid|property.target|targeted|controllable|bayesian optim|optimization|optimisation|design space|design of|materials design|multi.objective/i],
  ["synthesis", "Synthesis, processing & feasibility", /synthes|precursor|fabricat|reaction path|reaction condition|sintering|processing parameter/i],
  ["experiments", "Labs, agents & experimental automation", /\bagents?\b|agentic|closed.loop|self.driving|autonomous|lab assistant|robotic|active learning.{0,45}experimen/i],
  ["characterization", "Imaging, spectroscopy & characterization", /microscop|micrograph|segmentation|spectroscop|tomograph|diffraction|characteriz|microstructur.*classif/i],
  ["knowledge", "Literature & knowledge extraction", /knowledge graph|literature mining|materials informatics|scientific text|text mining|information extract|word embedding|data mining|expert system|evidence retrieval/i],
  ["evaluation", "Evaluation, uncertainty & novelty", /benchmark|evaluat|metric|novelty|reproducib|model assessment|model reliability|uncertainty quantif/i],
];

export const types = ["Algorithms", "Surveys", "Datasets", "Benchmarks", "Toolkits"];
export const materials = new Set(["crystals", "polymers", "porous", "energy", "catalysis", "architected", "alloys", "molecular", "ceramics", "electronic", "composites", "biomaterial"]);
export const origins = {
  radar: "Radar collection",
  curated: "Atlas selection",
  crossref: "Crossref · screened",
  arxiv: "arXiv · screened",
  openreview: "OpenReview",
  contributor: "Radar contribution",
};

export const topicLabels = new Map(topics.map(([id, label]) => [id, label]));

export function inferTopics(title, category, type) {
  const result = new Set(topics.filter(([, , rx]) => rx.test(title)).map(([id]) => id));
  if (type === "Benchmarks") result.add("evaluation");
  if (/^Agentic Materials Discovery$/.test(category)) result.add("experiments");
  if (/GAN Models|Diffusion Models|Flow Matching Models|Generative Flow Networks|Wyckoff Generation|Autoencoder & VAE Models|Other Generative Methods/.test(category)) result.add("generation");
  return [...result];
}
