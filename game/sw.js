// Lets the website open without internet once it has been played, and fully when it is on the home screen.
// Change V with every release: it gives the new files a cache of their own. The Website workflow does that by itself.
const V = '1.0.1', NAME = 'himrekha-' + V;
const HOME = 'index.html';
const MAPS = ['', 'everest/', 'matterhorn/', 'fuji/'].flatMap(d => ['terrain.json', 'course.json', 'height.png', 'light.jpg', 'mask.jpg', 'thumb.jpg'].map(f => 'data/' + d + f));
const JS = ['audio', 'body', 'detail', 'game', 'head', 'main', 'net', 'pets', 'photo', 'places', 'post', 'profile', 'rides', 'terrain', 'world'].map(f => `js/${f}.js`);
const LIB = ['fonts.css', 'face-api.js', 'three/three.module.min.js', ...['geometries/RoundedBoxGeometry', 'postprocessing/Pass', 'postprocessing/UnrealBloomPass', 'shaders/CopyShader', 'shaders/LuminosityHighPassShader', 'utils/BufferGeometryUtils'].map(f => `three/jsm/${f}.js`), 'fonts/marcellus-latin-400-normal.woff2', ...[400, 500, 600, 700].flatMap(w => [`fonts/hind-siliguri-latin-${w}-normal.woff2`, `fonts/hind-siliguri-bengali-${w}-normal.woff2`]), ...[500, 600, 700].map(w => `fonts/barlow-condensed-latin-${w}-normal.woff2`)].map(f => 'lib/' + f);
const ALL = [HOME, 'manifest.webmanifest', 'icon.png', ...JS, ...LIB, 'data/face.json', 'data/facenet.json', 'data/surf.jpg', ...MAPS, 'music/loops.json', ...['lobby', 'sun', 'day', 'night'].map(f => `music/${f}.mp3`)];

// Some hosts answer index.html with a redirect, and a browser refuses to open a page from a redirected copy, so keep a plain one.
const plain = async r => r.redirected ? new Response(await r.blob(), { status: r.status, headers: { 'Content-Type': r.headers.get('Content-Type') || 'text/html' } }) : r;
const keep = async (c, f) => { const r = await fetch(f, { cache: 'reload' }); if (r.status !== 200) throw Error(f); await c.put(f, await plain(r)); };

self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => Promise.all([HOME, ...JS].map(f => keep(c, f))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(n => n.startsWith('himrekha-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin) return;
  const page = q.mode === 'navigate'; if (page && !/\/(index\.html)?$/.test(u.pathname)) return;
  e.respondWith(caches.open(NAME).then(async c => { const key = page ? HOME : q, had = await c.match(key, { ignoreSearch: true }); if (had) return had; const r = await fetch(q); if (r.status === 200) c.put(key, await plain(r.clone())).catch(() => { }); return r; }));
});
// asked for by a game that is on the home screen: fetch the rest quietly, one file at a time
self.addEventListener('message', e => { if (e.data === 'all') e.waitUntil(caches.open(NAME).then(async c => { for (const f of ALL) if (!await c.match(f)) await keep(c, f).catch(() => { }); })); });
