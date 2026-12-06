const API_BASE = 'https://api2.warera.io/trpc/map.getMapData';

export async function onRequestGet({ request, env }) {
  const cache = caches.default;
  const url = new URL(request.url);
  const force = url.searchParams.get('refresh') === 'true';
  const cacheKey = new Request(new URL('/api/map', url.origin).toString());
  if (!force) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }
  try {
    const headers = { Accept: 'application/json' };
    if (env.WARERA_API_KEY) headers['X-API-Key'] = env.WARERA_API_KEY;
    // Stream the large TopoJSON payload without parsing and serializing it in the
    // Worker. This keeps edge CPU use low on Cloudflare's free plan.
    const upstream = await fetch(API_BASE, { headers });
    const response = new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'content-type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
        'cache-control': upstream.ok ? 'public, max-age=900, s-maxage=900' : 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
    if (upstream.ok) await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) {
    return new Response(JSON.stringify({ error: 'تعذّر تحميل خريطة WarEra.', detail: error?.message || 'Upstream request failed' }), {
      status: 502,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
}
