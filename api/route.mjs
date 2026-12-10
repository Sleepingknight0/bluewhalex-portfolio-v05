import topics from '../assets/whalex/topics.json' with { type: 'json' };
import routing from '../assets/whalex/routing.json' with { type: 'json' };

const {models, facets, instructions} = routing;
const guide = {};
for (const [id, data] of Object.entries(topics)) {
  if (id === 'sample') continue;
  guide[id] = data.intent ?? data.en[1];
  for (const [facet, meaning] of Object.entries(facets)) {
    if (data[facet]) guide[id + '.' + facet] = data.en[0] + ' — ' + meaning;
  }
}
guide.confirm = 'Explicit acceptance of a pending project card';
const responseFormat = {
  type: 'json_schema',
  json_schema: {
    name: 'portfolio_route',
    strict: true,
    schema: {
      type: 'object',
      properties: {topic: {type: 'string', enum: Object.keys(guide)}},
      required: ['topic'],
      additionalProperties: false
    }
  }
};
const fields = new Set(['question', 'current', 'pending', 'voice', 'lang']);
const bodyLimit = 4096;
const prompt = [...instructions, 'Portfolio topics: ' + JSON.stringify(guide)].join('\n');

function send(response, status, body) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  if (Number(request.headers['content-length']) > bodyLimit) {
    return {error: 'request_too_large', status: 413};
  }
  let length = 0;
  const chunks = [];
  try {
    for await (const chunk of request.iterator({destroyOnReturn: false})) {
      length += chunk.length;
      if (length > bodyLimit) return {error: 'request_too_large', status: 413};
      chunks.push(chunk);
    }
    return {body: JSON.parse(Buffer.concat(chunks).toString('utf8'))};
  } catch {
    return {error: 'invalid_json', status: 400};
  }
}

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return send(response, 405, {error: 'method_not_allowed'});
  }
  if (request.headers.origin !== 'https://' + request.headers.host) {
    return send(response, 403, {error: 'origin_not_allowed'});
  }
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return send(response, 415, {error: 'expected_json'});
  }

  const {body, error, status} = await readJson(request);
  if (error) return send(response, status, {error});
  if (!body || typeof body !== 'object' || Array.isArray(body)
      || !Object.keys(body).every(field => fields.has(field))
      || typeof body.question !== 'string' || !body.question.trim() || body.question.length > 500
      || (body.voice !== undefined && body.voice !== false)
      || (body.lang !== undefined && !['en', 'th'].includes(body.lang))
      || (body.pending !== undefined && typeof body.pending !== 'boolean')
      || (body.current !== undefined && body.current !== null && typeof body.current !== 'string')) {
    return send(response, 400, {error: 'invalid_question'});
  }

  const key = process.env.OPENROUTER_API_KEY || process.env.Botbwx;
  if (!key) return send(response, 503, {error: 'chat_unavailable'});
  const current = Object.hasOwn(topics, body.current) && topics[body.current].project ? body.current : null;
  const pending = body.pending === true && current !== null;
  const context = {question: body.question.trim(), current, pending, lang: body.lang ?? 'en'};

  try {
    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + key},
      signal: AbortSignal.timeout(18000),
      body: JSON.stringify({
        models, temperature: 0, max_tokens: routing.maxTokens, reasoning: routing.reasoning,
        response_format: responseFormat, provider: {require_parameters: true},
        messages: [{role: 'system', content: prompt}, {role: 'user', content: JSON.stringify(context)}]
      })
    });

    if (upstream.status === 429) {
      const retry = upstream.headers.get('Retry-After');
      if (/^\d{1,8}$/.test(retry ?? '')) response.setHeader('Retry-After', retry);
      const quota = upstream.headers.get('X-RateLimit-Remaining') === '0';
      return send(response, 429, {error: quota ? 'free_quota' : 'provider_busy'});
    }
    if (!upstream.ok) return send(response, 503, {error: 'chat_unavailable'});

    const result = await upstream.json();
    const candidate = result.choices?.[0]?.message?.content;
    if (typeof candidate !== 'string' || !candidate.trim()) {
      return send(response, 503, {error: 'chat_unavailable'});
    }
    const id = JSON.parse(candidate)?.topic;
    let topic = id;
    if (typeof id !== 'string' || !Object.hasOwn(guide, id)) {
      return send(response, 503, {error: 'chat_unavailable'});
    } else if ((id === 'confirm' || id === 'dismiss') && !pending) topic = 'unknown';
    else if (id === 'mobile' && current !== 'overnight') topic = 'missing';
    return send(response, 200, {topic, model: models.includes(result.model) ? result.model : null});
  } catch (error) {
    if (error?.name === 'TimeoutError') return send(response, 504, {error: 'chat_timeout'});
    return send(response, 503, {error: 'chat_unavailable'});
  }
}
