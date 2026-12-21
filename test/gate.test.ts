// The published site's privacy rule: it sits behind a simple password screen,
// and the password is checked on Cloudflare, never in the site's own code. These cases run the same gate the
// Pages middleware runs, with real Request objects; `app` stands for the
// site's files, which the gate either passes through to or withholds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gate, SESSION_COOKIE } from '../src/gate/gate.ts';

const SITE = 'https://sandpiece.pages.dev';
const env = { SITE_PASSWORD: 'correct horse battery staple' };
// 20 December 2026, 9:42 AM UTC, in seconds.
const NOW = 1797759720;
const YEAR = 365 * 24 * 60 * 60;

function app() {
  let calls = 0;
  return {
    get calls() {
      return calls;
    },
    next: async () => {
      calls++;
      return new Response('the app', { status: 200 });
    },
  };
}

function post(password: string, next = '/') {
  return new Request(`${SITE}/login`, { method: 'POST', body: new URLSearchParams({ password, next }) });
}

function withCookie(path: string, cookie: string) {
  return new Request(`${SITE}${path}`, { headers: { cookie } });
}

async function signIn(password = env.SITE_PASSWORD, now = NOW) {
  const response = await gate(post(password), env, app().next, now);
  const setCookie = response.headers.get('set-cookie') ?? '';
  return { response, cookie: setCookie.split(';')[0]! };
}

test('a visitor without a session gets the password screen for every path, and nothing of the app', async () => {
  for (const path of ['/', '/#play', '/assets/index.js', '/card-images/OP18-001.png', '/sw.js', '/login']) {
    const a = app();
    const response = await gate(new Request(`${SITE}${path}`), env, a.next, NOW);
    assert.equal(response.status, 401, path);
    assert.equal(a.calls, 0, path);
    const html = await response.text();
    assert.match(html, /<form method="post" action="\/login">/, path);
    assert.match(html, /type="password" name="password"/, path);
    assert.equal(html.includes(env.SITE_PASSWORD), false, path);
  }
});

test('a wrong password shows the screen again with a line saying so, and sets no session', async () => {
  const a = app();
  const response = await gate(post('wrong password'), env, a.next, NOW);
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('set-cookie'), null);
  assert.match(await response.text(), /That password is not right\./);
  assert.equal(a.calls, 0);
});

test('the right password sets a year-long secure session and goes back to the page asked for', async () => {
  const response = await gate(post(env.SITE_PASSWORD, '/?pace=0'), env, app().next, NOW);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), '/?pace=0');
  const setCookie = response.headers.get('set-cookie') ?? '';
  assert.match(setCookie, new RegExp(`^${SESSION_COOKIE}=${NOW + YEAR}\\.[\\w-]{43}; `));
  for (const attribute of ['Path=/', `Max-Age=${YEAR}`, 'HttpOnly', 'Secure', 'SameSite=Lax']) {
    assert.ok(setCookie.split('; ').includes(attribute), attribute);
  }
});

test('with the session cookie every path reaches the app, until the session expires', async () => {
  const { cookie } = await signIn();
  for (const path of ['/', '/assets/index.js', '/card-images/OP18-001.png']) {
    const a = app();
    const response = await gate(withCookie(path, `other=1; ${cookie}`), env, a.next, NOW + 60);
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), 'the app', path);
    assert.equal(a.calls, 1, path);
  }
  const late = app();
  assert.equal((await gate(withCookie('/', cookie), env, late.next, NOW + YEAR)).status, 401);
  assert.equal(late.calls, 0);
});

test('a session signed under another password, edited, or made up is refused', async () => {
  const { cookie } = await signIn();
  const [name, value] = cookie.split('=') as [string, string];
  const [expires, signature] = value.split('.') as [string, string];
  const flipped = signature[0] === 'A' ? `B${signature.slice(1)}` : `A${signature.slice(1)}`;
  const refused = [
    `${name}=${Number(expires) + YEAR}.${signature}`,
    `${name}=${expires}.${flipped}`,
    `${name}=${expires}`,
    `${name}=`,
  ];
  for (const bad of refused) {
    const a = app();
    assert.equal((await gate(withCookie('/', bad), env, a.next, NOW)).status, 401, bad);
    assert.equal(a.calls, 0, bad);
  }
  const changed = app();
  const response = await gate(withCookie('/', cookie), { SITE_PASSWORD: 'a new password' }, changed.next, NOW);
  assert.equal(response.status, 401);
  assert.equal(changed.calls, 0);
});

test('with no password set on Cloudflare the site serves nothing', async () => {
  for (const request of [new Request(`${SITE}/`), post('')]) {
    const a = app();
    const response = await gate(request, {}, a.next, NOW);
    assert.equal(response.status, 503);
    assert.equal(a.calls, 0);
  }
});

test('the manifest and the app icons load without a session, so Add to Home Screen can read them', async () => {
  for (const path of ['/manifest.webmanifest', '/icons/apple-touch-icon.png', '/icons/icon-192.png']) {
    const a = app();
    assert.equal((await gate(new Request(`${SITE}${path}`), env, a.next, NOW)).status, 200, path);
    assert.equal(a.calls, 1, path);
  }
  const a = app();
  assert.equal((await gate(new Request(`${SITE}/icons/../assets/index.js`), env, a.next, NOW)).status, 401);
  assert.equal(a.calls, 0);
});

test('signing in never sends a person to another site', async () => {
  // A browser drops a tab or newline from a redirect address, so "/", a tab
  // and "/example.com" would become "//example.com", another site.
  const others = ['https://example.com/', '//example.com/', '/\\example.com', 'example.com', '/\t/example.com', '/\n/example.com', '//['];
  for (const next of others) {
    const response = await gate(post(env.SITE_PASSWORD, next), env, app().next, NOW);
    assert.equal(response.headers.get('location'), '/', JSON.stringify(next));
  }
  const unreadable = await gate(new Request(`${SITE}//[`), env, app().next, NOW);
  assert.equal(unreadable.status, 401);
  assert.match(await unreadable.text(), /name="next" value="\/"/);
});

test('the return address is written into the password screen as text, never as markup', async () => {
  // "&" survives resolving the address, so it reaches the page as typed.
  const screen = await gate(post('wrong password', '/?q=&lt;'), env, app().next, NOW);
  assert.match(await screen.text(), /name="next" value="\/\?q=&amp;lt;"/);
});
