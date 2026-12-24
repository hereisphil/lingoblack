// The rules of check-workflows.ts for a job that can write and for how a
// workflow starts (#401). Run with `bun run test:workflows` at the repository root.
import { expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const script = join(import.meta.dir, "check-workflows.ts")

// Checks one workflow, in a repository of its own.
function check(workflow: string) {
  const root = mkdtempSync(join(tmpdir(), "check-workflows-write-"))
  try {
    const workflows = join(root, ".github", "workflows")
    mkdirSync(workflows, { recursive: true })
    writeFileSync(join(workflows, "one.yml"), workflow)
    const result = Bun.spawnSync(["bun", script, workflows])
    return { code: result.exitCode, output: result.stdout.toString() }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

function writeJob(
  run: string,
  on = "on:\n  pull_request:\n    types: [closed]"
) {
  const lines = run.split("\n").map((line) => `          ${line}`)
  return `${on}
permissions:
  contents: write
jobs:
  work:
    runs-on: ubuntu-latest
    steps:
      - name: Work
        run: |
${lines.join("\n")}
`
}

test("a job that can write may call the API and run text its workflow holds", () => {
  const { code, output } = check(
    writeJob(
      'set -euo pipefail\ngh api "repos/a/b" --jq .status\nbash -c "echo done"\necho "node and bash are only words here"'
    )
  )
  expect(output).toContain("1 workflows checked")
  expect(code).toBe(0)
})

test("a job that can write and clones a repository fails", () => {
  for (const run of [
    "git clone https://github.com/a/b work",
    "gh repo clone a/b",
    "cd work && git fetch origin",
  ]) {
    const { code, output } = check(writeJob(run))
    expect(code).toBe(1)
    expect(output).toContain('step "Work" can write and runs g')
  }
})

test("a job that can write and runs a script file fails", () => {
  for (const [run, interpreter] of [
    ["bash scripts/publish.sh", "bash"],
    ["node ./tools/publish.mjs", "node"],
    ["cd work && python3 run.py", "python3"],
  ] as const) {
    const { code, output } = check(writeJob(run))
    expect(code).toBe(1)
    expect(output).toContain(`runs a file with ${interpreter}`)
  }
})

test("a job that can only read may run a script file", () => {
  const { code } = check(
    writeJob("bash scripts/playwright-image.sh").replace(
      "contents: write",
      "contents: read"
    )
  )
  expect(code).toBe(0)
})

test("a workflow that starts on pull_request_target fails, however it is written", () => {
  for (const on of [
    "on: pull_request_target",
    "on: [push, pull_request_target]",
    "on:\n  pull_request_target:\n    types: [opened]",
  ]) {
    const { code, output } = check(
      writeJob("echo hello", on).replace("contents: write", "contents: read")
    )
    expect(code).toBe(1)
    expect(output).toContain("starts on pull_request_target")
  }
})
