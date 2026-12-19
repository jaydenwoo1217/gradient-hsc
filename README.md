# ∇ Gradient: adaptive HSC Maths

Gradient is a free, open-source practice app for **NSW HSC Mathematics Advanced (2U), Extension 1 (3U) and Extension 2 (4U)**, built on the **2024 syllabuses** (first HSC exam 2027). It installs on an iPad or Mac like a native app, works offline, and lets you write answers with an Apple Pencil.

**Open the app:** https://jaydenwoo1217.github.io/gradient-hsc/

## What it does

Everything below is **free, needs no account and no API key**, and works offline once loaded.

- **Adaptive practice.** An item-response model estimates your ability on every dot point. It picks the questions that will lift your predicted mark the most, weighted by how many marks each topic actually gets in the HSC, at the difficulty where you learn fastest (about 70% success). Spaced repetition brings topics back before you forget them.
- **Unlimited verified questions.** 87 generators cover the syllabus at four levels, D1 (routine) to D4 (last-question style). `npm run selftest` builds 27,840 questions and machine-checks every answer.
- **Handwriting with a line-by-line check.** Write your working with an Apple Pencil, then tap *Check my working*. An on-device recogniser ([pix2text-mfr](https://huggingface.co/breezedeus/pix2text-mfr), MIT) reads each line, and the checker marks every step against the one above it: equal expressions, equivalent equations, valid derivatives and integrals. It shows the first line where the working breaks. It is a one-time 120 MB download, then nothing leaves your device.
- **A smart answer checker.** Any equivalent form passes: `2/(x+1)`, `2(x+1)^-1`, `\frac{2}{x+1}`, `2sinxcosx`, `ln|x|`, `log_a x`.
- **Papers.** Every NESA HSC paper 2020–2025 with marking guidelines and marker feedback, plus 4,100+ past HSC papers, trials and assessment tasks from THSC Online. You can search by school and year, filter to papers with solutions, and log your marks.
- **Insights.** Every question from six years of HSC papers, mapped to the syllabus. It shows where the marks go, a year-by-topic heatmap, and which topics are worth the most marks to *you* right now.
- **Recall.** 115 formula cards (reference sheet and beyond) with Leitner spaced repetition. Type the missing part and any equivalent form counts. Missed cards come back within the session.
- **Step-by-step solutions** revealed one line at a time, plus hints.
- **Mock exams** in HSC format, with topics weighted like the real paper, timed, and with a report by topic.
- **A predicted HSC mark** with a confidence range, a **syllabus map**, a **mistake log**, an **error log** you classify by course, topic and error type, a **Week 1–2 summer plan** checklist, and **shareable question links**.

### Optional: Claude
If you have an Anthropic API key (Settings → Optional: Claude), you also get proof marking in the style of an HSC marker, a tutor chat, AI-written questions and paper importing. The key stays in your browser.

## Install on iPad, iPhone or Mac

1. Open the app link above in **Safari**.
2. **iPad / iPhone:** tap Share → **Add to Home Screen**.
   **Mac:** in Safari choose File → **Add to Dock**. In Chrome, use the install icon in the address bar instead.
3. Launch it from the Home Screen or Dock. It runs full-screen and works offline.

## Privacy and copyright

- Your progress lives in your browser's storage, including the error log and summer plan. Nothing is collected. You can export and import it under Settings to move it between devices.
- Gradient **links to** past papers where NESA and THSC Online host them. It does not copy or redistribute them; the papers belong to NESA and the schools that wrote them.
- Resource packs (for example, links to your own Google Drive) are imported under Settings and stay on your device.
- Topic weightings come from NESA's published marking-guideline mapping grids (2020–2025).
- The syllabus summaries are paraphrased from the NSW 2024 Mathematics syllabuses. Gradient is an independent project and is not affiliated with NESA.

## Development

```bash
npm install
npm run dev        # local dev server
npm run selftest   # verify every question generator
npm run build      # typecheck + production build (PWA)
```

Every push to `main` is built and deployed to GitHub Pages by `.github/workflows/deploy.yml`. The deploy runs the self-test first.

### How the code is organised

| Path | What's there |
| --- | --- |
| `src/data/syllabus.ts` | Courses, 30 focus areas, about 90 dot-point skills with weights and prerequisites |
| `src/data/syllabus-2024.json` | Paraphrased dot points for all three courses |
| `src/gen/` | Seeded question generators (`ma.ts`, `me1.ts`, `me2.ts`) |
| `src/lib/check.ts` | Answer equivalence checker (mathjs, numeric sampling) |
| `src/lib/adaptive.ts` | IRT ability model, difficulty targeting, spaced repetition, mark prediction |
| `src/lib/ocr.ts` | On-device handwriting recognition (onnxruntime-web, pix2text-mfr) |
| `src/lib/stepcheck.ts` | Line-by-line working checker |
| `src/lib/analysis.ts` + `src/data/hsc-analysis.json` | HSC marks by topic, 2020–2025 |
| `src/data/thsc-papers.json`, `nesa-papers.json` | Paper catalogue (links only) |
| `src/data/recall.ts` | Formula cards (verified by the self-test) |
| `src/lib/ai.ts` | Optional Claude features |
| `src/components/InkCanvas.tsx` | Apple Pencil handwriting canvas |
| `scripts/selftest.ts` | Generator verification |

To add a question type, write a generator in `src/gen/`, point it at a skill id, and run `npm run selftest`.

## Licence

MIT
