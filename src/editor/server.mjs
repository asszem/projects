import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { limits, RequestError } from './changes.mjs';
import { deployment, github, publish } from './github.mjs';
import { defaultEditorOrigin, editorOrigin, loopbackAddress } from './loopback.mjs';

const env = process.env;
const required = (name) => {
  if (!env[name]) throw new Error(`Missing ${name}`);
  return env[name];
};

function origin(name) {
  const value = new URL(required(name));
  if (value.href !== `${value.origin}/` ||
      (value.protocol !== 'https:' && !(value.protocol === 'http:' && value.hostname === 'localhost'))) {
    throw new Error(`${name} must be an HTTPS origin or localhost for development`);
  }
  return value.origin;
}

const site = origin('EDITOR_SITE_ORIGIN');
const service = editorOrigin(env.EDITOR_SERVICE_ORIGIN ?? defaultEditorOrigin);
const clientId = required('EDITOR_GITHUB_CLIENT_ID');
const clientSecret = required('EDITOR_GITHUB_CLIENT_SECRET');
const repository = required('EDITOR_REPOSITORY');
const repositoryId = required('EDITOR_REPOSITORY_ID');
const userId = Number(required('EDITOR_GITHUB_USER_ID'));
if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || !/^\d+$/.test(repositoryId) || !Number.isSafeInteger(userId) || userId < 1) {
  throw new Error('Invalid editor repository or GitHub user ID');
}
const callback = `${service.origin}/auth/callback`;
const random = () => randomBytes(32).toString('base64url');
const pending = new Map();
const sessions = new Map();
const stateCookie = 'portfolio_oauth_state';

function prune(map) {
  for (const [key, record] of map) {
    if (record.expires <= Date.now()) map.delete(key);
  }
}

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

function finishLogin(response, data) {
  const nonce = random();
  response.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'`,
    'Set-Cookie': `${stateCookie}=; Max-Age=0; Path=/auth; HttpOnly; SameSite=Lax`,
  });
  const message = JSON.stringify({ type: 'portfolio-editor-login', ...data }).replace(/</g, '\\u003c');
  response.end(`<!doctype html><meta charset="utf-8"><title>Portfolio editor</title><p>You can close this window.</p><script nonce="${nonce}">window.opener?.postMessage(${message}, ${JSON.stringify(site)}); window.close();</script>`);
}

function authorize(response) {
  prune(pending);
  if (pending.size >= 1000) throw new RequestError('The editor is busy. Try signing in again shortly.', 429);
  const state = random();
  const verifier = random();
  pending.set(state, { verifier, expires: Date.now() + 300000 });
  const parameters = new URLSearchParams({
    client_id: clientId, redirect_uri: callback, state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
  response.writeHead(302, {
    Location: `https://github.com/login/oauth/authorize?${parameters}`,
    'Set-Cookie': `${stateCookie}=${state}; Max-Age=300; Path=/auth; HttpOnly; SameSite=Lax`,
  }).end();
}

const oauthErrors = new Map([
  ['incorrect_client_credentials', 'GitHub rejected the app credentials. Check the Client ID and client secret in .env.editor, then restart the editor.'],
  ['installation_missing_access', `The GitHub App installation cannot access ${repository}. Open GitHub Settings → Applications → Installed GitHub Apps and grant the app access to that repository. Then sign in again.`],
  ['redirect_uri_mismatch', `Set the GitHub App callback URL to ${callback}, then sign in again.`],
  ['bad_verification_code', 'The GitHub authorization code expired or was rejected. Start sign-in again.'],
  ['unverified_user_email', 'Verify your primary email address on GitHub, then sign in again.'],
]);

async function completeLogin(request, response, search) {
  prune(pending);
  const state = search.get('state');
  const cookie = (request.headers.cookie ?? '').split('; ').find((item) => item.startsWith(`${stateCookie}=`));
  const attempt = pending.get(state);
  if (!attempt || cookie !== `${stateCookie}=${state}`) {
    return finishLogin(response, { error: 'The sign-in request expired. Please try again.' });
  }
  pending.delete(state);
  const code = search.get('code');
  if (!code) return finishLogin(response, { error: 'GitHub authorization was cancelled.' });
  let stage = 'authorization';
  try {
    const exchange = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams({
        client_id: clientId, client_secret: clientSecret, code,
        code_verifier: attempt.verifier, redirect_uri: callback, repository_id: repositoryId,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    const data = await exchange.json();
    if (!exchange.ok || typeof data.access_token !== 'string') {
      const error = oauthErrors.get(data?.error);
      const codeName = typeof data?.error === 'string' &&
        /^(?!(?:gh[opsur]|github_pat)_)[a-z]{2,20}(?:_[a-z]{2,20}){1,5}$/.test(data.error) &&
        data.error.length <= 48 && ![clientId, clientSecret, code, attempt.verifier].includes(data.error)
        ? data.error : 'no_error_code';
      const diagnostic = `HTTP ${exchange.status}, ${codeName}`;
      console.warn(`GitHub sign-in: token exchange failed (${diagnostic}).`);
      return finishLogin(response, { error: error ?? `GitHub rejected the token exchange (${diagnostic}).` });
    }
    const token = data.access_token;
    stage = 'account';
    const user = await (await github(token, 'user')).json();
    if (user.id !== userId) return finishLogin(response, { error: 'This GitHub account cannot edit the portfolio.' });
    stage = 'repository';
    const target = await (await github(token, `repos/${repository}`)).json();
    if (String(target.id) !== repositoryId) {
      return finishLogin(response, { error: 'EDITOR_REPOSITORY_ID in .env.editor does not match the repository. Correct it and restart the editor.' });
    }
    prune(sessions);
    const session = random();
    sessions.set(session, { token, expires: Date.now() + 3600000, publishing: false });
    finishLogin(response, { session });
  } catch (problem) {
    const status = problem instanceof RequestError ? problem.status : null;
    console.warn(`GitHub sign-in: ${stage} check failed${status ? ` (HTTP ${status})` : ''}.`);
    const error = stage === 'repository' && [403, 404].includes(status)
      ? 'GitHub denied access to the portfolio repository. Check EDITOR_REPOSITORY and the GitHub App installation.'
      : `The local editor could not complete the GitHub ${stage} check. Try again and check the editor terminal if the error persists.`;
    finishLogin(response, { error });
  }
}

async function readJson(request) {
  if (request.headers['content-type'] !== 'application/json') throw new RequestError('Expected JSON.', 415);
  if (Number(request.headers['content-length']) > limits.maxRequestBytes) {
    throw new RequestError('This batch is too large to publish.', 413);
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > limits.maxRequestBytes) {
      request.resume();
      throw new RequestError('This batch is too large to publish.', 413);
    }
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError('Invalid JSON.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new RequestError('Expected a JSON object.');
  return body;
}

const server = createServer({ requestTimeout: 30000 }, async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (request.headers.host !== service.host) throw new RequestError('Host not allowed.', 403);
    const { pathname, searchParams } = new URL(request.url, service);
    if (request.method === 'GET' && pathname === '/auth/login') return authorize(response);
    if (request.method === 'GET' && pathname === '/auth/callback') return await completeLogin(request, response, searchParams);
    if (pathname === '/health' && request.method === 'GET') return json(response, 200, { ok: true });
    if (request.headers.origin !== site) throw new RequestError('Origin not allowed.', 403);
    response.setHeader('Access-Control-Allow-Origin', site);
    response.setHeader('Vary', 'Origin');
    if (request.method === 'OPTIONS') {
      return response.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      }).end();
    }
    prune(sessions);
    const key = request.headers.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1];
    const session = sessions.get(key);
    if (!session) throw new RequestError('Sign in to edit the portfolio.', 401);
    if (pathname === '/logout' && request.method === 'POST') {
      sessions.delete(key);
      return json(response, 200, { ok: true });
    }
    if (pathname === '/deployment' && request.method === 'GET') {
      return json(response, 200, await deployment(session.token, repository, searchParams.get('revision')));
    }
    if (pathname === '/publish' && request.method === 'POST') {
      if (session.publishing) throw new RequestError('A publish is already in progress.', 409);
      session.publishing = true;
      try {
        return json(response, 200, await publish(session.token, repository, 'main', await readJson(request)));
      } finally {
        session.publishing = false;
      }
    }
    throw new RequestError('Unknown editor route.', 404);
  } catch (error) {
    if (error instanceof RequestError) return json(response, error.status, { error: error.message });
    json(response, 502, { error: 'The editor service could not complete the request.' });
  }
});

server.listen(Number(service.port), loopbackAddress, () => {
  console.log(`Portfolio editor listening on ${service.origin}`);
});
