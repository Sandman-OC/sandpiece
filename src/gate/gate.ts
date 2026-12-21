// The password screen in front of the published site. Cloudflare Pages runs
// it for every request (functions/_middleware.ts), before any of the site's
// files are served, so nothing of the app, the card data or the card pictures
// leaves without a session. Past the free plan's daily limit on Function runs,
// Pages skips Functions; the project is set to fail closed
// (scripts/pages-fail-closed.mjs), so Cloudflare then shows its error page to
// everyone until midnight UTC instead of serving the files. The password
// itself is the Pages project's encrypted secret SITE_PASSWORD and is compared
// only here, on Cloudflare.
//
// A session is a cookie holding its expiry time signed with HMAC-SHA-256,
// keyed by the password. No session list is kept anywhere: changing the
// password ends every session at once.
import { loginPage } from './login-page.ts';

export interface GateEnv {
  SITE_PASSWORD?: string;
}

export const SESSION_COOKIE = 'sandpiece_session';
export const LOGIN_PATH = '/login';
// A year: an iPhone Home Screen app keeps its own cookies apart from Safari,
// so each place asks once and then stays signed in.
export const SESSION_SECONDS = 365 * 24 * 60 * 60;

// The web app manifest and the app icons are Sandpiece's own drawing, not card
// content. Safari reads them when a person adds the site to the Home Screen,
// which they may do from the password screen itself.
function isOpenPath(path: string): boolean {
  return path === '/manifest.webmanifest' || /^\/icons\/[\w.-]+$/.test(path);
}

const encoder = new TextEncoder();

function base64url(bytes: ArrayBuffer): string {
  let text = '';
  for (const b of new Uint8Array(bytes)) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sign(password: string, expires: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return base64url(await crypto.subtle.sign('HMAC', key, encoder.encode(`sandpiece-session:v1:${expires}`)));
}

// Compares two strings in time that does not depend on where they differ, by
// comparing their SHA-256 digests byte by byte without stopping early.
async function sameText(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map((t) => crypto.subtle.digest('SHA-256', encoder.encode(t))));
  const p = new Uint8Array(x!);
  const q = new Uint8Array(y!);
  let difference = 0;
  for (let i = 0; i < p.length; i++) difference |= p[i]! ^ q[i]!;
  return difference === 0;
}

export async function sessionCookie(password: string, nowSeconds: number): Promise<string> {
  const expires = nowSeconds + SESSION_SECONDS;
  const value = `${expires}.${await sign(password, expires)}`;
  return `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Lax`;
}

function readCookie(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}

export async function hasSession(request: Request, password: string, nowSeconds: number): Promise<boolean> {
  const value = readCookie(request, SESSION_COOKIE);
  const match = value ? /^(\d{1,12})\.([\w-]{43})$/.exec(value) : null;
  if (!match) return false;
  const expires = Number(match[1]);
  if (expires <= nowSeconds) return false;
  return sameText(match[2]!, await sign(password, expires));
}

/**
 * Where to go after signing in: a path on this site, never another site. The
 * address is resolved the way a browser resolves the redirect, which drops
 * tabs and newlines and reads a backslash as a slash, so no spelling of
 * "//other.site" gets through.
 */
export function safeNext(next: string | null, origin: string): string {
  // "//" with a host no browser could read, such as "//[", does not parse.
  if (!next?.startsWith('/') || !URL.canParse(next, origin)) return '/';
  const resolved = new URL(next, origin);
  return resolved.origin === origin ? resolved.pathname + resolved.search : '/';
}

function page(status: number, html: string): Response {
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  });
}

export async function gate(
  request: Request,
  env: GateEnv,
  next: () => Promise<Response>,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<Response> {
  const url = new URL(request.url);
  if (isOpenPath(url.pathname)) return next();

  const password = env.SITE_PASSWORD;
  // Without a password set, nothing is served: a missing secret must not
  // open the site.
  if (!password) {
    return new Response('Sandpiece has no password set yet.\n', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  if (url.pathname === LOGIN_PATH && request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const given = form?.get('password');
    const target = safeNext(typeof form?.get('next') === 'string' ? (form.get('next') as string) : null, url.origin);
    if (typeof given === 'string' && (await sameText(given, password))) {
      return new Response(null, {
        status: 303,
        headers: { location: target, 'set-cookie': await sessionCookie(password, nowSeconds), 'cache-control': 'no-store' },
      });
    }
    return page(401, loginPage({ next: target, wrong: true }));
  }

  if (await hasSession(request, password, nowSeconds)) return next();

  const target = url.pathname === LOGIN_PATH ? '/' : safeNext(url.pathname + url.search, url.origin);
  return page(401, loginPage({ next: target, wrong: false }));
}
