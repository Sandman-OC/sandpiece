#!/usr/bin/env bash
# Builds Sandpiece and uploads it to its Cloudflare Pages project, with the
# password screen in functions/. Run it from Git Bash in a clean checkout of
# the commit to put online, signed in to Cloudflare with `npx wrangler login`:
#
#   scripts/deploy-cloudflare.sh
#
# The project must exist and hold its password first (see "Putting Sandpiece
# online" in the README): a deployment reads the project's secrets as they are
# when it is made, and without SITE_PASSWORD the site serves nothing.
set -euo pipefail

project=${PAGES_PROJECT:-sandpiece}
# The version this script was tried with; a newer one may change its flags.
wrangler=(npx --yes wrangler@4.176.0)

fail() { echo "deploy: $*" >&2; exit 1; }

cd "$(git rev-parse --show-toplevel)"
[[ -z $(git status --porcelain --ignore-submodules=none) ]] || fail "the checkout has changes not committed"

npm run build
# wrangler reads functions/ from the folder it runs in, so it runs here.
"${wrangler[@]}" pages deploy dist --project-name "$project" --branch main \
  --commit-hash "$(git rev-parse HEAD)" --commit-message "$(git log -1 --format=%s HEAD)"
