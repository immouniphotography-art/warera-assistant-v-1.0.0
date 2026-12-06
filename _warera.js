const API_BASE = 'https://api2.warera.io/trpc';

export async function callWarEra(procedure, params, env) {
  const url = new URL(`${API_BASE}/${procedure}`);
  if (params && Object.keys(params).length) url.searchParams.set('input', JSON.stringify(params));
  const headers = { Accept: 'application/json' };
  if (env.WARERA_API_KEY) headers['X-API-Key'] = env.WARERA_API_KEY;
  const response = await fetch(url, { headers, cf: { cacheTtl: 0, cacheEverything: false } });
  let payload;
  try { payload = await response.json(); }
  catch { throw new Error(`WarEra returned non-JSON (${response.status})`); }
  if (!response.ok || payload?.error) {
    const message = payload?.error?.message || `WarEra API HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status || payload?.error?.data?.httpStatus || 502;
    throw error;
  }
  if (!payload || !Object.prototype.hasOwnProperty.call(payload, 'result')) throw new Error('Unexpected WarEra API response');
  return payload.result?.data;
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', ...extraHeaders,
  }});
}

export function errorResponse(error) {
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : 502;
  return json({ error: status === 429 ? 'تجاوزنا حد الطلبات المؤقت من WarEra. حاول بعد قليل.' : 'تعذّر جلب البيانات من WarEra.', detail: error?.message || 'Upstream request failed' }, status);
}

export function publicPlayerSummary(profile) {
  const leveling = profile?.leveling || {};
  const stats = profile?.stats || {};
  return {
    id: profile?.id || profile?._id || null,
    username: profile?.username || profile?.name || 'لاعب بدون اسم',
    avatar: profile?.avatarUrl || profile?.avatar_url || profile?.avatar || null,
    country: profile?.countryName || profile?.country || null,
    countryId: profile?.country || profile?.countryId || null,
    militaryUnit: profile?.mu || profile?.militaryUnit || null,
    militaryUnitId: profile?.mu || profile?.muId || profile?.militaryUnitId || null,
    militaryRank: profile?.militaryRank || null,
    level: leveling?.level ?? profile?.level ?? null,
    prestige: leveling?.prestigeLevel ?? leveling?.prestige ?? null,
    totalXp: leveling?.totalXp ?? null,
    damages: stats?.damagesCount ?? stats?.damages_count ?? null,
    wealth: stats?.estimatedWealth ?? stats?.estimated_wealth ?? null,
    createdAt: profile?.createdAt || profile?.created_at || null,
    lastConnectionAt: profile?.dates?.lastConnectionAt || profile?.dates?.last_connection_at || profile?.lastConnectionAt || null,
    bio: profile?.infos?.description || null,
    active: profile?.isActive ?? profile?.is_active ?? null,
    stats,
    leveling,
    rankings: profile?.rankings || {},
    skills: profile?.skills || {},
    equipmentSlots: profile?.equipment || {},
  };
}
