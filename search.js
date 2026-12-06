import { callWarEra, errorResponse, json, publicPlayerSummary } from '../_warera.js';

export async function onRequestGet({ request, env }) {
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  const query = new URL(request.url).searchParams.get('q')?.trim() || '';
  if (query.length < 2) return json({ results: [], message: 'اكتب حرفين على الأقل.' }, 400);
  if (query.length > 64) return json({ error: 'عبارة البحث طويلة جداً.' }, 400);
  try {
    let ids = [];
    if (/^[a-f\d]{24}$/i.test(query)) {
      ids = [query];
    } else {
      const result = await callWarEra('search.searchUsers', { searchText: query }, env);
      ids = Array.isArray(result) ? result : [];
    }
    ids = [...new Set(ids.filter((id) => typeof id === 'string'))].slice(0, 8);
    const profiles = await Promise.all(ids.map(async (id) => {
      try { return publicPlayerSummary(await callWarEra('user.getUserById', { userId: id }, env)); }
      catch { return null; }
    }));
    const response = json({ results: profiles.filter(Boolean), query }, 200, { 'cache-control': 'public, max-age=30, s-maxage=30' });
    await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) { return errorResponse(error); }
}
