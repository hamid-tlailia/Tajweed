// TAHQĪQ — Quran data access
// Primary: Next.js API proxy → AlQuran Cloud (live, open API)
// Fallback: bundled offline copy (public/surahs.json + public/quran.json)

import type { SurahData, SurahMeta, TargetSpec } from './types';
import { normalizeForMatch } from './match';
import { normalizeArabic } from './tajweed';

async function getJson(url: string, timeoutMs = 8000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function fetchSurahs(): Promise<SurahMeta[]> {
  try {
    const j = await getJson('/api/quran/surahs', 8000);
    if (Array.isArray(j?.surahs) && j.surahs.length >= 114) return j.surahs as SurahMeta[];
  } catch {
    /* fall through to local bundle */
  }
  const j = await getJson('/surahs.json', 8000);
  if (Array.isArray(j?.surahs) && j.surahs.length >= 114) return j.surahs as SurahMeta[];
  throw new Error('تعذّر جلب فهرس السور');
}

/** كلمات البسملة بالرسم العثماني (كما ترد في نصّ المصحف) */
export const BASMALA_WORDS = ['بِسۡمِ', 'ٱللَّهِ', 'ٱلرَّحۡمَـٰنِ', 'ٱلرَّحِیمِ'] as const;
const BASMALA_KEY = 'بسم الله الرحمن الرحيم';

/** هل تبدأ هذه الكلمات بالبسملة (بأيّ رسم)؟ */
export function startsWithBasmalaWords(words: string[]): boolean {
  if (words.length < 4) return false;
  return words.slice(0, 4).map(normalizeArabic).join(' ') === BASMALA_KEY;
}

/**
 * البسملة ليست من أول آيةٍ في السورة (إلا في الفاتحة، وليست في براءة أصلًا)،
 * ونصُّ المصحف الوارد من المصدر يُلصقها بالآية الأولى — فتُنزَع منه هنا عند
 * التحميل، فلا تُعرض ولا تُقاس ولا تدخل في المطابقة على أنها من الآية.
 */
export function stripSurahBasmala(data: SurahData): SurahData {
  if (data.id === 1 || data.id === 9) return data;
  const first = data.ayahs.find((a) => a.numberInSurah === 1);
  if (!first) return data;
  const clean = first.text.replace(/[\u200A\u2060\u200C\uFEFF]/g, '');
  const words = clean.split(/\s+/).filter(Boolean);
  if (!startsWithBasmalaWords(words)) return data;
  const rest = words.slice(4).join(' ');
  return {
    ...data,
    ayahs: data.ayahs.map((a) => (a === first ? { ...a, text: rest } : a)),
  };
}

export async function fetchSurah(id: number): Promise<SurahData> {
  try {
    const j = await getJson(`/api/quran/surah/${id}`, 8000);
    if (j?.data?.ayahs?.length) return stripSurahBasmala(j.data as SurahData);
  } catch {
    /* fall through to local bundle */
  }
  const j = await getJson('/quran.json', 30000);
  const s = (j?.surahs ?? []).find((x: any) => x.id === id);
  if (s) {
    return stripSurahBasmala({
      id: s.id,
      meta: {
        id: s.id,
        name: s.name,
        englishName: s.englishName ?? '',
        englishNameTranslation: s.englishNameTranslation ?? '',
        revelationType: s.revelationType ?? '',
        numberOfAyahs: s.ayahs.length,
      },
      ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
    });
  }
  throw new Error('تعذّر جلب نصّ السورة');
}

/** Build the forced-alignment target from a surah + scope + selected ayah */
export function buildTarget(data: SurahData, scope: 'ayah' | 'surah', ayah: number): TargetSpec {
  const ayahs = scope === 'ayah' ? data.ayahs.filter((a) => a.numberInSurah === ayah) : data.ayahs;
  const words: TargetSpec['words'] = [];
  for (const a of ayahs) {
    // نص المصحف يتضمّن U+200A (مسافة شعرية) و U+2060 (موصِل كلمة) يقسِّمان بعض الكلمات
    // فتتفتت في التحليل والعرض — تُزال لتبقى الكلمة القرآنية واحدة.
    const clean = a.text.replace(/[\u200A\u2060\u200C\uFEFF]/g, '');
    for (const w of clean.split(/\s+/).filter((w) => /[\u0621-\u064A]/.test(w))) {
      words.push({ word: w, ayah: a.numberInSurah });
    }
  }
  return {
    key: `${data.id}:${scope}:${scope === 'ayah' ? ayah : 'all'}`,
    label: scope === 'ayah' ? `${data.meta.name} — الآية ${ayah}` : `${data.meta.name} — السورة كاملة`,
    words,
  };
}

/**
 * تسميعُ **كلمةٍ واحدة** من الآية (من شاشة «تصحيح الأخطاء»): هدفٌ فيه تلك
 * الكلمةُ وحدها، ومفتاحُه مفتاحُ الآية وبعده رقمُ الكلمة فيها (`…:w3`). فيبقى
 * أوّلُ المفتاح كما هو (السورة، والنطاق «ayah»، والآية)، ويُعرف به أنه كلمةٌ.
 *
 * وقد لا تُقرأ الكلمةُ وحدها: «مِّن» في ﴿هُدࣰى مِّن رَّبِّهِمۡ﴾ أوّلُها ميمٌ مشدّدةٌ
 * من إدغام التنوين قبلها، فلا تُنطق غنّتُها إلا موصولةً بما قبلها. فيكون الهدفُ
 * كلماتٍ متتاليةً (`…:w3-4`)، لا تزيد على ثلاث.
 */
export function wordTarget(target: TargetSpec, k: number, to: number = k): TargetSpec | null {
  if (target.key.split(':')[1] !== 'ayah') return null;
  if (!Number.isInteger(k) || !Number.isInteger(to) || k < 0 || to < k || to - k > DRILL_MAX - 1) return null;
  const ws = target.words.slice(k, to + 1);
  if (ws.length !== to - k + 1) return null;
  const key = to === k ? `${target.key}:w${k}` : `${target.key}:w${k}-${to}`;
  const label = ws.length === 1 ? `${target.label} — كلمة ${ws[0].word}` : `${target.label} — «${ws.map((w) => w.word).join(' ')}»`;
  return { key, label, words: ws };
}

/** أكثرُ ما يُعاد من الكلمات معًا */
export const DRILL_MAX = 3;

/** موضعُ الكلمات المعادة في آيتها (من الأولى إلى الأخيرة)، وإلّا null */
export function drillSpanOf(key: string): { from: number; to: number } | null {
  const m = /^\d+:ayah:\d+:w(\d+)(?:-(\d+))?$/.exec(key);
  if (!m) return null;
  const from = Number(m[1]);
  const to = m[2] != null ? Number(m[2]) : from;
  if (!(to >= from) || to - from > DRILL_MAX - 1) return null;
  return { from, to };
}

/** رقمُ الكلمة (أو أولى الكلمات) في آيتها إن كان الهدفُ إعادةَ كلمة، وإلّا null */
export function drillWordOf(key: string): number | null {
  return drillSpanOf(key)?.from ?? null;
}

const MARK_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08F0-\u08F3]/;
const WAQF_RE = /[\u06D6-\u06DC\u06DE\u06E9]/;

/** حروفُ الكلمة بعلاماتها: [{ ch, marks }] */
function lettersOf(word: string): { ch: string; marks: string }[] {
  const out: { ch: string; marks: string }[] = [];
  for (const c of word.replace(/[\u200A\u2060\u200C\uFEFF]/g, '')) {
    if (MARK_RE.test(c) && out.length) out[out.length - 1].marks += c;
    else if (!MARK_RE.test(c)) out.push({ ch: c, marks: '' });
  }
  return out;
}

/**
 * أوّلُ الكلمة مشدَّدٌ بإدغامٍ فيه ممّا قبله («مِّن»، «مَّرَضࣱ»، «رَّبِّهِمۡ»):
 * في الرسم العثمانيّ لا تقع الشدّةُ على أوّل حرفٍ من الكلمة إلا من إدغامٍ
 * فيه (همزةُ الوصل «ٱ» حرفٌ أوّلُ بلا شدّة، فلا تدخل فيه اللامُ الشمسيّة).
 */
export function joinsPrev(word: string): boolean {
  const ls = lettersOf(word);
  return !!ls[0] && ls[0].marks.includes('\u0651');
}

/**
 * آخرُ الكلمة نونٌ ساكنةٌ أو تنوينٌ أو ميمٌ ساكنةٌ يُخفى أو يُدغم أو يُقلب
 * فيما بعده: والرسمُ العثمانيّ يكتب ذلك بلا سكون (نونٌ أو ميمٌ عارية)، أو
 * بتنوينٍ متتابع (U+08F0–08F2)، أو بميمٍ صغيرة (U+06E2). وأمّا الإظهارُ
 * فيُكتب بالسكون «ۡ» وبالتنوين المركَّب، فلا يتّصل بما بعده.
 */
export function joinsNext(word: string): boolean {
  const ls = lettersOf(word).map((l) => ({ ...l, marks: l.marks.replace(WAQF_RE, '').replace('\u06DF', '') }));
  while (ls.length > 1 && /^[اى]$/.test(ls[ls.length - 1].ch) && !/[\u064E-\u0650\u0651]/.test(ls[ls.length - 1].marks)) {
    // ألفُ تنوين النصب أو ألفٌ لا تُقرأ: الحكمُ على ما قبلها
    if (/[\u064B-\u064D\u08F0-\u08F2]/.test(ls[ls.length - 2].marks)) ls.pop();
    else break;
  }
  const last = ls[ls.length - 1];
  if (!last) return false;
  if (/[\u08F0-\u08F2\u06E2]/.test(last.marks)) return true;
  return (last.ch === 'ن' || last.ch === 'م') && last.marks === '';
}

/**
 * ما يُعاد مع الكلمة k لتُنطق كما تُنطق في الآية: ما قبلها إن أُدغم فيها،
 * وما بعدها إن كان الخطأُ في غنّةٍ أو إخفاءٍ أو إدغامٍ أو إقلابٍ يتّصل بما بعدها.
 */
export function drillSpanFor(words: string[], k: number, ghunnaFamily: boolean): { from: number; to: number } {
  let from = k;
  let to = k;
  if (k > 0 && joinsPrev(words[k])) from = k - 1;
  if (ghunnaFamily && k + 1 < words.length && joinsNext(words[k])) to = k + 1;
  if (to - from > DRILL_MAX - 1) to = from + DRILL_MAX - 1;
  return { from, to };
}

/**
 * نصّ الآية للمطابقة النصّية: بالتوحيد الإملائيّ (الألف الخنجرية → ألف …) لا
 * بـ`normalizeArabic` وحده — فذاك يُسقط الألف الخنجرية فتصير «العالمين» «العلمين»
 * ولا تُطابق ما يُخرجه السماع الآلي.
 */
export function targetTextOf(target: TargetSpec): string {
  return target.words.map((w) => normalizeForMatch(w.word)).join(' ');
}
