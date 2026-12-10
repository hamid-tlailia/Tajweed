/**
 * ترويسات الأمان.
 *
 * - الترويسات الأساسية (nosniff، منع التأطير، سياسة المُحيل، صلاحيات المتصفّح…)
 *   مُفعَّلة على كل المسارات.
 * - سياسة أمان المحتوى (CSP) على طبقتين:
 *   1) طبقة مُفعَّلة لا يمكن أن تكسر التطبيق: تمنع الإضافات (object)، وتغيير
 *      عنوان الأساس (base)، وتأطير الصفحة، وإرسال النماذج لمواقع أخرى.
 *   2) السياسة الكاملة بقائمة المصادر المسموحة في وضع «التقرير فقط»، لأن
 *      التطبيق يحمّل محرّك ONNX ونماذجه من شبكات خارجية وينشئ عمّالًا وAudioWorklet،
 *      وأي مصدرٍ ناقص في السياسة المُفعَّلة يُعطّل التحليل على الهاتف.
 *      بعد التأكّد من خلوّ المتصفّح من المخالفات تُنقل إلى السياسة المُفعَّلة.
 *
 * المصادر الخارجية المعروفة (من الكود):
 *   - النماذج: huggingface.co وشبكات ملفّاته (*.huggingface.co, *.hf.co)
 *   - محرّك ONNX Runtime Web: cdn.jsdelivr.net، والاحتياطي unpkg.com
 *   - صوت القرّاء: everyayah.com، cdn.islamic.network
 *   - نصّ القرآن (من الخادم والعميل): api.alquran.cloud
 */
const REMOTE_MODELS = 'https://huggingface.co https://*.huggingface.co https://*.hf.co';
const ORT_CDNS = 'https://cdn.jsdelivr.net https://unpkg.com';
const AUDIO_HOSTS = 'https://everyayah.com https://cdn.islamic.network';

const CSP_ENFORCED = [
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

const CSP_FULL = [
  "default-src 'self'",
  // Next.js يحقن سكربتات مضمّنة للترطيب، وسكربت السمة قبل الرسم مضمَّن أيضًا.
  // blob: لوحدة AudioWorklet المولّدة في src/lib/audio.ts.
  // 'wasm-unsafe-eval' لتشغيل WebAssembly (محرّك ONNX) دون السماح بـ eval.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: ${ORT_CDNS}`,
  "worker-src 'self' blob:",
  `connect-src 'self' ${REMOTE_MODELS} ${ORT_CDNS} ${AUDIO_HOSTS} https://api.alquran.cloud`,
  `media-src 'self' blob: data: ${AUDIO_HOSTS}`,
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CSP_ENFORCED },
  { key: 'Content-Security-Policy-Report-Only', value: CSP_FULL },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // الميكروفون للتطبيق نفسه فقط؛ وما لا يحتاجه مُعطَّل.
  {
    key: 'Permissions-Policy',
    value: 'microphone=(self), camera=(), geolocation=(), payment=(), usb=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // transformers.js is an ESM browser library — transpile it for the client bundle
  transpilePackages: ['@huggingface/transformers'],
  eslint: { ignoreDuringBuilds: true },
  // لا يكشف إطار العمل في الترويسات
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
