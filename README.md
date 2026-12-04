# ∇ Gradient: adaptive HSC Maths

Gradient is a free, open-source practice app for **NSW HSC Mathematics Advanced (2U), Extension 1 (3U) and Extension 2 (4U)**, built on the **2024 syllabuses** (first HSC exam 2027). It installs on an iPad or Mac like a native app, works offline, and lets you write answers with an Apple Pencil.

**Open the app:** https://jaydenwoo1217.github.io/gradient-hsc/

## What it does

- **Adaptive practice.** An item-response model estimates your ability on every dot point. It picks the questions that will lift your predicted mark the most, at the difficulty where you learn fastest (about 70% success). Spaced repetition brings topics back before you forget them, and weak prerequisites are fixed first.
- **Unlimited verified questions.** 87 question generators cover the syllabus at four difficulty levels, from D1 (routine) up to D4 (last-question style). Every generator is machine-checked: `npm run selftest` builds 27,840 questions and checks each one. Derivatives are verified numerically, integrals by Simpson's rule, antiderivatives by differentiating back, and wrong answers must be rejected.
- **A smart answer checker.** Any algebraically equivalent answer is accepted: `2/(x+1)`, `2(x+1)^-1` and `\frac{2}{x+1}` all pass. It also understands "+C", sets of solutions and complex numbers. Rounding and unrationalised answers get flagged when an exact form is required.
- **Handwriting and AI marking.** Write your working with an Apple Pencil (with palm rejection, pressure, an eraser and undo). Claude marks the whole solution like an HSC marker and pins a comment to each line where something went wrong.
- **An AI tutor** that guides you through a problem with hints instead of just giving the answer. You can attach your handwriting or a photo.
- **Mock exams** in HSC format: Section I multiple choice, then Section II, which gets harder as you go. The exam is timed and gives a report by topic at the end.
- **A predicted HSC mark** with a confidence range for each course.
- **A syllabus map** showing every focus area and dot point, coloured by your mastery.
- **Your own paper library.** Import trial papers you have (PDF or photos). Claude splits each one into tagged questions with worked solutions, and they stay **on your device only**.
- **A mistake log** with "redo" and "try a similar question" buttons. It also tracks your error patterns (for example, algebra slips compared with method errors).
- **Shareable questions.** Every generated question has a link that recreates exactly the same question for a friend.

## Install on iPad, iPhone or Mac

1. Open the app link above in **Safari**.
2. **iPad / iPhone:** tap Share → **Add to Home Screen**.
   **Mac:** in Safari choose File → **Add to Dock**. In Chrome, use the install icon in the address bar instead.
3. Launch it from the Home Screen or Dock. It runs full-screen and works offline.

## AI features (optional)

Handwriting marking, the tutor, AI-written questions and paper importing use Claude. The app has no server, so each person adds their own Anthropic API key under **Settings**. You can get a key at [console.anthropic.com](https://console.anthropic.com/settings/keys). The key is stored only in your browser and is sent only to Anthropic. Everything else, including all generated questions, the checker, the adaptive engine, exams and progress tracking, works with no key and no internet.

If a teacher wants to share one key with a class, they can run a small proxy that adds the key on the server side, and students enter the proxy's URL under Settings → Advanced.

## Privacy and copyright

- Your progress lives in your browser's storage. Nothing is collected. You can export and import it under Settings to move it between devices.
- The app does **not** include past HSC or trial papers. Those belong to NESA and to the schools that wrote them. You can import papers you have access to, and they stay private on your device.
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
| `src/lib/ai.ts` | Claude: marking, question writing, paper extraction, tutor |
| `src/components/InkCanvas.tsx` | Apple Pencil handwriting canvas |
| `scripts/selftest.ts` | Generator verification |

To add a question type, write a generator in `src/gen/`, point it at a skill id, and run `npm run selftest`.

## Licence

MIT
