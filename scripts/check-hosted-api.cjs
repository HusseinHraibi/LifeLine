function httpsOrigin(value) {
  const url = URL.parse(value);
  if (url?.protocol === 'https:' && (value === url.origin || value === `${url.origin}/`)) {
    return url.origin;
  }
}

async function checkApi() {
  const apiOrigin = httpsOrigin(process.env.REACT_APP_API_URL);
  const frontendOrigin = httpsOrigin(process.argv[2]);
  if (!apiOrigin || !frontendOrigin) {
    throw new Error('Set REACT_APP_API_URL and the frontend origin to valid HTTPS origins.');
  }

  async function checkResponse(path, options = {}) {
    const response = await fetch(`${apiOrigin}${path}`, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { Origin: frontendOrigin, ...options.headers }
    }).catch(() => {
      throw new Error(`Unable to reach ${path} over HTTPS.`);
    });
    if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}.`);
    if (response.headers.get('access-control-allow-origin') !== frontendOrigin) {
      throw new Error(`The API must allow ${frontendOrigin} in FRONTEND_ORIGINS.`);
    }
    return response;
  }

  const health = await (await checkResponse('/api/health')).json();
  if (health?.status !== 'ok' || health?.database !== 'connected') {
    throw new Error('The API health response did not confirm the database connection.');
  }

  const requests = await (await checkResponse('/api/requests')).json();
  if (!Array.isArray(requests?.requests)) {
    throw new Error('The API did not return a blood request list.');
  }

  const preflight = await checkResponse('/api/offers', {
    method: 'OPTIONS',
    headers: {
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization, content-type'
    }
  });
  const headers = (preflight.headers.get('access-control-allow-headers') || '')
    .toLowerCase().split(',').map((header) => header.trim());
  const methods = (preflight.headers.get('access-control-allow-methods') || '')
    .split(',').map((method) => method.trim());
  if (!headers.includes('authorization') || !headers.includes('content-type') || !methods.includes('POST')) {
    throw new Error('The API must allow authenticated JSON requests from the frontend.');
  }

  console.log(`Lifeline API health, requests, and CORS verified for ${frontendOrigin}.`);
}

checkApi().catch((error) => {
  const message = error instanceof SyntaxError ? 'The API returned invalid JSON.' : error.message;
  console.error(`Lifeline build stopped. ${message}`);
  process.exitCode = 1;
});
