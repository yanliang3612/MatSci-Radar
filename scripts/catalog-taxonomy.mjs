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

// Each method gets one home by its main output. Application tags remain independent.
export const methods = [
  ["representation", "Representation Learning & Pretraining", "Represent materials as descriptors, embeddings, graphs, or tokens for reuse."],
  ["prediction", "Property Prediction & Screening", "Predict properties, stability, or candidate rankings from a supplied material."],
  ["generation", "Generative Modeling", "Propose new structures, compositions, microstructures, or recipes."],
  ["simulation", "Learned Simulation & Surrogate Physics", "Model forces, energies, dynamics, or process physics."],
  ["optimization", "Search, Optimization & Experiment Control", "Choose designs, experiments, or actions to reach an objective."],
  ["perception", "Characterization & Information Extraction", "Recover measurements, structures, or facts from images, spectra, or text."],
  ["assessment", "Evaluation, Uncertainty & Other Methods", "Study reliability, calibration, generalization, or cross-cutting methodology."],
];

export const shortTopics = {
  prediction: "Prediction", simulation: "Simulation", generation: "Generation", design: "Design",
  synthesis: "Synthesis", experiments: "Experiments", characterization: "Characterization",
  knowledge: "Knowledge extraction", evaluation: "Evaluation",
};

export function primaryMethod(work) {
  const t = work.title;
  const has = (tag) => work.questions.includes(tag);
  const matchedLegacy = (rx) => work.categories.some((category) => rx.test(category));
  if (/uncertainty quantif|calibrat|reproducib|comparison of|comparative|replication|performance assessment|evaluating|benchmarking/i.test(t) &&
      !/self.driving|automat.*laborator/i.test(t)) return "assessment";
  if (/literature mining|text mining|information extract|named entity|entity extraction|optical micrographs?|microstructure segmentation|identif.*diffraction|diffraction pattern.*index/i.test(t)) return "perception";
  if (/interatomic potential|interaction potential|force fields?|potential.energy surface|molecular dynamics|cluster expansion|coarse.grain|phase.field|surrogate (?:model|approach)|atomistic (?:simulat|model)/i.test(t)) return "simulation";
  if (/representation learning|data representation|material.{0,14} embeddings?|tokeniz|foundation model|pre.train|descriptor|contrastive learn|latent representation/i.test(t) &&
      !/generat|inverse design|automat.*lab|property prediction|property predictions/i.test(t)) return "representation";
  if (/self.driving|autonomous (?:lab|experiment|synthesis)|experimental design|bayesian optim|active learn|expert system|materials selection|closed.loop|experiment control/i.test(t)) return "optimization";
  if (/generat(?:e|es|ing|ion|ive)|\bvaes?\b|normalizing flow|diffusion model|flow.matching|autoregress|de novo/i.test(t) ||
      matchedLegacy(/GAN Models|Diffusion Models|Flow Matching Models|Autoencoder & VAE Models|Wyckoff Generation/)) return "generation";
  if (/inverse design|optimiza|optimisa|candidat.*search|agentic|\bagents?\b|synthesis planning|precursor select/i.test(t)) return "optimization";
  if (has("characterization") || has("knowledge")) return "perception";
  if (has("simulation")) return "simulation";
  if (has("prediction")) return "prediction";
  if (has("generation")) return "generation";
  if (has("design") || has("experiments") || has("synthesis")) return "optimization";
  if (matchedLegacy(/Representation|Pretraining|Multi-Modal/)) return "representation";
  return "assessment";
}

export function inferTopics(title, category, type) {
  const result = new Set(topics.filter(([, , rx]) => rx.test(title)).map(([id]) => id));
  if (type === "Benchmarks") result.add("evaluation");
  if (/^Agentic Materials Discovery$/.test(category)) result.add("experiments");
  if (/GAN Models|Diffusion Models|Flow Matching Models|Generative Flow Networks|Wyckoff Generation|Autoencoder & VAE Models|Other Generative Methods/.test(category)) result.add("generation");
  return [...result];
}
