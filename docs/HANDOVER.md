# HANDOVER — tajweed engine (17 Dec 2026)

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

## 2. State on 17 Dec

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
