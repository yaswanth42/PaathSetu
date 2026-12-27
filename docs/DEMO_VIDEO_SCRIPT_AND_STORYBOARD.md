# PaathaSetu — Prototype Demonstration Video Script & Storyboard

> **Status note:** Automated video-generation/screen-recording software is not bundled in this coding environment, so this document provides the complete, recording-ready **3–5 minute (target: 4 min 15 sec)** demonstration script, shot-by-shot storyboard, exact narration lines, and MP4 export checklist.

---

## Recording Specifications
- **Target Duration:** 4 minutes 15 seconds (must stay between 3:00 and 5:00)
- **Format:** `.mp4` (H.264 video + AAC audio)
- **File Size Limit:** Under **100 MB** (1080p @ 30 fps, ~2.5 Mbps bitrate keeps a 4:15 video ~80 MB; 720p @ 30 fps is ~35 MB)
- **Recommended Tool:** OBS Studio / Windows Game Bar (`Win + G`) / Loom
- **Browser Setup:** Chrome or Edge, zoom 100%, DevTools closed (until Offline toggle step), bookmarks bar hidden.
- **Demo Accounts:**
  - Student: `student@paathasetu.demo` / `DemoStudent@2026`
  - Teacher: `teacher@paathasetu.demo` / `DemoTeacher@2026`

---

## Storyboard & Exact Narration Script

| Time | Section | On-Screen Action | Exact Narration |
|---|---|---|---|
| **0:00 – 0:25** | 1. Introduction & Hook | Title card / Login page showing **PaathaSetu (పాఠసేతు)** branding & bilingual tagline. | *"Namaste! I am presenting PaathaSetu, built by Team DUAL LENS for Problem Statement 2: Accessible Learning. Every year, thousands of first-generation Telugu-medium students join polytechnic and engineering colleges. They understand physics concepts well in Telugu, yet face English-only textbooks and exams. The barrier is language — not ability."* |
| **0:25 – 0:45** | 2. Product Overview & Dashboard | Click **Demo Student** → Student Dashboard loads showing **DEMO MODE** badge, **Online** badge, KPI cards, Engineering Physics card, and **Recommended Next**. | *"PaathaSetu runs locally in clearly labeled DEMO mode with zero paid API keys required. Here on the student dashboard, every card connects to real backend data: completed lessons, quiz performance, offline packs saved on this device, and a personalized next learning step."* |
| **0:45 – 1:40** | 3. Learn Mode Demonstration | Click **Learn Mode** → Topic 1: *Wave Motion & Types of Waves*. Show side-by-side **Original English** & **Simple Telugu**. Toggle **Detailed**. Click **Explain More Simply** (simpler Telugu + analogy + 3 steps + follow-up check). Scroll through **Difficult Technical Terms** (*Teacher Approved* badge), **Worked Numerical** (Page 2), and click **Play Audio**. | *"Unlike a basic translator, PaathaSetu separates learning into two connected modes. First, Learn Mode turns dense English passages into simple Telugu while preserving exact English exam terms like Wave Motion, Transverse Wave, and Longitudinal Wave. If a student still feels stuck, clicking 'Explain More Simply' immediately gives simpler Telugu, an everyday example, three steps, and a follow-up check — plus built-in Telugu audio playback."* |
| **1:40 – 2:25** | 4. Source-Grounded AI Tutor | Click **Ask Follow-up to AI Tutor**. Click Telugu quick prompt `తరంగ వేగం సూత్రం వివరించండి` → show **Supported by Source**, **Verified** citation (**Page 2, Para 3** + section heading). Then ask out-of-syllabus `Explain quantum tunneling in semiconductors.` → show **Not Found in Source** refusal in Telugu & English + **Flagged for Teacher Review**. | *"Next is our source-grounded AI Tutor. Students can type or use the microphone button in Telugu or English. Notice that voice input is never stored by default. When asked about wave velocity, the tutor answers strictly from the uploaded Engineering Physics PDF with a verified page, paragraph, and section citation. In our 24-question evaluation, retrieval hit the right page in the top 3 results 100% of the time and rejected 4/4 out-of-syllabus questions — including Telugu ones. Watch when I ask about quantum tunneling: PaathaSetu refuses to hallucinate and flags it for the teacher."* |
| **2:25 – 3:05** | 5. Exam Ready Mode & Quiz | Click **Exam Ready**. Show the distinct dark-teal academic header, **One-Page Revision Notes**, exact English definitions + Telugu meanings + Exam Tips, **Formula Sheet**, **Download Revision Notes**. Switch to **Practice Quiz & Feedback** tab → intentionally answer Q1 wrongly (`meter (m)`) and Q2–Q5 properly → submit → show Telugu **Misconception Detected** box + **Follow-up Question**. | *"Now we switch to Exam Ready Mode — a completely different exam-preparation experience. Here, English terminology, definitions, formulas, and SI units are preserved verbatim alongside Telugu support. Students can download one-page revision notes and take chapter quizzes. Watch what happens when I confuse Frequency with Wavelength: PaathaSetu detects the misconception, explains the difference in Telugu with a bus-traffic analogy, and offers an immediate follow-up question."* |
| **3:05 – 3:35** | 6. Offline-First PWA Demo | Go back to **Learn Mode** → click **Save Offline**. Open **My Downloads** showing the pack saved in IndexedDB. Open DevTools (`F12`) → **Network** → switch to **Offline**. Badge updates to **Offline Mode**. Click **Open Offline Lesson** → lesson renders smoothly with Telugu explanations & formulas! | *"For students on low-end Android phones with poor connectivity, PaathaSetu is a real offline-first PWA. I save this lesson pack into IndexedDB, switch the browser completely offline, and notice the live Offline indicator. I can still open and read the full lesson, formulas, and cached quiz without internet. Progress syncs automatically without duplicates when connectivity returns."* |
| **3:35 – 4:00** | 7. Teacher Workspace | Turn browser back Online. Open **Teacher Workspace** → click **Switch to Demo Teacher Account**. Show **Lesson Approvals**, **Technical Glossary** (add/approve a term), and **Flagged Questions** queue showing our quantum tunneling question ready for faculty resolution. | *"Finally, our Teacher Workspace keeps faculty in control. Teachers approve or reject generated Telugu explanations, maintain an approved glossary that overrides auto-generated terms across the app, and resolve uncertain student questions flagged by the AI."* |
| **4:00 – 4:15** | 8. Closing Impact Statement | Show **Settings** page briefly (font slider + high contrast + provider mode table), then end on title card. | *"With adjustable text size, high contrast, audio playback, and a swappable open architecture, PaathaSetu plans a 20–30 student Engineering Physics pilot targeting a 15-percentage-point comprehension improvement. PaathaSetu turns translation into understanding — and understanding into independent learning."* |

---

## Pre-Recording & Final MP4 Checklist
- [ ] Backend running on `http://127.0.0.1:8000` (`/api/health` returns `status: ok`)
- [ ] Frontend running on `http://localhost:4173` via `npm run build && npm run preview` (recommended for testing Service Worker v2 offline refresh!) or `http://localhost:5173` (`npm run dev`)
- [ ] Capture clean screenshots for the PPT appendix if desired: Dashboard, Learn Mode + Explain More Simply, AI Tutor Verified Citation + OOS Refusal, Exam Ready Quiz Misconception Feedback, Offline My Downloads, Teacher Workspace
- [ ] Clear browser IndexedDB/localStorage if re-recording so offline download starts clean
- [ ] Test Telugu font rendering (`Noto Sans Telugu`) visually on Learn Mode and AI Tutor
- [ ] Test microphone notice (mention gracefully if browser lacks Telugu STT)
- [ ] Verify total duration is between **3:00 and 5:00**
- [ ] Verify final exported file is `.mp4` and **< 100 MB**
- [ ] Check audio levels so narration is clear without clipping
