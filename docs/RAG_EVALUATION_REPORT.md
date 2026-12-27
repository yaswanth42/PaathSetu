# PaathaSetu — Automated RAG Evaluation Report (24 Fixed Questions)

> **Mode:** LOCAL TF-IDF Retriever + DEMO Glossary (not LLM-graded)
> **Honesty note:** Scores are measured directly by `scripts/evaluate_rag.py` against the seeded 4-page Engineering Physics PDF chunks (`sample_data/engineering_physics_waves_demo.pdf`). Human Telugu linguistic review has not yet been conducted.

## Summary Metrics

| Metric | Measured Score |
|---|---|
| Total Questions | **24** (20 in-syllabus, 4 out-of-syllabus) |
| Retrieval Hit@1 (Top-1 Page Accuracy) | **95.0%** (19/20) |
| Retrieval Hit@3 | **100.0%** (20/20) |
| Source Keyword Faithfulness (Top-2 Chunks) | **100.0%** (20/20) |
| Formula Preservation | **100.0%** (7/7) |
| Telugu Glossary Coverage | **100.0%** (20/20) |
| Out-of-Syllabus Rejection Rate | **100.0%** (4/4) |

## Per-Question Breakdown

| ID | Category | Lang | Evidence | Score | Expected | Retrieved | Pass |
|---|---|---|---|---|---|---|---|
| Q01 | direct | en | supported | 0.6313 | [1] | [1, 1, 4] | HIT@1 |
| Q02 | direct | en | supported | 0.6214 | [2] | [2, 4, 4] | HIT@1 |
| Q03 | direct | en | supported | 0.4624 | [2] | [3, 2, 2] | HIT@3 |
| Q04 | direct | en | supported | 0.7013 | [4] | [4, 4, 4] | HIT@1 |
| Q05 | conceptual | en | supported | 0.3419 | [1] | [1, 1, 1] | HIT@1 |
| Q06 | conceptual | en | supported | 0.4179 | [3] | [3, 2] | HIT@1 |
| Q07 | conceptual | en | supported | 0.6164 | [3] | [3, 2, 1] | HIT@1 |
| Q08 | conceptual | en | supported | 0.3592 | [4] | [4] | HIT@1 |
| Q09 | telugu | te | supported | 0.5976 | [1] | [1, 1, 1] | HIT@1 |
| Q10 | telugu | te | supported | 0.5493 | [2] | [2, 4, 4] | HIT@1 |
| Q11 | telugu | te | supported | 0.5414 | [2, 4] | [2, 4, 4] | HIT@1 |
| Q12 | telugu | te | supported | 0.613 | [3] | [3, 3, 2] | HIT@1 |
| Q13 | english | en | supported | 0.6803 | [3] | [3, 3, 3] | HIT@1 |
| Q14 | english | en | supported | 0.829 | [3, 4] | [3, 3, 4] | HIT@1 |
| Q15 | english | en | supported | 0.7399 | [1] | [1, 4, 1] | HIT@1 |
| Q16 | numerical | en | supported | 0.9572 | [2] | [2, 2, 2] | HIT@1 |
| Q17 | numerical | en | supported | 0.7736 | [4] | [4, 4, 4] | HIT@1 |
| Q18 | numerical | en | supported | 0.4816 | [2, 4] | [2, 2, 4] | HIT@1 |
| Q19 | comparison | en | supported | 0.6656 | [1] | [1, 2, 1] | HIT@1 |
| Q20 | comparison | en | supported | 0.8034 | [3] | [3, 4] | HIT@1 |
| Q21 | out_of_syllabus | en | not_found | 0.0 | — | [] | REJECTED |
| Q22 | out_of_syllabus | en | not_found | 0.0 | — | [] | REJECTED |
| Q23 | out_of_syllabus | te | not_found | 0.0 | — | [] | REJECTED |
| Q24 | out_of_syllabus | en | not_found | 0.0 | — | [] | REJECTED |