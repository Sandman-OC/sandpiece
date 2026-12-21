#!/usr/bin/env bash
# Publishes main to Sandpiece's public copy on GitHub. Run it from Git Bash in
# a clean checkout of the commit to publish, after merging to main:
#
#   scripts/publish-github.sh                  scan main and push it
#   scripts/publish-github.sh --dry-run        scan only, push nothing
#   scripts/publish-github.sh [--dry-run] REF  publish branch REF instead of main
#
# The public copy gets one new commit for each publish, holding exactly the
# files of local main (or REF), with the subject of its newest commit and one GitHub
# account's name and no-reply address as author and committer. Local history
# and its identities never go out. The push is never forced: if the public
# main has moved some other way, the push is refused and nothing is
# overwritten. This repository and its branches are left untouched; the commit
# is made in a throwaway bare repository, and no GitHub remote is needed here.
#
# Before pushing, the script stops if
#   - the checkout is not at main (or REF), or has changes not committed,
#   - the card content check (scripts/check-card-content.ts) finds card text,
#     a card image or a copied card list in the files,
#   - a file looks like a database, an environment file or a private key,
#   - a file or the commit message holds a private key block, a token-shaped
#     string, a Windows or macOS home folder path, any email address that
#     authored local history, or a pattern from the deny file below.
#
# Settings, all optional:
#   PUBLISH_REPO   GitHub owner/name to push to   (default Sandman-OC/sandpiece)
#   PUBLISH_NAME   name on the commit             (default Sandman-OC)
#   PUBLISH_EMAIL  email on the commit            (default that account's no-reply
#                  address, id+login@users.noreply.github.com, as GitHub's
#                  GET /user gives the id)
#   PUBLISH_URL    where to fetch the public main from and push to instead of
#                  GitHub, such as a local bare repository for a trial run
#   PUBLISH_DENY   file of extra extended regexes, one a line, matched without
#                  regard to case, that must not be published, such as people's
#                  names. It stays out of the repository because the values in
#                  it are the private ones. (default .git/info/publish-deny in
#                  the main repository; a missing file is skipped)
set -euo pipefail

repo=${PUBLISH_REPO:-Sandman-OC/sandpiece}
name=${PUBLISH_NAME:-Sandman-OC}
email=${PUBLISH_EMAIL:-317534032+Sandman-OC@users.noreply.github.com}
url=${PUBLISH_URL:-https://github.com/$repo.git}

fail() { echo "publish: $*" >&2; exit 1; }
step() { printf '\n== %s\n' "$*"; }

dry_run=0
ref=main
for arg in "$@"; do
  case $arg in
    --dry-run) dry_run=1 ;;
    -*) fail "unknown option $arg" ;;
    *) ref=$arg ;;
  esac
done

cd "$(git rev-parse --show-toplevel)"
# The card content check reads the files on disk, so they must be REF's.
[[ $(git rev-parse HEAD) == $(git rev-parse --verify "$ref^{commit}") ]] || fail "check out $ref first"
[[ -z $(git status --porcelain --ignore-submodules=none) ]] || fail "the checkout has changes not committed"
commit=$(git rev-parse HEAD)
tree=$(git rev-parse 'HEAD^{tree}')
subject=$(git log -1 --format=%s HEAD)
deny=${PUBLISH_DENY:-$(git rev-parse --path-format=absolute --git-common-dir)/info/publish-deny}

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git init -q --bare "$work"

step "Fetching the public main from $url"
public=
if git ls-remote --exit-code --heads "$url" main >/dev/null 2>&1; then
  git -C "$work" fetch -q --no-tags "$url" main:refs/heads/public || fail "could not fetch main from $url"
  public=$(git -C "$work" rev-parse public)
  echo "  public main is $public"
  if [[ $(git -C "$work" rev-parse 'public^{tree}') == "$tree" ]]; then
    step "Nothing new: the public main already holds $ref's files"
    exit 0
  fi
else
  # ls-remote also fails when the repository cannot be reached at all; then
  # the push below fails too, so nothing is published by mistake.
  echo "  the public copy has no main yet; this is its first commit"
fi

step "Running the card content check"
npm run --silent check:cards || fail "the card content check failed"

step "Scanning $ref's files and commit message"
problems=0
report() { echo "  FOUND: $*"; problems=$((problems + 1)); }

names=$(git -c core.quotePath=false ls-tree -r --name-only HEAD)
bad_paths=$(printf '%s\n' "$names" \
  | grep -iE '\.(db|sqlite3?)(-wal|-shm|-journal)?$|(^|/)\.(env|dev\.vars)($|\.)|\.(pem|key|p12|pfx)$|(^|/)id_(rsa|ecdsa|ed25519)' \
  | grep -vE '(^|/)\.env\.example$' || true)
[[ -z $bad_paths ]] || { report "files that must not be published:"; sed 's/^/    /' <<<"$bad_paths"; }
echo "  file names checked: $(grep -c . <<<"$names")"

mapfile -t local_emails < <(git log --format='%ae%n%ce' HEAD | sort -u | grep -vxF "$email" || true)
patterns=$work/.patterns
{
  echo '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  echo '(^|[^A-Za-z0-9])gh[pousr]_[A-Za-z0-9]{30,}'
  echo 'github_pat_[A-Za-z0-9_]{20,}'
  echo 'AKIA[0-9A-Z]{16}'
  echo '(^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}'
  echo 'xox[abprs]-[A-Za-z0-9-]{10,}'
  # Home folders name the person who uses the computer.
  echo '[A-Za-z]:[\\/]+Users[\\/]+[^\\/ ]+'
  echo '/(Users|home)/[a-z][^/ ]*/'
  for e in "${local_emails[@]}"; do printf '%s\n' "$e" | sed 's/[][\.*^$+?(){}|]/\\&/g'; done
  if [[ -f $deny ]]; then tr -d '\r' <"$deny" | grep -vE '^[[:space:]]*(#|$)' || true; fi
} >"$patterns"
echo "  patterns: $(grep -c . "$patterns") (${#local_emails[@]} local emails)"

# git grep exits 1 for no match and 2 for an error; an error must stop the
# publish, never read as a clean result. The engine submodule is a link to its
# own public repository, so its files are not searched here.
rc=0
hits=$(git grep -l -i -E -f "$patterns" HEAD -- ':!vendor/tcg-engines') || rc=$?
(( rc <= 1 )) || fail "the content search failed"
[[ -z $hits ]] || { report "files holding a denied pattern:"; sed 's/^HEAD://; s/^/    /' <<<"$hits"; }
rc=0
grep -q -i -E -f "$patterns" <<<"$subject" || rc=$?
(( rc <= 1 )) || fail "the message search failed"
(( rc == 1 )) || report "the commit message holds a denied pattern"

(( problems == 0 )) || fail "$problems problem(s) found; nothing was pushed"
echo "  clean"

parent=()
[[ -z $public ]] || parent=(-p "$public")
git -C "$work" fetch -q --no-tags "$(pwd)" "$commit"
snapshot=$(GIT_AUTHOR_NAME=$name GIT_AUTHOR_EMAIL=$email GIT_COMMITTER_NAME=$name GIT_COMMITTER_EMAIL=$email \
  git -C "$work" commit-tree "$tree" "${parent[@]}" -m "$subject")

if (( dry_run )); then
  step "Dry run: would push $snapshot ($subject) to $url main"
  exit 0
fi

step "Pushing $snapshot to $url main"
git -C "$work" push "$url" "$snapshot:refs/heads/main"
echo "Published $ref as $snapshot"
