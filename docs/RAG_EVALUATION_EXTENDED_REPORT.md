# PaathaSetu — Extended RAG Edge-Case & Citation Verification Report

> **Baseline Preservation:** Original 24-question metrics remain untouched in [RAG_EVALUATION_REPORT.md](RAG_EVALUATION_REPORT.md).
> **Corpus Scope:** 1 sample chapter PDF (4 pages: sample_data/engineering_physics_waves_demo.pdf). **Results do NOT generalize to full textbooks without multi-chapter evaluation.**
> **Evaluation Mode:** Local TF-IDF cosine retriever + keyword/phrase heuristics (NOT LLM-graded, NOT human-validated).

## 1. Citation Verification Against Actual Extracted PDF Pages

| Metric | Measured Result |
|---|---|
| Baseline 24-Q Citations Checked | **56** |
| Verified Verbatim in `DocumentPage.extracted_text` | **56/56 (100.0%)** |
| Edge-Case Citations Verified in PDF | **20/20** |
| Boundary Out-of-Syllabus Rejection | **2/2** |
| Ambiguous / Partial Cases Flagged (`partial` or `not_found`) | **3/8** |

## 2. Extended Edge-Case Breakdown (10 Questions)

| ID | Category | Lang | Evidence | Score | Flagged | Retrieved Pages | Status Check | Observation |
|---|---|---|---|---|---|---|---|---|
| E01 | ambiguous | en | `supported` | 0.3471 | No | [4, 1] | PASS | Broad one-word term appears across EM speed (p.1), wave velocity (p.2), and Doppler sound speed (p.4). |
| E02 | ambiguous | en | `supported` | 0.4825 | No | [1, 1, 3] | PASS | Underspecified query spanning multiple sections; top citation should still be a verified chapter page. |
| E03 | ambiguous | te | `partial` | 0.2783 | Yes | [4, 2, 1] | PASS | Ambiguous Telugu query (could mean wave velocity v=fλ or speed of light c). |
| E04 | ambiguous | en | `not_found` | 0.1692 | Yes | [1, 2] | PASS | Single-letter symbol query after stopword filtering; should NOT confidently invent an unsupported explanation. |
| E05 | partial_support | en | `supported` | 0.382 | No | [4, 4, 4] | PASS | Doppler effect is on p.4; Hubble's law is NOT derived in the 4-page demo PDF — must stay conservative and flag if partial. |
| E06 | partial_support | en | `not_found` | 0.1649 | Yes | [3] | PASS | Mechanical resonance definition is on p.3, while MRI/RLC circuit equations are outside this chapter. |
| E07 | partial_support | te | `supported` | 0.563 | No | [3, 3, 2] | PASS | Bilingual partial-support query mixing in-syllabus concept (Resonance) with out-of-chapter detail (RLC equation). |
| E08 | partial_support | en | `supported` | 0.4189 | No | [2, 4, 2] | PASS | Frequency and wave velocity are on p.2, but FM radio modulation bandwidth is not covered. |
| E09 | out_of_syllabus_boundary | en | `not_found` | 0.0 | Yes | [] | PASS | Related physics domain (Optics) NOT in the Waves demo chapter — must reject without citing Waves pages. |
| E10 | out_of_syllabus_boundary | te | `not_found` | 0.0 | Yes | [] | PASS | Telugu out-of-syllabus physics query — must refuse and flag for teacher review. |

## 3. Honest Findings & Known Limitations

- **Single-chapter scope:** All metrics above and in the baseline report come from **one 4-page sample chapter PDF** (`engineering_physics_waves_demo.pdf`).
- **Lexical-overlap weakness on partial support:** Because DEMO/LOCAL mode uses sparse TF-IDF (no LLM entailment check), queries that combine an in-syllabus keyword (`resonance`, `doppler effect`, `wave velocity`) with an out-of-chapter sub-topic (`RLC circuits`, `Hubble's law`, `FM bandwidth`) can still score `supported`. Connecting a LIVE or LOCAL Ollama LLM with entailment prompting is required to reliably downgrade mixed queries to `partial`.
- **Citation faithfulness:** Every passage returned in baseline and edge-case tests is drawn verbatim from actual PyMuPDF-extracted page text (zero fabricated page numbers or passages).
