/**
 * MeowlAura Edge API — Cloudflare Worker + KV
 * Diseñado para soportar 8.000+ usuarios concurrentes con bajo costo:
 * - GET /api/state?u={slug}: cacheado en Edge CDN (TTL 4s)
 * - POST /api/hit: recibe lotes acumulados (batching cada 1.8s desde el cliente)
 *
 * Binding requerido en wrangler.toml: MEOWL_KV
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    // 1. GET /api/state?u={slug}
    if (url.pathname === '/api/state' && request.method === 'GET') {
      const slug = (url.searchParams.get('u') || '').toLowerCase().slice(0, 20);
      const globalRaw = await env.MEOWL_KV.get('global:count');
      const globalCount = Number(globalRaw || 26420);

      let userCount = 0;
      let invitedFriends = 0;
      if (slug) {
        const userData = await env.MEOWL_KV.get(`sky:${slug}`, { type: 'json' });
        if (userData) {
          userCount = userData.count || 0;
          invitedFriends = userData.invites || 0;
        }
      }

      const nextMilestone = Math.ceil((globalCount + 1) / 1000) * 1000;
      const payload = {
        globalCount,
        onlineCount: 1100 + (globalCount % 900), // En producción usar Durable Object o contador TTL
        nextMilestone,
        userCount,
        invitedFriends,
        activeEvent: null,
      };

      return new Response(JSON.stringify(payload), {
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json',
          // Cache en Edge/CDN de 4 segundos para absorber picos de 8.000 usuarios
          'Cache-Control': 'public, max-age=3, s-maxage=4',
        },
      });
    }

    // 2. POST /api/hit (lotes batched)
    if (url.pathname === '/api/hit' && request.method === 'POST') {
      try {
        const body = await request.json();
        const delta = Math.min(500, Math.max(1, Number(body.delta) || 0));
        const slug = String(body.targetSlug || '').toLowerCase().replace(/[^a-z0-9-_]/g, '').slice(0, 20);

        const globalRaw = await env.MEOWL_KV.get('global:count');
        const nextGlobal = Number(globalRaw || 26420) + delta;
        await env.MEOWL_KV.put('global:count', String(nextGlobal));

        if (slug) {
          const current = (await env.MEOWL_KV.get(`sky:${slug}`, { type: 'json' })) || {
            count: 0,
            invites: 0,
            visitors: [],
          };
          current.count += delta;
          if (body.userId && !current.visitors.includes(body.userId)) {
            current.visitors.push(body.userId);
            if (current.visitors.length > 200) current.visitors.shift();
            current.invites += 1;
          }
          await env.MEOWL_KV.put(`sky:${slug}`, JSON.stringify(current));
        }

        return new Response(JSON.stringify({ ok: true, globalCount: nextGlobal }), {
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      } catch {
        return new Response(JSON.stringify({ ok: false }), {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }
    }

    return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
  },
};
