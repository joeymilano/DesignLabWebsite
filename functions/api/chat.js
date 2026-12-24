// 1% Design Lab · /api/chat — 服务端代理, key 只存在 Cloudflare 环境变量
// 部署后配置: Pages Dashboard → Settings → Environment variables → GLM_KEY = <你的新key>

// The client cannot select a paid model or enable additional services.
const FREE_MODEL = 'glm-4.7-flash';
const TEXT_ROLES = new Set(['system', 'user', 'assistant']);
const ALLOWED_ORIGINS = new Set([
  'https://1-design-lab.com',
  'https://www.1-design-lab.com',
  'http://localhost:8765',
  'http://127.0.0.1:8765'
]);
const MAX_CHARS = 8000;      // messages 总长度上限
const MAX_TOKENS = 800;      // 单次回复上限
const RATE_LIMIT = 15;       // 每 IP 窗口内请求数
const RATE_WINDOW = 5 * 60 * 1000;

const hits = new Map(); // best-effort 内存限速, 不持久

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : 'https://1-design-lab.com';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
}

function limited(ip) {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.t > RATE_WINDOW) {
    hits.set(ip, { t: now, n: 1 });
    if (hits.size > 5000) hits.clear(); // 防内存膨胀
    return false;
  }
  rec.n += 1;
  return rec.n > RATE_LIMIT;
}

export async function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: corsHeaders(request.headers.get('Origin') || '') });
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin') || '';
  const h = corsHeaders(origin);

  // Some deployments paste a quoted value, a shell assignment or an Authorization header.
  const apiKey = (env.GLM_KEY || '').trim()
    .replace(/^(?:GLM_KEY\s*=|Authorization\s*:)\s*/i, '')
    .replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '').trim();
  if (!apiKey || /\s/.test(apiKey)) {
    return Response.json({ error: 'GLM_KEY not configured' }, { status: 503, headers: h });
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (limited(ip)) {
    return Response.json({ error: 'too many requests' }, { status: 429, headers: h });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return Response.json({ error: 'bad json' }, { status: 400, headers: h });
  }

  // Cached clients may still request the older Flash alias.
  if (body?.model !== undefined && body.model !== FREE_MODEL && body.model !== 'glm-4-flash') {
    return Response.json({ error: 'model_not_allowed' }, { status: 400, headers: h });
  }
  if (!Array.isArray(body?.messages) || !body.messages.length ||
      !body.messages.every(m => TEXT_ROLES.has(m?.role) && typeof m.content === 'string')) {
    return Response.json({ error: 'text messages required' }, { status: 400, headers: h });
  }
  const messages = body.messages.map(({ role, content }) => ({ role, content }));
  const total = messages.reduce((s, m) => s + m.content.length, 0);
  if (total > MAX_CHARS) {
    return Response.json({ error: 'payload too large' }, { status: 413, headers: h });
  }

  const upstream = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + apiKey
    },
    body: JSON.stringify({
      model: FREE_MODEL,
      messages,
      temperature: 0.7,
      thinking: { type: 'disabled' },
      max_tokens: MAX_TOKENS,
      stream: true
    })
  }).catch(() => null);

  if (!upstream) {
    return Response.json({ error: 'model_unavailable' }, { status: 424, headers: h });
  }
  if (!upstream.ok || !upstream.body) {
    // Relay only the dependency status, never the prompt, key or response detail.
    const data = await upstream.json().catch(() => null);
    const code = String(data?.error?.code || '');
    return Response.json({ error: 'model_unavailable', status: upstream.status,
      code: /^\d{3,6}$/.test(code) ? code : null }, { status: 424, headers: h });
  }

  // 流式透传
  return new Response(upstream.body, {
    status: 200,
    headers: Object.assign(h, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Requested-Model': FREE_MODEL
    })
  });
}
