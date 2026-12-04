// These corrections were checked against the primary paper, not inferred from its title.
// Keys are canonical catalog IDs; corrections do not change a record's original source label.
export const editorial = {
  "arxiv:1710.10324": { method: "prediction" },
  "arxiv:2109.15290": { method: "representation" },
  "arxiv:2401.00096": { method: "simulation" },
  "arxiv:2506.23971": { method: "simulation" },
  "doi:10.1038/s41586-019-1335-8": { method: "representation" },
  "arxiv:2611.40407": { types: ["Toolkits", "Benchmarks"], questions: ["simulation", "prediction", "evaluation"] },
  "arxiv:2611.13898": { types: ["Toolkits"], questions: ["simulation", "evaluation"] },
  "arxiv:2611.14521": { types: ["Algorithms"], questions: ["prediction", "evaluation"] },
  "arxiv:2611.12509": { types: ["Datasets", "Benchmarks"] },
  "arxiv:2605.04278": { types: ["Algorithms"], questions: ["knowledge", "experiments"] },
  "arxiv:2512.18653": { types: ["Algorithms"], questions: ["prediction", "evaluation"] },
  "arxiv:2606.29667": {
    title: "MatMMExtract: An Open-Source Pipeline for Panel-Level Extraction of Grounded Image-Text Pairs from Materials Science Literature",
    types: ["Datasets", "Toolkits"],
    questions: ["knowledge", "characterization"],
  },
  "arxiv:2406.17295": { types: ["Benchmarks"], questions: ["prediction", "evaluation"] },
  "doi:10.1038/s41524-024-01426-z": { types: ["Algorithms"], questions: ["prediction", "evaluation"] },
};
