#!/usr/bin/env bash
# Publish the current private HEAD tree as one new commit on the public repo
# (DanhBoo/translaterartsup-public). Private history never leaves this repo.
# Usage: tools/publish_public.sh "commit message"
set -euo pipefail
msg="${1:-sync from private repo}"
git fetch -q public
parent=$(git rev-parse public/main)
if [ "$(git rev-parse "HEAD^{tree}")" = "$(git rev-parse "public/main^{tree}")" ]; then
  echo "public already up to date"; exit 0
fi
sha=$(git commit-tree "HEAD^{tree}" -p "$parent" -m "$msg")
git push -q public "$sha:refs/heads/main"
echo "published $sha"
