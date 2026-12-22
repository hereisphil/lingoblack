// Runs `bun audit` and fails on a high or critical advisory in a package
// LingoBlack ships: anything the web app or the API Worker depends on at run
// time. Advisories in build and dev tools are listed, not failed on: the weekly
// update moves most of them, and they never reach a learner (#183).
// Run with `bun run deps:audit` at the repository root.
import { readFileSync } from "node:fs"
import { join } from "node:path"

type Advisory = {
  id: number
  url: string
  title: string
  severity: "low" | "moderate" | "high" | "critical"
  vulnerable_versions: string
}

type PackageEntry = [
  string,
  string?,
  {
    dependencies?: Record<string, string>
    optionalDependencies?: Record<string, string>
    peerDependencies?: Record<string, string>
    optionalPeers?: string[]
  }?,
  string?,
]

type Lockfile = {
  workspaces: Record<
    string,
    {
      name?: string
      dependencies?: Record<string, string>
      optionalDependencies?: Record<string, string>
    }
  >
  packages: Record<string, PackageEntry>
}

// An advisory that can't apply to LingoBlack, by its URL, with the reason and
// a date to look again. Empty is the goal.
const accepted: Record<string, string> = {}

// The workspaces whose run-time dependencies are deployed. The gate Worker
// (apps/gate) has no dependencies of its own.
const shippedWorkspaces = ["apps/web", "apps/api"]
const failingSeverities = new Set(["high", "critical"])

const root = join(import.meta.dir, "..")

// bun.lock is JSON with trailing commas.
const lock = JSON.parse(
  readFileSync(join(root, "bun.lock"), "utf8").replace(/,(\s*[}\]])/g, "$1")
) as Lockfile

/** A lockfile key's package names: "a/@s/b" → ["a", "@s/b"]. */
function names(key: string): string[] {
  const parts = key.split("/")
  const out: string[] = []
  for (let i = 0; i < parts.length; i++) {
    out.push(parts[i].startsWith("@") ? `${parts[i]}/${parts[++i]}` : parts[i])
  }
  return out
}

/** The lockfile key `dep` resolves to from the package at `from`, as Bun nests them. */
function resolve(from: string, dep: string): string | undefined {
  let path = names(from)
  while (path.length > 0) {
    const key = `${path.join("/")}/${dep}`
    if (lock.packages[key]) return key
    path = path.slice(0, -1)
  }
  return lock.packages[dep] ? dep : undefined
}

// name → the versions of it that ship.
const shipped = new Map<string, Set<string>>()
const seen = new Set<string>()

function visit(from: string, deps: Record<string, string> | undefined) {
  for (const dep of Object.keys(deps ?? {})) {
    const key = resolve(from, dep)
    // An optional or optional-peer dependency that isn't installed.
    if (!key || seen.has(key)) continue
    seen.add(key)
    const [id, , info] = lock.packages[key]
    const at = id.lastIndexOf("@")
    const name = id.slice(0, at)
    const version = id.slice(at + 1)
    if (version.startsWith("workspace:")) {
      visitWorkspace(version.slice("workspace:".length))
      continue
    }
    if (!shipped.has(name)) shipped.set(name, new Set())
    shipped.get(name)!.add(version)
    visit(key, info?.dependencies)
    visit(key, info?.optionalDependencies)
    // A required peer is used at run time. An optional one (better-auth lists
    // vitest and drizzle-kit) is only there if something else installed it.
    const optional = new Set(info?.optionalPeers)
    visit(
      key,
      Object.fromEntries(
        Object.entries(info?.peerDependencies ?? {}).filter(
          ([peer]) => !optional.has(peer)
        )
      )
    )
  }
}

function visitWorkspace(path: string) {
  const workspace = lock.workspaces[path]
  if (!workspace) throw new Error(`bun.lock has no workspace ${path}`)
  const from = workspace.name ?? path
  visit(from, workspace.dependencies)
  visit(from, workspace.optionalDependencies)
}

for (const path of shippedWorkspaces) visitWorkspace(path)

const audit = Bun.spawnSync(["bun", "audit", "--json"], { cwd: root })
let report: Record<string, Advisory[]>
try {
  report = JSON.parse(audit.stdout.toString())
} catch {
  console.error(audit.stderr.toString())
  console.error("::error::bun audit gave no report (above).")
  process.exit(1)
}

const failures: string[] = []
const listed: string[] = []
for (const [name, advisories] of Object.entries(report)) {
  for (const advisory of advisories) {
    const hit = [...(shipped.get(name) ?? [])].filter((version) =>
      Bun.semver.satisfies(version, advisory.vulnerable_versions)
    )
    const line = `${advisory.severity} ${name} ${advisory.vulnerable_versions}: ${advisory.title} (${advisory.url})`
    if (accepted[advisory.url]) {
      listed.push(`accepted ${line}: ${accepted[advisory.url]}`)
    } else if (hit.length > 0 && failingSeverities.has(advisory.severity)) {
      failures.push(`${line}, shipped as ${hit.join(", ")}`)
    } else if (hit.length > 0) {
      listed.push(`shipped ${line}`)
    } else {
      listed.push(`dev only ${line}`)
    }
  }
}

console.log(
  `${shipped.size} packages ship in apps/web and apps/api. ${listed.length + failures.length} advisories in all.`
)
for (const line of listed.sort()) console.log(`  ${line}`)

if (failures.length > 0) {
  for (const line of failures) console.log(`::error::${line}`)
  console.log(
    "::error::A package that ships has a high or critical advisory. Move it to a fixed version (bun update <name>, or an override in package.json), or, if it can't apply to LingoBlack, add it to `accepted` in scripts/audit.ts with the reason."
  )
  process.exit(1)
}
if (listed.length > 0) {
  console.log(
    `::warning::${listed.length} advisories in dev tools or below high (listed in the log). None blocks: nothing high or critical ships.`
  )
}
