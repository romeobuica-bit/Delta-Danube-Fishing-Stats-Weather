// Funcție Netlify: preia datele AFDJ pe server (fără blocaj CORS)
// și le dă paginii la adresa /api/afdj?url=...
const ALLOWED = new Set(['afdj.ro', 'www.afdj.ro']);

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ro-RO,ro;q=0.9,en;q=0.8'
};

export default async (req) => {
  const raw = new URL(req.url).searchParams.get('url') || '';
  let target;
  try { target = new URL(raw); } catch { return new Response('URL invalid', { status: 400 }); }
  if (!ALLOWED.has(target.hostname)) return new Response('Doar afdj.ro este permis', { status: 400 });

  try {
    const r = await fetch(target, { headers: HEADERS, redirect: 'follow' });
    const body = await r.text();
    const blocked = /Attention Required|cf-challenge|Just a moment/i.test(body.slice(0, 3000));
    if (!r.ok || blocked) {
      return new Response(`AFDJ a raspuns HTTP ${r.status}${blocked ? ' (blocaj Cloudflare)' : ''}`, {
        status: 502, headers: { 'Cache-Control': 'no-store' }
      });
    }
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': r.headers.get('content-type') || 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=0, must-revalidate',
        // cache pe CDN-ul Netlify 30 min – AFDJ actualizează o dată pe zi
        'Netlify-CDN-Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600'
      }
    });
  } catch (e) {
    return new Response('Eroare la citirea AFDJ: ' + e.message, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
};

export const config = { path: '/api/afdj' };
