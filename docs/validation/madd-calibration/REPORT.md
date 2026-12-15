# Madd calibration and the 0.4 s padding (Dec 15, numbers only, no threshold changed)

Source: `scripts/fixtures/rule-sites.json` (main 79ed7fc), the set behind test-attribution section 9
(`minCorrect 0.688`, `n 4372`, `MADD_SHORT_REL 0.65`, `innaa 0.625`).

## 1. How many calibration sites are the last word of their recording?
Correct madd sites with prob >= 0.3: 4,372.
- Last word of the recording: **1,032 (23.6%)**: abdulbasit 346, minshawi 343, husary 342, his own takes 1 (fil).
  570 of them are aaridh (stop madd; judged against its lowest valid length).
- Not last word: 3,340.
- Lowest maddRel, last-word sites: **0.833** (husary 73:10 and 73:18). Not last word: **0.688**.
- The 0.688 itself is **not** a last word and not a master: it is his own `quraysh-correct`, ٱلَّذِیۤ (ayah 4, mid-ayah).
  The six lowest values are all mid-recording (0.688, 0.719, 0.750, 0.753, 0.813, 0.833).
- The deliberate error 0.625 (إِنَّاۤ, kawthar-no-madd) is the first word of its take.
So padding of the last word cannot have produced either end of the 0.688 > 0.65 > 0.625 chain.

## 2. Was the calibration measured on padded audio?
The repository does not say, and the calibration audio is not in the repo or on this machine
(the fixture was built Dec 9 from stored alignments by `build-rule-fixture.ts`; the clips are not kept).
The 0.4 s padding I reported is from my stage-1/2/3 harness, not from the calibration build.

Indirect test: 43 of the calibration recordings are available here (22 abdulbasit and 15 minshawi
per-ayah clips from the earlier raa downloads, and his 6 correct takes). Re-measured with main's own
functions twice, original and padded exactly as the stage harness pads; 233 madd sites matched by word.
Agreement with the fixture value (within 0.03):

| | n | fixture = original | fixture = padded |
|---|---|---|---|
| his own 6 takes (the very same files) | 62 | **55** | 41 |
| masters (same recitation, possibly another copy) | 171 | 75 | 60 |
| last-word sites | 27 | 10 | 12 |

On his own files the fixture matches the unpadded measurement far better: the calibration was most likely
measured **without** padding. For the masters this is a likelihood, not a proof (the copies may differ).

## 3. Would 0.688 or MADD_SHORT_REL change on original audio?
On the 228 matched correct sites (27 last-word):

| | min maddRel | min, last word | verdicts |
|---|---|---|---|
| fixture (Dec 9) | 0.688 | 1.200 | |
| main now, original audio | 0.719 | 1.500 | 228 ok |
| main now, padded audio | 0.719 | 1.375 | 228 ok |

- Padding moved last-word sites by -0.125 to +0.125 (mean -0.009); no site came near 0.65.
- The minimum (his quraysh site) is 0.719 on both audio forms now, vs 0.688 in the fixture. Padding is not the cause
  (both forms give 0.719); engine changes since Dec 9 are the likely cause, not checked. The snapshot test reads the stored fixture, so it still shows 0.688.
- Nothing here argues for moving 0.65. Untested: the other 4,144 sites (audio not here; re-measuring all
  1,032 last-word sites needs the three masters' per-ayah audio downloaded again).
