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

const GAP_SET = new Set<GapContext>(['munfasil', 'silah', 'iqlab-nun', 'iqlab-tanween']);

/** An iqlab boundary: its ghunnah exists only if the reader carried on. */
export const isIqlabContext = (c: GapContext | undefined): boolean => c === 'iqlab-nun' || c === 'iqlab-tanween';

/**
 * The boundaries the worker left undecided (neither a confirmed stop nor a
 * continuation), keyed by the worker's index of the word before the boundary,
 * with that boundary's context. Read from the result's `uncertain` list and
 * its boundary records; anything malformed is ignored. An undecided index
 * whose record is missing keeps a null context. Without `uncertain` (main's
 * worker, or no gapCtx) the map is empty and nothing downstream changes.
 */
export function undecidedBoundaries(
  r: { uncertain?: unknown; boundaries?: unknown } | null | undefined,
): Map<number, GapContext> {
  const out = new Map<number, GapContext>();
  if (!r || !Array.isArray(r.uncertain)) return out;
  const ctxOf = new Map<number, GapContext>();
  if (Array.isArray(r.boundaries)) {
    for (const b of r.boundaries as Array<Record<string, unknown> | null>) {
      if (!b || typeof b !== 'object' || b.cls !== 'uncertain' || !Number.isInteger(b.prev)) continue;
      ctxOf.set(b.prev as number, GAP_SET.has(b.ctx as GapContext) ? (b.ctx as GapContext) : null);
    }
  }
  for (const i of r.uncertain) {
    if (Number.isInteger(i) && (i as number) >= 0) out.set(i as number, ctxOf.get(i as number) ?? null);
  }
  return out;
}

/**
 * Character-level path: an iqlab ghunnah measured at the end of a word whose
 * boundary to the next word is undecided rests on an assumed continuation.
 * Mark it `atPause`, so the existing judgement (`judgeSite`) returns
 * `unknown` for it, as it does for any ghunnah at a stop. Only ghunnah sites
 * written with the ikhfa/iqlab symbols that end their word, at an undecided
 * iqlab boundary, are touched. Returns how many sites were marked.
 */
export function holdIqlabGhunnaAtUndecided(
  measures: Array<{ kind: string; name: string; wordIndex: number; to: number; atPause?: boolean }>,
  undecided: Map<number, GapContext>,
  words: [number, number][],
  optional = 0,
): number {
  if (!undecided.size) return 0;
  let n = 0;
  for (const m of measures) {
    // the iqlab ghunnah is written with the ikhfa symbols («۾», or «ں»)
    if (m.kind !== 'ghunna' || (m.name !== 'ikhfa-shafawi' && m.name !== 'ikhfa')) continue;
    const w = m.wordIndex + optional;
    if (!isIqlabContext(undecided.get(w))) continue;
    const span = words[w];
    if (!span || m.to !== span[1] - 1) continue;
    if (m.atPause !== true) {
      m.atPause = true;
      n++;
    }
  }
  return n;
}
