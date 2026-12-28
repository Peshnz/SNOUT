/* SNOUT feed: a small private relay between SNOUT and Akahu.
   It holds the Akahu tokens so they never reach the browser. It can only read accounts and
   transactions and ask Akahu to refresh. It stores nothing and logs nothing. */
const API = 'https://api.akahu.io/v1';

const same = async (a, b) => {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
};

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
      'Access-Control-Allow-Headers': 'Authorization',
      'Access-Control-Allow-Methods': 'GET, POST',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store',
      'Vary': 'Origin'
    };
    const reply = (body, status = 200) => Response.json(body, { status, headers: cors });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const code = (env.SNOUT_CODE || '').trim(), user = (env.AKAHU_USER_TOKEN || '').trim(), app = (env.AKAHU_APP_TOKEN || '').trim();
    if (code.length < 20 || !user || !app) return reply({ error: 'setup' }, 500);
    const given = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (!(await same(given, code))) return reply({ error: 'code' }, 401);

    const akahu = (path, method = 'GET') => fetch(API + path, { method, headers: { Authorization: `Bearer ${user}`, 'X-Akahu-Id': app, Accept: 'application/json' } });
    const url = new URL(req.url), route = `${req.method} ${url.pathname}`;
    try {
      let r;
      if (route === 'GET /accounts') r = await akahu('/accounts');
      else if (route === 'GET /transactions') {
        const q = new URLSearchParams();
        for (const k of ['start', 'cursor']) if (url.searchParams.get(k)) q.set(k, url.searchParams.get(k));
        r = await akahu('/transactions?' + q);
      } else if (route === 'POST /refresh') r = await akahu('/refresh', 'POST');
      else return reply({ error: 'path' }, 404);

      if (!r.ok) return reply({ error: r.status === 401 || r.status === 403 ? 'akahu-token' : 'akahu', status: r.status }, 502);
      if (route === 'POST /refresh') return reply({ ok: true });
      const j = await r.json();
      /* Pass on only what SNOUT uses */
      if (route === 'GET /accounts') return reply({ items: (j.items || []).map(a => ({ id: a._id, was: a._migrated, name: a.name, bank: a.connection?.name, type: a.type, status: a.status })) });
      return reply({
        items: (j.items || []).map(t => ({ id: t._id, was: t._migrated, acct: t._account, acctWas: t._migrated_account, date: t.date, amount: t.amount, type: t.type, text: t.description, who: t.merchant?.name })),
        next: j.cursor?.next || null
      });
    } catch (e) { return reply({ error: 'akahu' }, 502); }
  }
};
