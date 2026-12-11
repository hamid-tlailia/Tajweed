/**
 * آخرُ موضعٍ قرأ فيه القارئ (السورة والآية والنطاق) — يُحفظ في المتصفّح ويُستعاد
 * عند الفتح. وما يُقرأ من التخزين مدخلٌ لا يُوثق به: يُتحقَّق منه هنا.
 */
export interface SavedPosition {
  surahId: number;
  ayah: number;
  scope: 'ayah' | 'surah';
}
export function parsePosition(raw: unknown): SavedPosition | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const surahId = o.surahId, ayah = o.ayah;
  if (typeof surahId !== 'number' || !Number.isInteger(surahId) || surahId < 1 || surahId > 114) return null;
  // أطولُ سورة ٢٨٦ آية — والحدُّ الدقيق يُطبَّق حين تُجلب السورة
  if (typeof ayah !== 'number' || !Number.isInteger(ayah) || ayah < 1 || ayah > 286) return null;
  return { surahId, ayah, scope: o.scope === 'surah' ? 'surah' : 'ayah' };
}
