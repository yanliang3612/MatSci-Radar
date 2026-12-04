# MatSci Radar catalog

[Repository home](../README.md) · [All works by year](INDEX.md) · [Resources by type](RESOURCES.md) · [Interactive Materials Atlas](https://sci-genai.github.io/materials-atlas/)

## How to browse

| Research question | Subject |
| --- | --- |
| [Prediction](topics/prediction.md) | Properties, stability, screening |
| [Simulation](topics/simulation.md) | Potentials, dynamics, atomistic modeling |
| [Generation](topics/generation.md) | New structures and compositions |
| [Design](topics/design.md) | Inverse design, active learning, optimization |
| [Synthesis](topics/synthesis.md) | Recipes, processing, feasibility |
| [Experiments](topics/experiments.md) | Agents, robotics, self-driving labs |
| [Characterization](topics/characterization.md) | Microscopy, imaging, spectra, diffraction |
| [Knowledge](topics/knowledge.md) | Literature mining, structured knowledge |
| [Evaluation](topics/evaluation.md) | Reliability, uncertainty, novelty, comparisons |
| [Cross-cutting and untagged](topics/uncategorized.md) | Other works and works awaiting a topic |

Use the [chronological index](INDEX.md) for a known title, DOI, arXiv ID, or venue. Open the [resource index](RESOURCES.md) if you need a survey to get started, a dataset to train on, a benchmark to evaluate with, or a toolkit to use. The [web Atlas](https://sci-genai.github.io/materials-atlas/) lets you filter by material family as well as research question. A work can address multiple questions; cross-listing does not duplicate its catalog record.

## Scope and sources

We include AI and machine learning work when a concrete materials task is central to the contribution. The scope is not restricted by model, material family, venue, or year. Preprints are welcome and keep their source labels. General AI, chemistry, or physics papers without a specific materials contribution are out of scope.

- **Radar collection:** entries from the original curated [method and resource tables](../README.md#original-generative-ai-collection).
- **Atlas selection / OpenReview:** hand-selected milestones or workshop work from the [Materials Atlas](https://github.com/Sci-GenAI/materials-atlas).
- **Crossref · screened / arXiv · screened:** metadata imported from Atlas discovery snapshots after its relevance screen. These labels do not imply individual editorial endorsement or peer review.
- **Radar contribution:** additional or corrected metadata submitted directly to Radar.

The [snapshot record](atlas-source.json) identifies the imported source and cutoff. The original collection and the Atlas used different search strategies, so an empty topic or year does not imply that no work exists. Dates retain their reported precision. We consolidate stable identifiers first and long, exact normalized titles second; retitled versions still need editorial review.

Resource types describe the main contribution, not a word in the title or a supporting experiment. A model using an existing dataset belongs under Algorithms. A work belongs under Datasets only if releasing a dataset is a substantive contribution. Analogous rules apply to benchmark and toolkit entries. Topic tags describe the research problem independently of resource type.

## Maintain the catalog

Source files are the original tables in the repository README, the [Atlas supplement](atlas-additions.jsonl), and the optional `catalog/contributions.jsonl`. Maintain corrections to imported or legacy classifications in [catalog-editorial.mjs](../scripts/catalog-editorial.mjs), after checking the primary paper. The [full JSONL export](works.jsonl), [all-works index](INDEX.md), resource index and topic pages are generated together. Do not edit generated outputs by hand.

For a new contribution, first search the index. Open an issue with the title, primary link and suggested topic, or submit a pull request adding one JSON object per line to `catalog/contributions.jsonl`. Include `title`, `url`, `venue`, `date` (ISO or `null`), `types` and `questions` (IDs from the table links). Optional fields include `datePrecision` (`day`, `month`, `year`), `summary`, and `links` (objects with `label` and `url`). For example, a force-field paper addressing atomic trajectories is an `Algorithms` entry with the `simulation` question tag.

Run these commands from the repository root with Node.js 22 or newer:

```sh
node scripts/catalog.mjs build
node scripts/catalog.mjs check
```

To import new Atlas literature, verify the source cutoff and update the README's `Last updated` date if needed, then run `node scripts/catalog.mjs import-atlas`. Review the generated diff, particularly inferred resource types, new sources and possible preprint–journal pairs. Include the source changes and regenerated views in the same PR.
