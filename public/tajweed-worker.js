// The harakat check: listens for which short vowel - fatha, damma or kasra -
// was said on each letter of a recitation the words of which were right, and
// for a letter said as another it is easily taken for (ص as ز, ض as د), and
// says where it was not the ayah's.
//
// The model is HisnLabs Tajweed v2 (https://huggingface.co/Hisnlabs/tajweed-v2,
// Apache-2.0): a Whisper-base encoder fine-tuned on Quran recitation, with a
// CTC head that writes the Quran phonetic script (quran-transcript) - every
// letter with its vowel - at 50 frames a second. Its input is Whisper's own
// 80-bin log-mel, reproduced here exactly as faster-whisper computes it.
//
// What a correct recitation of the ayah sounds like comes from
// data/phonetic/NNN.json (tools/phonetic/build.py). At each vowel of it, the
// three vowels are put to the audio in turn - the CTC likelihood of the
// phonetic script around that word with fatha there, with damma, with kasra -
// and the vowel is flagged only when another one is more likely than the
// ayah's by HARAKAT_TAU (natural log units). Measured, not guessed
// (tests/model-harakat.test.js and the lab it came from): on six professional
// reciters, 4,698 vowels, at 8 - 1 vowel flagged that was right (0.02 %),
// and 98.7 % of vowels caught when the text was changed under the audio
// instead; through a phone's band the same. In the browser, as the app runs
// it: 0 of 442 vowels flagged wrongly, 50 of 52 changed ones caught, and the
// fit of the right ayah at most 0.17 against 0.96 at least for another one.
// A vowel left out (the letter said with a sukun) is put to the audio too:
// 27 of 27 caught, no false alarm added. And an ayah can be found inside a
// stretch that also holds the end of the ayah before and the start of the
// next (freeEnds) - as «سمِّع على الصفحة» hears it - with no false alarm.
//
// Messages in:  { type: "load" }
//               | { type: "check", id, samples: Float32Array, cuts: [sample], script, words: [[s, e]], ends: [word], judge: [word], optional }
//                 (optional: how many of the first words may have been left out)
//                 rules?: { taf, lin, aend } - the rule data for the script (see rulesLayer)
// Messages out: { type: "progress", loaded, total } | { type: "ready", ms, cached }
//               | { type: "result", id, flags: [{ word, pos, kind?, want, heard, llr }], judged, letters, pauses, fit, ms }
//                 (kind "letter": a letter said as another; otherwise a vowel)
//                 (kind "tafkheem": heavy said light or light said heavy, llr the head's probability;
//                  kind "leen": a lin madd at a stop held short, llr its counts)
//               | { type: "error", id, message }

const ORT_VERSION = "1.29.0";
const ORT_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
// HisnLabs' own int8 model with its tafkheem head appended (tools: export_onnx.py
// --append-only; the phoneme head's output is bit for bit the published one).
// Served from this site, so no other origin is trusted with it, and checked
// against its SHA-256 before it is run - a changed file is never used.
const MODEL_URL = "/models/tajweed-v2-int8-taf.onnx";
const MODEL_SHA256 = "f0d20acd2f0112f4ae33708f7c993c40a557c4cd360140962d8d7ec7afdd1f7c";
const CACHE = "tadabbur-tajweed-model-v2";
const OLD_CACHES = ["tadabbur-tajweed-model-v1"];
// Each kind of error is flagged as sure past `sure`, and as only probable
// past `maybe` (shown as such, never as a verdict). Natural log units of
// likelihood: how much better the audio fits the ayah with that error in it
// than as it is written. Measured: tests/model-harakat.test.js.
const TAU = {
  letter:   { sure: 8,  maybe: 7 },   // a letter said as another it is taken for (ص as ز)
  letterFar: { sure: 16, maybe: 13 }, // as any other letter (غ as ه); in noise or a phone band, +4 more
  del:      { sure: 10, maybe: 8 },   // a letter left out (كبير read بير)
  shadda:   { sure: 10, maybe: 8 },   // a doubled letter said once
  vowelIns: { sure: 6,  maybe: 3 },   // a sukun given a vowel
  vowel:    { sure: 7,  maybe: 5.5 }, // fatha / damma / kasra for another
  drop:     { sure: 14, maybe: 9 },   // a vowel left out (said with a sukun)
  madd:     { sure: 12, maybe: 8 },   // a long vowel said short
  lengthen: { sure: 25, maybe: 15 },  // a short vowel drawn out long
};
const DROP_MARGIN = 3;
// Two letters this close (natural log-likelihood) are both named.
const HEARD_TIE = 3;
// Letters said in place of a letter that sound alike there: named together.
const SOUND_ALIKE = { "ص": ["ز", "ظ"] };
// The ض said as ظ: the slip of most who have not learned the ض, and one the
// model hears less surely than other letters (correct readings sit from -9
// to -36 here: 1:7, five reciters and a learner). Named from a lower score.
const DAD_AS_ZA = { sure: 5, maybe: 2.5 };
// A letter weak in itself (ه, ء) can sound left out when it was said: it
// takes far more to call it so.
const WEAK_DEL = { sure: 20, maybe: 12 };
// What the recording itself allows (tests/lahn-calibration.test.js): through
// a telephone band or a Bluetooth headset - nothing above 4 kHz - and in
// noise, the same speech gives false alarms a clean microphone does not.
// So there it takes more to say anything, and the app says why.
const NARROW_DB = 41, NARROW_BOOST = { sure: 13, maybe: 6 };
const NOISY_DB = 11, NOISY_BOOST = { sure: 6, maybe: 3 };
// A letter said as another one it is easily taken for - the clear error
// (اللحن الجليّ) of the letters: «الزراط» for ﴿ٱلصِّرَٰطَ﴾, a ض made a د, a ق a ك.
// At each such letter of the ayah (a doubled one as a whole), the letters it
// is mistaken for are put to the audio in its place, as the vowels are.
// Measured on six reciters (the lab in tests/model-harakat.test.js): at 8, 0
// of 592 letters flagged that were right, 212 of 217 changed ones caught.
// Taken for each other both ways: a ص said as ز, and a ز said as ص.
const CONFUSED = (() => {
  const pairs = { "ص": "سزظ", "س": "زث", "ز": "ذظ", "ض": "دظذ", "ظ": "ذ", "ذ": "د", "ط": "تد", "ت": "دث", "ق": "كءغ", "ح": "هخع", "ه": "ء", "خ": "غ", "ع": "ء" };
  const m = {};
  for (const [a, bs] of Object.entries(pairs)) for (const b of bs) { (m[a] = m[a] || new Set()).add(b); (m[b] = m[b] || new Set()).add(a); }
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...v].join("")]));
})();

importScripts(`${ORT_BASE}ort.wasm.min.js`);
ort.env.wasm.wasmPaths = ORT_BASE;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

let session = null;
let heardCache = { key: null, heard: null };

// ---------- Whisper log-mel: 400-point STFT (periodic Hann, centred, reflect
// padding), hop 160, 80 Slaney mel bands 0-8 kHz, log10, floored 8 below the
// loudest, (x + 4) / 4.
const SR = 16000, NFFT = 400, HOP = 160, MELS = 80, NBIN = NFFT / 2 + 1;
const HANN = Float32Array.from({ length: NFFT }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / NFFT));
const COS = new Float32Array(NBIN * NFFT), SIN = new Float32Array(NBIN * NFFT);
for (let k = 0; k < NBIN; k++) for (let n = 0; n < NFFT; n++) { const a = (2 * Math.PI * k * n) / NFFT; COS[k * NFFT + n] = Math.cos(a); SIN[k * NFFT + n] = Math.sin(a); }
const MEL = (() => {
  const freqs = new Float64Array(MELS + 2), maxMel = 45.245640471924965, fsp = 200 / 3, minLogHz = 1000, minLogMel = minLogHz / fsp, step = Math.log(6.4) / 27;
  for (let i = 0; i < MELS + 2; i++) { const m = (maxMel * i) / (MELS + 1); freqs[i] = m >= minLogMel ? minLogHz * Math.exp(step * (m - minLogMel)) : fsp * m; }
  const w = new Float32Array(MELS * NBIN);
  for (let i = 0; i < MELS; i++) {
    const enorm = 2 / (freqs[i + 2] - freqs[i]);
    for (let k = 0; k < NBIN; k++) {
      const f = (k * SR) / NFFT;
      const lower = (f - freqs[i]) / (freqs[i + 1] - freqs[i]), upper = (freqs[i + 2] - f) / (freqs[i + 2] - freqs[i + 1]);
      w[i * NBIN + k] = Math.max(0, Math.min(lower, upper)) * enorm;
    }
  }
  return w;
})();
function logMel(x) {
  const n = x.length, pad = NFFT / 2;
  const at = (i) => { i -= pad; if (i < 0) i = -i; if (i >= n) i = 2 * (n - 1) - i; return x[Math.min(Math.max(i, 0), n - 1)] || 0; };
  const frames = Math.floor(n / HOP); // STFT gives n/HOP + 1; the last is dropped
  const out = new Float32Array(MELS * frames), fr = new Float32Array(NFFT), pw = new Float32Array(NBIN);
  let max = -Infinity;
  for (let t = 0; t < frames; t++) {
    for (let i = 0; i < NFFT; i++) fr[i] = at(t * HOP + i) * HANN[i];
    for (let k = 0; k < NBIN; k++) {
      let re = 0, im = 0; const o = k * NFFT;
      for (let i = 0; i < NFFT; i++) { re += fr[i] * COS[o + i]; im -= fr[i] * SIN[o + i]; }
      pw[k] = re * re + im * im;
    }
    for (let m = 0; m < MELS; m++) {
      let e = 0; const o = m * NBIN;
      for (let k = 0; k < NBIN; k++) e += MEL[o + k] * pw[k];
      const v = Math.log10(Math.max(e, 1e-10));
      out[m * frames + t] = v; if (v > max) max = v;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = (Math.max(out[i], max - 8) + 4) / 4;
  return { mel: out, frames };
}

// ---------- the phonetic script's symbols (config.json), 0 = blank
const PHONEMES = ["ء", "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي", "ا", "ۦ", "ۥ", "َ", "ُ", "ِ", "۪", "ـ", "ٲ", "ڇ", "ں", "۾", "ۜ", "ؙ"];
const ID = new Map(PHONEMES.map((c, i) => [c, i + 1]));
const VOWELS = ["َ", "ُ", "ِ"];
const CONS = new Set([..."ءبتثجحخدذرزسشصضطظعغفقكلمنهوي"]);
const LONGS = new Set(["ا", "ۥ", "ۦ"]);
const LONG_OF = { "َ": "ا", "ُ": "ۥ", "ِ": "ۦ" };
// How far below the recording's loud frames a frame must be to count as the
// silence of a stop the path hides. Set from the 1221 expert ayahs alone:
// the quietest half second a ghunna held across two words leaves is no more
// than 9.5 dB down (فِي ٱلنَّارِ, Fares Abbad 41:40), the stops at a waqf mark
// 11.5 dB or more (ٱلۡيَوۡمَ, Nasser al-Qatami 40:16, in a reverberant room;
// 29 to 56 dB for Minshawi, Abdul Basit, Basfar, Abdulsamad) - the midpoint.
const STOP_ENERGY_DB = -10.5;
// The reference the energy is measured from: the 95th percentile of the
// recording's frame energies (its loud frames), or null when there are none.
function energyRef(energy) {
  if (!energy || !energy.length) return null;
  const s = Array.from(energy).sort((a, b) => a - b);
  return s[Math.floor(s.length * 0.95)];
}
// Whether frames a+1 .. b-1 hold half a second (25 frames) in a row that are
// quiet by loudness and, where the energy is known, STOP_ENERGY_DB or more
// below eref.
function stillRun(loud, quiet, energy, eref, a, b) {
  let run = 0;
  for (let t = a + 1; t < b; t++) { run = loud[t] <= quiet && (eref == null || energy[t] <= eref + STOP_ENERGY_DB) ? run + 1 : 0; if (run >= 25) return true; }
  return false;
}
const LEAD = Math.round(0.4 * SR); // the training clips start and end with silence

// Per-frame log-probabilities [T, V] of one stretch of audio.
async function hear(x) {
  const padded = new Float32Array(x.length + 2 * LEAD); padded.set(x, LEAD);
  let { mel, frames } = logMel(padded);
  const use = Math.min(3000, frames - (frames % 2));
  if (use !== frames) { const m = new Float32Array(MELS * use); for (let b = 0; b < MELS; b++) m.set(mel.subarray(b * frames, b * frames + use), b * use); mel = m; frames = use; }
  const out = await session.run({ mel: new ort.Tensor("float32", mel, [1, MELS, frames]), riwaya: new ort.Tensor("int64", BigInt64Array.from([0n]), [1]) });
  const lp = out.logprobs; const [, T, V] = lp.dims;
  // The tafkheem head (heavy / light at each sound group), where the model has it.
  const taf = out.tafkheem && out.tafkheem.dims[1] === T && out.tafkheem.dims[2] === TAF_K ? out.tafkheem.data : null;
  // How loud each of the model's frames is (two mel frames each): what tells
  // a stop - silence - from a gap in the alignment that is still sound.
  const loud = new Float32Array(T);
  for (let t = 0; t < T; t++) {
    let e = 0, n = 0;
    for (let f = 2 * t; f < Math.min(frames, 2 * t + 2); f++) for (let b = 0; b < MELS; b++) { e += mel[b * frames + f]; n++; }
    loud[t] = n ? e / n : 0;
  }
  // And how much sound there is, in dB: the power summed over the bands, not
  // their mean in log - which a ghunna, strong in the low bands alone, keeps
  // low enough to pass for silence.
  const energy = new Float32Array(T);
  for (let t = 0; t < T; t++) {
    let p = 0, n = 0;
    for (let f = 2 * t; f < Math.min(frames, 2 * t + 2); f++) { for (let b = 0; b < MELS; b++) p += Math.pow(10, 4 * mel[b * frames + f] - 4); n++; }
    energy[t] = n ? 10 * Math.log10(p / n + 1e-12) : -120;
  }
  // How far below the voice's band (mel 5-50, ~0.2-3 kHz) the speech above
  // ~3.7 kHz (mel 61-79) is, in dB: some 20-35 dB for a microphone, far more
  // for a telephone band or a Bluetooth headset (8 kHz), which have none.
  let floor = Infinity; for (let i = 0; i < mel.length; i++) if (mel[i] < floor) floor = mel[i];
  let drop_ = 0, n = 0;
  for (let f = 0; f < frames; f++) {
    let lo = 0, hi = 0;
    for (let b = 5; b <= 50; b++) lo += mel[b * frames + f];
    for (let b = 61; b < MELS; b++) hi += mel[b * frames + f];
    lo /= 46; hi /= MELS - 61;
    if (lo < floor + 1) continue;                      // not speech
    drop_ += (lo - hi) * 40; n++;                       // 0.25 of a unit is 10 dB
  }
  return { lp: lp.data, T, V, taf, step: padded.length / SR / T, loud, energy, band: n ? { gap: drop_ / n, n } : null };
}

// The whole recording at 50 frames a second, heard in the pieces it was
// decoded in (cut at its pauses, each with half a second either side for
// context, keeping the frames inside it).
async function hearAll(samples, cuts) {
  const pad = Math.round(0.5 * SR), rows = [], times = [], louds = [], energies = [], tafs = [];
  let V = 0, gap = 0, gn = 0;
  for (let j = 0; j + 1 < cuts.length; j++) {
    const a = cuts[j], z = cuts[j + 1], a0 = Math.max(0, a - pad), z0 = Math.min(samples.length, z + pad);
    const h = await hear(samples.subarray(a0, z0)); V = h.V;
    if (h.band) { gap += h.band.gap * h.band.n; gn += h.band.n; }
    for (let t = 0; t < h.T; t++) {
      const time = a0 / SR + t * h.step - LEAD / SR;
      if (time * SR >= a && time * SR < z) { rows.push(h.lp.subarray(t * V, (t + 1) * V)); times.push(time); louds.push(h.loud[t]); energies.push(h.energy[t]); tafs.push(h.taf ? h.taf.subarray(t * TAF_K, (t + 1) * TAF_K) : null); }
    }
  }
  const T = rows.length, lp = new Float32Array(T * V);
  rows.forEach((r, t) => lp.set(r, t * V));
  let taf = null;
  if (T && tafs.every((r) => r)) { taf = new Float32Array(T * TAF_K); tafs.forEach((r, t) => taf.set(r, t * TAF_K)); }
  return { lp, T, V, taf, rowTime: times, loud: louds, energy: energies, band: gn ? gap / gn : null };
}

// ---------- CTC
const LOG0 = -1e30;
const lse = (a, b) => (a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b)));
// log P(seq | frames t0..t1), the CTC forward over all paths.
function ctc(lp, V, t0, t1, seq) {
  const S = 2 * seq.length + 1;
  const lab = (s) => (s & 1 ? seq[s >> 1] : 0);
  let a = new Float64Array(S).fill(LOG0), b = new Float64Array(S);
  a[0] = lp[t0 * V]; if (S > 1) a[1] = lp[t0 * V + lab(1)];
  for (let t = t0 + 1; t < t1; t++) {
    for (let s = 0; s < S; s++) {
      let v = a[s];
      if (s > 0) v = lse(v, a[s - 1]);
      if (s > 1 && lab(s) !== 0 && lab(s) !== lab(s - 2)) v = lse(v, a[s - 2]);
      b[s] = v + lp[t * V + lab(s)];
    }
    [a, b] = [b, a];
  }
  return S > 1 ? lse(a[S - 1], a[S - 2]) : a[0];
}
// The best path of seq over all T frames: the state of each frame.
// freeEnds: the audio may hold something else before and after the script
// (the end of the ayah before, the start of the next): frames there are
// spent outside it (state -1 before, -2 after), at the model's own best,
// and the fit is measured on the frames spent on the script alone.
function viterbiFree(lp, V, T, seq, fb) {
  const S = 2 * seq.length + 1, N = S + 2, PRE = 0, POST = S + 1;
  const lab = (s) => (s & 1 ? seq[s >> 1] : 0);
  const back = new Uint8Array(T * N);
  let a = new Float64Array(N).fill(LOG0), b = new Float64Array(N);
  a[PRE] = fb[0]; a[1] = lp[0]; if (S > 1) a[2] = lp[lab(1)];
  for (let t = 1; t < T; t++) {
    b[PRE] = a[PRE] + fb[t]; back[t * N + PRE] = 0;
    for (let s = 0; s < S; s++) {
      const i = s + 1;
      let v = a[i], from = 0;
      if (s > 0 && a[i - 1] > v) { v = a[i - 1]; from = 1; }
      if (s > 1 && lab(s) !== 0 && lab(s) !== lab(s - 2) && a[i - 2] > v) { v = a[i - 2]; from = 2; }
      if (s <= 1 && a[PRE] > v) { v = a[PRE]; from = 3; }
      b[i] = v + lp[t * V + lab(s)]; back[t * N + i] = from;
    }
    let v = a[POST], from = 0;
    if (a[S] > v) { v = a[S]; from = 1; }
    if (S > 1 && a[S - 1] > v) { v = a[S - 1]; from = 2; }
    b[POST] = v + fb[t]; back[t * N + POST] = from;
    [a, b] = [b, a];
  }
  let i = POST;
  if (a[S] > a[i]) i = S;
  if (S > 1 && a[S - 1] > a[i]) i = S - 1;
  const state = new Int32Array(T);
  let score = 0, frames = 0, freeSum = 0;
  for (let t = T - 1; t >= 0; t--) {
    state[t] = i === PRE ? -1 : i === POST ? -2 : i - 1;
    if (i !== PRE && i !== POST) { score += lp[t * V + lab(i - 1)]; freeSum += fb[t]; frames++; }
    const f = back[t * N + i];
    if (i === PRE) i = PRE;
    else if (i === POST) i = f === 0 ? POST : f === 1 ? S : S - 1;
    else i = f === 3 ? PRE : i - f;
  }
  return { score, state, fit: frames ? (freeSum - score) / frames : Infinity, frames };
}
function viterbi(lp, V, T, seq) {
  const S = 2 * seq.length + 1;
  const lab = (s) => (s & 1 ? seq[s >> 1] : 0);
  const back = new Uint8Array(T * S);
  let a = new Float64Array(S).fill(LOG0), b = new Float64Array(S);
  a[0] = lp[0]; if (S > 1) a[1] = lp[lab(1)];
  for (let t = 1; t < T; t++) {
    for (let s = 0; s < S; s++) {
      let v = a[s], from = 0;
      if (s > 0 && a[s - 1] > v) { v = a[s - 1]; from = 1; }
      if (s > 1 && lab(s) !== 0 && lab(s) !== lab(s - 2) && a[s - 2] > v) { v = a[s - 2]; from = 2; }
      b[s] = v + lp[t * V + lab(s)]; back[t * S + s] = from;
    }
    [a, b] = [b, a];
  }
  let s = S > 1 && a[S - 2] > a[S - 1] ? S - 2 : S - 1;
  const score = a[s], state = new Int32Array(T);
  for (let t = T - 1; t >= 0; t--) { state[t] = s; s -= back[t * S + s]; }
  return { score, state };
}

// How far, per frame, the best path of the script is from the best the
// model could find with no script at all: near 0 when the audio is this
// text, well above when it is not.
// ---------- The rules the letters and vowels do not hear
//
// Measured on 25 recordings of one reciter with 27 deliberate errors
// (tafkheem 4 of 4, lin 3 of 3, no false alarm added by either), against the
// rule data in data/rules/NNN.json (quran-transcript, as HisnLabs' own
// reference builds it). The request carries it per symbol of the script:
//   taf: at the first symbol of each sound group, F (heavy), f (low heavy) or
//        r (light); "." elsewhere
//   lin: "l" on the symbols of a lin madd (ـَيْ ـَوْ at a stop); "." elsewhere
//   aend: the words that end an ayah (the data is written with a stop there
//        and joined everywhere else)
const TAF_K = 4;                  // the tafkheem head: blank, mofakham, moraqaq, low_mofakham
const TAF_HEARD = "_FrF";         // a low-heavy one heard is heavy for this check
const TAF_MIN = 0.6;              // the head's own probability of the opposite class, at least
const TAF_SURE = 0.8;
const TAF_GATE = 4;                // frames: the heard run may end this far before its group, never start after it
// Only ر and the lam of Allah's name are judged. The istila letters were
// left out: on the 25 test recordings they gave nearly all the wrong flags
// (ق ط غ ص heard light in correct takes) and caught none of the errors.
const LIN_MIN = 3.0;              // counts: a lin at a stop held shorter than this is pointed out
const NATURAL_MIN = 3;            // natural madds needed to know this reciter's harakah

function validRules(r, script, words) {
  if (!r || typeof r !== "object") return null;
  const { taf, lin } = r;
  if (typeof taf !== "string" || typeof lin !== "string") return null;
  if (taf.length !== script.length || lin.length !== script.length) return null;
  if (!/^[.Ffr]*$/.test(taf) || !/^[.l]*$/.test(lin)) return null;
  const aend = Array.isArray(r.aend) ? r.aend.filter((i) => Number.isInteger(i) && i >= 0 && i < words.length) : [];
  return { taf, lin, aend };
}

// Which letter of the word (as said) the symbol at p is on, and which time
// that letter comes in the word - as the other flags name it.
function letterPlace(script, s, p) {
  let lp_ = p; while (lp_ > s && !CONS.has(script[lp_])) lp_--;
  let nth = 0, occ = 0;
  for (let k = s; k <= lp_; k++) if (CONS.has(script[k]) && script[k - 1] !== script[k]) { nth++; if (script[k] === script[lp_]) occ++; }
  return { letter: script[lp_], nth, occ };
}

// The edit alignment of two strings: the pairs (i, j) put against each other
// (the same or replaced), so that one class missed or added by the head does
// not move all those after it.
function editPairs(a, b) {
  const n = a.length, m = b.length, W = m + 1;
  if (!n || !m || n * m > 25e6) return [];
  const d = new Int32Array((n + 1) * W);
  for (let i = 0; i <= n; i++) d[i * W] = i;
  for (let j = 0; j <= m; j++) d[j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const sub = d[(i - 1) * W + j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
    d[i * W + j] = Math.min(sub, d[(i - 1) * W + j] + 1, d[i * W + j - 1] + 1);
  }
  const pairs = [];
  let i = n, j = m;
  while (i > 0 && j > 0) {
    const here = d[i * W + j];
    if (here === d[(i - 1) * W + j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { pairs.push([i - 1, j - 1]); i--; j--; }
    else if (here === d[(i - 1) * W + j] + 1) i--;
    else j--;
  }
  return pairs.reverse();
}

// ---------- Qalqala
// The phonetic script writes the echo of a qalqala letter (ق ط ب ج د with a
// sukun) as its own symbol, ڇ, and the model hears it as one: on the 25 test
// recordings its probability near the letter was 0.92 or more wherever the
// echo was said, and 0.03 or less wherever it was left out (خلق, الفلق, وقب,
// a qalqala sughra in الفيل). So the echo is looked for where the script has
// it - at the end of a word only where the reciter stopped there (read on,
// the letter takes its vowel and has no echo).
const QAL = PHONEMES.indexOf("ڇ") + 1;
const QAL_MIN = 0.3;                // the echo's probability near its letter, at most, to call it left out
const QAL_SURE = 0.1;
function qalqalaLayer({ lp, V, T, state, script, words, first, judge, pauses, lastWord, offset }) {
  const out = [];
  const paused = new Set(pauses);
  for (const w of judge) {
    const [s, e] = words[w] || [-1, -1];
    if (s < 0 || first[w] < 0) continue;
    for (let p = s; p < e; p++) {
      if (script[p] !== "ڇ" || p === 0 || !CONS.has(script[p - 1])) continue;
      const atEnd = p === e - 1;
      if (atEnd && !(paused.has(w) || w === lastWord)) continue;
      // The frames from the letter to just after the echo, on the best path.
      let lo = T, hi = -1;
      for (let t = 0; t < T; t++) { const x = state[t]; if (x >= 2 * p - 2 && x <= 2 * p + 2) { if (t < lo) lo = t; hi = t; } }
      if (hi < 0) continue;
      let pmax = 0;
      for (let t = Math.max(0, lo - 5); t <= Math.min(T - 1, hi + 10); t++) pmax = Math.max(pmax, Math.exp(lp[t * V + QAL]));
      if (!(pmax < QAL_MIN)) continue;
      const L = script[p - 1];
      let nth = 0, occ = 0;
      for (let k = s; k <= p - 1; k++) if (CONS.has(script[k]) && script[k - 1] !== script[k]) { nth++; if (script[k] === L) occ++; }
      out.push({ word: w, pos: p - 1 + offset, kind: "qalqala", llr: Math.round(-Math.log(Math.max(pmax, 1e-6)) * 10) / 10, sure: pmax < QAL_SURE, letter: L, nth, occ, want: "ڇ", heard: "", kubra: atEnd, p: Math.round(pmax * 100) / 100 });
    }
  }
  return out;
}

function rulesLayer({ taf, state, T, rowTime, script, words, first, last, judge, stop, pauses, rules, offset, flags, debug = false }) {
  const out = [], info = { tafkheem: null, harakah: null, lin: [] };
  const owner = new Int32Array(script.length).fill(-1);
  words.forEach(([s, e], w) => { for (let p = s; p < e; p++) owner[p] = w; });
  const judged = new Set(judge), aend = new Set(rules.aend);
  let lastWord = -1; for (let w = 0; w < words.length; w++) if (first[w] >= 0) lastWord = w;
  const paused = (w) => w === lastWord || pauses.includes(w);
  // The data's last sound group of a word is for a stop at an ayah's end and
  // a join elsewhere; where the reciter did the other, it is not that word's.
  const formDiffers = (w) => paused(w) !== aend.has(w);
  // The first frame of each symbol on the path.
  const firstAt = new Int32Array(script.length).fill(-1), lastAt = new Int32Array(script.length).fill(-1);
  for (let t = 0; t < T; t++) {
    if (state[t] < 0 || !(state[t] & 1)) continue;
    const p = state[t] >> 1;
    if (firstAt[p] < 0) firstAt[p] = t; lastAt[p] = t;
  }
  const taken = (w, a, z) => flags.some((f) => f.word === w && f.pos - offset >= a && f.pos - offset < z);

  // Tafkheem and tarqiq: the head's own run of classes over the recitation,
  // one run to a sound group, put against the groups of the script.
  if (taf) {
    let t0 = T, t1 = -1;
    for (let w = 0; w < words.length; w++) if (first[w] >= 0) { t0 = Math.min(t0, first[w]); t1 = Math.max(t1, last[w]); }
    t0 = Math.max(0, t0 - 10); t1 = Math.min(T - 1, t1 + 10);
    const heard = [];
    let prev = 0, sum = 0, n = 0;
    for (let t = t0; t <= t1 + 1; t++) {
      let c = 0;
      if (t <= t1) { let m = -Infinity; for (let k = 0; k < TAF_K; k++) { const v = taf[t * TAF_K + k]; if (v > m) { m = v; c = k; } } }
      if (c !== prev && n) { heard.push({ c: TAF_HEARD[prev], p: sum / n, a: t - n, z: t - 1 }); sum = 0; n = 0; }
      if (c !== 0) { sum += Math.exp(taf[t * TAF_K + c]); n++; }
      prev = c;
    }
    const groups = [];
    for (let p = 0; p < script.length; p++) if (rules.taf[p] !== ".") groups.push(p);
    const pairs = editPairs(groups.map((p) => rules.taf[p]).join(""), heard.map((h) => h.c).join(""));
    info.tafkheem = { groups: groups.length, heard: heard.length, paired: pairs.length };
    if (debug) {
      info.pairs = [];
      info.runs = heard.map((h) => [h.c, Math.round(h.p * 100) / 100, h.a, h.z]);
      info.groups = groups.map((p, gi) => [p, script[p], rules.taf[p], owner[p], firstAt[p], gi + 1 < groups.length ? firstAt[groups[gi + 1]] : lastAt[script.length - 1] + 1]);
    }
    for (const [gi, hj] of pairs) {
      const p = groups[gi], want = rules.taf[p], L = script[p], w = owner[p];
      if (w < 0 || !judged.has(w) || first[w] < 0) continue;
      const allah = L === "ل" && want !== "r";
      if (!(L === "ر" || allah)) continue;
      const h = heard[hj];
      const ga = firstAt[p], gn = gi + 1 < groups.length ? firstAt[groups[gi + 1]] : lastAt[script.length - 1] + 1;
      if (ga < 0) continue;
      const gz = gn > ga ? gn : ga + 1;
      if (h.z < ga - TAF_GATE || h.a > gz + TAF_GATE) continue;
      // A run that starts only after the letter's own frames is not the letter:
      // at a stop on a final ر the head is often blank on the ر itself and hears
      // the release after it as light, in correct takes as much as in mistaken
      // ones (الأبتر in both Kawthar takes). Measured on the 23 keyed recordings:
      // this drops that one false flag and no true catch.
      if (h.a >= gz) continue;
      if (debug) info.pairs.push({ w, p, L, want, heard: h.c, conf: Math.round(h.p * 100) / 100, run: [h.a, h.z], grp: [firstAt[p], firstAt[gi + 1 < groups.length ? groups[gi + 1] : p]] });
      if ((h.c === "r") === (want === "r") || h.p < TAF_MIN) continue;
      const z = gi + 1 < groups.length ? groups[gi + 1] : script.length;
      if (z >= words[w][1] && formDiffers(w)) continue;
      if (taken(w, p, z)) continue;
      out.push({ word: w, pos: p + offset, kind: "tafkheem", llr: Math.round(h.p * 100) / 100, sure: h.p >= TAF_SURE, ...letterPlace(script, words[w][0], p), want: want === "r" ? "r" : "F", heard: h.c });
    }
  }

  // The lin madd at a stop, by its length against this reciter's own harakah:
  // half the median of their natural madds (a vowel and two long letters, not
  // at a stop), from the vowel to the sound after.
  const sec = (a, z) => (a >= 0 && z >= 0 && z > a ? rowTime[z] - rowTime[a] : null);
  const nat = [];
  for (let p = 0; p + 3 < script.length; p++) {
    if (!VOWELS.includes(script[p]) || !LONGS.has(script[p + 1]) || script[p + 2] !== script[p + 1] || script[p + 3] === script[p + 1]) continue;
    const w = owner[p];
    if (w < 0 || stop.has(w)) continue;
    const d = sec(firstAt[p], firstAt[p + 3]);
    if (d != null && d > 0.08 && d < 2.0) nat.push(d);
  }
  if (nat.length >= NATURAL_MIN) {
    nat.sort((a, b) => a - b);
    const mid = nat.length >> 1;
    const harakah = (nat.length % 2 ? nat[mid] : (nat[mid - 1] + nat[mid]) / 2) / 2;
    info.harakah = Math.round(harakah * 1000) / 1000;
    for (let s = 0; s < script.length; s++) {
      if (rules.lin[s] !== "l" || (s > 0 && rules.lin[s - 1] === "l")) continue;
      let e = s; while (e < script.length && rules.lin[e] === "l") e++;
      const w = owner[s];
      if (w < 0 || !judged.has(w) || first[w] < 0 || !paused(w) || !aend.has(w) || s === 0 || !VOWELS.includes(script[s - 1])) continue;
      const z = e < script.length && firstAt[e] >= 0 ? firstAt[e] : lastAt[e - 1] >= 0 ? Math.min(T - 1, lastAt[e - 1] + 1) : -1;
      const d = sec(firstAt[s - 1], z);
      if (d == null) continue;
      const counts = Math.round((d / harakah) * 10) / 10;
      info.lin.push({ word: w, counts });
      if (counts < LIN_MIN && !taken(w, s - 1, e)) out.push({ word: w, pos: s + offset, kind: "leen", llr: counts, sure: true, ...letterPlace(script, words[w][0], s), want: "4", heard: String(counts) });
    }
  }
  return { flags: out, info };
}

const FIT_MAX = 0.35;
// EXPERIMENTAL: the boundary contexts sent with a check (see gap-context.ts),
// one per word, or null - then the check is the one on main, unchanged.
const GAP_CONTEXTS = new Set(["munfasil", "silah", "iqlab-nun", "iqlab-tanween"]);
function validGapCtx(g, words) {
  if (!Array.isArray(g) || g.length !== words.length) return null;
  return g.every((x) => x === null || GAP_CONTEXTS.has(x)) ? g.slice() : null;
}
function check({ lp, T, V, taf, rowTime, loud, energy = null, band }, script, words, ends, judge, optional = 0, freeEnds = false, allSites = null, fitMax = FIT_MAX, rules = null, gapCtx = null) {
  rules = validRules(rules, script, words);
  const gctx = validGapCtx(gapCtx, words);
  let seq = [...script].map((c) => ID.get(c));
  if (seq.some((x) => !x)) throw new Error("رمزٌ لا يعرفه النموذج");
  if (T * (2 * seq.length + 3) > 40e6) return { flags: [], judged: 0, pauses: [], fit: null, skipped: "long" };
  const fb = new Float64Array(T);
  let free = 0; for (let t = 0; t < T; t++) { let m = LOG0; for (let v = 0; v < V; v++) if (lp[t * V + v] > m) m = lp[t * V + v]; fb[t] = m; free += m; }
  const align = (q) => {
    if (freeEnds) return viterbiFree(lp, V, T, q, fb);
    const r = viterbi(lp, V, T, q);
    return { ...r, fit: (free - r.score) / Math.max(1, T) };
  };
  let { score, state, fit } = align(seq), offset = 0;
  // The first `optional` words may not have been said at all (a basmala the
  // text shows and the reciter may leave out): whichever fits the audio.
  if (optional > 0 && optional < words.length && words[optional][0] > 0) {
    const cut = words[optional][0];
    const alt = align(seq.slice(cut));
    const altFit = alt.fit;
    if (altFit < fit) {
      fit = altFit; score = alt.score; state = alt.state; seq = seq.slice(cut); script = script.slice(cut); offset = cut;
      if (rules) rules = { taf: rules.taf.slice(cut), lin: rules.lin.slice(cut), aend: rules.aend };
      words = words.map(([s, e], i) => (i < optional || s < 0 ? [-1, -1] : [s - cut, e - cut]));
    }
  }
  // A recitation that is not this text (a word skipped or added, a line
  // repeated) is not one to judge vowels in.
  if (!(fit <= fitMax)) return { flags: [], judged: 0, pauses: [], fit: Math.round(fit * 1000) / 1000, skipped: "fit", offset: 0 };
  // Each word's frames, from the path: the frames spent on its symbols.
  const first = new Int32Array(words.length).fill(-1), last = new Int32Array(words.length).fill(-1);
  const owner = new Int32Array(script.length).fill(-1);
  words.forEach(([s, e], w) => { for (let p = s; p < e; p++) owner[p] = w; });
  for (let t = 0; t < T; t++) {
    if (state[t] < 0 || !(state[t] & 1)) continue;
    const w = owner[state[t] >> 1];
    if (w < 0) continue;
    if (first[w] < 0) first[w] = t; last[w] = t;
  }
  // Where the reciter stopped: a third of a second or more between two words.
  // The word before a stop ends in its pausal form, so its last vowel is not
  // judged there - nor at the end of an ayah, nor of the recitation.
  // A stop is silence: of the frames between the two words, a fifth of a
  // second or more quiet. A gap that is still sound is not one - a short
  // vowel drawn out («لَهُو» for «لَهُ») leaves the alignment just such a gap,
  // and taken for a stop it would hide the very error.
  const sorted = loud ? Array.from(loud).sort((a, b) => a - b) : null;
  // How far the speech stands above the room, in dB: the quietest fifth of
  // a second (a breath, a pause) against the typical frame of speech.
  let snr = null;
  if (loud && loud.length > 30) {
    let low = Infinity, run = 0;
    for (let t = 0; t < loud.length; t++) { run += loud[t]; if (t >= 10) run -= loud[t - 10]; if (t >= 9) low = Math.min(low, run / 10); }
    snr = Math.round((sorted[Math.floor(sorted.length * 0.75)] - low) * 40);
  }
  const quiet = sorted ? sorted[Math.floor(sorted.length * 0.1)] + 0.3 * (sorted[Math.floor(sorted.length * 0.9)] - sorted[Math.floor(sorted.length * 0.1)]) : null;
  const narrow = band != null && band > NARROW_DB, noisy = snr != null && snr < NOISY_DB;
  const boost = { sure: (narrow ? NARROW_BOOST.sure : 0) + (noisy ? NOISY_BOOST.sure : 0), maybe: (narrow ? NARROW_BOOST.maybe : 0) + (noisy ? NOISY_BOOST.maybe : 0) };
  const silentIn = (a, b) => { if (!loud) return Infinity; let n = 0; for (let t = a; t < b; t++) if (loud[t] <= quiet) n++; return n; };
  const stop = new Set(ends);
  const pauses = [];
  // A stop the path hides. When the reciter stops on a word that the text
  // joins to the next (خَيۡرٌ مِنۡ read خَيۡرْ … مِنۡ), the path still has to
  // place the joined form's damma and ghunna somewhere, and it spreads them
  // over the silence: the two words then touch, the stop is missed, and the
  // pausal ending is taken for a dropped vowel. So look also from the last
  // letter of the word before to the first vowel of the next, for half a
  // second of unbroken silence. Not less: the closure of a doubled letter
  // that opens the next word is silent too (ٱلدِّينِ, ٱلضَّاۤلِّينَ), and with the
  // gap before it reached 0.32 s in the owner's recordings, where the real
  // stops on خَيۡرْ were 0.70 and 0.90 s.
  // A ghunna held across the two words (عِلۡمٍ وَلَا، حُصُونُهُم مِّنَ) can read
  // as quiet that long too, and the path puts a real stop's silence on the
  // next word's first letters as well, so where in the path the quiet lies
  // tells nothing: the sound does. A frame counts as silence here only if it
  // is also STOP_ENERGY_DB or more below the recording's loud frames (the
  // twentieth from the top, in power).
  const eref = energy && energy.length === T ? energyRef(energy) : null;
  const firstFrameOf = (pick) => { for (let t = 0; t < T; t++) if (state[t] >= 0 && state[t] & 1 && pick(state[t] >> 1)) return t; return -1; };
  const hiddenStop = (prev, w) => {
    if (!loud) return false;
    const [s, e] = words[prev], [ns, ne] = words[w];
    let lastLetter = -1;
    for (let p = e - 1; p >= s; p--) if (!VOWELS.includes(script[p]) && !LONGS.has(script[p])) { lastLetter = p; break; }
    if (lastLetter < 0) return false;
    const a = firstFrameOf((p) => p === lastLetter);
    const b = firstFrameOf((p) => p >= ns && p < ne && VOWELS.includes(script[p]));
    if (a < 0 || b <= a) return false;
    return stillRun(loud, quiet, energy, eref, a, b);
  };
  // EXPERIMENTAL: what each boundary rests on, recorded for the report only.
  // None of it enters the decision. The longest still run is counted with the
  // silence test's own frame condition (quiet by loudness and STOP_ENERGY_DB
  // below the reference), over the silence test's own window. The final
  // vowel's drop (silah kubra and iqlab after a tanween only) is the engine's
  // own comparison: the audio against the two words with and without the
  // first word's ending after its last letter, DROP_MARGIN either way.
  const boundaryEvidence = (prev, w, ctx, cls, source, legacy, hidden, atMark) => {
    const ev = { prev: prev, next: w, ctx, cls, source, legacy, hidden, atMark,
      gapFrames: first[w] - last[prev], quietInGap: loud ? silentIn(last[prev] + 1, first[w]) : null,
      prevEnd: Math.round((rowTime[last[prev]] + 0.02) * 100) / 100, nextStart: Math.round(rowTime[first[w]] * 100) / 100,
      longestStill: null, longestStillSec: null, drop: null, dropLlr: null };
    if (loud) {
      const [s, e] = words[prev], [ns, ne] = words[w];
      let lastLetter = -1;
      for (let p = e - 1; p >= s; p--) if (!VOWELS.includes(script[p]) && !LONGS.has(script[p])) { lastLetter = p; break; }
      const a = lastLetter < 0 ? -1 : firstFrameOf((p) => p === lastLetter);
      const b = firstFrameOf((p) => p >= ns && p < ne && VOWELS.includes(script[p]));
      if (a >= 0 && b > a) {
        let run = 0, best = 0;
        for (let t = a + 1; t < b; t++) { run = loud[t] <= quiet && (eref == null || energy[t] <= eref + STOP_ENERGY_DB) ? run + 1 : 0; if (run > best) best = run; }
        ev.longestStill = best; ev.longestStillSec = Math.round(best * 0.02 * 100) / 100;
      }
    }
    if (ctx === "silah" || ctx === "iqlab-tanween") {
      const [s, e] = words[prev];
      let lc = -1;
      for (let p = e - 1; p >= s; p--) if (CONS.has(script[p])) { lc = p; break; }
      if (lc >= 0 && lc + 1 < e) {
        const ps = s, pe = words[w][1];
        const t0 = Math.max(0, first[prev] - 8), t1 = Math.min(T, last[w] + 9);
        const local = seq.slice(ps, pe);
        const cut = local.slice(); cut.splice(lc + 1 - ps, e - lc - 1);
        const d = ctc(lp, V, t0, t1, cut) - ctc(lp, V, t0, t1, local);
        ev.dropLlr = Math.round(d * 10) / 10;
        ev.drop = d >= DROP_MARGIN ? "dropped" : d <= -DROP_MARGIN ? "kept" : "undetermined";
      }
    }
    return ev;
  };
  // EXPERIMENTAL (claude/context-gap-experiment, Stage 2 spec of Dec 14).
  // Without gapCtx the loop below is the one on main, unchanged. With it,
  // each boundary is classed as on main except in the three target contexts
  // (madd munfasil, silah kubra before a hamzat qat', iqlab): there the old
  // gap rule alone no longer makes a confirmed stop but an undecided one;
  // the silence test (hiddenStop) still confirms one. No new number.
  const uncertain = [], boundaries = [];
  const endsSet = new Set(ends);
  let prev = -1;
  for (let w = 0; w < words.length; w++) {
    if (first[w] < 0) continue;
    if (prev >= 0 && !gctx) {
      if ((first[w] - last[prev] >= 15 && silentIn(last[prev] + 1, first[w]) >= 10) || hiddenStop(prev, w)) { stop.add(prev); pauses.push(prev); }
    } else if (prev >= 0) {
      const legacy = first[w] - last[prev] >= 15 && silentIn(last[prev] + 1, first[w]) >= 10;
      const hidden = hiddenStop(prev, w);
      // The context belongs to two words next to each other in the text.
      const ctx = w === prev + 1 ? gctx[prev] : null;
      let cls, source;
      if (hidden) { cls = "waqf"; source = "hidden"; }
      else if (legacy) { cls = ctx ? "uncertain" : "waqf"; source = "legacy"; }
      else { cls = "wasl"; source = "none"; }
      if (cls === "waqf") { stop.add(prev); pauses.push(prev); }
      else if (cls === "uncertain") uncertain.push(prev);
      boundaries.push(boundaryEvidence(prev, w, ctx, cls, source, legacy, hidden, endsSet.has(prev)));
    }
    prev = w;
  }
  if (prev >= 0) stop.add(prev);
  // The tajweed checks read the boundary classes and do not compute them:
  // one evaluation for a set of stops (see the experimental block above).
  const evaluate = (stop, pauses, allSites) => {
    const flags = [];
    let judged = 0, letters = 0;
    for (const w of judge) {
      const [s, e] = words[w] || [-1, -1];
      if (s < 0 || first[w] < 0) continue;
      let lastVowel = -1;
      for (let p = s; p < e; p++) if (VOWELS.includes(script[p])) lastVowel = p;
      // The word with the words either side of it, and the frames they took.
      let wa = w, wz = w;
      if (w > 0 && first[w - 1] >= 0 && words[w - 1][0] >= 0) wa = w - 1;
      if (w + 1 < words.length && first[w + 1] >= 0 && words[w + 1][0] >= 0) wz = w + 1;
      const ps = words[wa][0], pe = words[wz][1];
      const t0 = Math.max(0, first[wa] - 8), t1 = Math.min(T, last[wz] + 9);
      const local = seq.slice(ps, pe);
      let base = null;
      const alt = (edit) => { const a = local.slice(); edit(a); return ctc(lp, V, t0, t1, a) - base; };
      const at = (p) => p - ps;
      // Where a stop changes the word's end (pausal form: the last vowel goes,
      // a tanween goes, ة is said ه), from the letter that carries the last vowel
      // on: none of the new checks are made there.
      const guard = stop.has(w) && lastVowel > s ? lastVowel - 1 : Infinity;
      const site = (kind, p, llr, extra) => {
        if (allSites) allSites.push({ kind, word: w, pos: p + offset, llr: Math.round(llr * 10) / 10, letter: script[p], alts: extra && extra.alts });
        const base = kind === "del" && (script[p] === "ه" || script[p] === "ء") ? WEAK_DEL
          : kind === "letter" && extra && extra.want === "ض" && extra.heard === "ظ" ? DAD_AS_ZA : TAU[kind];
        const far = kind === "letterFar" && (boost.sure > 0) ? 4 : 0;
        const tau = { sure: base.sure + boost.sure + far, maybe: base.maybe + boost.maybe + far };
        if (!(llr > tau.maybe)) return;
        // The letter it is on, and which letter of the word that is (counting
        // the letters said, not the vowels).
        let lp_ = p; while (lp_ > s && !CONS.has(script[lp_])) lp_--;
        let nth = 0, occ = 0;
        for (let k = s; k <= lp_; k++) if (CONS.has(script[k]) && script[k - 1] !== script[k]) { nth++; if (script[k] === script[lp_]) occ++; }
        flags.push({ word: w, pos: p + offset, kind, llr: Math.round(llr * 10) / 10, sure: llr > tau.sure, letter: script[lp_], nth, occ, ...extra });
      };
      // The letters: each run of one letter (a shadda is the letter twice).
      for (let p = s; p < e; p++) {
        const want = script[p];
        if (!CONS.has(want) || (p > s && script[p - 1] === want)) continue;
        let q = p; while (q + 1 < pe && script[q + 1] === want) q++;
        if (base === null) base = ctc(lp, V, t0, t1, local);
        const ctx = script.slice(Math.max(0, p - 2), q + 2);
        const run = q - p + 1, inWord = q < e;
        // Said as a letter it is taken for - or as any other letter at all
        // («ٱلْمَغْضُوبِ» said «المهضوب»), which takes more to be called so.
        {
          letters++;
          let best = null, llr = -Infinity, far = null, farLlr = -Infinity;
          const near = CONFUSED[want] || "";
          const nearScores = {};
          for (const c of CONS) {
            if (c === want) continue;
            const d = alt((a) => { for (let k = p; k <= q; k++) a[at(k)] = ID.get(c); });
            if (near.includes(c)) { nearScores[c] = Math.round(d * 10) / 10; if (d > llr) { llr = d; best = c; } }
            else if (d > farLlr) { farLlr = d; far = c; }
          }
          // Which letter it was said as is named only as surely as the audio
          // tells it: a second letter heard nearly as well (ز and ظ for a ص,
          // where the vowel after keeps the ص's heaviness either way) is named
          // beside it rather than left out.
          const runner = Object.entries(nearScores).filter(([c]) => c !== best).sort((a, b) => b[1] - a[1])[0];
          let heard = best, heard2 = runner && llr - runner[1] < HEARD_TIE ? runner[0] : null;
          // A ص said voiced: ز and ظ (as most say it, a heavy ز) the audio does
          // not tell apart after a ص's heavy vowel, so both are named, ز first,
          // the slip a reciter makes («زراط»).
          const alike = SOUND_ALIKE[want];
          if (alike && alike.includes(best)) { heard = alike[0]; heard2 = alike[1]; }
          if (near) site("letter", p, llr, { want, heard, heard2, alts: nearScores, ctx });
          if (!(near && llr > farLlr)) site("letterFar", p, farLlr, { want, heard: far, ctx });
        }
        if (p >= guard) continue;
        // Left out (a single letter; not the hamza a recitation begins on).
        if (run === 1 && !(p === s && want === "ء" && (w === 0 || stop.has(w - 1)))) {
          letters++;
          site("del", p, alt((a) => a.splice(at(p), 1)), { want, heard: "", ctx });
        }
        // A shadda said as one letter - inside the word only: across two words
        // it is an assimilation (إدغام), which is tajweed.
        // Nor at a word's first letter: a doubling there is the word before
        // assimilated into it (نَوْمٌ لَّهُ), and is gone when the reciter stopped.
        if (run === 2 && inWord && p > s) {
          letters++;
          site("shadda", p, alt((a) => a.splice(at(p), 1)), { want, heard: want, ctx });
        }
        // A sukun said with a vowel (عِلْم read عِلِم): a single letter with a
        // letter after it in the same word.
        if (run === 1 && q + 1 < e && CONS.has(script[q + 1]) && script[q + 1] !== want) {
          letters++;
          let best = null, llr = -Infinity;
          for (const v of VOWELS) {
            const d = alt((a) => a.splice(at(q + 1), 0, ID.get(v)));
            if (d > llr) { llr = d; best = v; }
          }
          site("vowelIns", p, llr, { want: "", heard: best, ctx });
        }
      }
      // The vowels.
      for (let p = s; p < e; p++) {
        const want = script[p];
        if (!VOWELS.includes(want)) continue;
        const pausal = p === lastVowel && stop.has(w);
        if (base === null) base = ctc(lp, V, t0, t1, local);
        const ctx = script.slice(Math.max(0, p - 2), p + 1);
        let m = p; while (m + 1 < e && LONGS.has(script[m + 1])) m++;
        // A long vowel said short (قال read قَلَ) - whatever its length: the
        // length itself (2, 4, 6) is tajweed, and differs between reciters.
        if (m > p && p < guard) { letters++; site("madd", p, alt((a) => a.splice(at(p + 1), m - p)), { want, heard: want, ctx }); }
        if (pausal) continue;
        judged++;
        let best = null, llr = -Infinity;
        for (const v of VOWELS) {
          if (v === want) continue;
          const d = alt((a) => { a[at(p)] = ID.get(v); });
          if (d > llr) { llr = d; best = v; }
        }
        if (m > p) { site("vowel", p, llr, { want, heard: best, ctx }); continue; }
        // Or no vowel at all: the letter said with a sukun (عِلْمَ read عِلْمْ).
        const dropped = alt((a) => a.splice(at(p), 1));
        // A wrong vowel put in place of the right one also fits a little better
        // without either: the vowel is called dropped only when that is clearly
        // the better reading of the two.
        if (dropped > llr + DROP_MARGIN) site("drop", p, dropped, { want, heard: "", ctx });
        else site("vowel", p, llr, { want, heard: best, ctx });
        // A short vowel drawn out into a long one (لَهُ read لَهُو). Before a
        // hamza with a sukun this is the hamza left out (يُؤْمِنُونَ read
        // يُومِنُونَ, as in Warsh, not Hafs): marked so it is named that way.
        const beforeHamzaSakin = script[p + 1] === "ء" && !VOWELS.includes(script[p + 2]);
        if (p < guard) site("lengthen", p, alt((a) => a.splice(at(p) + 1, 0, ID.get(LONG_OF[want]), ID.get(LONG_OF[want]))), { want, heard: want + LONG_OF[want], ctx, ...(beforeHamzaSakin ? { hamzaNext: true } : {}) });
      }
    }
    // One error to a letter: a ص said as ز also fits a little better with the
    // ص left out, and a vowel changed with it dropped - the strongest is kept.
    const best = new Map();
    for (const f of flags) {
      const k = `${f.word}:${f.pos}`, o = best.get(k);
      if (!o || (f.sure && !o.sure) || (f.sure === o.sure && f.llr > o.llr)) best.set(k, f);
    }
    flags.splice(0, flags.length, ...best.values());
    // The rules the letters and vowels above do not hear: tafkheem and tarqiq,
    // and the length of a lin madd at a stop (see rulesLayer).
    // The qalqala echo, heard as its own symbol (see qalqalaLayer).
    if (!narrow && !noisy) {
      let lastWord = -1; for (let w = 0; w < words.length; w++) if (first[w] >= 0) lastWord = w;
      for (const f of qalqalaLayer({ lp, V, T, state, script, words, first, judge, pauses, lastWord, offset })) flags.push(f);
    }
    let rulesOut = null;
    if (rules && !narrow && !noisy) {
      rulesOut = rulesLayer({ taf, state, T, rowTime, script, words, first, last, judge, stop, pauses, rules, offset, flags, debug: !!allSites });
      for (const f of rulesOut.flags) flags.push(f);
    }
    return { flags, judged, letters, rulesOut };
  };
  // Reading A: every undecided boundary taken as a stop - the stops main
  // makes, so the findings are main's. Reading B: those boundaries read on.
  const stopA = new Set(stop), pausesA = [];
  if (uncertain.length) {
    const u = new Set(uncertain);
    for (const b of boundaries) if (b.cls === "waqf" || u.has(b.prev)) { stopA.add(b.prev); pausesA.push(b.prev); }
  } else pausesA.push(...pauses);
  const A = evaluate(stopA, pausesA, allSites);
  let { flags } = A;
  const { judged, letters, rulesOut } = A;
  const withheld = [];
  if (uncertain.length) {
    // The two words each undecided boundary touches: a finding there is shown
    // only if both readings give it (same word, same letter, same kind).
    const u = new Set(uncertain), stopB = new Set(stop);
    for (const p of uncertain) stopB.delete(p);
    const B = evaluate(stopB, pauses, null);
    const touched = new Map();
    for (const b of boundaries) if (u.has(b.prev)) { touched.set(b.prev, b.prev); touched.set(b.next, b.prev); }
    const key = (f) => `${f.word}:${f.pos}:${f.kind}`;
    const inB = new Set(B.flags.map(key)), inA = new Set(flags.map(key));
    const shown = [];
    for (const f of flags) {
      if (!touched.has(f.word) || inB.has(key(f))) shown.push(f);
      else withheld.push({ boundary: touched.get(f.word), reading: "waqf", flag: f });
    }
    for (const f of B.flags) if (touched.has(f.word) && !inA.has(key(f))) withheld.push({ boundary: touched.get(f.word), reading: "wasl", flag: f });
    flags = shown;
  }
  // The frames each word took, as times from the start of the audio.
  const times = words.map((_, w) => (first[w] < 0 ? null : [Math.round(rowTime[first[w]] * 100) / 100, Math.round((rowTime[last[w]] + 0.02) * 100) / 100]));
  const out = { flags, judged, letters, pauses, times, sites: allSites, fit: Math.round(fit * 1000) / 1000, band: band == null ? null : Math.round(band), snr, narrow, noisy, rules: rulesOut ? rulesOut.info : null };
  if (gctx) { out.uncertain = uncertain; out.boundaries = boundaries; out.withheld = withheld; }
  return out;
}

// ---------- Following the reciter as they recite
// A forward Viterbi over the script, fed the model's frames as the audio comes
// in: the state with the best score so far is where the reciter is. Every
// path compared has spent the same frames, so the scores are comparable, and
// a word is reached only once its letters have been heard - not after the
// time a reciter of some tempo would take. On the 25 test recordings, heard
// in windows of 3 s every half second, it was never more than a word ahead of
// the reciter (the energy tracker was, 72% of the time, at hadr).
// Before the script: silence (blank), or anything else at a cost per frame.
const FOLLOW_PRE_COST = 1.5;
// A word left out or one added must not stop the follow. Without these, the
// path had to spend frames on every letter of a word that was never said, so
// after two words left out it stayed behind for 11 s, and after three it
// never moved again. Now, at a word's edge:
//   - a whole word may be passed over, at a fixed cost (each word apiece);
//   - anything else may be heard, at a cost per frame (a word added).
// Checked on words cut from or added to his correct takes: three words left
// out are now caught up with in 1-3 s, and on all 25 recordings as he read
// them no word is shown ahead of the reader.
const FOLLOW_SKIP_COST = 8;
const FOLLOW_INS_COST = 2.5;
let follow = null;
const FOLLOW_MAX_SAMPLES = 12 * SR;  // one window of audio, at most
function followStart(script, words, optional) {
  if (typeof script !== "string" || !script.length || script.length > 20000 || !Array.isArray(words) || !words.length || words.length > 4000) throw new Error("طلبُ متابعةٍ غيرُ صالح");
  for (const w of words) {
    if (!Array.isArray(w) || w.length !== 2 || !Number.isInteger(w[0]) || !Number.isInteger(w[1])) throw new Error("طلبُ متابعةٍ غيرُ صالح");
    if (!(w[0] === -1 && w[1] === -1) && !(w[0] >= 0 && w[0] < w[1] && w[1] <= script.length)) throw new Error("طلبُ متابعةٍ غيرُ صالح");
  }
  if (!Number.isInteger(optional) || optional < 0 || optional >= words.length) optional = 0;
  const seq = [...script].map((c) => ID.get(c));
  if (seq.some((x) => !x)) throw new Error("رمزٌ لا يعرفه النموذج");
  const S = 2 * seq.length + 1;
  const owner = new Int32Array(S + 1).fill(-1);
  words.forEach(([s, e], w) => { if (s >= 0) for (let p = 2 * s; p <= 2 * e; p++) if (p < S) owner[p] = w; });
  // Word edges (the blank between two words) and the word-skip arcs into them.
  const edge = new Uint8Array(S + 1);
  const skA = new Int32Array(S + 1).fill(-1), skB = new Int32Array(S + 1).fill(-1);
  for (const [s, e] of words) {
    if (s < 0) continue;
    const from = 2 * s, to = 2 * e;
    if (to >= S) continue;
    edge[from] = 1; edge[to] = 1;
    // into the edge after the word, or into the next word's first letter
    skA[to] = from; if (from > 0) skB[to] = from - 1;
    if (to + 1 < S) { skA[to + 1] = from; if (from > 0 && seq[s - 1] !== seq[e]) skB[to + 1] = from - 1; }
  }
  const a = new Float64Array(S + 1).fill(LOG0); a[S] = 0;
  // A basmala the reciter may leave out: the script may also be entered at the word after it.
  const enter = optional > 0 && words[optional] && words[optional][0] >= 0 ? 2 * words[optional][0] : -1;
  follow = { seq, S, a, b: new Float64Array(S + 1), owner, enter, edge, skA, skB, fedTo: 0, shown: -1, frames: 0 };
}
function followPush(row) {
  const f = follow, { seq, S, a, b, enter, edge, skA, skB } = f;
  const lab = (s) => (s & 1 ? seq[s >> 1] : 0);
  let m = LOG0; for (let v = 0; v < row.length; v++) if (row[v] > m) m = row[v];
  b[S] = a[S] + Math.max(row[0], m - FOLLOW_PRE_COST);
  for (let s = 0; s < S; s++) {
    let v = a[s];
    if (s > 0 && a[s - 1] > v) v = a[s - 1];
    if (s > 1 && lab(s) !== 0 && lab(s) !== lab(s - 2) && a[s - 2] > v) v = a[s - 2];
    if ((s <= 1 || s === enter || s === enter + 1) && a[S] > v) v = a[S];
    if (skA[s] >= 0 && a[skA[s]] - FOLLOW_SKIP_COST > v) v = a[skA[s]] - FOLLOW_SKIP_COST;
    if (skB[s] >= 0 && a[skB[s]] - FOLLOW_SKIP_COST > v) v = a[skB[s]] - FOLLOW_SKIP_COST;
    b[s] = v + (edge[s] ? Math.max(row[0], m - FOLLOW_INS_COST) : row[lab(s)]);
  }
  f.a = b; f.b = a; f.frames++;
}
async function followFeed(samples, start, upto) {
  const f = follow;
  if (!(samples instanceof Float32Array) || samples.length < SR / 10 || samples.length > FOLLOW_MAX_SAMPLES) throw new Error("مقطعُ متابعةٍ غيرُ صالح");
  if (!Number.isFinite(start) || !Number.isFinite(upto) || start < 0 || upto < start) throw new Error("مقطعُ متابعةٍ غيرُ صالح");
  const h = await hear(samples);
  for (let t = 0; t < h.T; t++) {
    const time = start + t * h.step - LEAD / SR;
    if (time < f.fedTo - 1e-6 || time >= upto) continue;
    followPush(h.lp.subarray(t * h.V, (t + 1) * h.V));
    f.fedTo = time + h.step;
  }
  let best = LOG0, k = f.S;
  for (let s = 0; s <= f.S; s++) if (f.a[s] > best) { best = f.a[s]; k = s; }
  const w = k === f.S ? -1 : f.owner[k];
  if (w > f.shown) f.shown = w; // never back
  return { word: f.shown, fedTo: f.fedTo };
}

async function sha256Hex(bytes) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function fetchModel() {
  let cache = null;
  try { cache = await caches.open(CACHE); } catch (e) { /* no cache storage */ }
  // The model before the tafkheem head: 23 MB of storage no longer used.
  try { for (const old of OLD_CACHES) await caches.delete(old); } catch (e) { /* no cache storage */ }
  const hit = cache && (await cache.match(MODEL_URL));
  if (hit) {
    const bytes = new Uint8Array(await hit.arrayBuffer());
    if ((await sha256Hex(bytes)) === MODEL_SHA256) return { bytes, cached: true };
    try { await cache.delete(MODEL_URL); } catch (e) { /* ignore */ }
  }
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`تعذّر تنزيل نموذج الحركات (${res.status})`);
  const total = +res.headers.get("content-length") || 0;
  const reader = res.body.getReader();
  const parts = []; let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); loaded += value.length;
    postMessage({ type: "progress", loaded, total });
  }
  const bytes = new Uint8Array(loaded);
  let o = 0; for (const p of parts) { bytes.set(p, o); o += p.length; }
  // A file that is not the one measured is not run.
  if ((await sha256Hex(bytes)) !== MODEL_SHA256) throw new Error("ملفُّ نموذج الحركات لا يطابق بصمته — لم يُشغَّل");
  if (cache) { try { await cache.put(MODEL_URL, new Response(bytes, { headers: { "content-type": "application/octet-stream" } })); } catch (e) { /* quota */ } }
  return { bytes, cached: false };
}

onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === "load") {
      const t0 = performance.now();
      const { bytes, cached } = await fetchModel();
      session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
      postMessage({ type: "ready", ms: Math.round(performance.now() - t0), cached });
    } else if (msg.type === "check") {
      if (!session) throw new Error("نموذج الحركات لم يُحمَّل بعد");
      const t0 = performance.now();
      // The same audio checked again (another stretch of its words, or - in
      // the tests - another reference) is not heard again.
      const heard = msg.key != null && heardCache.key === msg.key ? heardCache.heard
        : await hearAll(msg.samples, msg.cuts && msg.cuts.length > 1 ? msg.cuts : [0, msg.samples.length]);
      if (msg.key != null) heardCache = { key: msg.key, heard };
      const t1 = performance.now();
      const r = heard.T ? check(heard, msg.script, msg.words, msg.ends || [], msg.judge || msg.words.map((_, i) => i), msg.optional || 0, !!msg.freeEnds, msg.allSites ? [] : null, msg.fitMax || FIT_MAX, msg.rules || null, msg.gapCtx || null) : { flags: [], judged: 0, pauses: [], fit: null };
      postMessage({ type: "result", id: msg.id, ...r, frames: heard.T, ms: { hear: Math.round(t1 - t0), check: Math.round(performance.now() - t1) } });
    } else if (msg.type === "followStart") {
      if (!session) throw new Error("نموذج الحركات لم يُحمَّل بعد");
      followStart(String(msg.script), msg.words, msg.optional || 0);
      postMessage({ type: "result", id: msg.id, ok: true });
    } else if (msg.type === "followFeed") {
      if (!session || !follow) throw new Error("لم تبدأ المتابعة");
      const t0 = performance.now();
      const r = await followFeed(msg.samples, Number(msg.start) || 0, Number(msg.upto) || 0);
      postMessage({ type: "result", id: msg.id, ...r, ms: Math.round(performance.now() - t0) });
    } else if (msg.type === "followStop") {
      follow = null;
      postMessage({ type: "result", id: msg.id, ok: true });
    } else if (msg.type === "logprobs") {
      // For the tests: the model's frames for one stretch, as the check sees them.
      if (!session) throw new Error("نموذج الحركات لم يُحمَّل بعد");
      const h = await hear(msg.samples);
      postMessage({ type: "result", id: msg.id, T: h.T, V: h.V, lp: h.lp, mel: msg.withMel ? logMel((() => { const p = new Float32Array(msg.samples.length + 2 * LEAD); p.set(msg.samples, LEAD); return p; })()).mel : null });
    }
  } catch (err) {
    postMessage({ type: "error", id: msg.id, message: String((err && err.message) || err) });
  }
};
