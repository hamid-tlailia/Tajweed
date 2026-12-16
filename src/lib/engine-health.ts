/**
 * **مقاييسُ صحّة المحرّك** (أمرُ صاحب المستودع، ١٦ ديسمبر ٢٠٢٦ ١٩:٠٥ و٢٢:٠٠):
 *   - معدّلُ «لم يُقَس»: تحليلاتٌ لم تُقَس فيها أحكامُ الأداء على حروفها.
 *   - معدّلُ الامتناع عند الحدود: أحكامٌ توقّفت على حدٍّ غيرِ محسوم (علامةُ وقفٍ
 *     ولم يُسمع سكوت) فلم يُحكم عليها. حدُّه المقيسُ على المدوّنة ٥٫٩٪ من أحكام
 *     الغنّة عند الحدود غيرِ الموقوف عليها، ثمنٌ معلنٌ للقاعدة.
 *
 * يُجمع في هذا الجهاز وحده (`localStorage`)، أعدادًا لا غير: لا صوت ولا نصّ ولا
 * معرّف. ولا يُرسَل إلى أحد. ويُقرأ بـ`engineHealth()`.
 */

import type { BoundaryHealth } from './boundary';

export interface EngineHealth {
  /** عددُ التحليلات */
  analyses: number;
  /** منها ما لم تُقَس فيه الأحكامُ على حروفها («لم يُقَس») */
  unmeasured: number;
  /** أحكامٌ توقّفت على حدّ */
  boundarySites: number;
  /** منها عند حدٍّ غيرِ محسوم: امتُنع عنها */
  boundaryUndecided: number;
  /** منها عند وقف */
  boundaryWaqf: number;
}

const KEY = 'tahqiq.engineHealth.v1';
const EMPTY: EngineHealth = { analyses: 0, unmeasured: 0, boundarySites: 0, boundaryUndecided: 0, boundaryWaqf: 0 };
/** حدٌّ أعلى لكلّ عدّاد: لا يُقبل من المخزن ما يتجاوزه */
const MAX = 1e9;
let mem: EngineHealth | null = null;

const okCount = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= MAX;

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function engineHealth(): EngineHealth {
  if (mem) return { ...mem };
  mem = { ...EMPTY };
  const st = storage();
  if (st) {
    try {
      const v = JSON.parse(st.getItem(KEY) ?? 'null');
      if (v && typeof v === 'object') {
        const next = { ...EMPTY };
        for (const k of Object.keys(EMPTY) as (keyof EngineHealth)[]) {
          if (!okCount(v[k])) throw new Error('bad');
          next[k] = v[k];
        }
        if (next.unmeasured <= next.analyses && next.boundaryUndecided + next.boundaryWaqf <= next.boundarySites) mem = next;
      }
    } catch {
      /* مخزنٌ تالف: يُبدأ من الصفر */
    }
  }
  return { ...mem };
}

/** يُضاف تحليلٌ واحد */
export function recordEngineHealth(a: { unmeasured: boolean; boundary?: BoundaryHealth }): void {
  const h = engineHealth();
  const b = a.boundary;
  const add = (x: unknown) => (okCount(x) ? x : 0);
  h.analyses = Math.min(MAX, h.analyses + 1);
  if (a.unmeasured) h.unmeasured = Math.min(MAX, h.unmeasured + 1);
  if (b) {
    const und = add(b.undecided);
    const wq = add(b.waqf);
    const sites = Math.max(add(b.sites), und + wq);
    h.boundarySites = Math.min(MAX, h.boundarySites + sites);
    h.boundaryUndecided = Math.min(MAX, h.boundaryUndecided + und);
    h.boundaryWaqf = Math.min(MAX, h.boundaryWaqf + wq);
  }
  mem = h;
  const st = storage();
  if (!st) return;
  try {
    st.setItem(KEY, JSON.stringify(h));
  } catch {
    /* لا مساحة: يبقى في الذاكرة */
  }
}

/** النسبتان كما تُعرضان: «لم يُقَس» من التحليلات، والامتناعُ من أحكام الحدود */
export function engineHealthRates(h: EngineHealth = engineHealth()): { unmeasured: number | null; boundaryUndecided: number | null } {
  return {
    unmeasured: h.analyses ? h.unmeasured / h.analyses : null,
    boundaryUndecided: h.boundarySites ? h.boundaryUndecided / h.boundarySites : null,
  };
}

/** للاختبارات */
export function resetEngineHealth(): void {
  mem = { ...EMPTY };
  const st = storage();
  try {
    st?.removeItem(KEY);
  } catch {
    /* */
  }
}
