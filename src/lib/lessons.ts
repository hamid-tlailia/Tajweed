// TAHQĪQ — مكتبة دروس التجويد: جلبُ البيانات وأنواعُها
//
// المكتبةُ مبنيّةٌ من المصحف نفسه بمحرّك الأحكام (scripts/build-lessons.mjs):
// لكل حكمٍ شرحُه الموثَّق من المحرّك، وشواهدُه كلماتٍ بالرسم العثماني مع
// موضعها — فيُسمع المثالُ بصوت القارئ المعتمد من المسار الذي يستعمله التطبيق.

export interface LessonExample {
  word: string;
  surah: number;
  ayah: number;
  surahName: string;
}

export interface Lesson {
  label: string;
  note: string;
  examples: LessonExample[];
}

export interface LessonChapter {
  id: string;
  title: string;
  hint: string;
  letter: string;
  lessons: Lesson[];
}

export interface LessonLibrary {
  built: string;
  source: string;
  scanned: number;
  chapters: LessonChapter[];
}

let cache: Promise<LessonLibrary | null> | null = null;

/** مكتبةُ الدروس (تُجلب مرّةً وتُخزَّن؛ وتعمل بلا إنترنت مع عامل الخدمة) */
export function loadLessons(): Promise<LessonLibrary | null> {
  if (!cache) {
    cache = fetch('/lessons.json')
      .then((r) => (r.ok ? (r.json() as Promise<LessonLibrary>) : null))
      .catch(() => null);
    cache.then((v) => {
      if (!v) cache = null;
    });
  }
  return cache;
}

/** عددُ دروس المكتبة كلِّها */
export function lessonCount(lib: LessonLibrary | null): number {
  return lib ? lib.chapters.reduce((n, c) => n + c.lessons.length, 0) : 0;
}
