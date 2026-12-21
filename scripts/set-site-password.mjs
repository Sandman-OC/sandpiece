// Sets the password of the published site's password screen: the Pages
// project's encrypted secret SITE_PASSWORD, which only src/gate/gate.ts reads,
// on Cloudflare. The password comes from the SITE_PASSWORD environment
// variable and goes to wrangler on its standard input, so it never appears on
// a command line, in a file or in this script's output.
//
//   SITE_PASSWORD=... node scripts/set-site-password.mjs
//
// A deployment keeps the secrets it was made with, so run
// scripts/deploy-cloudflare.sh afterwards for the new password to apply.
import { spawnSync } from 'node:child_process';

const password = process.env.SITE_PASSWORD ?? '';
if (password.trim() === '') {
  console.error('set-site-password: SITE_PASSWORD is empty.');
  process.exit(1);
}
const project = process.env.PAGES_PROJECT ?? 'sandpiece';
if (!/^[a-z0-9-]+$/.test(project)) {
  console.error(`set-site-password: ${project} is not a Pages project name.`);
  process.exit(1);
}
const { SITE_PASSWORD: _, ...env } = process.env;
// Windows starts npx through cmd, which needs a shell; the arguments are fixed.
const result = spawnSync(
  'npx',
  ['--yes', 'wrangler@4.176.0', 'pages', 'secret', 'put', 'SITE_PASSWORD', '--project-name', project],
  { input: password, stdio: ['pipe', 'inherit', 'inherit'], shell: process.platform === 'win32', env },
);
process.exit(result.status ?? 1);
