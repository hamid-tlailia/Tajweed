# Method D — frozen experimental definition (short waqf)

Frozen: 2026-12-13 (before any human label exists). Experimental only, NOT production thresholds.
Production is untouched: main 79ed7fcbcab81d238968cc57325f429870ed988d, worker sha256 ce67bc32…528e62, STOP_ENERGY_DB −10.5.
No value below may be changed during validation. A change means a new method with a new name and a new validation.

## Inputs (measured per word junction, prev word → next word)
Window = frames a+1 … b−1 of the production worker's alignment (20 ms frames):
a = first frame of the previous word's last consonant, b = first frame of the next word's first vowel.

| Name | Exact definition |
|---|---|
| quietRun | longest unbroken run of frames in the window with worker loudness ≤ worker `quiet` AND worker energy − eref ≤ −10.5 dB, in seconds (frames × 0.02) |
| minE | minimum of (worker energy − eref) over the window, dB |
| nasalF | frames in the window (Python STFT, 512/320 @16 kHz) with total level > p95 − 35 dB AND (0–300 Hz band − total) > −3 dB |
| pausal | `na` if the previous word has no final short vowel, ends in a long letter (ا ى و ي ۥ ۦ ی ٰ) or carries tanween; else `dropped` if the worker's best posterior of that final vowel vp < 0.5; else `kept` |
| mark | the previous word carries a waqf sign (ۖ ۗ ۘ ۙ ۚ ۛ) |

## Rule
D(j) = engineStop(j) OR ( quietRun ≥ 0.12 s AND minE ≤ −18 dB AND nasalF ≤ 2 AND pausal ≠ kept AND (mark OR pausal = dropped) )

engineStop = the unchanged production decision (old gap rule OR hidden-stop rule with STOP_ENERGY_DB −10.5).

## Safety rules for any later use (not implemented)
- An uncertain human label is never counted as a stop.
- No finding may be suppressed on an uncertain pause.
- Production behaviour stays as it is until D is independently validated.

## Frozen code
frozen-code/ holds the exact measurement scripts; SHA256SUMS lists their hashes.
The blind key (answer file) is hashed in KEY-SHA256.txt before any listening starts, so it cannot be changed afterwards.
