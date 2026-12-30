/* Keeps the app working without internet. Change V whenever the page files change.
   Files in audio/ and data/ stay cached, so give a changed recording a new name. */
const V = 'sham-6', KEEP = 'sham-media';
const SHELL = ['./', 'fonts.css', 'style.css?v=6', 'cities.js?v=6', 'content.js?v=6', 'voices.js?v=6', 'app.js?v=6', 'lib/adhan.umd.min.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== V && k !== KEEP) await caches.delete(k); await self.clients.claim(); })()));

/* the page asks for the recordings it will need, so the adhan does not depend on the connection */
self.addEventListener('message', e => { if (!Array.isArray(e.data?.keep)) return; e.waitUntil((async () => { const c = await caches.open(KEEP);
  for (const u of e.data.keep) { const url = new URL(u, self.registration.scope); if (url.origin !== location.origin || await c.match(url.href)) continue; try { await c.add(url.href); } catch {} } })()); });

self.addEventListener('fetch', e => { const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.pathname.includes('/download/')) return; // the Android app file goes straight to the phone
  if (u.origin === location.origin) e.respondWith(u.pathname.includes('/audio/') ? sound(r, u) : /\/(data|fonts)\//.test(u.pathname) ? stored(r) : fresh(r));
});

/* newest version when online, saved copy when offline or slow */
async function fresh(r) { const c = await caches.open(V), key = r.mode === 'navigate' ? './' : r;
  const net = fetch(r).then(a => { if (a.ok && a.type === 'basic') c.put(key, a.clone()); return a; }); net.catch(() => {});
  const slow = new Promise(ok => setTimeout(ok, 4000));
  try { const a = await Promise.race([net, slow]); if (a) return a; } catch {}
  return await c.match(key) || net; }
async function stored(r) { const c = await caches.open(KEEP), hit = await c.match(r); if (hit) return hit; const a = await fetch(r); if (a.ok || a.type === 'opaque') c.put(r, a.clone()); return a; }
/* players ask for sound in pieces, and iPhone insists on it, so cut the piece out of the saved file */
async function sound(r, u) { const hit = await (await caches.open(KEEP)).match(u.origin + u.pathname); if (!hit) return fetch(r);
  const m = /bytes=(\d*)-(\d*)/.exec(r.headers.get('range') || ''); if (!m) return hit;
  const b = await hit.arrayBuffer(), n = b.byteLength, from = m[1] ? +m[1] : n - m[2], to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (from >= n || from > to) return new Response(null, {status: 416, headers: {'Content-Range': `bytes */${n}`}});
  return new Response(b.slice(from, to + 1), {status: 206, headers: {'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${to}/${n}`, 'Content-Length': String(to - from + 1)}}); }
