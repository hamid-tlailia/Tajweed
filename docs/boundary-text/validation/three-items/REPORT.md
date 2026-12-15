# Three items before any A/B or stage 2 decision (Dec 15)

Nothing in the app changed. main 79ed7fc and claude/text-layer-boundary f75bdb4 untouched.

## 1. Cross-tab of the 941 shown errors on an unresolved boundary

Inputs: the stage-1 rows re-derived at f75bdb4 from the same saved shown-items (output1 identical to the saved one), each joined to its own worker flag / char site / raa item. No new run of the layer or the engine.

Each error is classed by the slot it sits on, comparing what main reported hearing with what the other boundary state asks for:
- A, flips: what was heard is exactly what the other state asks (or the slot does not exist in the other state). Potential unjust accusation if the reader did the other thing.
- B, error in both, same description: rule 2A would show it.
- C, error in both, different description: rule 2A as written withholds it.
- D, the text cannot decide: the other state has no counterpart slot but a sound was heard (izhar 'long', tanween nun heard as another letter).

| | A flips | B both, same | C both, other | D text can't say | total |
|---|---|---|---|---|---|
| all | 511 | 194 | 135 | 101 | 941 |
| worker path | 272 | 155 | 133 | 10 | 570 |
| char path | 239 | 39 | 2 | 91 | 371 |
| distinct sites (degraded copies merged) | 317 | 89 | 84 | 58 | 548 |

Worker-path A: 146 sure, 126 not sure.

By rule (A B C D total):
endTanween 141 39 17 10 207; nunIdghamGhunna 131 8 0 0 139; endVowel 57 11 30 0 98; silaSughra 0 41 45 0 86; taaMarbuta 55 1 20 0 76; nunIkhfa 68 0 0 0 68; nunIzhar 0 1 0 66 67; mushaddadFinal 0 35 0 0 35; meemIdgham 29 0 0 0 29; meemIzhar 0 0 0 25 25; aridMadd 0 18 4 0 22; silaKubra 0 2 19 0 21; raaFinal 9 4 0 0 13; hamzatWaslStart 4 9 0 0 13; mithlain 0 12 0 0 12; qalqalaFinal 10 0 0 0 10; maddFinalDrop 0 6 0 0 6; waqfAlif 2 2 0 0 4; munfasil 0 3 0 0 3; meemIkhfa 3 0 0 0 3; nunIqlab 2 0 0 0 2; lamJalala 0 2 0 0 2.

What the 511 are: crossing ghunna missing/short (idgham, ikhfa, iqlab, meem idgham) 233; final vowel or tanween vowel dropped 141; tanween fath / waqf alif heard as long aa ("مددت الحركة") 51; taa marbuta heard as haa 41; tanween nun not pronounced 22; qalqala missing where wasl has a vowel 10; raa 9 (خير، البرّ، شرّ، يجير، تنذر); hamzat wasl after an ayah end heard with the previous word's vowel 4.

By main's state: at main's own detected pause 53 of the A (36 taa marbuta ت→ه, 6 idgham ghunna, 1 ikhfa judged in the wasl form although main itself detected a pause; 10 qalqala judged in the stop form).

Finding, not fixed: 49 of the A are tanween fath heard as an alif and flagged «مددت الحركة». Tadabbur fixed exactly this on Dec 3 (c6ade7d, "تنوين الفتح المقروء ألفًا هيئة وقف"); the fix never reached Tajweed (see item 3).

Limits: classed from the text of the other state against what the model reported hearing; it does not say whether the reader actually stopped. "Not sure" worker flags are counted as shown, as in the stage-1 headline.

## 2. Recount of the 2,003 recording-end judgments

Rule used: main's own cutAtStop (live.ts finish()): cut while sounding when the silence after the last voice is under GAP_CUE_MS (55 ms) and voice continued after the last committed word boundary. Each recording's own audio, as the reader would send it (clip bounds kept, no padding), was fed to main's LiveTajweedTracker in 10 ms RMS frames and finished. Read-only.

- 168 of the 1,954 recordings carrying such a judgment end cut while sounding (145 distinct source recordings of 1,065).
- 177 judgments move to unresolved: 139 correct, 36 errors (all raaFinal), 2 insufficient; 127 waqfOnly, 50 changes.
- Headline: 12,339 → 12,516 of 29,236 (42.2% → 42.8%). Shown errors on an unresolved boundary: 941 → 977 of 1,896 (49.6% → 51.5%).
- Without main's second condition (silence under 55 ms alone): 268 judgments, 44 errors → 12,607 (43.1%).

Why I had counted them resolved: the measuring harness added 0.4 s of synthetic near-silence at both ends of 2,288 of the 3,603 recordings, so in the measured data every one of those ended in what looks like a stop. That padding also affects every earlier measurement of a recording's last word.

## 3. Why npm run sync:tadabbur fails (explained, nothing fixed)

Both files differ, from both sides:

a) Tadabbur changed both files on Dec 3, after the byte-for-byte copy (Tajweed be26b44, Dec 3 09:34Z, matched Tadabbur 3135944 and 4bfdf95):
- 90cbded (Dec 3 14:58Z) js/quran-asr-worker.js +13: warm-up run at load, faster decode of the last word at a stop.
- c6ade7d (Dec 3 17:03Z) js/tajweed-worker.js +17: tanween fath read as alif taken as a stop (no «مددت الحركة»), no jump inside a stopped ayah.
Both authored under Hamid Tlailia from a Claude session (Co-Authored-By Claude). Never copied into Tajweed. Against Tadabbur, the check already fails at every Tajweed main commit from 7525dec (Dec 8) on, before PR #34 and #38. My earlier statement "since PR #34 and #38" was incomplete.

b) Tajweed edited its own copies in 7 commits, all from Claude sessions:
- public/tajweed-worker.js: 695cd03 (PR #30, rules layer, +205 −10), 5723b87 (PR #31, live follow, qalqala, +115), 6722e8a (PR #33, answer key, +7 −1), 28b7fe2 (PR #36, correction screen, +33 −5), 3cc629b and 9182329 (PR #38, hidden stop, +25 −1 and +44 −8).
- public/quran-asr-worker.js: 6f37f4f (PR #34, +21 −3).
Four were squash-merged on GitHub under his name on his merge word; three are authored "Claude".

Intended? Each edit was deliberate engine work described in its message. None mentions the byte-for-byte guarantee, none updated README.md (line 470) or docs/ENGINE.md (line 47), which still say byte-for-byte, and the check runs nowhere automatically. So the edits were intended; breaking the guarantee was not declared.

Neither side has the other's changes today (no PAUSAL_MARGIN or warm-up in Tajweed). Reverting the two Tajweed files to Tadabbur's would also remove the PR #30–#38 behaviour in them.
