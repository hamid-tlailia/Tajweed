/**
 * يُشغَّل من test-reader-ref.ts في عمليّةٍ جديدة: يزرع تخزينَ الجلسة قبل تحميل
 * الوحدة، ليُختبر ما يُقرأ عند فتح التطبيق من جديد. لا يُشغَّل وحده.
 */
const mem = new Map<string, string>(JSON.parse(process.argv[2] ?? '[]'));
(globalThis as any).sessionStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};
import('../src/lib/ghunna-selfref').then((m) => {
const out = {
  refs: m.sessionRefs('probe'),
  id: m.readerIdentity(),
  ref: m.referenceFor('probe', [300, 310, 320]),
  keys: [...mem.keys()],
  /** بعد إعادة التحميل: العودةُ إلى القارئ الآخر (r1 أو r2) ومرجعُه */
  after: process.argv[3] === 'swap'
    ? (m.selectReader(m.readerIdentity().current === 'r2' ? 'r1' : 'r2'), m.sessionRefs('probe'))
    : [],
};
console.log(JSON.stringify(out));
});
