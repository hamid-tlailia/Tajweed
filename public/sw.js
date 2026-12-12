/* TAHQĪQ — service worker: installable PWA shell + offline resilience
 *
 * Strategy:
 *   /_next/static/*, /icons/*   → cache-first (immutable hashed assets)
 *   /api/*, /surahs.json, /quran.json → network-first, cache fallback
 *   navigations                  → network-first, cached shell fallback
 *   /models/*.onnx → untouched here: each worker keeps its model in Cache API
 *     after checking its SHA-256
 *   cross-origin (fonts, HF CDN models) → untouched (browser HTTP cache +
 *     transformers.js Cache API handle the Whisper model cache)
 */
const VERSION = 'tahqiq-v2.4.3';
const STATIC_CACHE = `${VERSION}-static`;
const DATA_CACHE = `${VERSION}-data`;

const CORE = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/surahs.json',
  '/quran.json',
  // محرّكا السماع والحروف: شِفرةُ كلٍّ منهما تُخزَّن هنا، ونموذجاهما (١٩ و٢٣ م.ب)
  // يخزّنهما العاملان أنفسُهما في Cache API
  '/quran-asr-worker.js',
  '/tajweed-worker.js',
  // الخطوط ومكتبةُ الدروس: يعمل التطبيق بهما دون إنترنت
  '/fonts/scheherazade.woff2',
  '/fonts/plex-arabic-400-arabic.woff2',
  '/fonts/plex-arabic-500-arabic.woff2',
  '/fonts/plex-arabic-600-arabic.woff2',
  '/fonts/plex-arabic-700-arabic.woff2',
  '/fonts/plex-arabic-400-latin.woff2',
  '/fonts/plex-arabic-600-latin.woff2',
  '/fonts/inter-latin-var.woff2',
  '/lessons.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // نسخُ هذا العامل القديمةُ وحدها؛ فذاكرةُ النموذجين (tadabbur-* وtransformers-*) يديرها عاملاهما
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('tahqiq-') && k !== STATIC_CACHE && k !== DATA_CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) {
    const cache = await caches.open(STATIC_CACHE);
    cache.put(request, res.clone());
  }
  return res;
}

async function networkFirst(request, fallbackPath) {
  try {
    const res = await fetch(request);
    if (res.ok) {
      const cache = await caches.open(DATA_CACHE);
      cache.put(request, res.clone());
    }
    return res;
  } catch (err) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (fallbackPath) {
      const shell = await caches.match(fallbackPath);
      if (shell) return shell;
    }
    return new Response(JSON.stringify({ offline: true }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // ومراجعُ الآيات الصوتية (data/phonetic) تُخزَّن عند أوّل طلب: ٢٫١ م.ب في ١١٤
  // ملفًّا، لا تُجلب كلُّها سلفًا وإنما سورةُ ما يُقرأ
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/data/phonetic/') ||
    url.pathname.startsWith('/data/rules/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname === '/quran-asr-worker.js' ||
    url.pathname === '/tajweed-worker.js'
  ) {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (url.pathname.startsWith('/api/') || url.pathname === '/surahs.json' || url.pathname === '/quran.json' || url.pathname === '/lessons.json') {
    event.respondWith(networkFirst(req));
    return;
  }
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, '/'));
    return;
  }
});
