# CLAUDE.md

## الضمانات المُعلَنة

كلُّ ملفٍّ تحت ضمانٍ مُعلَن لا يُعدَّل إلّا بوقوفٍ وسؤال، ولو كان التعديلُ صحيحًا.

- قبل أيّ تعديلٍ لملفٍّ تحت ضمان: قِف، واسأل صاحب المستودع، وانتظر جوابه. لا تُعدِّل ثمّ تُخبر.
- لا تُسكِت فحصًا يحرس ضمانًا ليمرّ، ولا تُغيّر بصماته أو إيداعه المثبَّت أو رقعه دون إذن.
- إذا فشل فحصٌ يحرس ضمانًا، فأبلِغ بالفشل صراحةً في تقريرك، ولو لم تكن أنت سببه.

### ملفّات «تدبّر» المنقولة

- `public/data/phonetic/` (١١٤ ملفًّا)، و`public/tajweed-worker.js`، و`public/quran-asr-worker.js`.
- وما يحرسها: `scripts/tadabbur-pin.json`، و`scripts/tadabbur-divergence/`، و`scripts/sync-tadabbur.mjs`،
  و`docs/TADABBUR-DIVERGENCE.md`، و`.github/workflows/sync-tadabbur.yml`.
- الفحص: `npm run sync:tadabbur -- /path/to/contemplating` (وفي CI على كلّ طلب دمج).
- التفاصيل والسجلّ: `docs/TADABBUR-DIVERGENCE.md`.
