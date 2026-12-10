export default function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (request.method !== 'GET') {
    response.statusCode = 405;
    response.setHeader('Allow', 'GET');
    return response.end(JSON.stringify({error: 'method_not_allowed'}));
  }
  const connected = Boolean(process.env.OPENROUTER_API_KEY || process.env.Botbwx);
  response.end(JSON.stringify({connected, voice: false, localSetup: false}));
}
