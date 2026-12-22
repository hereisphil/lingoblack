#!/usr/bin/env bash
# Runs gitleaks at the version pinned below, with the arguments given.
# A gitleaks on PATH at exactly this version is used as it is. Otherwise the
# release is downloaded once, checked against its SHA-256, and kept in
# node_modules/.cache. To move the pin: docs/dependencies.md, "gitleaks".
set -euo pipefail

version=8.30.1

case "$(uname -s)_$(uname -m)" in
Darwin_arm64)
  platform=darwin_arm64
  sha256=b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5
  ;;
Darwin_x86_64)
  platform=darwin_x64
  sha256=dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709
  ;;
Linux_x86_64)
  platform=linux_x64
  sha256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
  ;;
Linux_aarch64 | Linux_arm64)
  platform=linux_arm64
  sha256=e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080
  ;;
*)
  echo "gitleaks: no pinned build for $(uname -sm), so this check is skipped here. CI still runs it." >&2
  exit 0
  ;;
esac

if command -v gitleaks >/dev/null 2>&1 && [ "$(gitleaks version 2>/dev/null)" = "$version" ]; then
  exec gitleaks "$@"
fi

root=$(git rev-parse --show-toplevel)
bin="$root/node_modules/.cache/gitleaks/$version/gitleaks"

if [ ! -x "$bin" ]; then
  file="gitleaks_${version}_${platform}.tar.gz"
  tmp=$(mktemp -d)
  echo "gitleaks: downloading $version for $platform (about 8 MB)." >&2
  curl -fsSL --max-time 120 -o "$tmp/$file" \
    "https://github.com/gitleaks/gitleaks/releases/download/v$version/$file"
  if command -v sha256sum >/dev/null 2>&1; then
    actual=$(sha256sum "$tmp/$file" | cut -d' ' -f1)
  else
    actual=$(shasum -a 256 "$tmp/$file" | cut -d' ' -f1)
  fi
  if [ "$actual" != "$sha256" ]; then
    rm -rf "$tmp"
    echo "gitleaks: $file has SHA-256 $actual, not the pinned $sha256. Not run." >&2
    exit 1
  fi
  tar -xzf "$tmp/$file" -C "$tmp" gitleaks
  mkdir -p "$(dirname "$bin")"
  mv "$tmp/gitleaks" "$bin"
  rm -rf "$tmp"
fi

exec "$bin" "$@"
