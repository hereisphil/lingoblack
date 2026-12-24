#!/usr/bin/env bash
# Prints the Playwright Docker image that matches the Playwright in bun.lock.
# CI's axe and e2e jobs run inside it (#264). Each Playwright release expects
# its own browser build, so the image follows the lockfile: a bump of
# @playwright/test, by hand or by `bun run deps:update`, moves both.
#
# The image is named by tag and digest (#401). A tag can be moved to another
# image; a digest can't. scripts/playwright-image.digest holds one line, the
# tag and the digest Microsoft's registry gave for it. With `--pin`, this
# script asks the registry for the tag's digest and writes that line; it
# leaves a line that already names the tag alone. Without it, a missing or
# stale line fails and says to pin.
set -euo pipefail

pin=false
if [ "${1:-}" = "--pin" ]; then pin=true; fi

cd "$(dirname "$0")/.."

# Lockfile entries look like:     "playwright-core": ["playwright-core@1.65.0", ...
versions=$(
  { grep -oE '\["(@playwright/test|playwright|playwright-core)@[^"]+"' bun.lock || true; } |
    sed -E 's/.*@//; s/"$//' |
    sort -u
)

if [ -z "$versions" ]; then
  echo "No @playwright/test, playwright or playwright-core in bun.lock." >&2
  exit 1
fi

if [ "$(wc -l <<<"$versions")" -ne 1 ]; then
  echo "bun.lock holds more than one Playwright version: $(paste -sd ' ' - <<<"$versions")." >&2
  echo "One image fits one version. See which package holds the other with: grep -n '\"playwright' bun.lock" >&2
  exit 1
fi

registry=mcr.microsoft.com
tag="v${versions}-noble"
digest_file=scripts/playwright-image.digest
line='^v[0-9]+\.[0-9]+\.[0-9]+-noble sha256:[0-9a-f]{64}$'

pinned=""
if [ -f "$digest_file" ]; then pinned=$(head -n 1 "$digest_file"); fi
if [ -n "$pinned" ] && ! [[ "$pinned" =~ $line ]]; then
  echo "$digest_file isn't one line of '<tag> sha256:<64 hex digits>'." >&2
  exit 1
fi

if [ "${pinned%% *}" != "$tag" ]; then
  if [ "$pin" != true ]; then
    echo "$digest_file has no digest for $tag (it names '${pinned%% *}')." >&2
    echo "Run: bash scripts/playwright-image.sh --pin, then commit $digest_file." >&2
    exit 1
  fi
  # The digest of the tag's image index, which covers every platform.
  digest=$(
    curl --fail --silent --show-error --head --max-time 30 \
      -H "Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json" \
      "https://$registry/v2/playwright/manifests/$tag" |
      tr -d '\r' |
      sed -nE 's/^docker-content-digest:[[:space:]]*(sha256:[0-9a-f]{64})$/\1/ip' |
      head -n 1
  ) || digest=""
  if [ -z "$digest" ]; then
    echo "$registry gave no digest for playwright:$tag. Microsoft may not have published it yet." >&2
    exit 1
  fi
  pinned="$tag $digest"
  echo "$pinned" > "$digest_file"
  echo "Pinned $tag to $digest in $digest_file." >&2
fi

echo "$registry/playwright:$tag@${pinned#* }"
