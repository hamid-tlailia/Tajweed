# 977-base flips and the deciding cue (Dec 15, no app change)

Inputs: stage-1 joined judgements (main 79ed7fc), recording-end recount (cutAtStop on original audio),
text layer f75bdb4 (`boundary-text.ts` cue lists for all 77,433 boundaries). Nothing in the app changed.

## 1. Re-derived on the 977 base
977 = 941 + 36 recording-end raa errors (all `raaFinal`, want heavy, heard light, at recordings cut while sounding).
The 36: raa with kasra (light in wasl) flip → 13 A; raa with fatha/damma/sukun (heavy in both) → 23 B.

| | A flip | B both, same | C both, other | D text can't say | total |
|---|---|---|---|---|---|
| items | 524 | 217 | 135 | 101 | 977 |
| worker / char | 285 / 239 | 178 / 39 | 133 / 2 | 10 / 91 | |
| findings (base recording + word + finding) | 345 | 117 | 86 | 60 | 608 |
| boundary decisions (base recording + boundary) | 320 | 99 | 74 | 44 | 537 |

Correction: the earlier "548 distinct (317 A)" used a merge I cannot reconstruct exactly. With the keys written
above, the 941 base gives 575 findings (332 A) and 504 boundary decisions (307 A). The keys are now fixed in tools/.

## 2. A boundary decisions (320) by the cue that can decide them
A cue counts only if the text layer lists it at that boundary and it is not the thing being judged at that site
(word-end shape is excluded where the finding is about the final vowel, tanween, taa marbuta or waqf alif, and
for nun/meem sakin where the only form difference is the nasal being judged; the ghunna/idgham cue is excluded
where the ghunna is judged; and so on). Order as asked; each site counted once, at the first usable cue.

| deciding cue | sites | % | direction |
|---|---|---|---|
| word-end shape (connected vowel vs sukun with a break) | 110 | 34% | both (needs the break for waqf) |
| hamzat wasl | 7 | 2% | both |
| idgham / iqlab / ikhfa across the boundary | 58 | 18% | veto only: proves wasl, cannot prove waqf |
| qalqala kubra | 5 | 2% | veto only |
| haa sila | 0 | 0% | (the 3 haa sites are judged on the haa itself) |
| no single cue beyond the break family | 140 | 44% | silence, breath, pitch reset, lengthening only |

- One cue: shape 110/320 (34%). Two: shape + nasal 168/320 (52%). All five: 180/320 (56%).
- Cues that can confirm a stop (both directions): 117/320 (37%).
- Of the 110 shape sites: 23 carry the rawm caveat (kasra/damma: a faint short vowel does not decide), 23 the qalqala-release caveat.
- The 140: 70 ghunna judged on nun/meem sakin (no vowel to hear), 58 final form judged (28 dropped i'rab vowel, 12 taa marbuta, 5 final hamza, 3 haa kinaya ...), 12 both.
- Same picture by findings (345): shape 124, hamza 7, nasal 72, qalqala 6, none 136.
