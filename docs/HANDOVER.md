# HANDOVER — tajweed engine (17 Dec 2026, updated 20:30Z)

Written for whoever picks this work up next. The owner's rules come first. Every number is in the reports it cites.

## 1. Owner's standing rules (his words where quoted)

- **Merges:** only on his word («ادمج»). Since 16 Dec, main is protected by the ruleset `main-protection`: `sync-tadabbur` from GitHub Actions must pass, nobody can bypass it, and deletion and force-push are blocked. Every merge he approves goes through a pull request that we open. We wait for the check, then merge. Never open a pull request for anything he hasn't approved. If a merge asks for "extra approval for unattributed changes", stop and tell him. Never bypass it.
- **Tadabbur:** fixes to Tadabbur files are allowed after review and testing, with a documented divergence patch in `scripts/tadabbur-pin.json`. If the check fails because Tadabbur changed upstream, never disable or bypass it: review what changed, update the pin on purpose, and tell him.
- **Guaranteed files:** «كلُّ ملفٍّ تحت ضمانٍ مُعلَن لا يُعدَّل إلّا بوقوفٍ وسؤال، ولو كان التعديلُ صحيحًا». These are `public/data/phonetic/`, `public/tajweed-worker.js` and `public/quran-asr-worker.js`. The guard files are `scripts/tadabbur-pin.json`, `scripts/tadabbur-divergence/`, `scripts/sync-tadabbur.mjs`, `docs/TADABBUR-DIVERGENCE.md` and `.github/workflows/sync-tadabbur.yml`.
- **Thresholds:** «ولا تمسّ عتبةً بحال». MADD_SHORT_REL stays 0.65, the cap is not raised, the ghunna self-reference cutoff is 0.497 and the guard is 2.581.
- **Priority:** «الأولوية ليست أن يكتشف التطبيق أكبر عدد من الأخطاء، بل أن يكتشف الخطأ الحقيقي دون أن يظلم القارئ الصحيح»، and «لا نريد نموذجًا يتجنب الإنذارات الخاطئة على حساب تجاهل أخطاء التجويد الحقيقية». His limit for false flags is 1%.
- **Reports:** «محوُ الأرقام يمحو الدرس». Strike through and append, never erase. Commit every validation file. Never write «لم يُتّهم المتقنون» or «لم يُتّهم الحدر»: name the reader, the site count and the speed.
- **Audio:** «لا ترفع شيئًا من الصوت». The repository is public, so no audio, sealed keys or Drive links go into it. Audio for listening goes to the project files only.
- **Do not:** start stage 2, merge the calibration branch («ولا تدمج فرع المعايرة حتى تتمّ الأربعة الأولى»), or edit the sealed CRITERION.md or CALIBRATION.md.
- **Measurement groups**, fixed before results:
  - Control (a flag here is a measurement fault): tartil Husary, Abdul Basit, Alafasy; hadr Maher, Shuraym.
  - Neutral: Budair and the others.
  - Positive: his deliberate errors.

## 2. State on 17 Dec, 20:30Z

- **Working order since 17 Dec 20:13Z (his message):** each step gets its own branch and pull request, and is merged and deployed as soon as `sync-tadabbur` and all tests pass, without waiting for him. No test is changed to make it pass. Before merging, measure on the five control reciters and his deliberate errors and write three numbers (judgments returned, deliberate errors caught, false accusations added on control) in `docs/PROGRESS.md`. A step that adds a false accusation on control is not merged: list its sites, prepare clips for him, move on. A step that needs a guaranteed file is written as pending his permission, and we move on. A short message to him at the end of each stage. If the limit runs out, stop where you are.
- **His 20:16Z order, before stage two:** no silent abstention. Every judgment the app measures shows on its word under its ruling's name: undecided boundary judged in the wasl form with a conditional wording; few references judged by the guard and by the masters' reference at the reader's speed; ghunna of shadda, iqlab, labial ikhfa and idgham into meem/noon by self-reference; fatha raa read light accused; qalqala sughra, sakin raa and model-head judgments shown; weak text judges the words heard with confidence. Colors: a gross error no master makes is red and counts; what was measured on control with no false accusation is red and counts; the rest is amber «يحتاج مراجعة». Merge first, then measure; a section that adds a false accusation on control drops to amber only, never back to silence.
- **Stages after that:** (1) reader picker, coarse layer counts only in gross errors; (2) قل ربّي idgham attribution, munfasil as alert only, yellow cursor after back arrow and «أعد التلاوة», named rulings, lazim 6 harakat on the reader-bound ruler (Maher 5:2 and 6:80 amber until heard), muttasil as a named ruling; (3) idgham into meem/noon, shadda ghunna, iqlab, labial ikhfa, raa, qalqala sughra; (4) store kept on the device, new reader measured on masters at his speed, middle teaching level from Alafasy and Abdul Basit; (5) rule 2A, letter layer in hadr, natural madd unit, missing word, neutral readers, UI cards, riwayah route.
- **Main:** see `docs/PROGRESS.md` for each merged step.
- **Reader picker** (PR #50): `src/lib/ghunna-selfref.ts` keeps one store per reader in the page's sessionStorage; the worker gets a snapshot and returns a memo. The user picks the reader; the app never guesses.
- **Coarse layer branch:** `claude/coarse-not-gate` (b08daa8), unfinished: `test:score` fails on silent words (Ayat al-Kursi 74%, dropped words 76%).

## 2a. State on 17 Dec (morning, kept)

- **Main:** 974d826 live. PR #47 (shared boundary state plus ghunna red by self-reference, which includes 666eeb3) was opened on his approval, to merge once `sync-tadabbur` passes.
- **Shared boundary state** (`src/lib/boundary.ts`): one state per site, read by every app layer. A waqf mark alone is undecided, a heard silence or an ayah end is waqf, and anything else is wasl. Undecided abstains.
- **Ghunna self-reference** (`src/lib/ghunna-selfref.ts`): ms divided by the session median of the reader's wasl ghunnas, held in sessionStorage. Number of references: do not change it now (his order). Early-session alerts are not to be treated as suspect until they are heard: Maher 29:22 was one of them and is a true catch.
- **Engine health** (`src/lib/engine-health.ts`): boundary abstention 3.3%, «لم يُقَس» 8.1% on the corpus.
- **Report:** `docs/validation/boundary-state-2026-12-17/MEASURE.md`. The six catches are Maher 41:40, 74:6 and 29:22, Budair 42:33, Qatami 42:24, and his take 29. The one known false flag is Budair 35:32 (a waqf that wasn't detected, waiting on the grammar test). The declared price is 5.9%.

## 3. Next, in his order

1. **74:9, first.** Its text isn't verified for all 11 readers on main: the transcription hears «فذلك يوميذ عسير», so the score is 68, the reader fails, and no tajweed is judged. Rifai's error there used to be caught, so this is a regression. Bisect the commits for the first one where 74:9's text isn't verified, and report that commit and its cause to him **before** fixing anything. If a recent merge caused it, say so plainly.
2. **Listening is his to do** and doesn't block anything: Budair 22:8 «يجادل», Qatami 35:4 «يكذّبوك» and 42:22 «عند», and Shaatree 38:65 «منذرٌ». The clips are in the project files under `listen-boundary-state-2026-12-17`.
3. **Then the grammar layer and the waqf cues,** as measurement only, with nothing implemented. The binary grammar test for Budair 35:32 is a worker edit: it needs a Tadabbur patch, and two numbers go to him first. «ولا تفتح الطبقاتِ الثماني للقرائن الآن».
4. **Known, not fixed** (each needs his permission):
   - the worker's raa layer judges by the wasl form at an undecided boundary (34 sites, 1 flag);
   - the fallback ghunna window misses Uthmani tanween marks;
   - main assumes waqf at every ayah end;
   - 14 silah-kubra waqfs;
   - a result that finishes after another ayah is picked is saved under the new ayah.

## 4. Where the tools are

- **Branch harness:** `docs/validation/boundary-state-2026-12-17/analysis/run-harness.mts`. Its local paths point to the working machine's audio, which is not in the repository.
- **Analysis:** `table.py` and `layers.py`. The raw rows are `branch-run-98e5266.jsonl.gz`, numbers only.
- **Earlier reports:** `docs/validation/pooled-ruler-2026-12-16/`, `docs/validation/waqf-section-2026-12-17/` and `docs/validation/three-items-2026-12-16/`.
