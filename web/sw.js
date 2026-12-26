// Keeps the whole app on the device after the first visit, so it opens without a connection.
const VERSION = 'ce420111cf3d'
const FILES = ['./', 'index.html', 'style.css', 'i18n.js', 'options.js', 'process.js', 'app.js', 'vendor/pdf-lib.min.js',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png']
const CACHE = `fileplease-${VERSION}`

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))))

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('fileplease-') && k !== CACHE).map(k => caches.delete(k))))))

self.addEventListener('fetch', e => e.respondWith(
  caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request))))
