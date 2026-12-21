// Sets the Pages project to fail closed, then reads the setting back.
//
//   node scripts/pages-fail-closed.mjs          set it, then check it
//   node scripts/pages-fail-closed.mjs --check  check it only
//
// The password screen is a Pages Function, and the free plan runs Functions
// at most 100,000 times a day. Past that, a project that fails open (Pages'
// default) skips its Functions and serves the site's files to anyone, card
// text and pictures included; a project that fails closed answers every
// request with Cloudflare's error page until the count resets at midnight UTC.
// wrangler has no command for this setting, so the script calls Cloudflare's
// API with wrangler's own sign-in (`npx wrangler login`). CLOUDFLARE_API_TOKEN
// replaces that sign-in's token, and CLOUDFLARE_ACCOUNT_ID picks the account
// when the sign-in reaches several; each works alone. The token stays in this
// process and is never printed.
import { spawnSync } from 'node:child_process';

const project = process.env.PAGES_PROJECT ?? 'sandpiece';
if (!/^[a-z0-9-]+$/.test(project)) {
  console.error(`pages-fail-closed: ${project} is not a Pages project name.`);
  process.exit(1);
}

function wrangler(args) {
  // Windows starts npx through cmd, which needs a shell; the arguments are fixed.
  const result = spawnSync('npx', ['--yes', 'wrangler@4.176.0', ...args], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (result.status !== 0) {
    console.error(`pages-fail-closed: wrangler ${args[0]} failed; sign in with npx wrangler login.`);
    process.exit(1);
  }
  return JSON.parse(result.stdout);
}

const token = process.env.CLOUDFLARE_API_TOKEN || wrangler(['auth', 'token', '--json']).token;
let account = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!account) {
  const { accounts } = wrangler(['whoami', '--json']);
  if (accounts.length !== 1) {
    console.error('pages-fail-closed: the sign-in reaches several accounts; set CLOUDFLARE_ACCOUNT_ID.');
    process.exit(1);
  }
  account = accounts[0].id;
}
if (!/^[0-9a-f]{32}$/.test(account)) {
  console.error('pages-fail-closed: CLOUDFLARE_ACCOUNT_ID is not a Cloudflare account id.');
  process.exit(1);
}

const url = `https://api.cloudflare.com/client/v4/accounts/${account}/pages/projects/${project}`;
async function call(method, body) {
  const response = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const answer = await response.json();
  if (!response.ok || !answer.success) {
    console.error(`pages-fail-closed: ${method} answered ${response.status}: ${JSON.stringify(answer.errors)}`);
    process.exit(1);
  }
  return answer.result;
}

if (!process.argv.includes('--check')) {
  await call('PATCH', { deployment_configs: { production: { fail_open: false }, preview: { fail_open: false } } });
}
const configs = (await call('GET')).deployment_configs;
const production = configs?.production?.fail_open;
const preview = configs?.preview?.fail_open;
console.log(`${project}: production fail_open ${production}, preview fail_open ${preview}`);
process.exit(production === false && preview === false ? 0 : 1);
