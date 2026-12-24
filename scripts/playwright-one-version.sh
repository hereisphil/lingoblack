#!/usr/bin/env bash
# Leaves one playwright-core in bun.lock: the version `playwright` pins. (#351)
# `bun update` can keep the shared one a release behind, because
# @axe-core/playwright accepts any, and put the new one under `playwright`.
# Edits bun.lock only. Run `bun install` afterwards, which checks the result.
set -euo pipefail

cd "$(dirname "$0")/.."

node -e '
  const fs = require("fs")
  const lines = fs.readFileSync("bun.lock", "utf8").split("\n")
  const nestedKey = "    \"playwright/playwright-core\": "
  const sharedKey = "    \"playwright-core\": "
  const nested = lines.findIndex((line) => line.startsWith(nestedKey))
  if (nested === -1) process.exit(0)
  const shared = lines.findIndex((line) => line.startsWith(sharedKey))
  if (shared === -1) {
    console.error("bun.lock has playwright/playwright-core but no shared playwright-core.")
    process.exit(1)
  }
  const version = (line) => line.match(/playwright-core@([^"]+)"/)?.[1]
  console.error(
    `playwright-core: one version, ${version(lines[shared])} → ${version(lines[nested])}`,
  )
  lines[shared] = sharedKey + lines[nested].slice(nestedKey.length)
  // Entries are separated by a blank line, so the one before it goes too.
  const blank = lines[nested - 1] === "" ? 1 : 0
  lines.splice(nested - blank, 1 + blank)
  fs.writeFileSync("bun.lock", lines.join("\n"))
'
