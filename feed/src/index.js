/* SNOUT feed: a small private relay between SNOUT and Lunch Flow.
   It holds the Lunch Flow key so it never reaches the browser. It can only read accounts, balances
   and transactions. It stores nothing and logs nothing. */
const API = 'https://lunchflow.app/api/v1';

const same = async (a, b) => {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
};
/* The bank's own details, only used for the type of account or payment, and the exact time it happened */
const bank = (o, k) => { const r = o.raw?.[o.provider] ?? o.raw?.akahu ?? o.raw, v = r?.[k]; return typeof v === 'string' ? v : ''; };
const when = t => /^\d{4}-\d\d-\d\dT/.test(bank(t, 'date')) ? bank(t, 'date') : t.date;

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
      'Access-Control-Allow-Headers': 'Authorization',
      'Access-Control-Allow-Methods': 'GET',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store',
      'Vary': 'Origin'
    };
    const reply = (body, status = 200) => Response.json(body, { status, headers: cors });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const code = (env.SNOUT_CODE || '').trim(), key = (env.LUNCHFLOW_KEY || '').trim();
    if (code.length < 20 || !key) return reply({ error: 'setup' }, 500);
    const given = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (!(await same(given, code))) return reply({ error: 'code' }, 401);

    const url = new URL(req.url), route = `${req.method} ${url.pathname}`, acct = url.searchParams.get('acct') || '', from = url.searchParams.get('from') || '';
    let path;
    if (route === 'GET /accounts') path = '/accounts?include_raw=true';
    else if (route === 'GET /transactions' && /^[\w-]+$/.test(acct) && /^\d{4}-\d\d-\d\d$/.test(from)) path = `/accounts/${acct}/transactions?include_raw=true&from=${from}`;
    else if (route === 'GET /balance' && /^[\w-]+$/.test(acct)) path = `/accounts/${acct}/balance`;
    else return reply({ error: 'path' }, 404);

    try {
      const r = await fetch(API + path, { headers: { 'x-api-key': key, Accept: 'application/json' } });
      if (!r.ok) {
        const why = (await r.json().catch(() => null))?.code;
        return reply({ error: why === 'reconnection_required' ? 'reconnect' : r.status === 401 || r.status === 403 ? 'key' : r.status === 404 ? 'gone' : 'feed', status: r.status }, 502);
      }
      const j = await r.json();
      /* Pass on only what SNOUT uses */
      if (route === 'GET /accounts') return reply({ items: (j.accounts || []).map(a => ({ id: String(a.id), name: a.name, bank: a.institution_name, type: bank(a, 'type'), status: a.status })) });
      if (route === 'GET /balance') return reply({ balance: j.balance?.amount ?? null });
      return reply({ items: (j.transactions || []).filter(t => !t.isPending).map(t => ({ id: t.id, date: when(t), amount: t.amount, currency: t.currency, type: bank(t, 'type'), text: t.description, who: t.merchant })) });
    } catch (e) { return reply({ error: 'feed' }, 502); }
  }
};
