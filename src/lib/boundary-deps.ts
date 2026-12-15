/**
 * طبقةُ تبعيّة الأحكام للحدّ — الطبقة ٣ من مواصفة «محرّك السياق اللغوي والصوتي
 * للوقف والوصل» (٧٫١). وضعُ ظلّ: تقرأ مُخرَج الطبقة النصّية وحده (٧٫٤)، ولا
 * تقرأ صوتًا ولا حكمًا، ولا يستوردها المحرّك.
 *
 * تَسِم كلَّ حكمٍ تجويديّ عند كلّ حدّ بواحدٍ من أربعة:
 *   independent  لا يتأثّر بالحدّ
 *   waslOnly     يوجد وصلًا فقط
 *   waqfOnly     يوجد وقفًا فقط
 *   changes      يوجد في الحالين ويتغيّر حكمُه بينهما
 */

import { onsetOf, type BoundaryText, type SpecialistId } from './boundary-text';

export type Dependency = 'independent' | 'waslOnly' | 'waqfOnly' | 'changes';

export const DEPENDENCY_LABEL: Record<Dependency, string> = {
  independent: 'لا يتأثّر بالحدّ',
  waslOnly: 'يوجد وصلًا فقط',
  waqfOnly: 'يوجد وقفًا فقط',
  changes: 'يتغيّر بين الحالين',
};

/** أصنافُ الأحكام. ما يتعلّق بالحدّ أوّلًا، ثمّ أحكامُ داخل الكلمة */
export type RuleClass =
  // آخرُ الكلمة
  | 'endVowel'
  | 'endTanween'
  | 'taaMarbuta'
  | 'silaSughra'
  | 'silaKubra'
  | 'maddFinalDrop'
  | 'waqfAlif'
  | 'munfasil'
  | 'aridMadd'
  | 'leenWaqf'
  | 'qalqalaFinal'
  | 'raaFinal'
  | 'mushaddadFinal'
  | 'hamzFinalAfterMadd'
  | 'rawm'
  | 'sakt'
  // العبور إلى الكلمة التالية
  | 'nunIzhar'
  | 'nunIdghamGhunna'
  | 'nunIdghamNoGhunna'
  | 'nunIqlab'
  | 'nunIkhfa'
  | 'meemIkhfa'
  | 'meemIdgham'
  | 'meemIzhar'
  | 'mithlain'
  | 'kasrBeforeWasla'
  // أوّلُ الكلمة التالية
  | 'hamzatWaslStart'
  | 'lamJalala'
  // داخلُ الكلمة: لا يتأثّر بالحدّ
  | 'interiorLetter'
  | 'interiorVowel'
  | 'interiorMadd'
  | 'interiorGhunna'
  | 'interiorIzhar'
  | 'interiorQalqala'
  | 'interiorRaa'
  | 'interiorLeen';

export interface RuleInfo {
  label: string;
  dep: Dependency;
  where: 'wordEnd' | 'crossing' | 'nextStart' | 'interior';
  /** مسألةُ المختصّ التي يتوقّف عليها الحكم (إن كانت) */
  pending?: SpecialistId;
  /** لماذا هذه التبعيّة (المواصفة، القسم ٤ أو ٥) */
  why: string;
}

export const RULES: Record<RuleClass, RuleInfo> = {
  endVowel: { label: 'حركة الآخر', dep: 'changes', where: 'wordEnd', why: 'G1، W1: تُنطق وصلًا وتُسكَّن وقفًا' },
  endTanween: { label: 'التنوين', dep: 'changes', where: 'wordEnd', why: 'W1، W2، T1: نونٌ وصلًا، وألفٌ أو حذفٌ وقفًا' },
  taaMarbuta: { label: 'التاء المربوطة', dep: 'changes', where: 'wordEnd', why: 'W3: تاءٌ وصلًا وهاءٌ ساكنة وقفًا' },
  silaSughra: { label: 'صلة هاء الكناية الصغرى', dep: 'waslOnly', where: 'wordEnd', why: 'W5: تسقط الصلة وقفًا' },
  silaKubra: { label: 'صلة هاء الكناية الكبرى', dep: 'waslOnly', where: 'wordEnd', pending: 'Q15', why: 'W5، T3: لا توجد إلا وصلًا' },
  maddFinalDrop: { label: 'حرف المدّ قبل الساكن', dep: 'changes', where: 'wordEnd', why: 'W4: يسقط لفظًا وصلًا قبل الساكن، ويُمدّ طبيعيًّا وقفًا' },
  waqfAlif: { label: 'الألف الموقوف عليها (۠)', dep: 'changes', where: 'wordEnd', pending: 'Q2', why: 'W7: تُنطق وقفًا وتسقط وصلًا' },
  munfasil: { label: 'المدّ المنفصل', dep: 'waslOnly', where: 'wordEnd', pending: 'Q15', why: 'T3: لا يوجد إلا وصلًا' },
  aridMadd: { label: 'المدّ العارض للسكون', dep: 'waqfOnly', where: 'wordEnd', pending: 'Q5', why: 'T4: لا يوجد إلا وقفًا' },
  leenWaqf: { label: 'مدّ اللين عند الوقف', dep: 'waqfOnly', where: 'wordEnd', pending: 'Q5', why: 'T4: لا يوجد إلا وقفًا' },
  qalqalaFinal: { label: 'قلقلة الحرف الأخير', dep: 'changes', where: 'wordEnd', why: 'W10: كبرى وقفًا، وفي الوصل صغرى أو لا قلقلة' },
  raaFinal: { label: 'الراء الأخيرة', dep: 'changes', where: 'wordEnd', why: 'T6: يتغيّر سببُ التفخيم والترقيق بالوقف' },
  mushaddadFinal: { label: 'المشدّد الأخير', dep: 'changes', where: 'wordEnd', pending: 'Q16', why: 'W11: يُحرَّك وصلًا ويُحبس وقفًا' },
  hamzFinalAfterMadd: { label: 'الهمز المتطرّف بعد مدّ', dep: 'changes', where: 'wordEnd', pending: 'Q4', why: 'W11: متّصلٌ في الحالين، وطولُه عند الوقف مسألة' },
  rawm: { label: 'الروم والإشمام', dep: 'waqfOnly', where: 'wordEnd', pending: 'Q6', why: 'W8: يجوز وقفًا فقط' },
  sakt: { label: 'السكت', dep: 'changes', where: 'wordEnd', pending: 'Q3', why: 'W9: حالٌ ثالثة للحدّ' },
  nunIzhar: { label: 'إظهار النون والتنوين', dep: 'waslOnly', where: 'crossing', why: 'T1: حكمُ العبور يوجد وصلًا فقط' },
  nunIdghamGhunna: { label: 'إدغام بغنّة', dep: 'waslOnly', where: 'crossing', why: 'T1' },
  nunIdghamNoGhunna: { label: 'إدغام بلا غنّة', dep: 'waslOnly', where: 'crossing', why: 'T1' },
  nunIqlab: { label: 'الإقلاب', dep: 'waslOnly', where: 'crossing', why: 'T1' },
  nunIkhfa: { label: 'الإخفاء', dep: 'waslOnly', where: 'crossing', why: 'T1' },
  meemIkhfa: { label: 'الإخفاء الشفويّ', dep: 'waslOnly', where: 'crossing', why: 'T1 على قياسه في الميم الساكنة' },
  meemIdgham: { label: 'إدغام المثلين الصغير (الميم)', dep: 'waslOnly', where: 'crossing', why: 'T1 على قياسه في الميم الساكنة' },
  meemIzhar: { label: 'الإظهار الشفويّ', dep: 'waslOnly', where: 'crossing', why: 'T1 على قياسه في الميم الساكنة' },
  mithlain: { label: 'إدغام المثلين والمتجانسين عبر الكلمتين', dep: 'waslOnly', where: 'crossing', why: 'T2: الإدغام عبر الحدّ يوجد وصلًا فقط' },
  kasrBeforeWasla: { label: 'كسر النون أو التنوين لالتقاء الساكنين', dep: 'waslOnly', where: 'crossing', why: 'G1-ب: حركةٌ عارضة لالتقاء الساكنين' },
  hamzatWaslStart: { label: 'همزة الوصل في أوّل التالية', dep: 'waqfOnly', where: 'nextStart', pending: 'Q9', why: 'G6: تُنطق ابتداءً بعد الوقف وتسقط وصلًا' },
  lamJalala: { label: 'لام لفظ الجلالة', dep: 'changes', where: 'nextStart', why: 'T5: تتبع ما قبلها وصلًا، وحركةَ همزة الوصل ابتداءً' },
  interiorLetter: { label: 'مخارج الحروف داخل الكلمة', dep: 'independent', where: 'interior', why: 'لا صلة له بالحدّ' },
  interiorVowel: { label: 'الحركات داخل الكلمة', dep: 'independent', where: 'interior', why: 'لا صلة له بالحدّ' },
  interiorMadd: { label: 'المدود داخل الكلمة', dep: 'independent', where: 'interior', why: 'لا صلة له بالحدّ' },
  interiorGhunna: { label: 'الغنن داخل الكلمة', dep: 'independent', where: 'interior', why: 'لا صلة له بالحدّ' },
  interiorIzhar: { label: 'الإظهار داخل الكلمة', dep: 'independent', where: 'interior', why: 'لا صلة له بالحدّ' },
  interiorQalqala: { label: 'القلقلة الصغرى داخل الكلمة', dep: 'independent', where: 'interior', why: 'لا صلة له بالحدّ' },
  interiorRaa: { label: 'تفخيم الراء وترقيقها داخل الكلمة', dep: 'independent', where: 'interior', why: 'لا صلة له بالحدّ' },
  interiorLeen: { label: 'اللين داخل الكلمة', dep: 'independent', where: 'interior', why: 'لا صلة له بالحدّ' },
};

export const BOUNDARY_RULES = (Object.keys(RULES) as RuleClass[]).filter((r) => RULES[r].dep !== 'independent');
export const INTERIOR_RULES = (Object.keys(RULES) as RuleClass[]).filter((r) => RULES[r].dep === 'independent');

const NASAL_RULE: Record<string, RuleClass> = {
  izhar: 'nunIzhar',
  idghamGhunna: 'nunIdghamGhunna',
  idghamNoGhunna: 'nunIdghamNoGhunna',
  iqlab: 'nunIqlab',
  ikhfa: 'nunIkhfa',
  ikhfaShafawi: 'meemIkhfa',
  idghamShafawi: 'meemIdgham',
  izharShafawi: 'meemIzhar',
  kasrBeforeWasla: 'kasrBeforeWasla',
};

/** الأحكامُ التي يتعلّق وجودُها أو صورتُها بهذا الحدّ، كما يُعرف من النصّ وحده */
export function rulesAt(b: BoundaryText): RuleClass[] {
  const e = b.ending_;
  const out: RuleClass[] = [];
  if (b.ending === 'unclassified') return out;
  if (b.specialist.some((t) => t.q === 'Q3')) out.push('sakt');
  if (e.tanween) out.push('endTanween');
  if (b.classes.includes('taaMarbuta')) out.push('taaMarbuta');
  if (e.vowel && !e.tanween && b.ending !== 'kinaya' && b.ending !== 'taaMarbuta' && !b.classes.includes('waqfAlif')) out.push('endVowel');
  if (b.ending === 'kinaya') {
    if (e.sila === 'sughra') out.push('silaSughra');
    else if (e.sila === 'kubra') out.push('silaKubra');
    else if (e.vowel) out.push('endVowel');
  }
  if (e.maddDrops) out.push('maddFinalDrop');
  if (b.classes.includes('waqfAlif')) out.push('waqfAlif');
  if (e.munfasil && e.sila !== 'kubra') out.push('munfasil');
  if (e.aridBefore === 'madd') out.push('aridMadd');
  if (e.aridBefore === 'leen' || e.traits.includes('leenFinal')) out.push('leenWaqf');
  if (b.classes.includes('qalqala')) out.push('qalqalaFinal');
  if (e.raaFinal) out.push('raaFinal');
  if (b.classes.includes('mushaddad')) out.push('mushaddadFinal');
  if (e.traits.includes('muttasilFinal')) out.push('hamzFinalAfterMadd');
  if (b.specialist.some((t) => t.q === 'Q6')) out.push('rawm');
  if (b.next) {
    if (e.nasal) out.push(NASAL_RULE[e.nasal]);
    if (e.assimilates) out.push('mithlain');
    const on = onsetOf(b.next.word);
    if (on.wasla) out.push('hamzatWaslStart');
    if (on.jalala) out.push('lamJalala');
  }
  return out;
}

/**
 * مواضعُ الحكم في الكلمة، كما يراها المحرّك: آخرُ الكلمة، أوّلُها، أو داخلُها.
 * `category` نوعُ الحكم في المحرّك (علامة العامل، أو موضع المسار الحرفيّ، أو الراء).
 */
export type ItemCategory =
  | 'letter' | 'letterFar' | 'del' | 'shadda' | 'vowelIns' | 'vowel' | 'drop' | 'madd' | 'lengthen' | 'tafkheem' | 'leen' | 'qalqala'
  | 'site:ikhfa' | 'site:ikhfa-shafawi' | 'site:idgham-ghunna' | 'site:shadda-ghunna' | 'site:izhar' | 'site:madd' | 'site:madd-leen' | 'site:qalqala'
  | 'emphasis';

export type Zone = 'end' | 'start' | 'interior';

export interface ItemDependency {
  rule: RuleClass;
  dep: Dependency;
  pending?: SpecialistId;
}

/**
 * مسألةُ المختصّ التي تُعلّق هذا الحكمَ على هذا الحدّ: مسألةُ الصنف كلّه إن كانت
 * (كالعارض للسكون)، وإلّا مسألةُ الموضع بعينه إن وُسم بها (كالراء ذات الوجهين
 * أو مواضع هاء الكناية الخاصّة)، ومسائلُ حال الحدّ نفسه (السكت، وبين السورتين)
 * تُعلّق كلَّ حكمٍ عليه.
 */
const SITE_Q: Partial<Record<RuleClass, SpecialistId[]>> = {
  silaSughra: ['Q1'],
  silaKubra: ['Q1'],
  raaFinal: ['Q11'],
  endVowel: ['Q14'],
  taaMarbuta: ['Q14'],
};
const pick = (rule: RuleClass, b: BoundaryText | null = null): ItemDependency => {
  const tags = b?.specialist.map((t) => t.q) ?? [];
  const state = (['Q3', 'Q12'] as SpecialistId[]).find((q) => tags.includes(q));
  const site = (SITE_Q[rule] ?? []).find((q) => tags.includes(q));
  return { rule, dep: RULES[rule].dep, pending: state ?? RULES[rule].pending ?? site };
};

/**
 * تبعيّةُ حكمٍ واحدٍ يعرضه المحرّك للحدّ. `before` الحدُّ الذي تنتهي به كلمةُ
 * الحكم (لمنطقة الآخر)، و`after` الحدُّ الذي تبدأ بعده (لمنطقة الأوّل).
 * لا يقرأ الحكمَ نفسه ولا نتيجته: النوعُ والموضعُ وحدهما.
 */
export function itemDependency(category: ItemCategory, zone: Zone, before: BoundaryText | null, after: BoundaryText | null): ItemDependency {
  if (zone === 'start' && after) {
    const r = rulesAt(after);
    if (r.includes('lamJalala') && (category === 'tafkheem' || category === 'emphasis' || category === 'letter' || category === 'vowel')) return pick('lamJalala', after);
    if (r.includes('hamzatWaslStart') && (category === 'letter' || category === 'vowelIns' || category === 'vowel' || category === 'del')) return pick('hamzatWaslStart', after);
    const cross = r.find((x) => RULES[x].where === 'crossing');
    if (cross && (category === 'shadda' || category.startsWith('site:') || category === 'del' || category === 'letter')) return pick(cross, after);
    return interiorOf(category);
  }
  if (zone === 'end' && before) {
    const r = rulesAt(before);
    const first = (...xs: RuleClass[]) => xs.find((x) => r.includes(x));
    let rule: RuleClass | undefined;
    switch (category) {
      case 'vowel':
      case 'vowelIns':
      case 'drop':
        rule = first('sakt', 'silaSughra', 'silaKubra', 'endTanween', 'taaMarbuta', 'endVowel', 'waqfAlif', 'maddFinalDrop', 'mushaddadFinal', 'qalqalaFinal');
        break;
      case 'madd':
      case 'lengthen':
      case 'site:madd':
        rule = first('sakt', 'silaKubra', 'silaSughra', 'hamzFinalAfterMadd', 'munfasil', 'maddFinalDrop', 'waqfAlif', 'aridMadd', 'endTanween');
        break;
      case 'leen':
      case 'site:madd-leen':
        rule = first('leenWaqf', 'aridMadd');
        break;
      case 'qalqala':
      case 'site:qalqala':
        rule = first('qalqalaFinal');
        break;
      case 'tafkheem':
      case 'emphasis':
        rule = first('raaFinal');
        break;
      case 'shadda':
      case 'site:shadda-ghunna':
        rule = first('mushaddadFinal', 'mithlain', 'meemIdgham', 'nunIdghamGhunna', 'nunIdghamNoGhunna');
        break;
      case 'site:ikhfa':
        rule = first('nunIkhfa', 'nunIqlab');
        break;
      case 'site:ikhfa-shafawi':
        rule = first('meemIkhfa', 'nunIqlab');
        break;
      case 'site:idgham-ghunna':
        rule = first('nunIdghamGhunna', 'meemIdgham');
        break;
      case 'site:izhar':
        rule = first('nunIzhar', 'meemIzhar');
        break;
      case 'letter':
      case 'letterFar':
      case 'del':
        rule = first('sakt', 'taaMarbuta', 'endTanween', 'mithlain', 'nunIdghamNoGhunna', 'nunIdghamGhunna', 'nunIqlab', 'kasrBeforeWasla', 'waqfAlif', 'maddFinalDrop', 'silaSughra', 'silaKubra');
        break;
    }
    if (rule) return pick(rule, before);
    return interiorOf(category);
  }
  return interiorOf(category);
}

function interiorOf(category: ItemCategory): ItemDependency {
  switch (category) {
    case 'vowel':
    case 'vowelIns':
    case 'drop':
      return pick('interiorVowel');
    case 'madd':
    case 'lengthen':
    case 'site:madd':
      return pick('interiorMadd');
    case 'leen':
    case 'site:madd-leen':
      return pick('interiorLeen');
    case 'qalqala':
    case 'site:qalqala':
      return pick('interiorQalqala');
    case 'tafkheem':
    case 'emphasis':
      return pick('interiorRaa');
    case 'site:ikhfa':
    case 'site:ikhfa-shafawi':
    case 'site:idgham-ghunna':
    case 'site:shadda-ghunna':
      return pick('interiorGhunna');
    case 'site:izhar':
      return pick('interiorIzhar');
    default:
      return pick('interiorLetter');
  }
}

// ─────────────────────────── مصفوفة القبول (المُخرَج الثاني) ───────────────────────────

export type BoundaryState = 'waqf' | 'wasl' | 'undecided';
export const STATES: BoundaryState[] = ['waqf', 'wasl', 'undecided'];
export const SPEEDS = ['hadr', 'tadweer', 'tahqeeq'] as const;
export const DEVICES = ['microphone', 'phone'] as const;

/**
 * هل الخانةُ (حكم × حال الحدّ) ممكنةٌ نصًّا؟ حكمٌ يوجد وصلًا فقط لا خانةَ له
 * في الوقف، والعكس. الحكمُ المستقلّ ممكنٌ في الحالات الثلاث.
 */
export function cellPossible(rule: RuleClass, state: BoundaryState): boolean {
  const d = RULES[rule].dep;
  if (d === 'waslOnly') return state !== 'waqf';
  if (d === 'waqfOnly') return state !== 'wasl';
  return true;
}

export interface MatrixCount {
  rules: number;
  rawCells: number;
  impossible: number;
  cells: number;
  /** قاعدة الثلاثة: ن = ٣ ÷ ١٪ = ٣٠٠ فرصةً مستقلّةً صفريّةَ الخطأ لكلّ خانة */
  perCell: number;
  opportunities: number;
}

export function acceptanceMatrix(rules: RuleClass[], states: BoundaryState[] = STATES, perCell = 300): MatrixCount {
  const raw = rules.length * states.length * SPEEDS.length * DEVICES.length;
  let possible = 0;
  for (const r of rules) for (const s of states) if (cellPossible(r, s)) possible++;
  const cells = possible * SPEEDS.length * DEVICES.length;
  return { rules: rules.length, rawCells: raw, impossible: raw - cells, cells, perCell, opportunities: cells * perCell };
}
