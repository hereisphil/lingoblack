// check-lockfile.ts on small made-up lockfiles (#401). Run with
// `bun run test:workflows` at the repository root.
import { expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const script = join(import.meta.dir, "check-lockfile.ts")
const hash = `sha512-${"A".repeat(86)}==`

// Checks a lockfile whose `packages` are these lines, written as bun.lock writes them.
function check(entries: string[]) {
  const root = mkdtempSync(join(tmpdir(), "check-lockfile-"))
  try {
    const path = join(root, "bun.lock")
    const lines = entries.map((entry) => `    ${entry},`).join("\n")
    writeFileSync(
      path,
      `{\n  "lockfileVersion": 1,\n  "packages": {\n${lines}\n  },\n}\n`
    )
    const result = Bun.spawnSync(["bun", script, path])
    return { code: result.exitCode, output: result.stdout.toString() }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const registry = `"zod": ["zod@4.6.7", "", {}, "${hash}"]`
const workspace = `"@workspace/core": ["@workspace/core@workspace:packages/core"]`

test("registry packages with a hash, and workspaces, pass", () => {
  const { code, output } = check([
    registry,
    workspace,
    `"@scope/name": ["@scope/name@1.0.0-beta.2", "", { "dependencies": {} }, "${hash}"]`,
  ])
  expect(output).toContain("3 bun.lock entries checked")
  expect(code).toBe(0)
})

test("the real bun.lock passes", () => {
  const result = Bun.spawnSync(["bun", script])
  expect(result.exitCode).toBe(0)
})

test("a package from another registry or a URL fails", () => {
  const { code, output } = check([
    registry,
    `"left": ["left@1.0.0", "https://registry.example/left.tgz", {}, "${hash}"]`,
  ])
  expect(code).toBe(1)
  expect(output).toContain('"left" comes from')
  expect(output).not.toContain('"zod"')
})

test("a package with no sha512 fails", () => {
  for (const last of ['""', '"sha1-abc"', `"${hash.slice(0, 40)}"`]) {
    const { code, output } = check([`"left": ["left@1.0.0", "", {}, ${last}]`])
    expect(code).toBe(1)
    expect(output).toContain('"left" has no sha512 hash')
  }
})

test("a tarball, a git commit and a file fail", () => {
  const { code, output } = check([
    `"a": ["a@https://example.com/a.tgz", {}]`,
    `"b": ["b@github:someone/b#0123abc", {}, "someone-b-0123abc"]`,
    `"c": ["c@file:../c", {}]`,
    `"d": ["d@workspace:packages/d", {}, "${hash}"]`,
  ])
  expect(code).toBe(1)
  for (const name of ["a", "b", "c", "d"]) {
    expect(output).toContain(`"${name}" resolves to`)
  }
})

test("a lockfile with no packages fails", () => {
  const { code, output } = check([])
  expect(code).toBe(1)
  expect(output).toContain("lists no packages")
})
