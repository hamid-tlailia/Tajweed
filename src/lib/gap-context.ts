/**
 * EXPERIMENTAL (branch claude/context-gap-experiment, Stage 2 spec of Dec 14).
 *
 * The context of the boundary between a word and the next, read from the
 * Uthmani text alone. It is recorded with the boundary for the report and is
 * never taken as evidence of what was said.
 *
 * Three target contexts (spec section B):
 *  - 'munfasil': the word ends in a madd letter carrying the maddah sign ۤ
 *    (ا، و، ي/ی، ى، a dagger alif, «وا۟», or a small و/ي standing for a madd
 *    letter not after the haa of kinaya), and the next word starts with a
 *    hamzat qat'.
 *  - 'silah': the word ends in the haa of kinaya with a small و (ۥ) or ي (ۦ)
 *    and the maddah sign, and the next word starts with a hamzat qat'.
 *  - 'iqlab-nun' / 'iqlab-tanween': the word ends in a nun sakina or a
 *    tanween carrying the small iqlab meem, and the next word starts with ب.
 * Everything else is the default context (null): its behaviour is unchanged.
 */
export type GapContext = 'munfasil' | 'silah' | 'iqlab-nun' | 'iqlab-tanween' | null;

// Waqf and section marks, sajda mark, and invisible joiners: not letters.
const NOT_LETTERS = /[ۖ-ۜ۞۩ ‌⁠﻿]/g;
const HAMZAT_QAT = new Set(['أ', 'إ', 'ء', 'آ', 'ؤ']);
const SILAH_END = /ه[ُِ][ۥۦ]ۤ$/;
const MUNFASIL_END = /(?:[اىیيو]ٰ?|[ُِ][ۥۦ])ۤ(?:ا۟)?$/;
const IQLAB_NUN_END = /نۢ$/;
const IQLAB_TANWEEN_END = /[َُِ][ۭۢ][اى]?$/;

const clean = (w: string) => w.replace(NOT_LETTERS, '').trim();

/** The context of the boundary between `prev` and `next`. */
export function gapContextOf(prev: string, next: string): GapContext {
  const a = clean(prev);
  const b = clean(next);
  if (!a || !b) return null;
  if (HAMZAT_QAT.has(b[0])) {
    if (SILAH_END.test(a)) return 'silah';
    if (MUNFASIL_END.test(a)) return 'munfasil';
  }
  if (b[0] === 'ب') {
    if (IQLAB_NUN_END.test(a)) return 'iqlab-nun';
    if (IQLAB_TANWEEN_END.test(a)) return 'iqlab-tanween';
  }
  return null;
}

/**
 * For each word, the context of the boundary to the word after it (null for
 * the last word, and across an ayah end when `ayahs` is given).
 */
export function gapContexts(words: string[], ayahs?: number[]): GapContext[] {
  return words.map((w, i) => {
    if (i + 1 >= words.length) return null;
    if (ayahs && ayahs[i] !== ayahs[i + 1]) return null;
    return gapContextOf(w, words[i + 1]);
  });
}
