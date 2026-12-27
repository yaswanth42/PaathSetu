# PaathaSetu — Telugu Faculty Review Checklist (Seeded Engineering Physics Content)

> [!IMPORTANT]
> **Human Validation Status: PENDING.**
> None of the items below have been verified by a human Telugu-speaking Physics faculty reviewer yet. Seeded `"approved"` flags inside `backend/app/database/seed.py` represent **prototype DEMO workflow states only** — NOT real institutional sign-off.

**Intended Reviewer:** First-Year Engineering Physics / Polytechnic Faculty (Telugu-medium familiar)
**Source Content:** `backend/app/database/seed.py` & `sample_data/engineering_physics_waves_demo.pdf` (Chapter 1: Waves & Wave Motion — DEMO)

### Review Rubric
- **Term Preservation:** Exact English exam term retained alongside Telugu explanation?
- **Scientific Accuracy:** Meaning matches standard university Physics definition (no distortion)?
- **Formula & SI Unit Accuracy:** Symbols, subscripts, superscripts, and SI units unchanged?
- **Readability:** Natural, simple Telugu suited for first-year diploma/degree students?

---

## Checklist (18 Seeded Telugu Explanations)

| # | Content Type | English Term / Topic | Current Telugu Explanation (Seeded) | Formula / SI Unit | Demo DB State | Faculty Review Status | Reviewer Notes |
|---|---|---|---|---|---|---|---|
| 1 | Glossary | Wave Motion | ఒక చోట ఏర్పడిన ప్రకంపన లేదా మార్పు మరొక ప్రాంతానికి శక్తిని మోసుకెళ్తూ వ్యాపించడాన్ని తరంగ చలనం అంటారు. | — | `approved` (demo) | Pending Human Review | Check whether "పదార్థ రవాణా లేకుండా" should be added explicitly. |
| 2 | Glossary | Frequency | ఒక సెకనులో జరిగే పూర్తి ప్రకంపనల సంఖ్య | `f = 1 / T`, `Hz (s⁻¹)` | `approved` (demo) | Pending Human Review | Confirm "పూర్తి ప్రకంపనల సంఖ్య" matches textbook phrasing. |
| 3 | Glossary | Wavelength | రెండు వరుస శృంగాలు (crests) లేదా ద్రోణుల (troughs) మధ్య దూరం | `λ = v / f`, `meter (m)` | `approved` (demo) | Pending Human Review | Check "శృంగాలు/ద్రోణులు" vs "శిఖరాలు/లోయలు" consistency across lessons. |
| 4 | Glossary | Amplitude | సమతా స్థితి నుండి కణం పొందే గరిష్ట స్థానభ్రంశం | `A`, `meter (m)` | `approved` (demo) | Pending Human Review | Verify "సమతా స్థితి" vs "మధ్య స్థితి". |
| 5 | Glossary | Time Period | ఒక పూర్తి ప్రకంపన జరగడానికి పట్టే సమయం | `T = 1 / f`, `second (s)` | `approved` (demo) | Pending Human Review | Verify SI unit notation `s`. |
| 6 | Glossary | Wave Velocity | ఒక సెకనులో తరంగం ప్రయాణించే దూరం | `v = fλ`, `m/s` | `approved` (demo) | Pending Human Review | Confirm clarity for scalar speed vs vector velocity. |
| 7 | Glossary | Velocity | వేగం మరియు దిశతో కూడిన పరిమాణం | `v = ds / dt`, `m/s` | `approved` (demo) | Pending Human Review | Consider using "వడి + దిశ" or "స్థానభ్రంశం మారే రేటు" for precision. |
| 8 | Glossary | Acceleration | వేగంలో మార్పు రేటు | `a = dv / dt`, `m/s²` | `approved` (demo) | Pending Human Review | Verify SI unit `m/s²`. |
| 9 | Glossary | Resonance | బాహ్య బలం పౌనఃపున్యం వస్తువు సహజ పౌనఃపున్యానికి సమానమైనప్పుడు గరిష్ట కంపన పరిమితి వచ్చే స్థితి | `f_drive = f_natural`, `Hz` | `approved` (demo) | Pending Human Review | Check readability of long compound sentence. |
| 10 | Glossary | Doppler Effect | ధ్వని జనకం మరియు శ్రోత మధ్య సాపేక్ష చలనం వల్ల వినిపించే పౌనఃపున్యంలో కలిగే మార్పు | `f' = f(v + vo)/(v - vs)`, `Hz` | `pending_review` | Pending Human Review | Note: formula uses stationary-medium sign convention; confirm textbook match. |
| 11 | Lesson 1 (p.1) | Transverse Wave | యానక కణాలు తరంగ దిశకు లంబంగా కంపించే తరంగం | crests / troughs | Unreviewed term | Pending Human Review | Confirm "యానక కణాలు" is clear to first-year learners. |
| 12 | Lesson 1 (p.1) | Longitudinal Wave | యానక కణాలు తరంగ దిశకు సమాంతరంగా కంపించే తరంగం | compressions / rarefactions | Unreviewed term | Pending Human Review | Verify Telugu terms "సంపీడనాలు" and "విరళీకరణాలు". |
| 13 | Lesson 1 (p.1) | EM Wave Speed | శూన్యంలో విద్యుదయస్కాంత తరంగాల వేగం | `c = 3 × 10⁸ m/s` | `approved` (demo) | Pending Human Review | Check exponent `10⁸` and phrasing "శూన్యంలో". |
| 14 | Lesson 2 (p.2) | Frequency vs Wavelength Analogy | ఒక రోడ్డుపై సెకనుకు వెళ్లే బస్సుల సంఖ్య Frequency; రెండు వరుస బస్సుల మధ్య దూరం Wavelength. | `v = fλ`, `m/s` | `approved` (demo) | Pending Human Review | Validate pedagogical clarity of road/bus analogy. |
| 15 | Lesson 2 (p.2) | Newton's Second Law (Exam Recall) | ఒక వస్తువు యొక్క మొమెంటం మారే రేటు దానిపై ప్రయోగించే బలానికి అనులోమానుపాతంలో ఉంటుంది. | `F = ma`, `N` | `approved` (demo) | Pending Human Review | Consider adding Telugu equivalent for "momentum" (ద్రవ్యవేగం) in parentheses. |
| 16 | Lesson 3 (p.3) | Principle of Superposition | ఒకే బిందువు వద్ద కలిసే తరంగాల స్థానభ్రంశాల సదిశా మొత్తం | `y = y₁ + y₂`, `m` | Unreviewed term | Pending Human Review | Confirm "సదిశా మొత్తం" (vector sum) clarity. |
| 17 | Lesson 3 (p.3) | Phase Difference Formula | పథ భేదం `Δx` నుండి దశా భేదం `Δφ = (2π/λ)Δx` లెక్కించండి. | `Δφ = (2π/λ)·Δx`, `radian` | `approved` (demo) | Pending Human Review | Verify `radian` unit and Greek glyph rendering. |
| 18 | Quiz Feedback | Nodes Misconception | Node = No displacement (0) అని ఆంగ్ల అక్షరం 'N' తో గుర్తుంచుకోండి. గిటార్ తీగను కట్టిన రెండు చివరలు కదలవు — అవి Nodes. | `0 m` | `approved` (demo) | Pending Human Review | Confirm mnemonic accuracy and guitar string example. |

---

## Sign-Off Block (To Be Completed by Actual Faculty Reviewer)

- **Reviewer Name & Designation:** ______________________________
- **College / Department:** ______________________________
- **Date Reviewed:** ______________________________
- **Items Requiring Edit (#):** ______________________________
- **Overall Pedagogical Readiness:** `[ ] Approved for Pilot   [ ] Revisions Required`
