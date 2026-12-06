import { callWarEra, errorResponse, json, publicPlayerSummary } from '../../_warera.js';

export async function onRequestGet({ request, params, env }) {
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  const id = String(params.id || '').trim();
  if (!/^[a-f\d]{24}$/i.test(id)) return json({ error: 'معرّف اللاعب غير صالح.' }, 400);
  try {
    const profile = await callWarEra('user.getUserById', { userId: id }, env);
    const summary = publicPlayerSummary(profile);
    const optional = async (procedure, input, fallback) => {
      try { return await callWarEra(procedure, input, env); } catch { return fallback; }
    };
    const [equipment, skills, companyPage, countryInfo, militaryUnitInfo] = await Promise.all([
      optional('inventory.fetchCurrentEquipment', { userId: id }, []),
      optional('user.getUserSkills', { userId: id }, null),
      optional('company.getCompanies', { userId: id, perPage: 20 }, { items: [] }),
      summary.countryId ? optional('country.getCountryById', { countryId: summary.countryId }, null) : null,
      summary.militaryUnitId ? optional('mu.getById', { muId: summary.militaryUnitId }, null) : null,
    ]);
    const companyIds = Array.isArray(companyPage) ? companyPage : (companyPage?.items || companyPage?.data || []);
    const companies = await Promise.all(companyIds.slice(0, 12).map(async (entry) => {
      const companyId = typeof entry === 'string' ? entry : (entry?._id || entry?.id);
      if (!companyId) return null;
      return optional('company.getById', { companyId }, null);
    }));
    const response = json({ player: summary, countryInfo, militaryUnitInfo, equipment, skills, companies: companies.filter(Boolean), companiesTruncated: companyIds.length > 12 }, 200, { 'cache-control': 'public, max-age=120, s-maxage=120' });
    await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) { return errorResponse(error); }
}
