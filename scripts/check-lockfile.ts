// Fails when bun.lock names a package that doesn't come from the npm registry
// with a hash (#401). `bun install --frozen-lockfile` installs whatever the
// lockfile says, a tarball URL or a git commit included, and the weekly update
// writes the lockfile in a job that runs unreviewed code. So every entry is
// either a workspace of this repository, or `["name@version", "", {…}, "sha512-…"]`:
// the default registry (the empty second field) and an integrity hash.
// Run with `bun run check:lockfile` at the repository root; CI runs it in verify.yml.
import { readFileSync } from "node:fs"
import { join } from "node:path"

type Lockfile = { packages?: Record<string, unknown> }

const path = process.argv[2] ?? join(import.meta.dir, "..", "bun.lock")
const lockfile = Bun.JSONC.parse(readFileSync(path, "utf8")) as Lockfile

/** A sha512 in base64: 64 bytes, so 86 characters and `==`. */
const integrity = /^sha512-[A-Za-z0-9+/]{86}==$/
/** `name@1.2.3`, scoped or not, with an exact version and nothing else. */
const registryVersion =
  /^(?:@[a-z0-9~][a-z0-9._~-]*\/)?[a-z0-9~][a-z0-9._~-]*@\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$/

function problemWith(entry: unknown): string | null {
  if (!Array.isArray(entry) || typeof entry[0] !== "string") {
    return "is not a list that starts with name@version"
  }
  const [resolved, registry, , hash] = entry as unknown[]
  // A package of this repository: nothing is downloaded for it.
  if (entry.length === 1 && /@workspace:[\w./-]+$/.test(resolved as string)) {
    return null
  }
  if (!registryVersion.test(resolved as string)) {
    return `resolves to ${JSON.stringify(resolved)}, not a registry version`
  }
  if (entry.length !== 4) return "has fields a registry package doesn't have"
  if (registry !== "") {
    return `comes from ${JSON.stringify(registry)}, not the default registry`
  }
  if (typeof hash !== "string" || !integrity.test(hash)) {
    return "has no sha512 hash"
  }
  return null
}

const packages = Object.entries(lockfile.packages ?? {})
const problems = packages.flatMap(([key, entry]) => {
  const problem = problemWith(entry)
  return problem === null ? [] : [`bun.lock: "${key}" ${problem}.`]
})

if (packages.length === 0) problems.push("bun.lock lists no packages.")

if (problems.length > 0) {
  for (const problem of problems) console.log(`::error::${problem}`)
  console.log(
    "Every package must come from the npm registry with a sha512 hash. Remove the entry's source from package.json, or install it from the registry."
  )
  process.exit(1)
}
console.log(
  `${packages.length} bun.lock entries checked: each is a workspace or a registry package with a sha512 hash.`
)
