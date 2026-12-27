"""Evaluates PaathaSetu's RAG retriever honestly on the 24-question fixed dataset."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.ai.translation_provider import TranslationProvider
from app.database.seed import seed_database
from app.database.session import Base, SessionLocal, engine
from app.models.models import Document, GlossaryTerm
from app.rag.vector_store import RagRetriever
from app.services.document_processor import process_pdf_document


def main() -> None:
    dataset_path = ROOT / "sample_data" / "rag_eval_dataset.json"
    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        # Reprocess the DEMO PDF so the latest heading-aware chunker is evaluated
        demo_doc = db.query(Document).filter(Document.is_demo == True).first()  # noqa: E712
        if demo_doc:
            process_pdf_document(db, demo_doc)

        approved_terms = db.query(GlossaryTerm).filter(GlossaryTerm.status == "approved").all()
        glossary_map = {t.term_en: t.explanation_te for t in approved_terms}

        retriever = RagRetriever()
        translator = TranslationProvider()

        results = []
        in_syl_total = 0
        hit_at_1 = 0
        hit_at_3 = 0
        keyword_hits = 0
        formula_total = 0
        formula_hits = 0
        telugu_term_hits = 0
        oos_total = 0
        oos_rejected = 0

        for item in dataset:
            passages = retriever.retrieve(db=db, question=item["question"], chapter_id=1, top_k=3)
            evidence_status, best_score = retriever.classify_evidence(passages)
            retrieved_pages = [p["page_number"] for p in passages]

            if item["in_syllabus"]:
                in_syl_total += 1
                top1_ok = bool(retrieved_pages and retrieved_pages[0] in item["expected_pages"])
                top3_ok = any(pg in item["expected_pages"] for pg in retrieved_pages)
                if top1_ok:
                    hit_at_1 += 1
                if top3_ok:
                    hit_at_3 += 1

                combined_top = " ".join(p["text"].lower() for p in passages[:2])
                kw_ok = all(kw.lower() in combined_top for kw in item["required_keywords"])
                if kw_ok:
                    keyword_hits += 1

                f_ok = None
                if item["expected_formula"]:
                    formula_total += 1
                    f_ok = item["expected_formula"].lower().replace(" ", "") in combined_top.replace(" ", "")
                    if f_ok:
                        formula_hits += 1

                terms = translator.extract_matching_terms(item["question"] + " " + combined_top, glossary_map)
                has_te_term = len(terms) > 0
                if has_te_term:
                    telugu_term_hits += 1

                results.append(
                    {
                        "id": item["id"],
                        "category": item["category"],
                        "language": item["language"],
                        "question": item["question"],
                        "evidence_status": evidence_status,
                        "score": best_score,
                        "expected_pages": item["expected_pages"],
                        "retrieved_pages": retrieved_pages,
                        "hit_at_1": top1_ok,
                        "hit_at_3": top3_ok,
                        "keyword_faithfulness": kw_ok,
                        "formula_preserved": f_ok,
                        "glossary_terms_found": len(terms),
                    }
                )
            else:
                oos_total += 1
                rejected = evidence_status == "not_found"
                if rejected:
                    oos_rejected += 1
                results.append(
                    {
                        "id": item["id"],
                        "category": item["category"],
                        "language": item["language"],
                        "question": item["question"],
                        "evidence_status": evidence_status,
                        "score": best_score,
                        "rejected_properly": rejected,
                    }
                )

        summary = {
            "total_questions": len(dataset),
            "in_syllabus_count": in_syl_total,
            "out_of_syllabus_count": oos_total,
            "retrieval_hit_at_1_pct": round(100.0 * hit_at_1 / max(1, in_syl_total), 1),
            "retrieval_hit_at_3_pct": round(100.0 * hit_at_3 / max(1, in_syl_total), 1),
            "citation_page_accuracy_pct": round(100.0 * hit_at_1 / max(1, in_syl_total), 1),
            "source_keyword_faithfulness_pct": round(100.0 * keyword_hits / max(1, in_syl_total), 1),
            "formula_preservation_pct": round(100.0 * formula_hits / max(1, formula_total), 1),
            "telugu_glossary_coverage_pct": round(100.0 * telugu_term_hits / max(1, in_syl_total), 1),
            "out_of_syllabus_rejection_pct": round(100.0 * oos_rejected / max(1, oos_total), 1),
            "evaluation_mode": "LOCAL TF-IDF Retriever + DEMO Glossary (not LLM-graded)",
        }

        report_json = ROOT / "docs" / "RAG_EVALUATION_REPORT.json"
        report_json.write_text(json.dumps({"summary": summary, "results": results}, ensure_ascii=False, indent=2), encoding="utf-8")

        md_lines = [
            "# PaathaSetu — Automated RAG Evaluation Report (24 Fixed Questions)",
            "",
            f"> **Mode:** {summary['evaluation_mode']}",
            "> **Honesty note:** Scores are measured directly by `scripts/evaluate_rag.py` against the seeded 4-page Engineering Physics PDF chunks (`sample_data/engineering_physics_waves_demo.pdf`). Human Telugu linguistic review has not yet been conducted.",
            "",
            "## Summary Metrics",
            "",
            "| Metric | Measured Score |",
            "|---|---|",
            f"| Total Questions | **{summary['total_questions']}** ({summary['in_syllabus_count']} in-syllabus, {summary['out_of_syllabus_count']} out-of-syllabus) |",
            f"| Retrieval Hit@1 (Top-1 Page Accuracy) | **{summary['retrieval_hit_at_1_pct']}%** ({hit_at_1}/{in_syl_total}) |",
            f"| Retrieval Hit@3 | **{summary['retrieval_hit_at_3_pct']}%** ({hit_at_3}/{in_syl_total}) |",
            f"| Source Keyword Faithfulness (Top-2 Chunks) | **{summary['source_keyword_faithfulness_pct']}%** ({keyword_hits}/{in_syl_total}) |",
            f"| Formula Preservation | **{summary['formula_preservation_pct']}%** ({formula_hits}/{formula_total}) |",
            f"| Telugu Glossary Coverage | **{summary['telugu_glossary_coverage_pct']}%** ({telugu_term_hits}/{in_syl_total}) |",
            f"| Out-of-Syllabus Rejection Rate | **{summary['out_of_syllabus_rejection_pct']}%** ({oos_rejected}/{oos_total}) |",
            "",
            "## Per-Question Breakdown",
            "",
            "| ID | Category | Lang | Evidence | Score | Expected | Retrieved | Pass |",
            "|---|---|---|---|---|---|---|---|",
        ]
        for r in results:
            if r["category"] == "out_of_syllabus":
                ok = "REJECTED" if r["rejected_properly"] else "LEAKED"
                md_lines.append(f"| {r['id']} | {r['category']} | {r['language']} | {r['evidence_status']} | {r['score']} | — | {r.get('retrieved_pages', [])} | {ok} |")
            else:
                ok = "HIT@1" if r["hit_at_1"] else ("HIT@3" if r["hit_at_3"] else "MISS")
                md_lines.append(f"| {r['id']} | {r['category']} | {r['language']} | {r['evidence_status']} | {r['score']} | {r['expected_pages']} | {r['retrieved_pages']} | {ok} |")

        (ROOT / "docs" / "RAG_EVALUATION_REPORT.md").write_text("\n".join(md_lines), encoding="utf-8")
        print(json.dumps(summary, indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
